# FlujoCaja — AGENTS.md

## Entrypoints

- `main.py` — main app: starts DB → API (Uvicorn on `127.0.0.1:8000`) → PyQt6 WebEngine desktop window
- `app.py` — legacy CLI, still present under `menus/` and `widget/`

## Run commands

```powershell
venv\Scripts\activate
pip install -r requirements.txt
pip install -r requirements-dev.txt     # dev only (pytest, httpx, ruff)
python main.py                  # full app (BD + API + web)
python main.py --api            # API only
python main.py --api --port 8010 # API on another local port
python main.py --api --debug    # API with debug logging
python main.py --bd             # DB init only
python main.py --web            # web shell only
python scripts/build_tailwind.py # rebuild web/css/tailwind.css (standalone CLI)
python -m pytest tests -q --durations=10 # run tests and report slowest cases
python -m ruff check api bd web tests # Python lint (or .\scripts\run_lint.ps1)
```

## Architecture

- **Backend:** FastAPI (`api/mainApi.py`), routers in `api/routers/`
- **DB:** SQLite (`database.db`), SQLModel (`bd/models/`), CRUD in `bd/crud/`
- **Frontend:** static HTML/JS con Tailwind precompilado (`web/css/tailwind.css`) en `web/`, loaded by PyQt6 WebEngine
- **Auth:** simple SQLite token (single-session, no JWT). Bearer token via `Authorization` header. Validated against `sesion` table.
  - Unprotected routes: `/auth/*` (login, register, session check), `/health`
  - Protected routes (require `Depends(validate_token)`): `/movimientos`, `/tipos`, `/subtipos`, `/cuentas`, `/monedas`, `/resumen`, `/entidades`, `/deudas`, `/deudas-mensuales`, `/health/token`, `/auth/me`, `/datos`
- **Session:** Single session row in DB. Auth via `Authorization: Bearer <token>`, validated by `validate_token()` in `api/dependencies.py` which resolves the `User`. Legacy `obtener_sesion()` still present but deprecated.
- `database.db` is gitignored; auto-created on first run.

## Key refactors (Fase 4 — API mantenible)

- Routes renamed: `/cuenta` → `/cuentas`, `/moneda` → `/monedas`, `/auth/create` → `/auth/register`, `/auth/life/*` → `/health/*`
- DTOs introduced: `CuentaResponse`, `MonedaResponse`, `MovimientoListResponse`, `TipoListResponse`, `TipoDetailResponse`; `response_model` on every endpoint
- `RequestValidationError` handler normalizes 422 to `{"error", "status", "path", "details"}`
- Auth errors return 401 with `WWW-Authenticate` header
- CORS restricted to `["http://127.0.0.1:8000", "http://localhost:8000"]`
- `FastAPI(title=..., description=..., version="0.4.0")` with `tags` on all routers
- All POST creation endpoints have `status_code=201`

## Seguridad de la API local (Fase 13.1)

- La API escucha en `127.0.0.1:8000`; no cambiar a `0.0.0.0` sin controles de acceso para red.
- El middleware debug redacta `Authorization`, `Cookie` y `Proxy-Authorization`. Los logs de auth no deben imprimir DTOs, contraseñas ni tokens.
- `POST /datos/restaurar` limita el archivo a 100 MiB, valida la cabecera SQLite y ejecuta `integrity_check` antes del reemplazo atómico.
- Los tokens actuales no caducan por tiempo; se invalidan al cerrar sesión o iniciar una nueva sesión. “Recordar sesión” los persiste en `localStorage`; queda pendiente definir el TTL máximo.

## Key refactors (Fase 8 — Perfil, contraseña, backup/restaurar)

- `/auth/me` GET returns current user (DTO `MeResponse`); PUT updates `name`/`apellido` (`UserProfileUpdate`, 400 si vacío); PUT `/auth/me/password` valida contraseña actual (`PasswordChange`, bcrypt)
- `actualizar_perfil` / `cambiar_contrasena` in `bd/crud/user.py` — **convierten `user_id` str → `UUID`** antes de `session.get` (User.id es UUID)
- `/datos/backup` GET → SQLite `src.backup(dst)` a archivo temporal + `FileResponse` (se auto-elimina vía `BackgroundTask`)
- `/datos/restaurar` POST multipart (`UploadFile`) → valida header SQLite, `engine.dispose()`, reemplaza `database.db`, `PRAGMA integrity_check`
- `python-multipart` añadido a `requirements.txt` (necesario para `UploadFile`)
- Frontend: botones backup/restaurar activos en `ajustes.html`, helpers `downloadFile()`/`uploadFile()` en `funciones.js`

## Key refactors (Fase 9 — Entidades y deudas)

- Modelos `Entidad`, `Deuda`, `PagoDeuda`; `Movimiento.es_deuda`; desglose `total_ingresos_deuda`/`total_gastos_deuda` en `ResumenMensual`.
- CRUD atómico en `bd/crud/entidad.py` / `bd/crud/deuda.py`: deuda/pago + movimiento + saldo + resumen en la misma transacción.
- Reglas: montos siempre positivos, signo según `direccion` (`cobrar`/`pagar`); `pendiente = monto_original − abonos`; estados `pendiente|vencida|pagada`; sobrepago → 400.
- API: `/entidades` (listar con saldos por moneda, detalle, CRUD; DELETE bloqueado si tiene deudas) y `/deudas` (CRUD, `POST/PUT/DELETE /deudas/{id}/pagos`, filtros `entidad_id`/`direccion`/`estado`).
- `PagoDeudaResponse.moneda_distinta` se calcula comparando la moneda de la cuenta con la de la deuda (sin conversión); el detalle de entidad no lo incluye, el frontend lo deduce con `cuentas`.
- Editar deuda con abonos: solo permite `descripcion`/`vencimiento`; `monto_original`/`moneda_id`/`direccion` quedan bloqueados.
- Frontend: `web/pages/deudas.html` + módulos en `web/js/deudas/` (`estado`, `entidades`, `renderDeudas`, `modales`, `pagos`, `pagina`); dos paneles, filtros por moneda/tipo/dirección/estado, modales de entidad/deuda/pago y confirmaciones de borrado.
- Sidebar: ítem "Deudas" en `web/components/sidemenu.html`; helpers `cargarSelectorMonedas()`/`escaparHtml()` y `cargarSelectorCuentas()` con `data-moneda` en `funciones.js`.
- Fechas de escritura en `dd-mm-YYYY` (`fechaParaAPI`); respuestas de la API en ISO.

## Key refactors (Fase 10 — Deudas mensuales)

- Modelos `DeudaMensual` (plantilla), `CuotaMensual` (ocurrencia) y `PagoCuotaMensual` (pago 1:1 con cuota y movimiento); `Entidad.deudas_mensuales`. Exportados en `bd/models/__init__.py`.
- Modalidades: `recurrente` (`monto_modo=fijo`, usa `monto_cuota`) y `cuotas` (`monto_modo=calculado`, usa `monto_total` + `cuotas_totales`). Plantilla `activa|cancelada`; cuota `pendiente|pagada|cancelada`; `estado_pago` en pagadas `antes_de_tiempo|al_dia|atrasada`.
- Reglas puras en `bd/domain/deuda_mensual.py`: días 1-31 ajustados al último del mes; si `dia_limite < dia_aparicion` el límite cae al mes siguiente; la primera cuota siempre pertenece al mes de `fecha_inicio`; recurrente genera hasta `max(mes actual + 1, mes inicio + 1)`; plan genera N cuotas y la última absorbe el ajuste de centavos; "futura" = `fecha_aparicion > hoy`.
- CRUD en `bd/crud/deudaMensual.py`: las lecturas no sincronizan ni escriben cuotas. `POST /deudas-mensuales/sincronizar` genera cuotas faltantes de forma idempotente y batcheada; el frontend lo llama al entrar a Inicio, Deudas y Deudas mensuales. Cuota/pago/movimiento se crean o eliminan en la misma transacción, actualizando saldo y `ResumenMensual`. Pago completo (no parcial); el movimiento mensual siempre es gasto (`monto` negativo), `es_deuda=True` y usa el tipo/subtipo de la plantilla.
- Edición: cambios estructurales (`modalidad`, `fecha_inicio`, `cuotas_totales`, `monto_total`) bloqueados si hay pagos; el resto solo afecta cuotas futuras impagas. Cancelar conserva pagadas y cancela futuras impagas. Eliminar borra cuotas/pagos/movimientos y revierte saldos. `pagar-lote` es todo-o-nada.
- Entidades: `GET /entidades/{id}` incluye `deudas_mensuales` con detalle y pagos; los saldos las suman como `en_contra` (recurrente: solo cuotas ya aparecidas; plan: todas las impagas); `deudas_pendientes` y `proximo_vencimiento` también las consideran; DELETE de entidad bloqueado si tiene plantillas mensuales.
- API `/deudas-mensuales` (protegida): CRUD de plantillas, `GET /proximas?dias=7&moneda_id=`, `GET /resumen?moneda_id=`, `POST /{id}/cancelar`, `POST /pagar-lote`, `POST /cuotas/{cuota_id}/pagar`, `PUT|DELETE /cuotas/{cuota_id}/pagos/{pago_id}`. DTOs en `api/routers/dtos/deudaMensualDto.py`; fechas de entrada `dd-mm-YYYY`, respuestas ISO.
- Migración `alembic/versions/20261114_0004_deudas_mensuales.py` (`down_revision=0003`): crea `deudamensual`, `cuotamensual`, `pagocuotamensual`, índices y FKs; agregadas a `APP_TABLES`. Sin `ondelete`; el CRUD elimina en orden. `bd/migrations.py` lleva la base a `head` al iniciar (BD local actual en 0005).
- Frontend: `web/pages/deudasMensuales.html` + módulos en `web/js/deudasMensuales/` (`estado`, `render`, `catalogos`, `modales`, `pagos`, `acciones`, `pagina`); sidebar con badge de vencidas; `web/js/deudas/` muestra resumen y sección mensual por entidad; `panelControl.js` muestra pagos de los próximos 7 días con modal de pago rápido.
- Tests: `tests/test_deudas_mensuales.py` cubre recurrente, estados de pago, movimiento/saldo/resumen, plan y centavos, lote, cancelar/editar/eliminar, entidad, aislamiento y orden de `/proximas`; fixtures `crear_deuda_mensual`/`obtener_tipo_deudas` en `tests/conftest.py`.

## Key refactors (Fase 11 — Rendimiento)

- Migración `alembic/versions/20261118_0005_indices_rendimiento.py` (`down_revision=0004`): índices compuestos `movimiento (user_id, fecha)`, `(user_id, cuenta_id, fecha)`, `(user_id, tipo_id, fecha)`, `(user_id, es_deuda, fecha)`, `cuotamensual (user_id, estado, fecha_limite)` y `pagocuotamensual (user_id, fecha)`.
- Se eliminó `ix_movimiento_es_deuda` (simple): ninguna consulta filtra por `es_deuda` sin `user_id`. El compuesto también sirve a `es_deuda=false` (dashboard).
- Los índices se declaran con `sa.Index` en `__table_args__` de `bd/models/movimiento.py` y `bd/models/deudaMensual.py`, así `alembic check` queda limpio y `create_all` (tests) los genera.
- Medición de referencia (35k movimientos / 7.2k cuotas): lista de movimientos 94x, resumen mensual 35x, filtro por tipo 56x, filtro `es_deuda` 89x, dashboard 14x.
- Descartados por medición: índice parcial de `es_deuda`, `(deuda_mensual_id, estado)` en cuotas, `(user_id, fecha_limite)` en cuotas y `sesion.token` (la sesión se lee con `first()`, sin filtro por token).
- **Ojo**: `bd/migrations.py` corre `alembic upgrade head` al iniciar; una instalación nueva llega a 0006 sin pasos manuales.

## Key refactors (Fase 5 — Frontend conectado)

- Token storage unified: `guardarToken()`, `obtenerToken()`, `cerrarSesion()` in `funciones.js`
- Bearer token auto-injected in every `request()` via `Authorization` header (except `PUBLIC_PATHS`)
- `health/token` changed from query-param to `Depends(validate_token)` (Bearer)
- `funciones.js` cleaned: removed demo event listeners, unused `get()` `data` param (127 lines)

## Configuración SQLite (Fase 11.4)

- `bd/database.py` configura cada conexión con WAL, `synchronous=NORMAL`, claves foráneas y `busy_timeout=5000`; el engine usa `check_same_thread=False` y timeout de 5 s para el threadpool de Uvicorn.
- Backup intenta `wal_checkpoint(TRUNCATE)` y usa `sqlite3.Connection.backup`. Restaurar valida una copia temporal con `integrity_check`, dispone el engine, elimina sidecars `-wal`/`-shm` obsoletos y reemplaza `database.db` atómicamente.
- Activar `foreign_keys=ON` destapó que `user.id` se guardaba como `CHAR(32)` sin guiones mientras los `user_id` usan `str(uuid)` con guiones: todo INSERT en `cuenta`/`movimiento` fallaba. La migración `20261120_0006_user_id_texto` normaliza los ids existentes a `VARCHAR(36)` y el downgrade hace lo inverso sobre las columnas relacionadas.

## Cache de catálogos (Fase 12.1)

- `getCached(path, ttlMs=45000)` guarda respuestas en `sessionStorage`; cuentas, monedas, tipos, subtipos y entidades usan este helper.
- `request()` deduplica peticiones simultáneas por método, ruta y cuerpo. Las escrituras invalidan los catálogos al iniciar y completar; la sincronización de cuotas solo invalida si creó cuotas.
- `guardarToken()` y `cerrarSesion()` invalidan cache y peticiones en curso para que no se compartan datos entre sesiones.

## Componentes reutilizables (Fase 12.2)

- `web/js/loadmenu.js` cachea `sidemenu.html` en `sessionStorage` con clave versionada. En cache miss pone un esqueleto y descarga el componente sin esperar para renderizar el resto de la página.
- Nombre de usuario y badge se hidratan después de insertar el sidebar; usan `getCached()` para reutilizar requests y TTL de 45 s y 30 s respectivamente.

## Tailwind precompilado (Fase 12.3)

- El runtime carga `web/css/tailwind.css` (minificado, ~43 KB) con un `<link>`; ya no se usa `web/vendor/tailwind.js` ni `tailwind.config` inline.
- Configuración única en `tailwind.config.js` (colores, radios, fuentes y tamaños). `content` escanea `web/**/*.html` y `web/js/**/*.js`.
- Build: `python scripts/build_tailwind.py` (o `--watch`). Descarga el CLI standalone 3.4.17 a `tools/` (gitignored), valida `sha256sums.txt` y compila `web/css/tailwind.src.css` → `web/css/tailwind.css`.
- El CSS generado **se commitea**; si se añaden clases nuevas (incluidas en JS), hay que regenerarlo.
- Las clases dinámicas deben ser literales completas: `PALETA_CATEGORIAS` en `categorias.js` ya no interpola `bg-${color}-...`. Evitar concatenar fragmentos de clases.
- `scripts/vendor_assets.py` ya no descarga el CDN de Tailwind; solo fuentes y Font Awesome.

## Fuentes e iconos (Fase 12.4)

- `web/fonts` conserva solo los subconjuntos latinos WOFF2 de Inter (300–700); las demás familias fueron retiradas del bundle. El tamaño actual es ~257 KB con licencias.
- Los iconos usan Font Awesome 6.4 vendorizado en `web/vendor/fontawesome`; Material Symbols ya no se usa. Las páginas con iconos enlazan `all.min.css`.
- Font Awesome se distribuye solo en WOFF2; `scripts/vendor_assets.py` filtra los fallbacks TTF. `assets/icon.ico` sigue siendo el icono de ventana configurado en `web/webView.py` y `FlujoCaja.spec`.
- `scripts/vendor_assets.py` conserva únicamente Inter latino y limpia subconjuntos/familias obsoletos al regenerar assets.

## CSS/JS compartido (Fase 12.5)

- Todas las páginas completas cargan `web/css/base.css` después de Tailwind. Allí viven `@view-transition`, `page-fade-in`, scrollbars, estilos de backdrop/modal y `fade-in-suave`; no duplicarlos en HTML ni en hojas por página.
- `web/js/formato.js` se carga antes de `funciones.js` y contiene los helpers globales de escape, formato de montos y fechas (`escaparHtml`, `formatearDinero`, `fechaParaAPI`, `formatearFechaLegible`, `fechaHoyISO`).
- `web/js/modales.js` se carga en Deudas y Deudas mensuales. Centraliza apertura/cierre, restauración y trampa de foco, `Escape` y cierre por backdrop; las funciones legacy delegan a este controlador.
- `web/css/deudas.css` y `web/css/deudasMensuales.css` se eliminaron al quedar sus estilos compartidos en `base.css`.
- No usar `backdrop-filter`/`backdrop-blur`: Qt WebEngine en Windows parpadea al interactuar.

## Rutas API y CORS (Fase 12.6)

- La UI se sirve desde el mismo origen en `/app/`; `CONFIG.baseUrl` es `/` y `rutaAPI()` normaliza las rutas de API sin fijar host ni puerto en el frontend.
- Las descargas CSV/backup y el upload de restauración usan `rutaAPI()` y el token Bearer.
- CORS solo permite `http://127.0.0.1:8000` y `http://localhost:8000`; métodos `GET`, `POST`, `PUT`, `DELETE`, `OPTIONS` y headers `Authorization`, `Content-Type`.

## Splash (Fase 12.7)

- `web/index.html` es una pantalla de carga mínima, sin Tailwind ni fuentes; incluye solo `base.css`, estilos pequeños del spinner y los scripts necesarios para leer el token.
- `web/js/index.js` mantiene la validación de token contra `health/token`, respeta `sessionStorage`/`localStorage` y redirige a panel o login. No imprimir el token en consola.

## Verificación visual WebEngine (Fase 12.8)

- Ejecutar `python main.py` y revisar splash, login, registro, panel, transacciones, cuentas, categorías, ajustes, deudas y deudas mensuales en PyQt6 WebEngine.
- Revisar FOUC durante un arranque en frío y al navegar; comprobar modales de Deudas y Deudas mensuales (foco inicial, Escape y click en backdrop).
- No usar `backdrop-filter` ni `backdrop-blur`; Qt WebEngine en Windows parpadea con esos filtros.

## Autenticación por petición (Fase 11.5)

- `bd/crud/sesion.py` cachea `token → User` en memoria con `TTL_CACHE_AUTH = 5.0` s y lock (`threading.Lock`). Un request autenticado pasa de 2 SELECT a 0 dentro del TTL.
- `invalidar_cache_auth(token=None)` limpia todo el cache o una entrada; se llama en `guardar_sesion_bd` (login), `actualizar_token_bd`, `eliminar_sesion_bd` (logout) y en `PUT /auth/me` + `PUT /auth/me/password`.
- El cache es por proceso: asume un solo worker de Uvicorn (la sesión también es única en la base). Un token firmado HMAC se descartó porque el logout sigue necesitando la base y agrega manejo de secreto.
- `tests/conftest.py` limpia el cache de auth al aislar cada test; la base se restaura desde una plantilla SQLite sembrada una sola vez.
- Exportación: `GET /movimientos/export` genera el CSV completo en el servidor (`StreamingResponse` + `yield_per(1000)`); `/movimientos/exportar` es alias de compatibilidad. `GET /movimientos` tiene tope duro `cantidad <= 1000` (`MAX_MOVIMIENTOS_POR_PAGINA`).

## Notable quirks

- `User.id` is `uuid.UUID` en Python pero se guarda como texto con guiones (`GUID` en `bd/models/user.py`, `VARCHAR(36)`), igual que los `user_id`; NO volver al `Uuid` por defecto de SQLAlchemy (32 hex) porque rompe las FKs.
- Password hashing uses `passlib.hash.bcrypt`.
- `Movimiento.es_ingreso` inferred from `monto > 0`.
- Tailwind se compila con `scripts/build_tailwind.py`; no hay build step de JS ni Node en runtime. El CSS resultante se sirve como archivo estático.
- Frontend uses `sessionStorage` for token (key: `auth_token`) and `localStorage` for `remember_session` flag.
- `obtener_usuario_por_token()` only checks the **first** `Sesion` row → single active session by design; isolation tests log in users sequentially.
- **No usar `backdrop-filter`/`backdrop-blur` en el frontend:** en Qt WebEngine/Windows provoca parpadeo de toda la vista al interactuar (bug de compositor GPU). Usar fondos translúcidos sin blur.
- `DeudaMensual` no tiene `direccion`: pagar una cuota mensual siempre crea un **gasto** (`monto` negativo), aunque la plantilla esté ligada a una entidad.
- `PagoCuotaMensual.cuota_id` y `movimiento_id` son únicos → una cuota admite un solo pago; el pago debe ser completo (`validar_monto_pago`).
- Editar un pago recalcula `CuotaMensual.estado_pago`; eliminar un pago devuelve la cuota a `pendiente` y borra el movimiento.
- `moneda_distinta` solo avisa si la cuenta de pago usa otra moneda; no hay conversión, igual que en Deudas.
- Las cuotas recurrentes se sincronizan al abrir Inicio, Deudas o Deudas mensuales mediante `POST /deudas-mensuales/sincronizar`; las lecturas API son de solo lectura. El badge del sidebar cachea el resumen por 30 segundos y se invalida tras cambios en deudas mensuales.

## Tests (Fase 6)

- `pytest` + `httpx` + `ruff` in `requirements-dev.txt`; install into the active venv with `pip install -r requirements-dev.txt`; config in `pyproject.toml`.
- `tests/conftest.py` sets `os.environ["APPDATA"]` to a temp dir **before** importing app modules, so the global `engine` binds to a temp SQLite; it seeds a session-scoped template once and restores each test with SQLite `backup()`.
- API tests (`test_auth`, `test_cuentas`, `test_movimientos`, `test_aislamiento`, `test_entidades`, `test_deudas`, `test_deudas_mensuales`, `test_reportes`) use `TestClient`; unit tests (`test_movimiento_unit`) call `bd/crud/*` directly (saldo + `ResumenMensual`).
- `tests/conftest.py` incluye fixtures `crear_entidad`, `crear_deuda`, `crear_pago`, `obtener_moneda`, `crear_deuda_mensual` y `obtener_tipo_deudas`.
- Estado medido el 2026-11-27: 95 tests pasan; la corrida con `--durations=10` tardó 48.22 s y la verificación final con `run_tests.ps1` tardó 47.90 s. El smoke del proceso API toma ~7.35 s. Antes del template, 94 tests tardaron 41.57 s; descontando el smoke nuevo, la suite existente quedó en ~40.87 s.
- `tests/test_smoke.py` lanza `main.py --api --port <libre>` en un proceso separado, con `APPDATA` temporal, y comprueba `/health`, el 401 sin token y el 200 autenticado de `/health/token`.
- Se ejecutó además un E2E del flujo de deudas mensuales vía `TestClient` sobre BD temporal; la prueba visual en PyQt6 WebEngine sigue pendiente.
- Dates sent to the API use `dd-mm-YYYY` (parsed by `DateFromString`).
- Lint covers Python in `api/`, `bd/`, `web/` and `tests/`; JS is not checked by Ruff. Rules: `E`, `E501` (120 columns), `F`, `I`.

## Key refactors (Fase 7 — Reportes y análisis)

- `POST /movimientos/importar` recibe `{"filas": [MovimientoImport]}` y crea movimientos en bulk (`crear_movimientos_bulk` en `bd/crud/movimiento.py`); devuelve `{"importados", "errores": [{"fila", "error"}]}` — sin auto-rollback, el usuario decide.
- `GET /movimientos/export` transmite CSV UTF-8 con BOM desde el servidor, aplica los mismos filtros de `GET /movimientos/` y recorre filas con `yield_per(1000)`; `/movimientos/exportar` se conserva como alias de compatibilidad.
- DTO `MovimientoImport` (monto, fecha, tipo_id, cuenta_id, descripcion) en `api/routers/dtos/movimientoDto.py`.
- Dashboard: card "Flujo Neto Mensual" (ingresos - gastos del mes, verde/rojo según signo).
- Transacciones: filtros por cuenta + rango de fecha (`filtroCuenta`, `filtroDesde`, `filtroHasta` → query params `cuenta_id`, `fecha_desde`, `fecha_hasta`), botones Exportar CSV (`GET /movimientos/export`, CSV con BOM UTF-8 generado en el servidor) e Importar CSV (mapea nombres de cuenta/tipo → ids, acepta fechas ISO o `dd-mm-YYYY`).

## What's missing / planned

See `porhacer3.md` for the current roadmap. Pending: cerrar `10.10 Archivos principales`, prueba manual end-to-end de deudas mensuales y Fase 7.5 (inteligencia financiera) de `PorHacerv2.md`.

## MCP Knowledge Graph (codebase-memory-mcp)

El proyecto usa un grafo de conocimiento MCP (`codebase-memory-mcp`) para responder consultas estructurales sin leer archivos uno por uno.

**Nombre MCP de este proyecto:** `C-Users-cleoe-OneDrive-Documentos-GitHub-FlujoCaja`. Usa este nombre exacto al llamar herramientas MCP; el nombre corto `FlujoCaja` no se reconoce. Antes de indexar, consulta `list_projects` o intenta consultar el grafo con el nombre exacto para confirmar que sigue disponible.

**Regla:** Antes de usar `Grep`/`Glob`/`Read`, consultar primero el grafo MCP. Si vas a citar líneas de código, confirma con `index_status` que el índice es más reciente que el último commit; si no, reindexa con `mcp index`.

### Herramientas nativas (OpenCode)

El servidor está registrado como MCP `codebase-memory` en `~/.config/opencode/opencode.json`, así que las herramientas están disponibles directamente (sin pasar por el CLI):

| Herramienta | Para qué |
|---|---|
| `search_graph` | Localizar símbolos por nombre/texto |
| `trace_path` | Callers/callees de una función (`direction`, `depth`) |
| `get_code_snippet` | Código fuente de un `qualified_name` |
| `query_graph` | Cypher multi-hop sobre nodos y aristas |
| `get_architecture` | Vista general por capas/módulos |
| `index_status` / `check_index_coverage` | Frescura y cobertura por archivo |
| `index_repository` | Reindexar (`--repo-path`, `--mode`) |
| `detect_changes` | Impacto de un diff Git (archivos → símbolos → tests) |
| `list_projects`, `compare_graphs`, `delete_project` | Administración del índice |

En sesiones de OpenCode se invocan como `codebase-memory.<tool>` (o `tools["codebase-memory"]` desde `execute`).

### Helper global (cualquier proyecto)

El helper vive ahora en `%USERPROFILE%\.local\bin\mcp.py` (ya no en `tools/`), junto al shim `mcp.cmd`. Esa carpeta está en el PATH de usuario, así que funciona desde cualquier repositorio indexado:

```powershell
cd <raiz-del-proyecto>
mcp search <patron>
mcp query "<cypher>"
mcp trace <funcion> --direction both --depth 2
mcp arch
mcp code <qualified_name>
mcp schema
mcp projects
mcp status
mcp index                     # reindexar la raíz detectada

# Sin shim / otro intérprete
python "$env:USERPROFILE\.local\bin\mcp.py" search "<patron>"

# Forzar proyecto por nombre (útil desde cualquier carpeta)
mcp -p C-Users-cleoe-OneDrive-Documentos-GitHub-FlujoCaja search "<patron>"
mcp -p Otro-Proyecto search "class .*"
```

- Detecta la raíz subiendo desde el cwd hasta el primer `.git`; `MCP_PROJECT_ROOT=<ruta>` la sobreescribe.
- `index` indexa esa raíz, no el cwd, así que se puede lanzar desde un subdirectorio.

### Instalación y diagnóstico

```powershell
python -m pip install --user codebase-memory-mcp==0.12.1
codebase-memory-mcp --version        # 0.12.1 (binario en %USERPROFILE%\.local\bin)
mcp projects                         # confirma que el grafo responde
python "$env:USERPROFILE\.local\bin\mcp.py" -p <proyecto> status
```

- El helper busca el binario en `PATH` y luego en `~/.local/bin`, `%APPDATA%\Python\Python3XX\Scripts` y `Scripts` del intérprete. La versión anterior asumía `Python314` y fallaba con Python 3.13.
- Base SQLite por proyecto en `~/.cache/codebase-memory-mcp/<proyecto>.db`; logs en `logs/`.
- Auto-sync: el watcher solo vigila el proyecto de la sesión MCP activa. Si trabajas desde otra carpeta (`watch: not_session_project` / `cli_session`), el índice no se refresca solo: usa `mcp index` o `index_repository`.
- `tools/`, `venv/`, `.git/` y las cachés quedan excluidos del índice.
- Estado de referencia: 1579 nodos / 6499 aristas (v0.12.1, 2026-11-20).

### Consultas Cypher útiles

```cypher
MATCH (f:Function) RETURN f.name, f.file_path, f.signature LIMIT 20
MATCH (c:Class) RETURN c.name, c.file_path
MATCH ()-[r:CALLS]->() RETURN r.callee, count(*) as calls ORDER BY calls DESC
MATCH (f:Function {is_entry_point: true}) RETURN f.name, f.file_path
```

### Info de contacto

- El MCP server usa SQLite en `~/.cache/codebase-memory-mcp/`
- Auto-sync: el watcher solo actúa sobre el proyecto de la sesión activa; en el resto de casos reindexa con `mcp index`
- `-p <project>` sobreescribe el proyecto autodetectado; `MCP_PROJECT_ROOT` sobreescribe la raíz
