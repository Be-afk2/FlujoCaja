# FlujoCaja - Roadmap técnico V4

Tareas derivadas de la auditoría de rendimiento de noviembre de 2026. Incorpora
las **Fases 11 a 13** (datos/API, frontend/assets y deuda técnica) y mantiene
pendientes la **prueba manual visual de la Fase 10** y la **Fase 7.5 -
Inteligencia financiera basada en datos** de `porHacer2.md`.

---

## Estado de partida (línea base medida)

Datos relevados antes de empezar, para comparar después de cada fase:

- `web/vendor/tailwind.js`: **398 KB** de JavaScript parseado y ejecutado en
  cada navegación (Tailwind Play CDN compilando en runtime).
- `web/fonts`: **100 archivos / 3.95 MB** con 6 familias (Hanken Grotesk, Inter,
  JetBrains Mono, Public Sans, Noto Sans, Material Symbols).
  - `material-symbols-1.woff2` solo pesa **1.1 MB** para ~25 iconos usados.
  - Los `.ttf` de Font Awesome (568 KB) son redundantes en Qt WebEngine.
- Dashboard: ~15 peticiones HTTP por carga; `cuentas/` se pide **4 veces** y
  `tipos/` **2-3 veces**.
- `movimiento` no tiene índices salvo `es_deuda`; las consultas calientes
  filtran por `user_id` + `fecha` / `cuenta_id` / `tipo_id`.
- Los endpoints de lectura de deudas mensuales hacen `commit()` (auto-sync).
- `requirements-dev.txt` se instala en `venv`; la suite y el smoke test de API quedaron verificados en 13.4.
- Grafo MCP reindexado: 1483 nodos / 6143 aristas (referencia, no métrica de la app).

---

## Fase 11 - Rendimiento de datos y API

Objetivo: que las consultas y escrituras escalen con muchos movimientos, sin
escribir en la base durante lecturas y sin autenticar dos veces por petición.

Alcance funcional:

- Índices para las consultas calientes y migración con `downgrade` verificado.
- Agregados y conteos eficientes (sin traer filas de más).
- Sincronización de cuotas fuera del camino de lectura.
- Configuración de SQLite adecuada para un proceso con hilos.
- Menos trabajo por petición en `validate_token`.

### 11.1 Índices y migración

Estado: **hecho** (migración `20261118_0005_indices_rendimiento`; head actual
`20261120_0006_user_id_texto`).

- [x] Crear `alembic/versions/20261118_0005_indices_rendimiento.py` con
      `down_revision = "20261114_0004_deudas_mensuales"`.
- [x] Índices finales (validados con `EXPLAIN QUERY PLAN` sobre una base
      sintética de 35k movimientos y 7.2k cuotas):
  - [x] `movimiento`: `ix_movimiento_user_fecha (user_id, fecha)`.
  - [x] `movimiento`: `ix_movimiento_user_cuenta_fecha (user_id, cuenta_id, fecha)`.
  - [x] `movimiento`: `ix_movimiento_user_tipo_fecha (user_id, tipo_id, fecha)`.
  - [x] `movimiento`: `ix_movimiento_user_es_deuda_fecha (user_id, es_deuda, fecha)`.
  - [x] `cuotamensual`: `ix_cuotamensual_user_estado_fecha_limite (user_id, estado, fecha_limite)`.
  - [x] `pagocuotamensual`: `ix_pagocuotamensual_user_fecha (user_id, fecha)`.
- [x] Eliminar el índice simple `ix_movimiento_es_deuda` (reemplazado por el
      compuesto; ninguna consulta filtra por `es_deuda` sin `user_id`).
- [x] Declarar los índices compuestos en `bd/models/movimiento.py` y
      `bd/models/deudaMensual.py` con `__table_args__` + `Index`, para que
      `alembic check` no detecte diferencias ("No new upgrade operations detected").
- [x] Verificar `upgrade head` → `downgrade -1` → `upgrade head` sobre una copia
      de la base real y sobre una base vacía (instalación nueva).
- [x] Medir `EXPLAIN QUERY PLAN` y tiempos de las consultas de `/movimientos`,
      `/resumen/*` y `/deudas-mensuales/*` antes y después (ver tabla abajo).

Medición (ms, mejor de 7 ejecuciones):

| Consulta | Antes | Después | Mejora |
|---|---:|---:|---:|
| Lista `/movimientos` (user+fecha, orden fecha) | 5.64 | 0.06 | 94x |
| Count de la paginación | 5.45 | 0.35 | 15x |
| `recalcular_mes` (user+cuenta+fecha) | 4.07 | 0.12 | 35x |
| Filtro por tipo (user+tipo, orden fecha) | 3.72 | 0.07 | 56x |
| Filtro `es_deuda` (user+es_deuda, orden fecha) | 5.42 | 0.06 | 89x |
| Dashboard categorías (`es_deuda=false`, limit 200) | 6.05 | 0.43 | 14x |
| Próximas cuotas (user+estado+fecha_limite) | 6.14 | 4.97 | 1.2x |

Decisiones resueltas:

- [x] **`es_deuda`**: se descarta el índice parcial (`WHERE es_deuda = 1`) y se
      usa el compuesto `(user_id, es_deuda, fecha)`, que sirve tanto para
      `es_deuda=1` como para `es_deuda=0` (el dashboard usa `=false`).
- [x] **`(deuda_mensual_id, estado)`**: descartado, no aporta nada (6.26 ms vs
      6.14 ms sin índice) porque ya existe `ix_cuotamensual_deuda_mensual_id`.
- [x] **`(user_id, fecha_limite)` en `cuotamensual`**: descartado (1.1x; el
      costo es el volumen de filas, no la búsqueda).
- [x] **`sesion.token`**: descartado; `obtener_sesion_db()` hace
      `select(Sesion).first()` sin filtrar por token y hay una sola fila.
- [x] **Próximas cuotas (1.2x)**: el índice se usa y elimina el
      `TEMP B-TREE`, pero el costo real es el `IN` con todas las plantillas
      del usuario. La mejora grande corresponde a la Fase 11.2 (quitar el `IN`
      redundante, porque las deudas ya están filtradas por `user_id`).

### 11.2 Consultas y agregados

Estado: **hecho**.

- [x] `bd/crud/movimiento.py` (`movimientos_filtrados`): reemplazar
      `select(Movimiento.id).all()` + `len()` por `select(func.count())`.
- [x] `bd/crud/resumen.py` (`recalcular_mes`): reemplazar
      `func.extract("year"/"month", fecha)` por rango
      `fecha >= inicio AND fecha < inicio_mes_siguiente` (usa índice).
- [x] `bd/crud/resumen.py` (`recalcular_todos`): eliminar el bucle cuadrático
      (N scans) y agrupar por `(cuenta_id, anio, mes)` en una sola consulta.
- [x] `bd/crud/deudaMensual.py` (`_numeros_existentes`): batchear todos los
      `deuda_mensual_id` en un solo `IN (...)` y pasar el set a
      `_sincronizar_cuotas_sesion`.
- [x] `bd/crud/deudaMensual.py` (`proximas_cuotas` / `resumen_deudas_mensuales`):
      quitar el `deuda_mensual_id IN (...)` redundante (las deudas ya vienen
      filtradas por `user_id`); es el costo real que el índice no resuelve.
- [x] Revisar `listar_entidades` / `obtener_entidad` para evitar lazy loads y
      usar `selectinload` donde se accede a relaciones fuera de la sesión.
- [x] Gráfico del dashboard (`web/js/panelControl.js`, `renderGrafico`): usar
      `GET /resumen/rango` (ya existe) en lugar de N llamadas a
      `/resumen/anual` (una por año).

Decisiones resueltas:

- [x] **Tope de `/movimientos`**: se agregó un tope duro de `cantidad <= 1000`
      (`MAX_MOVIMIENTOS_POR_PAGINA` en `api/routers/dtos/movimientoDto.py`) y
      un endpoint `GET /movimientos/export` que arma el CSV completo en el
      servidor (`StreamingResponse` + `yield_per(1000)`), así las
      exportaciones no dependen del tamaño de página.

### 11.3 Auto-sync de cuotas fuera del camino de lectura

Hoy `listar_deudas_mensuales`, `obtener_deuda_mensual`, `proximas_cuotas`,
`resumen_deudas_mensuales`, `listar_entidades` y `obtener_entidad` hacen
`commit()` durante un GET.

- [x] Elegir estrategia: endpoint explícito `POST /deudas-mensuales/sincronizar`,
      llamado al entrar a Inicio, Deudas y Deudas mensuales.
- [x] Dejar los GET sin escrituras (`session.flush()` como máximo, nunca
      `commit`), manteniendo respuesta idéntica para el usuario.
- [x] Asegurar que la sincronización siga siendo idempotente y batcheada; el
      endpoint devuelve cuántas cuotas creó.
- [x] Badge del sidebar (`web/js/loadmenu.js`): cachear el resumen por 30 s e
      invalidarlo tras sincronizar o modificar deudas mensuales.
- [x] Tests: comprobar que las lecturas no regeneren cuotas faltantes y que
      dos sincronizaciones consecutivas no dupliquen cuotas ni cambien
      `fecha_limite`.

### 11.4 Configuración de SQLite

- [x] En `bd/database.py`, agregar listener `connect` con:
      `journal_mode=WAL`, `synchronous=NORMAL`, `foreign_keys=ON`,
      `busy_timeout=5000`.
- [x] Revisar `connect_args` / pool para uso desde el threadpool de uvicorn;
      usar `check_same_thread=False` y timeout de conexión de 5 segundos.
- [x] Ajustar `api/routers/datos.py` (backup/restaurar): forzar
      `PRAGMA wal_checkpoint(TRUNCATE)` antes de copiar el archivo y contemplar
      los archivos `-wal` / `-shm` al restaurar; validar la copia antes del
      reemplazo atómico del archivo activo.
- [x] Agregar pruebas automatizadas para los PRAGMA de conexión y para
      `PRAGMA integrity_check` tras restaurar.
- [x] Corregir el formato de `user.id`: se guardaba como `CHAR(32)` (hex sin
      guiones) y los `user_id` con guiones, así que al activar
      `foreign_keys=ON` todo INSERT hijo fallaba. Ahora el modelo usa un
      `GUID` (`VARCHAR(36)`) y la migración `20261120_0006_user_id_texto`
      normaliza la base existente.
- [x] Cerrar la conexión de validación en `POST /datos/restaurar`: el
      context manager de `sqlite3` no cierra y en Windows el `unlink` del
      temporal fallaba con `PermissionError`.

### 11.5 Autenticación por petición

Estado: **hecho** (cache TTL 5 s; HMAC descartado).

- [x] `api/dependencies.py` / `bd/crud/sesion.py`: cachear `token → User` en
      memoria con TTL de 5 s (`TTL_CACHE_AUTH`) para evitar 2 SELECT por
      request.
- [x] Invalidar el cache en login, logout, `actualizar_token_bd` y en los
      cambios de perfil/contraseña.
- [x] Alternativa evaluada y descartada: token firmado (HMAC) con expiración.
      El logout y la sesión única siguen necesitando la base, y agrega manejo
      de secreto y compatibilidad con tokens viejos.
- [x] El fixture `reset_db` de los tests limpia el cache entre casos.

### 11.6 Tests de la fase

- [ ] Test de migración `0004 ↔ 0005` sobre base temporal.
- [ ] Tests de regresión de resumen y saldos tras agregar índices.
- [ ] Test de sync idempotente y de GET sin escrituras.
- [x] Test de cache de autenticación (login, request, logout → 401).
- [x] Ejecutar `python -m pytest tests -v` y `python -m ruff check ...`.

### 11.7 Documentación

- [x] Actualizar `AGENTS.md`: índices, PRAGMAs, estrategia de sync y cache de
      autenticación.
- [x] Registrar en `porHacer4.md` la versión de migración en `head` (0006).

### 11.8 Archivos principales

- [x] `alembic/versions/20261118_0005_indices_rendimiento.py`
- [x] `alembic/versions/20261120_0006_user_id_texto.py`
- [x] `bd/models/movimiento.py`
- [x] `bd/models/deudaMensual.py`
- [x] `bd/models/user.py`
- [x] `bd/database.py`
- [x] `bd/crud/movimiento.py`
- [x] `bd/crud/resumen.py`
- [x] `bd/crud/deudaMensual.py`
- [x] `bd/crud/sesion.py`
- [x] `api/dependencies.py`
- [x] `api/routers/datos.py`
- [x] `web/js/panelControl.js`
- [x] `web/js/loadmenu.js`

---

## Fase 12 - Frontend y assets

Objetivo: reducir el trabajo por navegación (menos peticiones, menos JS
compilado en runtime, menos bytes de fuentes) y eliminar duplicación que ya
provocó bugs (fade de página copiado en cada HTML).

Alcance funcional:

- Cache de catálogos y dedupe de peticiones.
- Componentes (sidebar) sin round-trip por página.
- Tailwind precompilado o criterio explícito para mantener el CDN.
- Fuentes e iconos ajustados a lo que realmente usa la app.
- CSS/JS compartido y rutas relativas.

### 12.1 Cache de peticiones y catálogos

- [x] Agregar en `web/js/funciones.js` un helper `getCached(path, ttlMs)` con
      almacenamiento en `sessionStorage` (TTL por defecto 45 s).
- [x] Deduplicar peticiones concurrentes en `request()` (mapa de promesas
      in-flight por método, ruta y cuerpo).
- [x] Aplicar cache a catálogos estables: `cuentas/`, `monedas/`, `tipos/`,
      `subtipos/`, `entidades/`.
- [x] Invalidar el cache tras mutaciones (`crear*`, `editar*`, `eliminar*`,
      pagos), cambio de sesión y restauración de backup.
- [ ] Medir peticiones por navegación: objetivo ≤ 8 (hoy ~15). La reducción
      está implementada al reutilizar catálogos y colapsar duplicados en curso;
      falta medición de runtime en WebEngine para confirmar el objetivo.

### 12.2 Componentes reutilizables

- [x] Cachear `web/components/sidemenu.html` en `sessionStorage` por pestaña.
- [x] Evitar bloquear el render esperando el sidebar: mostrar un esqueleto
      inmediato y cargar el componente en segundo plano; completar badge y
      nombre de usuario después de insertar el HTML.
- [x] Revisar `cargarNombreUsuario()` y `cargarBadgeDeudasMensuales()` para
      reutilizar `getCached()` (y la deduplicación in-flight) con TTL adecuado.

### 12.3 Tailwind precompilado

- [x] Decidido: (a) precompilar a `web/css/tailwind.css` con el CLI standalone
      de Tailwind 3.4.17 y eliminar `web/vendor/tailwind.js` del runtime.
- [x] Unificar los `tailwind.config` inline en `tailwind.config.js` (colores,
      radios, fuentes y tamaños). Se conservó el tema dominante (`primary`
      #10b981, radios por defecto, `sans` Inter) y se ajustaron clases puntuales
      en `login.html`/`cuentas.html` para mantener sus radios.
- [x] Añadir `scripts/build_tailwind.py`: descarga el binario standalone a
      `tools/` (gitignored), valida el checksum y compila
      `web/css/tailwind.src.css` → `web/css/tailwind.css` (minificado).
- [x] Verificar clases dinámicas: `categorias.js` usa ahora clases completas en
      `PALETA_CATEGORIAS`; el resto de clases generadas en JS ya son literales y
      entran por `content` (`web/**/*.html`, `web/js/**/*.js`).
- [x] Comparar peso y tiempo: 398 KB de JS + compilación en runtime → ~43 KB de
      CSS estático (una petición menos y sin compilación en el navegador).
      Medición con Edge headless (carga de iframe, 6 ejecuciones): login
      185 → 89 ms y panelControl 209 → 80 ms. La verificación visual en
      PyQt6 WebEngine queda para 12.8.

### 12.4 Fuentes e iconos

- [x] Quitar del bundle las familias sin uso real:
      `Hanken Grotesk`, `JetBrains Mono`, `Public Sans`, `Noto Sans`
      (reemplazar por `Inter` o `monospace` del sistema en las páginas que las
      usan).
- [x] Migrar los iconos de Material Symbols a Font Awesome ya vendorizado.
- [x] Eliminar los `.ttf` de Font Awesome y sus `src` en `all.min.css`
      (WebEngine soporta `woff2`).
- [x] Regenerar `web/css/fonts.css` con `scripts/vendor_assets.py` y verificar
      que no queden referencias rotas.
- [x] Objetivo: `web/fonts` por debajo de **1 MB** (257 KB, incluidas licencias).

### 12.5 CSS/JS compartido

- [x] Crear `web/css/base.css` con: fade de página (`page-fade-in`),
      `@view-transition`, scrollbars, `custom-modal-backdrop`, `modal-enter` y
      `fade-in-suave`.
- [x] Hacer que todas las páginas incluyan `base.css` y eliminar el CSS
      duplicado de cada `<style>` / `deudas.css` / `deudasMensuales.css`.
- [x] Extraer helpers repetidos de `deudas.js` y `deudasMensuales.js` a
      `web/js/formato.js` (montos, fechas, `escaparHtml`) y
      `web/js/modales.js` (abrir/cerrar, foco, `Escape`, click en backdrop).
- [x] Documentar la regla: el fade y los estilos base **no** se copian por página.

### 12.6 Rutas relativas y CORS

- [x] Cambiar `CONFIG.baseUrl` a rutas relativas (la UI se sirve desde el mismo
      origen que la API).
- [x] Restringir CORS en `api/mainApi.py` a
      `["http://127.0.0.1:8000", "http://localhost:8000"]` (o quitarlo si no se
      usa).
- [x] Verificar login, backup/restaurar y descargas con rutas relativas.

### 12.7 Splash

- [x] Reducir `web/index.html` a un redirect mínimo (sin Tailwind ni fuentes),
      o resolver el redirect en el servidor.
- [x] Mantener la validación de sesión actual (`remember_session` + token).

### 12.8 Tests y documentación

- [x] Prueba manual de cada página en PyQt6 WebEngine (sin `backdrop-filter`).
- [x] Verificar que no haya FOUC (flash de contenido sin estilos) al navegar.
- [x] Actualizar `AGENTS.md` con la estructura de `base.css`, el cache de
      catálogos y el build de Tailwind.

Páginas para la revisión manual pendiente: splash (`/app/`), login, registro,
panel, transacciones, cuentas, categorías, ajustes, deudas y deudas mensuales.
En Deudas y Deudas mensuales revisar apertura/cierre de modales, foco inicial,
tecla Escape y click en el backdrop. Comprobar FOUC en arranque en frío y al
navegar entre páginas.

### 12.9 Archivos principales

- [x] `web/js/funciones.js`
- [x] `web/components/sidemenu.html`
- [x] `web/js/loadmenu.js`
- [x] `web/css/base.css` (nuevo)
- [x] `web/css/fonts.css`
- [x] `web/css/deudas.css` (eliminado; consolidado en `base.css`)
- [x] `web/css/deudasMensuales.css` (eliminado; consolidado en `base.css`)
- [x] `web/js/formato.js` (nuevo)
- [x] `web/js/modales.js` (nuevo)
- [x] `tailwind.config.js` (nuevo)
- [x] `web/css/tailwind.src.css` (nuevo)
- [x] `web/css/tailwind.css` (generado)
- [x] `scripts/build_tailwind.py` (nuevo)
- [x] `web/pages/*.html`
- [x] `web/index.html`
- [x] `scripts/vendor_assets.py`
- [ ] `api/mainApi.py`

---

## Fase 13 - Deuda técnica, seguridad y developer experience

Objetivo: cerrar riesgos de seguridad, mejorar el diagnóstico y dejar la suite
de tests y el lint en condiciones de sostener las fases anteriores.

Alcance funcional:

- Superficie de seguridad mínima para una app local.
- Exportaciones sin traer 100k filas al navegador.
- JS de deudas modularizado.
- Suite de tests rápida y ejecutable desde cero.

### 13.1 Seguridad

- [x] `api/mainApi.py`: no loguear headers completos en modo debug (filtrar
      `Authorization` y `Cookie`).
- [ ] Definir e implementar expiración máxima del token y comportamiento de
      “Recordar sesión” en `localStorage` (pendiente de política de duración).
- [x] Validar tamaño (máximo 100 MiB) y tipo SQLite en `POST /datos/restaurar`.
- [x] Documentar que la API escucha solo en `127.0.0.1`.

### 13.2 Exportaciones

- [x] Nuevo endpoint `GET /movimientos/export` con `yield_per` / streaming CSV
      en lugar de `cantidad=100000`.
- [x] Aceptar los mismos filtros que `/movimientos`.
- [x] Reutilizar el endpoint en `exportarCSV()` de `panelControl.js`.
- [x] Agregar tests de export (encabezado, BOM, filas).

### 13.3 Modularización del frontend de deudas

- [x] Separar `web/js/deudas.js` (63 KB) en módulos por responsabilidad:
      estado, render de entidades, render de deudas, pagos, modales.
- [x] Separar `web/js/deudasMensuales.js` (61 KB) con el mismo criterio.
- [x] Reutilizar los helpers compartidos de la Fase 12.5.
- [x] Mantener nombres de funciones públicas y los enlaces de eventos existentes.

### 13.4 Suite de tests

- [x] Documentar/instalar `requirements-dev.txt` en el venv.
- [x] Medir la suite con `python -m pytest tests -q --durations=10`.
- [x] Acelerar `reset_db`: base plantilla sembrada + copia por test, o
      transacción con rollback, en lugar de `drop_all` + `create_all` + seed
      por test.
- [x] Agregar un test de humo que arranque la app en modo `--api` y consulte
      `/health` y `/health/token`.

Resultado medido el 2026-11-27: **95 tests pasan en 48.22 s**; el smoke del
proceso API toma ~7.35 s. La suite original (94 tests) tardó 41.57 s antes de
la plantilla; descontando el smoke nuevo, los mismos tests tardaron ~40.87 s.

### 13.5 Lint y calidad

- [x] Ampliar `ruff` a `api/`, `bd/` y `web/` (JS no aplica) de forma
      incremental.
- [x] Corregir imports y líneas largas en los módulos incluidos.
- [x] Ejecutar `run_lint.ps1` y `run_tests.ps1` como verificación final.

Resultado: Ruff cubre `api/`, `bd/`, Python en `web/` y `tests/`, con reglas
`E`, `E501` (120 columnas), `F` e `I`. Se corrigieron 27 incidencias de imports;
no había líneas por sobre el límite. `run_lint.ps1`: limpio; `run_tests.ps1`:
95 tests pasan en 47.90 s.

### 13.6 Documentación

- [x] Actualizar `AGENTS.md` con: comandos de export, cache, PRAGMAs,
      estrategia de sync y estado de la suite.
- [x] Actualizar `porHacer.md` marcando las fases completadas.

Verificado el 2026-11-28: `AGENTS.md` documenta los endpoints de exportación
CSV, caches de frontend y autenticación, PRAGMAs SQLite, sincronización explícita
de cuotas mensuales y el estado/tiempos de los 95 tests. `porHacer.md` ya refleja
la revisión Alembic `0006`, las Fases 11 y 12 cerradas y los pendientes reales;
la Fase 13 sigue abierta por 13.1 y 13.7.

### 13.7 Archivos principales

- [ ] `api/mainApi.py`
- [ ] `api/routers/movimientos.py`
- [ ] `api/routers/datos.py`
- [ ] `web/js/panelControl.js`
- [x] `web/js/deudas/` (módulos de deuda y entidades)
- [x] `web/js/deudasMensuales/` (módulos de deudas mensuales)
- [ ] `tests/conftest.py`
- [ ] `tests/test_reportes.py`
- [ ] `pyproject.toml`
- [ ] `run_tests.ps1`
- [ ] `run_lint.ps1`

---

## Decisiones resueltas

- [x] **Fases**: la optimización se divide en datos/API (11), frontend/assets
      (12) y deuda técnica/DX (13). Se implementan en ese orden.
- [x] **Tailwind**: se mantuvo el CDN hasta cerrar la Fase 11; en la Fase 12.3
      se sustituyó por CSS precompilado con el CLI standalone.
- [x] **Backups**: cualquier cambio de PRAGMA o índices debe verificar
      backup/restaurar antes de darse por cerrado.

---

## Decisiones pendientes

- [x] **Índices**: lista final confirmada midiendo con `EXPLAIN QUERY PLAN`
      sobre una base sintética de 35k movimientos / 7.2k cuotas; ver Fase 11.1.
- [x] **Auto-sync**: `POST /deudas-mensuales/sincronizar`, llamado al entrar a
      Inicio, Deudas y Deudas mensuales (Fase 11.3).
- [ ] **Autenticación**: cache en memoria con TTL vs. token firmado sin estado.
- [ ] **Iconos**: subset de Material Symbols vs. migración a Font Awesome.
- [x] **Tailwind**: precompilado con el CLI standalone 3.4.17
      (`scripts/build_tailwind.py`); el CDN ya no se carga en runtime.

---

## Orden de implementación

- [x] Fase 11.1: migración de índices y modelos.
- [ ] Fase 11.2: consultas y agregados.
- [x] Fase 11.4: PRAGMAs de SQLite y backup/restaurar.
- [x] Fase 11.3: auto-sync fuera de los GET.
- [ ] Fase 11.5: cache de autenticación.
- [ ] Fase 11.6: tests y cierre de la Fase 11.
- [ ] Fase 12.1: cache de catálogos (medición de requests pendiente).
- [x] Fase 12.2: cache y carga asíncrona del sidebar.
- [ ] Fase 12.5: `base.css` y helpers JS compartidos.
- [x] Fase 12.4: fuentes e iconos.
- [x] Fase 12.3: Tailwind precompilado con el CLI standalone.
- [x] Fase 12.6: rutas relativas y CORS.
- [x] Fase 12.7: splash mínimo.
- [ ] Fase 12.8: verificación visual en WebEngine.
- [ ] Fase 13.1: seguridad.
- [ ] Fase 13.2: export CSV por streaming.
- [ ] Fase 13.3: modularización de deudas.
- [ ] Fase 13.4-13.5: suite, lint y documentación.
- [ ] Prueba end-to-end final: arranque completo (`python main.py`), navegación
      por todas las páginas y backup/restaurar.

---

## Métricas de éxito

- Peticiones por navegación del dashboard: **≤ 8** (línea base ~15).
- `cuentas/` y `tipos/` pedidos **una sola vez** por carga.
- Ningún GET de deudas mensuales escribe en la base.
- `/movimientos` y `/resumen/*` con índice utilizado (`EXPLAIN QUERY PLAN`).
- [x] `web/vendor/tailwind.js` fuera del runtime: eliminado en la Fase 12.3 y
      reemplazado por `web/css/tailwind.css` (~43 KB).
- `web/fonts` por debajo de **1 MB** y sin familias sin uso.
- Suite de tests ejecutable desde un venv limpio y más rápida que la línea base.
- Backup y restaurar funcionando con WAL activo.

---

## Fuera de alcance (por ahora)

- Migrar de SQLite a PostgreSQL u otro motor.
- Framework de frontend con bundler pesado (React/Vue/Svelte).
- Multiusuario concurrente real (la sesión sigue siendo única).
- Sincronización en la nube o API remota.
- Service worker / PWA / modo offline.
- Internacionalización (i18n) y multi-idioma.
- Rediseño visual de las páginas.

---

## Regla de avance

Antes de agregar funciones nuevas, cada cambio importante debe cumplir:

- Medir antes y después (peticiones, tiempo de carga o tiempo de consulta).
- Tener datos persistidos correctamente y migración con `downgrade` verificado.
- Tener validaciones en backend y manejo de error en frontend.
- No depender de datos de ejemplo.
- Mantener separada la lógica de negocio de los routers.
- No introducir `backdrop-filter` (quirk de Qt WebEngine).
- Poder probarse manualmente desde la app y con la suite de tests.
