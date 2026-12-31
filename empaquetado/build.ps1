# Build de FlujoCaja como app de escritorio (one-dir) + zip.
# Requisitos: internet (para pip), el resto es local.
$ErrorActionPreference = "Stop"
Set-Location (Resolve-Path (Join-Path $PSScriptRoot ".."))

Write-Host "== Instalando dependencias de build =="
$python = Join-Path (Get-Location) "venv\Scripts\python.exe"
if (-not (Test-Path $python -PathType Leaf)) {
    throw "No se encontró el Python del entorno virtual: $python. Crea venv e instala requirements-build.txt."
}
& $python -m pip install -r requirements-build.txt
if ($LASTEXITCODE -ne 0) { throw "Falló la instalación de dependencias de build (pip, código $LASTEXITCODE)." }

Write-Host "== Ejecutando PyInstaller =="
& $python -m PyInstaller --noconfirm --clean empaquetado/FlujoCaja.spec
if ($LASTEXITCODE -ne 0) { throw "Falló PyInstaller (código $LASTEXITCODE)." }
if (-not (Test-Path "dist\FlujoCaja\FlujoCaja.exe" -PathType Leaf)) {
    throw "PyInstaller terminó sin error, pero no generó dist\FlujoCaja\FlujoCaja.exe."
}

# Licencias y aviso de terceros junto al exe (obligatorio si se distribuye)
Write-Host "== Copiando licencias y avisos =="
Copy-Item "THIRD_PARTY_NOTICES.md" "dist\FlujoCaja\" -Force
if (-not (Test-Path "dist\FlujoCaja\licenses")) { New-Item -ItemType Directory "dist\FlujoCaja\licenses" | Out-Null }
Copy-Item "licenses\*.txt" "dist\FlujoCaja\licenses\" -Force

$zip = "dist\FlujoCaja-win.zip"
if (Test-Path $zip) { Remove-Item $zip }
Compress-Archive -Path "dist\FlujoCaja" -DestinationPath $zip

Write-Host "Empaquetado listo: $zip"
