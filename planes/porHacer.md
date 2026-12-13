# FlujoCaja - Roadmap tecnico

## Vision

Convertir el prototipo actual en una aplicacion local mantenible para registrar,
consultar y analizar flujo de caja personal.

La arquitectura objetivo es:

- Backend local con FastAPI.
- Persistencia con SQLite y SQLModel.
- Interfaz web en HTML, JavaScript y Tailwind CSS.
- Ventana de escritorio con PyQt6 WebEngine.
- Version CLI conservada solo como legado o herramienta auxiliar.

---

## Estado actual

Estado actualizado al 2026-11-28. El proyecto ya cuenta con:

- API REST local con autenticacion por token, DTOs y manejo de errores.
- Modelos SQLModel para usuarios, cuentas, monedas, tipos, subtipos,
  movimientos, entidades, deudas y deudas mensuales.
- Base de datos SQLite con migraciones Alembic (head `0006`).
- Interfaz web conectada al API: inicio, cuentas, movimientos, deudas,
  deudas mensuales, reportes y ajustes.
- Arranque integrado desde `main.py` y empaquetado con PyInstaller.
- Suite de tests con pytest (95 tests) y lint con ruff.
- Fases 11 y 12 cerradas; Fase 13 avanzada hasta 13.6. El detalle de rendimiento,
  cachés, SQLite, exportaciones y resultados de calidad está en `AGENTS.md`.
- Build de distribución generado para probar la aplicación empaquetada.

Pendientes principales:

- Prueba manual visual en PyQt6 WebEngine de deudas mensuales.
- Completar la Fase 7.5 de inteligencia financiera (`PorHacerv2.md`).
- Toggle "Incluir deudas en totales" y badges de deuda en dashboard/transacciones.
- Cerrar los pendientes que siguen abiertos en las Fases 1, 3, 9 y 10.
- Completar la Fase 13; falta definir expiración máxima de tokens (13.1) y
  revisar el inventario de archivos principales (13.7).

---

## Fase 0 - Cerrar deuda del prototipo

Objetivo: ordenar lo existente antes de seguir agregando funcionalidad.

- [x] Declarar oficialmente la arquitectura actual en la documentacion.
- [x] Marcar `app.py`, `menus/` y `widget/` como version CLI heredada.
- [x] Revisar archivos con textos o caracteres de codificacion rota.
- [x] Eliminar imports duplicados o no usados.
- [x] Reemplazar `print()` de depuracion por logging.
- [x] Separar datos de ejemplo de datos reales.
- [x] Revisar nombres inconsistentes: gasto, registro, movimiento.
- [x] Definir si el termino principal sera `movimiento`.

---

## Fase 0.5 — Eliminar codigo duplicado / refactorizar funciones redundantes

Objetivo: reducir mantenimiento eliminando funciones que hacen lo mismo en distintos lugares.

### Funciones identicas o casi identicas (unificar)

- [x] `comprobar_conexion` duplicada en `bd/bd.py` y `app.py` — eliminada de `bd/bd.py` (código muerto)
- [x] `init_db` duplicada en `bd/database.py` y `bd/main.py` — eliminado `bd/main.py`
- [x] `engine` de BD duplicado en `bd/database.py` y `bd/main.py` — eliminado `bd/main.py`
- [x] `CrearUsuario` en `bd/main.py` duplicado de `bd/crud/user.py:crear_usuario()` — eliminado `bd/main.py`
- [x] `guardarsesion` en `app.py` wrapper trivial — reemplazada por `guardar_sesion_bd` directo

### Funciones JS duplicadas (login.js / CrearCuenta.js)

- [x] Extraer a `web/js/validacion.js` compartido: `validarCampo`, `destacarError`, `limpiarError`, `limpiarErrorAlEscribir`, `togglePasswordVisibility`, `validarFormulario` (se deja `obtenerValoresFormulario` por pagina porque usa distintos field keys)

### Funciones de sesion redundantes en `bd/crud/sesion.py`

- [x] Renombrar `obtener_session_bd()` → `crear_session_sqlmodel()`
- [x] Eliminar `validar_token(token)` — reemplazada por `obtener_usuario_por_token()` en `life_token`

### Wrappers API sin logica adicional

- [x] Evaluar capa de wrappers — eliminados los de `moneda.py` (pass-through); mantenidos los de `cuenta.py` porque inyectan `Depends(validate_token)`
- [x] `get_tipo_lista` en `bd/crud/tipo.py` — eliminada; el mapeo `.nombre` se hace en cada caller

---

## Fase 1 - Configuracion y base tecnica

Objetivo: hacer que la app arranque y persista datos de manera predecible.

- [x] Crear un modulo de configuracion centralizado.
- [x] Mover valores hardcodeados a configuracion:
  - host API,
  - puerto API,
  - ruta de base de datos,
  - modo debug,
  - timeout del frontend.
- [x] Mover `database.db` fuera del repo, idealmente a `%APPDATA%/FlujoCaja/`.
- [x] Asegurar que `database.db` no se versiona.
- [x] Separar inicializacion de tablas y carga de datos iniciales.
- [x] Crear seeds controlados para monedas, tipos y tipos de cuenta.
- [x] Preparar una estrategia simple de migraciones.
- [ ] Mejorar manejo de puerto ocupado al iniciar la API.
- [x] Ejecutar Uvicorn sin `--reload` en modo normal.

---

## Fase 2 - Dominio financiero

Objetivo: consolidar cuentas, saldos y movimientos como nucleo de la app.

- [x] Definir modelo final para movimientos financieros.
- [x] Completar campos del movimiento:
  - monto,
  - fecha,
  - ingreso o gasto,
  - cuenta,
  - tipo,
  - subtipo opcional,
  - descripcion opcional,
  - usuario propietario.
- [x] Completar CRUD de gastos/movimientos en backend.
- [x] Crear endpoints:
  - `GET /movimientos`,
  - `POST /movimientos`,
  - `GET /movimientos/{id}`,
  - `PUT /movimientos/{id}`,
  - `DELETE /movimientos/{id}`.
- [x] Agregar filtros:
  - fecha desde/hasta,
  - cuenta,
  - tipo,
  - subtipo,
  - ingreso/gasto,
  - paginacion.
- [x] Actualizar saldo de cuenta al crear un movimiento.
- [x] Recalcular saldo al editar un movimiento.
- [x] Revertir saldo al eliminar un movimiento.
- [x] Validar que cuenta, tipo y subtipo pertenezcan o sean visibles para el usuario.

---

## Fase 3 - Autenticacion y sesiones

Objetivo: tener un modelo de sesion claro y seguro para una app local.

- [x] Verificar que las contrasenas se guarden siempre hasheadas.
- [x] Evitar guardar o devolver contrasenas en respuestas de API.
- [x] Decidir estrategia definitiva:
  - token opaco guardado en SQLite,
  - o JWT local.
- [x] Cambiar `validate_token()` para devolver el usuario autenticado.
- [x] Evitar depender de una sesion global con `obtener_sesion()`.
- [x] Leer el usuario actual desde el token `Authorization: Bearer`.
- [ ] Agregar expiracion o renovacion de token.
- [x] Agregar logout confiable.
- [x] Manejar `401 Unauthorized` desde el frontend redirigiendo al login.

---

## Fase 4 - API mantenible

Objetivo: ordenar contratos HTTP y respuestas.

- [x] Revisar prefijos y nombres de rutas — plurales, sin verbos en path, health checks aparte.
- [x] Normalizar respuestas de error — handler global + handler 422, todos con `{"error", "status", "path"}`.
- [x] Crear DTOs de entrada y salida para cada recurso — `response_model` en todos los endpoints.
- [x] Evitar devolver modelos internos directamente — resuelto via `response_model` en cada endpoint.
- [x] Agregar codigos HTTP correctos:
  - `201` al crear,
  - `400` para validaciones,
  - `401` para sesion invalida,
  - `404` para recursos inexistentes.
- [x] Documentar endpoints principales — `tags` en todos los routers, `summary` en auth/movimientos, metadata en FastAPI.
- [x] Revisar CORS y limitarlo al uso local — restringido a `127.0.0.1:8000` y `localhost:8000`.

---

## Fase 5 - Frontend conectado

Objetivo: que cada pantalla trabaje con datos reales y estados claros.

- [x] Mejorar `web/js/funciones.js` como cliente API unico.
- [x] Agregar automaticamente `Authorization: Bearer <token>`.
- [x] Centralizar manejo de errores de API.
- [x] Reemplazar `alert()` por mensajes visuales consistentes.
- [x] Agregar estados de carga.
- [x] Agregar estados vacios.
- [x] Conectar dashboard con metricas reales.
- [x] Conectar pantalla de cuentas con API real.
- [x] Conectar pantalla de movimientos con API real.
- [x] Crear formulario completo para registrar movimiento.
- [x] Crear formulario para editar movimiento.
- [x] Agregar confirmacion para eliminar.
- [x] Crear componentes compartidos:
  - menu lateral,
  - selector de cuenta,
  - selector de tipo,
  - tabla de movimientos,
  - mensajes de error/exito.

---

## Fase 6 - Tests y calidad

Objetivo: poder modificar la app sin romper comportamiento basico.

- [x] Agregar `pytest`.
- [x] Crear base SQLite temporal para tests.
- [x] Testear creacion de usuario.
- [x] Testear login.
- [x] Testear creacion de cuenta.
- [x] Testear creacion de movimiento.
- [x] Testear actualizacion de saldo al crear/editar/eliminar movimientos.
- [x] Testear filtros de movimientos.
- [x] Testear que un usuario no pueda acceder a datos de otro.
- [x] Agregar script o comando para correr tests.
- [x] Agregar chequeo basico de formato/lint.

---

## Fase 7 - Reportes y analisis

Objetivo: convertir los datos registrados en informacion util.

- [x] Dashboard con saldo total por cuenta.
- [x] Ingresos del mes.
- [x] Gastos del mes.
- [x] Flujo neto mensual.
- [x] Grafico de evolucion por mes.
- [x] Grafico por categorias.
- [x] Filtros por cuenta y rango de fecha.
- [x] Exportar movimientos a CSV.
- [x] Importacion desde CSV (POST `/movimientos/importar` + UI en transacciones).
- [x] Backup y restauracion manual de la base de datos (GET/POST `/datos/backup`, `/datos/restaurar`).
- [x] Gestion de perfil y cambio de contraseña (GET/PUT `/auth/me`, PUT `/auth/me/password`).


## Fase 8 - Empaquetado

Objetivo: distribuir la app como aplicacion local usable.

- [x] Definir modo desarrollo y modo produccion (`IS_FROZEN`/`RESOURCE_DIR`/`WEB_DIR`/`EXE_DIR` en `config.py`).
- [x] Empaquetar con PyInstaller (`FlujoCaja.spec` one-dir + `build.ps1`, `pyinstaller` en dev).
- [x] Incluir frontend estatico en el paquete (`web/` + `assets/`, vendoring offline de Tailwind/fuentes/iconos).
- [x] Incluir inicializacion de base de datos (SQLModel + migraciones Alembic embebidas en `_internal`).
- [x] Guardar base de datos y logs en carpeta de usuario (`%APPDATA%\FlujoCaja\`).
- [x] Documentar instalacion y ejecucion final (README: seccion "Instalacion para usuarios finales" y "Como construir el .exe").

### Notas de la Fase 8

- El server FastAPI corre **in-process** (`api/server.py`, hilo de uvicorn con `log_config=None`).
  - `log_config=None` es obligatorio: en un exe sin consola `sys.stdout is None` y uvicorn crashea al configurar su formatter.
- La ventana PyQt6 carga `http://127.0.0.1:8000/app/` (se sirve desde `web/` empaquetada).
- Importante: mientras la instancia empaquetada este corriendo, el puerto 8000 queda ocupado (dialogo "puerto ocupado" si se abre otra).
- Rebuild tras cambios de codigo: `.\build.ps1` (o `python -m PyInstaller --noconfirm --clean FlujoCaja.spec`).

---

## Fase 9 - Entidades y deudas

Objetivo: registrar personas/empresas y deudas en ambas direcciones (me deben / yo debo) sin romper saldos ni resumen.

- [x] Modelos `Entidad`, `Deuda`, `PagoDeuda`; `Movimiento.es_deuda` y desglose de deudas en `ResumenMensual`.
- [x] Migracion Alembic y seeds del tipo "Deudas" con subtipos (prestamo, abono, pago, cobro).
- [x] CRUD con transacciones atomicas: deuda/pago + movimiento + saldo + resumen.
- [x] API `/entidades` y `/deudas` (CRUD, pagos, filtros, `moneda_distinta`, bloqueo de movimientos de deuda).
- [x] Frontend `web/pages/deudas.html` + `web/js/deudas.js`: entidades, saldos por moneda, deudas, abonos, modales, historial y avisos de moneda distinta.
- [x] Item "Deudas" en el sidebar compartido; helpers `cargarSelectorMonedas`/`escaparHtml` en `funciones.js`.
- [x] Tests dedicados `tests/test_entidades.py` y `tests/test_deudas.py`.
- [ ] Toggle "Incluir deudas en totales" y badges "Deuda" en dashboard/transacciones.
- [ ] Prueba manual end-to-end de la pagina de deudas.

---

## Fase 10 - Deudas mensuales

Objetivo: registrar compromisos recurrentes y planes de cuotas, generar sus
cuotas automaticamente, pagarlas desde una cuenta y conservar el historial.

- [x] Modelos `DeudaMensual`, `CuotaMensual` y `PagoCuotaMensual`; relacion `Entidad.deudas_mensuales`.
- [x] Reglas de fechas, generacion, montos, estados de pago, prioridad y cancelacion en `bd/domain/deuda_mensual.py`.
- [x] Migracion Alembic `20261114_0004_deudas_mensuales` y tablas en `APP_TABLES`.
- [x] CRUD atomico de plantillas, cuotas y pagos; auto-sync de cuotas recurrentes.
- [x] Integracion con entidades: saldos `en_contra`, deudas pendientes y proximo vencimiento.
- [x] API `/deudas-mensuales`: CRUD, `proximas`, `resumen`, `pagar-lote`, pagos y cancelacion.
- [x] Frontend: pagina de deudas mensuales, sidebar con badge, resumen en Deudas y pagos rapidos en Inicio.
- [x] Tests `tests/test_deudas_mensuales.py` (13 tests; suite total 86) y fixtures en `tests/conftest.py`.
- [x] Documentacion de Fase 10 en `AGENTS.md` y `porHacer.md`.
- [x] Cierre de la Fase 10.10 (inventario de archivos principales).
- [x] Prueba end-to-end de flujo completo via API/TestClient.
- [x] Decision: override de fecha limite unica descartado; cada cuota conserva su regla mensual.
- [ ] Prueba manual visual en PyQt6 WebEngine.

---

## Estado de fases recientes

- [x] Fase 11 — Rendimiento de datos y API.
- [x] Fase 12 — Frontend y assets (incluida la verificación visual reportada).
- [ ] Fase 13 — Deuda técnica; 13.1 conserva pendiente definir el TTL máximo
      de tokens y 13.7 conserva archivos principales por revisar.

## Prioridad inmediata

1. Definir la política de expiración/renovación de tokens (Fase 3 y 13.1).
2. Implementar el toggle de deudas en totales y badges pendientes de Fase 9.
3. Completar la prueba manual visual de deudas y deudas mensuales en PyQt6 WebEngine.
4. Avanzar con la Fase 7.5 de inteligencia financiera (`PorHacerv2.md`).
5. Revisar los archivos principales pendientes de la Fase 13.7 y mantener
   suite y lint en verde.

---

## Regla de avance

Antes de agregar funciones nuevas, cada cambio importante debe cumplir:

- Tener datos persistidos correctamente.
- Tener validaciones en backend.
- Tener manejo de error en frontend.
- No depender de datos de ejemplo.
- Mantener separada la logica de negocio de los routers.
- Poder probarse manualmente desde la app.
