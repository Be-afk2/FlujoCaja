# FlujoCaja

Aplicación local para control de flujo de caja y finanzas personales. Permite registrar ingresos y gastos, asociarlos a cuentas, clasificarlos por tipos y subtipos, y analizar la evolución del dinero en el tiempo.

## Estado

El proyecto comenzó como un prototipo CLI y evolucionó a una arquitectura con **API REST** (FastAPI), **interfaz web** (HTML+JS+Tailwind) y **ventana de escritorio** (PyQt6 WebEngine). La versión CLI heredada se conserva pero no está activa por defecto.

El frontend web está **conectado a la API** con datos reales: autenticación, dashboard, cuentas, movimientos, categorías, entidades, deudas (incluidas las mensuales) y ajustes. Versión actual: **0.4.0**.

La app también se empaqueta como `.exe` de Windows (`dist\FlujoCaja\FlujoCaja.exe`), sin requerir Python ni internet.

También se puede construir para Linux como paquete `.tar.gz` con PyInstaller. El build se ejecuta en Linux o mediante Docker Desktop desde Windows; consulta [BUILD_LINUX.md](./BUILD_LINUX.md) para los requisitos y pasos. El equipo Linux de destino necesita las bibliotecas Qt/WebEngine y un servidor gráfico compatible.

## Tecnologías

- **Backend:** Python, FastAPI, Uvicorn
- **Base de datos:** SQLite, SQLModel, SQLAlchemy, Alembic
- **Validación:** Pydantic, Passlib (bcrypt)
- **Frontend:** HTML, JavaScript, Tailwind CSS precompilado (`web/css/tailwind.css`)
- **Escritorio:** PyQt6, PyQt6-WebEngine
- **CLI heredada:** Rich, Questionary

## Funcionalidades

- Creación e inicio de sesión de usuarios con contraseñas hasheadas (bcrypt)
- Sesión persistente con token opaco en SQLite (`Authorization: Bearer`)
- Gestión de perfil y cambio de contraseña (`GET/PUT /auth/me`, `PUT /auth/me/password`)
- CRUD completo de movimientos (crear, leer, actualizar, eliminar)
- Importación y exportación de movimientos por CSV
- Filtros por fecha, cuenta, tipo, subtipo, ingreso/gasto y paginación
- Validación de pertenencia: cada movimiento pertenece a un usuario
- Subtipo validado contra el tipo al que pertenece
- Actualización y reversión de saldos al crear/editar/eliminar movimientos
- Resumen mensual/anual por rango de fechas (mantenido incrementalmente)
- Dashboard web con métricas: saldo por cuenta, ingresos/gastos, flujo neto mensual, gráficos de evolución y categorías
- CRUD de cuentas, tipos, subtipos y monedas con interfaz web
- Gestión de entidades y deudas: abonos, vencimientos y movimientos asociados
- Deudas mensuales recurrentes o en cuotas, con sincronización de cuotas y pagos
- Backup y restauración de la base de datos desde la interfaz
- Página de ajustes: perfil, contraseña, monedas, tema claro/oscuro, sesión y acerca de
- Base de datos migrada automáticamente a `%APPDATA%/FlujoCaja/`

## Arquitectura

```
FlujoCaja/
├── api/                        # API REST (FastAPI)
│   ├── mainApi.py              # App FastAPI, CORS, error handlers, routers
│   ├── dependencies.py         # validate_token (Bearer → User)
│   └── routers/                # auth, cuentas, monedas, movimientos, tipos, subtipos, resumen, datos y deudas
│       └── dtos/               # Pydantic DTOs de entrada/salida
├── bd/                         # Capa de persistencia
│   ├── database.py             # engine, init_db
│   ├── bd.py                   # bootstrap y migración legacy
│   ├── bootstrap.py            # Semillas iniciales (monedas, tipos, etc.)
│   ├── migrations.py           # Detección de tablas existentes
│   ├── models/                 # SQLModel: usuarios, cuentas, movimientos, catálogos, entidades, deudas y resúmenes
│   └── crud/                   # CRUD por entidad (movimiento, cuenta, tipo, etc.)
├── web/                        # Frontend estático
│   ├── index.html              # Página de inicio (validación de sesión)
│   ├── pages/                  # login, registro, panel, cuentas, transacciones, categorías, ajustes y deudas
│   ├── components/             # Componentes HTML reutilizables (sidemenu)
│   └── js/                     # JavaScript compartido y scripts por página
│       ├── deudas/             # estado, entidades, render deudas, modales, pagos y ciclo de página
│       └── deudasMensuales/    # estado, render, catálogos, modales, pagos, acciones y ciclo de página
├── alembic/                    # Migraciones de esquema
├── menus/                      # CLI heredada
├── widget/                     # Utilidades visuales CLI heredadas
├── planes/                     # Planes de refactor y roadmap técnico
├── tools/                      # Herramientas auxiliares del proyecto
├── tests/                      # Suite pytest (auth, cuentas, movimientos, reportes, entidades y deudas)
├── main.py                     # Entrypoint principal (BD + API + ventana)
├── app.py                      # Entrypoint CLI heredado
├── config.py                   # Configuración centralizada (rutas, puerto, debug)
├── pyproject.toml              # Config de pytest y ruff
├── requirements.txt
├── requirements-dev.txt        # Dependencias de desarrollo (pytest, httpx, ruff)
├── FlujoCaja.spec              # Configuración PyInstaller (Windows y Linux)
├── build.ps1                   # Build de escritorio para Windows
├── build_linux.sh              # Build nativo para Linux
├── build_linux_docker.ps1      # Build Linux desde Windows con Docker
├── Dockerfile.linux-build      # Entorno Linux para el build con Docker
├── BUILD_LINUX.md              # Requisitos, construcción y ejecución en Linux
├── run_tests.ps1               # Ejecuta los tests
└── run_lint.ps1                # Ejecuta el lint
```

## Rutas de la API

| Prefijo | Auth | Recursos |
|---------|------|----------|
| `/auth` | Libre | `POST /register`, `POST /login`, `GET /`, `DELETE /` |
| `/auth/me` | Bearer | `GET /`, `PUT /`, `PUT /password` (perfil y contraseña) |
| `/health` | Libre | `GET /`, `GET /token` |
| `/movimientos` | Bearer | CRUD completo con filtros y paginación + `POST /importar` + `GET /export` (CSV streaming) |
| `/cuentas` | Bearer | CRUD de cuentas + tipos de cuenta |
| `/monedas` | Bearer | CRUD de monedas |
| `/tipos` | Bearer | CRUD de tipos |
| `/subtipos` | Bearer | CRUD de subtipos + filtro por tipo |
| `/resumen` | Bearer | Resúmenes anual, mensual, por rango |
| `/entidades` | Bearer | CRUD de entidades y detalle de saldos/deudas |
| `/deudas` | Bearer | CRUD de deudas, pagos y abonos |
| `/deudas-mensuales` | Bearer | Plantillas, cuotas, sincronización, próximos pagos y pagos |
| `/datos` | Bearer | `GET /backup`, `POST /restaurar` |

Todas las respuestas de error siguen el formato `{"error", "status", "path"}`.

### Seguridad de la API local

- Uvicorn escucha únicamente en `127.0.0.1:8000`; no cambiar el host a `0.0.0.0` para uso en red sin incorporar controles de acceso adecuados.
- En modo debug se redactan `Authorization`, `Cookie` y `Proxy-Authorization`. No registrar tokens ni contraseñas.
- La restauración acepta archivos SQLite válidos de hasta 100 MiB y comprueba su integridad antes de reemplazar la base activa.
- El token de sesión no tiene caducidad temporal en el servidor: sigue vigente hasta cerrar sesión o iniciar otra sesión. La opción “Recordar sesión” guarda el token en `localStorage`; pendiente definir una duración máxima.

## Instalación

```bash
python -m venv venv
venv\Scripts\activate      # Windows
pip install -r requirements.txt
pip install -r requirements-dev.txt   # solo para desarrollo (pytest, httpx, ruff)
```

## Ejecución

```bash
python main.py               # App completa (BD + API + ventana)
python main.py --api         # Solo API
python main.py --api --debug # API con logging detallado + hot-reload
python main.py --api --port 8010 # API en otro puerto local (127.0.0.1)
python main.py --bd          # Solo inicializar BD
python main.py --web         # Solo ventana web
python app.py                # CLI heredada
```

Una vez iniciada la API, abre `http://127.0.0.1:8000/` en tu navegador para ver la interfaz web.

## Desarrollo y tests

La suite usa una plantilla SQLite semillada una vez en `%APPDATA%` temporal y
la restaura con `sqlite3.backup()` por test. Incluye pruebas de autenticación,
aislamiento, cuentas, movimientos, reportes, importación CSV, backup/restauración,
entidades, deudas y deudas mensuales. Un smoke test inicia `main.py --api` en
loopback y consulta `/health` y `/health/token`. Instala las dependencias con
`pip install -r requirements-dev.txt` dentro del venv.

```bash
python -m pytest tests -q --durations=10 # suite + tiempos por test (o .\run_tests.ps1)
python -m ruff check api bd web tests # lint Python (o .\run_lint.ps1)
```

La base de pruebas es temporal y aislada (override de `%APPDATA%` en `tests/conftest.py`).

## Modelo de datos

- **User** — id (UUID), name, apellido, passw (bcrypt)
- **Sesion** — user_id → User, token
- **Cuenta** — id, nombre, descripcion, tipo_id → TipoCuenta, moneda_id → Moneda, saldo, user_id → User
- **Moneda** — id, nombre, simbolo
- **Tipo** — id, nombre
- **Subtipo** — id, nombre, tipo_id → Tipo
- **Movimiento** — id, fecha, monto, descripcion, cuenta_id, tipo_id, subtipo_id, user_id, es_deuda; el ingreso se infiere del signo de `monto`
- **ResumenMensual** — user_id, cuenta_id, anio, mes, total_ingresos, total_gastos, neto (mantenido incrementalmente)
- **Entidad / Deuda / PagoDeuda** — contraparte, deuda con saldo pendiente y pagos asociados a movimientos
- **DeudaMensual / CuotaMensual / PagoCuotaMensual** — plantilla, ocurrencias y pagos completos de cuotas mensuales

## Licencia

Este repositorio se publica únicamente con fines de demostración y portafolio.
No se autoriza la reutilización, distribución o uso comercial del código sin permiso expreso del autor.

### Componentes de terceros

FlujoCaja incluye componentes de terceros (framework web, GUI, fuentes e iconos)
bajo sus propias licencias de código abierto. El aviso completo de terceros y los
textos de licencia se empaquetan junto a la aplicación:

- **Aviso completo:** [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md)
- **Stack GUI:** PyQt6 (GPL-3.0) y binarios Qt (LGPL-3.0) — ver aviso para las
  implicaciones si el `.exe` llegara a distribuirse.
- **Fuentes:** Inter, SIL OFL 1.1 (`web/fonts/OFL.txt`).
- **Iconos:** Font Awesome Free (CC BY 4.0 · OFL 1.1 · MIT,
  `web/vendor/fontawesome/LICENSE.txt`).
- **Tailwind CSS:** MIT (`web/vendor/tailwind_LICENSE.txt`).
