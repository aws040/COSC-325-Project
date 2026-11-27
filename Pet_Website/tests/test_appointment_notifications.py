from datetime import datetime, timedelta, timezone

from Core.database import get_db
from Core.models import Appointment
from Core.notifications.appointment_reminders import process_due_appointment_reminders
from tests.helpers import API, make_pet, make_vet, register


def create_appointment(client, owner_headers, pet_id):
    starts_at = datetime.now(timezone.utc).replace(second=0, microsecond=0) + timedelta(days=3)
    response = client.post(
        f"{API}/appointments",
        json={
            "pet_id": pet_id,
            "title": "Annual checkup",
            "starts_at": starts_at.isoformat(),
            "ends_at": (starts_at + timedelta(minutes=30)).isoformat(),
            "time_zone": "UTC",
            "location": "Test Clinic",
        },
        headers=owner_headers,
    )
    assert response.status_code == 201, response.text
    return response.json()


def test_appointment_request_notification_is_for_assigned_vet_and_can_be_read(client):
    owner_headers, _ = register(client, "appointment-alert-owner@example.com")
    vet_headers, vet_id = register(client, "appointment-alert-vet@example.com")
    outsider_headers, _ = register(client, "appointment-alert-outsider@example.com")
    make_vet(client, vet_headers)
    pet_id = make_pet(client, owner_headers, name="Mochi", veterinarian_id=vet_id)
    appointment = create_appointment(client, owner_headers, pet_id)

    vet_alerts = client.get(f"{API}/notifications", headers=vet_headers).json()
    assert vet_alerts["unread_count"] == 1
    alert = vet_alerts["data"][0]
    assert alert["type"] == "appointment_request"
    assert alert["appointment_id"] == appointment["id"]
    assert alert["pet_name"] == "Mochi"
    assert "requested" in alert["body"]

    owner_alerts = client.get(f"{API}/notifications", headers=owner_headers).json()
    outsider_alerts = client.get(f"{API}/notifications", headers=outsider_headers).json()
    assert owner_alerts["unread_count"] == 0
    assert outsider_alerts["unread_count"] == 0
    assert client.post(
        f"{API}/notifications/{alert['id']}/read", headers=owner_headers,
    ).status_code == 404
    assert client.post(
        f"{API}/notifications/{alert['id']}/read", headers=vet_headers,
    ).status_code == 204
    assert client.get(f"{API}/notifications", headers=vet_headers).json()["unread_count"] == 0


def test_confirmed_appointments_create_both_reminders_for_both_participants_once(client):
    owner_headers, owner_id = register(client, "appointment-reminder-owner@example.com")
    vet_headers, vet_id = register(client, "appointment-reminder-vet@example.com")
    make_vet(client, vet_headers)
    pet_id = make_pet(client, owner_headers, veterinarian_id=vet_id)
    appointment_data = create_appointment(client, owner_headers, pet_id)

    now = datetime(2030, 1, 1, 12, 0, tzinfo=timezone.utc)
    starts_at = now + timedelta(hours=24)
    session_generator = client.app.dependency_overrides[get_db]()
    db = next(session_generator)
    try:
        appointment = db.get(Appointment, appointment_data["id"])
        appointment.starts_at = starts_at.replace(tzinfo=None)
        appointment.ends_at = (starts_at + timedelta(minutes=30)).replace(tzinfo=None)
        assert process_due_appointment_reminders(db, now=now) == 0
        appointment.status = "confirmed"
        db.commit()

        assert process_due_appointment_reminders(db, now=now) == 2
        assert process_due_appointment_reminders(db, now=now) == 0
        assert process_due_appointment_reminders(
            db, now=starts_at - timedelta(minutes=30),
        ) == 2
        assert process_due_appointment_reminders(
            db, now=starts_at - timedelta(minutes=30),
        ) == 0
    finally:
        session_generator.close()

    for headers, user_id in ((owner_headers, owner_id), (vet_headers, vet_id)):
        alerts = client.get(f"{API}/notifications", headers=headers).json()
        reminders = [item for item in alerts["data"] if item["type"].startswith("appointment_reminder")]
        assert alerts["unread_count"] == (2 if user_id == owner_id else 3)
        assert {item["type"] for item in reminders} == {
            "appointment_reminder_24h", "appointment_reminder_30m",
        }
        assert all(item["appointment_id"] == appointment_data["id"] for item in reminders)
        assert len(reminders) == 2