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

- [ ] Crear un modelo de grupo de compra con `id`, `user_id`, `nombre`, `presupuesto` opcional, `fecha_inicio` y `fecha_fin` opcionales, `estado`, `created_at` y `updated_at`.
- [ ] Definir estados iniciales `planificado`, `en_curso` y `cerrado`; documentar las transiciones permitidas.
- [ ] Agregar `grupo_compra_id` opcional a `Movimiento`, con relación e índice por usuario/grupo.
- [ ] Mantener la regla de que un movimiento pertenece a cero o un grupo. Cambiarlo de grupo no crea ni borra el movimiento.
- [ ] No permitir que el grupo cambie cuenta, categoría, moneda o monto de un movimiento; esos campos se editan desde el movimiento.
- [ ] El presupuesto del grupo usa la moneda por defecto de la cuenta del usuario. Los movimientos de otra moneda no se convierten automáticamente; definir en UI/API cómo se muestran y si se bloquean para evitar sumas incorrectas. Recomendación inicial: exigir que los gastos del grupo tengan la misma moneda que el presupuesto; si no hay presupuesto, mostrar subtotales por moneda.
- [ ] Cerrar un grupo conserva sus movimientos y no los bloquea para edición. Eliminar un grupo solo desvincula movimientos, nunca los elimina.

### 1.2 CRUD y API

- [ ] CRUD protegido de grupos, aislado por `user_id`.
- [ ] Listado con filtros por estado y fechas, conteo de movimientos y total real.
- [ ] Endpoint para vincular/desvincular movimientos existentes; validar propiedad del usuario y evitar asociación a más de un grupo.
- [ ] Permitir crear un movimiento con `grupo_compra_id` opcional desde el flujo actual.
- [ ] Al eliminar grupo, usar una operación transaccional que desvincule sus movimientos.
- [ ] DTOs de entrada/salida con validación de nombre, fechas, presupuesto, estado e IDs.

### 1.3 Frontend

- [ ] Página nueva con lista de grupos, filtros y resumen de presupuesto frente al gasto real.
- [ ] Crear/editar grupo con nombre libre, presupuesto opcional, rango de fechas y estado.
- [ ] Detalle del grupo con movimientos, total y saldo/exceso de presupuesto.
- [ ] Agregar gasto nuevo desde el detalle; seleccionar una cuenta por movimiento.
- [ ] Vincular movimientos existentes con búsqueda por fecha, descripción, cuenta y categoría.
- [ ] Desde movimientos, permitir asignar o cambiar el grupo; si ya está agrupado, mostrar el grupo actual y confirmar el cambio.
- [ ] Confirmación clara al eliminar grupo, indicando que los movimientos se conservarán sin grupo.

### 1.4 Migración y compatibilidad

- [ ] Crear migración Alembic reversible para la tabla de grupos, FK e índice, y columna nullable de `movimiento`.
- [ ] Mantener compatibilidad con movimientos existentes: todos empiezan sin grupo.
- [ ] Confirmar que crear, editar, exportar y eliminar movimientos existentes sigue funcionando con la nueva relación.

### 1.5 Pruebas y documentación

- [ ] Probar aislamiento por usuario en CRUD y vínculo de movimientos.
- [ ] Probar que un movimiento solo puede pertenecer a un grupo.
- [ ] Probar eliminar grupo sin borrar movimientos y revisar los totales del grupo.
- [ ] Probar fechas, estados, presupuesto y comportamiento de monedas.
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
- Grupo con presupuesto, fechas y estado; los campos opcionales deben poder omitirse.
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

- [ ] Confirmar qué hacer con movimientos de moneda diferente al presupuesto de un grupo: bloquear vínculo, permitirlo con subtotales separados o convertir manualmente.
- [ ] Definir si las fechas del grupo filtran/limitan movimientos o solo describen el periodo esperado.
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
