"""Prepare full-color lossless WebP views and register originals in the gallery."""
import argparse
import hashlib
import html
import io
import json
import math
import re
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image, ImageCms, ImageOps

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "dist"
# Change the version if resizing, color handling or encoding changes.
RECIPE = "v1"
WIDTHS = (360, 528, 720, 1152, 1728)
STRIP_WIDTHS = (168, 208, 264, 320, 448, 568, 664)
ASSIGNMENT = "window.AYACX_CONFIG = "


def prepare(photo, previous, accept_changes, sizes, share, count):
    local = photo["originalSrc"]
    if not local.startswith(("./assets/", "./originales/")):
        raise ValueError(f"Original local requerido para {photo['id']}: {local}")
    path = (SITE / local).resolve()
    relative = path.relative_to(SITE).as_posix()
    with path.open("rb") as source:
        digest = hashlib.file_digest(source, "sha256").hexdigest()
    if previous and digest != previous["sha256"] and not accept_changes:
        raise ValueError(f"Original modificado: {relative}. Verifica la toma y ejecuta --accept-changes.")

    with Image.open(path) as source:
        width, height = source.size
        if source.getexif().get(274, 1) in (5, 6, 7, 8):
            width, height = height, width
        folder = SITE / "vistas" / f"{RECIPE}-{digest[:20]}"
        folder.mkdir(parents=True, exist_ok=True)
        if share:
            sizes += STRIP_WIDTHS + tuple(phone_widths(share, count, width / height))
        widths = sorted({min(w, width) for w in sizes})
        image = None
        for w in widths:
            target = folder / f"{w}.webp"
            if target.is_file():
                with Image.open(target) as view:
                    if view.format != "WEBP" or view.size != (w, max(1, round(w * height / width))):
                        raise ValueError(f"Vista inválida: {target}")
                continue
            if image is None:
                image = ImageOps.exif_transpose(source)
                profile = image.info.get("icc_profile", b"")
                if image.mode not in ("RGB", "RGBA"):
                    if image.mode in ("CMYK", "LAB") and profile:
                        srgb = ImageCms.ImageCmsProfile(ImageCms.createProfile("sRGB"))
                        image = ImageCms.profileToProfile(image, ImageCms.ImageCmsProfile(io.BytesIO(profile)), srgb, outputMode="RGB")
                        profile = srgb.tobytes()
                    else:
                        image = image.convert("RGBA" if image.has_transparency_data else "RGB")
            frame = image.resize((w, max(1, round(w * height / width))), Image.Resampling.LANCZOS, reducing_gap=3)
            temporary = target.with_suffix(".tmp")
            frame.save(temporary, "WEBP", lossless=True, exact=True, method=2, icc_profile=profile, exif=b"")
            temporary.replace(target)
    photo.setdefault("src", local)
    photo.update(width=width, height=height)
    photo["srcset"] = ", ".join(f"./{folder.relative_to(SITE).as_posix()}/{w}.webp {w}w" for w in widths)
    return dict(path=relative, original_name=(previous or {}).get("original_name", path.name),
                sha256=digest, bytes=path.stat().st_size, dimensions=[width, height])


def strip_shares(highlights):
    """Flex weights of the frames in one lap, in the order used by portfolio.css."""
    weights = [1.52 if i in (2, 4) else 1.3 if i == 5 else 1 for i in range(len(highlights))]
    return {key: weight / sum(weights) for key, weight in zip(highlights, weights)}


def phone_widths(share, count, ratio):
    # At <=640px the lap is 1020px with a 4px gap after each shot. Cover
    # can need more pixels than the frame width for a landscape photograph.
    slot = math.ceil(max((1020 - count * 4) * share, 145 * ratio))
    # Keep the existing ladder for other densities and avoid near duplicates.
    for density in (1, 1.5, 2, 2.625, 3, 4):
        width = math.ceil(slot * density)
        if not any(width <= old <= width * 1.05 for old in WIDTHS + STRIP_WIDTHS):
            yield width


def strip_preloads(highlights, photos):
    """Start visible shots during HTML parsing, using the cover geometry in portfolio.css."""
    shares = strip_shares(highlights)
    gap = f"{len(highlights)} * clamp(4px, .5vw, 9px)"
    links = []
    for index, key in enumerate(highlights):
        photo = photos[key]
        share = shares[key]
        ratio = photo["width"] / photo["height"]

        def cover(width, height):
            return f"max(calc(({width} - {gap}) * {share:.7f}), calc({height} * {ratio:.7f}))"

        sizes = (f'(max-width: 640px) {cover("1020px", "145px")}, '
                 f'(max-width: 950px) {cover("1200px", "160px")}, '
                 f'{cover("100vw", "clamp(160px, 15.4vw, 270px)")}')
        # The first three are in view on a phone. Leave offscreen frames to the observer.
        media = '' if index < 3 else ' media="(min-width: 951px)"'
        priority = 'high' if index < 3 else 'auto'
        sources = html.escape(photo["srcset"], quote=True)
        links.append(f'<link rel="preload" as="image" type="image/webp"{media} fetchpriority="{priority}" '
                     f'imagesrcset="{sources}" imagesizes="{sizes}">')
    return "\n  ".join(links)


def warn_about_borders(photo):
    """Flag matching, near-solid black borders. Never crop a dark photograph automatically."""
    path = photo["srcset"].split(" ", 1)[0]
    with Image.open(SITE / path) as view:
        gray = view.convert("L")
    for edge in ("horizontal", "vertical"):
        width, height = gray.size
        def bar(reverse):
            for offset in range(height // 3):
                row = height - offset - 1 if reverse else offset
                low, high = gray.crop((0, row, width, row + 1)).getextrema()
                if high > 9 or high - low > 4:
                    return offset if high - low > 24 else 0
            return 0
        first, last = bar(False), bar(True)
        if min(first, last) >= max(3, height * .03) and abs(first - last) <= 2:
            print(f"Revisar portada de {photo['id']}: posibles bandas ({edge}). Se conserva la toma.")
        gray = gray.transpose(Image.Transpose.TRANSPOSE)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--accept-changes", action="store_true", help="Registrar sustituciones de originales ya verificados.")
    args = parser.parse_args()
    catalog = SITE / "config.js"
    header, data = catalog.read_text("utf-8").split(ASSIGNMENT, 1)
    config = json.loads(data.strip().removesuffix(";"))
    manifest = ROOT / "asset-manifest.json"
    inventory = json.loads(manifest.read_text("utf-8"))
    previous = {p["path"]: p for p in inventory["files"]}
    photos = [p for p in config["photos"] if p.get("demo") is False]
    if len({p["originalSrc"] for p in photos}) != len(photos) or len({p["id"] for p in photos}) != len(photos):
        raise ValueError("Hay identificadores o rutas de originales duplicados")
    # Use the same selections as the site, including the first shot of a new series.
    highlights = config.get("highlights", [])
    shares = strip_shares(highlights)
    covers = {}
    for p in photos:
        key = (p["category"], p.get("series"))
        if key not in covers or config.get("covers", {}).get(key[1]) == p["id"]:
            covers[key] = p["id"]

    def sizes_for(photo):
        sizes = WIDTHS
        if photo["id"] in covers.values():
            sizes += (900,)
        return sizes

    with ThreadPoolExecutor(max_workers=2) as workers:
        jobs = [workers.submit(prepare, p, previous.get(p["originalSrc"].removeprefix("./")),
                               args.accept_changes, sizes_for(p), shares.get(p["id"]), len(highlights))
                for p in photos]
        files = [job.result() for job in jobs]
    for photo in photos:
        if photo["id"] in covers.values():
            warn_about_borders(photo)
    by_path = {item["path"]: item for item in files}
    files = [by_path.pop(key) for key in previous if key in by_path] + list(by_path.values())
    inventory.update(count=len(files), portraits=sum(p["category"] == "retrato" for p in photos),
                     events=sum(p["category"] == "evento" for p in photos), files=files)
    manifest.write_text(json.dumps(inventory, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    catalog.write_text(header + ASSIGNMENT + json.dumps(config, indent=2, ensure_ascii=False) + ";\n", encoding="utf-8", newline="\n")
    home = SITE / "index.html"
    template = home.read_text("utf-8")
    photos_by_id = {p["id"]: p for p in photos}
    preloads = strip_preloads(config.get("highlights", []), photos_by_id)
    template = re.sub(r'<!-- strip:start -->.*?<!-- strip:end -->',
                      lambda _: f"<!-- strip:start -->\n  {preloads}\n  <!-- strip:end -->", template, flags=re.S)
    sample_ids = ("retrato-dsc05135", "retrato-dsc02546", "retrato-dsc03144")
    samples = [photos_by_id[key] for key in sample_ids if key in photos_by_id]
    links = []
    for p in samples:
        original = html.escape(p["originalSrc"], quote=True)
        variants = html.escape(p["srcset"], quote=True)
        small = variants.split(" ", 1)[0]
        alt = html.escape(p.get("alt") or p["title"], quote=True)
        links.append(f'<a href="{original}" target="_blank" rel="noopener noreferrer">'
                     f'<img src="{small}" srcset="{variants}" sizes="auto, (max-width: 640px) 100vw, 33vw" '
                     f'width="{p["width"]}" height="{p["height"]}" alt="{alt}" loading="lazy" decoding="async"></a>')
    home.write_text(re.sub(r'(<div class="noscript-gallery">).*?(</div></noscript>)',
                           lambda m: m[1] + "".join(links) + m[2], template, flags=re.S),
                    encoding="utf-8", newline="\n")
    print(f"{len(files)} originales y sus vistas preparados.")


if __name__ == "__main__":
    main()
