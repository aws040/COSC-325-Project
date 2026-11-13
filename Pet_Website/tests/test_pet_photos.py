"""Photo upload: stored safely, served without a login, owner-only, cleaned up on delete."""
import io

import pytest

pytest.importorskip("PIL")  # Pillow is in requirements.txt; skip rather than crash if missing
from PIL import Image  # noqa: E402

from Core.config import settings  # noqa: E402
from tests.helpers import API, make_entry, make_pet, make_vet, register  # noqa: E402


def png(size=(40, 30), color=(200, 30, 30)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", size, color).save(buf, format="PNG")
    return buf.getvalue()


def upload(client, headers, pet_id, data, name="pet.png", mime="image/png"):
    return client.put(f"{API}/pets/{pet_id}/photo", headers=headers,
                      files={"file": (name, data, mime)})


def file_for(url: str):
    return settings.media_path / "pets" / url.rsplit("/", 1)[1]


def test_upload_serve_replace_and_delete(client):
    a, _ = register(client, "a@example.com")
    pet_id = make_pet(client, a)

    r = upload(client, a, pet_id, png())
    assert r.status_code == 200, r.text
    url = r.json()["photo_url"]
    assert url.startswith("/api/v1/media/pets/") and url.endswith(".jpg")

    served = client.get(url)  # no login header: an <img> tag can't send one
    assert served.status_code == 200 and served.headers["content-type"] == "image/jpeg"
    first_file = file_for(url)
    assert first_file.exists()

    new_url = upload(client, a, pet_id, png(color=(0, 90, 200))).json()["photo_url"]
    assert new_url != url and not first_file.exists()                  # old file cleaned up
    assert client.get(f"{API}/pets", headers=a).json()["data"][0]["photo_url"] == new_url

    assert client.delete(f"{API}/pets/{pet_id}/photo", headers=a).status_code == 204
    assert client.get(f"{API}/pets/{pet_id}", headers=a).json()["photo_url"] is None
    assert client.get(new_url).status_code == 404


def test_bad_uploads_are_rejected(client):
    a, _ = register(client, "a@example.com")
    pet_id = make_pet(client, a)

    text = upload(client, a, pet_id, b"just some text", "x.png")
    assert text.status_code == 400 and "file" in text.json()["error"]["fields"]

    gif = io.BytesIO()
    Image.new("RGB", (10, 10)).save(gif, format="GIF")
    assert upload(client, a, pet_id, gif.getvalue(), "x.gif", "image/gif").status_code == 400

    too_big = upload(client, a, pet_id, b"x" * (5 * 1024 * 1024 + 1))
    assert too_big.status_code == 413 and too_big.json()["error"]["code"] == "FILE_TOO_LARGE"

    no_file = client.put(f"{API}/pets/{pet_id}/photo", headers=a)
    assert no_file.status_code == 400

    assert client.get(f"{API}/pets/{pet_id}", headers=a).json()["photo_url"] is None


def test_only_the_owner_can_change_a_photo(client):
    owner, _ = register(client, "owner@example.com")
    stranger, _ = register(client, "stranger@example.com")
    vet, vet_id = register(client, "vet@example.com")
    make_vet(client, vet)
    pet_id = make_pet(client, owner, veterinarian_id=vet_id)
    url = upload(client, owner, pet_id, png()).json()["photo_url"]

    for who in (stranger, vet):
        assert upload(client, who, pet_id, png()).status_code == 404
        assert client.delete(f"{API}/pets/{pet_id}/photo", headers=who).status_code == 404
    assert file_for(url).exists()


def test_photo_file_is_removed_when_the_pet_or_account_is_deleted(client):
    a, _ = register(client, "a@example.com")
    pet1, pet2 = make_pet(client, a, name="One"), make_pet(client, a, name="Two")
    url1 = upload(client, a, pet1, png()).json()["photo_url"]
    url2 = upload(client, a, pet2, png()).json()["photo_url"]
    make_entry(client, a, pet1)

    assert client.delete(f"{API}/pets/{pet1}", headers=a).status_code == 204
    assert not file_for(url1).exists() and file_for(url2).exists()

    assert client.delete(f"{API}/users/me", headers=a).status_code == 204
    assert not file_for(url2).exists()
