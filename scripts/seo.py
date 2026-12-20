"""Build photography metadata and check the canonical URLs served by Cloudflare."""
import http.client
import json
import re
import time
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import quote, urljoin, urlsplit
from urllib.robotparser import RobotFileParser

SITE = "https://ayacxph.com"
REDIRECTS = json.loads(Path(__file__).with_name("redirects.json").read_text("utf-8"))


def gallery_markup(photos):
    images = []
    for p in photos:
        if p.get("demo"):
            continue
        if not p.get("alt", "").strip():
            raise ValueError(f"Falta la descripción de {p['id']}")
        images.append({
            "@type": "ImageObject",
            "contentUrl": SITE + "/" + quote(p["originalSrc"].removeprefix("./")),
            "name": p["title"], "description": p["alt"],
            "width": p["width"], "height": p["height"],
            "creator": {"@id": SITE + "/#vision"}, "creditText": p["credit"],
        })
    gallery = {
        "@context": "https://schema.org", "@type": "ImageGallery",
        "url": SITE + "/", "name": "Portafolio de Ayacx Ph",
        "isPartOf": {"@id": SITE + "/#sitio"},
        "about": {"@id": SITE + "/#servicios"}, "image": images,
    }
    # Captions are data, including when a future title contains </script>.
    data = json.dumps(gallery, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    return f'  <script type="application/ld+json">{data}</script>'


class Page(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.canonicals, self.links, self.ids, self.meta = [], [], set(), {}
        self.feed(html)
        self.schemas = [json.loads(s) for s in re.findall(
            r'<script type="application/ld\+json">(.*?)</script>', html, re.S)]

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "id" in a:
            self.ids.add(a["id"])
        if tag == "link" and a.get("rel") == "canonical":
            self.canonicals.append(a["href"])
        if tag == "meta":
            self.meta[a.get("property") or a.get("name")] = a.get("content", "")
        if tag == "a" and "href" in a:
            self.links.append(a["href"])


def check_seo(folder, originals):
    pages = {SITE + "/": Page((folder / "index.html").read_text("utf-8")),
             SITE + "/credits": Page((folder / "credits.html").read_text("utf-8"))}
    sitemap = ET.parse(folder / "sitemap.xml")
    locations = [e.text for e in sitemap.findall("{*}url/{*}loc")]
    photos = [e.text for e in sitemap.findall("{*}url/{*}image/{*}loc")]
    expected = sorted(SITE + "/" + quote(path) for path in originals)
    gallery, = [s for s in pages[SITE + "/"].schemas if s.get("@type") == "ImageGallery"]
    if sorted(locations) != sorted(pages) or sorted(photos) != expected:
        raise ValueError("El sitemap no coincide con las páginas canónicas y los originales")
    if sorted(i["contentUrl"] for i in gallery["image"]) != expected:
        raise ValueError("Las fotografías del JSON-LD no coinciden con el manifiesto")
    robots = RobotFileParser()
    robots.parse((folder / "robots.txt").read_text("utf-8").splitlines())
    if robots.site_maps() != [SITE + "/sitemap.xml"]:
        raise ValueError("Revisar la referencia al sitemap en robots.txt")
    for url, page in pages.items():
        if (page.canonicals != [url] or page.meta.get("og:url") != url
                or not any(s.get("url") == url for s in page.schemas)
                or "noindex" in page.meta.get("robots", "").lower()):
            raise ValueError(f"Revisar canonical, Open Graph, JSON-LD y robots en {url}")
        for href in page.links:
            dest = urljoin(url, href)
            path, _, fragment = dest.partition("#")
            if urlsplit(path).hostname not in ("ayacxph.com", "www.ayacxph.com"):
                continue
            if path in expected:
                continue
            if path not in pages or (fragment and fragment not in pages[path].ids):
                raise ValueError(f"Enlace interno sin destino canónico: {href}")
    for dest in REDIRECTS:
        path, _, fragment = dest.partition("#")
        if fragment and fragment not in pages[SITE + path].ids:
            raise ValueError(f"Sección inexistente: {dest}")
    for url in locations + photos + [SITE + "/sitemap.xml", SITE + "/favicon.png"]:
        for bot in ("Googlebot", "Googlebot-Image", "bingbot"):
            if not robots.can_fetch(bot, url):
                raise ValueError(f"robots.txt bloquea {url} para {bot}")
    print(f"SEO correcto en {len(pages)} páginas y {len(photos)} fotografías")


def redirect_cases():
    # Test the real edge, including the HTTP and www combinations. Never follow
    # a redirect here: the Location header must be the final target in one hop.
    for scheme in ("https", "http"):
        for host in ("ayacxph.com", "www.ayacxph.com"):
            base = scheme + "://" + host
            if base != SITE:
                for path in ("/", "/credits", "/?origen=seo", "/robots.txt", "/sitemap.xml"):
                    yield base + path, SITE + path
            for target, sources in REDIRECTS.items():
                for path in sources:
                    yield base + path, SITE + target
                path, mark, fragment = target.partition("#")
                query = "?utm_source=seo&ref=a%2Fb"
                yield base + sources[0] + query, SITE + path + query + mark + fragment


def check_redirects():
    def check(case):
        source, target = case
        url = urlsplit(source)
        cls = http.client.HTTPSConnection if url.scheme == "https" else http.client.HTTPConnection
        for attempt in range(3):
            conn = cls(url.hostname, timeout=15)
            try:
                conn.request("GET", url.path + ("?" + url.query if url.query else ""))
                with conn.getresponse() as r:
                    location = r.getheader("Location")
                    if r.status != 301 or location != target:
                        raise ValueError(f"{source}: {r.status} {location}, se esperaba 301 {target}")
                return
            except (OSError, http.client.HTTPException, ValueError):
                if attempt == 2:
                    raise
                time.sleep(2 ** attempt)
            finally:
                conn.close()

    cases = list(redirect_cases())
    with ThreadPoolExecutor(max_workers=4) as pool:
        list(pool.map(check, cases))
    print(f"{len(cases)} redirecciones 301 directas verificadas")
