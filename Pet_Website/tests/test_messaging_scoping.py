import pytest

from Core.database import get_db
from Core.models import Conversation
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
    assert any(c["id"] == convo_id for c in res_owner_convos.json()["data"])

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