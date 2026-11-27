import pytest

from Core.database import get_db
from Core.models import Conversation
from tests.helpers import API, make_pet, make_vet, register


@pytest.fixture
def messaging_participants(client):
    owner_headers, owner_id = register(client, "notification-owner@example.com")
    vet_headers, vet_id = register(
        client, "notification-vet@example.com", "Dr", "Smith"
    )
    outsider_headers, _ = register(client, "notification-outsider@example.com")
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


def test_message_notifications_are_recipient_scoped_and_clear_when_read(
    client, messaging_participants
):
    owner_headers, vet_headers, outsider_headers, conversation_id = (
        messaging_participants
    )
    sent = client.post(
        f"{API}/conversations/{conversation_id}/messages",
        json={"body": "Biscuit is doing much better."},
        headers=owner_headers,
    )
    assert sent.status_code == 201

    vet_notifications = client.get(f"{API}/notifications", headers=vet_headers)
    assert vet_notifications.status_code == 200
    assert vet_notifications.json()["unread_count"] == 1
    notification = vet_notifications.json()["data"][0]
    assert notification["id"] == sent.json()["id"]
    assert notification["conversation_id"] == conversation_id
    assert notification["pet_id"] > 0
    assert notification["pet_name"] == "Biscuit"
    assert notification["sender_name"] == "Test User"
    assert notification["body"] == "Biscuit is doing much better."
    assert notification["sent_at"] == sent.json()["sent_at"]

    owner_notifications = client.get(
        f"{API}/notifications", headers=owner_headers
    )
    assert owner_notifications.status_code == 200
    assert owner_notifications.json() == {"data": [], "unread_count": 0}

    outsider_notifications = client.get(
        f"{API}/notifications", headers=outsider_headers
    )
    assert outsider_notifications.status_code == 200
    assert outsider_notifications.json() == {"data": [], "unread_count": 0}

    marked_read = client.post(
        f"{API}/conversations/{conversation_id}/read", headers=vet_headers
    )
    assert marked_read.status_code == 204
    cleared = client.get(f"{API}/notifications", headers=vet_headers)
    assert cleared.status_code == 200
    assert cleared.json() == {"data": [], "unread_count": 0}


def test_owner_notification_identifies_veterinarian_sender(
    client, messaging_participants
):
    owner_headers, vet_headers, _, conversation_id = messaging_participants
    sent = client.post(
        f"{API}/conversations/{conversation_id}/messages",
        json={"body": "I reviewed Biscuit's update."},
        headers=vet_headers,
    )
    assert sent.status_code == 201

    notifications = client.get(f"{API}/notifications", headers=owner_headers)
    assert notifications.status_code == 200
    assert notifications.json()["unread_count"] == 1
    assert notifications.json()["data"][0]["sender_name"] == "Dr. Smith"
    assert notifications.json()["data"][0]["body"] == "I reviewed Biscuit's update."