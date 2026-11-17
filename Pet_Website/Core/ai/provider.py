"""The seam between our app and whichever AI service we choose.

Nothing here talks to an AI yet. The rest of the app only knows about `AIProvider`, so
switching it on later means writing ONE class in this file and returning it from
`get_provider()`. Nothing else has to change.
"""
from __future__ import annotations

import logging
from dataclasses import dataclass, field
from typing import Literal, Protocol

from google import genai
from google.genai import types
from google.genai.errors import APIError, ClientError, ServerError

from Core.config import settings

log = logging.getLogger(__name__)


@dataclass(frozen=True)
class ChatTurn:
    role: Literal["user", "assistant"]
    content: str


@dataclass(frozen=True)
class AssistantRequest:
    """Everything a provider needs to produce one answer."""
    system_prompt: str   # how to behave (Core/ai/prompts.py)
    pet_context: str     # the pet's data, already filtered (Core/ai/context.py)
    question: str        # the new question
    conversation: list[ChatTurn] = field(default_factory=list)  # earlier turns, oldest first
    search_context: str = ""  # web search results with URLs (Core/ai/search.py)


class AssistantUnavailable(Exception):
    """The assistant can't answer right now (not set up, timed out, provider error).
    The message is safe to show to the user."""


class AIProvider(Protocol):
    available: bool

    def generate(self, request: AssistantRequest) -> str:
        """Return the assistant's answer as plain text. Raise AssistantUnavailable on failure."""
        ...


class UnconfiguredProvider:
    """Used until a real provider is set up. Every question gets a clean 503."""
    available = False

    def __init__(self, reason: str = "The assistant isn't switched on yet."):
        self.reason = reason

    def generate(self, request: AssistantRequest) -> str:
        raise AssistantUnavailable(self.reason)


class GeminiProvider:
    """Talks to Google Gemini via the google-genai SDK (free tier available)."""
    available = True

    def __init__(self, api_key: str, model: str):
        self._client = genai.Client(api_key=api_key)
        self._model_name = model

    def generate(self, request: AssistantRequest) -> str:
        # Combine pet context, search context, and conversation history into a single prompt
        context_parts = [request.pet_context]
        if request.search_context:
            context_parts.append(request.search_context)
        for turn in request.conversation:
            if turn.role == "user":
                context_parts.append(f"User: {turn.content}")
            else:
                context_parts.append(f"Assistant: {turn.content}")
        context_parts.append(f"User: {request.question}")
        prompt = "\n\n".join(context_parts)

        try:
            response = self._client.models.generate_content(
                model=self._model_name,
                contents=prompt,
                config=types.GenerateContentConfig(
                    system_instruction=request.system_prompt,
                    temperature=0.7,
                    max_output_tokens=1000,
                ),
            )
            # Safely extract text from response parts.
            # response.text raises ValueError if the response contains non-text parts
            # (e.g. executable_code), so we extract text parts manually.
            text_parts = []
            if response.candidates:
                for part in response.candidates[0].content.parts:
                    if hasattr(part, 'text') and part.text:
                        text_parts.append(part.text)
            text = " ".join(text_parts).strip()
            if not text:
                raise AssistantUnavailable("The assistant returned an empty response.")
            return text
        except ServerError as exc:
            raise AssistantUnavailable(
                "The assistant service reported an error. Please try again later."
            ) from exc
        except ClientError as exc:
            raise AssistantUnavailable(
                "The assistant service is unreachable right now. Please try again later."
            ) from exc
        except APIError as exc:
            raise AssistantUnavailable(
                "The assistant service is unreachable right now. Please try again later."
            ) from exc
        except Exception as exc:
            log.exception("Unexpected error calling Gemini API")
            raise AssistantUnavailable(
                "The assistant encountered an unexpected error. Please try again later."
            ) from exc


def get_provider() -> AIProvider:
    """FastAPI dependency. Tests replace it with a fake provider."""
    name = (settings.AI_PROVIDER or "none").strip().lower()
    if name == "none":
        return UnconfiguredProvider()
    if name == "gemini":
        if not settings.AI_API_KEY:
            return UnconfiguredProvider("AI_API_KEY is not set in the environment.")
        model = settings.AI_MODEL or "gemini-3.5-flash-lite"
        return GeminiProvider(api_key=settings.AI_API_KEY, model=model)
    return UnconfiguredProvider(f'AI provider "{name}" isn\'t implemented yet.')
