# Pet_Website API Endpoints

Base URL: `/api/v1`
Format: JSON requests and responses (`Content-Type: application/json`)
Auth: `Authorization: Bearer <token>` on every endpoint except register and login.

## Conventions

- Timestamps are ISO 8601 UTC strings. Dates are `YYYY-MM-DD`.
- The owner of a pet is always taken from the auth token, never from the request body.
- A user can only see and change their own pets. Requesting someone else's pet returns `404`, not `403`, so IDs can't be probed.
- There is no limit on the number of pets per user. List endpoints are paginated instead.
- `password_hash` is never returned by any endpoint.
- `species` is stored lowercase. Blank text fields are saved as `null`.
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
| GET | `/pets/{id}/history` | List a pet's health history |
| POST | `/pets/{id}/history` | Add a history entry |
| GET | `/history/{id}` | Get one entry |
| PATCH | `/history/{id}` | Update an entry |
| DELETE | `/history/{id}` | Delete an entry |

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
  "name": "Biscuit",
  "species": "dog",
  "breed": "Beagle",
  "sex": "female",
  "date_of_birth": "2022-03-14",
  "age": { "years": 4, "months": 7 },
  "veterinarian": { "id": 7, "first_name": "Priya", "last_name": "Shah", "clinic_name": "Fairland Animal Clinic" },
  "veterinarian_name_other": null,
  "diet": "Dry kibble twice daily, no chicken",
  "activity_level": "high",
  "activity_notes": "Two 30-minute walks a day",
  "created_at": "2026-11-09T14:05:00Z",
  "updated_at": "2026-11-09T14:05:00Z"
}
```

- `age` is calculated by the server from `date_of_birth`. It is `null` if no birth date is set.
- `sex`: `male`, `female`, or `unknown`.
- `activity_level`: `low`, `moderate`, `high`, or `null`.
- `veterinarian` is a registered vet (or `null`). `veterinarian_name_other` is for a vet who isn't on the site. A pet should set one or the other, not both.

### GET `/pets`

Query: `page` (default 1), `limit` (default 20, max 100), `species` (optional filter), `sort` (`name` or `-created_at`, default `name`).
Response `200`: `{ "data": [ <pet>, ... ], "page": 1, "limit": 20, "total": 3 }`

### POST `/pets`

Request:

```json
{
  "name": "Biscuit",
  "species": "dog",
  "breed": "Beagle",
  "sex": "female",
  "date_of_birth": "2022-03-14",
  "veterinarian_id": 7,
  "diet": "Dry kibble twice daily, no chicken",
  "activity_level": "high",
  "activity_notes": "Two 30-minute walks a day"
}
```

Required: `name`, `species`. Everything else is optional.
Validation: `date_of_birth` can't be in the future; `veterinarian_id` must belong to a real veterinarian; don't send both `veterinarian_id` and `veterinarian_name_other`.
Response `201`: the created pet.

### GET `/pets/{id}`

Response `200`: the pet. `404` if it doesn't exist or isn't yours.

### PATCH `/pets/{id}`

Send only the fields to change. Send `null` to clear an optional field.
Response `200`: the updated pet.

### DELETE `/pets/{id}`

Response `204`.

---

## Health history

### Who can do what

| | Pet's owner | Vet assigned to that pet | Anyone else |
|---|---|---|---|
| List / read entries | yes | yes | `404` |
| Add an entry | yes | yes | `404` |
| Edit / delete an entry | any entry | only entries they recorded (else `403`) | `404` |

"Assigned vet" means the pet's `veterinarian_id` is that vet's user id. If the owner changes or clears it, the old vet immediately loses access. Vets do not get access to the pet's other details through `/pets/{id}`; they use `/users/me/patients` below.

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
  "can_edit": true,
  "created_at": "2026-11-09T14:05:00Z",
  "updated_at": "2026-11-09T14:05:00Z"
}
```

- `entry_type`: `vaccination`, `checkup`, `illness`, `medication`, `surgery`, or `other`.
- `entry_date` can't be in the future.
- `recorded_by` is set by the server from the token, and is `null` if that account was deleted.
- `can_edit` tells the frontend whether to show edit/delete buttons for the logged-in user.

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
Response `200`: the entry. `403` if you can see it but didn't record it (vets only).

### DELETE `/history/{id}`

Response `204`. Same permission rule as PATCH. Deleting a pet deletes all of its entries.

### GET `/users/me/patients`

For veterinarians: the pets whose owners have assigned you as their vet, so you can pick one and view or add history. Query: `page`, `limit`. Response `200`: same shape as `GET /pets` (`{ data: [<pet>], page, limit, total }`). Returns an empty list if you aren't a vet.

---

## Where this fits in the frontend

| Frontend file | Calls |
|---|---|
| `src/Features/auth/api/authApi.ts` | `/auth/*` |
| `src/Features/pets/api/petsApi.ts` | `/pets`, `/pets/{id}` |
| `src/Features/care-team/api/` | `/veterinarians` |
| `src/Features/health-history/api/` | `/pets/{id}/history`, `/history/{id}`, `/users/me/patients` |
| `src/lib/api/endpoints.ts` | the base paths above, as constants |
