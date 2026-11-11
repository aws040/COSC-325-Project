from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from Core.database import get_db
from Core.errors import AppError
from Core.media import delete_pet_photo
from Core.models import Pet, User, VeterinarianProfile
from Core.routers.pets import pet_out
from Core.schemas import (PetPage, ProfileOut, UserUpdate, VetProfileIn,
                          VetProfileOut)
from Core.security import get_current_user

router = APIRouter(prefix="/users/me", tags=["profile"])


def build_profile(user: User, db: Session) -> ProfileOut:
    pet_count = db.scalar(select(func.count()).select_from(Pet).where(Pet.owner_id == user.id))
    vet = user.veterinarian_profile
    return ProfileOut(
        id=user.id, email=user.email, first_name=user.first_name, last_name=user.last_name,
        phone=user.phone, is_veterinarian=user.is_veterinarian,
        veterinarian_profile=VetProfileOut.model_validate(vet) if vet else None,
        pet_count=pet_count or 0, created_at=user.created_at)


@router.get("", response_model=ProfileOut)
def get_me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return build_profile(user, db)


@router.patch("", response_model=ProfileOut)
def update_me(body: UserUpdate, user: User = Depends(get_current_user),
              db: Session = Depends(get_db)):
    data = body.model_dump(exclude_unset=True)
    if "email" in data:
        data["email"] = data["email"].lower()
        clash = db.scalar(select(User).where(User.email == data["email"], User.id != user.id))
        if clash:
            raise AppError(409, "EMAIL_TAKEN", "Email already registered",
                           {"email": "already registered"})
    for key, value in data.items():
        setattr(user, key, value)
    db.commit()
    db.refresh(user)
    return build_profile(user, db)


@router.delete("", status_code=204)
def delete_me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    photos = db.scalars(select(Pet.photo_filename).where(
        Pet.owner_id == user.id, Pet.photo_filename.is_not(None))).all()
    db.delete(user)  # the database cascade removes this user's pets and their history
    db.commit()
    for name in photos:  # and their uploaded photos don't linger on disk
        delete_pet_photo(name)
    return Response(status_code=204)


@router.put("/veterinarian-profile", response_model=ProfileOut)
def put_vet_profile(body: VetProfileIn, user: User = Depends(get_current_user),
                    db: Session = Depends(get_db)):
    data = body.model_dump()
    if user.veterinarian_profile is None:
        user.veterinarian_profile = VeterinarianProfile(**data)
    else:
        for key, value in data.items():
            setattr(user.veterinarian_profile, key, value)
    user.is_veterinarian = True
    db.commit()
    db.refresh(user)
    return build_profile(user, db)


@router.delete("/veterinarian-profile", status_code=204)
def delete_vet_profile(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if user.veterinarian_profile is None:
        raise AppError(404, "NOT_FOUND", "You do not have a veterinarian profile")
    user.veterinarian_profile = None  # deleted as an orphan; pets' vet becomes NULL via the FK
    user.is_veterinarian = False
    db.commit()
    return Response(status_code=204)


@router.get("/patients", response_model=PetPage)
def my_patients(page: int = Query(1, ge=1), limit: int = Query(20, ge=1, le=100),
                user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Pets whose owners have assigned me as their veterinarian (empty if I'm not a vet)."""
    stmt = select(Pet).where(Pet.veterinarian_id == user.id)
    total = db.scalar(select(func.count()).select_from(stmt.subquery()))
    rows = db.scalars(stmt.order_by(Pet.name, Pet.id).offset((page - 1) * limit)
                      .limit(limit)).unique().all()
    return PetPage(data=[pet_out(p) for p in rows], page=page, limit=limit, total=total or 0)
