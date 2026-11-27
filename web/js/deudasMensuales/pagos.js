// Módulo: pago de cuota y pago en bloque.

// ==================== MODAL PAGO ====================

async function dmAbrirModalPago(cuotaId, pagoId = null) {
    const cuota = (dmState.detalle?.cuotas || []).find(item => Number(item.id) === Number(cuotaId));
    if (!cuota) {
        mostrarNotificacion("No se encontró la cuota seleccionada.", "error");
        return;
    }

    const pago = pagoId
        ? (cuota.pagos || []).find(item => Number(item.id) === Number(pagoId))
        : null;

    dmState.cuotaObjetivo = cuota;
    dmState.pagoEditando = pago;

    dmEl("dmErrorPago").classList.add("hidden");
    dmEl("dmPagoCuotaId").value = cuota.id;
    dmEl("dmPagoPagoId").value = pago?.id || "";
    dmEl("dmModalPagoTitulo").textContent = pago ? "Editar pago" : "Pagar cuota";
    dmEl("dmModalPagoSub").textContent = pago ? "Modificar el pago registrado" : "Registrar salida de dinero";
    dmEl("dmPagoInfo").innerHTML = `<i class="fa-solid fa-circle-info text-slate-500 mr-1"></i>
        ${escaparHtml(dmState.detalle.descripcion || "Deuda mensual")} · Cuota ${cuota.numero} (${dmPeriodo(cuota)})
        · Vence ${dmFechaLegible(cuota.fecha_limite)} · ${dmImporte(cuota.monto, dmState.detalle.moneda_id)}`;
    dmEl("dmPagoMonto").value = pago?.monto ?? cuota.monto;
    dmEl("dmPagoFecha").value = dmFechaInput(pago?.fecha) || dmHoyISO();
    dmEl("dmPagoDescripcion").value = pago?.descripcion || "";
    dmEl("dmBtnPagar").textContent = pago ? "Guardar cambios" : "Confirmar pago";

    const predeterminada = pago?.cuenta_id
        || dmState.detalle.cuenta_pago_default_id
        || dmState.cuentas[0]?.id
        || null;
    await cargarSelectorCuentas("dmPagoCuenta", predeterminada, dmState.cuentas);

    dmAbrirModal("dmModalPago");
}

async function dmGuardarPago(event) {
    event.preventDefault();

    const cuota = dmState.cuotaObjetivo;
    if (!cuota) return;

    const pagoId = dmEl("dmPagoPagoId").value ? Number(dmEl("dmPagoPagoId").value) : null;
    const monto = Number(dmEl("dmPagoMonto").value);
    const cuentaId = Number(dmEl("dmPagoCuenta").value);
    const fecha = dmEl("dmPagoFecha").value;
    const descripcion = dmEl("dmPagoDescripcion").value.trim();

    const error = mensaje => {
        const el = dmEl("dmErrorPago");
        el.textContent = mensaje;
        el.classList.remove("hidden");
        mostrarNotificacion(mensaje, "warning");
    };

    if (!(monto > 0)) return error("El monto debe ser mayor que cero.");
    if (Math.abs(monto - dmNum(cuota.monto)) > 1e-6) {
        return error(`El pago debe coincidir con el monto de la cuota (${dmImporte(cuota.monto, dmState.detalle.moneda_id)}).`);
    }
    if (!cuentaId) return error("Seleccioná una cuenta.");

    const payload = {
        monto,
        cuenta_id: cuentaId,
        fecha: fechaParaAPI(fecha),
        descripcion: descripcion || null,
    };

    const boton = dmEl("dmBtnPagar");
    dmBloquearBoton(boton, true, "Guardando...");

    try {
        if (pagoId) {
            await putRequest(`deudas-mensuales/cuotas/${cuota.id}/pagos/${pagoId}`, payload);
            mostrarNotificacion("Pago actualizado.");
        } else {
            await post(`deudas-mensuales/cuotas/${cuota.id}/pagar`, payload);
            mostrarNotificacion("Cuota pagada.");
        }
        dmCerrarModal("dmModalPago");
        dmNotificarCambio();
        await dmCargarTodo();
    } catch (err) {
        mostrarNotificacion(err.message || "No se pudo registrar el pago", "error");
    } finally {
        dmRestaurarBoton(boton);
        dmEl("dmBtnPagar").textContent = pagoId ? "Guardar cambios" : "Confirmar pago";
    }
}

// ==================== PAGO EN BLOQUE ====================

function dmActualizarTotalLote() {
    const checks = [...dmEl("dmListaLote").querySelectorAll("input[type=checkbox]:checked")];
    const items = dmState.loteItems.filter(item => checks.some(check => Number(check.dataset.cuotaId) === Number(item.cuota_id)));
    const total = items.reduce((suma, item) => suma + dmNum(item.monto), 0);
    const monedas = new Set(items.map(item => Number(item.moneda_id)));
    const monedaId = monedas.size === 1 ? [...monedas][0] : null;
    dmEl("dmLoteTotal").textContent = monedaId
        ? dmImporte(total, monedaId)
        : `Σ ${dmFormatearNumero(total)}`;
    dmEl("dmBtnPagarLote").disabled = items.length === 0;
    dmEl("dmBtnPagarLote").classList.toggle("opacity-50", items.length === 0);
}

async function dmAbrirModalLote(deudaId = null) {
    dmState.loteDeudaId = deudaId ? Number(deudaId) : null;
    dmEl("dmModalLoteTitulo").textContent = dmState.loteDeudaId ? "Pagar atrasadas de esta deuda" : "Pagar cuotas atrasadas";
    dmEl("dmListaLote").innerHTML = '<p class="text-xs text-slate-500 py-3">Cargando cuotas vencidas...</p>';
    dmEl("dmLoteVacio").classList.add("hidden");
    dmEl("dmLoteFecha").value = dmHoyISO();
    dmEl("dmLoteDescripcion").value = "";
    dmEl("dmLoteCuenta").value = dmState.cuentas[0]?.id ? String(dmState.cuentas[0].id) : "";
    dmState.loteItems = [];
    dmEl("dmLoteTotal").textContent = "—";
    dmAbrirModal("dmModalLote");

    try {
        const moneda = dmState.filtros.moneda !== "todas" ? `&moneda_id=${encodeURIComponent(dmState.filtros.moneda)}` : "";
        const items = await get(`deudas-mensuales/proximas?dias=0${moneda}`);
        dmState.loteItems = (Array.isArray(items) ? items : []).filter(item =>
            item.vencida
            && (!dmState.loteDeudaId || Number(item.deuda_mensual_id) === dmState.loteDeudaId)
        );

        if (dmState.loteItems.length === 0) {
            dmEl("dmListaLote").innerHTML = "";
            dmEl("dmLoteVacio").classList.remove("hidden");
            dmEl("dmBtnPagarLote").disabled = true;
            return;
        }

        dmEl("dmLoteVacio").classList.add("hidden");
        dmEl("dmListaLote").innerHTML = dmState.loteItems.map(item => `
            <label class="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 cursor-pointer">
                <div class="flex items-center gap-3 min-w-0">
                    <input type="checkbox" checked data-cuota-id="${item.cuota_id}"
                        class="w-4 h-4 rounded text-emerald-500 bg-slate-900 border-slate-700 focus:ring-0 cursor-pointer" />
                    <div class="min-w-0">
                        <p class="text-sm font-semibold text-white truncate">${escaparHtml(item.descripcion || "Deuda mensual")}</p>
                        <p class="text-[11px] text-rose-400">Cuota ${item.numero} · ${dmPeriodo(item)} · ${dmDiasTexto(item.fecha_limite)}</p>
                    </div>
                </div>
                <span class="text-sm font-bold text-white flex-shrink-0">${dmImporte(item.monto, item.moneda_id)}</span>
            </label>`).join("");

        dmActualizarTotalLote();
    } catch (error) {
        dmEl("dmListaLote").innerHTML = "";
        dmEl("dmLoteVacio").classList.remove("hidden");
        mostrarNotificacion(error.message || "No se pudieron cargar las cuotas vencidas", "error");
    }
}

async function dmPagarLote() {
    const checks = [...dmEl("dmListaLote").querySelectorAll("input[type=checkbox]:checked")];
    const cuotaIds = checks.map(check => Number(check.dataset.cuotaId));
    const cuentaId = Number(dmEl("dmLoteCuenta").value);
    const fecha = dmEl("dmLoteFecha").value;
    const descripcion = dmEl("dmLoteDescripcion").value.trim();

    if (cuotaIds.length === 0) {
        mostrarNotificacion("Seleccioná al menos una cuota vencida.", "warning");
        return;
    }
    if (!cuentaId) {
        mostrarNotificacion("Seleccioná la cuenta de pago.", "warning");
        return;
    }

    const boton = dmEl("dmBtnPagarLote");
    dmBloquearBoton(boton, true, "Pagando...");

    try {
        await post("deudas-mensuales/pagar-lote", {
            cuota_ids: cuotaIds,
            cuenta_id: cuentaId,
            fecha: fechaParaAPI(fecha),
            descripcion: descripcion || null,
        });
        mostrarNotificacion(`${cuotaIds.length} ${cuotaIds.length === 1 ? "cuota pagada" : "cuotas pagadas"}.`);
        dmCerrarModal("dmModalLote");
        dmNotificarCambio();
        await dmCargarTodo();
    } catch (error) {
        mostrarNotificacion(error.message || "No se pudieron pagar las cuotas", "error");
    } finally {
        dmRestaurarBoton(boton);
    }
}
