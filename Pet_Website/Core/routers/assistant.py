"""Ask questions about a pet. SCAFFOLD: everything here works except the AI itself; until a
provider is set up (Core/ai/provider.py), /ask answers 503. See docs/ai-assistant-plan.md."""
from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from Core.ai.context import MAX_HISTORY_ENTRIES, build_pet_context
from Core.ai.prompts import DISCLAIMER, SYSTEM_PROMPT
from Core.ai.provider import (AIProvider, AssistantRequest, AssistantUnavailable, ChatTurn,
                              get_provider)
from Core.database import get_db
from Core.errors import AppError
from Core.models import HealthHistoryEntry, Pet, User
from Core.schemas import AssistantAnswerOut, AssistantAskIn, AssistantStatusOut
from Core.security import get_current_user

router = APIRouter(prefix="/assistant", tags=["assistant"])


@router.get("/status", response_model=AssistantStatusOut)
def status(_user: User = Depends(get_current_user), provider: AIProvider = Depends(get_provider)):
    """Lets the frontend know whether to show the chat or a "coming soon" message."""
    return AssistantStatusOut(available=provider.available)


@router.post("/ask", response_model=AssistantAnswerOut)
def ask(body: AssistantAskIn, user: User = Depends(get_current_user),
        db: Session = Depends(get_db), provider: AIProvider = Depends(get_provider)):
    # Owner only for now. Someone else's pet is a 404, like everywhere else.
    pet = db.scalar(select(Pet).where(Pet.id == body.pet_id, Pet.owner_id == user.id))
    if pet is None:
        raise AppError(404, "NOT_FOUND", "Pet not found")
    if not provider.available:
        raise AppError(503, "ASSISTANT_UNAVAILABLE", "The assistant isn’t switched on yet.")

    entries = db.scalars(
        select(HealthHistoryEntry).where(HealthHistoryEntry.pet_id == pet.id)
        .order_by(HealthHistoryEntry.entry_date.desc(), HealthHistoryEntry.id.desc())
        .limit(MAX_HISTORY_ENTRIES)).unique().all()
    total = db.scalar(select(func.count()).select_from(HealthHistoryEntry)
                      .where(HealthHistoryEntry.pet_id == pet.id)) or 0

    request = AssistantRequest(
        system_prompt=SYSTEM_PROMPT,
        pet_context=build_pet_context(pet, entries, total_entries=total),
        question=body.question,
        conversation=[ChatTurn(role=t.role, content=t.content) for t in body.conversation],
    )
    try:
        answer = provider.generate(request)
    except AssistantUnavailable as exc:
        raise AppError(503, "ASSISTANT_UNAVAILABLE", str(exc))
    return AssistantAnswerOut(answer=answer, disclaimer=DISCLAIMER)
