# Notifications

## In-app alerts

`GET /api/v1/notifications` returns up to 10 recent unread message and appointment alerts plus the total unread count. Message alerts are derived from `messages.is_read`; appointment alerts are stored in `appointment_notifications`. Creating a request alerts the pet's assigned veterinarian. Once a veterinarian confirms an appointment, the worker creates in-app reminders for both the owner and veterinarian 24 hours and 30 minutes before the start time. It polls once a minute, and a unique key per appointment, recipient, and alert type prevents duplicates. Cancelled or pending appointments do not receive reminders.

The header bell polls every 30 seconds and refreshes on focus and navigation. Message alerts open the conversation and clear through `POST /conversations/{id}/read`; appointment alerts open the appointments page and are marked read through `POST /notifications/{id}/read`.

Existing databases must run `database/migrations/005_appointment_notifications.sql` after `004_appointments.sql`. These are in-app alerts only; appointment requests and reminders do not send email or SMS.

## External delivery framework (inactive)

`Core/notifications/external.py` defines the `ExternalNotification` payload, provider protocols for email and SMS, and an `ExternalNotificationDispatcher`. Providers must be injected and channels must be explicitly enabled for a delivery to be attempted. No provider implementation or credentials are configured, so the current application sends no email or SMS.

The `User` model already contains email and optional phone contact fields. Before wiring a provider into an event such as a new message, add user-controlled channel preferences/consent, then supply a provider implementation and explicitly opt the recipient into that channel.