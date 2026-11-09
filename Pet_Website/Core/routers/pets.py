from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from Core.database import get_db
from Core.errors import AppError
from Core.models import Pet, User, VeterinarianProfile
from Core.schemas import Age, PetCreate, PetOut, PetPage, PetUpdate, VetBrief
from Core.security import get_current_user

router = APIRouter(prefix="/pets", tags=["pets"])


def _age(dob: date | None) -> Age | None:
    if dob is None:
        return None
    today = date.today()
    months = (today.year - dob.year) * 12 + (today.month - dob.month)
    if today.day < dob.day:
        months -= 1
    months = max(months, 0)
    return Age(years=months // 12, months=months % 12)


def pet_out(pet: Pet) -> PetOut:
    vet = pet.veterinarian
    return PetOut(
        id=pet.id, name=pet.name, species=pet.species, breed=pet.breed, sex=pet.sex,
        date_of_birth=pet.date_of_birth, age=_age(pet.date_of_birth),
        veterinarian=VetBrief(id=vet.user_id, first_name=vet.user.first_name,
                              last_name=vet.user.last_name, clinic_name=vet.clinic_name)
        if vet else None,
        veterinarian_name_other=pet.veterinarian_name_other, diet=pet.diet,
        activity_level=pet.activity_level, activity_notes=pet.activity_notes,
        created_at=pet.created_at, updated_at=pet.updated_at)


def _owned_pet(db: Session, user: User, pet_id: int) -> Pet:
    # Someone else's pet is reported as 404, same as a pet that doesn't exist.
    pet = db.scalar(select(Pet).where(Pet.id == pet_id, Pet.owner_id == user.id))
    if pet is None:
        raise AppError(404, "NOT_FOUND", "Pet not found")
    return pet


def _check_vet_exists(db: Session, vet_id: int | None) -> None:
    if vet_id is not None and db.get(VeterinarianProfile, vet_id) is None:
        raise AppError(400, "VALIDATION_ERROR", "Validation failed",
                       {"veterinarian_id": "no veterinarian with that id"})


@router.get("", response_model=PetPage)
def list_pets(page: int = Query(1, ge=1), limit: int = Query(20, ge=1, le=100),
              species: str | None = Query(None, max_length=50),
              sort: Literal["name", "-created_at"] = "name",
              user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    stmt = select(Pet).where(Pet.owner_id == user.id)
    if species and species.strip():
        stmt = stmt.where(func.lower(Pet.species) == species.strip().lower())
    total = db.scalar(select(func.count()).select_from(stmt.subquery()))
    order = Pet.name.asc() if sort == "name" else Pet.created_at.desc()
    rows = db.scalars(stmt.order_by(order, Pet.id)
                      .offset((page - 1) * limit).limit(limit)).unique().all()
    return PetPage(data=[pet_out(p) for p in rows], page=page, limit=limit, total=total or 0)


@router.post("", response_model=PetOut, status_code=201)
def create_pet(body: PetCreate, user: User = Depends(get_current_user),
               db: Session = Depends(get_db)):
    _check_vet_exists(db, body.veterinarian_id)
    pet = Pet(owner_id=user.id, **body.model_dump())  # owner always comes from the token
    db.add(pet)
    db.commit()
    db.refresh(pet)
    return pet_out(pet)


@router.get("/{pet_id}", response_model=PetOut)
def get_pet(pet_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return pet_out(_owned_pet(db, user, pet_id))


@router.patch("/{pet_id}", response_model=PetOut)
def update_pet(pet_id: int, body: PetUpdate, user: User = Depends(get_current_user),
               db: Session = Depends(get_db)):
    pet = _owned_pet(db, user, pet_id)
    data = body.model_dump(exclude_unset=True)
    _check_vet_exists(db, data.get("veterinarian_id"))

    final_vet = data.get("veterinarian_id", pet.veterinarian_id)
    final_other = data.get("veterinarian_name_other", pet.veterinarian_name_other)
    if final_vet is not None and final_other:
        raise AppError(400, "VALIDATION_ERROR", "Validation failed", {
            "veterinarian_id": "a pet can have a registered vet or a vet name, not both "
                               "(send null for the one you want to clear)"})

    for key, value in data.items():
        setattr(pet, key, value)
    db.commit()
    db.refresh(pet)
    return pet_out(pet)


@router.delete("/{pet_id}", status_code=204)
def delete_pet(pet_id: int, user: User = Depends(get_current_user),
               db: Session = Depends(get_db)):
    db.delete(_owned_pet(db, user, pet_id))
    db.commit()
    return Response(status_code=204)
