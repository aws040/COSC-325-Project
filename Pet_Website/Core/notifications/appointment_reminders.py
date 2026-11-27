"""Create in-app reminders for confirmed appointments."""
import asyncio
import logging
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session

from Core.database import SessionLocal
from Core.models import Appointment, AppointmentNotification

logger = logging.getLogger(__name__)
REMINDER_INTERVAL_SECONDS = 60
REMINDER_OFFSETS = (
    ("appointment_reminder_24h", timedelta(hours=24)),
    ("appointment_reminder_30m", timedelta(minutes=30)),
)


def appointment_time_label(appointment: Appointment) -> str:
    starts_at = appointment.starts_at.replace(tzinfo=timezone.utc)
    local_start = starts_at.astimezone(ZoneInfo(appointment.time_zone))
    return local_start.strftime("%b %d, %Y at %I:%M %p %Z")


def process_due_appointment_reminders(
    db: Session, *, now: datetime | None = None,
) -> int:
    """Persist each due reminder once for both the owner and assigned veterinarian."""
    instant = now or datetime.now(timezone.utc)
    if instant.tzinfo is None:
        instant = instant.replace(tzinfo=timezone.utc)
    now_utc = instant.astimezone(timezone.utc).replace(tzinfo=None)

    appointments = db.scalars(
        select(Appointment)
        .where(
            Appointment.status == "confirmed",
            Appointment.starts_at > now_utc,
            Appointment.starts_at <= now_utc + timedelta(hours=24),
        )
        .order_by(Appointment.starts_at, Appointment.id)
    ).unique().all()

    created = 0
    for appointment in appointments:
        when = appointment_time_label(appointment)
        for notification_type, offset in REMINDER_OFFSETS:
            if appointment.starts_at - offset > now_utc:
                continue
            for recipient_id in (appointment.owner_id, appointment.veterinarian_id):
                exists = db.scalar(
                    select(AppointmentNotification.id).where(
                        AppointmentNotification.appointment_id == appointment.id,
                        AppointmentNotification.recipient_id == recipient_id,
                        AppointmentNotification.notification_type == notification_type,
                    ).limit(1)
                )
                if exists is not None:
                    continue
                db.add(AppointmentNotification(
                    appointment_id=appointment.id,
                    recipient_id=recipient_id,
                    notification_type=notification_type,
                    body=(
                        f"Reminder: {appointment.title} for {appointment.pet.name} is "
                        f"scheduled for {when} at {appointment.location}."
                    ),
                ))
                created += 1

    if created:
        db.commit()
    return created


def _process_with_session() -> None:
    with SessionLocal() as db:
        process_due_appointment_reminders(db)


async def run_appointment_reminder_worker() -> None:
    """Poll once a minute; persisted unique keys make repeated runs idempotent."""
    while True:
        await asyncio.sleep(REMINDER_INTERVAL_SECONDS)
        try:
            await asyncio.to_thread(_process_with_session)
        except Exception:
            logger.exception("Failed to process appointment reminders")