// Módulo: formulario de deuda mensual.

// ==================== MODAL DEUDA ====================

function dmSetModoFormulario(modo) {
    dmEl("dmModoForm").value = modo;
    const esPlan = modo === "cuotas";

    dmEl("dmCampoMontoCuota").classList.toggle("hidden", esPlan);
    dmEl("dmCamposPlan").classList.toggle("hidden", !esPlan);

    const activo = "py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all text-emerald-400 bg-emerald-500/10 border border-emerald-500/40";
    const inactivo = "py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all text-slate-400 hover:text-slate-200";
    dmEl("dmTabRecurrente").className = esPlan ? inactivo : activo;
    dmEl("dmTabPlan").className = esPlan ? activo : inactivo;
}

function dmHabilitarCamposEstructura(habilitado) {
    ["dmFechaInicio", "dmMontoTotal", "dmCuotasTotales", "dmTabRecurrente", "dmTabPlan"].forEach(id => {
        const el = dmEl(id);
        if (el) el.disabled = !habilitado;
    });
    dmEl("dmAvisoEstructura").classList.toggle("hidden", habilitado);
}

async function dmAbrirModalDeuda(deudaId = null) {
    const deuda = deudaId
        ? dmState.deudas.find(item => Number(item.id) === Number(deudaId))
            || (Number(dmState.detalle?.id) === Number(deudaId) ? dmState.detalle : null)
        : null;

    if (deudaId && !deuda) {
        mostrarNotificacion("No se encontró la deuda seleccionada.", "error");
        return;
    }

    dmState.deudaEditando = deuda;
    dmEl("dmErrorDeuda").classList.add("hidden");
    dmEl("dmAvisoEstructura").classList.add("hidden");
    dmEl("dmMoneda").disabled = false;
    dmEl("dmCampoMontoCuota").querySelector("input").disabled = false;
    dmHabilitarCamposEstructura(true);
    dmEl("dmBtnGuardarDeuda").textContent = deuda ? "Guardar cambios" : "Crear deuda";
    dmEl("dmModalDeudaTitulo").innerHTML = deuda
        ? '<i class="fa-solid fa-pen-to-square text-emerald-400"></i><span>Editar deuda mensual</span>'
        : '<i class="fa-solid fa-hand-holding-dollar text-emerald-400"></i><span>Nueva deuda mensual</span>';

    if (!deuda) {
        dmEl("dmDeudaId").value = "";
        dmEl("dmDescripcion").value = "";
        dmEl("dmTipo").value = dmState.filtros.tipo !== "todas" ? dmState.filtros.tipo : (dmState.tipos[0]?.id || "");
        dmEl("dmEntidad").value = dmState.entidadInicial ? String(dmState.entidadInicial) : "";
        dmEl("dmMoneda").value = dmState.filtros.moneda !== "todas"
            ? dmState.filtros.moneda
            : (dmState.monedas[0]?.id || "");
        dmEl("dmFechaInicio").value = dmHoyISO();
        dmEl("dmDiaAparicion").value = "1";
        dmEl("dmDiaLimite").value = "5";
        dmEl("dmMontoCuota").value = "";
        dmEl("dmMontoTotal").value = "";
        dmEl("dmCuotasTotales").value = "6";
        dmEl("dmCuentaDefault").value = "";
        dmSetModoFormulario("recurrente");

        const tipoId = dmEl("dmTipo").value;
        if (tipoId) await cargarSubtipos("dmSubtipo", tipoId, null);
        else dmEl("dmSubtipo").innerHTML = '<option value="">Sin subtipo</option>';
    } else {
        dmEl("dmDeudaId").value = deuda.id;
        dmEl("dmDescripcion").value = deuda.descripcion || "";
        dmEl("dmTipo").value = deuda.tipo_id;
        await cargarSubtipos("dmSubtipo", deuda.tipo_id, deuda.subtipo_id);
        dmEl("dmEntidad").value = deuda.entidad_id ? String(deuda.entidad_id) : "";
        dmEl("dmMoneda").value = String(deuda.moneda_id);
        dmEl("dmMoneda").disabled = true;
        dmEl("dmFechaInicio").value = dmFechaInput(deuda.fecha_inicio);
        dmEl("dmDiaAparicion").value = deuda.dia_aparicion;
        dmEl("dmDiaLimite").value = deuda.dia_limite;
        dmEl("dmMontoCuota").value = deuda.modalidad === "recurrente" ? deuda.monto_cuota : "";
        dmEl("dmMontoTotal").value = deuda.monto_total ?? "";
        dmEl("dmCuotasTotales").value = deuda.cuotas_totales ?? "";
        dmEl("dmCuentaDefault").value = deuda.cuenta_pago_default_id ? String(deuda.cuenta_pago_default_id) : "";
        dmSetModoFormulario(deuda.modalidad);

        const tienePagos = dmNum(deuda.pagado) > 0;
        dmHabilitarCamposEstructura(!tienePagos);
        if (deuda.modalidad === "cuotas") {
            dmEl("dmCampoMontoCuota").querySelector("input").disabled = true;
        }
    }

    dmAbrirModal("dmModalDeuda");
}

async function dmGuardarDeuda(event) {
    event.preventDefault();

    const id = dmEl("dmDeudaId").value ? Number(dmEl("dmDeudaId").value) : null;
    const modo = dmEl("dmModoForm").value;
    const descripcion = dmEl("dmDescripcion").value.trim();
    const tipoId = Number(dmEl("dmTipo").value);
    const subtipoId = dmEl("dmSubtipo").value ? Number(dmEl("dmSubtipo").value) : null;
    const entidadId = dmEl("dmEntidad").value ? Number(dmEl("dmEntidad").value) : null;
    const monedaId = Number(dmEl("dmMoneda").value);
    const fechaInicio = dmEl("dmFechaInicio").value;
    const diaAparicion = Number(dmEl("dmDiaAparicion").value);
    const diaLimite = Number(dmEl("dmDiaLimite").value);
    const cuentaDefault = dmEl("dmCuentaDefault").value ? Number(dmEl("dmCuentaDefault").value) : null;

    const error = mensaje => {
        const el = dmEl("dmErrorDeuda");
        el.textContent = mensaje;
        el.classList.remove("hidden");
        mostrarNotificacion(mensaje, "warning");
    };

    if (!descripcion) return error("Ingresá una descripción.");
    if (!tipoId) return error("Seleccioná una categoría.");
    if (!id && !monedaId) return error("Seleccioná una moneda.");
    if (!fechaInicio) return error("Indicá la fecha de inicio.");
    if (!(diaAparicion >= 1 && diaAparicion <= 31) || !(diaLimite >= 1 && diaLimite <= 31)) {
        return error("Los días deben estar entre 1 y 31.");
    }

    const payload = {
        descripcion,
        tipo_id: tipoId,
        dia_aparicion: diaAparicion,
        dia_limite: diaLimite,
        fecha_inicio: fechaParaAPI(fechaInicio),
    };

    if (entidadId) payload.entidad_id = entidadId;
    if (subtipoId) payload.subtipo_id = subtipoId;
    if (cuentaDefault) payload.cuenta_pago_default_id = cuentaDefault;

    if (!id) {
        payload.modalidad = modo;
        payload.moneda_id = monedaId;
    }

    if (modo === "cuotas") {
        const montoTotal = Number(dmEl("dmMontoTotal").value);
        const cuotasTotales = Number(dmEl("dmCuotasTotales").value);
        if (!(montoTotal > 0)) return error("El monto total del plan debe ser mayor que cero.");
        if (!(cuotasTotales >= 1)) return error("El plan debe tener al menos una cuota.");
        payload.monto_total = montoTotal;
        payload.cuotas_totales = cuotasTotales;
    } else {
        const montoCuota = Number(dmEl("dmMontoCuota").value);
        if (!(montoCuota > 0)) return error("El monto mensual debe ser mayor que cero.");
        payload.monto_cuota = montoCuota;
    }

    const boton = dmEl("dmBtnGuardarDeuda");
    dmBloquearBoton(boton, true, "Guardando...");

    try {
        if (id) {
            await putRequest(`deudas-mensuales/${id}`, payload);
            mostrarNotificacion("Deuda mensual actualizada.");
        } else {
            const creada = await post("deudas-mensuales/", payload);
            dmState.seleccionadaId = creada.id;
            mostrarNotificacion("Deuda mensual creada.");
        }
        dmCerrarModal("dmModalDeuda");
        dmState.entidadInicial = null;
        dmState.nuevaAlIniciar = false;
        dmNotificarCambio();
        await dmCargarTodo();
    } catch (err) {
        mostrarNotificacion(err.message || "No se pudo guardar la deuda mensual", "error");
    } finally {
        dmRestaurarBoton(boton);
    }
}
