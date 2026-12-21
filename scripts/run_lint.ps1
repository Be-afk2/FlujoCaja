$ErrorActionPreference = "Stop"
Set-Location (Resolve-Path (Join-Path $PSScriptRoot ".."))
venv\Scripts\python.exe -m ruff check api bd web tests
