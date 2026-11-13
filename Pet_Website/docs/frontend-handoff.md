# Cards, pets, messages, and responsive layouts

The pet screens use the existing authenticated Python API. The messages screen is ready for integration, but **the Python backend does not yet implement messaging**. No new backend routes or database tables are included in this frontend change.

## Implemented screens

- `/pets`: household pet cards, category filter, pagination, loading, retry, and empty states.
- `/pets/new`: species-inclusive form, live profile preview, optional photo, searchable veterinarian picker, date/weight/microchip validation, and API save.
- `/pets/:petId`: saved details, everyday care, connected vet, and a real health-history preview.
- `/pets/:petId?edit=1`: edit the same fields and replace a photo. If photo upload fails after saving, retry updates the existing pet rather than creating a duplicate. Cancel then opens the saved profile.
- `/messages`: unavailable/error/empty states plus a separate, explicitly fictional preview. Search, All/Unread filters, selection, message bubbles, per-conversation drafts, and pet context are implemented. The live send adapter retains drafts on failure and only adds a message after the server acknowledges it. Preview sending is disabled.

All pet data remains owned and authorized by the backend. No sample pets are inserted into an account. The photo fallback is intentional when a pet has no uploaded image.

## Reusable components

| Component | Location | Use |
| --- | --- | --- |
| Card, CardHeading, Badge | `src/components/ui/card` | White/tinted sections, headings, actions, status labels |
| PetCard, PetPhoto | `src/Features/pets/components/PetCard` | Profile link, pet summary, uploaded photo with fallback |
| PetForm | `src/Features/pets/components/PetForm` | Add/edit fields, photo preview, care-team selection |
| VeterinarianCard, VeterinarianIdentity | `src/Features/care-team/components/VeterinarianCard` | Vet identity, clinic/specialty, linked pet conversation |
| AppointmentCard | `src/Features/appointments/components/AppointmentCard` | Date, time zone, pet, vet, status, notes, caller-supplied actions |
| ConversationList, MessageBubble | `src/Features/messages/components` | Conversation selection and incoming/outgoing messages |

`AppointmentCard` is ready for the appointments-page owner to use; the existing appointments and scheduling pages remain placeholders. Its display contract is `Appointment` in `src/Features/appointments/types/appointment.types.ts`. Dates are formatted in the appointment's explicit IANA `time_zone`, and action controls are supplied by the consuming page.

## Messaging handoff: proposed contract, not existing endpoints

`src/Features/messages/api/messagesApi.ts` is the integration boundary. The current API returns 404, so users see “Messaging isn’t available yet” and can choose a fictional preview. The frontend also treats 501 and 503 as unavailable; network/other failures offer retry. No fabricated successful sends or delivery receipts are shown.

| Method | Proposed route | Response |
| --- | --- | --- |
| GET | `/api/v1/conversations` | `{ data: Conversation[] }` |
| POST | `/api/v1/conversations/:id/messages` | Saved `Message`, body `{ body: string }` |
| POST | `/api/v1/conversations/:id/read` | 204 after persisting the read state |

Types are in `src/Features/messages/types/message.types.ts`. `sender` is viewer-relative (`you` or `care_team`), timestamps are ISO strings, and conversations include the related pet summary and veterinarian. The server must authorize participants and related pet access. Coordinate this shape with the backend owner before implementing the routes. Creating conversations, file attachments, pagination of long threads, real-time updates, the sidebar unread badge, and veterinarian-side recipient labels remain future integration work. Current drafts are held in page memory and disappear on navigation/reload.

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

The browser suite covers create/edit, filters, retry and empty states, failed photo retries without duplicate pets, disabled preview sending, failed live sends preserving drafts, successful send acknowledgement, and keyboard navigation. It checks for horizontal overflow at 320, 390, 768, 1280, and 1440px, and writes desktop/phone screenshots to ignored `test-results/` folders. API responses are mocked; these tests do not prove delivery to a veterinarian or exercise the deployed backend.
