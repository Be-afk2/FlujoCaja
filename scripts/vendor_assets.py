"""Integra assets de terceros (fuentes, Font Awesome) en web/vendor y web/fonts.

Tailwind se compila aparte con scripts/build_tailwind.py (no se descarga el CDN).
Requiere internet en la máquina de desarrollo. Uso:
    python scripts/vendor_assets.py
"""
import pathlib
import re
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
WEB = ROOT / "web"
FONTS = WEB / "fonts"
CSS = WEB / "css"

CHROME_UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
)
HEADERS = {"User-Agent": CHROME_UA}

INTER_URL = "https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap"

FONTAWESOME_VERSION = "6.4.0"
FONTAWESOME_CSS_URL = f"https://cdnjs.cloudflare.com/ajax/libs/font-awesome/{FONTAWESOME_VERSION}/css/all.min.css"


def fetch(url: str) -> bytes:
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()


def download(url: str, dest: pathlib.Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists():
        print(f"ya existe: {dest.name}")
        return
    with open(dest, "wb") as f:
        f.write(fetch(url))
    print(f"descargado: {dest} ({dest.stat().st_size} bytes)")


def vendor_fonts() -> None:
    FONTS_DIR = WEB / "fonts"
    CSS_DIR = WEB / "css"
    FONTS_DIR.mkdir(parents=True, exist_ok=True)
    CSS_DIR.mkdir(parents=True, exist_ok=True)
    css = fetch(INTER_URL).decode("utf-8")
    latin_faces = re.findall(r"/\* latin \*/\s*(@font-face\s*\{.*?\})", css, re.DOTALL)
    if not latin_faces:
        raise RuntimeError("Google Fonts no devolvió subconjuntos latinos de Inter")

    chunks = ["/* Generado por scripts/vendor_assets.py: Inter latin */"]
    for face in latin_faces:
        weight = re.search(r"font-weight:\s*(\d+)", face)
        url = re.search(r"url\((https://[^)]+)\)", face)
        if not weight or not url:
            continue
        slug = f"inter-{weight.group(1)}.woff2"
        download(url.group(1), FONTS_DIR / slug)
        face = face.replace(url.group(1), f"../fonts/{slug}")
        chunks.append(face)
    (CSS_DIR / "fonts.css").write_text("\n".join(chunks), encoding="utf-8")
    print(f"fonts.css generado: {CSS_DIR / 'fonts.css'}")

    # El bundle web usa solo Inter; elimina fuentes antiguas y subconjuntos no latinos.
    for path in FONTS_DIR.glob("*.woff2"):
        if not re.fullmatch(r"inter-(300|400|500|600|700)\.woff2", path.name):
            path.unlink()


def vendor_fontawesome() -> None:
    base = f"https://cdnjs.cloudflare.com/ajax/libs/font-awesome/{FONTAWESOME_VERSION}"
    css_bytes = fetch(FONTAWESOME_CSS_URL)
    css = css_bytes.decode("utf-8")
    dest_css = WEB / "vendor" / "fontawesome" / "css" / "all.min.css"
    dest_css.parent.mkdir(parents=True, exist_ok=True)
    dest_css.write_bytes(css_bytes)
    print(f"descargado: {dest_css}")
    # WebEngine carga WOFF2; los fallbacks TTF duplican los mismos glifos.
    css = re.sub(r",?url\((?:\.\./)+webfonts/[^)]+\.ttf\) format\(['\"]truetype['\"]\)", "", css)
    dest_css.write_text(css, encoding="utf-8")
    refs = set(re.findall(r"url\(([^)]+)\)", css))
    for ref in sorted(refs):
        if ref.startswith("data:") or ref.startswith("http") or ref.endswith(".ttf"):
            continue
        rel = ref.lstrip("../")
        download(f"{base}/{rel}", WEB / "vendor" / "fontawesome" / rel)
    for path in (WEB / "vendor" / "fontawesome" / "webfonts").glob("*.ttf"):
        path.unlink()


def main() -> None:
    vendor_fonts()
    vendor_fontawesome()
    print("Vendoring completo.")


if __name__ == "__main__":
    main()
