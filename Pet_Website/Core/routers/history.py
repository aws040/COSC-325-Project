from typing import Literal, Optional

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from Core.database import get_db
from Core.errors import AppError
from Core.models import HealthHistoryEntry, Pet, User
from Core.schemas import (EntryType, HistoryCreate, HistoryOut, HistoryPage, HistoryUpdate,
                          RecorderBrief)
from Core.security import get_current_user

router = APIRouter(tags=["health-history"])


def _pet_role(db: Session, user: User, pet_id: int, not_found: str) -> tuple[Pet, str]:
    """Who is this user to this pet? 'owner', 'vet' (the assigned veterinarian), or neither.
    Neither is reported as 404 so other people's pet and entry ids can't be probed."""
    pet = db.get(Pet, pet_id)
    if pet is not None:
        if pet.owner_id == user.id:
            return pet, "owner"
        if pet.veterinarian_id == user.id:
            return pet, "vet"
    raise AppError(404, "NOT_FOUND", not_found)


def _entry(db: Session, entry_id: int) -> HealthHistoryEntry:
    entry = db.get(HealthHistoryEntry, entry_id)
    if entry is None:
        raise AppError(404, "NOT_FOUND", "Entry not found")
    return entry


def _can_edit(entry: HealthHistoryEntry, user: User) -> bool:
    # Everyone, owner or vet, can only change entries they wrote themselves. Clinical records
    # written by a veterinarian are therefore read-only for the pet's owner.
    return entry.recorded_by == user.id


def _forbidden(entry: HealthHistoryEntry) -> AppError:
    if entry.author_role == "veterinarian":
        return AppError(403, "FORBIDDEN",
                        "Records added by a veterinarian can only be changed by that veterinarian")
    return AppError(403, "FORBIDDEN", "You can only change entries you recorded")


def _out(entry: HealthHistoryEntry, can_edit: bool) -> HistoryOut:
    r = entry.recorder
    return HistoryOut(
        id=entry.id, pet_id=entry.pet_id, entry_type=entry.entry_type, title=entry.title,
        entry_date=entry.entry_date, notes=entry.notes,
        recorded_by=RecorderBrief(id=r.id, first_name=r.first_name, last_name=r.last_name)
        if r else None,
        author_role=entry.author_role, can_edit=can_edit, created_at=entry.created_at, updated_at=entry.updated_at)


@router.get("/pets/{pet_id}/history", response_model=HistoryPage)
def list_history(pet_id: int,
                 entry_type: Optional[EntryType] = None,
                 sort: Literal["-entry_date", "entry_date"] = "-entry_date",
                 page: int = Query(1, ge=1), limit: int = Query(20, ge=1, le=100),
                 user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    pet, _role = _pet_role(db, user, pet_id, "Pet not found")
    stmt = select(HealthHistoryEntry).where(HealthHistoryEntry.pet_id == pet.id)
    if entry_type:
        stmt = stmt.where(HealthHistoryEntry.entry_type == entry_type)
    total = db.scalar(select(func.count()).select_from(stmt.subquery()))
    col, idc = HealthHistoryEntry.entry_date, HealthHistoryEntry.id
    order = (col.desc(), idc.desc()) if sort == "-entry_date" else (col.asc(), idc.asc())
    rows = db.scalars(stmt.order_by(*order).offset((page - 1) * limit)
                      .limit(limit)).unique().all()
    return HistoryPage(data=[_out(e, _can_edit(e, user)) for e in rows],
                       page=page, limit=limit, total=total or 0)


@router.post("/pets/{pet_id}/history", response_model=HistoryOut, status_code=201)
def create_entry(pet_id: int, body: HistoryCreate, user: User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    pet, role = _pet_role(db, user, pet_id, "Pet not found")
    entry = HealthHistoryEntry(pet_id=pet.id, recorded_by=user.id,
                               author_role="veterinarian" if role == "vet" else "owner",
                               **body.model_dump())
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return _out(entry, True)  # whoever just wrote it can edit it


@router.get("/history/{entry_id}", response_model=HistoryOut)
def get_entry(entry_id: int, user: User = Depends(get_current_user),
              db: Session = Depends(get_db)):
    entry = _entry(db, entry_id)
    _pet_role(db, user, entry.pet_id, "Entry not found")
    return _out(entry, _can_edit(entry, user))


@router.patch("/history/{entry_id}", response_model=HistoryOut)
def update_entry(entry_id: int, body: HistoryUpdate, user: User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    entry = _entry(db, entry_id)
    _pet_role(db, user, entry.pet_id, "Entry not found")
    if not _can_edit(entry, user):
        raise _forbidden(entry)
    for key, value in body.model_dump(exclude_unset=True).items():
        setattr(entry, key, value)
    db.commit()
    db.refresh(entry)
    return _out(entry, True)


@router.delete("/history/{entry_id}", status_code=204)
def delete_entry(entry_id: int, user: User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    entry = _entry(db, entry_id)
    _pet_role(db, user, entry.pet_id, "Entry not found")
    if not _can_edit(entry, user):
        raise _forbidden(entry)
    db.delete(entry)
    db.commit()
    return Response(status_code=204)
