from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session

from Core.database import get_db
from Core.errors import AppError
from Core.media import pet_photo_url
from Core.models import Appointment, AppointmentNotification, Pet, User, VeterinarianProfile
from Core.notifications.appointment_reminders import appointment_time_label
from Core.schemas import (AppointmentCreate, AppointmentOut, AppointmentPage,
                          AppointmentPetOut, AppointmentStatus, AppointmentStatusUpdate,
                          VetBrief)
from Core.security import get_current_user

router = APIRouter(prefix="/appointments", tags=["appointments"])


def _out(appointment: Appointment) -> AppointmentOut:
    pet = appointment.pet
    veterinarian = appointment.veterinarian
    starts_at = appointment.starts_at.replace(tzinfo=timezone.utc).isoformat().replace("+00:00", "Z")
    ends_at = appointment.ends_at.replace(tzinfo=timezone.utc).isoformat().replace("+00:00", "Z")
    return AppointmentOut(
        id=appointment.id, owner_id=appointment.owner_id, title=appointment.title,
        starts_at=starts_at, ends_at=ends_at,
        time_zone=appointment.time_zone, status=appointment.status, location=appointment.location,
        notes=appointment.notes,
        pet=AppointmentPetOut(
            id=pet.id, name=pet.name, species=pet.species, breed=pet.breed,
            photo_url=pet_photo_url(pet.photo_filename)),
        veterinarian=VetBrief(
            id=veterinarian.user_id, first_name=veterinarian.user.first_name,
            last_name=veterinarian.user.last_name, clinic_name=veterinarian.clinic_name,
            specialty=veterinarian.specialty))


def _visible_appointment(db: Session, appointment_id: int, user: User) -> Appointment:
    appointment = db.get(Appointment, appointment_id)
    if appointment is None or user.id not in (appointment.owner_id, appointment.veterinarian_id):
        raise AppError(404, "NOT_FOUND", "Appointment not found")
    return appointment


@router.get("", response_model=AppointmentPage)
def list_appointments(
    status: Optional[AppointmentStatus] = None,
    pet_id: Optional[int] = Query(None, ge=1),
    page: int = Query(1, ge=1), limit: int = Query(20, ge=1, le=100),
    user: User = Depends(get_current_user), db: Session = Depends(get_db),
):
    stmt = select(Appointment).where(
        or_(Appointment.owner_id == user.id, Appointment.veterinarian_id == user.id))
    if status:
        stmt = stmt.where(Appointment.status == status)
    if pet_id is not None:
        stmt = stmt.where(Appointment.pet_id == pet_id)
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    upcoming_first = case((Appointment.starts_at >= now, 0), else_=1)
    rows = db.scalars(
        stmt.order_by(upcoming_first, Appointment.starts_at, Appointment.id)
        .offset((page - 1) * limit).limit(limit)
    ).unique().all()
    return AppointmentPage(data=[_out(row) for row in rows], page=page, limit=limit, total=total)


@router.post("", response_model=AppointmentOut, status_code=201)
def create_appointment(
    body: AppointmentCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db),
):
    pet = db.get(Pet, body.pet_id)
    if pet is None or pet.owner_id != user.id:
        raise AppError(404, "NOT_FOUND", "Pet not found")
    veterinarian = None
    if pet.veterinarian_id is not None:
        veterinarian = db.scalar(select(VeterinarianProfile).where(
            VeterinarianProfile.user_id == pet.veterinarian_id).with_for_update())
    if veterinarian is None:
        raise AppError(400, "VALIDATION_ERROR", "Assign a registered veterinarian to this pet first",
                       {"pet_id": "This pet needs an assigned veterinarian before booking"})

    starts_at = body.starts_at.replace(tzinfo=None)
    ends_at = body.ends_at.replace(tzinfo=None)
    conflict = db.scalar(select(Appointment.id).where(
        Appointment.veterinarian_id == veterinarian.user_id,
        Appointment.status.in_(("pending", "confirmed")),
        Appointment.starts_at < ends_at,
        Appointment.ends_at > starts_at,
    ).limit(1).with_for_update())
    if conflict is not None:
        raise AppError(409, "CONFLICT", "This veterinarian already has a request or appointment at that time")

    appointment = Appointment(
        pet_id=pet.id, owner_id=user.id, veterinarian_id=veterinarian.user_id,
        title=body.title, starts_at=starts_at, ends_at=ends_at,
        time_zone=body.time_zone,
        location=body.location or veterinarian.clinic_name or "To be arranged",
        notes=body.notes)
    db.add(appointment)
    db.flush()
    db.add(AppointmentNotification(
        appointment_id=appointment.id,
        recipient_id=veterinarian.user_id,
        notification_type="appointment_request",
        body=(
            f"{user.first_name} {user.last_name} requested {appointment.title} "
            f"for {pet.name} on {appointment_time_label(appointment)}."
        ),
    ))
    db.commit()
    db.refresh(appointment)
    return _out(appointment)


@router.get("/{appointment_id}", response_model=AppointmentOut)
def get_appointment(
    appointment_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db),
):
    return _out(_visible_appointment(db, appointment_id, user))


@router.patch("/{appointment_id}", response_model=AppointmentOut)
def update_appointment_status(
    appointment_id: int, body: AppointmentStatusUpdate,
    user: User = Depends(get_current_user), db: Session = Depends(get_db),
):
    appointment = _visible_appointment(db, appointment_id, user)
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    target = body.status

    if user.id == appointment.owner_id:
        if target != "cancelled" or appointment.status not in ("pending", "confirmed"):
            raise AppError(403, "FORBIDDEN", "Owners may only cancel pending or confirmed appointments")
        if appointment.starts_at <= now:
            raise AppError(400, "VALIDATION_ERROR", "An appointment cannot be cancelled after it starts")
    else:
        transitions = {
            "pending": {"confirmed", "cancelled"},
            "confirmed": {"cancelled", "completed"},
            "cancelled": set(),
            "completed": set(),
        }
        if target not in transitions[appointment.status]:
            raise AppError(400, "VALIDATION_ERROR", "That appointment status change is not allowed")
        if target == "completed" and appointment.starts_at > now:
            raise AppError(400, "VALIDATION_ERROR", "A future appointment cannot be marked completed")

    appointment.status = target
    db.commit()
    db.refresh(appointment)
    return _out(appointment)