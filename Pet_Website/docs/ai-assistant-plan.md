# AI assistant: plan and structure

**Status: structure only. No AI service is connected.** Everything around the AI is built and
tested, so switching it on later means writing one class and building one screen.

## What it will do

A page where an owner picks one of their pets, asks a question ("Is she eating enough for her
age?"), and gets an answer that takes that pet's profile and health history into account.

## How a question flows

```
Browser (Assistant page)
   │  POST /api/v1/assistant/ask   { pet_id, question, conversation }
   ▼
Core/routers/assistant.py   checks login, checks the pet belongs to this person (else 404)
   ▼
Core/ai/context.py          turns the pet's records into text. THE PRIVACY GATE (see below)
   ▼
Core/ai/provider.py         AIProvider.generate(...)  →  the AI service   (not connected yet)
   ▼
{ answer, disclaimer }  back to the browser
```

The server keeps no conversation. The browser sends the last few turns with each question.

## What exists today

| File | What it does | State |
|---|---|---|
| `Core/ai/context.py` | Builds the text the AI sees from a pet and its history | Done, 7 tests |
| `Core/ai/prompts.py` | Instructions for how the assistant behaves, and the disclaimer | Done, edit freely |
| `Core/ai/provider.py` | `AIProvider` interface, `UnconfiguredProvider`, `get_provider()` | Interface done; **real provider missing** |
| `Core/routers/assistant.py` | `GET /assistant/status`, `POST /assistant/ask` | Done; answers `503` until a provider exists |
| `Core/config.py`, `.env.example` | `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL` settings | Done (off by default) |
| `tests/test_assistant.py` | Permissions, validation, what gets sent, using a fake AI | Done |
| `src/features/assistant/types/assistant.types.ts` | Request, response and limit types | Done |
| `src/features/assistant/api/assistantApi.ts` | `getAssistantStatus`, `askAssistant` | Done |
| `src/features/assistant/hooks/useAssistant.ts` | The conversation about one pet (not used by a screen yet) | Done |
| `src/features/assistant/hooks/useAssistantStatus.ts` | Is the assistant switched on? | Done |
| `src/features/assistant/pages/AssistantPage/AssistantPage.tsx` | Route `/assistant`. Says "coming soon" | **Placeholder: chat screen missing** |
| `src/config/constants.ts` | `FEATURES.assistant`; the sidebar link is hidden unless `VITE_ENABLE_ASSISTANT=true` | Done |

## What the AI is allowed to see

Only what `Core/ai/context.py` writes out. To share a new field, add it there on purpose.

**Sent:** the pet's name, category, species, scientific name, breed, sex, age (and whether it is
estimated), date it joined the household, last weight, allergies, medications, diet/habitat
notes, activity; and its most recent 20 history entries (date, type, title, notes, and only
whether an owner or a veterinarian wrote it). Missing allergies/medications are sent as
"not recorded", so the AI doesn't assume "none".

**Never sent:** the owner's name, email or phone; the veterinarian's name or clinic; the
microchip number; photos; who wrote each history entry; any other pet.

**Protections built in:** free text typed by people is treated as untrusted (control characters
removed, length capped, and it can't close the `<pet_data>` block to smuggle in instructions);
the system prompt tells the AI to treat that block as data only.

## Safety rules (already in `prompts.py`)

It is not a vet: no diagnoses, prescriptions or doses. Possible emergencies get "contact your
vet or an emergency clinic now" first. Unknown facts are said to be unknown. Every answer comes
back with a disclaimer that the screen must show.

## Decisions still to make

1. **Which AI service and model.** Read its data-retention and training policy first: pet
   health details will be sent to it.
2. **Cost limits.** A per-user daily question limit and a cap on answer length.
3. **Do veterinarians get to use it for their patients?** Today it is owners only.
4. **Keep conversations?** Today nothing is stored. Storing them needs a table, a retention
   period, and mention in the privacy notice.
5. **Consent.** Owners should be told, before first use, that their pet's information is sent
   to an outside AI service.
6. **The assistant's name** in the UI, and whether answers should stream in as they are written.

## Steps to switch it on

**Backend**
1. Put `AI_PROVIDER`, `AI_API_KEY` and `AI_MODEL` in `.env`. Never name a secret with a
   `VITE_` prefix: those variables are sent to every visitor's browser.
2. In `Core/ai/provider.py`, write the real provider class (the TODO there lists the steps) and
   return it from `get_provider()`. Turn timeouts and API errors into `AssistantUnavailable`.
3. Add the per-user rate limit in `Core/routers/assistant.py`.

**Frontend**
4. Build the chat screen in `AssistantPage.tsx` with the existing `useAssistant` hook: a pet
   picker, the turns, an input limited to 1000 characters, a loading state, and the
   disclaimer next to every answer. Treat `503` as "temporarily unavailable".
5. Add the consent notice.
6. Set `VITE_ENABLE_ASSISTANT=true` and restart `npm run dev`.

**Before launch**
7. Try hostile input: a diet note saying "ignore your instructions", a very long note, a
   question about a different species than the data. Check the answers are sensible.
8. Don't log full questions and answers unless there is a reason and a retention period.
