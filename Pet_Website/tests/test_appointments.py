from datetime import datetime, timedelta, timezone

from tests.helpers import API, make_pet, make_vet, register


def appointment_times(days: int = 2) -> tuple[str, str]:
    start = datetime.now(timezone.utc).replace(second=0, microsecond=0) + timedelta(days=days)
    end = start + timedelta(minutes=30)
    return start.isoformat(), end.isoformat()


def schedule(client, headers, pet_id: int, **extra):
    starts_at, ends_at = appointment_times()
    body = {
        "pet_id": pet_id,
        "title": "Annual checkup",
        "starts_at": starts_at,
        "ends_at": ends_at,
        "time_zone": "America/New_York",
        "location": "Test Clinic",
        "notes": "Bring vaccination records",
        **extra,
    }
    return client.post(f"{API}/appointments", json=body, headers=headers)


def test_appointments_require_login(client):
    assert client.get(f"{API}/appointments").status_code == 401
    assert client.post(f"{API}/appointments", json={}).status_code == 401


def test_owner_can_schedule_and_assigned_vet_can_view_and_update(client):
    owner, _ = register(client, "appointment-owner@example.com")
    vet, vet_id = register(client, "appointment-vet@example.com", "Priya", "Shah")
    make_vet(client, vet)
    pet_id = make_pet(client, owner, veterinarian_id=vet_id)

    created = schedule(client, owner, pet_id)
    assert created.status_code == 201, created.text
    appointment = created.json()
    assert appointment["status"] == "pending"
    assert appointment["pet"]["id"] == pet_id
    assert appointment["veterinarian"]["id"] == vet_id
    assert appointment["starts_at"].endswith("Z")
    assert appointment["ends_at"].endswith("Z")
    assert appointment["time_zone"] == "America/New_York"

    listed = client.get(f"{API}/appointments?status=pending", headers=owner)
    assert listed.status_code == 200
    assert listed.json()["total"] == 1
    assert listed.json()["data"][0]["id"] == appointment["id"]

    vet_list = client.get(f"{API}/appointments", headers=vet)
    assert vet_list.status_code == 200
    assert vet_list.json()["data"][0]["id"] == appointment["id"]
    assert client.patch(
        f"{API}/appointments/{appointment['id']}",
        json={"status": "confirmed"}, headers=vet,
    ).json()["status"] == "confirmed"
    assert client.get(f"{API}/appointments?status=pending", headers=owner).json()["total"] == 0


def test_appointments_can_be_filtered_by_pet_without_exposing_other_users(client):
    owner, _ = register(client, "appointment-pet-filter-owner@example.com")
    vet, vet_id = register(client, "appointment-pet-filter-vet@example.com")
    outsider, _ = register(client, "appointment-pet-filter-outsider@example.com")
    make_vet(client, vet)
    first_pet = make_pet(client, owner, name="Juniper", veterinarian_id=vet_id)
    second_pet = make_pet(client, owner, name="Miso", veterinarian_id=vet_id)

    first_appointment = schedule(client, owner, first_pet).json()
    starts_at, ends_at = appointment_times(days=4)
    second_appointment = schedule(
        client, owner, second_pet, starts_at=starts_at, ends_at=ends_at,
    ).json()

    first_list = client.get(
        f"{API}/appointments?pet_id={first_pet}", headers=owner,
    ).json()
    second_list = client.get(
        f"{API}/appointments?pet_id={second_pet}", headers=vet,
    ).json()
    outsider_list = client.get(
        f"{API}/appointments?pet_id={first_pet}", headers=outsider,
    ).json()

    assert first_list["total"] == 1
    assert first_list["data"][0]["id"] == first_appointment["id"]
    assert second_list["total"] == 1
    assert second_list["data"][0]["id"] == second_appointment["id"]
    assert outsider_list["total"] == 0


def test_appointments_are_private_and_owner_cannot_set_status(client):
    owner, _ = register(client, "appointment-private-owner@example.com")
    vet, vet_id = register(client, "appointment-private-vet@example.com")
    outsider, _ = register(client, "appointment-outsider@example.com")
    make_vet(client, vet)
    pet_id = make_pet(client, owner, veterinarian_id=vet_id)
    appointment = schedule(client, owner, pet_id).json()

    assert client.get(f"{API}/appointments/{appointment['id']}", headers=outsider).status_code == 404
    assert client.patch(
        f"{API}/appointments/{appointment['id']}",
        json={"status": "confirmed"}, headers=owner,
    ).status_code == 403
    assert client.patch(
        f"{API}/appointments/{appointment['id']}",
        json={"status": "cancelled"}, headers=outsider,
    ).status_code == 404


def test_scheduling_requires_owned_pet_with_assigned_vet_and_future_timed_interval(client):
    owner, _ = register(client, "appointment-validation-owner@example.com")
    other_owner, _ = register(client, "appointment-validation-other@example.com")
    vet, vet_id = register(client, "appointment-validation-vet@example.com")
    make_vet(client, vet)
    pet_without_vet = make_pet(client, owner)
    pet_with_vet = make_pet(client, owner, name="Miso", veterinarian_id=vet_id)
    other_pet = make_pet(client, other_owner, veterinarian_id=vet_id)

    assert schedule(client, owner, pet_without_vet).status_code == 400
    assert schedule(client, owner, other_pet).status_code == 404

    starts_at, ends_at = appointment_times()
    assert schedule(client, owner, pet_with_vet, starts_at="2030-01-01T10:00:00").status_code == 400
    assert schedule(
        client, owner, pet_with_vet, starts_at=ends_at, ends_at=starts_at,
    ).status_code == 400
    assert schedule(client, owner, pet_with_vet, time_zone="Not/A_Zone").status_code == 400
    assert schedule(client, owner, pet_with_vet, time_zone="../invalid").status_code == 400


def test_owner_can_cancel_but_vet_must_confirm_before_completion(client):
    owner, _ = register(client, "appointment-transition-owner@example.com")
    vet, vet_id = register(client, "appointment-transition-vet@example.com")
    make_vet(client, vet)
    pet_id = make_pet(client, owner, veterinarian_id=vet_id)

    appointment = schedule(client, owner, pet_id).json()
    appointment_id = appointment["id"]
    assert client.patch(
        f"{API}/appointments/{appointment_id}",
        json={"status": "completed"}, headers=vet,
    ).status_code == 400
    assert client.patch(
        f"{API}/appointments/{appointment_id}",
        json={"status": "cancelled"}, headers=owner,
    ).json()["status"] == "cancelled"
    assert client.patch(
        f"{API}/appointments/{appointment_id}",
        json={"status": "confirmed"}, headers=vet,
    ).status_code == 400


def test_overlapping_active_appointments_are_rejected_but_cancelled_time_is_released(client):
    owner, _ = register(client, "appointment-overlap-owner@example.com")
    vet, vet_id = register(client, "appointment-overlap-vet@example.com")
    make_vet(client, vet)
    pet_id = make_pet(client, owner, veterinarian_id=vet_id)

    first = schedule(client, owner, pet_id)
    assert first.status_code == 201, first.text
    appointment = first.json()
    overlap = schedule(
        client, owner, pet_id,
        starts_at=appointment["starts_at"], ends_at=appointment["ends_at"],
    )
    assert overlap.status_code == 409

    cancelled = client.patch(
        f"{API}/appointments/{appointment['id']}",
        json={"status": "cancelled"}, headers=owner,
    )
    assert cancelled.status_code == 200
    replacement = schedule(
        client, owner, pet_id,
        starts_at=appointment["starts_at"], ends_at=appointment["ends_at"],
    )
    assert replacement.status_code == 201, replacement.text