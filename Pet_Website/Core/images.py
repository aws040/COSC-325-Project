"""Turns an uploaded photo into a safe, small JPEG.

Re-encoding the image (instead of saving the upload as-is) matters because it:
  * strips hidden metadata: phone photos often contain the GPS location of your home,
  * makes sure the file really is an image (not a renamed program or script),
  * shrinks huge photos so pages load quickly.
"""
from io import BytesIO

from PIL import Image, ImageOps, UnidentifiedImageError

ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}
MAX_SIDE = 1600              # longest edge, in pixels, after resizing
MAX_PIXELS = 40_000_000      # refuse absurdly large images (decompression-bomb guard)


class InvalidImageError(ValueError):
    """The upload isn't an acceptable image. The message is safe to show to the user."""


def process_pet_photo(raw: bytes) -> bytes:
    try:
        img = Image.open(BytesIO(raw))
        if img.format not in ALLOWED_FORMATS:
            raise InvalidImageError("Photo must be a JPEG, PNG or WebP image")
        if img.width * img.height > MAX_PIXELS:
            raise InvalidImageError("That image's dimensions are too large")
        img.load()  # decode fully now, so a corrupt file fails here and not later
    except InvalidImageError:
        raise
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError) as exc:
        raise InvalidImageError("That file isn't a valid image") from exc

    img = ImageOps.exif_transpose(img)  # apply the phone's rotation before metadata is dropped

    if img.mode in ("RGBA", "LA") or (img.mode == "P" and "transparency" in img.info):
        rgba = img.convert("RGBA")      # flatten transparency onto white (JPEG has none)
        flat = Image.new("RGB", rgba.size, (255, 255, 255))
        flat.paste(rgba, mask=rgba.getchannel("A"))
        img = flat
    else:
        img = img.convert("RGB")

    img.thumbnail((MAX_SIDE, MAX_SIDE))

    out = BytesIO()
    img.save(out, format="JPEG", quality=85, optimize=True)  # new file: no EXIF/GPS carried over
    return out.getvalue()
