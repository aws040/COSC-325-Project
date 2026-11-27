from datetime import timezone
from typing import Literal

from fastapi import APIRouter, Depends, Response
from pydantic import BaseModel
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from Core.database import get_db
from Core.errors import AppError
from Core.models import (Appointment, AppointmentNotification, Conversation,
                         Message, Pet, User)
from Core.security import get_current_user

router = APIRouter(prefix="/notifications", tags=["notifications"])


class NotificationOut(BaseModel):
    id: int
    type: Literal[
        "message", "appointment_request", "appointment_reminder_24h", "appointment_reminder_30m"]
    pet_id: int
    pet_name: str
    sender_name: str
    body: str
    sent_at: str
    conversation_id: int | None = None
    appointment_id: int | None = None


class NotificationPage(BaseModel):
    data: list[NotificationOut]
    unread_count: int


@router.get("", response_model=NotificationPage)
def list_notifications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    unread_message_count = db.scalar(
        select(func.count(Message.id))
        .join(Conversation, Message.conversation_id == Conversation.id)
        .where(
            or_(Conversation.owner_id == current_user.id, Conversation.vet_id == current_user.id),
            Message.sender_id != current_user.id,
            Message.is_read.is_(False),
        )
    ) or 0
    unread_appointment_count = db.scalar(
        select(func.count(AppointmentNotification.id)).where(
            AppointmentNotification.recipient_id == current_user.id,
            AppointmentNotification.is_read.is_(False),
        )
    ) or 0

    results = db.execute(
        select(Message, Conversation, Pet, User)
        .join(Conversation, Message.conversation_id == Conversation.id)
        .join(Pet, Conversation.pet_id == Pet.id)
        .join(User, Message.sender_id == User.id)
        .where(
            or_(Conversation.owner_id == current_user.id, Conversation.vet_id == current_user.id),
            Message.sender_id != current_user.id,
            Message.is_read.is_(False),
        )
        .order_by(Message.created_at.desc(), Message.id.desc())
        .limit(10)
    ).all()

    notifications = []
    for message, conversation, pet, sender in results:
        created_at = message.created_at
        if created_at.tzinfo is None:
            created_at = created_at.replace(tzinfo=timezone.utc)
        sender_name = (
            f"Dr. {sender.last_name}"
            if sender.id == conversation.vet_id
            else f"{sender.first_name} {sender.last_name}"
        )
        notifications.append(
            NotificationOut(
                id=message.id,
                type="message",
                conversation_id=conversation.id,
                pet_id=pet.id,
                pet_name=pet.name,
                sender_name=sender_name,
                body=message.body,
                sent_at=created_at.isoformat().replace("+00:00", "Z"),
            )
        )

    appointment_results = db.execute(
        select(AppointmentNotification, Appointment, Pet)
        .join(Appointment, AppointmentNotification.appointment_id == Appointment.id)
        .join(Pet, Appointment.pet_id == Pet.id)
        .where(
            AppointmentNotification.recipient_id == current_user.id,
            AppointmentNotification.is_read.is_(False),
        )
        .order_by(AppointmentNotification.created_at.desc(), AppointmentNotification.id.desc())
        .limit(10)
    ).all()
    for notification, appointment, pet in appointment_results:
        created_at = notification.created_at
        if created_at.tzinfo is None:
            created_at = created_at.replace(tzinfo=timezone.utc)
        notifications.append(
            NotificationOut(
                id=notification.id,
                type=notification.notification_type,
                appointment_id=appointment.id,
                pet_id=pet.id,
                pet_name=pet.name,
                sender_name=(
                    "Appointment request"
                    if notification.notification_type == "appointment_request"
                    else "Appointment reminder"
                ),
                body=notification.body,
                sent_at=created_at.isoformat().replace("+00:00", "Z"),
            )
        )

    notifications.sort(key=lambda notification: (notification.sent_at, notification.id), reverse=True)
    notifications = notifications[:10]

    return NotificationPage(
        data=notifications,
        unread_count=unread_message_count + unread_appointment_count,
    )


@router.post("/{notification_id}/read", status_code=204)
def mark_notification_read(
    notification_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    notification = db.scalar(
        select(AppointmentNotification).where(
            AppointmentNotification.id == notification_id,
            AppointmentNotification.recipient_id == current_user.id,
        )
    )
    if notification is None:
        raise AppError(404, "NOT_FOUND", "Notification not found")
    if not notification.is_read:
        notification.is_read = True
        db.commit()
    return Response(status_code=204)