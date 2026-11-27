"""Pydantic models: what the API accepts and returns (see docs/api-endpoints.md)."""
import re
from datetime import date, datetime, timezone
from typing import Annotated, Literal, Optional
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import (BaseModel, ConfigDict, EmailStr, Field, StringConstraints,
                      ValidationInfo, field_serializer, field_validator, model_validator)

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
Species = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50)]
Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=150)]
Sex = Literal["male", "female", "unknown"]
Activity = Literal["low", "moderate", "high"]


def _blank_to_none(v):
    """Treat empty / whitespace-only text as 'not provided'."""
    if isinstance(v, str):
        v = v.strip()
        return v or None
    return v


class UTCModel(BaseModel):
    """Base for responses with timestamps. Adds the trailing Z (database stores UTC)."""

    @field_serializer("created_at", "updated_at", check_fields=False)
    def _utc(self, v: datetime) -> str:
        return v.replace(tzinfo=None).isoformat(timespec="seconds") + "Z"


# ---------------------------------------------------------------- auth / users
class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)
    first_name: Name
    last_name: Name
    phone: Optional[str] = Field(default=None, max_length=30)

    @field_validator("password")
    @classmethod
    def _password_bytes(cls, v: str) -> str:
        if len(v.encode("utf-8")) > 72:  # bcrypt only uses the first 72 bytes
            raise ValueError("password must be at most 72 bytes")
        return v

    _clean_phone = field_validator("phone", mode="before")(_blank_to_none)


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    email: str
    first_name: str
    last_name: str
    phone: Optional[str]
    is_veterinarian: bool


class AuthOut(BaseModel):
    token: str
    user: UserOut


class VetProfileIn(BaseModel):
    clinic_name: Optional[str] = Field(default=None, max_length=150)
    license_number: Optional[str] = Field(default=None, max_length=100)
    specialty: Optional[str] = Field(default=None, max_length=100)
    bio: Optional[str] = None

    _clean = field_validator("clinic_name", "license_number", "specialty", "bio",
                             mode="before")(_blank_to_none)


class VetProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    clinic_name: Optional[str]
    license_number: Optional[str]
    specialty: Optional[str]
    bio: Optional[str]


class ProfileOut(UTCModel):
    id: int
    email: str
    first_name: str
    last_name: str
    phone: Optional[str]
    is_veterinarian: bool
    veterinarian_profile: Optional[VetProfileOut]
    pet_count: int
    created_at: datetime


class UserUpdate(BaseModel):
    email: Optional[EmailStr] = None
    first_name: Optional[Name] = None
    last_name: Optional[Name] = None
    phone: Optional[str] = Field(default=None, max_length=30)

    _clean_phone = field_validator("phone", mode="before")(_blank_to_none)

    @model_validator(mode="after")
    def _required_not_null(self):
        for f in ("email", "first_name", "last_name"):
            if f in self.model_fields_set and getattr(self, f) is None:
                raise ValueError(f"{f} cannot be null")
        return self


# ---------------------------------------------------------------- veterinarians
class VetPublic(BaseModel):
    id: int
    first_name: str
    last_name: str
    clinic_name: Optional[str]
    specialty: Optional[str]


class VetBrief(BaseModel):
    id: int
    first_name: str
    last_name: str
    clinic_name: Optional[str]
    specialty: Optional[str]


class VetPage(BaseModel):
    data: list[VetPublic]
    page: int
    limit: int
    total: int


# ---------------------------------------------------------------- pets
Category = Literal["dog", "cat", "bird", "small_mammal", "reptile", "other"]  # keep in sync with models.PET_CATEGORIES
_TEXT_FIELDS = ("scientific_name", "breed", "veterinarian_name_other", "diet", "allergies",
                "medications", "activity_notes", "microchip_number")


class _PetChecks(BaseModel):
    """Cleaning and per-field rules shared by PetCreate and PetUpdate."""

    _clean = field_validator(*_TEXT_FIELDS, mode="before", check_fields=False)(_blank_to_none)

    @field_validator("date_of_birth", "with_you_since", "weight_recorded_on", check_fields=False)
    @classmethod
    def _not_future(cls, v, info: ValidationInfo):
        if v is not None and v > date.today():
            raise ValueError(f"{info.field_name} cannot be in the future")
        return v

    @field_validator("microchip_number", check_fields=False)
    @classmethod
    def _microchip(cls, v):
        if v is None:
            return v
        digits = re.sub(r"[\s-]", "", v)  # allow "985 112 000 123 456" or with dashes
        if not re.fullmatch(r"[0-9]{9,15}", digits):
            raise ValueError("microchip_number must be 9 to 15 digits")
        return digits

    @field_validator("weight_kg", check_fields=False)
    @classmethod
    def _round_weight(cls, v):
        return None if v is None else round(v, 3)


class PetCreate(_PetChecks):
    name: Name
    category: Category
    species: Species                                # species / common name, e.g. "Ball Python"
    scientific_name: Optional[str] = Field(default=None, max_length=150)
    breed: Optional[str] = Field(default=None, max_length=100)
    sex: Sex = "unknown"
    date_of_birth: Optional[date] = None
    date_of_birth_is_estimate: bool = False
    with_you_since: Optional[date] = None
    weight_kg: Optional[float] = Field(default=None, gt=0, le=9999)
    weight_recorded_on: Optional[date] = None
    microchip_number: Optional[str] = Field(default=None, max_length=40)
    veterinarian_id: Optional[int] = None
    veterinarian_name_other: Optional[str] = Field(default=None, max_length=150)
    diet: Optional[str] = None                      # diet, habitat and handling notes
    allergies: Optional[str] = None
    medications: Optional[str] = None
    activity_level: Optional[Activity] = None
    activity_notes: Optional[str] = None

    @model_validator(mode="after")
    def _consistency(self):
        if self.veterinarian_id is not None and self.veterinarian_name_other:
            raise ValueError("send either veterinarian_id or veterinarian_name_other, not both")
        if self.date_of_birth_is_estimate and self.date_of_birth is None:
            raise ValueError("date_of_birth_is_estimate needs a date_of_birth")
        if self.weight_kg is None and self.weight_recorded_on is not None:
            raise ValueError("weight_recorded_on needs a weight_kg")
        if self.weight_kg is not None and self.weight_recorded_on is None:
            self.weight_recorded_on = date.today()  # a weight with no date means "weighed today"
        return self


class PetUpdate(_PetChecks):
    """Every field optional. Rules that depend on the pet's current values are
    checked in the router, which can see them."""
    name: Optional[Name] = None
    category: Optional[Category] = None
    species: Optional[Species] = None
    scientific_name: Optional[str] = Field(default=None, max_length=150)
    breed: Optional[str] = Field(default=None, max_length=100)
    sex: Optional[Sex] = None
    date_of_birth: Optional[date] = None
    date_of_birth_is_estimate: Optional[bool] = None
    with_you_since: Optional[date] = None
    weight_kg: Optional[float] = Field(default=None, gt=0, le=9999)
    weight_recorded_on: Optional[date] = None
    microchip_number: Optional[str] = Field(default=None, max_length=40)
    veterinarian_id: Optional[int] = None
    veterinarian_name_other: Optional[str] = Field(default=None, max_length=150)
    diet: Optional[str] = None
    allergies: Optional[str] = None
    medications: Optional[str] = None
    activity_level: Optional[Activity] = None
    activity_notes: Optional[str] = None

    @model_validator(mode="after")
    def _required_not_null(self):
        for f in ("name", "category", "species", "sex", "date_of_birth_is_estimate"):
            if f in self.model_fields_set and getattr(self, f) is None:
                raise ValueError(f"{f} cannot be null")
        return self


class Age(BaseModel):
    years: int
    months: int


class PetOut(UTCModel):
    id: int
    name: str
    category: str
    species: str
    scientific_name: Optional[str]
    breed: Optional[str]
    sex: str
    date_of_birth: Optional[date]
    date_of_birth_is_estimate: bool
    age: Optional[Age]
    with_you_since: Optional[date]
    weight_kg: Optional[float]
    weight_recorded_on: Optional[date]
    microchip_number: Optional[str]
    photo_url: Optional[str]
    veterinarian: Optional[VetBrief]
    veterinarian_name_other: Optional[str]
    diet: Optional[str]
    allergies: Optional[str]
    medications: Optional[str]
    activity_level: Optional[str]
    activity_notes: Optional[str]
    created_at: datetime
    updated_at: datetime


class PetPage(BaseModel):
    data: list[PetOut]
    page: int
    limit: int
    total: int


# ---------------------------------------------------------------- care tasks
class _CareTaskChecks(BaseModel):
    # The parent pet and completion timestamp are controlled by the server.
    model_config = ConfigDict(extra="forbid")

    _clean_notes = field_validator("notes", mode="before", check_fields=False)(_blank_to_none)


class CareTaskCreate(_CareTaskChecks):
    title: Title
    notes: Optional[str] = Field(default=None, max_length=5000)
    due_date: Optional[date] = None


class CareTaskUpdate(_CareTaskChecks):
    title: Optional[Title] = None
    notes: Optional[str] = Field(default=None, max_length=5000)
    due_date: Optional[date] = None

    @model_validator(mode="after")
    def _required_not_null(self):
        if "title" in self.model_fields_set and self.title is None:
            raise ValueError("title cannot be null")
        return self


class CareTaskOut(UTCModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    pet_id: int
    title: str
    notes: Optional[str]
    due_date: Optional[date]
    completed_at: Optional[datetime]
    created_at: datetime
    updated_at: datetime

    @field_serializer("completed_at")
    def _completed_utc(self, v: Optional[datetime]) -> Optional[str]:
        return None if v is None else v.replace(tzinfo=None).isoformat(timespec="seconds") + "Z"


class CareTaskPage(BaseModel):
    data: list[CareTaskOut]
    page: int
    limit: int
    total: int


# ---------------------------------------------------------------- health history
EntryType = Literal["vaccination", "checkup", "illness", "medication", "surgery", "other"]


class _HistoryChecks(BaseModel):
    _clean_notes = field_validator("notes", mode="before", check_fields=False)(_blank_to_none)

    @field_validator("entry_date", check_fields=False)
    @classmethod
    def _not_future(cls, v):
        if v is not None and v > date.today():
            raise ValueError("entry_date cannot be in the future")
        return v


class HistoryCreate(_HistoryChecks):
    entry_type: EntryType
    title: Title
    entry_date: date
    notes: Optional[str] = None


class HistoryUpdate(_HistoryChecks):
    entry_type: Optional[EntryType] = None
    title: Optional[Title] = None
    entry_date: Optional[date] = None
    notes: Optional[str] = None

    @model_validator(mode="after")
    def _required_not_null(self):
        for f in ("entry_type", "title", "entry_date"):
            if f in self.model_fields_set and getattr(self, f) is None:
                raise ValueError(f"{f} cannot be null")
        return self


class RecorderBrief(BaseModel):
    id: int
    first_name: str
    last_name: str


class HistoryOut(UTCModel):
    id: int
    pet_id: int
    entry_type: str
    title: str
    entry_date: date
    notes: Optional[str]
    recorded_by: Optional[RecorderBrief]
    author_role: Literal["owner", "veterinarian"]  # drives the Owner-entered / Veterinarian-authored label
    can_edit: bool          # true if the logged-in user may edit/delete this entry (they wrote it)
    created_at: datetime
    updated_at: datetime


class HistoryPage(BaseModel):
    data: list[HistoryOut]
    page: int
    limit: int
    total: int


# ---------------------------------------------------------------- appointments
AppointmentStatus = Literal["pending", "confirmed", "cancelled", "completed"]
AppointmentTitle = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]


class AppointmentCreate(BaseModel):
    pet_id: int
    title: AppointmentTitle
    starts_at: datetime
    ends_at: datetime
    time_zone: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=64)]
    location: Optional[Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)]] = None
    notes: Optional[Annotated[str, StringConstraints(max_length=2000)]] = None

    @field_validator("starts_at", "ends_at")
    @classmethod
    def _utc_timestamp(cls, value: datetime) -> datetime:
        if value.utcoffset() is None:
            raise ValueError("timestamp must include a UTC offset")
        return value.astimezone(timezone.utc)

    @field_validator("time_zone")
    @classmethod
    def _known_time_zone(cls, value: str) -> str:
        try:
            ZoneInfo(value)
        except (ZoneInfoNotFoundError, ValueError):
            raise ValueError("time_zone must be a valid IANA time zone")
        return value

    _clean_optional_text = field_validator("location", "notes", mode="before")(_blank_to_none)

    @model_validator(mode="after")
    def _valid_interval(self):
        now = datetime.now(timezone.utc)
        if self.starts_at <= now:
            raise ValueError("starts_at must be in the future")
        if self.ends_at <= self.starts_at:
            raise ValueError("ends_at must be after starts_at")
        return self


class AppointmentStatusUpdate(BaseModel):
    status: AppointmentStatus


class AppointmentPetOut(BaseModel):
    id: int
    name: str
    species: str
    breed: Optional[str]
    photo_url: Optional[str]


class AppointmentOut(BaseModel):
    id: int
    owner_id: int
    title: str
    starts_at: str
    ends_at: str
    time_zone: str
    status: AppointmentStatus
    location: str
    notes: Optional[str]
    pet: AppointmentPetOut
    veterinarian: VetBrief


class AppointmentPage(BaseModel):
    data: list[AppointmentOut]
    page: int
    limit: int
    total: int


# ---------------------------------------------------------------- assistant (scaffold)
class AssistantTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=2000)


class AssistantAskIn(BaseModel):
    pet_id: int
    question: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)]
    conversation: list[AssistantTurn] = Field(default_factory=list, max_length=10)  # earlier turns, oldest first


class AssistantAnswerOut(BaseModel):
    answer: str
    disclaimer: str


class AssistantStatusOut(BaseModel):
    available: bool
