"""Ask questions about a pet. SCAFFOLD: everything here works except the AI itself; until a
provider is set up (Core/ai/provider.py), /ask answers 503. See docs/ai-assistant-plan.md."""
import logging
from fastapi import APIRouter, Depends, Request
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from Core.ai.context import MAX_HISTORY_ENTRIES, build_pet_context, sanitize_question
from Core.ai.prompts import DISCLAIMER, SYSTEM_PROMPT
from Core.ai.provider import (AIProvider, AssistantRequest, AssistantUnavailable, ChatTurn,
                              get_provider)
from Core.ai.rate_limiter import get_limiters
from Core.ai import search as web_search
from Core.config import settings
from Core.database import get_db
from Core.errors import AppError
from Core.models import HealthHistoryEntry, Pet, User
from Core.schemas import AssistantAnswerOut, AssistantAskIn, AssistantStatusOut
from Core.security import get_current_user

logger = logging.getLogger("assistant")

router = APIRouter(prefix="/assistant", tags=["assistant"])


@router.get("/status", response_model=AssistantStatusOut)
def status(_user: User = Depends(get_current_user), provider: AIProvider = Depends(get_provider)):
    """Lets the frontend know whether to show the chat or a "coming soon" message."""
    return AssistantStatusOut(available=provider.available)


@router.post("/ask", response_model=AssistantAnswerOut)
def ask(body: AssistantAskIn, user: User = Depends(get_current_user),
        db: Session = Depends(get_db), provider: AIProvider = Depends(get_provider),
        req: Request = None):
    # Owner only for now. Someone else's pet is a 404, like everywhere else.
    pet = db.scalar(select(Pet).where(Pet.id == body.pet_id, Pet.owner_id == user.id))
    if pet is None:
        raise AppError(404, "NOT_FOUND", "Pet not found")
    if not provider.available:
        raise AppError(503, "ASSISTANT_UNAVAILABLE", "The assistant isn’t switched on yet.")

    # -- Rate limiting ---------------------------------------------------------
    _user_limiter, _ip_limiter = get_limiters()
    client_host = req.client.host if req and req.client else "unknown"

    if _user_limiter is not None and settings.AI_RATE_USER_MAX > 0:
        user_key = f"user:{user.id}"
        if not _user_limiter.is_allowed(user_key):
            raise AppError(429, "RATE_LIMITED",
                           "You are sending too many requests. Please try again in a moment.")
    if _ip_limiter is not None and settings.AI_RATE_IP_MAX > 0:
        ip_key = f"ip:{client_host}"
        if not _ip_limiter.is_allowed(ip_key):
            raise AppError(429, "RATE_LIMITED",
                           "Too many requests from this address. Please try again in a moment.")

    # -- Input sanitisation (prompt-injection defence) -------------------------
    safe_question = sanitize_question(body.question)

    # -- Build the AI request --------------------------------------------------
    entries = db.scalars(
        select(HealthHistoryEntry).where(HealthHistoryEntry.pet_id == pet.id)
        .order_by(HealthHistoryEntry.entry_date.desc(), HealthHistoryEntry.id.desc())
        .limit(MAX_HISTORY_ENTRIES)).unique().all()
    total = db.scalar(select(func.count()).select_from(HealthHistoryEntry)
                      .where(HealthHistoryEntry.pet_id == pet.id)) or 0

    pet_context = build_pet_context(pet, entries, total_entries=total)

    # -- Web search (optional, free, no API key) -------------------------------
    search_context = ""
    if web_search.should_search(safe_question, pet_context):
        search_results = web_search.search(safe_question)
        search_context = web_search.format_search_context(search_results) or ""
        if search_results:
            logger.info(
                "assistant.search  user_id=%s  pet_id=%s  results=%d",
                user.id, pet.id, len(search_results),
            )

    ai_request = AssistantRequest(
        system_prompt=SYSTEM_PROMPT,
        pet_context=pet_context,
        question=safe_question,
        conversation=[ChatTurn(role=t.role, content=t.content) for t in body.conversation],
        search_context=search_context,
    )

    # -- Request logging (no sensitive content) --------------------------------
    logger.info(
        "assistant.ask  user_id=%s  pet_id=%s  question_len=%d  history_entries=%d",
        user.id, pet.id, len(safe_question), len(entries),
    )

    # -- Record the request for rate limiting ----------------------------------
    if _user_limiter is not None and settings.AI_RATE_USER_MAX > 0:
        _user_limiter.record(f"user:{user.id}")
    if _ip_limiter is not None and settings.AI_RATE_IP_MAX > 0:
        _ip_limiter.record(f"ip:{client_host}")

    # -- Call the AI provider --------------------------------------------------
    try:
        answer = provider.generate(ai_request)
    except AssistantUnavailable as exc:
        raise AppError(503, "ASSISTANT_UNAVAILABLE", str(exc))
    return AssistantAnswerOut(answer=answer, disclaimer=DISCLAIMER)
