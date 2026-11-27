from datetime import date
from typing import Literal, Optional

from fastapi import APIRouter, Depends, File, Query, Response, UploadFile
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from Core.database import get_db
from Core.errors import AppError
from Core.images import InvalidImageError
from Core.media import delete_pet_photo, pet_photo_url, save_pet_photo
from Core.models import Pet, User, VeterinarianProfile
from Core.schemas import Age, Category, PetCreate, PetOut, PetPage, PetUpdate, VetBrief
from Core.security import get_current_user

router = APIRouter(prefix="/pets", tags=["pets"])

MAX_PHOTO_BYTES = 5 * 1024 * 1024  # 5 MB upload limit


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
        id=pet.id, name=pet.name, category=pet.category, species=pet.species,
        scientific_name=pet.scientific_name, breed=pet.breed, sex=pet.sex,
        date_of_birth=pet.date_of_birth, date_of_birth_is_estimate=pet.date_of_birth_is_estimate,
        age=_age(pet.date_of_birth), with_you_since=pet.with_you_since,
        weight_kg=pet.weight_kg, weight_recorded_on=pet.weight_recorded_on,
        microchip_number=pet.microchip_number, photo_url=pet_photo_url(pet.photo_filename),
        veterinarian=VetBrief(id=vet.user_id, first_name=vet.user.first_name,
                              last_name=vet.user.last_name, clinic_name=vet.clinic_name,
                              specialty=vet.specialty)
        if vet else None,
        veterinarian_name_other=pet.veterinarian_name_other, diet=pet.diet,
        allergies=pet.allergies, medications=pet.medications,
        activity_level=pet.activity_level, activity_notes=pet.activity_notes,
        created_at=pet.created_at, updated_at=pet.updated_at)


def _invalid(field: str, message: str) -> AppError:
    return AppError(400, "VALIDATION_ERROR", "Validation failed", {field: message})


def _pet_role(db: Session, user: User, pet_id: int, not_found: str) -> tuple[Pet, str]:
    """Who is this user to this pet? 'owner', 'vet' (the assigned veterinarian), or neither.
    Neither is reported as 404 so other people's pet ids can't be probed."""
    pet = db.get(Pet, pet_id)
    if pet is not None:
        if pet.owner_id == user.id:
            return pet, "owner"
        if pet.veterinarian_id == user.id:
            return pet, "vet"
    raise AppError(404, "NOT_FOUND", not_found)


def _owned_pet(db: Session, user: User, pet_id: int) -> Pet:
    # Someone else's pet is reported as 404, same as a pet that doesn't exist.
    pet = db.scalar(select(Pet).where(Pet.id == pet_id, Pet.owner_id == user.id))
    if pet is None:
        raise AppError(404, "NOT_FOUND", "Pet not found")
    return pet


# Fields that only the assigned veterinarian may update.
VET_MANAGED_FIELDS: set[str] = {
    "sex",
    "allergies",
    "medications",
    "weight_kg",
    "weight_recorded_on",
    "microchip_number",
}

# Fields that only the owner may update. Vets cannot edit them.
OWNER_MANAGED_FIELDS: set[str] = {
    "name",
    "with_you_since",
    "date_of_birth",
    "date_of_birth_is_estimate",
    "veterinarian_id",
    "veterinarian_name_other",
    "diet",
}


def _filter_fields_by_role(data: dict[str, object], role: str) -> dict[str, object]:
    """Return only the fields the given role is allowed to update."""
    if role == "vet":
        # Vets can edit vet-managed fields and anything NOT owned-only
        blocked = VET_MANAGED_FIELDS | OWNER_MANAGED_FIELDS
        return {k: v for k, v in data.items() if k in VET_MANAGED_FIELDS or (k not in blocked and k not in ("photo_filename",))}
    # Owner: can edit owner-managed fields and anything NOT vet-only
    return {k: v for k, v in data.items() if k not in VET_MANAGED_FIELDS}


def _check_vet_exists(db: Session, vet_id: int | None) -> None:
    if vet_id is not None and db.get(VeterinarianProfile, vet_id) is None:
        raise _invalid("veterinarian_id", "no veterinarian with that id")


@router.get("", response_model=PetPage)
def list_pets(page: int = Query(1, ge=1), limit: int = Query(20, ge=1, le=100),
              category: Optional[Category] = None,
              species: str | None = Query(None, max_length=50),
              sort: Literal["name", "-created_at"] = "name",
              user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    stmt = select(Pet).where(Pet.owner_id == user.id)
    if category:
        stmt = stmt.where(Pet.category == category)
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
    """The owner and the vet assigned to the pet can read it. Everything else stays owner-only."""
    pet = db.get(Pet, pet_id)
    if pet is None or user.id not in (pet.owner_id, pet.veterinarian_id):
        raise AppError(404, "NOT_FOUND", "Pet not found")
    return pet_out(pet)


@router.patch("/{pet_id}", response_model=PetOut)
def update_pet(pet_id: int, body: PetUpdate, user: User = Depends(get_current_user),
               db: Session = Depends(get_db)):
    pet, role = _pet_role(db, user, pet_id, "Pet not found")
    data = body.model_dump(exclude_unset=True)

    # Filter fields by role: owners can't edit vet-managed fields, vets can only edit vet-managed.
    allowed = _filter_fields_by_role(data, role)
    if not allowed:
        # Nothing to update for this role — return the current state
        return pet_out(pet)

    # Owner-only validation: vet assignment fields are owner-managed
    if role == "owner":
        _check_vet_exists(db, allowed.get("veterinarian_id"))
        # A pet has a registered vet or a free-text vet name, not both.
        final_vet = allowed.get("veterinarian_id", pet.veterinarian_id)
        final_other = allowed.get("veterinarian_name_other", pet.veterinarian_name_other)
        if final_vet is not None and final_other:
            raise _invalid("veterinarian_id", "a pet can have a registered vet or a vet name, not "
                                              "both (send null for the one you want to clear)")

    # Owner-only validation: date of birth consistency
    if role == "owner":
        if "date_of_birth" in allowed and allowed["date_of_birth"] is None:
            allowed.setdefault("date_of_birth_is_estimate", False)
        final_dob = allowed.get("date_of_birth", pet.date_of_birth)
        final_estimate = allowed.get("date_of_birth_is_estimate", pet.date_of_birth_is_estimate)
        if final_estimate and final_dob is None:
            raise _invalid("date_of_birth_is_estimate", "needs a date_of_birth")

    # Vet-only validation: weight and its date travel together
    if role == "vet":
        if "weight_kg" in allowed:
            if allowed["weight_kg"] is None:
                allowed.setdefault("weight_recorded_on", None)
            elif "weight_recorded_on" not in allowed:
                allowed["weight_recorded_on"] = date.today()
        final_kg = allowed.get("weight_kg", pet.weight_kg)
        final_weighed_on = allowed.get("weight_recorded_on", pet.weight_recorded_on)
        if final_weighed_on is not None and final_kg is None:
            raise _invalid("weight_recorded_on", "needs a weight_kg")

    for key, value in allowed.items():
        setattr(pet, key, value)
    db.commit()
    db.refresh(pet)
    return pet_out(pet)


@router.delete("/{pet_id}", status_code=204)
def delete_pet(pet_id: int, user: User = Depends(get_current_user),
               db: Session = Depends(get_db)):
    pet = _owned_pet(db, user, pet_id)
    photo = pet.photo_filename
    db.delete(pet)
    db.commit()
    delete_pet_photo(photo)  # only after the database change succeeded
    return Response(status_code=204)


@router.put("/{pet_id}/photo", response_model=PetOut)
def upload_photo(pet_id: int, file: UploadFile = File(...),
                 user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Set or replace the pet's photo. Only the owner can do this."""
    pet = _owned_pet(db, user, pet_id)
    raw = file.file.read(MAX_PHOTO_BYTES + 1)  # read one byte past the limit to detect "too big"
    if len(raw) > MAX_PHOTO_BYTES:
        raise AppError(413, "FILE_TOO_LARGE", "Photo must be 5 MB or smaller")
    try:
        new_name = save_pet_photo(raw)
    except InvalidImageError as exc:
        raise _invalid("file", str(exc))

    old_name = pet.photo_filename
    pet.photo_filename = new_name
    try:
        db.commit()
    except Exception:
        db.rollback()
        delete_pet_photo(new_name)  # don't leave an unused file behind
        raise
    delete_pet_photo(old_name)
    db.refresh(pet)
    return pet_out(pet)


@router.delete("/{pet_id}/photo", status_code=204)
def delete_photo(pet_id: int, user: User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    pet = _owned_pet(db, user, pet_id)
    old_name = pet.photo_filename
    pet.photo_filename = None
    db.commit()
    delete_pet_photo(old_name)
    return Response(status_code=204)
