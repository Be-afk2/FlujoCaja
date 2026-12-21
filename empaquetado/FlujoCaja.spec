# -*- mode: python ; coding: utf-8 -*-
# Especificación de PyInstaller para FlujoCaja (one-dir).
# Build Windows: .\empaquetado\build.ps1
# Build Linux: ./empaquetado/build_linux.sh

import sys
from pathlib import Path

from PyInstaller.utils.hooks import collect_submodules

root = Path(SPECPATH).parent

hiddenimports = []
for _pkg in [
    "uvicorn",
    "alembic",
    "sqlalchemy",
    "sqlmodel",
    "pydantic",
    "passlib",
    "bcrypt",
    "rich",
    "multipart",
]:
    hiddenimports += collect_submodules(_pkg)

datas = [
    (str(root / "web"), "web"),
    (str(root / "alembic"), "alembic"),
    (str(root / "alembic.ini"), "."),
    (str(root / "assets"), "assets"),
]

a = Analysis(
    [str(root / "main.py")],
    pathex=[str(root)],
    binaries=[],
    datas=datas,
    hiddenimports=hiddenimports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[
        "menus",
        "widget",
        "app",
        "tests",
        "pytest",
        "httpx",
        "ruff",
        "sklearn",
        "scipy",
    ],
    noarchive=False,
)

pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    exclude_binaries=True,
    name="FlujoCaja",
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    console=False,
    disable_windowed_traceback=False,
    icon=[str(root / "assets" / ("icon.ico" if sys.platform == "win32" else "icon.png"))],
)

coll = COLLECT(
    exe,
    a.binaries,
    a.datas,
    strip=False,
    upx=True,
    upx_exclude=[],
    name="FlujoCaja",
)
