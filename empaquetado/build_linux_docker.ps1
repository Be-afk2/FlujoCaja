$ErrorActionPreference = "Stop"

$root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$dist = Join-Path $root "dist"
if (-not (Test-Path $dist)) {
    New-Item -ItemType Directory -Path $dist | Out-Null
}

Write-Host "== Construyendo imagen Linux (Ubuntu 22.04) =="
docker build --tag flujo-caja-linux-builder --file (Join-Path $PSScriptRoot "Dockerfile.linux-build") $root
if ($LASTEXITCODE -ne 0) { throw "Falló la construcción de la imagen Docker." }

Write-Host "== Construyendo el paquete Linux =="
docker run --rm `
    --mount "type=bind,source=$root,target=/src,readonly" `
    --mount "type=bind,source=$dist,target=/output" `
    flujo-caja-linux-builder
if ($LASTEXITCODE -ne 0) { throw "Falló el build Linux dentro de Docker." }

Write-Host "Paquetes disponibles en: $dist"
