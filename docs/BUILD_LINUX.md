# Build de FlujoCaja para Linux

El paquete se construye en un entorno Linux con PyInstaller en modo `one-dir`;
PyInstaller no genera un binario Linux directamente desde Windows. Puedes usar
Docker Desktop en Windows para crear el build sin instalar ni ejecutar nada en
el equipo Linux donde lo probarás. La imagen de construcción usa Ubuntu 22.04 y
el archivo resultante es para la arquitectura del host (normalmente x86_64).

## Requisitos

- Linux x86_64 o ARM64 con Python 3, `venv`, `pip`, `tar` y acceso a PyPI, si
  construyes directamente en Linux.
- Docker Desktop con contenedores Linux, si construyes desde Windows.
- Bibliotecas de sistema que requieren Qt/PyQt6 WebEngine y un servidor gráfico
  compatible con Qt (X11 o Wayland). Su disponibilidad depende de la distro.

En Ubuntu/Debian, si `venv` no está instalado, instala el paquete correspondiente
a tu versión de Python, por ejemplo `python3-venv`.

## Construcción

### Desde Windows con Docker Desktop

Con Docker Desktop instalado y en ejecución, desde PowerShell en la raíz del
repositorio:

```powershell
.\empaquetado\build_linux_docker.ps1
```

El script construye la imagen Ubuntu 22.04 y deja
`dist/FlujoCaja-linux-<arquitectura>.tar.gz` en el repositorio. Luego puedes
copiar ese archivo al Linux para probarlo. La primera ejecución descarga Ubuntu
y las dependencias Python, por lo que requiere conexión a internet.

### Construcción directa en Linux

Desde la raíz del repositorio:

```bash
chmod +x empaquetado/build_linux.sh
./empaquetado/build_linux.sh
```

El script crea un entorno aislado `.venv-linux`, instala las dependencias de
`requirements-build.txt`, ejecuta PyInstaller y crea
`dist/FlujoCaja-linux-<arquitectura>.tar.gz`. No modifica el entorno virtual de
Windows. Si el Python usado para crear el entorno cambia de versión menor, el
script lo detecta y pide recrear `.venv-linux`.

La versión de PyInstaller y las dependencias de la aplicación están fijadas en
los archivos de requisitos. La imagen `ubuntu:22.04` y los paquetes del sistema
se resuelven desde etiquetas/repositorios móviles, así que las compilaciones no
son reproducibles byte por byte. Para eso habría que fijar también el digest de
la imagen y las versiones de apt.

## Ejecución

Extrae el archivo y ejecuta el binario desde la carpeta resultante:

```bash
tar -xzf dist/FlujoCaja-linux-$(uname -m).tar.gz
./FlujoCaja/FlujoCaja
```

La base de datos y el perfil de Qt WebEngine se guardan en
`${XDG_DATA_HOME:-~/.local/share}/FlujoCaja/`. `APPDATA` conserva prioridad si
está definido, lo que también permite aislar pruebas.

El paquete incluye `THIRD_PARTY_NOTICES.md` y las licencias de `licenses/`.
