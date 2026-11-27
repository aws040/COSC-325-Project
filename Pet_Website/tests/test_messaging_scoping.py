import pytest

from Core.database import get_db
from Core.models import Conversation, Pet
from tests.helpers import API, make_pet, make_vet, register


@pytest.fixture
def messaging_participants(client):
    owner_headers, owner_id = register(client, "message-owner@example.com")
    vet_headers, vet_id = register(client, "message-vet@example.com", "Dr", "Smith")
    outsider_headers, _ = register(client, "message-outsider@example.com")
    make_vet(client, vet_headers)
    pet_id = make_pet(client, owner_headers, veterinarian_id=vet_id)

    session_generator = client.app.dependency_overrides[get_db]()
    db = next(session_generator)
    try:
        conversation = Conversation(pet_id=pet_id, owner_id=owner_id, vet_id=vet_id)
        db.add(conversation)
        db.commit()
        db.refresh(conversation)
        conversation_id = conversation.id
    finally:
        session_generator.close()

    return owner_headers, vet_headers, outsider_headers, conversation_id


def test_two_user_conversation_scoping(client, messaging_participants):
    owner_headers, vet_headers, outsider_headers, convo_id = messaging_participants

    # 1. Owner can list their conversations and send a message
    res_owner_convos = client.get(f"{API}/conversations", headers=owner_headers)
    assert res_owner_convos.status_code == 200
    owner_convo = next(
        c for c in res_owner_convos.json()["data"] if c["id"] == convo_id
    )
    assert owner_convo["owner_name"] == "Test User"

    res_send = client.post(
        f"{API}/conversations/{convo_id}/messages",
        json={"body": "Hi Dr. Smith, Buddy has a slight limp."},
        headers=owner_headers,
    )
    assert res_send.status_code == 201
    assert res_send.json()["sender"] == "you"

    # 2. Assigned Vet sees 1 unread message, reads it, and marks conversation read
    res_unread = client.get(f"{API}/conversations/unread-count", headers=vet_headers)
    assert res_unread.status_code == 200
    assert res_unread.json()["unread_count"] == 1

    res_vet_convos = client.get(f"{API}/conversations", headers=vet_headers)
    assert res_vet_convos.status_code == 200
    vet_convo = next(c for c in res_vet_convos.json()["data"] if c["id"] == convo_id)
    assert vet_convo["owner_name"] == "Test User"
    assert len(vet_convo["messages"]) == 1
    assert vet_convo["messages"][0]["sender"] == "care_team"

    res_mark_read = client.post(
        f"{API}/conversations/{convo_id}/read",
        headers=vet_headers,
    )
    assert res_mark_read.status_code == 204

    res_unread_after = client.get(f"{API}/conversations/unread-count", headers=vet_headers)
    assert res_unread_after.json()["unread_count"] == 0

    # 3. Outsider (different owner or unassigned vet) cannot see, post to, or mark read
    res_outsider_convos = client.get(f"{API}/conversations", headers=outsider_headers)
    assert res_outsider_convos.status_code == 200
    assert all(c["id"] != convo_id for c in res_outsider_convos.json()["data"])

    res_outsider_send = client.post(
        f"{API}/conversations/{convo_id}/messages",
        json={"body": "Unauthorized message"},
        headers=outsider_headers,
    )
    assert res_outsider_send.status_code == 403

    res_outsider_read = client.post(
        f"{API}/conversations/{convo_id}/read",
        headers=outsider_headers,
    )
    assert res_outsider_read.status_code == 403


def test_owner_can_start_and_reuse_a_conversation_for_a_connected_pet(
    client, messaging_participants
):
    owner_headers, _, outsider_headers, _ = messaging_participants
    conversations = client.get(
        f"{API}/conversations", headers=owner_headers
    ).json()["data"]
    vet_id = conversations[0]["veterinarian"]["id"]
    pet_id = make_pet(
        client,
        owner_headers,
        name="Mochi",
        veterinarian_id=vet_id,
    )

    created = client.post(
        f"{API}/conversations",
        json={"pet_id": pet_id},
        headers=owner_headers,
    )
    assert created.status_code == 201
    assert created.json()["pet"]["id"] == pet_id
    assert created.json()["messages"] == []

    repeated = client.post(
        f"{API}/conversations",
        json={"pet_id": pet_id},
        headers=owner_headers,
    )
    assert repeated.status_code == 201
    assert repeated.json()["id"] == created.json()["id"]

    forbidden = client.post(
        f"{API}/conversations",
        json={"pet_id": pet_id},
        headers=outsider_headers,
    )
    assert forbidden.status_code == 404


def test_starting_a_conversation_requires_a_registered_veterinarian(client):
    owner_headers, _ = register(client, "message-no-vet@example.com")
    pet_id = make_pet(client, owner_headers)

    response = client.post(
        f"{API}/conversations",
        json={"pet_id": pet_id},
        headers=owner_headers,
    )
    assert response.status_code == 409


def test_unassigned_veterinarian_can_start_outreach_chat(client):
    owner_headers, owner_id = register(client, "outreach-owner@example.com")
    vet_headers, vet_id = register(client, "outreach-vet@example.com", "Dr", "Lee")
    make_vet(client, vet_headers)
    pet_id = make_pet(client, owner_headers, name="Mochi")

    eligible = client.get(
        f"{API}/conversations/eligible-pets", headers=vet_headers
    )
    assert eligible.status_code == 200
    assert eligible.json() == [
        {
            "id": pet_id,
            "name": "Mochi",
            "veterinarian_id": None,
            "owner_id": owner_id,
            "owner_name": "Test User",
            "role": "veterinarian",
        }
    ]

    created = client.post(
        f"{API}/conversations",
        json={"pet_id": pet_id, "initial_message": "Hello, I can help."},
        headers=vet_headers,
    )
    assert created.status_code == 201
    assert created.json()["id"]
    assert created.json()["messages"][0]["body"] == "Hello, I can help."

    db_generator = client.app.dependency_overrides[get_db]()
    db = next(db_generator)
    try:
        assert db.get(Pet, pet_id).veterinarian_id == vet_id
    finally:
        db_generator.close()


def test_veterinarian_cannot_start_chat_for_another_vets_patient(client):
    owner_headers, _ = register(client, "assigned-owner@example.com")
    assigned_vet_headers, assigned_vet_id = register(
        client, "assigned-vet@example.com", "Dr", "Assigned"
    )
    other_vet_headers, _ = register(client, "other-vet@example.com", "Dr", "Other")
    make_vet(client, assigned_vet_headers)
    make_vet(client, other_vet_headers)
    pet_id = make_pet(
        client, owner_headers, veterinarian_id=assigned_vet_id
    )

    response = client.post(
        f"{API}/conversations",
        json={"pet_id": pet_id},
        headers=other_vet_headers,
    )
    assert response.status_code == 403