from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from Core.database import get_db
from Core.errors import AppError
from Core.models import User, VeterinarianProfile
from Core.schemas import VetPage, VetPublic
from Core.security import get_current_user

router = APIRouter(prefix="/veterinarians", tags=["veterinarians"],
                   dependencies=[Depends(get_current_user)])


def _public(vp: VeterinarianProfile) -> VetPublic:
    # Only public fields: no email, phone or license number.
    return VetPublic(id=vp.user_id, first_name=vp.user.first_name, last_name=vp.user.last_name,
                     clinic_name=vp.clinic_name, specialty=vp.specialty)


@router.get("", response_model=VetPage)
def list_vets(q: str | None = Query(None, max_length=100),
              page: int = Query(1, ge=1), limit: int = Query(20, ge=1, le=100),
              db: Session = Depends(get_db)):
    stmt = select(VeterinarianProfile).join(User, User.id == VeterinarianProfile.user_id)
    if q and q.strip():
        like = f"%{q.strip()}%"
        stmt = stmt.where(or_(
            User.first_name.like(like), User.last_name.like(like),
            func.concat(User.first_name, " ", User.last_name).like(like),
            VeterinarianProfile.clinic_name.like(like)))
    total = db.scalar(select(func.count()).select_from(stmt.subquery()))
    rows = db.scalars(stmt.order_by(User.last_name, User.first_name, User.id)
                      .offset((page - 1) * limit).limit(limit)).unique().all()
    return VetPage(data=[_public(r) for r in rows], page=page, limit=limit, total=total or 0)


@router.get("/{vet_id}", response_model=VetPublic)
def get_vet(vet_id: int, db: Session = Depends(get_db)):
    vp = db.get(VeterinarianProfile, vet_id)
    if vp is None:
        raise AppError(404, "NOT_FOUND", "Veterinarian not found")
    return _public(vp)
