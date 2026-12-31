# FlujoCaja - Roadmap técnico V6

Propuesta para agregar **compras agrupadas, planificación de compras y seguimiento de precios**. El alcance está organizado por etapas para empezar por los grupos de gastos reales, que es la prioridad definida.

---

## Objetivo

Permitir que la persona usuaria organice gastos relacionados bajo un nombre libre, compare alternativas de compra dentro de un presupuesto y consulte cambios de precio de productos que ella misma agregó mediante un enlace.

La solución debe integrarse con los movimientos, cuentas, categorías, monedas y resúmenes existentes. Un plan no modifica saldos; solo un movimiento real tiene efecto financiero.

## Alcance funcional

- Nueva sección **Compras** en el menú, con grupos, planes y productos seguidos.
- Grupo de compra con nombre libre, presupuesto opcional, fechas y estado.
- Un grupo contiene varios movimientos. Cada movimiento conserva su cuenta, categoría, fecha y demás datos existentes; puede pertenecer a cero o un grupo.
- Posibilidad de crear movimientos desde un grupo o vincular movimientos existentes desde cualquiera de las dos vistas.
- Plan de compra con presupuesto manual, moneda por defecto, ítems con cantidad, costos adicionales y selección para comparar combinaciones.
- Guardado de combinaciones para comparar escenarios dentro del mismo plan.
- Conversión de una combinación del plan en movimientos en borrador para revisión.
- Productos seguidos por enlace, con precio ingresado manualmente o leído desde ese enlace, historial y variación porcentual respecto de la observación anterior.
- Revisión de precios al abrir la app y mientras esté abierta, con frecuencias configurables. Si la app estaba cerrada, se actualiza al volver a abrirla y se conserva la fecha real de observación.
- Propiedad de los registros limitada al usuario que los creó.

## Etapa 1 - Grupos de gastos reales

### 1.1 Modelo y reglas

- [ ] Crear un modelo de grupo de compra con `id`, `user_id`, `nombre`, `presupuesto` opcional, `cuenta_presupuesto_id` opcional (cuenta de referencia para la moneda del presupuesto), `fecha_inicio` y `fecha_fin` opcionales, `estado`, `created_at` y `updated_at`.
- [ ] Definir estados iniciales `planificado`, `en_curso` y `cerrado`; documentar las transiciones permitidas.
- [ ] Agregar `grupo_compra_id` opcional a `Movimiento`, con relación e índice por usuario/grupo.
- [ ] Mantener la regla de que un movimiento pertenece a cero o un grupo. Cambiarlo de grupo no crea ni borra el movimiento.
- [ ] No permitir que el grupo cambie cuenta, categoría, moneda o monto de un movimiento; esos campos se editan desde el movimiento.
- [ ] La moneda de cada movimiento se hereda de la cuenta elegida para ese movimiento; no se agrega una moneda independiente al movimiento ni se convierte automáticamente.
- [ ] Si el grupo tiene presupuesto, asociarlo a una cuenta de referencia para obtener la moneda del presupuesto. Esa cuenta solo define la moneda: no obliga a pagar los movimientos del grupo desde ella.
- [ ] Permitir movimientos de cuentas con otras monedas dentro del grupo, pero mostrar totales separados por moneda. Comparar el presupuesto únicamente contra gastos en la moneda de la cuenta de referencia; no mezclar monedas en una suma.
- [ ] Permitir agrupar cualquier movimiento que no esté asociado a una deuda (`es_deuda = false`), incluidos ingresos. Mostrar ingresos y gastos por separado; solo los gastos consumen presupuesto.
- [ ] Al cerrar un grupo, volverlo de solo lectura: no se pueden editar sus datos, movimientos ni asociaciones; se conserva y solo se puede consultar.
- [ ] Para reabrir un grupo cerrado, requerir confirmación de contraseña actual y validarla en el servidor contra la cuenta autenticada. La reapertura restaura las acciones de edición.
- [ ] Un grupo abierto puede eliminarse con confirmación; solo se desvinculan movimientos, nunca se eliminan. Un grupo cerrado no se elimina directamente: primero se debe reabrir con contraseña.
- [ ] Las fechas de inicio y fin son opcionales y descriptivas. La fecha de fin no cierra el grupo ni impide agregar o vincular movimientos posteriores.
- [ ] El filtro de fechas de movimientos se aplica a `Movimiento.fecha`, no a las fechas descriptivas del grupo. Los movimientos fuera del rango activo se ocultan de la lista; al limpiar el filtro vuelven a aparecer.

### 1.2 CRUD y API

- [ ] CRUD protegido de grupos, aislado por `user_id`.
- [ ] Listado con filtros por estado y fechas, conteo de movimientos y total real.
- [ ] Endpoint para vincular/desvincular movimientos existentes; validar propiedad del usuario, `es_deuda = false` y evitar asociación a más de un grupo.
- [ ] Permitir crear un movimiento con `grupo_compra_id` opcional desde el flujo actual.
- [ ] Al crear, editar o vincular, permitir ingresos y gastos normales; rechazar movimientos asociados a deuda tanto en API como en la interfaz.
- [ ] Extender filtros/listados para consultar movimientos del grupo y devolver la asociación actual en la respuesta de movimientos.
- [ ] Aplicar solo lectura en servidor para grupos cerrados a toda edición, alta, baja o cambio de asociación; agregar endpoint de reapertura que valide contraseña actual sin registrarla en logs ni persistirla.
- [ ] Impedir también desde la API general de movimientos editar, eliminar, cambiar de grupo o desvincular un movimiento perteneciente a un grupo cerrado; reabrir el grupo vuelve a habilitar esas acciones.
- [ ] Añadir filtro de fechas por `Movimiento.fecha` al detalle del grupo; el filtro afecta visibilidad y totales filtrados, no modifica los movimientos ni el total general guardado.
- [ ] La exportación general de movimientos conserva el formato actual y no agrega columna de grupo. La exportación desde el detalle del grupo incluye solo sus movimientos y agrega una columna con el nombre del grupo.
- [ ] Al eliminar grupo, usar una operación transaccional que desvincule sus movimientos.
- [ ] DTOs de entrada/salida con validación de nombre, fechas, presupuesto, estado e IDs.

### 1.3 Frontend

- [ ] Página nueva con lista de grupos, filtros y resumen de presupuesto frente al gasto real.
- [ ] Crear/editar grupo con nombre libre, presupuesto opcional, rango de fechas y estado.
- [ ] Si se captura presupuesto, pedir una cuenta de referencia del usuario y derivar de ella la moneda; mostrar que los movimientos pueden usar otras cuentas y monedas.
- [ ] Detalle del grupo con movimientos, total y saldo/exceso de presupuesto.
- [ ] Agregar gasto nuevo desde el detalle; seleccionar una cuenta por movimiento.
- [ ] Vincular movimientos existentes con búsqueda por fecha, descripción, cuenta y categoría.
- [ ] Desde movimientos, permitir asignar o cambiar el grupo; si ya está agrupado, mostrar el grupo actual y confirmar el cambio.
- [ ] Deshabilitar todas las acciones de edición para grupos cerrados; conservar navegación y lectura del detalle.
- [ ] Para reabrir un grupo cerrado, solicitar la contraseña actual y explicar que la confirmación habilita nuevamente la edición. La API debe validar la contraseña.
- [ ] Confirmación clara al eliminar grupo abierto, indicando que los movimientos se conservarán sin grupo. No ofrecer eliminación directa para grupos cerrados.
- [ ] Agregar filtro por fecha de movimiento en el detalle. Al aplicarlo, ocultar los movimientos fuera del rango; mostrar que el resumen del periodo filtrado es distinto del total general del grupo.
- [ ] Ofrecer exportación general sin datos de grupo y exportación contextual desde el detalle con columna `grupo`.

### 1.4 Migración y compatibilidad

- [ ] Crear migración Alembic reversible para la tabla de grupos, FK e índice, y columna nullable de `movimiento`.
- [ ] Mantener compatibilidad con movimientos existentes: todos empiezan sin grupo.
- [ ] Confirmar que crear, editar, exportar y eliminar movimientos existentes sigue funcionando con la nueva relación.

### 1.5 Pruebas y documentación

- [ ] Probar aislamiento por usuario en CRUD y vínculo de movimientos.
- [ ] Probar que un movimiento solo puede pertenecer a un grupo.
- [ ] Probar eliminar grupo sin borrar movimientos y revisar los totales del grupo.
- [ ] Probar fechas opcionales y que una fecha de fin pasada no impida nuevas asociaciones.
- [ ] Probar que un grupo cerrado rechaza en servidor cualquier modificación y que no se puede eliminar directamente.
- [ ] Probar que un movimiento vinculado a un grupo cerrado tampoco se puede editar ni eliminar desde la API general de movimientos.
- [ ] Probar reapertura con contraseña válida e inválida, asegurando que la contraseña no se almacena ni se registra.
- [ ] Probar filtro de movimientos por fecha y que limpiar el filtro restaure las filas y totales generales.
- [ ] Probar exportaciones: la general omite el grupo y la exportación del detalle incluye el grupo correcto.
- [ ] Probar gastos e ingresos no asociados a deuda, rechazar movimientos `es_deuda = true` y verificar que solo los gastos consuman presupuesto.
- [ ] Probar presupuesto en la moneda de la cuenta de referencia, movimientos en monedas distintas y subtotales separados sin conversión.
- [ ] Documentar flujos de grupo y reglas de borrado.

## Etapa 2 - Planificador de compras

### 2.1 Modelo

- [ ] Crear `PlanCompra` con nombre, descripción/notas opcionales, presupuesto, moneda por defecto, fechas opcionales, estado y propietario.
- [ ] Crear ítems con nombre, notas, precio unitario estimado, cantidad, selección incluida/excluida y orden.
- [ ] Crear costos asociados. Un costo puede colgar de un ítem o del plan completo; los costos generales se contabilizan una vez por combinación, los costos del ítem se multiplican según la regla documentada.
- [ ] Crear escenarios guardados que registren una combinación de ítems y sus cantidades, para comparar escenarios sin duplicar el plan ni perder ítems desmarcados.
- [ ] Los precios y costos del plan usan la moneda por defecto. No hay conversión entre monedas en esta etapa.

### 2.2 Reglas de cálculo

- [ ] Subtotal de ítem = precio unitario × cantidad seleccionada.
- [ ] Total de escenario = suma de subtotales seleccionados + costos de ítems seleccionados + costos generales.
- [ ] Mostrar presupuesto, total, diferencia disponible o exceso; permitir exceder presupuesto mostrando aviso sin bloquear.
- [ ] Comparar escenarios por total, diferencia respecto al presupuesto y variación de precio por ítem cuando aplique.
- [ ] Desmarcar un ítem lo excluye de los cálculos activos, pero no lo borra del plan.
- [ ] Permitir más de una unidad de un ítem sin duplicar su registro.

### 2.3 Conversión a compra real

- [ ] Permitir convertir ítems seleccionados en movimientos en borrador.
- [ ] Cada ítem convertido genera un movimiento separado con una cuenta seleccionada por el usuario; no modelar un movimiento repartido entre varias cuentas.
- [ ] Los costos generales requieren que el usuario indique cómo registrarlos: un movimiento por costo o selección de los costos aplicables antes de crear borradores.
- [ ] Los borradores no afectan saldos ni reportes hasta confirmarse como movimientos reales.
- [ ] Vincular movimientos confirmados al grupo de compra asociado si el usuario elige crear/usar un grupo. No crear duplicados al reintentar.

### 2.4 Pruebas

- [ ] Probar cantidades, selección, costos a nivel de ítem y del plan, límites/excesos y escenarios guardados.
- [ ] Probar que los borradores no modifican saldos, resúmenes ni exportaciones.
- [ ] Probar confirmación y asociación al grupo sin duplicar movimientos.

## Etapa 3 - Seguimiento de precios

### 3.1 Modelo e historial

- [ ] Crear producto seguido con nombre, notas, URL, frecuencia (`semanal` o `mensual` como opciones iniciales), estado y propietario.
- [ ] Crear observaciones inmutables con precio, moneda, fecha/hora de captura, origen (`manual` o `enlace`) y estado de lectura.
- [ ] Guardar el precio publicado del producto; envío, descuentos de membresía y disponibilidad quedan fuera de esta etapa.
- [ ] Calcular variación porcentual contra la observación anterior: `(precio_actual - precio_anterior) / precio_anterior * 100`. Mostrar subida/bajada y fechas comparadas. La primera observación no tiene porcentaje.
- [ ] Permitir ingresar el precio manualmente aunque la lectura del enlace falle.

### 3.2 Actualización y extracción

- [ ] Ejecutar comprobaciones al abrir la app y mediante un programador mientras la app esté abierta.
- [ ] No prometer la ejecución a una hora exacta cuando la app está cerrada. Al volver a abrir, procesar productos vencidos y guardar la hora real de captura.
- [ ] Evitar observaciones duplicadas si el precio no cambió, salvo que el usuario solicite guardar una captura manual explícita.
- [ ] Mostrar errores de lectura y permitir reintento/manual override.
- [ ] Diseñar extracción por adaptadores para sitios concretos; no asumir que una estrategia genérica funciona con cualquier tienda.
- [ ] Limitar frecuencia y respetar respuestas HTTP, robots/políticas aplicables y límites razonables del sitio. No agregar un servicio remoto en esta etapa.

### 3.3 Interfaz y alertas

- [ ] Lista de productos con precio actual, porcentaje desde la observación anterior, fecha de observación y estado de actualización.
- [ ] Historial por producto en tabla/gráfico simple.
- [ ] Tarjeta compacta en el panel principal con cambios observados desde la última visita, tanto subidas como bajadas.
- [ ] El aviso de panel se basa en cualquier cambio porcentual; no se introduce umbral configurable en la primera versión.
- [ ] Permitir agregar el producto y su precio actual como ítem de un plan.

### 3.4 Pruebas

- [ ] Probar porcentajes para subidas, bajadas, precio sin cambio, primer precio y precio previo cero/ inválido.
- [ ] Probar frecuencia vencida, reanudación tras cierre, deduplicación, errores de red y captura manual.
- [ ] Probar aislamiento de productos e historial por usuario.

## Decisiones resueltas

- La primera entrega son los grupos de gastos reales.
- Los grupos tienen nombre libre; no hay tipos predefinidos como viaje o evento.
- Un grupo contiene múltiples movimientos y cada movimiento usa una cuenta. No se divide un mismo movimiento entre cuentas.
- Un movimiento pertenece a cero o un grupo. Se puede agrupar desde ambas vistas.
- Se pueden agrupar movimientos de ingreso o gasto que no estén asociados a una deuda; los movimientos de deuda quedan fuera.
- Grupo cerrado es de solo lectura. Reabrirlo requiere validar la contraseña actual en el servidor; no se borra al cerrar.
- Los movimientos de grupos cerrados tampoco se editan ni eliminan desde la sección general de movimientos hasta reabrir el grupo.
- La moneda de cada movimiento procede de su cuenta. De forma provisional, el presupuesto toma la moneda de una cuenta de referencia; otras monedas se muestran por separado y no se convierten. Esta decisión puede revisarse antes de implementar si cambia el modelo de monedas.
- Grupo con presupuesto, fechas y estado; los campos opcionales deben poder omitirse. Las fechas describen el periodo y no bloquean movimientos posteriores a la fecha de fin.
- El filtro de fechas usa la fecha de cada movimiento; fuera del rango activo no se muestra.
- La exportación general no identifica el grupo; la exportación desde un grupo sí incluye esa información.
- La planificación permite combinar ítems, cantidades, costos comunes y costos asociados a un ítem.
- Los ítems se marcan/desmarcan para participar en el cálculo; permanecen guardados.
- El presupuesto del plan usa la moneda por defecto y puede excederse con aviso.
- Convertir un plan produce movimientos en borrador para revisión.
- El rastreador comienza con producto nombrado por el usuario y enlace específico, no búsqueda general en la web.
- Se muestran cambios de precio como porcentajes comparados con la observación anterior, para cualquier subida o bajada.
- La app revisa precios al abrir y mientras está abierta; cerrada no hay actualización puntual.
- Los registros son privados de la cuenta que los crea.
- La funcionalidad vive en una sección nueva.

## Decisiones pendientes

- [ ] Revisar el modelo de monedas antes de implementar: por ahora se usa la moneda de una cuenta de referencia para el presupuesto, pero la decisión es provisional.
- [ ] Definir catálogo inicial de sitios para extracción automática y qué hacer cuando el sitio no se puede leer.
- [ ] Definir si el programador en memoria basta o si después se agregará una tarea de Windows para actualizaciones con la app cerrada.
- [ ] Definir cuándo se archiva/elimina el historial de productos y grupos.
- [ ] Definir formato de los borradores y selección de cuenta al convertir un escenario.

## Orden de implementación

1. Etapa 1: modelo, migración, CRUD/API y pruebas de grupos.
2. Etapa 1: página, formularios, integración con movimientos y revisión visual.
3. Etapa 2: planes, ítems, cantidades, costos y escenarios.
4. Etapa 2: borradores y conversión revisable a movimientos/grupo.
5. Etapa 3: producto, historial manual, porcentajes y tarjeta del panel.
6. Etapa 3: extracción para sitios concretos y programación mientras la app está abierta.

## Fuera de alcance (por ahora)

- Presupuestos mensuales recurrentes para estos planes.
- Compartir grupos o planes entre usuarios.
- Dividir un mismo movimiento entre varias cuentas o personas.
- Conversión automática de monedas.
- Búsqueda automática del producto en varias tiendas.
- Cálculo de envío, membresías, cupones o disponibilidad.
- Alertas push/email o ejecución garantizada con FlujoCaja cerrado.
- Scraping universal para cualquier URL.

## Regla de avance

- Completar cada etapa antes de iniciar la siguiente.
- Mantener las escrituras financieras dentro de las transacciones CRUD existentes para que saldos y resúmenes permanezcan consistentes.
- Verificar aislamiento por usuario, migración reversible y comportamiento con base vacía y existente.
- No marcar una tarea como terminada hasta que API, interfaz, pruebas y documentación correspondientes estén completas.
