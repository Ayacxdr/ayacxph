"""Package the static assets and audit the local or published photographs."""
import argparse
import base64
import gzip
import hashlib
from html import escape
import http.client
import io
import json
import re
import shutil
import threading
import time
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import quote, urlsplit

from PIL import Image
from seo import SITE, check_redirects, check_seo, gallery_markup

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "dist"
LIMIT = 25 * 1024 * 1024
IMAGES = "http://www.google.com/schemas/sitemap-image/1.1"


def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def catalog(folder):
    script = (folder / "config.js").read_text("utf-8")
    if "raw.githubusercontent.com" in script:
        raise ValueError("El catálogo de Workers debe utilizar rutas locales")
    return json.loads(script.split("window.AYACX_CONFIG = ", 1)[1].strip().removesuffix(";"))


def check_pixels(source, copy):
    """Only the WebP encoding may change, never the decoded shot or its profile."""
    with Image.open(source) as a, Image.open(copy) as b:
        if (a.format != b.format or a.size != b.size or a.mode != b.mode
                or a.tobytes() != b.tobytes()
                or any(a.info.get(k) != b.info.get(k) for k in ("icc_profile", "exif", "xmp"))):
            raise ValueError(f"La entrega de la cinta no coincide con {source}")


def pack_strip(folder, html):
    """Keep every published URL and add smaller lossless encodings for hot sizes."""
    config = catalog(folder)
    highlights = set(config["highlights"])
    for photo in config["photos"]:
        if photo["id"] not in highlights:
            continue
        hint = f'imagesrcset="{escape(photo["srcset"])}"'
        if hint not in html:
            raise ValueError(f"Actualiza la precarga de {photo['id']} con generate-gallery-variants.py")
        position = escape(photo.get("objectPosition") or "50% 50%")
        html = html.replace(hint, f'data-strip-position="{position}" {hint}')
    paths = {item.split(" ")[0] for p in config["photos"] if p["id"] in highlights
             for item in p["srcset"].split(", ")}

    def compact(path):
        if not re.fullmatch(r"\./vistas/[\w-]+/\d+\.webp", path):
            raise ValueError(f"Ruta de cinta inesperada: {path}")
        source = folder / path
        if int(source.stem) > 664:
            return path, path
        data = io.BytesIO()
        with Image.open(source) as image:
            metadata = {k: image.info[k] for k in ("icc_profile", "exif", "xmp") if k in image.info}
            image.save(data, "WEBP", lossless=True, exact=True, method=5, quality=90, **metadata)
        payload = data.getvalue()
        if len(payload) >= source.stat().st_size:
            return path, path
        key = hashlib.sha256(payload).hexdigest()[:20]
        target = f"./vistas/cinta-{key}/{source.name}"
        (folder / target).parent.mkdir(parents=True, exist_ok=True)
        (folder / target).write_bytes(payload)
        return path, target

    with ThreadPoolExecutor(max_workers=2) as pool:
        replacements = dict(pool.map(compact, sorted(paths)))
    # Both discovery in <head> and the viewer use the very same candidate URL.
    script = folder / "config.js"
    content = script.read_text("utf-8")
    for source, target in replacements.items():
        if source != target:
            html = html.replace(source, target)
            content = content.replace(source, target)
    script.write_text(content, encoding="utf-8", newline="\n")
    return html


def audit_icons(folder):
    # Keep one stable PNG URL in the HTML and an ICO for clients that request it directly.
    for page in ("index.html", "credits.html", "servicios.html"):
        head = (folder / page).read_text("utf-8").split("</head>", 1)[0]
        if not re.search(r'<link\b(?=[^>]*\brel="icon")(?=[^>]*\bhref="\./favicon\.png")', head):
            raise ValueError(f"Falta la referencia al icono AY en {page}")
    with Image.open(folder / "favicon.png") as png:
        if png.format != "PNG" or png.size != (192, 192):
            raise ValueError("El icono AY debe ser un PNG de 192 × 192")
        png.verify()
    with Image.open(folder / "favicon.ico") as ico:
        if ico.format != "ICO" or not {(16, 16), (32, 32), (48, 48)} <= ico.info["sizes"]:
            raise ValueError("Faltan tamaños en favicon.ico")
    if digest(folder / "assets/favicon.svg") != digest(folder / "assets/ayacx-ay.svg"):
        raise ValueError("La ruta anterior del icono debe servir el monograma AY")
    return {path: digest(folder / path) for path in ("favicon.png", "favicon.ico", "assets/favicon.svg")}


def audit(folder):
    icons = audit_icons(folder)
    manifest = json.loads((folder / "asset-manifest.json").read_text("utf-8"))
    entries = {entry["path"]: entry for entry in manifest["files"]}
    if not entries or len(entries) != manifest["count"] or len(entries) != len(manifest["files"]):
        raise ValueError("Manifiesto incompleto o duplicado")
    photos = [p for p in catalog(SRC)["photos"] if not p.get("demo")]
    published = {p["id"]: p for p in catalog(folder)["photos"] if not p.get("demo")}
    originals, views, extra = {}, {}, {}
    for photo in photos:
        live = published.pop(photo["id"])
        if {**live, "srcset": photo["srcset"]} != photo:
            raise ValueError(f"Cambió la ficha de {photo['id']}")
        path = photo["originalSrc"].removeprefix("./")
        entry = entries.pop(path)
        file = folder / path
        if (file.stat().st_size != entry["bytes"] or digest(file) != entry["sha256"]
                or entry["dimensions"] != [photo["width"], photo["height"]]):
            raise ValueError(f"El original no coincide con el manifiesto: {path}")
        originals[path] = entry["sha256"]
        for item, delivered in zip(photo["srcset"].split(", "), live["srcset"].split(", "), strict=True):
            source, width = item.rsplit(" ", 1)
            view = source.removeprefix("./")
            if (not source.startswith("./vistas/") or ".." in Path(view).parts
                    or not Path(view).parent.name.endswith("-" + entry["sha256"][:20])
                    or width != Path(view).stem + "w"):
                raise ValueError(f"Vista equivocada: {source}")
            views[view] = digest(folder / view)
            if views[view] != digest(SRC / view):
                raise ValueError(f"La copia de la vista ha cambiado: {view}")
            if delivered != item:
                dest, descriptor = delivered.rsplit(" ", 1)
                if descriptor != width or not re.fullmatch(r"\./vistas/cinta-[0-9a-f]{20}/\d+\.webp", dest):
                    raise ValueError(f"Variante inesperada: {dest}")
                path = dest.removeprefix("./")
                extra[path] = digest(folder / path)
                if path != f"vistas/cinta-{extra[path][:20]}/{Path(view).name}":
                    raise ValueError(f"Huella de la cinta incorrecta: {dest}")
                check_pixels(folder / view, folder / path)
    if entries or published:
        raise ValueError(f"Originales ausentes del catálogo: {list(entries)}")
    check_seo(folder, originals)
    print(f"{len(originals)} originales y {len(views)} vistas verificados por SHA-256")
    print(f"{len(extra)} copias de entrega verificadas píxel por píxel, incluidos sus perfiles")
    return originals | views | extra | icons


def sitemap(files):
    ET.register_namespace("image", IMAGES)
    tree = ET.Element("urlset", xmlns="http://www.sitemaps.org/schemas/sitemap/0.9")
    home = ET.SubElement(tree, "url")
    ET.SubElement(home, "loc").text = SITE + "/"
    if len(files) > 1000:
        print("El sitemap de portada admite 1000 imágenes. Añadir páginas por galería para indexar las restantes.")
    for item in files[:1000]:
        photo = ET.SubElement(home, f"{{{IMAGES}}}image")
        ET.SubElement(photo, f"{{{IMAGES}}}loc").text = SITE + "/" + quote(item["path"])
    credits = ET.SubElement(tree, "url")
    ET.SubElement(credits, "loc").text = SITE + "/credits"
    ET.indent(tree)
    return ET.tostring(tree, encoding="utf-8", xml_declaration=True)


def fast_home(html, folder):
    """Remove blocking round trips without altering CSS order or scripting behavior."""
    def inline(tag, path):
        content = (folder / path).read_text("utf-8")
        if f"</{tag}" in content.lower():
            raise ValueError(f"Contenido no seguro para integrar en HTML: {path}")
        return f"<{tag}>{content}</{tag}>"

    # Only root-level styles use the same relative URLs inside index.html.
    html = re.sub(r'<link rel="stylesheet" href="\./([\w.-]+\.css)(?:\?[^"]*)?">',
                  lambda match: inline("style", match[1]), html)
    html = html.replace('<script src="./navigation-reset.js"></script>', inline("script", "navigation-reset.js"))
    strip = '<div class="contact-strip" id="contact-strip"></div>'
    html = html.replace(strip, strip + inline("script", "strip-start.js"))
    # Inline @font-face already uses swap. Font preloads can hold back paint
    # and compete with the responsive image hints at the start of the head.
    # The tiny header mark should not queue behind hundreds of KB of photos.
    # The separate favicon URLs stay stable for crawlers.
    mark = (folder / "assets/ayacx-ay.svg").read_bytes()
    if len(mark) <= 1024:
        data = base64.b64encode(mark).decode("ascii")
        html = html.replace('src="./assets/ayacx-ay.svg"', f'src="data:image/svg+xml;base64,{data}"')

    # Version the CSS and script URLs. A second visit can start the
    # gallery and animations from cache without revalidating each dependency.
    urls = {}

    # These scripts are independent IIFEs, loaded together with defer.
    # Keep the changing photo catalog separate. If their order or loading
    # semantics change, leave the original script tags in place.
    scripts = ("app", "filmstrip", "motion", "effects", "orbital-hero")
    tags = r"\s+".join(
        rf'<script src="\./{name}\.js(?:\?v=[\w.-]+)?"'
        + ' defer></script>'
        for name in scripts
    )
    if re.search(tags, html):
        sources = [(folder / f"{name}.js").read_bytes() for name in scripts]
        bundle = b"\n;\n".join(sources)
        target = Path("static") / hashlib.sha256(bundle).hexdigest()[:20] / "interfaz.js"
        (folder / target).parent.mkdir(parents=True, exist_ok=True)
        (folder / target).write_bytes(bundle)
        urls["interfaz.js"] = "/" + target.as_posix()
        html = re.sub(tags, '<script src="./interfaz.js" defer></script>', html, count=1)

    def versioned(match):
        path = match[1]
        if path not in urls:
            # Separate URLs avoid inheriting a stale edge cache policy from
            # unversioned paths. Keep the old addresses for existing links.
            source = folder / path
            target = Path("static") / digest(source)[:20] / source.name
            (folder / target).parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source, folder / target)
            urls[path] = "/" + target.as_posix()
        return "." + urls[path]

    html = re.sub(
        r"""\./([\w.-]+\.js|assets/fonts/[\w.-]+\.woff2|assets/ayacx-ay\.svg|assets/orbital\.png|assets/(?:oni|rotulos)\.webp)(?:\?v=[\w.-]+)?(?=['"])""",
        versioned, html,
    )
    return html


def build(folder, preview):
    if folder.exists():
        raise FileExistsError(f"Usa un directorio nuevo para evitar archivos obsoletos: {folder}")
    if (ROOT / "CNAME").read_text().strip() != "ayacxph.com":
        raise ValueError("Dominio inesperado")
    shutil.copytree(SRC, folder, ignore=shutil.ignore_patterns(".nojekyll"))
    for name in ("robots.txt", "servicios.html", "CREDITS.md", "asset-manifest.json"):
        shutil.copyfile(ROOT / name, folder / name)
    entries = json.loads((folder / "asset-manifest.json").read_text("utf-8"))["files"]
    (folder / "sitemap.xml").write_bytes(sitemap(entries))
    with (folder / "robots.txt").open("a", encoding="utf-8", newline="\n") as robots:
        robots.write(f"\nSitemap: {SITE}/sitemap.xml\n")
    home = folder / "index.html"
    html = home.read_text("utf-8")
    if "raw.githubusercontent.com" in html or './config.js?v=' not in html:
        raise ValueError("Revisar los recursos de la portada")
    html = pack_strip(folder, html)
    html = fast_home(html, folder)
    # Put metadata after the visible content, away from the first image hints.
    html = html.replace("</body>", gallery_markup(catalog(folder)["photos"]) + "\n</body>")
    home.write_text(html, encoding="utf-8", newline="\n")
    # A landing URL can include private query parameters. Only send the
    # origin as Referer, even when requesting our own images and scripts.
    headers = "/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin\n"
    if preview:
        headers += "  X-Robots-Tag: noindex, nofollow, noimageindex\n"
    # Only immutable paths containing a digest may use a year-long lifetime.
    headers += """
/vistas/*
  Cache-Control: public, max-age=31536000, immutable, no-transform
/static/*
  Cache-Control: public, max-age=31536000, immutable
/originales/*
  Cache-Control: public, max-age=0, must-revalidate, no-transform
/assets/*
  Cache-Control: public, max-age=0, must-revalidate, no-transform
/favicon.png
  Cache-Control: public, max-age=3600, no-transform
/favicon.ico
  Cache-Control: public, max-age=3600, no-transform
"""
    # Allow lossless HTTP compression on documents. The zone configuration
    # disables RUM injection separately. Image bytes stay protected above.
    for path in ("/credits", "/servicios"):
        headers += f"{path}\n  Cache-Control: public, max-age=0, must-revalidate\n"
    # Let the browser see the viewport and responsive photo hints first.
    # HTTP Link preloads for deferred scripts compete with the visible frames
    # before the HTML can select the correct image for the device.
    headers += "/\n  Cache-Control: public, max-age=60\n"
    (folder / "_headers").write_text(headers, encoding="utf-8", newline="\n")
    files = [f for f in folder.rglob("*") if f.is_file() and f.name not in ("_headers", "_redirects")]
    if len(files) > 20000:
        raise ValueError("Se excede la cantidad de archivos del plan gratuito")
    for file in files:
        if file.stat().st_size > LIMIT:
            raise ValueError(f"Excede 25 MiB, se conserva el archivo y se cancela la publicación: {file}")
    print(f"{len(files)} archivos, {sum(f.stat().st_size for f in files)} bytes")
    return audit(folder)


def check_remote(url, folder, checks):
    # Avoid establishing hundreds of independent TLS connections for one audit.
    local = threading.local()
    host = urlsplit(url).hostname
    preview = "noindex" in (folder / "_headers").read_text("utf-8")
    if preview == (url == SITE):
        raise ValueError("Se debe comprobar producción con el paquete live y la prueba con el paquete preview")
    # The production zone redirects /servicios before Workers receives it.
    pages = ("", "credits", "servicios") if preview else ("", "credits")
    documents = {path: digest(folder / f"{path or 'index'}.html") for path in pages}

    def verify(item):
        path, expected = item
        for retry in range(4):
            if not hasattr(local, "connection"):
                local.connection = http.client.HTTPSConnection(host, timeout=60)
            conn = local.connection
            try:
                encoding = "gzip" if path in documents else "identity"
                conn.request("GET", "/" + quote(path), headers={"Accept-Encoding": encoding})
                with conn.getresponse() as response:
                    robots = response.getheader("X-Robots-Tag", "").lower()
                    if ("noindex" in robots) != preview or (not preview and "noimageindex" in robots):
                        raise ValueError(f"Cabecera de indexación inesperada en /{path}: {robots}")
                    if path in documents and response.getheader("Referrer-Policy", "").lower() != "strict-origin":
                        raise ValueError(f"Política de referencia inesperada en /{path}")
                    if path in checks and "no-transform" not in response.getheader("Cache-Control", ""):
                        raise ValueError(f"Falta la protección de calidad en /{path}")
                    compressed = response.getheader("Content-Encoding", "").lower() == "gzip"
                    if not path and not compressed:
                        raise ValueError("La portada no se entregó comprimida al solicitar gzip")
                    if not path and re.search(r'\bas\s*=\s*"?script\b', response.getheader("Link", ""), re.I):
                        raise ValueError("La portada volvió a adelantar scripts a las fotos de la cinta")
                    if path in documents and compressed:
                        actual = hashlib.sha256(gzip.decompress(response.read())).hexdigest()
                    else:
                        actual = hashlib.file_digest(response, "sha256").hexdigest()
                    if (response.status != 200
                            or (path in checks and not response.headers.get_content_type().startswith("image/"))
                            or actual != expected):
                        raise ValueError(f"Verificar estado, MIME y SHA-256: {path} (HTTP {response.status})")
                return
            except (OSError, EOFError, ValueError, http.client.HTTPException):
                conn.close()
                if retry == 3:
                    raise
                time.sleep(2 ** (retry + 1))

    controls = ("config.js", "asset-manifest.json", "sitemap.xml", "robots.txt",
                *[p.relative_to(folder).as_posix() for p in (folder / "static").glob("*/*")])
    targets = {**documents, **{p: digest(folder / p) for p in controls}, **checks}
    with ThreadPoolExecutor(max_workers=4) as pool:
        for count, _ in enumerate(pool.map(verify, targets.items()), 1):
            if count % 100 == 0:
                print(f"{count}/{len(targets)} respuestas correctas", flush=True)
    print(f"{len(targets)} respuestas verificadas en {url}")
    if not preview:
        check_redirects()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("--mode", choices=("preview", "live"), default="preview")
    parser.add_argument("--verify-url", help="Contrastar el sitio publicado con el paquete ya preparado")
    args = parser.parse_args()
    if args.verify_url:
        origin = args.verify_url.rstrip("/")
        host = urlsplit(origin)
        if host.scheme != "https" or host.netloc != host.hostname or host.path or host.query or host.fragment:
            parser.error("Usa el origen HTTPS de la prueba o del dominio")
        check_remote(origin, args.folder, audit(args.folder))
    else:
        build(args.folder, args.mode == "preview")
