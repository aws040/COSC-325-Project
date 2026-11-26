"""Care task lifecycle, validation and isolation across owners and pets."""
from datetime import datetime

import pytest
from sqlalchemy import func, select

from Core.database import get_db
from Core.models import CareTask
from Main import app
from tests.helpers import API, make_pet, make_vet, register


def tasks_url(pet_id):
    return f"{API}/pets/{pet_id}/care-tasks"


def make_task(client, owner, pet_id, **extra):
    response = client.post(tasks_url(pet_id), headers=owner,
                           json={"title": "Refresh water", **extra})
    assert response.status_code == 201, response.text
    return response.json()


def test_care_task_lifecycle(client):
    owner, _ = register(client, "owner@example.com")
    pet_id = make_pet(client, owner)
    url = tasks_url(pet_id)
    assert client.get(url, headers=owner).json() == {"data": [], "total": 0, "page": 1, "limit": 20}

    task = make_task(client, owner, pet_id, title="  Refresh water  ", notes="  Clean bowl  ", due_date="2030-04-12")
    assert task["title"] == "Refresh water" and task["notes"] == "Clean bowl"
    assert task["pet_id"] == pet_id and task["completed_at"] is None
    for field in ("created_at", "updated_at"):
        assert task[field].endswith("Z")
        datetime.fromisoformat(task[field])
    item_url = f"{url}/{task['id']}"
    changed = client.patch(item_url, headers=owner, json={"title": "Wash bowl", "due_date": None, "notes": "  "})
    assert changed.status_code == 200
    assert changed.json()["title"] == "Wash bowl"
    assert changed.json()["due_date"] is None and changed.json()["notes"] is None
    assert client.patch(item_url, headers=owner, json={}).json() == changed.json()

    completed = client.post(f"{item_url}/complete", headers=owner)
    assert completed.status_code == 200 and completed.json()["completed_at"].endswith("Z")
    assert client.post(f"{item_url}/complete", headers=owner).json() == completed.json()
    edited = client.patch(item_url, headers=owner, json={"notes": "Done after breakfast"}).json()
    assert edited["completed_at"] == completed.json()["completed_at"]
    assert edited["title"] == "Wash bowl"  # omitted fields survive a partial update
    assert client.get(url, headers=owner).json()["data"] == [edited]
    assert client.delete(item_url, headers=owner).status_code == 204
    assert client.get(url, headers=owner).json()["total"] == 0
    assert client.post(f"{item_url}/complete", headers=owner).status_code == 404
    assert client.patch(item_url, headers=owner, json={"title": "x"}).status_code == 404
    assert client.delete(item_url, headers=owner).status_code == 404


def test_care_tasks_are_scoped_to_owner_and_parent_pet(client):
    owner, _ = register(client, "owner@example.com")
    other, _ = register(client, "other@example.com")
    vet, vet_id = register(client, "vet@example.com")
    make_vet(client, vet)
    pet_id = make_pet(client, owner, veterinarian_id=vet_id)
    sibling_id = make_pet(client, owner, name="Other pet")
    other_pet_id = make_pet(client, other)
    task = make_task(client, owner, pet_id)
    other_task = make_task(client, other, other_pet_id, title="Other household")
    url = tasks_url(pet_id)
    for outsider in (other, vet):
        assert client.get(url, headers=outsider).status_code == 404
        assert client.post(url, headers=outsider, json={"title": "Intrusion"}).status_code == 404
        assert client.patch(f"{url}/{task['id']}", headers=outsider, json={"title": "Intrusion"}).status_code == 404
        assert client.post(f"{url}/{task['id']}/complete", headers=outsider).status_code == 404
        assert client.delete(f"{url}/{task['id']}", headers=outsider).status_code == 404

    # Owning both pets still doesn't make task IDs interchangeable between their URLs.
    for wrong_id in (sibling_id, other_pet_id, 999999):
        wrong_url = f"{tasks_url(wrong_id)}/{task['id']}"
        assert client.patch(wrong_url, headers=owner, json={"title": "Intrusion"}).status_code == 404
        assert client.post(f"{wrong_url}/complete", headers=owner).status_code == 404
        assert client.delete(wrong_url, headers=owner).status_code == 404
    # A task from another household cannot be accessed through an owned pet either.
    assert client.patch(f"{url}/{other_task['id']}", headers=owner, json={"title": "Intrusion"}).status_code == 404
    assert client.post(f"{url}/{other_task['id']}/complete", headers=owner).status_code == 404
    assert client.delete(f"{url}/{other_task['id']}", headers=owner).status_code == 404
    assert client.get(tasks_url(sibling_id), headers=owner).json()["data"] == []
    assert client.get(url, headers=owner).json()["data"] == [task]
    assert client.get(tasks_url(other_pet_id), headers=other).json()["data"] == [other_task]


def test_care_task_endpoints_require_authentication(client):
    url = tasks_url(1)
    for method, path, body in [("GET", url, None), ("POST", url, {"title": "Water"}),
                               ("PATCH", f"{url}/1", {"title": "Water"}),
                               ("POST", f"{url}/1/complete", None), ("DELETE", f"{url}/1", None)]:
        assert client.request(method, path, json=body).status_code == 401


@pytest.mark.parametrize("body", [
    {"title": ""}, {"title": "  "}, {"title": None}, {"title": "x" * 151},
    {"title": "Water", "due_date": "not-a-date"}, {"title": "Water", "due_date": "2026-02-30"},
    {"title": "Water", "notes": "x" * 5001}, {"title": "Water", "pet_id": 999},
    {"title": "Water", "owner_id": 999}, {"title": "Water", "completed_at": "2026-01-01T00:00:00Z"},
])
def test_care_task_validation_and_server_controlled_fields(client, body):
    owner, _ = register(client, "owner@example.com")
    pet_id = make_pet(client, owner)
    task = make_task(client, owner, pet_id)
    url = tasks_url(pet_id)
    for response in (client.post(url, headers=owner, json=body),
                     client.patch(f"{url}/{task['id']}", headers=owner, json=body)):
        assert response.status_code == 400
        assert response.json()["error"]["code"] == "VALIDATION_ERROR"
    assert client.get(url, headers=owner).json()["data"] == [task]
    assert client.post(url, headers=owner, json={}).status_code == 400


def test_care_tasks_filter_order_and_pagination(client):
    owner, _ = register(client, "owner@example.com")
    pet_id = make_pet(client, owner)
    url = tasks_url(pet_id)
    make_task(client, owner, pet_id, title="Undated")
    make_task(client, owner, pet_id, title="Later", due_date="2030-04-12")
    done = make_task(client, owner, pet_id, title="Done", due_date="2020-01-01")
    make_task(client, owner, pet_id, title="First", due_date="2025-01-01")
    make_task(client, owner, pet_id, title="Same day", due_date="2025-01-01")
    client.post(f"{url}/{done['id']}/complete", headers=owner)
    assert [task["title"] for task in client.get(url, headers=owner).json()["data"]] == [
        "First", "Same day", "Later", "Undated", "Done"]
    second = client.get(url, headers=owner, params={"completed": "false", "page": 2, "limit": 2}).json()
    assert second["total"] == 4 and second["page"] == 2 and second["limit"] == 2
    assert [task["title"] for task in second["data"]] == ["Later", "Undated"]
    completed = client.get(url, headers=owner, params={"completed": "true"}).json()
    assert completed["total"] == 1 and completed["data"][0]["title"] == "Done"
    assert client.get(url, headers=owner, params={"page": 99}).json()["data"] == []
    for params in ({"page": 0}, {"limit": 0}, {"limit": 101}, {"completed": "maybe"}):
        assert client.get(url, headers=owner, params=params).status_code == 400


@pytest.mark.parametrize("delete_owner", [False, True])
def test_care_tasks_cascade_with_pet_or_owner(client, delete_owner):
    owner, _ = register(client, "owner@example.com")
    other, _ = register(client, "other@example.com")
    pet_id = make_pet(client, owner)
    make_task(client, owner, pet_id)
    other_task = make_task(client, other, make_pet(client, other))
    target = f"{API}/users/me" if delete_owner else f"{API}/pets/{pet_id}"
    assert client.delete(target, headers=owner).status_code == 204
    # Query the test database directly: a scoped 404 alone wouldn't detect orphaned rows.
    sessions = app.dependency_overrides[get_db]()
    db = next(sessions)
    try:
        assert db.scalar(select(func.count()).select_from(CareTask)) == 1
        assert db.get(CareTask, other_task["id"]) is not None
    finally:
        sessions.close()
