"""Compila Tailwind CSS sin Node usando el CLI standalone oficial.

Uso:
    python scripts/build_tailwind.py
    python scripts/build_tailwind.py --watch

La primera vez descarga ``tailwindcss`` v3.4.17 en ``tools/`` (ignorado por
git) y después genera ``web/css/tailwind.css`` (minificado, versionado).
Requiere internet solo para la descarga inicial del binario.
"""
from __future__ import annotations

import argparse
import hashlib
import platform
import stat
import subprocess
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TOOLS = ROOT / "tools"
VERSION = "3.4.17"
RELEASE = f"https://github.com/tailwindlabs/tailwindcss/releases/download/v{VERSION}"
CONFIG = ROOT / "tailwind.config.js"
INPUT = ROOT / "web" / "css" / "tailwind.src.css"
OUTPUT = ROOT / "web" / "css" / "tailwind.css"


def asset_name() -> str:
    """Devuelve el binario standalone que corresponde a esta plataforma."""
    system = platform.system().lower()
    machine = platform.machine().lower()

    if system == "windows":
        return "tailwindcss-windows-arm64.exe" if machine in {"arm64", "aarch64"} else "tailwindcss-windows-x64.exe"
    if system == "darwin":
        return "tailwindcss-macos-arm64" if machine in {"arm64", "aarch64"} else "tailwindcss-macos-x64"
    if system == "linux":
        if machine in {"arm64", "aarch64"}:
            return "tailwindcss-linux-arm64"
        if machine in {"armv7l", "armv7", "arm"}:
            return "tailwindcss-linux-armv7"
        return "tailwindcss-linux-x64"

    raise SystemExit(f"Plataforma no soportada: {system}/{machine}")


def fetch(url: str) -> bytes:
    request = urllib.request.Request(url, headers={"User-Agent": f"FlujoCaja-build/{VERSION}"})
    with urllib.request.urlopen(request, timeout=120) as response:
        return response.read()


def expected_sha256(name: str) -> str | None:
    """Lee el hash publicado en sha256sums.txt (si está disponible)."""
    try:
        sums = fetch(f"{RELEASE}/sha256sums.txt").decode("utf-8")
    except OSError as exc:
        print(f"aviso: no se pudo descargar sha256sums.txt ({exc})")
        return None
    for line in sums.splitlines():
        parts = line.split()
        if len(parts) >= 2 and parts[-1].lstrip("*") == name:
            return parts[0]
    return None


def ensure_binary(force: bool = False) -> Path:
    name = asset_name()
    dest = TOOLS / name
    if dest.exists() and not force:
        print(f"binario: {dest} (ya existe)")
        return dest

    TOOLS.mkdir(parents=True, exist_ok=True)
    print(f"descargando {name}...")
    data = fetch(f"{RELEASE}/{name}")
    expected = expected_sha256(name)
    if expected:
        actual = hashlib.sha256(data).hexdigest()
        if actual != expected:
            raise SystemExit(f"checksum inválido para {name}: {actual} != {expected}")
        print("checksum: ok")
    dest.write_bytes(data)
    if platform.system().lower() != "windows":
        dest.chmod(dest.stat().st_mode | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)
    print(f"descargado: {dest} ({dest.stat().st_size} bytes)")
    return dest


def build(binary: Path, watch: bool) -> int:
    command = [
        str(binary),
        "-c",
        str(CONFIG),
        "-i",
        str(INPUT),
        "-o",
        str(OUTPUT),
        "--minify",
    ]
    if watch:
        command.append("--watch")

    print("compilando:", " ".join(command))
    result = subprocess.run(command, cwd=ROOT, check=False)
    if result.returncode == 0 and OUTPUT.exists():
        print(f"generado: {OUTPUT} ({OUTPUT.stat().st_size} bytes)")
    return result.returncode


def main() -> int:
    parser = argparse.ArgumentParser(description="Compila Tailwind CSS con el CLI standalone.")
    parser.add_argument("--watch", action="store_true", help="Recompila al cambiar archivos.")
    parser.add_argument("--force-download", action="store_true", help="Vuelve a descargar el binario.")
    args = parser.parse_args()

    binary = ensure_binary(force=args.force_download)
    return build(binary, watch=args.watch)


if __name__ == "__main__":
    sys.exit(main())
