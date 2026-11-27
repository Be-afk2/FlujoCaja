// Módulo: resumen, lista y detalle de entidades.

// ==================== RESUMEN GLOBAL ====================

function renderResumenGlobal() {
    const filtro = deudasState.filtroMoneda;
    const todas = filtro === "todas";
    const monedaId = todas ? null : Number(filtro);

    let aFavor = 0;
    let enContra = 0;
    let pendientesTotal = 0;

    deudasState.entidades.forEach(entidad => {
        pendientesTotal += aNumero(entidad.deudas_pendientes);
        (entidad.saldos || []).forEach(saldo => {
            if (!todas && Number(saldo.moneda_id) !== monedaId) return;
            aFavor += aNumero(saldo.a_favor);
            enContra += aNumero(saldo.en_contra);
        });
    });

    const neto = aFavor - enContra;
    const elAFavor = deudasEl("resumenAFavor");
    const elEnContra = deudasEl("resumenEnContra");
    const elNeto = deudasEl("resumenNeto");
    const elPendientes = deudasEl("resumenPendientes");
    const badgeNeto = deudasEl("badgeNetoIcon");

    if (elAFavor) {
        elAFavor.textContent = todas ? formatoAgregado(aFavor) : formatoMoneda(aFavor, monedaId);
        elAFavor.title = todas ? "Suma nominal de todas las monedas, sin conversión" : "";
    }
    if (elEnContra) {
        elEnContra.textContent = todas ? formatoAgregado(enContra) : formatoMoneda(enContra, monedaId);
        elEnContra.title = todas ? "Suma nominal de todas las monedas, sin conversión" : "";
    }
    if (elNeto) {
        const signo = neto > 0 ? "+" : neto < 0 ? "-" : "";
        elNeto.textContent = `${signo}${todas ? formatoAgregado(Math.abs(neto)) : formatoMoneda(Math.abs(neto), monedaId)}`;
        elNeto.title = todas ? "Suma nominal de todas las monedas, sin conversión" : "";
        elNeto.className = neto > 0
            ? "text-lg sm:text-2xl font-bold text-emerald-400 tracking-tight"
            : neto < 0
                ? "text-lg sm:text-2xl font-bold text-rose-400 tracking-tight"
                : "text-lg sm:text-2xl font-bold text-slate-200 tracking-tight";
    }
    if (badgeNeto) {
        badgeNeto.className = neto > 0
            ? "w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center text-sm border border-emerald-500/20"
            : neto < 0
                ? "w-8 h-8 rounded-lg bg-rose-500/10 text-rose-400 flex items-center justify-center text-sm border border-rose-500/20"
                : "w-8 h-8 rounded-lg bg-slate-700/60 text-slate-300 flex items-center justify-center text-sm border border-slate-700";
    }
    if (elPendientes) elPendientes.textContent = String(pendientesTotal);
}

// ==================== LISTA DE ENTIDADES ====================

function saldoEntidad(entidad) {
    const filtro = deudasState.filtroMoneda;
    if (filtro !== "todas") {
        const saldo = (entidad.saldos || []).find(item => Number(item.moneda_id) === Number(filtro));
        return {
            neto: aNumero(saldo?.neto),
            monedaId: Number(filtro),
            todas: false,
        };
    }

    return {
        neto: (entidad.saldos || []).reduce((total, saldo) => total + aNumero(saldo.neto), 0),
        monedaId: null,
        todas: true,
    };
}

function renderListaEntidades() {
    const contenedor = deudasEl("listaEntidades");
    const contador = deudasEl("contadorEntidades");
    if (!contenedor) return;

    const busqueda = deudasState.busquedaEntidad.trim().toLowerCase();
    const filtradas = deudasState.entidades.filter(entidad => {
        const coincideTexto = String(entidad.nombre || "").toLowerCase().includes(busqueda)
            || String(entidad.descripcion || "").toLowerCase().includes(busqueda);
        const coincideTipo = deudasState.filtroTipoEntidad === "todas"
            || entidad.tipo === deudasState.filtroTipoEntidad;
        return coincideTexto && coincideTipo;
    });

    if (contador) contador.textContent = String(filtradas.length);

    if (deudasState.entidades.length === 0) {
        contenedor.innerHTML = `
            <div class="text-center py-10 px-4 border border-dashed border-slate-800 rounded-xl bg-slate-950/40">
                <i class="fa-solid fa-user-group text-slate-600 text-3xl mb-2"></i>
                <p class="text-sm font-semibold text-slate-300">No hay entidades todavía</p>
                <p class="text-xs text-slate-500 mt-1 mb-3">Creá la primera para empezar a organizar deudas.</p>
                <button type="button" data-accion="nueva-entidad" class="px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold rounded-lg text-xs">
                    + Crear primera entidad
                </button>
            </div>`;
        return;
    }

    if (filtradas.length === 0) {
        contenedor.innerHTML = `
            <div class="text-center py-8 px-4 border border-slate-800 rounded-xl bg-slate-950/40">
                <i class="fa-solid fa-magnifying-glass text-slate-600 text-2xl mb-2"></i>
                <p class="text-xs font-semibold text-slate-300">No se encontraron entidades con ese filtro</p>
                <p class="text-[11px] text-slate-500 mt-1">Probá con otro término de búsqueda.</p>
            </div>`;
        return;
    }

    contenedor.innerHTML = filtradas.map(entidad => {
        const saldo = saldoEntidad(entidad);
        const pendientes = aNumero(entidad.deudas_pendientes);
        const seleccionada = Number(entidad.id) === Number(deudasState.entidadSeleccionadaId);
        const signo = saldo.neto > 0 ? "+" : saldo.neto < 0 ? "-" : "";
        const saldoClase = saldo.neto > 0 ? "text-emerald-400" : saldo.neto < 0 ? "text-rose-400" : "text-slate-400";
        const saldoTexto = saldo.todas
            ? formatoAgregado(Math.abs(saldo.neto))
            : formatoMoneda(Math.abs(saldo.neto), saldo.monedaId);
        const iconoTipo = entidad.tipo === "empresa" ? "fa-building" : entidad.tipo === "persona" ? "fa-user" : "fa-asterisk";
        const proximo = entidad.proximo_vencimiento ? fechaLegible(entidad.proximo_vencimiento) : null;

        return `
            <div data-entidad-id="${entidad.id}" class="p-3.5 rounded-xl border transition-all cursor-pointer ${
                seleccionada
                    ? "bg-emerald-500/5 border-emerald-500 shadow-md shadow-emerald-950/20"
                    : "bg-slate-950/60 border-slate-800 hover:border-slate-700 hover:bg-slate-950"
            }">
                <div class="flex items-start justify-between gap-3">
                    <div class="flex items-center gap-3 min-w-0">
                        <div class="w-10 h-10 rounded-xl ${
                            seleccionada
                                ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40"
                                : "bg-slate-800 text-slate-300 border border-slate-700"
                        } flex items-center justify-center font-bold text-sm flex-shrink-0">
                            ${escaparHtml(iniciales(entidad.nombre))}
                        </div>
                        <div class="min-w-0">
                            <h4 class="font-bold text-sm text-white truncate">${escaparHtml(entidad.nombre)}</h4>
                            <div class="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                                <span class="inline-flex items-center gap-1">
                                    <i class="fa-solid ${iconoTipo} text-[10px]"></i>
                                    ${tipoEntidadLabel(entidad.tipo)}
                                </span>
                                <span>•</span>
                                <span>${pendientes} ${pendientes === 1 ? "deuda" : "deudas"}</span>
                            </div>
                        </div>
                    </div>

                    <div class="text-right flex-shrink-0">
                        <div class="text-xs font-bold ${saldoClase}" title="${saldo.todas ? "Suma nominal de todas las monedas, sin conversión" : ""}">
                            ${signo}${saldoTexto}
                        </div>
                        ${proximo
                            ? `<div class="text-[10px] text-slate-500 mt-0.5" title="Próximo vencimiento">
                                   <i class="fa-regular fa-clock text-[9px]"></i> ${proximo}
                               </div>`
                            : `<div class="text-[10px] text-slate-600 mt-0.5">Al día</div>`}
                    </div>
                </div>
            </div>`;
    }).join("");
}

// ==================== DETALLE DE ENTIDAD ====================

async function cargarDetalleEntidad(entidadId, silencioso = false) {
    const token = ++deudasState.cargaDetalleToken;
    const skeleton = deudasEl("detalleSkeleton");
    const content = deudasEl("detalleContent");
    const cargaInicial = !deudasState.entidad;

    if (!entidadId) {
        deudasState.entidad = null;
        renderDetalleEntidad();
        return;
    }

    if (!silencioso) {
        if (cargaInicial) {
            skeleton?.classList.remove("hidden");
            content?.classList.add("hidden");
        } else {
            content?.classList.add("opacity-60", "pointer-events-none");
        }
    }

    try {
        const entidad = await get(`entidades/${entidadId}`);
        if (token !== deudasState.cargaDetalleToken) return;
        deudasState.entidad = entidad;
        renderDetalleEntidad();
    } catch (error) {
        if (token !== deudasState.cargaDetalleToken) return;
        deudasState.entidad = null;
        renderDetalleEntidad();
        mostrarNotificacion(error.message || "No se pudo cargar la entidad", "error");
    } finally {
        if (!silencioso) {
            if (cargaInicial) {
                skeleton?.classList.add("hidden");
                content?.classList.remove("hidden");
            } else {
                content?.classList.remove("opacity-60", "pointer-events-none");
            }
        }
    }
}

async function seleccionarEntidad(entidadId) {
    deudasState.entidadSeleccionadaId = Number(entidadId);
    renderListaEntidades();
    await cargarDetalleEntidad(entidadId);
}

function renderDetalleEntidad() {
    const real = deudasEl("detalleReal");
    const vacio = deudasEl("detalleVacio");
    const entidad = deudasState.entidad;

    if (!entidad) {
        real?.classList.add("hidden");
        vacio?.classList.remove("hidden");
        return;
    }

    vacio?.classList.add("hidden");
    real?.classList.remove("hidden");

    deudasEl("detalleNombre").textContent = entidad.nombre || "Entidad";
    deudasEl("detalleDescripcion").textContent = entidad.descripcion || "Sin descripción adicional";
    deudasEl("detalleBadgeTipo").textContent = tipoEntidadLabel(entidad.tipo);
    deudasEl("detalleAvatar").textContent = iniciales(entidad.nombre);

    renderSaldosEntidad(entidad);
    renderDeudasEntidad(entidad);
    renderMensualesEntidad(entidad);
}

function renderMensualesEntidad(entidad) {
    const contenedor = deudasEl("listaMensualesContainer");
    if (!contenedor) return;

    const boton = deudasEl("btnNuevaMensualEntidad");
    if (boton) {
        boton.href = `deudasMensuales.html?nueva=1&entidad=${entidad.id}`;
    }

    const deudas = entidad.deudas_mensuales || [];
    if (deudas.length === 0) {
        contenedor.innerHTML = `
            <div class="p-3 rounded-xl bg-slate-950/50 border border-dashed border-slate-800 text-xs text-slate-500">
                Esta entidad no tiene deudas mensuales asociadas.
            </div>`;
        return;
    }

    contenedor.innerHTML = deudas.map(deuda => {
        const monedaId = Number(deuda.moneda_id);
        const vencida = deuda.estado === "activa" && aNumero(deuda.vencidas) > 0;
        const cancelada = deuda.estado === "cancelada";
        const proxima = deuda.proxima
            ? `Próx. ${fechaLegible(deuda.proxima.fecha_limite)}`
            : cancelada
                ? "Cancelada"
                : "Sin próxima cuota";

        return `
            <a href="deudasMensuales.html?deuda=${deuda.id}"
               class="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-950/60 border border-slate-800 hover:border-slate-700 transition-colors">
                <div class="min-w-0">
                    <div class="flex items-center gap-1.5 flex-wrap">
                        <span class="text-sm font-semibold text-white truncate">${escaparHtml(deuda.descripcion || "Deuda mensual")}</span>
                        <span class="px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            cancelada
                                ? "bg-slate-700 text-slate-400 border border-slate-600"
                                : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                        }">${cancelada ? "Cancelada" : deuda.modalidad === "cuotas" ? "Plan" : "Recurrente"}</span>
                        ${vencida
                            ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/30">${deuda.vencidas} vencida${deuda.vencidas === 1 ? "" : "s"}</span>`
                            : ""}
                    </div>
                    <p class="text-[11px] text-slate-500 mt-0.5">
                        ${formatoMoneda(deuda.monto_cuota, monedaId)} / mes · ${proxima}
                    </p>
                </div>
                <div class="text-right flex-shrink-0">
                    <p class="text-sm font-bold ${vencida ? "text-rose-400" : "text-slate-200"}">${formatoMoneda(deuda.pendiente, monedaId)}</p>
                    <p class="text-[10px] text-slate-500">pendiente</p>
                </div>
            </a>`;
    }).join("");
}

function formatoResumenMensual(monto) {
    if (deudasState.filtroMoneda === "todas") {
        return formatoMontoAgregado(monto);
    }
    return formatoMoneda(monto, Number(deudasState.filtroMoneda));
}

async function cargarResumenMensuales() {
    const card = deudasEl("cardMensuales");
    if (!card) return;

    try {
        const filtro = deudasState.filtroMoneda;
        const query = filtro === "todas" ? "" : `?moneda_id=${encodeURIComponent(filtro)}`;
        const resumen = await get(`deudas-mensuales/resumen${query}`);
        const vencidas = resumen.vencidas || { cantidad: 0, monto: 0 };

        deudasEl("resumenMensualCompromiso").textContent = formatoResumenMensual(resumen.compromiso_mensual);
        deudasEl("resumenMensualPendiente").textContent = formatoResumenMensual(resumen.pendiente_total);
        deudasEl("resumenMensualVencidas").textContent = vencidas.cantidad > 0
            ? `${vencidas.cantidad} · ${formatoResumenMensual(vencidas.monto)}`
            : "0";

        card.classList.remove("hidden", "opacity-0", "pointer-events-none");
    } catch (error) {
        card.classList.add("hidden");
        console.warn("No se pudo cargar el resumen de deudas mensuales:", error.message);
    }
}

function renderSaldosEntidad(entidad) {
    const contenedor = deudasEl("detalleSaldosContainer");
    if (!contenedor) return;

    const saldos = [...(entidad.saldos || [])].sort((a, b) => Number(a.moneda_id) - Number(b.moneda_id));
    if (saldos.length === 0) {
        contenedor.innerHTML = `
            <div class="col-span-3 p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-xs text-slate-400 text-center">
                Esta entidad no registra compromisos pendientes.
            </div>`;
        return;
    }

    contenedor.innerHTML = saldos.map(saldo => {
        const monedaId = Number(saldo.moneda_id);
        const info = monedaInfo(monedaId);
        const neto = aNumero(saldo.neto);
        const positivo = neto >= 0;

        return `
            <div class="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 flex flex-col justify-between">
                <div class="flex items-center justify-between text-xs font-semibold text-slate-400 mb-2">
                    <span>${escaparHtml(info?.nombre || `Moneda ${monedaId}`)}</span>
                    <span class="text-[11px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">${escaparHtml(info?.simbolo || "$")}</span>
                </div>
                <div class="space-y-1 text-xs">
                    <div class="flex justify-between text-slate-400">
                        <span>A favor:</span>
                        <span class="text-emerald-400 font-bold">${formatoMoneda(saldo.a_favor, monedaId)}</span>
                    </div>
                    <div class="flex justify-between text-slate-400">
                        <span>En contra:</span>
                        <span class="text-rose-400 font-bold">${formatoMoneda(saldo.en_contra, monedaId)}</span>
                    </div>
                    <div class="flex justify-between pt-1 border-t border-slate-800 text-xs font-bold">
                        <span class="text-slate-300">Neto:</span>
                        <span class="${positivo ? "text-emerald-400" : "text-rose-400"}">${positivo ? "+" : "-"}${formatoMoneda(Math.abs(neto), monedaId)}</span>
                    </div>
                </div>
            </div>`;
    }).join("");
}
