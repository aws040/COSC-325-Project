"""Unit tests for Core/images.py: what happens to the bytes of an uploaded photo."""
import io

import pytest

pytest.importorskip("PIL")
from PIL import Image  # noqa: E402

from Core.images import InvalidImageError, process_pet_photo  # noqa: E402


def encode(img, fmt, **kw) -> bytes:
    buf = io.BytesIO()
    img.save(buf, format=fmt, **kw)
    return buf.getvalue()


def decode(data: bytes):
    return Image.open(io.BytesIO(data))


def test_metadata_including_gps_is_stripped():
    exif = Image.Exif()
    exif[271] = "SecretCamera"
    exif[0x8825] = {1: "N"}  # GPS block
    out = decode(process_pet_photo(encode(Image.new("RGB", (60, 40)), "JPEG", exif=exif)))
    assert out.format == "JPEG" and len(out.getexif()) == 0


def test_large_photos_are_shrunk_and_small_ones_are_not_enlarged():
    assert decode(process_pet_photo(encode(Image.new("RGB", (3000, 2000)), "PNG"))).size == (1600, 1067)
    assert decode(process_pet_photo(encode(Image.new("RGB", (40, 30)), "PNG"))).size == (40, 30)


def test_phone_rotation_is_applied_and_transparency_becomes_white():
    exif = Image.Exif()
    exif[0x0112] = 6  # "rotate 90 degrees"
    rotated = decode(process_pet_photo(encode(Image.new("RGB", (60, 40)), "JPEG", exif=exif)))
    assert rotated.size == (40, 60)

    flat = decode(process_pet_photo(encode(Image.new("RGBA", (20, 20), (0, 0, 0, 0)), "PNG")))
    assert flat.convert("RGB").getpixel((5, 5)) == (255, 255, 255)


@pytest.mark.parametrize("data", [
    b"", b"not an image",
    b"\x89PNG\r\n\x1a\n<script>alert(1)</script>",
    encode(Image.new("RGB", (300, 300)), "PNG")[:200],  # truncated
    encode(Image.new("RGB", (10, 10)), "GIF"),
])
def test_non_images_and_unsupported_formats_are_rejected(data):
    with pytest.raises(InvalidImageError):
        process_pet_photo(data)
