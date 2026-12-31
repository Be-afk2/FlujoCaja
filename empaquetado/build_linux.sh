#!/usr/bin/env bash
# Build nativo de FlujoCaja para Linux (one-dir) y archivo tar.gz.
set -euo pipefail

ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [[ "$(uname -s)" != "Linux" ]]; then
  echo "Este empaquetador debe ejecutarse en Linux." >&2
  exit 1
fi

PYTHON="${PYTHON:-python3}"
if ! command -v "$PYTHON" >/dev/null 2>&1; then
  echo "No se encontró $PYTHON. Instala Python 3 y vuelve a intentarlo." >&2
  exit 1
fi

VENV_DIR="$ROOT_DIR/.venv-linux"
if [[ ! -x "$VENV_DIR/bin/python" ]]; then
  "$PYTHON" -m venv "$VENV_DIR"
fi

BUILD_PYTHON="$VENV_DIR/bin/python"
SYSTEM_PYTHON_VERSION="$("$PYTHON" -c 'import sys; print(f"{sys.version_info.major}.{sys.version_info.minor}")')"
VENV_PYTHON_VERSION="$("$BUILD_PYTHON" -c 'import sys; print(f"{sys.version_info.major}.{sys.version_info.minor}")')"
if [[ "$SYSTEM_PYTHON_VERSION" != "$VENV_PYTHON_VERSION" ]]; then
  echo "El entorno $VENV_DIR usa Python $VENV_PYTHON_VERSION y el intérprete seleccionado es $SYSTEM_PYTHON_VERSION." >&2
  echo "Elimina .venv-linux y vuelve a ejecutar este script para recrearlo." >&2
  exit 1
fi

echo "== Instalando dependencias de build en .venv-linux =="
"$BUILD_PYTHON" -m pip install -r requirements-build.txt

echo "== Ejecutando PyInstaller para $(uname -m) =="
"$BUILD_PYTHON" -m PyInstaller --noconfirm --clean empaquetado/FlujoCaja.spec

APP_DIR="$ROOT_DIR/dist/FlujoCaja"
cp THIRD_PARTY_NOTICES.md "$APP_DIR/"
mkdir -p "$APP_DIR/licenses"
cp licenses/*.txt "$APP_DIR/licenses/"

ARCH="$(uname -m)"
ARCHIVE="$ROOT_DIR/dist/FlujoCaja-linux-${ARCH}.tar.gz"
tar -czf "$ARCHIVE" -C "$ROOT_DIR/dist" FlujoCaja
echo "Empaquetado listo: $ARCHIVE"
echo "Para ejecutar: extrae el archivo y ejecuta FlujoCaja/FlujoCaja"
