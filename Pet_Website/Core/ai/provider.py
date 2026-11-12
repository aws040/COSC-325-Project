"""The seam between our app and whichever AI service we choose.

Nothing here talks to an AI yet. The rest of the app only knows about `AIProvider`, so
switching it on later means writing ONE class in this file and returning it from
`get_provider()`. Nothing else has to change.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Literal, Protocol

from Core.config import settings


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

    def __init__(self, reason: str = "The assistant isn’t switched on yet."):
        self.reason = reason

    def generate(self, request: AssistantRequest) -> str:
        raise AssistantUnavailable(self.reason)


# TODO (when switching the assistant on): write the real provider here, e.g.
#
#   class SomeProvider:
#       available = True
#       def __init__(self, api_key: str, model: str, timeout: int): ...
#       def generate(self, request: AssistantRequest) -> str:
#           # 1. send request.system_prompt as the system/instruction message
#           # 2. send request.pet_context + request.conversation + request.question as the messages
#           # 3. return the text of the reply; turn any timeout / API error into AssistantUnavailable
#
# then return it from get_provider() below. See docs/ai-assistant-plan.md.


def get_provider() -> AIProvider:
    """FastAPI dependency. Tests replace it with a fake provider."""
    name = (settings.AI_PROVIDER or "none").strip().lower()
    if name == "none":
        return UnconfiguredProvider()
    return UnconfiguredProvider(f"AI provider “{name}” isn’t implemented yet.")
