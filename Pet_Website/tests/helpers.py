from datetime import date, timedelta

API = "/api/v1"


def past(days: int = 30) -> str:
    return (date.today() - timedelta(days=days)).isoformat()


def register(client, email: str, first: str = "Test", last: str = "User"):
    """Create an account. Returns (auth headers, user id)."""
    r = client.post(f"{API}/auth/register", json={
        "email": email, "password": "password123", "first_name": first, "last_name": last})
    assert r.status_code == 201, r.text
    body = r.json()
    return {"Authorization": f"Bearer {body['token']}"}, body["user"]["id"]


def make_vet(client, headers):
    r = client.put(f"{API}/users/me/veterinarian-profile",
                   json={"clinic_name": "Test Clinic"}, headers=headers)
    assert r.status_code == 200, r.text


def make_pet(client, headers, **extra) -> int:
    body = {"name": "Biscuit", "category": "dog", "species": "Dog", **extra}
    r = client.post(f"{API}/pets", json=body, headers=headers)
    assert r.status_code == 201, r.text
    return r.json()["id"]


def make_entry(client, headers, pet_id: int, **extra) -> dict:
    body = {"entry_type": "checkup", "title": "Annual checkup", "entry_date": past(), **extra}
    r = client.post(f"{API}/pets/{pet_id}/history", json=body, headers=headers)
    assert r.status_code == 201, r.text
    return r.json()
