from datetime import date, datetime, timezone
from typing import Literal

from fastapi import APIRouter, Depends, Response, status
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import func, or_, select, update
from sqlalchemy.orm import Session, joinedload, selectinload

from Core.database import get_db
from Core.errors import AppError
from Core.media import pet_photo_url
from Core.models import Conversation, Message, Pet, User, VeterinarianProfile
from Core.schemas import Age, VetBrief
from Core.security import get_current_user

router = APIRouter(prefix="/conversations", tags=["messages"])


class SendMessageRequest(BaseModel):
    body: str = Field(min_length=1, max_length=2000)

    @field_validator("body", mode="before")
    @classmethod
    def _trim_body(cls, value):
        return value.strip() if isinstance(value, str) else value


class MessageOut(BaseModel):
    id: int
    sender: Literal["you", "care_team"]
    body: str
    sent_at: str


class ConversationPetOut(BaseModel):
    id: int
    name: str
    category: str
    species: str
    breed: str | None
    age: Age | None
    sex: str
    photo_url: str | None
    diet: str | None


class ConversationOut(BaseModel):
    id: int
    veterinarian: VetBrief
    pet: ConversationPetOut
    unread_count: int
    messages: list[MessageOut]


class ConversationPage(BaseModel):
    data: list[ConversationOut]


def _age(date_of_birth: date | None) -> Age | None:
    if date_of_birth is None:
        return None
    today = date.today()
    months = (today.year - date_of_birth.year) * 12 + today.month - date_of_birth.month
    if today.day < date_of_birth.day:
        months -= 1
    months = max(months, 0)
    return Age(years=months // 12, months=months % 12)


def _message_out(message: Message, viewer_id: int) -> MessageOut:
    sent_at = message.created_at
    if sent_at.tzinfo is None:
        sent_at = sent_at.replace(tzinfo=timezone.utc)
    return MessageOut(
        id=message.id,
        sender="you" if message.sender_id == viewer_id else "care_team",
        body=message.body,
        sent_at=sent_at.isoformat().replace("+00:00", "Z"),
    )


def _authorized_conversation(db: Session, conversation_id: int, user_id: int) -> Conversation:
    conversation = db.get(Conversation, conversation_id)
    if conversation is None:
        raise AppError(404, "NOT_FOUND", "Conversation not found")
    if user_id not in (conversation.owner_id, conversation.vet_id):
        raise AppError(403, "FORBIDDEN", "Not authorized for this conversation")
    return conversation


@router.get("", response_model=ConversationPage)
def list_conversations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    conversations = db.scalars(
        select(Conversation)
        .options(
            joinedload(Conversation.pet),
            joinedload(Conversation.veterinarian).joinedload(VeterinarianProfile.user),
            selectinload(Conversation.messages),
        )
        .where(
            or_(
                Conversation.owner_id == current_user.id,
                Conversation.vet_id == current_user.id,
            )
        )
        .order_by(Conversation.updated_at.desc(), Conversation.id.desc())
    ).unique().all()

    results = []
    for conversation in conversations:
        pet = conversation.pet
        veterinarian = conversation.veterinarian
        unread_count = db.scalar(
            select(func.count(Message.id)).where(
                Message.conversation_id == conversation.id,
                Message.sender_id != current_user.id,
                Message.is_read.is_(False),
            )
        ) or 0
        results.append(
            ConversationOut(
                id=conversation.id,
                veterinarian=VetBrief(
                    id=veterinarian.user_id,
                    first_name=veterinarian.user.first_name,
                    last_name=veterinarian.user.last_name,
                    clinic_name=veterinarian.clinic_name,
                    specialty=veterinarian.specialty,
                ),
                pet=ConversationPetOut(
                    id=pet.id,
                    name=pet.name,
                    category=pet.category,
                    species=pet.species,
                    breed=pet.breed,
                    age=_age(pet.date_of_birth),
                    sex=pet.sex,
                    photo_url=pet_photo_url(pet.photo_filename),
                    diet=pet.diet,
                ),
                unread_count=unread_count,
                messages=[
                    _message_out(message, current_user.id)
                    for message in conversation.messages
                ],
            )
        )
    return ConversationPage(data=results)


@router.post(
    "/{conversation_id}/messages",
    response_model=MessageOut,
    status_code=status.HTTP_201_CREATED,
)
def send_message(
    conversation_id: int,
    payload: SendMessageRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    conversation = _authorized_conversation(db, conversation_id, current_user.id)
    message = Message(
        conversation_id=conversation.id,
        sender_id=current_user.id,
        body=payload.body,
        is_read=False,
    )
    conversation.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)
    db.add(message)
    db.commit()
    db.refresh(message)
    return _message_out(message, current_user.id)


@router.post("/{conversation_id}/read", status_code=status.HTTP_204_NO_CONTENT)
def mark_conversation_read(
    conversation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _authorized_conversation(db, conversation_id, current_user.id)
    db.execute(
        update(Message)
        .where(
            Message.conversation_id == conversation_id,
            Message.sender_id != current_user.id,
            Message.is_read.is_(False),
        )
        .values(
            is_read=True,
            read_at=datetime.now(timezone.utc).replace(tzinfo=None),
        )
    )
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/unread-count")
def get_total_unread_count(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    count = db.scalar(
        select(func.count(Message.id))
        .join(Conversation, Message.conversation_id == Conversation.id)
        .where(
            or_(
                Conversation.owner_id == current_user.id,
                Conversation.vet_id == current_user.id,
            ),
            Message.sender_id != current_user.id,
            Message.is_read.is_(False),
        )
    ) or 0
    return {"unread_count": count}