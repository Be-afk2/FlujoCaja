// Módulo: registro, edición e historial de pagos.

// ==================== MODAL PAGO ====================

function actualizarAvisoMonedaPago() {
    const cuenta = cuentaPorId(deudasEl("selectCuentaPago")?.value);
    const deuda = deudasState.deudaObjetivoParaPago;
    const aviso = deudasEl("avisoMonedaPago");
    const distinta = cuenta && deuda && Number(cuenta.moneda_id) !== Number(deuda.moneda_id);
    aviso?.classList.toggle("hidden", !distinta);
}

function calcularRestantePago() {
    const deuda = deudasState.deudaObjetivoParaPago;
    if (!deuda) return;

    const monto = Number(deudasEl("inputMontoPago").value);
    const disponible = aNumero(deuda.pendiente) + (deudasState.pagoAEditar ? aNumero(deudasState.pagoAEditar.monto) : 0);
    const excede = Number.isFinite(monto) && monto > disponible + 1e-9;
    const cuentaSeleccionada = Boolean(deudasEl("selectCuentaPago")?.value);
    const valido = Number.isFinite(monto) && monto > 0 && !excede && cuentaSeleccionada;

    deudasEl("errorMontoPago")?.classList.toggle("hidden", !excede);
    deudasEl("avisoCancelacion")?.classList.toggle("hidden", !(valido && Math.abs(disponible - monto) < 1e-9));

    const restante = Math.max(0, disponible - (Number.isFinite(monto) ? monto : 0));
    const contexto = deudasEl("pagoContextoRestante");
    if (contexto) {
        if (excede) {
            contexto.textContent = "Monto excedido";
            contexto.className = "font-bold text-rose-400";
        } else {
            contexto.textContent = formatoMoneda(restante, deuda.moneda_id);
            contexto.className = "font-bold text-emerald-400";
        }
    }

    bloquearBoton(deudasEl("btnSubmitPago"), !valido);
}

async function abrirModalPago(deudaId, pagoId = null) {
    const deuda = buscarDeuda(deudaId);
    if (!deuda) {
        mostrarNotificacion("No se encontró la deuda seleccionada.", "error");
        return;
    }

    const pago = pagoId ? (deuda.pagos || []).find(item => Number(item.id) === Number(pagoId)) : null;
    if (pagoId && !pago) {
        mostrarNotificacion("No se encontró el abono seleccionado.", "error");
        return;
    }

    deudasState.deudaObjetivoParaPago = deuda;
    deudasState.pagoAEditar = pago;

    const tieneCuentas = deudasState.cuentas.length > 0;
    const cuentaSeleccionada = pago ? pago.cuenta_id : deudasState.cuentas[0]?.id;
    await cargarSelectorCuentas("selectCuentaPago", cuentaSeleccionada, deudasState.cuentas);

    const esCobrar = deuda.direccion === "cobrar";
    const titulo = deudasEl("modalPagoTitulo");
    titulo.innerHTML = pago
        ? '<i class="fa-solid fa-pen-to-square text-emerald-400"></i> <span>Editar Abono</span>'
        : esCobrar
            ? '<i class="fa-solid fa-arrow-down text-emerald-400"></i> <span>Registrar Cobro</span>'
            : '<i class="fa-solid fa-arrow-up text-rose-400"></i> <span>Registrar Pago</span>';

    deudasEl("pagoDeudaId").value = deuda.id;
    deudasEl("pagoEditId").value = pago ? pago.id : "";
    deudasEl("pagoContextoDeuda").textContent = deuda.descripcion || "Deuda sin descripción";
    deudasEl("pagoContextoPendiente").textContent = formatoMoneda(deuda.pendiente, deuda.moneda_id);
    deudasEl("inputMontoPago").value = pago ? pago.monto : "";
    deudasEl("inputFechaPago").value = pago ? fechaInput(pago.fecha) : fechaHoyISO();
    deudasEl("textareaNotaPago").value = pago?.descripcion || "";

    deudasEl("selectCuentaPago").disabled = !tieneCuentas;
    deudasEl("avisoSinCuentasPago")?.classList.toggle("hidden", tieneCuentas);
    deudasEl("btnSubmitPago").textContent = pago
        ? "Guardar cambios"
        : esCobrar ? "Registrar cobro" : "Registrar pago";

    actualizarAvisoMonedaPago();
    calcularRestantePago();
    abrirModal("modalPago");
}

async function guardarPago(event) {
    event.preventDefault();

    const deuda = deudasState.deudaObjetivoParaPago;
    if (!deuda) return;

    const monto = Number(deudasEl("inputMontoPago").value);
    const cuentaId = Number(deudasEl("selectCuentaPago").value);
    const fecha = deudasEl("inputFechaPago").value;
    const nota = deudasEl("textareaNotaPago").value.trim();
    const disponible = aNumero(deuda.pendiente) + (deudasState.pagoAEditar ? aNumero(deudasState.pagoAEditar.monto) : 0);

    if (!Number.isFinite(monto) || monto <= 0) {
        mostrarNotificacion("Ingresá un monto mayor a 0.", "warning");
        return;
    }
    if (monto > disponible + 1e-9) {
        mostrarNotificacion("El monto no puede superar el pendiente de la deuda.", "error");
        return;
    }
    if (!cuentaId) {
        mostrarNotificacion("Seleccioná una cuenta para registrar el movimiento.", "warning");
        return;
    }

    const boton = deudasEl("btnSubmitPago");
    const textoOriginal = boton?.textContent || "Guardar";
    bloquearBoton(boton, true, "Guardando...");

    try {
        const payload = {
            monto,
            cuenta_id: cuentaId,
            fecha: fecha ? fechaParaAPI(fecha) : null,
            descripcion: nota,
        };

        let respuesta;
        if (deudasState.pagoAEditar) {
            respuesta = await putRequest(`deudas/${deuda.id}/pagos/${deudasState.pagoAEditar.id}`, payload);
            mostrarNotificacion("Abono actualizado.");
        } else {
            respuesta = await post(`deudas/${deuda.id}/pagos`, payload);
            mostrarNotificacion(
                deuda.direccion === "cobrar"
                    ? `Cobro de ${formatoMoneda(monto, deuda.moneda_id)} registrado.`
                    : `Pago de ${formatoMoneda(monto, deuda.moneda_id)} registrado.`
            );
        }

        if (respuesta?.moneda_distinta) {
            mostrarNotificacion("La cuenta usa una moneda distinta. No se aplicó conversión.", "warning");
        }

        cerrarModal("modalPago");
        await recargarTodo();
    } catch (error) {
        mostrarNotificacion(error.message || "No se pudo registrar el abono", "error");
    } finally {
        bloquearBoton(boton, false, textoOriginal);
    }
}

function abrirEliminarPago(deudaId, pagoId) {
    const deuda = buscarDeuda(deudaId);
    const pago = deuda ? (deuda.pagos || []).find(item => Number(item.id) === Number(pagoId)) : null;
    if (!deuda || !pago) return;

    deudasState.pagoParaEliminar = { deuda, pago };
    const cuenta = cuentaPorId(pago.cuenta_id);
    deudasEl("detallePagoEliminar").innerHTML = `
        Monto: <strong>${formatoMoneda(pago.monto, deuda.moneda_id)}</strong> ·
        Fecha: ${fechaLegible(pago.fecha)} ·
        Cuenta: ${escaparHtml(cuenta?.nombre || `Cuenta ${pago.cuenta_id}`)}`;

    abrirModal("modalEliminarPago");
}

async function confirmarEliminarPago() {
    const objetivo = deudasState.pagoParaEliminar;
    if (!objetivo) return;

    const boton = deudasEl("btnConfirmarEliminarPago");
    bloquearBoton(boton, true, "Eliminando...");

    try {
        await deleteRequest(`deudas/${objetivo.deuda.id}/pagos/${objetivo.pago.id}`);
        mostrarNotificacion("Pago eliminado y saldo restaurado.");
        cerrarModal("modalEliminarPago");
        deudasState.pagoParaEliminar = null;
        await recargarTodo();
    } catch (error) {
        mostrarNotificacion(error.message || "No se pudo eliminar el pago", "error");
    } finally {
        bloquearBoton(boton, false, "Eliminar pago");
    }
}
