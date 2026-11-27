# Cards, pets, messages, and responsive layouts

Pet and appointment screens use the authenticated Python API and database, including appointment migration `004`. Messaging uses its authenticated API routes and migration `003`.

## Implemented screens

- `/pets`: household pet cards, category filter, pagination, loading, retry, and empty states.
- `/pets/new`: species-inclusive form, live profile preview, optional photo, searchable veterinarian picker, date/weight/microchip validation, and API save.
- `/pets/:petId`: saved details, everyday care, connected vet, and a real health-history preview.
- `/pets/:petId?edit=1`: edit the same fields and replace a photo. If photo upload fails after saving, retry updates the existing pet rather than creating a duplicate. Cancel then opens the saved profile.
- `/appointments`: private appointment list with status filters, pagination, and owner/veterinarian actions.
- `/appointments/schedule`: request a 30-minute visit for a pet with an assigned veterinarian; requests use the browser's IANA time zone and remain pending until the veterinarian responds.
- `/messages`: unavailable/error/empty states plus a separate, explicitly fictional preview. Search, All/Unread filters, selection, message bubbles, per-conversation drafts, and pet context are implemented. The live send adapter retains drafts on failure and only adds a message after the server acknowledges it. Preview sending is disabled.

All pet data remains owned and authorized by the backend. No sample pets are inserted into an account. The photo fallback is intentional when a pet has no uploaded image.

## Reusable components

| Component | Location | Use |
| --- | --- | --- |
| Card, CardHeading, Badge | `src/components/ui/Card` | White/tinted sections, headings, actions, status labels |
| PetCard, PetPhoto | `src/features/pets/components/PetCard` | Profile link, pet summary, uploaded photo with fallback |
| PetForm | `src/features/pets/components/PetForm` | Add/edit fields, photo preview, care-team selection |
| CareTeamPage, VeterinarianIdentity | `src/features/careTeam/components/VeterinarianCard` | Vet identity, clinic/specialty, linked pet conversation |
| AppointmentCard | `src/Features/Appointments/Components/AppointmentCard` | Date, time zone, pet, vet, status, notes, caller-supplied actions |
| ConversationList, MessageBubble | `src/features/messages/components` | Conversation selection and incoming/outgoing messages |

`AppointmentCard` displays the contract in `src/Features/Appointments/Types/Appointment.types.ts`. Dates are formatted in the appointment's explicit IANA `time_zone`; owners can cancel upcoming requests and veterinarians can confirm, decline, cancel, or complete their appointments.

## Messaging API

| Method | Route | Response |
| --- | --- | --- |
| GET | `/api/v1/conversations` | `{ data: Conversation[] }` |
| POST | `/api/v1/conversations/:id/messages` | Saved `Message`, body `{ body: string }` |
| POST | `/api/v1/conversations/:id/read` | 204 after persisting the read state |

The authenticated Python API implements these routes and `/api/v1/conversations/unread-count`. Responses use the viewer-relative `sender` values (`you` or `care_team`), ISO timestamps, and include the related pet summary and veterinarian. The server authorizes conversation participants. The tables are included in `database/schema.sql`; run migration `003_conversations_messages.sql` once on an existing database. Creating conversations, file attachments, pagination of long threads, and real-time updates remain future integration work. Current drafts are held in page memory and disappear on navigation/reload.

The header bell uses authenticated `GET /api/v1/notifications`, which returns up to 10 latest unread messages and appointment alerts plus the total unread count. It refreshes every 30 seconds, on focus, and on navigation; message items open their conversation, while appointment items open the appointments page. Appointment alerts are marked read with `/api/v1/notifications/{id}/read`. Confirmed appointments generate in-app reminders for both participants 24 hours and 30 minutes before the visit; run migration `005_appointment_notifications.sql` after `004_appointments.sql` on existing databases. Email/SMS delivery has provider interfaces only and is intentionally not connected.

## Responsive behavior and accessibility

- Pet grids and form fields stack on narrow screens; long card text wraps.
- Messaging uses three columns on wide screens, collapsible pet context on tablets, and list/detail navigation on phones.
- The mobile sidebar supports Escape, a close control, focus trapping/restoration, an inert background, and body scroll locking. Resizing to desktop closes the drawer.
- Inputs have labels, category options use native radios, status/errors are announced, and common buttons have 44px minimum height.
- Imports and package/config filenames use actual on-disk casing so Linux builds resolve the same modules as macOS.

## Run and verify

From `Pet_Website`, with Node.js and npm installed:

```sh
npm ci
npm run dev
npm run build
npx playwright install chromium
npm run test:e2e
```

The dev server is at `http://127.0.0.1:5173` and proxies `/api` to the backend on port 8000. Existing auth still requires a valid session; the sign-in screen is an existing placeholder outside this work. The Playwright tests supply an authenticated API fixture in the browser without changing production auth or requiring the database.

The browser suite covers create/edit, filters, retry and empty states, failed photo retries without duplicate pets, appointment requests, disabled preview sending, failed live sends preserving drafts, successful send acknowledgement, and keyboard navigation. It checks for horizontal overflow at 320, 390, 768, 1280, and 1440px, and writes desktop/phone screenshots to ignored `test-results/` folders. API responses are mocked; these tests do not prove delivery to a veterinarian or exercise the deployed backend.
