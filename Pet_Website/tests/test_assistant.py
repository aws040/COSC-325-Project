"""The assistant endpoints, using a fake AI so no real service is needed."""
import pytest

from Core.ai.provider import get_provider
from Main import app
from tests.helpers import API, make_entry, make_pet, make_vet, register


class FakeProvider:
    available = True

    def __init__(self):
        self.requests = []

    def generate(self, request):
        self.requests.append(request)
        return "Fake answer"


@pytest.fixture()
def fake_ai():
    provider = FakeProvider()
    app.dependency_overrides[get_provider] = lambda: provider
    yield provider
    app.dependency_overrides.pop(get_provider, None)


def ask(client, headers, pet_id, question="How much should she eat?", **extra):
    return client.post(f"{API}/assistant/ask", headers=headers,
                       json={"pet_id": pet_id, "question": question, **extra})


def test_requires_login(client):
    assert client.get(f"{API}/assistant/status").status_code == 401
    assert client.post(f"{API}/assistant/ask", json={"pet_id": 1, "question": "hi"}).status_code == 401


def test_reports_unavailable_until_a_provider_is_set_up(client):
    a, _ = register(client, "a@example.com")
    assert client.get(f"{API}/assistant/status", headers=a).json() == {"available": False}
    pet_id = make_pet(client, a)
    r = ask(client, a, pet_id)
    assert r.status_code == 503 and r.json()["error"]["code"] == "ASSISTANT_UNAVAILABLE"


def test_status_is_available_with_a_provider(client, fake_ai):
    a, _ = register(client, "a@example.com")
    assert client.get(f"{API}/assistant/status", headers=a).json() == {"available": True}


def test_owner_gets_an_answer_built_from_their_pets_data(client, fake_ai):
    owner, _ = register(client, "owner@example.com", "Amelia", "Park")
    vet, vet_id = register(client, "vet@example.com", "Elena", "Rivera")
    make_vet(client, vet)
    pet_id = make_pet(client, owner, name="Juniper", category="reptile", species="Ball Python",
                      allergies="Latex", microchip_number="985112000123456",
                      veterinarian_id=vet_id)
    make_pet(client, owner, name="Biscuit")                       # a second pet of the same owner
    make_entry(client, vet, pet_id, title="Rabies booster", entry_type="vaccination")

    r = ask(client, owner, pet_id, "Is she eating enough?",
            conversation=[{"role": "user", "content": "Hi"}, {"role": "assistant", "content": "Hello!"}])
    assert r.status_code == 200, r.text
    assert r.json()["answer"] == "Fake answer" and "veterinarian" in r.json()["disclaimer"]

    sent = fake_ai.requests[-1]
    assert sent.question == "Is she eating enough?"
    assert [t.role for t in sent.conversation] == ["user", "assistant"]
    assert "Name: Juniper" in sent.pet_context and "Latex" in sent.pet_context
    assert "Rabies booster" in sent.pet_context and "recorded by: veterinarian" in sent.pet_context
    for private in ("985112000123456", "owner@example.com", "Rivera", "Biscuit"):
        assert private not in sent.pet_context, private
    assert "veterinarian" in sent.system_prompt.lower()


def test_cannot_ask_about_someone_elses_pet(client, fake_ai):
    a, _ = register(client, "a@example.com")
    b, _ = register(client, "b@example.com")
    vet, vet_id = register(client, "vet@example.com")
    make_vet(client, vet)
    pet_id = make_pet(client, a, veterinarian_id=vet_id)

    assert ask(client, b, pet_id).status_code == 404
    assert ask(client, vet, pet_id).status_code == 404      # owner-only for now
    assert ask(client, a, 999999).status_code == 404
    assert fake_ai.requests == []                           # the AI was never called


def test_input_is_validated(client, fake_ai):
    a, _ = register(client, "a@example.com")
    pet_id = make_pet(client, a)
    assert ask(client, a, pet_id, "   ").status_code == 400
    assert ask(client, a, pet_id, "x" * 1001).status_code == 400
    too_long = [{"role": "user", "content": "q"}] * 11
    assert ask(client, a, pet_id, conversation=too_long).status_code == 400
    assert ask(client, a, pet_id, conversation=[{"role": "system", "content": "x"}]).status_code == 400
    assert fake_ai.requests == []


def test_provider_failure_becomes_a_clean_503(client):
    from Core.ai.provider import AssistantUnavailable

    class Broken:
        available = True

        def generate(self, request):
            raise AssistantUnavailable("The assistant timed out. Please try again.")

    app.dependency_overrides[get_provider] = lambda: Broken()
    try:
        a, _ = register(client, "a@example.com")
        r = ask(client, a, make_pet(client, a))
        assert r.status_code == 503 and "timed out" in r.json()["error"]["message"]
    finally:
        app.dependency_overrides.pop(get_provider, None)
