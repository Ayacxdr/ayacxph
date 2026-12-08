"""Generate responsive gallery copies from the published originals (Pillow)."""
import io
import json
from pathlib import Path

from PIL import Image, ImageCms, ImageOps

SITE = Path(__file__).resolve().parents[1] / "dist"
OUTPUT = SITE / "assets" / "galeria"
SRGB = ImageCms.createProfile("sRGB")


def web_image(image):
    image = ImageOps.exif_transpose(image)
    has_alpha = "A" in image.getbands() or "transparency" in image.info
    alpha = image.convert("RGBA").getchannel("A") if has_alpha else None
    profile = image.info.get("icc_profile")
    if profile:
        source = ImageCms.ImageCmsProfile(io.BytesIO(profile))
        image = ImageCms.profileToProfile(image, source, SRGB, outputMode="RGB")
    else:
        image = image.convert("RGB")
    if alpha is not None:
        image.putalpha(alpha)
    return image


def generate(photo):
    with Image.open(SITE / photo["originalSrc"]) as source:
        image = web_image(source)
    width, height = image.size
    if (width, height) != (photo["width"], photo["height"]):
        raise ValueError(f"Revisa las dimensiones de {photo['id']}")
    largest = round(width * min(1, 2048 / max(width, height)))
    candidates = []
    for target in sorted({min(480, largest), min(960, largest), largest}):
        size = (target, max(1, round(height * target / width)))
        copy = image.resize(size, Image.Resampling.LANCZOS, reducing_gap=2.0)
        file = OUTPUT / f"{photo['id']}-{target}.webp"
        copy.save(file, "WEBP", quality=79 if target <= 480 else 83, method=4,
                  icc_profile=b"", exif=b"")
        candidates.append(f"./{file.relative_to(SITE).as_posix()} {target}w")
    return ", ".join(candidates)


def main():
    catalog = SITE / "config.js"
    header, data = catalog.read_text("utf-8").split("window.AYACX_CONFIG = ", 1)
    config = json.loads(data.strip().removesuffix(";"))
    OUTPUT.mkdir(exist_ok=True, parents=True)
    for photo in config["photos"]:
        if photo.get("originalSrc", "").startswith(("./assets/", "./originales/")):
            photo["srcset"] = generate(photo)
    body = json.dumps(config, indent=2, ensure_ascii=False)
    catalog.write_text(f"{header}window.AYACX_CONFIG = {body};\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
