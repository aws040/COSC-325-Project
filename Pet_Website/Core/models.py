"""SQLAlchemy models. These mirror database/schema.sql, which is the source of truth
for the tables on MySQL (the app does NOT create tables from here; only the tests do)."""
from datetime import date, datetime
from typing import Optional

from sqlalchemy import (BigInteger, Boolean, CheckConstraint, Date, DateTime, Enum, FetchedValue, Index,
                        ForeignKey, Index, Integer, Numeric, String, Text, UniqueConstraint, func)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from Core.database import Base

# BIGINT on MySQL. SQLite (used only by the automated tests) needs plain INTEGER
# for auto-incrementing primary keys.
ID = BigInteger().with_variant(Integer, "sqlite")

PET_CATEGORIES = ("dog", "cat", "bird", "small_mammal", "reptile", "other")
HISTORY_TYPES = ("vaccination", "checkup", "illness", "medication", "surgery", "other")
APPOINTMENT_STATUSES = ("pending", "confirmed", "cancelled", "completed")
APPOINTMENT_NOTIFICATION_TYPES = (
    "appointment_request", "appointment_reminder_24h", "appointment_reminder_30m")


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(ID, primary_key=True, autoincrement=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    first_name: Mapped[str] = mapped_column(String(100), nullable=False)
    last_name: Mapped[str] = mapped_column(String(100), nullable=False)
    phone: Mapped[Optional[str]] = mapped_column(String(30))
    is_veterinarian: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), server_onupdate=FetchedValue())

    veterinarian_profile: Mapped[Optional["VeterinarianProfile"]] = relationship(
        back_populates="user", uselist=False,
        cascade="all, delete-orphan", passive_deletes=True)
    pets: Mapped[list["Pet"]] = relationship(
        back_populates="owner", cascade="all, delete-orphan", passive_deletes=True)


class VeterinarianProfile(Base):
    __tablename__ = "veterinarian_profiles"

    user_id: Mapped[int] = mapped_column(
        ID, ForeignKey("users.id", ondelete="CASCADE"),
        primary_key=True, autoincrement=False)
    clinic_name: Mapped[Optional[str]] = mapped_column(String(150))
    license_number: Mapped[Optional[str]] = mapped_column(String(100))
    specialty: Mapped[Optional[str]] = mapped_column(String(100))
    bio: Mapped[Optional[str]] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), server_onupdate=FetchedValue())

    user: Mapped["User"] = relationship(back_populates="veterinarian_profile", lazy="joined")


class Pet(Base):
    __tablename__ = "pets"

    id: Mapped[int] = mapped_column(ID, primary_key=True, autoincrement=True)
    owner_id: Mapped[int] = mapped_column(
        ID, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    category: Mapped[str] = mapped_column(
        Enum(*PET_CATEGORIES, name="pet_category"), nullable=False)
    species: Mapped[str] = mapped_column(String(50), nullable=False)  # species / common name
    scientific_name: Mapped[Optional[str]] = mapped_column(String(150))
    breed: Mapped[Optional[str]] = mapped_column(String(100))
    sex: Mapped[str] = mapped_column(
        Enum("male", "female", "unknown", name="pet_sex"), nullable=False, default="unknown")
    date_of_birth: Mapped[Optional[date]] = mapped_column(Date)
    date_of_birth_is_estimate: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    with_you_since: Mapped[Optional[date]] = mapped_column(Date)
    weight_kg: Mapped[Optional[float]] = mapped_column(
        Numeric(precision=7, scale=3, asdecimal=False))
    weight_recorded_on: Mapped[Optional[date]] = mapped_column(Date)
    microchip_number: Mapped[Optional[str]] = mapped_column(String(20))
    photo_filename: Mapped[Optional[str]] = mapped_column(String(64))
    veterinarian_id: Mapped[Optional[int]] = mapped_column(
        ID, ForeignKey("veterinarian_profiles.user_id", ondelete="SET NULL"))
    veterinarian_name_other: Mapped[Optional[str]] = mapped_column(String(150))
    diet: Mapped[Optional[str]] = mapped_column(Text)  # diet, habitat and handling notes
    allergies: Mapped[Optional[str]] = mapped_column(Text)
    medications: Mapped[Optional[str]] = mapped_column(Text)
    activity_level: Mapped[Optional[str]] = mapped_column(
        Enum("low", "moderate", "high", name="pet_activity"))
    activity_notes: Mapped[Optional[str]] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), server_onupdate=FetchedValue())

    owner: Mapped["User"] = relationship(back_populates="pets")
    veterinarian: Mapped[Optional["VeterinarianProfile"]] = relationship(lazy="joined")


class CareTask(Base):
    __tablename__ = "care_tasks"

    id: Mapped[int] = mapped_column(ID, primary_key=True, autoincrement=True)
    pet_id: Mapped[int] = mapped_column(
        ID, ForeignKey("pets.id", ondelete="CASCADE"), nullable=False)
    title: Mapped[str] = mapped_column(String(150), nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text)
    due_date: Mapped[Optional[date]] = mapped_column(Date)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), server_onupdate=FetchedValue())

    __table_args__ = (
        Index("idx_care_tasks_pet_completed_due", "pet_id", "completed_at", "due_date"),
    )


class HealthHistoryEntry(Base):
    __tablename__ = "health_history_entries"

    id: Mapped[int] = mapped_column(ID, primary_key=True, autoincrement=True)
    pet_id: Mapped[int] = mapped_column(
        ID, ForeignKey("pets.id", ondelete="CASCADE"), nullable=False)
    entry_type: Mapped[str] = mapped_column(
        Enum(*HISTORY_TYPES, name="history_entry_type"), nullable=False)
    title: Mapped[str] = mapped_column(String(150), nullable=False)
    entry_date: Mapped[date] = mapped_column(Date, nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text)
    recorded_by: Mapped[Optional[int]] = mapped_column(
        ID, ForeignKey("users.id", ondelete="SET NULL"))
    # The role the author had WHEN they wrote it, so the label stays right even if the
    # vet is later unassigned or deletes their account.
    author_role: Mapped[str] = mapped_column(
        Enum("owner", "veterinarian", name="history_author_role"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), server_onupdate=FetchedValue())

    recorder: Mapped[Optional["User"]] = relationship(lazy="joined", foreign_keys=[recorded_by])

class Conversation(Base):
    __tablename__ = "conversations"

    id: Mapped[int] = mapped_column(ID, primary_key=True, autoincrement=True)
    pet_id: Mapped[int] = mapped_column(ID, ForeignKey("pets.id", ondelete="CASCADE"), nullable=False)
    owner_id: Mapped[int] = mapped_column(ID, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    vet_id: Mapped[int] = mapped_column(ID, ForeignKey("veterinarian_profiles.user_id", ondelete="CASCADE"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), server_onupdate=FetchedValue())

    __table_args__ = (
        UniqueConstraint("pet_id", "owner_id", "vet_id", name="uq_pet_owner_vet_conversation"),
    )

    pet: Mapped["Pet"] = relationship()
    veterinarian: Mapped["VeterinarianProfile"] = relationship()
    messages: Mapped[list["Message"]] = relationship(
        back_populates="conversation", cascade="all, delete-orphan", passive_deletes=True,
        order_by=lambda: (Message.created_at, Message.id),
    )


class Message(Base):
    __tablename__ = "messages"

    id: Mapped[int] = mapped_column(ID, primary_key=True, autoincrement=True)
    conversation_id: Mapped[int] = mapped_column(ID, ForeignKey("conversations.id", ondelete="CASCADE"), nullable=False, index=True)
    sender_id: Mapped[int] = mapped_column(ID, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    is_read: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    read_at: Mapped[Optional[datetime]] = mapped_column(DateTime)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), index=True)

    conversation: Mapped["Conversation"] = relationship(back_populates="messages")


class Appointment(Base):
    __tablename__ = "appointments"

    id: Mapped[int] = mapped_column(ID, primary_key=True, autoincrement=True)
    pet_id: Mapped[int] = mapped_column(ID, ForeignKey("pets.id", ondelete="CASCADE"), nullable=False)
    owner_id: Mapped[int] = mapped_column(ID, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    veterinarian_id: Mapped[int] = mapped_column(
        ID, ForeignKey("veterinarian_profiles.user_id", ondelete="CASCADE"), nullable=False)
    title: Mapped[str] = mapped_column(String(100), nullable=False)
    starts_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    ends_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    time_zone: Mapped[str] = mapped_column(String(64), nullable=False)
    status: Mapped[str] = mapped_column(
        Enum(*APPOINTMENT_STATUSES, name="appointment_status"), nullable=False,
        default="pending", server_default="pending")
    location: Mapped[str] = mapped_column(String(200), nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), server_onupdate=FetchedValue())

    __table_args__ = (
        CheckConstraint("ends_at > starts_at", name="chk_appointments_time"),
        Index("idx_appointments_owner_start", "owner_id", "starts_at"),
        Index("idx_appointments_vet_start", "veterinarian_id", "starts_at"),
    )

    pet: Mapped["Pet"] = relationship(lazy="joined")
    veterinarian: Mapped["VeterinarianProfile"] = relationship(lazy="joined")


class AppointmentNotification(Base):
    __tablename__ = "appointment_notifications"

    id: Mapped[int] = mapped_column(ID, primary_key=True, autoincrement=True)
    appointment_id: Mapped[int] = mapped_column(
        ID, ForeignKey("appointments.id", ondelete="CASCADE"), nullable=False)
    recipient_id: Mapped[int] = mapped_column(
        ID, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    notification_type: Mapped[str] = mapped_column(String(40), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    is_read: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    __table_args__ = (
        CheckConstraint(
            "notification_type IN ('appointment_request', 'appointment_reminder_24h', "
            "'appointment_reminder_30m')",
            name="chk_appointment_notification_type"),
        UniqueConstraint(
            "appointment_id", "recipient_id", "notification_type",
            name="uq_appointment_notification_recipient_type"),
        Index("idx_appointment_notifications_recipient_read", "recipient_id", "is_read", "created_at"),
    )

    appointment: Mapped["Appointment"] = relationship()
    recipient: Mapped["User"] = relationship()
