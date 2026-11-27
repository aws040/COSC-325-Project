# Pet_Website API Endpoints

Base URL: `/api/v1`
Format: JSON requests and responses (`Content-Type: application/json`)
Auth: `Authorization: Bearer <token>` on every endpoint except register and login.

## Conventions

- Timestamps are ISO 8601 UTC strings. Dates are `YYYY-MM-DD`.
- The owner of a pet is always taken from the auth token, never from the request body.
- A user can only see and change their own pets (an assigned vet can also read them). Requesting anyone else's pet returns `404`, not `403`, so IDs can't be probed.
- There is no limit on the number of pets per user. List endpoints are paginated instead.
- `password_hash` is never returned by any endpoint.
- Blank text fields are saved as `null`.
- The `/veterinarians` endpoints require a login token like everything else except register and login.

Error format (all errors):

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "name is required", "fields": { "name": "required" } } }
```

| Status | Meaning |
|---|---|
| 400 | Validation error |
| 401 | Missing or invalid token |
| 403 | You can see it but not change it (e.g. a vet editing an entry they didn't write) |
| 404 | Not found (or not yours) |
| 413 | Uploaded file too large |
| 409 | Conflict (e.g. email already registered) |

---

## Summary

| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/register` | Create an account |
| POST | `/auth/login` | Log in, receive token |
| POST | `/auth/logout` | Log out (client discards its token) |
| GET | `/users/me` | Get my profile |
| PATCH | `/users/me` | Update my profile |
| DELETE | `/users/me` | Delete my account (and my pets) |
| PUT | `/users/me/veterinarian-profile` | Become / update as a veterinarian |
| DELETE | `/users/me/veterinarian-profile` | Stop being a veterinarian |
| GET | `/users/me/patients` | (Vets) pets that list me as their vet |
| GET | `/veterinarians` | Search vets (for the pet form's vet picker) |
| GET | `/veterinarians/{id}` | One vet's public details |
| GET | `/pets` | List my pets |
| POST | `/pets` | Add a pet |
| GET | `/pets/{id}` | Get one pet |
| PATCH | `/pets/{id}` | Update a pet |
| DELETE | `/pets/{id}` | Delete a pet |
| PUT | `/pets/{id}/photo` | Upload or replace the pet's photo |
| DELETE | `/pets/{id}/photo` | Remove the pet's photo |
| GET | `/pets/{id}/history` | List a pet's health history |
| POST | `/pets/{id}/history` | Add a history entry |
| GET | `/history/{id}` | Get one entry |
| PATCH | `/history/{id}` | Update an entry |
| DELETE | `/history/{id}` | Delete an entry |
| GET | `/appointments` | List appointments for me or my assigned patients |
| POST | `/appointments` | Request an appointment for one of my pets |
| GET | `/appointments/{id}` | Get one appointment |
| PATCH | `/appointments/{id}` | Change an appointment's status |
| GET | `/notifications` | List recent unread messages and appointment alerts |
| POST | `/notifications/{id}/read` | Mark an appointment alert read |
| GET | `/pets/{pet_id}/care-tasks` | List a pet's care tasks |
| POST | `/pets/{pet_id}/care-tasks` | Create a care task |
| PATCH | `/pets/{pet_id}/care-tasks/{task_id}` | Edit a care task |
| POST | `/pets/{pet_id}/care-tasks/{task_id}/complete` | Complete a care task |
| DELETE | `/pets/{pet_id}/care-tasks/{task_id}` | Delete a care task |
| GET | `/assistant/status` | Is the AI assistant switched on? (scaffold) |
| POST | `/assistant/ask` | Ask a question about one of my pets (scaffold) |

---

## Notifications

### GET `/notifications`

Returns up to 10 most recent unread messages and appointment alerts, plus the total unread count:

```json
{
  "data": [
    {
      "id": 42,
      "type": "message",
      "conversation_id": 7,
      "pet_id": 3,
      "pet_name": "Biscuit",
      "sender_name": "Dr. Smith",
      "body": "I reviewed the update.",
      "sent_at": "2026-11-25T12:00:00Z"
    }
  ],
  "unread_count": 1
}
```

Appointment alerts use `type` values `appointment_request`, `appointment_reminder_24h`, or `appointment_reminder_30m`, include `appointment_id` instead of `conversation_id`, and have the same pet/sender/body/time fields. Request alerts go to the pet's assigned veterinarian. Reminder alerts go to both participants for confirmed appointments, once 24 hours and once 30 minutes before the start time.

Message alerts are derived from unread messages; mark them read with `POST /conversations/{id}/read`. `POST /notifications/{id}/read` marks an appointment alert read and only succeeds for its recipient (`404` otherwise). Both operations return `204`.

---

## Auth

### POST `/auth/register`

Request:

```json
{
  "email": "sam@example.com",
  "password": "at-least-8-chars",
  "first_name": "Sam",
  "last_name": "Rivera",
  "phone": "301-555-0100"
}
```

Response `201`:

```json
{ "token": "<jwt>", "user": { "id": 1, "email": "sam@example.com", "first_name": "Sam", "last_name": "Rivera", "phone": "301-555-0100", "is_veterinarian": false } }
```

Errors: `400` validation, `409` email already registered.

### POST `/auth/login`

Request: `{ "email": "...", "password": "..." }`
Response `200`: same shape as register. Error: `401` on wrong credentials (same message whether the email or the password was wrong).

### POST `/auth/logout`

Response `204`, no body. Tokens are stateless, so logging out means the browser deletes its stored token; the server does not keep a blocklist.

---

## Profile

### GET `/users/me`

Response `200`:

```json
{
  "id": 1,
  "email": "sam@example.com",
  "first_name": "Sam",
  "last_name": "Rivera",
  "phone": "301-555-0100",
  "is_veterinarian": false,
  "veterinarian_profile": null,
  "pet_count": 3,
  "created_at": "2026-11-09T14:00:00Z"
}
```

When `is_veterinarian` is true, `veterinarian_profile` is `{ "clinic_name", "license_number", "specialty", "bio" }`.

### PATCH `/users/me`

Send only the fields to change: `first_name`, `last_name`, `phone`, `email`.
Response `200`: updated profile. Errors: `400`, `409` (email taken).
Password changes belong on a separate endpoint (`POST /users/me/password`) added later.

### DELETE `/users/me`

Response `204`. Deletes the user and, through the database cascade, all of their pets.

### PUT `/users/me/veterinarian-profile`

Creates the vet profile (and sets `is_veterinarian = true`) or updates it if it exists.

```json
{ "clinic_name": "Fairland Animal Clinic", "license_number": "MD-12345", "specialty": "Small animals", "bio": "..." }
```

Response `200`: the updated profile from `GET /users/me`.

### DELETE `/users/me/veterinarian-profile`

Sets `is_veterinarian = false` and removes the vet profile. Pets that listed this person as their vet keep existing, with `veterinarian` set to `null`.
Response `204`.

---

## Veterinarians

### GET `/veterinarians`

Query: `q` (matches name or clinic), `page` (default 1), `limit` (default 20, max 100).
Response `200`:

```json
{
  "data": [
    { "id": 7, "first_name": "Priya", "last_name": "Shah", "clinic_name": "Fairland Animal Clinic", "specialty": "Small animals" }
  ],
  "page": 1, "limit": 20, "total": 1
}
```

Only public fields are exposed (no email, phone, or license number).

### GET `/veterinarians/{id}`

Response `200`: one object like the list item above. `404` if that user isn't a veterinarian.

---

## Pets

### Pet object

```json
{
  "id": 12,
  "name": "Juniper",
  "category": "reptile",
  "species": "Ball Python",
  "scientific_name": "Python regius",
  "breed": null,
  "sex": "female",
  "date_of_birth": "2023-04-12",
  "date_of_birth_is_estimate": true,
  "age": { "years": 3, "months": 7 },
  "with_you_since": "2024-03-01",
  "weight_kg": 1.2,
  "weight_recorded_on": "2026-10-20",
  "microchip_number": null,
  "photo_url": "/api/v1/media/pets/3f9a1c7e0b5d4e2a8c6f1d3b9e7a2c40.jpg",
  "veterinarian": {
    "id": 7, "first_name": "Elena", "last_name": "Rivera",
    "clinic_name": "Willow Veterinary", "specialty": "Exotic animal care"
  },
  "veterinarian_name_other": null,
  "diet": "Appropriately sized rodents. Warm, humid enclosure. Gentle, slow handling.",
  "allergies": null,
  "medications": null,
  "activity_level": null,
  "activity_notes": null,
  "created_at": "2026-11-09T14:05:00Z",
  "updated_at": "2026-11-09T14:05:00Z"
}
```

| Field | Notes |
|---|---|
| `category` | **Required.** `dog`, `cat`, `bird`, `small_mammal`, `reptile`, or `other`. The design labels these Dog, Cat, Bird, Small mammal, Reptile, and Other / Exotic. |
| `species` | **Required.** The species or common name as a person would type it, e.g. `Rabbit` or `Ball Python`. Capitalisation is kept. |
| `scientific_name` | Optional, e.g. `Python regius`. |
| `breed` | Optional breed or variety. |
| `sex` | `male`, `female`, or `unknown` (default). |
| `date_of_birth` | Optional. Never in the future. `age` is calculated from it by the server (`null` without a birth date). |
| `date_of_birth_is_estimate` | The "this date is an estimate" checkbox. Defaults to `false`. Only allowed when there is a `date_of_birth`. |
| `with_you_since` | Optional date the pet joined the household. Never in the future. |
| `weight_kg` | Last reported weight in kilograms (more than 0, up to 3 decimal places). Convert for display if you want pounds. |
| `weight_recorded_on` | Date of that weighing. Defaults to today when a weight is sent without a date. Needs a `weight_kg`. |
| `microchip_number` | Optional. 9 to 15 digits; spaces and dashes are removed. Not unique, so two pets can share a number without an error. |
| `photo_url` | `null` until a photo is uploaded. See "Photos" below. |
| `diet` | The design's **"Diet, habitat & handling notes"** box: free text covering all three. |
| `allergies` | "Known allergies / sensitivities", free text. |
| `medications` | "Current medication / supplements", free text. |
| `activity_level`, `activity_notes` | `low`, `moderate`, `high`, plus free text. Not in the current design, but available. |
| `veterinarian` | A registered vet (`null` if none), including `specialty` for lines like "Exotic animal care". |
| `veterinarian_name_other` | A vet who isn't on the site. A pet should set `veterinarian_id` or this, not both. |

### GET `/pets`

Query: `page` (default 1), `limit` (default 20, max 100), `category` (optional filter), `species` (optional filter, case-insensitive), `sort` (`name` or `-created_at`, default `name`).
Response `200`: `{ "data": [ <pet>, ... ], "page": 1, "limit": 20, "total": 3 }`

### POST `/pets`

Request (only the first three are required):

```json
{
  "name": "Olive",
  "category": "small_mammal",
  "species": "Rabbit",
  "breed": "Holland Lop",
  "sex": "female",
  "date_of_birth": "2025-05-14",
  "date_of_birth_is_estimate": true,
  "allergies": "None known",
  "medications": "None",
  "diet": "Timothy hay, leafy greens and rabbit pellets. Indoor pen. Prefers being approached slowly at floor level."
}
```

Validation (all `400`): unknown `category`; dates in the future; `microchip_number` not 9 to 15 digits; `weight_kg` of 0 or less; an estimate flag without a birth date; a `weight_recorded_on` without a weight; `veterinarian_id` that isn't a real vet.
Response `201`: the created pet. To add a photo, upload it afterwards with `PUT /pets/{id}/photo` using the new pet's `id`.

### GET `/pets/{id}`

Response `200`: the pet. Readable by its owner and by the vet assigned to it. `404` for anyone else, or if it doesn't exist.

### PATCH `/pets/{id}`

Owner only. Send only the fields to change. Send `null` to clear an optional field (`name`, `category`, `species`, `sex` and the estimate flag can't be cleared).
Two conveniences: sending a new `weight_kg` without a date records it as weighed today, and clearing `weight_kg` or `date_of_birth` also clears the date or estimate flag that goes with it.
Response `200`: the updated pet.

### DELETE `/pets/{id}`

Response `204`. Also deletes the pet's health history and its photo.

### Photos

**`PUT /pets/{id}/photo`** sets or replaces the photo. Send `multipart/form-data` with one field named `file` (JPEG, PNG or WebP, up to 5 MB). Response `200`: the updated pet, with its new `photo_url`. Errors: `400` (not a valid image; the message is in `fields.file`), `413` (too large), `404` (not your pet; only the owner can change a photo, vets cannot).

```js
const form = new FormData();
form.append("file", fileInput.files[0]);
await fetch(`/api/v1/pets/${petId}/photo`, {
  method: "PUT",
  headers: { Authorization: `Bearer ${token}` },  // do NOT set Content-Type yourself
  body: form,
});
```

**`DELETE /pets/{id}/photo`** removes it. Response `204`.

How photos are handled:
- The server re-encodes every upload as a JPEG no larger than 1600 pixels on its longest side. This removes hidden metadata such as the GPS location phone cameras embed, and makes sure the file really is an image.
- Use `photo_url` directly as an `<img src>`. It is a relative path on the same server. Browsers can't send a login token with an `<img>` tag, so photo URLs are **public to anyone who has the link**. Each name is random and can't be guessed, and uploading a new photo gives a new URL.
- Photo files are deleted when the photo is replaced or removed, when the pet is deleted, and when the account is deleted.

---

## Health history

### Who can do what

| | Pet's owner | Vet assigned to that pet | Anyone else |
|---|---|---|---|
| List / read entries | yes | yes | `404` |
| Add an entry | yes (shown as **Owner-entered**) | yes (shown as **Veterinarian-authored**) | `404` |
| Edit / delete an entry | only entries the owner wrote | only entries that vet wrote | `404` |

The rule is simple: **you can only change entries you wrote yourself.** That makes a veterinarian's entries clinical records that the owner can read but not change (the design says "Clinical records are added by your care team and aren't editable by owners"). Trying anyway returns `403`.

Things worth knowing:
- "Assigned vet" means the pet's `veterinarian_id` is that vet's user id. If the owner changes or clears it, the old vet immediately loses access to the pet and its history.
- Entries a vet wrote stay in the history and stay locked for the owner, even after that vet is unassigned or deletes their account. They are only removed when the pet itself is deleted.
- An assigned vet can read the pet (`GET /pets/{id}`) so a history page can show its name and photo, but cannot change or delete it, or change its photo.

### Entry object

```json
{
  "id": 31,
  "pet_id": 12,
  "entry_type": "vaccination",
  "title": "Rabies booster",
  "entry_date": "2026-10-02",
  "notes": "Left hind leg, no reaction",
  "recorded_by": { "id": 7, "first_name": "Priya", "last_name": "Shah" },
  "author_role": "veterinarian",
  "can_edit": false,
  "created_at": "2026-11-09T14:05:00Z",
  "updated_at": "2026-11-09T14:05:00Z"
}
```

- `entry_type`: `vaccination`, `checkup`, `illness`, `medication`, `surgery`, or `other`.
- `entry_date` can't be in the future.
- `recorded_by` is set by the server from the token, and is `null` if that account was deleted.
- `author_role` is `owner` or `veterinarian`: the role the author had when they wrote it. Use it for the "Owner-entered" / "Veterinarian-authored" label. It stays correct even if the vet is later unassigned.
- `can_edit` is true only for the person who wrote the entry. Show edit/delete buttons only when it is true.

### GET `/pets/{id}/history`

Query: `entry_type` (optional filter), `sort` (`-entry_date` newest first, the default, or `entry_date`), `page`, `limit` (default 20, max 100).
Response `200`: `{ "data": [ <entry>, ... ], "page": 1, "limit": 20, "total": 5 }`

### POST `/pets/{id}/history`

Request: `{ "entry_type": "vaccination", "title": "Rabies booster", "entry_date": "2026-10-02", "notes": "optional" }`
Required: `entry_type`, `title`, `entry_date`. Response `201`: the entry.

### GET `/history/{id}`

Response `200`: the entry. `404` if it doesn't exist or you have no access to its pet.

### PATCH `/history/{id}`

Send only the fields to change (`entry_type`, `title`, `entry_date`, `notes`). Send `"notes": null` to clear notes.
Response `200`: the entry. `403` if you can see it but didn't write it, which includes an owner trying to change an entry a veterinarian wrote.

### DELETE `/history/{id}`

Response `204`. Same permission rule as PATCH (`403` if you didn't write it). Deleting a pet deletes all of its entries.

### GET `/users/me/patients`

For veterinarians: the pets whose owners have assigned you as their vet, so you can pick one and view or add history. Query: `page`, `limit`. Response `200`: same shape as `GET /pets` (`{ data: [<pet>], page, limit, total }`). Returns an empty list if you aren't a vet.

---

## Appointments

An owner can request a visit only for their own pet with a registered veterinarian assigned. The veterinarian is taken from the pet, not from the request body. Requests are `pending` until that veterinarian confirms or declines; the API does not claim to know clinic availability. Requests overlapping a pending or confirmed appointment for the same veterinarian return `409`.

### GET `/appointments`

Lists records where the authenticated user is the pet owner or assigned veterinarian. Query: `page` (default 1), `limit` (default 20, max 100), optional `status` (`pending`, `confirmed`, `cancelled`, or `completed`), and optional `pet_id` to limit results to one pet. Upcoming visits appear first. Response `200`: `{ "data": [<appointment>], "page": 1, "limit": 20, "total": 1 }`.

### POST `/appointments`

Request:

```json
{
  "pet_id": 12,
  "title": "Annual checkup",
  "starts_at": "2026-12-10T15:00:00Z",
  "ends_at": "2026-12-10T15:30:00Z",
  "time_zone": "America/New_York",
  "location": "Fairland Animal Clinic",
  "notes": "Bring vaccination records"
}
```

Both timestamps must include an offset, represent a future interval, and are stored as UTC; `time_zone` is a validated IANA zone used for display. `location` and `notes` are optional; location defaults to the veterinarian's clinic. Response `201`: the created appointment, with status `pending` and pet/veterinarian summaries. Errors: `400` invalid time, zone, or pet without an assigned veterinarian; `404` pet not found or not owned by the caller; `409` overlapping active request/appointment.

### GET `/appointments/{id}`

Response `200`: the appointment object. Returns `404` if it does not exist or the caller is neither its owner nor assigned veterinarian.

### PATCH `/appointments/{id}`

Send `{ "status": "..." }`. The owner may cancel a future pending or confirmed visit. The assigned veterinarian may confirm/decline pending requests, cancel confirmed visits, or mark a started confirmed visit completed. Invalid transitions return `400`; a participant without permission returns `403`.

Appointment object:

```json
{
  "id": 52,
  "owner_id": 3,
  "title": "Annual checkup",
  "starts_at": "2026-12-10T15:00:00Z",
  "ends_at": "2026-12-10T15:30:00Z",
  "time_zone": "America/New_York",
  "status": "pending",
  "location": "Fairland Animal Clinic",
  "notes": "Bring vaccination records",
  "pet": { "id": 12, "name": "Juniper", "species": "Ball Python", "breed": null, "photo_url": null },
  "veterinarian": { "id": 7, "first_name": "Priya", "last_name": "Shah", "clinic_name": "Fairland Animal Clinic", "specialty": "Small animals" }
}
```

Fresh databases include `appointments` and `appointment_notifications` in `database/schema.sql`; existing databases must run `database/migrations/004_appointments.sql` and `database/migrations/005_appointment_notifications.sql` once, in order.

---

## Care tasks

Care tasks are everyday to-dos managed by the pet's owner. All five endpoints
require ownership of the pet in the URL. An assigned veterinarian or another
owner receives `404`, as does a task ID under the wrong pet (even if both pets
belong to the same owner). Existing health-history permissions are unchanged.

### MVP fields

| Field | Rules |
|---|---|
| `id`, `pet_id` | Server-controlled IDs; the pet comes from the URL |
| `title` | Required, trimmed, 1-150 characters |
| `notes` | Optional, up to 5,000 characters; blank text becomes `null` |
| `due_date` | Optional `YYYY-MM-DD` calendar date; past dates are allowed |
| `completed_at` | Server-controlled UTC timestamp; `null` means open |
| `created_at`, `updated_at` | Server-controlled UTC timestamps |

The completion timestamp is the source of task status; there is no separate status
column. Recurrence, reminders, priority, assignment and reopening are outside this
sprint's MVP. Deleting a pet or its owner cascades to its care tasks.

### GET `/pets/{pet_id}/care-tasks`

Query parameters: `page` (default 1, minimum 1), `limit` (default 20, range 1-100),
and optional `completed=true|false`. Omit `completed` to list all tasks.
Results put open tasks first, then earliest due dates, then undated tasks;
equal dates use ascending ID order. Response uses the existing page envelope:
`{ "data": [...], "page": 1, "limit": 20, "total": 1 }`.

### POST `/pets/{pet_id}/care-tasks`

Request:

```json
{ "title": "Refresh water", "notes": "Clean the bowl first.", "due_date": "2026-12-01" }
```

Response `201`:

```json
{
  "id": 1,
  "pet_id": 3,
  "title": "Refresh water",
  "notes": "Clean the bowl first.",
  "due_date": "2026-12-01",
  "completed_at": null,
  "created_at": "2026-11-26T14:00:00Z",
  "updated_at": "2026-11-26T14:00:00Z"
}
```

### PATCH `/pets/{pet_id}/care-tasks/{task_id}`

Accepts any subset of `title`, `notes`, and `due_date`. Omitted fields retain their
values; `null` clears notes or the date. Title cannot be `null`. Returns the updated
task with `200`. Completed tasks can still have their details corrected.
Create and edit reject unknown fields, including attempts to set `pet_id`,
`owner_id`, or `completed_at`, with the existing `400 VALIDATION_ERROR` format.

### POST `/pets/{pet_id}/care-tasks/{task_id}/complete`

No request body. Sets completion to the current UTC time and returns the task with
`200`. Repeating the request preserves its original completion timestamp.

### DELETE `/pets/{pet_id}/care-tasks/{task_id}`

Permanently deletes the task. Returns `204`, no body.

### Database setup

For an existing MySQL database, run `database/migrations/004_care_tasks.sql` once
before using the feature. For a fresh database, `database/schema.sql` already
includes the table; do not apply the migration again. The API does not auto-create
tables. The migration adds one table and does not change existing tables or data.

### Frontend

The pet profile's **Care tasks** tab opens `/pets/:petId/care-tasks`. Files follow
the existing naming standard: `CareTasksApi.ts`, `UseCareTasks.ts` (exports
`useCareTasks`), and `CareTask.types.ts` under `src/Features/CareTasks/`.
The page supports list filters, pagination, add/edit, complete, confirmed delete,
empty states, validation and retrying failures. Due dates display as local
calendar dates without shifting to the previous day in western time zones.

---

## Assistant (scaffold)

The endpoints work, but no AI service is connected yet, so `/ask` answers `503`. See `docs/ai-assistant-plan.md`.

### GET `/assistant/status`

Response `200`: `{ "available": false }`. It becomes `true` once a provider is set up. Use it to choose between the chat and a "coming soon" message.

### POST `/assistant/ask`

Only the pet's **owner** can ask about it (anyone else gets `404`).

```json
{
  "pet_id": 12,
  "question": "Is she eating enough for her age?",
  "conversation": [
    { "role": "user", "content": "Hi" },
    { "role": "assistant", "content": "Hello! How can I help with Juniper?" }
  ]
}
```

- `question`: 1 to 1000 characters. `conversation` (optional): up to 10 earlier turns, oldest first, each 1 to 2000 characters. The server remembers nothing between questions, so send the recent turns every time.
- Response `200`: `{ "answer": "...", "disclaimer": "..." }`. Always show the disclaimer.
- Errors: `400` (invalid input), `404` (not your pet), `503` with code `ASSISTANT_UNAVAILABLE` (not set up, or the AI service failed; the message is safe to show).

---

## Where this fits in the frontend

| Frontend file | Calls |
|---|---|
| `src/features/auth/api/authApi.ts` | `/auth/*` |
| `src/features/pets/api/petsApi.ts` | `/pets`, `/pets/{id}`, `/pets/{id}/photo` |
| `src/features/careTeam/api/` | `/veterinarians` |
| `src/features/healthHistory/api/` | `/pets/{id}/history`, `/history/{id}` |
| `src/features/patients/api/` | `/users/me/patients` |
| `src/features/appointments/api/appointmentsApi.ts` | `/appointments`, `/appointments/{id}` |
| `src/features/auth/api/authApi.ts` | `/auth/*`, `/users/me` (who owns the stored token) |
| `src/features/assistant/api/` | `/assistant/status`, `/assistant/ask` |
| `src/lib/api/endpoints.ts` | the base paths above, as constants |
