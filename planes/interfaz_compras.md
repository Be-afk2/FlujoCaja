# FlujoCaja - Interfaz de Compras

## Propósito

Este documento explica qué debe construir la persona que implemente la interfaz de la nueva sección **Compras**. La sección tendrá tres áreas: grupos de gastos reales, planes de compra y seguimiento de precios. La entrega inicial se concentra en grupos.

## 1. Navegación y estructura

### 1.1 Entrada del menú

- Agregar **Compras** como sección nueva en el sidebar.
- La sección debe abrir una página propia y tener navegación interna para:
  - **Grupos**: gastos reales agrupados.
  - **Planes**: combinaciones y presupuestos todavía estimados.
  - **Precios**: productos y su historial.
- Resaltar la pestaña activa y conservar el estilo, sidebar y componentes compartidos existentes.

### 1.2 Principio visual

La interfaz debe distinguir claramente un plan estimado de un gasto real. Los planes y borradores no se suman a los saldos ni a los reportes. Los movimientos confirmados sí.

## 2. Grupos de gastos

### 2.1 Lista de grupos

Mostrar una lista o tarjetas con:

- Nombre libre del grupo.
- Estado: planificado, en curso o cerrado.
- Periodo, cuando tenga fechas.
- Presupuesto, gasto real y diferencia disponible o exceso.
- Cantidad de movimientos.
- Acción para abrir el detalle.

Incluir filtros por estado y rango de fechas, además de una acción visible para crear un grupo. Los campos presupuesto y fechas son opcionales.

### 2.2 Crear o editar grupo

Formulario con:

- Nombre, obligatorio y escrito por el usuario (por ejemplo, “Viaje al sur” o “Compra oficina”).
- Presupuesto, opcional.
- Fecha de inicio y fecha de fin, opcionales.
- Estado, con valor inicial `planificado`.

Validar que el nombre no quede vacío, que el monto sea válido y que la fecha final no sea anterior a la inicial. Permitir continuar sin presupuesto o fechas.

### 2.3 Detalle del grupo

Encabezado:

- Nombre, estado y fechas.
- Presupuesto y total real.
- Disponible o exceso sobre presupuesto, con señal de color y texto; no depender solo del color.
- Acciones editar, cambiar estado, agregar gasto y vincular gasto existente.

Lista de movimientos:

- Fecha, descripción, categoría, cuenta y monto.
- Mantener acceso al detalle/edición normal del movimiento.
- Mostrar el total del grupo. Si no existe presupuesto, no mostrar saldo restante.
- Si el grupo no tiene movimientos, mostrar estado vacío con acción para agregar el primero.

### 2.4 Agregar un gasto nuevo

Abrir el formulario normal de movimiento con el grupo ya seleccionado. El usuario completa monto, fecha, categoría, descripción y **una cuenta**. No agregar una interfaz para repartir un gasto individual entre cuentas.

Al guardar, el movimiento se crea como movimiento normal y queda vinculado al grupo. Debe actualizarse el saldo de la cuenta y los resúmenes usando el flujo existente.

### 2.5 Vincular gastos ya registrados

Permitir buscar movimientos existentes que todavía no tengan grupo. En cada resultado mostrar fecha, descripción, monto, cuenta y categoría para evitar elegir el incorrecto.

Al confirmar, vincular el movimiento sin editar monto, cuenta, categoría ni fecha. Un movimiento no puede quedar en más de un grupo.

Desde la pantalla de movimientos, permitir seleccionar un grupo o quitar la asociación. Si el movimiento está asociado a otro grupo, mostrar su nombre y pedir confirmación antes de moverlo.

### 2.6 Cerrar y eliminar

- **Cerrar** conserva el grupo y sus movimientos; no borra registros ni revierte saldos.
- **Eliminar** debe pedir confirmación e indicar claramente que solo eliminará el grupo y dejará sus movimientos sin agrupar.
- Nunca borrar los movimientos al eliminar un grupo.
- Permitir volver a cambiar el estado de un grupo cerrado según las transiciones que defina la API.

## 3. Planes de compra

### 3.1 Lista y creación

La lista muestra nombre, presupuesto, total de la combinación actual, diferencia/exceso, estado y fecha de edición. Crear plan solicita nombre y presupuesto; usar la moneda por defecto de la app. No ofrecer selector de moneda en esta versión.

### 3.2 Detalle del plan

Dividir visualmente en:

1. **Resumen**: presupuesto, total seleccionado, disponible o exceso.
2. **Ítems**: productos/servicios considerados.
3. **Costos generales**: costos aplicables al plan completo, como pasajes o envío compartido.
4. **Escenarios guardados**: combinaciones con nombre para comparar.
5. **Acción de conversión**: preparar borradores de movimientos.

### 3.3 Ítems y cantidades

Cada ítem incluye nombre, notas opcionales, precio estimado por unidad y cantidad. Un control de selección marca si participa en el cálculo actual. Desmarcarlo lo excluye de totales, pero lo mantiene en la lista.

Los costos que aplican solo a un producto aparecen dentro de ese ítem. Los costos compartidos se agregan en el bloque de costos generales. Mostrar subtotales y explicar la fórmula si hay duda: precio unitario por cantidad, más costos aplicables.

### 3.4 Escenarios

Permitir guardar la combinación actual con un nombre (por ejemplo, “opción económica”) y volver a cargarla. Comparar escenarios mostrando total, diferencia con el presupuesto y qué ítems están incluidos. Guardar un escenario no duplica ni borra los ítems del plan.

### 3.5 Exceso de presupuesto

Si el total supera el presupuesto, mostrar el exceso en el resumen y permitir seguir editando o convertir. El aviso informa, no bloquea.

### 3.6 Convertir en borradores

Antes de crear movimientos, mostrar una revisión donde cada ítem seleccionado se asocia con una cuenta. Un ítem genera un movimiento borrador; una compra individual no se divide entre cuentas.

Los costos generales deben aparecer en la revisión y el usuario decide cómo registrarlos. Los borradores no deben cambiar saldos ni reportes hasta confirmarse. Al confirmar, ofrecer crear un grupo o asociar los movimientos a uno existente.

## 4. Seguimiento de precios

### 4.1 Lista de productos

Cada fila/tarjeta incluye nombre, precio más reciente, enlace a la tienda, fecha de observación y cambio porcentual frente a la observación anterior. Mostrar “sin historial previo” para la primera observación. Cualquier subida o bajada se muestra; no hay umbral mínimo.

Acciones: abrir historial, editar datos, registrar precio manual y agregar al plan. Las opciones de frecuencia iniciales son semanal y mensual.

### 4.2 Agregar producto

Formulario con nombre, URL, notas y frecuencia. Permitir guardar el producto con precio manual, aunque no se pueda leer el enlace. La primera observación debe guardar su origen y fecha.

### 4.3 Historial de producto

Mostrar las observaciones cronológicamente con precio, fecha y origen. En cada observación posterior, mostrar cambio porcentual respecto de la anterior. Un gráfico simple puede complementar la tabla, pero la tabla debe seguir siendo legible y accesible.

Si la lectura automática falla, mostrar el estado y la fecha del último intento; ofrecer reintentar y registrar manualmente. No presentar un precio antiguo como recién actualizado.

### 4.4 Actualizaciones y estado

La app verifica productos vencidos al abrir y vuelve a revisarlos mientras permanece abierta. Si estuvo cerrada, no se ejecutó una actualización puntual; al abrir, se procesa y se muestra la hora real de la nueva observación.

La interfaz debe distinguir:

- Actualizado recientemente.
- Actualización pendiente/vencida.
- Error de lectura.
- Precio ingresado manualmente.

No prometer que la revisión ocurrirá mientras la app esté cerrada.

### 4.5 Tarjeta del panel principal

Agregar una tarjeta compacta de cambios recientes con subidas y bajadas porcentuales desde la observación anterior. Cada fila enlaza al historial del producto. Si no hubo cambios o no hay productos seguidos, mostrar un estado vacío corto con enlace a Compras.

## 5. Estados, errores y accesibilidad

- Cada vista debe tener carga, estado vacío y error con acción de recuperación.
- Confirmar acciones destructivas y mostrar qué dato se conserva o elimina.
- Los avisos de presupuesto deben incluir cantidad y texto, no solo color.
- Usar los helpers existentes de formato de dinero, fechas y escape de HTML.
- Mantener comportamiento de modales, foco, Escape y backdrop conforme al controlador existente.
- No introducir `backdrop-filter` ni `backdrop-blur`.
- En errores de API, mostrar mensajes útiles sin exponer detalles internos.

## 6. Secuencia recomendada de interfaz

1. Implementar navegación y lista/detalle/CRUD de grupos.
2. Integrar creación de movimientos desde grupo y asociación desde movimientos.
3. Añadir estados vacíos, errores, confirmaciones y revisión visual de la etapa de grupos.
4. Construir planes, ítems, cantidades, costos y escenarios.
5. Implementar pantalla de revisión de borradores y conversión a grupo/movimientos.
6. Añadir productos, historial manual, porcentajes y tarjeta del panel.
7. Integrar lectura de enlaces y mostrar fallos sin perder la captura manual.
