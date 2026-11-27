// Módulo: formularios y confirmaciones de entidades y deudas.

// ==================== MODAL ENTIDAD ====================

function abrirModalEntidad(editar = false) {
    const entidad = editar ? deudasState.entidad : null;
    if (editar && !entidad) return;

    deudasEl("errorNombreEntidad")?.classList.add("hidden");
    deudasEl("entidadEditId").value = entidad ? entidad.id : "";
    deudasEl("inputNombreEntidad").value = entidad?.nombre || "";
    deudasEl("selectTipoEntidad").value = entidad?.tipo || "persona";
    deudasEl("textareaDescripcionEntidad").value = entidad?.descripcion || "";
    deudasEl("modalEntidadTitulo").innerHTML = entidad
        ? '<i class="fa-solid fa-pen-to-square text-emerald-400"></i> <span>Editar Entidad</span>'
        : '<i class="fa-solid fa-user-plus text-emerald-400"></i> <span>Nueva Entidad</span>';

    abrirModal("modalEntidad");
}

async function guardarEntidad(event) {
    event.preventDefault();

    const id = deudasEl("entidadEditId").value;
    const nombre = deudasEl("inputNombreEntidad").value.trim();
    const tipo = deudasEl("selectTipoEntidad").value;
    const descripcion = deudasEl("textareaDescripcionEntidad").value.trim();

    if (!nombre) {
        deudasEl("errorNombreEntidad")?.classList.remove("hidden");
        deudasEl("inputNombreEntidad")?.focus();
        return;
    }

    const boton = deudasEl("btnGuardarEntidad");
    const textoOriginal = boton?.textContent || "Guardar entidad";
    bloquearBoton(boton, true, "Guardando...");

    try {
        if (id) {
            await putRequest(`entidades/${id}`, { nombre, tipo, descripcion });
            mostrarNotificacion(`Entidad "${nombre}" actualizada.`);
        } else {
            const creada = await post("entidades/", { nombre, tipo, descripcion });
            deudasState.entidadSeleccionadaId = creada.id;
            mostrarNotificacion(`Entidad "${nombre}" creada.`);
        }
        cerrarModal("modalEntidad");
        await recargarTodo();
    } catch (error) {
        mostrarNotificacion(error.message || "No se pudo guardar la entidad", "error");
    } finally {
        bloquearBoton(boton, false, textoOriginal);
    }
}

// ==================== MODAL DEUDA ====================

function poblarSelectEntidadesDeuda(seleccionadaId) {
    const select = deudasEl("selectEntidadDeuda");
    if (!select) return;

    if (deudasState.entidades.length === 0) {
        select.innerHTML = '<option value="">Sin entidades</option>';
        select.disabled = true;
        return;
    }

    select.disabled = false;
    select.innerHTML = deudasState.entidades
        .map(entidad => `<option value="${entidad.id}">${escaparHtml(entidad.nombre)} (${tipoEntidadLabel(entidad.tipo).toLowerCase()})</option>`)
        .join("");

    if (seleccionadaId != null) select.value = String(seleccionadaId);
}

function setDireccionDeuda(direccion) {
    deudasEl("inputDireccionDeuda").value = direccion;
    const botonCobrar = deudasEl("btnDirCobrar");
    const botonPagar = deudasEl("btnDirPagar");

    if (direccion === "cobrar") {
        botonCobrar.className = "py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 text-emerald-400 bg-emerald-500/10 border border-emerald-500/40 transition-all";
        botonPagar.className = "py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 text-slate-400 hover:text-slate-200 transition-all";
    } else {
        botonPagar.className = "py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 text-rose-400 bg-rose-500/10 border border-rose-500/40 transition-all";
        botonCobrar.className = "py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 text-slate-400 hover:text-slate-200 transition-all";
    }

    actualizarExplicacionMovimiento();
}

function actualizarExplicacionMovimiento() {
    const direccion = deudasEl("inputDireccionDeuda").value;
    const texto = deudasEl("textoMovimientoDinamico");
    const selectCuenta = deudasEl("selectCuentaInicial");
    const selectMoneda = deudasEl("selectMonedaDeuda");
    const cuenta = cuentaPorId(selectCuenta?.value);
    const advertencia = deudasEl("advertenciaMonedaCuenta");

    if (texto) {
        if (direccion === "cobrar") {
            texto.className = "p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-center gap-2";
            texto.innerHTML = '<i class="fa-solid fa-arrow-up text-xs"></i> <span>El dinero sale de tu cuenta hacia la entidad.</span>';
        } else {
            texto.className = "p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center gap-2";
            texto.innerHTML = '<i class="fa-solid fa-arrow-down text-xs"></i> <span>El dinero entra a tu cuenta desde la entidad.</span>';
        }
    }

    const monedaDeuda = Number(selectMoneda?.value);
    const monedaDistinta = cuenta && monedaDeuda && Number(cuenta.moneda_id) !== monedaDeuda;
    advertencia?.classList.toggle("hidden", !monedaDistinta);
}

async function abrirModalDeuda(deudaId = null) {
    if (deudasState.entidades.length === 0) {
        mostrarNotificacion("Primero creá una entidad para registrar deudas.", "warning");
        abrirModalEntidad(false);
        return;
    }

    const deuda = deudaId ? buscarDeuda(deudaId) : null;
    if (deudaId && !deuda) {
        mostrarNotificacion("No se encontró la deuda seleccionada.", "error");
        return;
    }

    const tieneCuentas = deudasState.cuentas.length > 0;
    const esEdicion = Boolean(deuda);
    const titulo = deudasEl("modalDeudaTitulo");
    const botonSubmit = deudasEl("btnSubmitDeuda");
    const check = deudasEl("checkMovimientoInicial");
    const contenedorCuenta = deudasEl("contenedorCuentaInicial");
    const avisoSinCuentas = deudasEl("avisoSinCuentasInicial");
    const avisoBloqueo = deudasEl("avisoEdicionBloqueada");
    const bloqueMovimiento = deudasEl("bloqueMovimientoInicial");
    const inputMonto = deudasEl("inputMontoDeuda");
    const selectMoneda = deudasEl("selectMonedaDeuda");

    deudasEl("errorMontoDeuda")?.classList.add("hidden");
    poblarSelectEntidadesDeuda(esEdicion ? deuda.entidad_id : deudasState.entidadSeleccionadaId);

    if (esEdicion) {
        titulo.innerHTML = '<i class="fa-solid fa-pen-to-square text-emerald-400"></i> <span>Editar Deuda</span>';
        deudasEl("deudaEditId").value = deuda.id;
        deudasEl("selectEntidadDeuda").disabled = true;
        setDireccionDeuda(deuda.direccion);
        inputMonto.value = deuda.monto_original;
        await cargarSelectorMonedas("selectMonedaDeuda", deuda.moneda_id, deudasState.monedas);
        deudasEl("inputFechaDeuda").value = fechaInput(deuda.fecha) || fechaHoyISO();
        deudasEl("inputVencimientoDeuda").value = fechaInput(deuda.vencimiento);
        deudasEl("textareaDescripcionDeuda").value = deuda.descripcion || "";

        const tienePagos = (deuda.pagos || []).length > 0;
        inputMonto.disabled = tienePagos;
        selectMoneda.disabled = tienePagos;
        deudasEl("btnDirCobrar").disabled = tienePagos;
        deudasEl("btnDirPagar").disabled = tienePagos;
        avisoBloqueo?.classList.toggle("hidden", !tienePagos);
        bloqueMovimiento?.classList.add("hidden");
        botonSubmit.textContent = "Guardar cambios";
    } else {
        titulo.innerHTML = '<i class="fa-solid fa-file-invoice-dollar text-emerald-400"></i> <span>Nueva Deuda</span>';
        deudasEl("deudaEditId").value = "";
        deudasEl("selectEntidadDeuda").disabled = false;
        setDireccionDeuda("cobrar");
        inputMonto.value = "";
        inputMonto.disabled = false;
        const monedaInicial = deudasState.filtroMoneda === "todas"
            ? (deudasState.monedas[0]?.id || null)
            : Number(deudasState.filtroMoneda);
        await cargarSelectorMonedas("selectMonedaDeuda", monedaInicial, deudasState.monedas);
        selectMoneda.disabled = false;
        deudasEl("btnDirCobrar").disabled = false;
        deudasEl("btnDirPagar").disabled = false;
        deudasEl("inputFechaDeuda").value = fechaHoyISO();
        deudasEl("inputVencimientoDeuda").value = "";
        deudasEl("textareaDescripcionDeuda").value = "";

        await cargarSelectorCuentas("selectCuentaInicial", null, deudasState.cuentas);
        check.disabled = !tieneCuentas;
        deudasEl("selectCuentaInicial").disabled = !tieneCuentas;
        avisoSinCuentas?.classList.toggle("hidden", tieneCuentas);
        contenedorCuenta.classList.toggle("hidden", !tieneCuentas);
        check.checked = tieneCuentas;
        if (tieneCuentas) contenedorCuenta.classList.remove("hidden");

        avisoBloqueo?.classList.add("hidden");
        bloqueMovimiento?.classList.remove("hidden");
        botonSubmit.textContent = "Crear deuda";
    }

    actualizarExplicacionMovimiento();
    abrirModal("modalDeuda");
}

async function guardarDeuda(event) {
    event.preventDefault();

    const deudaId = deudasEl("deudaEditId").value ? Number(deudasEl("deudaEditId").value) : null;
    const deudaExistente = deudaId ? buscarDeuda(deudaId) : null;
    const tienePagos = Boolean(deudaExistente && (deudaExistente.pagos || []).length > 0);
    const entidadId = deudaId
        ? deudaExistente?.entidad_id
        : Number(deudasEl("selectEntidadDeuda").value);
    const direccion = deudasEl("inputDireccionDeuda").value;
    const monto = Number(deudasEl("inputMontoDeuda").value);
    const monedaId = Number(deudasEl("selectMonedaDeuda").value);
    const fecha = deudasEl("inputFechaDeuda").value;
    const vencimiento = deudasEl("inputVencimientoDeuda").value;
    const descripcion = deudasEl("textareaDescripcionDeuda").value.trim();

    if (!entidadId) {
        mostrarNotificacion("Seleccioná una entidad.", "warning");
        return;
    }
    if (!Number.isFinite(monto) || monto <= 0) {
        deudasEl("errorMontoDeuda")?.classList.remove("hidden");
        deudasEl("inputMontoDeuda")?.focus();
        return;
    }
    if (!monedaId) {
        mostrarNotificacion("Seleccioná una moneda.", "warning");
        return;
    }

    const boton = deudasEl("btnSubmitDeuda");
    const textoOriginal = boton?.textContent || "Guardar";
    bloquearBoton(boton, true, "Guardando...");

    try {
        if (deudaId) {
            const payload = {
                descripcion,
                fecha: fecha ? fechaParaAPI(fecha) : null,
                vencimiento: vencimiento ? fechaParaAPI(vencimiento) : null,
            };
            if (!tienePagos) {
                payload.monto_original = monto;
                payload.moneda_id = monedaId;
                payload.direccion = direccion;
            }
            await putRequest(`deudas/${deudaId}`, payload);
            mostrarNotificacion("Deuda actualizada.");
        } else {
            const check = deudasEl("checkMovimientoInicial");
            const cuentaId = check.checked ? Number(deudasEl("selectCuentaInicial").value) : null;
            if (check.checked && !cuentaId) {
                mostrarNotificacion("Seleccioná la cuenta para el movimiento inicial.", "warning");
                return;
            }

            const payload = {
                entidad_id: entidadId,
                direccion,
                monto_original: monto,
                moneda_id: monedaId,
                descripcion,
                fecha: fecha ? fechaParaAPI(fecha) : null,
                vencimiento: vencimiento ? fechaParaAPI(vencimiento) : null,
                cuenta_inicial_id: cuentaId,
            };
            await post("deudas/", payload);
            mostrarNotificacion(`Deuda de ${formatoMoneda(monto, monedaId)} registrada.`);
        }

        cerrarModal("modalDeuda");
        deudasState.entidadSeleccionadaId = entidadId;
        await recargarTodo();
    } catch (error) {
        mostrarNotificacion(error.message || "No se pudo guardar la deuda", "error");
    } finally {
        bloquearBoton(boton, false, textoOriginal);
    }
}

// ==================== ELIMINACIONES ====================

function abrirEliminarEntidad() {
    const entidad = deudasState.entidad;
    if (!entidad) return;

    deudasState.entidadParaEliminar = entidad;
    const tieneDeudas = (entidad.deudas || []).length > 0;
    deudasEl("eliminarEntidadBloqueado")?.classList.toggle("hidden", !tieneDeudas);
    deudasEl("eliminarEntidadPermitido")?.classList.toggle("hidden", tieneDeudas);
    deudasEl("nombreEntidadBloqueada").textContent = entidad.nombre;
    deudasEl("nombreEntidadAEliminar").textContent = entidad.nombre;

    abrirModal("modalEliminarEntidad");
}

async function confirmarEliminarEntidad() {
    const entidad = deudasState.entidadParaEliminar;
    if (!entidad) return;

    const boton = deudasEl("btnConfirmarEliminarEntidad");
    bloquearBoton(boton, true, "Eliminando...");

    try {
        await deleteRequest(`entidades/${entidad.id}`);
        mostrarNotificacion(`Entidad "${entidad.nombre}" eliminada.`);
        cerrarModal("modalEliminarEntidad");
        deudasState.entidadSeleccionadaId = null;
        deudasState.entidad = null;
        deudasState.entidadParaEliminar = null;
        await recargarTodo();
    } catch (error) {
        mostrarNotificacion(error.message || "No se pudo eliminar la entidad", "error");
    } finally {
        bloquearBoton(boton, false, "Eliminar");
    }
}

function abrirEliminarDeuda(deudaId) {
    const deuda = buscarDeuda(deudaId);
    if (!deuda) return;

    deudasState.deudaParaEliminar = deuda;
    deudasEl("detalleDeudaEliminar").innerHTML = `
        <strong>${escaparHtml(deuda.descripcion || "Deuda sin descripción")}</strong> ·
        Original: ${formatoMoneda(deuda.monto_original, deuda.moneda_id)} ·
        Pendiente: ${formatoMoneda(deuda.pendiente, deuda.moneda_id)}`;

    abrirModal("modalEliminarDeuda");
}

async function confirmarEliminarDeuda() {
    const deuda = deudasState.deudaParaEliminar;
    if (!deuda) return;

    const boton = deudasEl("btnConfirmarEliminarDeuda");
    bloquearBoton(boton, true, "Eliminando...");

    try {
        await deleteRequest(`deudas/${deuda.id}`);
        mostrarNotificacion("Deuda eliminada y saldos revertidos.");
        cerrarModal("modalEliminarDeuda");
        deudasState.deudaParaEliminar = null;
        deudasState.historialAbierto.delete(Number(deuda.id));
        await recargarTodo();
    } catch (error) {
        mostrarNotificacion(error.message || "No se pudo eliminar la deuda", "error");
    } finally {
        bloquearBoton(boton, false, "Eliminar deuda");
    }
}
