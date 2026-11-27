// Módulo: cancelaciones y confirmaciones de borrado.

// ==================== CONFIRMACIONES ====================

function dmAbrirConfirmarCancelar() {
    const deuda = dmState.detalle;
    if (!deuda) return;
    dmState.deudaParaCancelar = deuda.id;
    dmEl("dmCancelarInfo").textContent = `${deuda.descripcion || "Deuda mensual"} · ${dmImporte(deuda.pendiente, deuda.moneda_id)} pendiente`;
    dmAbrirModal("dmModalCancelar");
}

async function dmConfirmarCancelar() {
    const id = dmState.deudaParaCancelar;
    if (!id) return;
    const boton = dmEl("dmBtnConfirmarCancelar");
    dmBloquearBoton(boton, true, "Cancelando...");
    try {
        await post(`deudas-mensuales/${id}/cancelar`);
        mostrarNotificacion("Deuda mensual cancelada.");
        dmCerrarModal("dmModalCancelar");
        dmState.deudaParaCancelar = null;
        dmNotificarCambio();
        await dmCargarTodo();
    } catch (error) {
        mostrarNotificacion(error.message || "No se pudo cancelar la deuda", "error");
    } finally {
        dmRestaurarBoton(boton);
    }
}

function dmAbrirConfirmarEliminar() {
    const deuda = dmState.detalle;
    if (!deuda) return;
    dmState.deudaParaEliminar = deuda.id;
    dmEl("dmEliminarInfo").textContent = `${deuda.descripcion || "Deuda mensual"} · ${dmImporte(deuda.pendiente, deuda.moneda_id)} pendiente`;
    dmAbrirModal("dmModalEliminar");
}

async function dmConfirmarEliminar() {
    const id = dmState.deudaParaEliminar;
    if (!id) return;
    const boton = dmEl("dmBtnConfirmarEliminar");
    dmBloquearBoton(boton, true, "Eliminando...");

    try {
        await deleteRequest(`deudas-mensuales/${id}`);
        mostrarNotificacion("Deuda mensual eliminada.");
        dmCerrarModal("dmModalEliminar");
        dmState.deudaParaEliminar = null;
        dmState.seleccionadaId = null;
        dmState.detalle = null;
        const url = new URL(window.location.href);
        url.searchParams.delete("deuda");
        window.history.replaceState(null, "", url.toString());
        dmNotificarCambio();
        await dmCargarTodo();
    } catch (error) {
        mostrarNotificacion(error.message || "No se pudo eliminar la deuda", "error");
    } finally {
        dmRestaurarBoton(boton);
    }
}

function dmAbrirConfirmarEliminarPago(cuotaId, pagoId) {
    const cuota = (dmState.detalle?.cuotas || []).find(item => Number(item.id) === Number(cuotaId));
    const pago = cuota?.pagos?.find(item => Number(item.id) === Number(pagoId));
    if (!cuota || !pago) return;
    dmState.pagoParaEliminar = { cuotaId, pagoId };
    dmEl("dmEliminarPagoInfo").textContent = `${dmFechaLegible(pago.fecha)} · ${dmImporte(pago.monto, dmState.detalle.moneda_id)} · Cuota ${cuota.numero}`;
    dmAbrirModal("dmModalEliminarPago");
}

async function dmConfirmarEliminarPago() {
    const objetivo = dmState.pagoParaEliminar;
    if (!objetivo) return;
    const boton = dmEl("dmBtnConfirmarEliminarPago");
    dmBloquearBoton(boton, true, "Eliminando...");
    try {
        await deleteRequest(`deudas-mensuales/cuotas/${objetivo.cuotaId}/pagos/${objetivo.pagoId}`);
        mostrarNotificacion("Pago eliminado.");
        dmCerrarModal("dmModalEliminarPago");
        dmState.pagoParaEliminar = null;
        dmNotificarCambio();
        await dmCargarTodo();
    } catch (error) {
        mostrarNotificacion(error.message || "No se pudo eliminar el pago", "error");
    } finally {
        dmRestaurarBoton(boton);
    }
}
