"""Demo test — a quick tour of the Pet_Website API.

This file shows off what the project can do by exercising the full
register → create pet → health history → list workflow end-to-end.
Run it with:  pytest tests/test_demo_tour.py -v
"""
from datetime import date, timedelta

from tests.helpers import API, make_entry, make_pet, past, register


def _days_ago(n: int) -> str:
    return (date.today() - timedelta(days=n)).isoformat()


def test_full_lifecycle_tour(client):
    """Walk through the entire pet-ownership flow in one test."""

    # 1. Register a new user
    headers, user_id = register(client, "demo@example.com", "Alex", "Johnson")
    profile = client.get(f"{API}/users/me", headers=headers).json()
    assert profile["id"] == user_id
    assert profile["first_name"] == "Alex"
    assert profile["pet_count"] == 0

    # 2. Create a pet
    pet_id = make_pet(
        client, headers,
        name="Luna",
        category="cat",
        species="Cat",
        breed="Siamese",
        sex="female",
        date_of_birth="2022-06-15",
        weight_kg=4.2,
        weight_recorded_on=past(7),
    )
    pet = client.get(f"{API}/pets/{pet_id}", headers=headers).json()
    assert pet["name"] == "Luna"
    assert pet["category"] == "cat"
    assert pet["breed"] == "Siamese"
    assert pet["weight_kg"] == 4.2
    assert pet["age"] is not None  # computed from date_of_birth

    # 3. Add health history entries
    entry1 = make_entry(client, headers, pet_id,
                        entry_type="vaccination",
                        title="Rabies vaccine",
                        entry_date=past(365))
    assert entry1["entry_type"] == "vaccination"

    entry2 = make_entry(client, headers, pet_id,
                        entry_type="checkup",
                        title="Annual wellness exam",
                        entry_date=past(30))
    assert entry2["entry_type"] == "checkup"

    # 4. List history (newest first by default)
    history = client.get(f"{API}/pets/{pet_id}/history", headers=headers).json()
    assert history["total"] == 2
    titles = [e["title"] for e in history["data"]]
    assert titles == ["Annual wellness exam", "Rabies vaccine"]

    # 5. Update the pet's name (owner-managed field)
    updated = client.patch(
        f"{API}/pets/{pet_id}",
        json={"name": "Luna May"},
        headers=headers,
    ).json()
    assert updated["name"] == "Luna May"

    # 6. Owner cannot update vet-managed fields (sex, microchip)
    blocked = client.patch(
        f"{API}/pets/{pet_id}",
        json={"sex": "male", "microchip_number": "000000000000000"},
        headers=headers,
    ).json()
    assert blocked["sex"] == "female"  # unchanged
    assert blocked["microchip_number"] is None  # unchanged

    # 7. Verify pet count on profile
    profile = client.get(f"{API}/users/me", headers=headers).json()
    assert profile["pet_count"] == 1

    # 8. Delete the pet (and its history cascades)
    assert client.delete(f"{API}/pets/{pet_id}", headers=headers).status_code == 204
    assert client.get(f"{API}/pets/{pet_id}", headers=headers).status_code == 404
    assert client.get(f"{API}/history/{entry1['id']}", headers=headers).status_code == 404


def test_pagination_and_sorting(client):
    """Create several pets and verify list pagination and sorting."""
    headers, _ = register(client, "multi@example.com", "Sam", "Lee")

    # Create five pets
    pet_ids = []
    for i in range(5):
        pid = make_pet(client, headers, name=f"Pet {i}", category="dog", species="Dog")
        pet_ids.append(pid)

    # Default sort is by name
    by_name = client.get(f"{API}/pets", headers=headers).json()
    names = [p["name"] for p in by_name["data"]]
    assert names == sorted(names)

    # Pagination: page 1 with limit 3
    page1 = client.get(f"{API}/pets", params={"page": 1, "limit": 3}, headers=headers).json()
    assert page1["total"] == 5
    assert len(page1["data"]) == 3

    page2 = client.get(f"{API}/pets", params={"page": 2, "limit": 3}, headers=headers).json()
    assert len(page2["data"]) == 2

    # Sort by newest created first — all pets share the same second, so we just
    # verify the sort param is accepted and returns all 5 pets.
    by_date = client.get(f"{API}/pets", params={"sort": "-created_at"}, headers=headers).json()
    assert len(by_date["data"]) == 5


def test_profile_update(client):
    """Update user profile fields and verify the changes."""
    headers, _ = register(client, "update@example.com", "Jane", "Doe")

    updated = client.patch(
        f"{API}/users/me",
        json={"first_name": "Janet", "phone": "555-123-4567"},
        headers=headers,
    ).json()
    assert updated["first_name"] == "Janet"
    assert updated["phone"] == "555-123-4567"
    assert updated["last_name"] == "Doe"  # unchanged
