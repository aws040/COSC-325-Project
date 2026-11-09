"""Pydantic models: what the API accepts and returns (see docs/api-endpoints.md)."""
from datetime import date, datetime
from typing import Annotated, Literal, Optional

from pydantic import (BaseModel, ConfigDict, EmailStr, Field, StringConstraints,
                      field_serializer, field_validator, model_validator)

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
Species = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50)]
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


class VetPage(BaseModel):
    data: list[VetPublic]
    page: int
    limit: int
    total: int


# ---------------------------------------------------------------- pets
class _PetTextCleaning(BaseModel):
    _clean = field_validator("breed", "veterinarian_name_other", "diet", "activity_notes",
                             mode="before", check_fields=False)(_blank_to_none)

    @field_validator("date_of_birth", check_fields=False)
    @classmethod
    def _not_future(cls, v):
        if v is not None and v > date.today():
            raise ValueError("date_of_birth cannot be in the future")
        return v

    @field_validator("species", check_fields=False)
    @classmethod
    def _lower_species(cls, v):
        return v.lower() if isinstance(v, str) else v


class PetCreate(_PetTextCleaning):
    name: Name
    species: Species
    breed: Optional[str] = Field(default=None, max_length=100)
    sex: Sex = "unknown"
    date_of_birth: Optional[date] = None
    veterinarian_id: Optional[int] = None
    veterinarian_name_other: Optional[str] = Field(default=None, max_length=150)
    diet: Optional[str] = None
    activity_level: Optional[Activity] = None
    activity_notes: Optional[str] = None

    @model_validator(mode="after")
    def _one_vet_source(self):
        if self.veterinarian_id is not None and self.veterinarian_name_other:
            raise ValueError("send either veterinarian_id or veterinarian_name_other, not both")
        return self


class PetUpdate(_PetTextCleaning):
    name: Optional[Name] = None
    species: Optional[Species] = None
    breed: Optional[str] = Field(default=None, max_length=100)
    sex: Optional[Sex] = None
    date_of_birth: Optional[date] = None
    veterinarian_id: Optional[int] = None
    veterinarian_name_other: Optional[str] = Field(default=None, max_length=150)
    diet: Optional[str] = None
    activity_level: Optional[Activity] = None
    activity_notes: Optional[str] = None

    @model_validator(mode="after")
    def _required_not_null(self):
        for f in ("name", "species", "sex"):
            if f in self.model_fields_set and getattr(self, f) is None:
                raise ValueError(f"{f} cannot be null")
        return self


class Age(BaseModel):
    years: int
    months: int


class PetOut(UTCModel):
    id: int
    name: str
    species: str
    breed: Optional[str]
    sex: str
    date_of_birth: Optional[date]
    age: Optional[Age]
    veterinarian: Optional[VetBrief]
    veterinarian_name_other: Optional[str]
    diet: Optional[str]
    activity_level: Optional[str]
    activity_notes: Optional[str]
    created_at: datetime
    updated_at: datetime


class PetPage(BaseModel):
    data: list[PetOut]
    page: int
    limit: int
    total: int


# ---------------------------------------------------------------- health history
EntryType = Literal["vaccination", "checkup", "illness", "medication", "surgery", "other"]
Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=150)]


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
    can_edit: bool          # true if the logged-in user may edit/delete this entry
    created_at: datetime
    updated_at: datetime


class HistoryPage(BaseModel):
    data: list[HistoryOut]
    page: int
    limit: int
    total: int
