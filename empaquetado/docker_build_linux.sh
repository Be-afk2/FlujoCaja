#!/usr/bin/env bash
set -euo pipefail

SOURCE_DIR=/src
WORK_DIR=/tmp/FlujoCaja-build
OUTPUT_DIR=/output

mkdir -p "$WORK_DIR" "$OUTPUT_DIR"
tar -C "$SOURCE_DIR" \
  --exclude=.git \
  --exclude=venv --exclude=.venv --exclude=.venv-linux \
  --exclude=build --exclude=dist --exclude=__pycache__ \
  --exclude=.pytest_cache --exclude=.ruff_cache --exclude=tools \
  --exclude=.env --exclude='.env.*' --exclude=data --exclude=logs \
  --exclude='*.db' --exclude='*.db-*' --exclude='*.sqlite' --exclude='*.sqlite3' \
  -cf - . | tar -C "$WORK_DIR" -xf -

cd "$WORK_DIR"
PYTHON=python3 bash empaquetado/build_linux.sh
cp "dist/FlujoCaja-linux-$(uname -m).tar.gz" "$OUTPUT_DIR/"
echo "Artefacto copiado a $OUTPUT_DIR"
