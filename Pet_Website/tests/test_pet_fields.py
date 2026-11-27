"""The pet fields from the Fern design: category, scientific name, weight, microchip, etc."""
from datetime import date
from typing import get_args

import pytest

from tests.helpers import API, make_pet, past, register

JUNIPER = {
    "name": "Juniper", "category": "reptile", "species": "Ball Python",
    "scientific_name": "Python regius", "sex": "female",
    "date_of_birth": "2023-04-12", "date_of_birth_is_estimate": True,
    "with_you_since": "2024-03-01", "weight_kg": 1.2, "weight_recorded_on": past(10),
    "microchip_number": "985 112 000 123 456",
    "allergies": "None known", "medications": "None",
    "diet": "Appropriately sized rodents. Warm, humid enclosure. Gentle, slow handling.",
}


def test_category_lists_match_between_database_model_and_api():
    from Core.models import PET_CATEGORIES
    from Core.schemas import Category
    assert tuple(get_args(Category)) == PET_CATEGORIES


def test_create_pet_with_all_design_fields(client):
    a, _ = register(client, "a@example.com")
    r = client.post(f"{API}/pets", json=JUNIPER, headers=a)
    assert r.status_code == 201, r.text
    pet = r.json()
    assert pet["category"] == "reptile"
    assert pet["species"] == "Ball Python"                   # capitalisation is kept
    assert pet["scientific_name"] == "Python regius"
    assert pet["date_of_birth_is_estimate"] is True
    assert pet["with_you_since"] == "2024-03-01"
    assert pet["weight_kg"] == 1.2 and pet["weight_recorded_on"] == past(10)
    assert pet["microchip_number"] == "985112000123456"      # spaces removed
    assert pet["allergies"] == "None known" and pet["medications"] == "None"
    assert pet["photo_url"] is None
    assert pet["age"] is not None


def test_new_fields_are_optional_except_category(client):
    a, _ = register(client, "a@example.com")
    ok = client.post(f"{API}/pets", json={"name": "Olive", "category": "small_mammal",
                                          "species": "Rabbit"}, headers=a)
    assert ok.status_code == 201
    pet = ok.json()
    assert pet["date_of_birth_is_estimate"] is False and pet["weight_kg"] is None
    assert pet["microchip_number"] is None and pet["allergies"] is None

    missing = client.post(f"{API}/pets", json={"name": "Olive", "species": "Rabbit"}, headers=a)
    assert missing.status_code == 400 and "category" in missing.json()["error"]["fields"]


@pytest.mark.parametrize("override", [
    {"category": "fish"},
    {"microchip_number": "123"},
    {"microchip_number": "98511200012345X"},
    {"weight_kg": 0},
    {"weight_kg": -2},
    {"weight_recorded_on": "2999-01-01"},
    {"with_you_since": "2999-01-01"},
    {"date_of_birth_is_estimate": True, "date_of_birth": None},
    {"weight_kg": None, "weight_recorded_on": past(3)},
    {"veterinarian_id": 1, "veterinarian_name_other": "Dr. Who"},
])
def test_invalid_values_are_rejected(client, override):
    a, _ = register(client, "a@example.com")
    r = client.post(f"{API}/pets", json={**JUNIPER, **override}, headers=a)
    assert r.status_code == 400, r.text
    assert r.json()["error"]["code"] == "VALIDATION_ERROR"


def test_weight_without_a_date_means_today_and_clearing_clears_the_date(client):
    from tests.helpers import make_vet
    owner, _ = register(client, "owner@example.com")
    vet, vet_id = register(client, "vet@example.com")
    make_vet(client, vet)
    pet_id = make_pet(client, owner, category="dog", weight_kg=2.5, weight_recorded_on=past(10),
                      veterinarian_id=vet_id)
    url = f"{API}/pets/{pet_id}"

    # Weight is vet-managed: the vet updates it
    r = client.patch(url, json={"weight_kg": 2.8}, headers=vet)
    assert r.json()["weight_kg"] == 2.8 and r.json()["weight_recorded_on"] == date.today().isoformat()

    r = client.patch(url, json={"weight_kg": None}, headers=vet)
    assert r.json()["weight_kg"] is None and r.json()["weight_recorded_on"] is None

    r = client.patch(url, json={"weight_recorded_on": past(1)}, headers=vet)  # date but no weight
    assert r.status_code == 400


def test_clearing_date_of_birth_clears_the_estimate_flag(client):
    a, _ = register(client, "a@example.com")
    pet_id = make_pet(client, a, date_of_birth="2023-04-12", date_of_birth_is_estimate=True)
    r = client.patch(f"{API}/pets/{pet_id}", json={"date_of_birth": None}, headers=a)
    assert r.status_code == 200
    assert r.json()["date_of_birth"] is None and r.json()["date_of_birth_is_estimate"] is False


def test_required_fields_cannot_be_nulled(client):
    a, _ = register(client, "a@example.com")
    pet_id = make_pet(client, a)
    for field in ("name", "category", "species"):
        r = client.patch(f"{API}/pets/{pet_id}", json={field: None}, headers=a)
        assert r.status_code == 400, field


def test_filter_by_category_and_species(client):
    a, _ = register(client, "a@example.com")
    make_pet(client, a, name="Rex", category="dog", species="Dog")
    make_pet(client, a, name="Tom", category="cat", species="Cat")
    make_pet(client, a, name="Juniper", category="reptile", species="Ball Python")

    assert client.get(f"{API}/pets", params={"category": "cat"}, headers=a).json()["total"] == 1
    by_species = client.get(f"{API}/pets", params={"species": "ball python"}, headers=a).json()
    assert [p["name"] for p in by_species["data"]] == ["Juniper"]       # case-insensitive match
    assert client.get(f"{API}/pets", params={"category": "fish"}, headers=a).status_code == 400


def test_pet_shows_vet_specialty(client):
    owner, _ = register(client, "owner@example.com")
    vet, vet_id = register(client, "vet@example.com", "Elena", "Rivera")
    client.put(f"{API}/users/me/veterinarian-profile", headers=vet,
               json={"clinic_name": "Willow Veterinary", "specialty": "Exotic animal care"})
    pet_id = make_pet(client, owner, veterinarian_id=vet_id)
    v = client.get(f"{API}/pets/{pet_id}", headers=owner).json()["veterinarian"]
    assert v["specialty"] == "Exotic animal care" and v["clinic_name"] == "Willow Veterinary"
