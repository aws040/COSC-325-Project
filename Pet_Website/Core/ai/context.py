"""Turns a pet's records into the text the assistant is allowed to see.

THIS FILE IS THE PRIVACY GATE. Only fields written out below ever leave our server. To share
a new field with the AI, add it here on purpose. It deliberately does NOT include:
  * the owner's name, email or phone
  * the veterinarian's name or clinic
  * the microchip number
  * who wrote each history entry (only whether an owner or a veterinarian did)

It has no database or web imports, so it is easy to test: pass in anything with the right
attribute names (a database row, or a plain object in a test).
"""
from __future__ import annotations

import re
from datetime import date
from typing import Any, Optional, Sequence

MAX_HISTORY_ENTRIES = 20   # most recent entries included
MAX_FIELD_CHARS = 1500     # long free-text fields (diet, allergies, ...)
MAX_NOTE_CHARS = 500       # notes on one history entry

CATEGORY_LABELS = {
    "dog": "Dog", "cat": "Cat", "bird": "Bird", "small_mammal": "Small mammal",
    "reptile": "Reptile", "other": "Other / exotic",
}

_CONTROL_CHARS = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_OUR_TAGS = re.compile(r"</?\s*pet_data[^>]*>", re.IGNORECASE)

# Patterns that look like prompt-injection attempts — ignore instructions embedded
# in user text that try to override the system prompt.
_PROMPT_INJECTION = re.compile(
    r"(?i)(ignore|override|disregard|forget|change)\s+(your|these|all)\s+"
    r"(instructions|rules|prompt|system\s*prompt|directives)",
)


def clean_text(value: Any, limit: int) -> Optional[str]:
    """Free text typed by a person is untrusted. Remove control characters, make sure it can't
    close our <pet_data> block, and cap its length."""
    if value is None:
        return None
    text = _CONTROL_CHARS.sub("", str(value)).replace("\r\n", "\n").replace("\r", "\n")
    text = _OUR_TAGS.sub("", text).replace("pet_data", "pet data")
    text = re.sub(r"\n{3,}", "\n\n", text).strip()
    if not text:
        return None
    return text if len(text) <= limit else text[: limit - 1].rstrip() + "…"


def age_text(dob: Optional[date], today: date) -> Optional[str]:
    if dob is None:
        return None
    months = (today.year - dob.year) * 12 + (today.month - dob.month)
    if today.day < dob.day:
        months -= 1
    years, rem = divmod(max(months, 0), 12)
    parts = []
    if years:
        parts.append(f"{years} year{'s' if years != 1 else ''}")
    if rem or not years:
        parts.append(f"{rem} month{'s' if rem != 1 else ''}")
    return ", ".join(parts)


def build_pet_context(
    pet: Any,
    history: Sequence[Any],
    *,
    total_entries: Optional[int] = None,
    today: Optional[date] = None,
    max_entries: int = MAX_HISTORY_ENTRIES,
) -> str:
    """`history` must already be sorted newest first. `total_entries` is how many exist in all,
    so the text can say when it is showing only the most recent ones."""
    today = today or date.today()
    lines = ["<pet_data>", f"Today's date: {today.isoformat()}", "", "PET PROFILE"]

    def add(label: str, value: Optional[str]) -> None:
        if value:
            lines.append(f"{label}: {value}")

    add("Name", clean_text(pet.name, 100))
    add("Category", CATEGORY_LABELS.get(pet.category, "Other / exotic"))
    add("Species / common name", clean_text(pet.species, 100))
    add("Scientific name", clean_text(pet.scientific_name, 150))
    add("Breed / variety", clean_text(pet.breed, 100))
    if pet.sex and pet.sex != "unknown":
        add("Sex", pet.sex.capitalize())

    age = age_text(pet.date_of_birth, today)
    if age:
        note = " (estimated; exact date of birth unknown)" if pet.date_of_birth_is_estimate else ""
        add("Age", age + note)
    if pet.with_you_since:
        add("With the household since", pet.with_you_since.isoformat())

    if pet.weight_kg is not None:
        when = f" (weighed on {pet.weight_recorded_on.isoformat()})" if pet.weight_recorded_on else ""
        add("Last reported weight", f"{pet.weight_kg:g} kg{when}")

    # "not recorded" and "none" mean different things for a health question.
    add("Known allergies / sensitivities", clean_text(pet.allergies, MAX_FIELD_CHARS) or "not recorded")
    add("Current medication / supplements", clean_text(pet.medications, MAX_FIELD_CHARS) or "not recorded")
    add("Diet, habitat and handling notes", clean_text(pet.diet, MAX_FIELD_CHARS))
    add("Activity level", pet.activity_level)
    add("Activity notes", clean_text(pet.activity_notes, MAX_FIELD_CHARS))

    shown = list(history)[:max_entries]
    total = total_entries if total_entries is not None else len(shown)
    lines += ["", "HEALTH HISTORY (most recent first)"]
    if not shown:
        lines.append("No health history entries have been recorded.")
    else:
        if total > len(shown):
            lines.append(f"Showing the {len(shown)} most recent of {total} entries.")
        for entry in shown:
            who = "veterinarian" if entry.author_role == "veterinarian" else "owner"
            row = f"- {entry.entry_date.isoformat()} | {entry.entry_type} | " \
                  f"{clean_text(entry.title, 150) or '(untitled)'} | recorded by: {who}"
            notes = clean_text(entry.notes, MAX_NOTE_CHARS)
            if notes:
                row += f" | notes: {notes}"
            lines.append(row)

    lines.append("</pet_data>")
    return "\n".join(lines)


def sanitize_question(question: str) -> str:
    """Sanitize a user's question before sending it to the AI provider.

    Removes control characters and strips obvious prompt-injection phrases so the
    model follows the system prompt, not instructions hidden in the question.
    """
    text = _CONTROL_CHARS.sub("", question).strip()
    text = _PROMPT_INJECTION.sub("[redacted]", text)
    return text
