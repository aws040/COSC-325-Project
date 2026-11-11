"""Two-user scoping tests: one person must never see or change another person's data."""
from tests.helpers import API, make_entry, make_pet, make_vet, past, register


def test_requires_login(client):
    assert client.get(f"{API}/pets").status_code == 401
    assert client.get(f"{API}/pets/1/history").status_code == 401
    assert client.get(f"{API}/users/me").status_code == 401


def test_pets_are_private_to_their_owner(client):
    a, _ = register(client, "a@example.com")
    b, _ = register(client, "b@example.com")
    pet_id = make_pet(client, a)

    assert client.get(f"{API}/pets", headers=b).json()["total"] == 0
    assert client.get(f"{API}/pets/{pet_id}", headers=b).status_code == 404
    assert client.patch(f"{API}/pets/{pet_id}", json={"name": "Hacked"},
                        headers=b).status_code == 404
    assert client.delete(f"{API}/pets/{pet_id}", headers=b).status_code == 404

    mine = client.get(f"{API}/pets/{pet_id}", headers=a)
    assert mine.status_code == 200 and mine.json()["name"] == "Biscuit"
    assert client.get(f"{API}/users/me", headers=a).json()["pet_count"] == 1
    assert client.get(f"{API}/users/me", headers=b).json()["pet_count"] == 0


def test_owner_comes_from_token_not_request_body(client):
    a, a_id = register(client, "a@example.com")
    b, _ = register(client, "b@example.com")
    r = client.post(f"{API}/pets", json={"name": "Sneaky", "category": "cat", "species": "Cat", "owner_id": a_id},
                    headers=b)
    assert r.status_code == 201
    assert client.get(f"{API}/pets", headers=a).json()["total"] == 0
    assert client.get(f"{API}/pets", headers=b).json()["total"] == 1


def test_history_is_private_to_the_pets_owner(client):
    a, _ = register(client, "a@example.com")
    b, _ = register(client, "b@example.com")
    pet_id = make_pet(client, a)
    entry_id = make_entry(client, a, pet_id)["id"]
    new = {"entry_type": "illness", "title": "x", "entry_date": past()}

    assert client.get(f"{API}/pets/{pet_id}/history", headers=b).status_code == 404
    assert client.post(f"{API}/pets/{pet_id}/history", json=new, headers=b).status_code == 404
    assert client.get(f"{API}/history/{entry_id}", headers=b).status_code == 404
    assert client.patch(f"{API}/history/{entry_id}", json={"title": "Hacked"},
                        headers=b).status_code == 404
    assert client.delete(f"{API}/history/{entry_id}", headers=b).status_code == 404

    still = client.get(f"{API}/history/{entry_id}", headers=a)
    assert still.status_code == 200 and still.json()["title"] == "Annual checkup"


def test_assigned_vet_access_and_limits(client):
    owner, _ = register(client, "owner@example.com")
    vet, vet_id = register(client, "vet@example.com", "Priya", "Shah")
    other_vet, _ = register(client, "other@example.com")
    make_vet(client, vet)
    make_vet(client, other_vet)
    pet_id = make_pet(client, owner, veterinarian_id=vet_id)
    owner_entry = make_entry(client, owner, pet_id)

    # The assigned vet can read the history, but can't edit the owner's entry.
    listing = client.get(f"{API}/pets/{pet_id}/history", headers=vet)
    assert listing.status_code == 200 and listing.json()["total"] == 1
    assert listing.json()["data"][0]["can_edit"] is False

    # ...but can add their own entry, labelled as veterinarian-authored, and edit it.
    mine = client.post(f"{API}/pets/{pet_id}/history", headers=vet, json={
        "entry_type": "vaccination", "title": "Rabies", "entry_date": past(5)})
    assert mine.status_code == 201
    assert mine.json()["recorded_by"]["id"] == vet_id and mine.json()["can_edit"] is True
    assert mine.json()["author_role"] == "veterinarian"
    my_id = mine.json()["id"]
    assert client.patch(f"{API}/history/{my_id}", json={"title": "Rabies booster"},
                        headers=vet).json()["title"] == "Rabies booster"

    # The vet can't touch the owner's entry.
    assert client.patch(f"{API}/history/{owner_entry['id']}", json={"title": "x"},
                        headers=vet).status_code == 403
    assert client.delete(f"{API}/history/{owner_entry['id']}", headers=vet).status_code == 403

    # The owner can READ the vet's clinical record but not change or delete it.
    seen = client.get(f"{API}/history/{my_id}", headers=owner).json()
    assert seen["can_edit"] is False and seen["author_role"] == "veterinarian"
    assert client.patch(f"{API}/history/{my_id}", json={"title": "x"},
                        headers=owner).status_code == 403
    assert client.delete(f"{API}/history/{my_id}", headers=owner).status_code == 403
    assert client.get(f"{API}/history/{my_id}", headers=owner).json()["title"] == "Rabies booster"

    # The vet can delete their own entry.
    assert client.delete(f"{API}/history/{my_id}", headers=vet).status_code == 204

    # A vet who is NOT assigned to this pet gets nothing.
    assert client.get(f"{API}/pets/{pet_id}/history", headers=other_vet).status_code == 404
    assert client.get(f"{API}/history/{owner_entry['id']}", headers=other_vet).status_code == 404
    assert client.post(f"{API}/pets/{pet_id}/history", headers=other_vet, json={
        "entry_type": "other", "title": "x", "entry_date": past()}).status_code == 404

    # Patient lists.
    assert client.get(f"{API}/users/me/patients", headers=vet).json()["total"] == 1
    assert client.get(f"{API}/users/me/patients", headers=other_vet).json()["total"] == 0
    assert client.get(f"{API}/users/me/patients", headers=owner).json()["total"] == 0


def test_owners_control_only_the_entries_they_wrote(client):
    owner, _ = register(client, "owner@example.com")
    pet_id = make_pet(client, owner)
    own = make_entry(client, owner, pet_id)
    assert own["author_role"] == "owner" and own["can_edit"] is True

    edited = client.patch(f"{API}/history/{own['id']}", json={"notes": "Updated"}, headers=owner)
    assert edited.status_code == 200 and edited.json()["notes"] == "Updated"
    assert client.delete(f"{API}/history/{own['id']}", headers=owner).status_code == 204


def test_vet_records_stay_locked_after_the_vet_is_unassigned(client):
    owner, _ = register(client, "owner@example.com")
    vet, vet_id = register(client, "vet@example.com")
    make_vet(client, vet)
    pet_id = make_pet(client, owner, veterinarian_id=vet_id)
    entry_id = make_entry(client, vet, pet_id, title="Surgery follow-up")["id"]

    client.patch(f"{API}/pets/{pet_id}", json={"veterinarian_id": None}, headers=owner)

    still = client.get(f"{API}/history/{entry_id}", headers=owner)
    assert still.status_code == 200
    assert still.json()["author_role"] == "veterinarian" and still.json()["can_edit"] is False
    assert client.patch(f"{API}/history/{entry_id}", json={"title": "x"},
                        headers=owner).status_code == 403
    assert client.get(f"{API}/history/{entry_id}", headers=vet).status_code == 404  # no access now
    assert client.patch(f"{API}/history/{entry_id}", json={"title": "x"},
                        headers=vet).status_code == 404


def test_assigned_vet_can_read_the_pet_but_not_change_it(client):
    owner, _ = register(client, "owner@example.com")
    vet, vet_id = register(client, "vet@example.com")
    other_vet, _ = register(client, "other@example.com")
    make_vet(client, vet)
    make_vet(client, other_vet)
    pet_id = make_pet(client, owner, veterinarian_id=vet_id)

    assert client.get(f"{API}/pets/{pet_id}", headers=vet).status_code == 200
    assert client.patch(f"{API}/pets/{pet_id}", json={"name": "x"}, headers=vet).status_code == 404
    assert client.delete(f"{API}/pets/{pet_id}", headers=vet).status_code == 404
    assert client.get(f"{API}/pets/{pet_id}", headers=other_vet).status_code == 404


def test_vet_loses_access_when_unassigned(client):
    owner, _ = register(client, "owner@example.com")
    vet, vet_id = register(client, "vet@example.com")
    make_vet(client, vet)
    pet_id = make_pet(client, owner, veterinarian_id=vet_id)
    assert client.get(f"{API}/pets/{pet_id}/history", headers=vet).status_code == 200

    r = client.patch(f"{API}/pets/{pet_id}", json={"veterinarian_id": None}, headers=owner)
    assert r.status_code == 200
    assert client.get(f"{API}/pets/{pet_id}/history", headers=vet).status_code == 404


def test_history_is_deleted_with_its_pet(client):
    a, _ = register(client, "a@example.com")
    pet_id = make_pet(client, a)
    entry_id = make_entry(client, a, pet_id)["id"]
    assert client.delete(f"{API}/pets/{pet_id}", headers=a).status_code == 204
    assert client.get(f"{API}/history/{entry_id}", headers=a).status_code == 404


def test_history_validation(client):
    a, _ = register(client, "a@example.com")
    pet_id = make_pet(client, a)
    url = f"{API}/pets/{pet_id}/history"

    future = client.post(url, headers=a, json={
        "entry_type": "checkup", "title": "x", "entry_date": "2999-01-01"})
    assert future.status_code == 400
    assert future.json()["error"]["code"] == "VALIDATION_ERROR"
    assert "entry_date" in future.json()["error"]["fields"]

    bad_type = client.post(url, headers=a, json={
        "entry_type": "dentist", "title": "x", "entry_date": past()})
    assert bad_type.status_code == 400 and "entry_type" in bad_type.json()["error"]["fields"]


def test_history_list_filter_sort_and_pagination(client):
    a, _ = register(client, "a@example.com")
    pet_id = make_pet(client, a)
    make_entry(client, a, pet_id, entry_type="vaccination", title="old", entry_date=past(90))
    make_entry(client, a, pet_id, entry_type="checkup", title="new", entry_date=past(1))
    url = f"{API}/pets/{pet_id}/history"

    newest_first = client.get(url, headers=a).json()
    assert [e["title"] for e in newest_first["data"]] == ["new", "old"]
    oldest_first = client.get(url, params={"sort": "entry_date"}, headers=a).json()
    assert [e["title"] for e in oldest_first["data"]] == ["old", "new"]
    only_vax = client.get(url, params={"entry_type": "vaccination"}, headers=a).json()
    assert only_vax["total"] == 1 and only_vax["data"][0]["title"] == "old"


def test_no_limit_on_number_of_pets(client):
    a, _ = register(client, "a@example.com")
    for i in range(25):
        make_pet(client, a, name=f"Pet {i:02d}")
    page2 = client.get(f"{API}/pets", params={"page": 2, "limit": 20}, headers=a).json()
    assert page2["total"] == 25 and len(page2["data"]) == 5
