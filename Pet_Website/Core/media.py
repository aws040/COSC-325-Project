"""Where uploaded files live on disk, and how to build their public URLs."""
import uuid
from pathlib import Path
from typing import Optional

from Core.config import settings
from Core.images import process_pet_photo

# Files are served by the app under this prefix (see Main.py).
MEDIA_URL = "/api/v1/media"


def pets_dir() -> Path:
    return settings.media_path / "pets"


def pet_photo_url(filename: Optional[str]) -> Optional[str]:
    return f"{MEDIA_URL}/pets/{filename}" if filename else None


def save_pet_photo(raw: bytes) -> str:
    """Validate, clean and store a photo. Returns the new file name.
    Raises Core.images.InvalidImageError if the upload isn't a usable image."""
    jpeg = process_pet_photo(raw)
    name = f"{uuid.uuid4().hex}.jpg"  # random, so URLs can't be guessed
    folder = pets_dir()
    folder.mkdir(parents=True, exist_ok=True)
    (folder / name).write_bytes(jpeg)
    return name


def delete_pet_photo(filename: Optional[str]) -> None:
    """Best-effort delete. A leftover file is harmless, so never fail a request over it."""
    if not filename or Path(filename).name != filename:  # refuse anything with a path in it
        return
    try:
        (pets_dir() / filename).unlink(missing_ok=True)
    except OSError:
        pass
