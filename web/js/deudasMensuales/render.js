// Módulo: resumen, lista, detalle y selección.

// ==================== RESUMEN ====================

function dmRenderResumen() {
    const resumen = dmState.resumen;
    if (!resumen) return;

    const vencidas = resumen.vencidas || { cantidad: 0, monto: 0 };
    const proximas = resumen.proximas || { cantidad: 0, monto: 0 };

    dmEl("dmResumenCompromiso").textContent = dmImporteFiltro(resumen.compromiso_mensual);
    dmEl("dmResumenCompromisoSub").textContent = `${resumen.cuotas_mes || 0} ${resumen.cuotas_mes === 1 ? "cuota" : "cuotas"} este mes`;
    dmEl("dmResumenPendiente").textContent = dmImporteFiltro(resumen.pendiente_total);
    dmEl("dmResumenPendienteSub").textContent = resumen.pagado_mes > 0
        ? `Pagado este mes: ${dmImporteFiltro(resumen.pagado_mes)}`
        : "Incluye cuotas futuras de planes";

    dmEl("dmResumenVencidas").textContent = String(vencidas.cantidad || 0);
    dmEl("dmResumenVencidasSub").textContent = vencidas.cantidad > 0
        ? `Requieren atención: ${dmImporteFiltro(vencidas.monto)}`
        : "Sin cuotas vencidas";
    dmEl("dmCardVencidas").className = vencidas.cantidad > 0
        ? "p-4 md:p-5 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex flex-col justify-between shadow-sm"
        : "p-4 md:p-5 rounded-2xl bg-slate-800/90 border border-slate-800 flex flex-col justify-between shadow-sm";

    dmEl("dmResumenProximas").textContent = String(proximas.cantidad || 0);
    dmEl("dmResumenProximasSub").textContent = proximas.cantidad > 0
        ? `Monto: ${dmImporteFiltro(proximas.monto)}`
        : "Sin vencimientos próximos";

    const boton = dmEl("dmBtnPagarAtrasadas");
    if (boton) {
        const mostrar = vencidas.cantidad > 0;
        const yaVisible = !boton.classList.contains("hidden");
        boton.classList.toggle("hidden", !mostrar);
        boton.classList.toggle("inline-flex", mostrar);

        if (mostrar && !yaVisible) {
            boton.classList.remove("fade-in-suave");
            void boton.offsetWidth;
            boton.classList.add("fade-in-suave");
        }

        dmEl("dmBtnPagarAtrasadasTexto").textContent = `Pagar atrasadas (${vencidas.cantidad})`;
    }
}

// ==================== LISTADO ====================

function dmDeudasFiltradasPorEstado() {
    const estado = dmState.filtros.estado;
    const busqueda = dmState.filtros.busqueda.trim().toLowerCase();

    let deudas = dmState.deudas.filter(deuda => {
        if (!busqueda) return true;
        const texto = [
            deuda.descripcion,
            dmTipoNombre(deuda.tipo_id),
            dmEntidadNombre(deuda.entidad_id),
        ].join(" ").toLowerCase();
        return texto.includes(busqueda);
    });

    if (estado === "vencidas") {
        deudas = deudas.filter(deuda => deuda.estado === "activa" && dmNum(deuda.vencidas) > 0);
    } else if (estado === "activas") {
        deudas = deudas.filter(deuda => deuda.estado === "activa");
    } else if (estado === "canceladas") {
        deudas = deudas.filter(deuda => deuda.estado === "cancelada");
    }
    return deudas;
}

function dmClaveProxima(deuda) {
    return String(deuda.proxima?.fecha_limite || "9999-12-31");
}

function dmTarjetaDeuda(deuda) {
    const seleccionada = Number(deuda.id) === Number(dmState.seleccionadaId);
    const vencida = deuda.estado === "activa" && dmNum(deuda.vencidas) > 0;
    const cancelada = deuda.estado === "cancelada";
    const monedaId = Number(deuda.moneda_id);
    const progreso = deuda.modalidad === "cuotas" && dmNum(deuda.monto_total) > 0
        ? Math.min(100, Math.round((dmNum(deuda.pagado) / dmNum(deuda.monto_total)) * 100))
        : null;
    const entidad = dmEntidadNombre(deuda.entidad_id);
    const proxima = deuda.proxima;

    const borde = cancelada
        ? "border-l-slate-600"
        : vencida
            ? "border-l-rose-500"
            : "border-l-emerald-500";

    const fondo = seleccionada
        ? "bg-slate-800 ring-1 ring-emerald-500/60"
        : "bg-slate-800/70 hover:bg-slate-800";

    const estadoBadge = cancelada
        ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-700 text-slate-400 border border-slate-600">Cancelada</span>'
        : vencida
            ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/15 text-rose-400 border border-rose-500/30">${deuda.vencidas} vencida${deuda.vencidas === 1 ? "" : "s"}</span>`
            : '<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">Al día</span>';

    return `
        <div data-dm-id="${deuda.id}" class="p-3.5 rounded-xl border border-slate-800 border-l-4 ${borde} ${fondo} cursor-pointer transition-all">
            <div class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                    <h4 class="font-bold text-sm text-white truncate">${escaparHtml(deuda.descripcion || "Deuda mensual")}</h4>
                    <div class="flex items-center gap-1.5 flex-wrap text-[11px] text-slate-400 mt-1">
                        <span class="inline-flex items-center gap-1"><i class="fa-solid fa-tag text-[9px]"></i>${escaparHtml(dmTipoNombre(deuda.tipo_id))}</span>
                        ${entidad ? `<span>•</span><span class="inline-flex items-center gap-1"><i class="fa-solid fa-user text-[9px]"></i>${escaparHtml(entidad)}</span>` : ""}
                        <span>•</span>
                        <span class="px-1.5 py-0.5 rounded bg-slate-900 text-slate-300 border border-slate-700">${dmModalidadLabel(deuda.modalidad)}</span>
                    </div>
                </div>
                <div class="text-right flex-shrink-0">
                    <div class="text-sm font-bold ${cancelada ? "text-slate-400" : vencida ? "text-rose-400" : "text-emerald-400"}">
                        ${dmImporte(deuda.pendiente, monedaId)}
                    </div>
                    <div class="text-[10px] text-slate-500 mt-0.5">${deuda.modalidad === "cuotas" ? `Cuota ${dmImporte(deuda.monto_cuota, monedaId)}` : "por mes"}</div>
                </div>
            </div>

            <div class="flex items-center justify-between gap-2 mt-2.5">
                <div class="flex items-center gap-2 flex-wrap">
                    ${estadoBadge}
                    ${proxima && !cancelada
                        ? `<span class="text-[10px] text-slate-500"><i class="fa-regular fa-clock text-[9px]"></i> ${dmFechaLegible(proxima.fecha_limite)}</span>`
                        : cancelada
                            ? `<span class="text-[10px] text-slate-500">Cancelada ${dmFechaLegible(deuda.fecha_cancelacion)}</span>`
                            : '<span class="text-[10px] text-slate-500">Sin próxima cuota</span>'}
                </div>
                ${progreso !== null ? `<span class="text-[10px] text-slate-400">${progreso}% pagado</span>` : ""}
            </div>

            ${progreso !== null
                ? `<div class="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden border border-slate-800 mt-2">
                       <div class="h-full bg-emerald-500 rounded-full" style="width: ${progreso}%"></div>
                   </div>`
                : ""}
        </div>`;
}

function dmRenderLista() {
    const filtradas = dmDeudasFiltradasPorEstado();
    const vencidas = filtradas
        .filter(deuda => deuda.estado === "activa" && dmNum(deuda.vencidas) > 0)
        .sort((a, b) => dmClaveProxima(a).localeCompare(dmClaveProxima(b)));
    const activas = filtradas
        .filter(deuda => deuda.estado === "activa" && dmNum(deuda.vencidas) === 0)
        .sort((a, b) => dmClaveProxima(a).localeCompare(dmClaveProxima(b)));
    const canceladas = filtradas
        .filter(deuda => deuda.estado === "cancelada")
        .sort((a, b) => String(b.fecha_cancelacion || "").localeCompare(String(a.fecha_cancelacion || "")));

    dmEl("dmContadorLista").textContent = `${filtradas.length} ${filtradas.length === 1 ? "deuda registrada" : "deudas registradas"}`;
    dmEl("dmBadgeVencidas").textContent = String(vencidas.length);
    dmEl("dmBadgeActivas").textContent = String(activas.length);
    dmEl("dmBadgeCanceladas").textContent = String(canceladas.length);

    dmEl("dmSeccionVencidas").classList.toggle("hidden", vencidas.length === 0);
    dmEl("dmSeccionActivas").classList.toggle("hidden", activas.length === 0);
    dmEl("dmSeccionCanceladas").classList.toggle("hidden", canceladas.length === 0);

    dmEl("dmListaVencidas").innerHTML = vencidas.map(dmTarjetaDeuda).join("");
    dmEl("dmListaActivas").innerHTML = activas.map(dmTarjetaDeuda).join("");
    dmEl("dmListaCanceladas").innerHTML = canceladas.map(dmTarjetaDeuda).join("");

    const abierto = dmState.canceladasAbierto || dmState.filtros.estado === "canceladas";
    dmEl("dmListaCanceladas").classList.toggle("hidden", !abierto);
    dmEl("dmChevronCanceladas")?.classList.toggle("rotate-180", abierto);

    dmEl("dmListaVacia").classList.toggle("hidden", filtradas.length > 0);
    dmEl("dmBtnLimpiarFiltros").classList.toggle("hidden", !dmHayFiltros());
    dmEl("dmBtnLimpiarFiltros").classList.toggle("inline-flex", dmHayFiltros());
}

function dmHayFiltros() {
    const { moneda, tipo, estado, modalidad, busqueda } = dmState.filtros;
    return moneda !== "todas"
        || tipo !== "todas"
        || estado !== "todas"
        || modalidad !== "todas"
        || Boolean(busqueda.trim());
}

// ==================== DETALLE ====================

function dmMetrica(titulo, valor, detalle, icono, clase) {
    return `
        <div class="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800">
            <div class="flex items-center justify-between">
                <span class="text-[10px] font-bold uppercase tracking-wider text-slate-500">${titulo}</span>
                <i class="fa-solid ${icono} text-xs ${clase}"></i>
            </div>
            <div class="text-base font-bold text-white mt-1.5">${valor}</div>
            <div class="text-[10px] text-slate-500 mt-0.5">${detalle}</div>
        </div>`;
}

function dmFilaCuota(cuota, deuda) {
    const estado = dmEstadoCuota(cuota);
    const monedaId = Number(deuda.moneda_id);
    const vencida = estado === "Vencida";
    const pagos = cuota.pagos || [];
    const fechaLimite = cuota.fecha_limite;

    let acciones = "";
    if (cuota.estado === "pendiente") {
        acciones = `
            <button type="button" data-dm-accion="pagar-cuota" data-cuota-id="${cuota.id}"
                class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-colors">
                <i class="fa-solid fa-check text-[10px]"></i> Pagar
            </button>`;
    } else if (cuota.estado === "pagada" && pagos.length > 0) {
        const pago = pagos[pagos.length - 1];
        acciones = `
            <div class="flex items-center gap-1">
                <button type="button" data-dm-accion="editar-pago" data-cuota-id="${cuota.id}" data-pago-id="${pago.id}" title="Editar pago"
                    class="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors">
                    <i class="fa-solid fa-pen text-[11px]"></i>
                </button>
                <button type="button" data-dm-accion="eliminar-pago" data-cuota-id="${cuota.id}" data-pago-id="${pago.id}" title="Eliminar pago"
                    class="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors">
                    <i class="fa-solid fa-trash-can text-[11px]"></i>
                </button>
            </div>`;
    }

    return `
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-slate-950/60 border border-slate-800 ${vencida ? "border-rose-500/30" : ""}">
            <div class="flex items-center gap-3 min-w-0">
                <div class="w-9 h-9 rounded-lg ${vencida ? "bg-rose-500/10 text-rose-400 border-rose-500/30" : "bg-slate-800 text-slate-300 border-slate-700"} border flex items-center justify-center text-xs font-bold flex-shrink-0">
                    ${cuota.numero}
                </div>
                <div class="min-w-0">
                    <div class="flex items-center gap-1.5 flex-wrap">
                        <span class="text-sm font-semibold text-white">Cuota ${cuota.numero} · ${dmPeriodo(cuota)}</span>
                        <span class="px-1.5 py-0.5 rounded text-[10px] font-semibold ${dmClaseEstadoCuota(cuota)}">${estado}</span>
                    </div>
                    <div class="text-[11px] text-slate-500 mt-0.5">
                        Aparece ${dmFechaLegible(cuota.fecha_aparicion)} · Vence ${dmFechaLegible(fechaLimite)}
                        ${cuota.estado === "pendiente" ? ` · ${dmDiasTexto(fechaLimite)}` : ""}
                        ${cuota.estado === "pagada" && cuota.estado_pago ? ` · ${dmEstadoPagoLabel(cuota.estado_pago)}` : ""}
                    </div>
                </div>
            </div>

            <div class="flex items-center justify-between sm:justify-end gap-3">
                <span class="text-sm font-bold ${vencida ? "text-rose-400" : "text-slate-200"}">${dmImporte(cuota.monto, monedaId)}</span>
                ${acciones}
            </div>
        </div>`;
}

function dmGrupoCuotas(titulo, icono, claseTitulo, cuotas, deuda) {
    if (!cuotas.length) return "";
    return `
        <div class="space-y-2">
            <div class="flex items-center gap-1.5 px-1">
                <i class="fa-solid ${icono} text-xs ${claseTitulo}"></i>
                <span class="text-[11px] font-bold uppercase tracking-wider ${claseTitulo}">${titulo}</span>
                <span class="px-1.5 py-0.5 rounded-full text-[10px] bg-slate-800 text-slate-400">${cuotas.length}</span>
            </div>
            <div class="space-y-2">${cuotas.map(cuota => dmFilaCuota(cuota, deuda)).join("")}</div>
        </div>`;
}

function dmRenderDetalle() {
    const deuda = dmState.detalle;
    const vacio = dmEl("dmDetalleVacio");
    const contenido = dmEl("dmDetalleContenido");

    if (!deuda) {
        vacio.classList.remove("hidden");
        contenido.classList.add("hidden");
        contenido.innerHTML = "";
        return;
    }

    vacio.classList.add("hidden");
    contenido.classList.remove("hidden");

    const hoy = dmHoyISO();
    const cuotas = deuda.cuotas || [];
    const vencidas = cuotas
        .filter(cuota => cuota.estado === "pendiente" && String(cuota.fecha_limite) < hoy)
        .sort((a, b) => String(a.fecha_limite).localeCompare(String(b.fecha_limite)));
    const pendientes = cuotas
        .filter(cuota => cuota.estado === "pendiente" && String(cuota.fecha_limite) >= hoy
            && String(cuota.fecha_aparicion) <= hoy)
        .sort((a, b) => String(a.fecha_limite).localeCompare(String(b.fecha_limite)));
    const futuras = cuotas
        .filter(cuota => cuota.estado === "pendiente" && String(cuota.fecha_aparicion) > hoy)
        .sort((a, b) => String(a.fecha_limite).localeCompare(String(b.fecha_limite)));
    const pagadas = cuotas
        .filter(cuota => cuota.estado === "pagada")
        .sort((a, b) => String(b.fecha_limite).localeCompare(String(a.fecha_limite)));
    const canceladas = cuotas
        .filter(cuota => cuota.estado === "cancelada")
        .sort((a, b) => String(a.fecha_limite).localeCompare(String(b.fecha_limite)));

    const monedaId = Number(deuda.moneda_id);
    const cancelada = deuda.estado === "cancelada";
    const esPlan = deuda.modalidad === "cuotas";
    const entidad = dmEntidadNombre(deuda.entidad_id);
    const proxima = deuda.proxima;

    const pagos = cuotas
        .flatMap(cuota => (cuota.pagos || []).map(pago => ({ pago, cuota })))
        .sort((a, b) => String(b.pago.fecha).localeCompare(String(a.pago.fecha)) || Number(b.pago.id) - Number(a.pago.id));

    const accionesCabecera = [
        proxima && !cancelada
            ? `<button type="button" data-dm-accion="pagar-proxima" class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-colors">
                   <i class="fa-solid fa-check text-[10px]"></i> Pagar cuota ${proxima.numero}
               </button>`
            : "",
        !cancelada && dmNum(deuda.vencidas) > 0
            ? `<button type="button" data-dm-accion="pagar-atrasadas" class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30 transition-colors">
                   <i class="fa-solid fa-triangle-exclamation text-[10px]"></i> Pagar atrasadas
               </button>`
            : "",
        `<button type="button" data-dm-accion="editar" class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 transition-colors">
            <i class="fa-solid fa-pen-to-square text-[10px] text-slate-400"></i> Editar
        </button>`,
        !cancelada
            ? `<button type="button" data-dm-accion="cancelar" class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 transition-colors">
                   <i class="fa-solid fa-ban text-[10px]"></i> Cancelar
               </button>`
            : "",
        `<button type="button" data-dm-accion="eliminar" class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-400 transition-colors">
            <i class="fa-solid fa-trash-can text-[10px]"></i> Eliminar
        </button>`,
    ].join("");

    const historial = pagos.length === 0
        ? '<p class="text-xs text-slate-500 italic py-2">Todavía no hay pagos registrados.</p>'
        : `<div class="overflow-x-auto">
               <table class="w-full text-left text-xs">
                   <thead>
                       <tr class="text-slate-500 border-b border-slate-800">
                           <th class="pb-2 font-semibold">Fecha</th>
                           <th class="pb-2 font-semibold">Cuota</th>
                           <th class="pb-2 font-semibold">Monto</th>
                           <th class="pb-2 font-semibold">Cuenta</th>
                           <th class="pb-2 font-semibold">Nota</th>
                           <th class="pb-2 font-semibold text-right">Acciones</th>
                       </tr>
                   </thead>
                   <tbody class="divide-y divide-slate-800/60 text-slate-300">
                       ${pagos.map(({ pago, cuota }) => {
                           const distinta = dmCuentaMoneda(pago.cuenta_id) !== monedaId;
                           return `
                               <tr class="hover:bg-slate-900/60">
                                   <td class="py-2 font-medium">${dmFechaLegible(pago.fecha)}</td>
                                   <td class="py-2 text-slate-400">${cuota.numero} · ${dmPeriodo(cuota)}</td>
                                   <td class="py-2 font-bold text-emerald-400">${dmImporte(pago.monto, monedaId)}</td>
                                   <td class="py-2 text-slate-400">
                                       ${escaparHtml(dmCuentaNombre(pago.cuenta_id))}
                                       ${distinta ? '<i class="fa-solid fa-triangle-exclamation text-amber-400 ml-1" title="Cuenta en otra moneda, sin conversión"></i>' : ""}
                                   </td>
                                   <td class="py-2 text-slate-400 truncate max-w-[140px]">${escaparHtml(pago.descripcion || "Sin nota")}</td>
                                   <td class="py-2 text-right space-x-1">
                                       <button type="button" data-dm-accion="editar-pago" data-cuota-id="${cuota.id}" data-pago-id="${pago.id}" title="Editar pago" class="p-1 hover:text-white text-slate-400">
                                           <i class="fa-solid fa-pen text-[11px]"></i>
                                       </button>
                                       <button type="button" data-dm-accion="eliminar-pago" data-cuota-id="${cuota.id}" data-pago-id="${pago.id}" title="Eliminar pago" class="p-1 hover:text-rose-400 text-slate-400">
                                           <i class="fa-solid fa-trash-can text-[11px]"></i>
                                       </button>
                                   </td>
                               </tr>`;
                       }).join("")}
                   </tbody>
               </table>
           </div>`;

    contenido.innerHTML = `
        <div class="bg-slate-800/80 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
            <div class="flex flex-col gap-3">
                <div class="flex items-start justify-between gap-3 flex-wrap">
                    <div class="min-w-0">
                        <div class="flex items-center gap-2 flex-wrap">
                            <h2 class="text-lg sm:text-xl font-bold text-white tracking-tight">${escaparHtml(deuda.descripcion || "Deuda mensual")}</h2>
                            <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold ${cancelada ? "bg-slate-700 text-slate-400 border border-slate-600" : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"}">
                                ${dmEstadoDeudaLabel(deuda.estado)}
                            </span>
                            <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-900 text-slate-300 border border-slate-700">${dmModalidadLabel(deuda.modalidad)}</span>
                            <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-900 text-slate-300 border border-slate-700">${escaparHtml(dmMoneda(monedaId)?.nombre || "Moneda")}</span>
                        </div>
                        <p class="text-xs text-slate-400 mt-1">
                            ${escaparHtml(dmTipoNombre(deuda.tipo_id))}
                            ${entidad ? ` · ${escaparHtml(entidad)}` : ""}
                            · Inicio ${dmFechaLegible(deuda.fecha_inicio)}
                            ${esPlan ? ` · ${deuda.cuotas_totales} cuotas` : ""}
                        </p>
                    </div>
                </div>
                <div class="flex items-center gap-2 flex-wrap">${accionesCabecera}</div>
            </div>

            <div class="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                ${dmMetrica("Cuota", dmImporte(deuda.monto_cuota, monedaId), esPlan ? `Total ${dmImporte(deuda.monto_total, monedaId)}` : "Monto mensual", "fa-coins", "text-emerald-400")}
                ${dmMetrica("Pendiente", dmImporte(deuda.pendiente, monedaId), esPlan ? "Incluye cuotas futuras" : "Cuotas ya aparecidas", "fa-wallet", "text-sky-400")}
                ${dmMetrica("Pagado", dmImporte(deuda.pagado, monedaId), `${pagadas.length} ${pagadas.length === 1 ? "cuota pagada" : "cuotas pagadas"}`, "fa-circle-check", "text-emerald-400")}
                ${dmMetrica("Vencidas", String(deuda.vencidas || 0), deuda.vencidas > 0 ? dmImporte(deuda.vencidas_monto, monedaId) : "Sin atrasos", "fa-triangle-exclamation", deuda.vencidas > 0 ? "text-rose-400" : "text-slate-500")}
            </div>

            <div class="space-y-4 pt-1">
                ${dmGrupoCuotas("Cuotas vencidas", "fa-circle-exclamation", "text-rose-400", vencidas, deuda)}
                ${dmGrupoCuotas("Cuotas pendientes", "fa-clock", "text-amber-300", pendientes, deuda)}
                ${dmGrupoCuotas("Cuotas futuras", "fa-clock", "text-sky-300", futuras, deuda)}
                ${dmGrupoCuotas("Cuotas pagadas", "fa-circle-check", "text-emerald-400", pagadas, deuda)}
                ${dmGrupoCuotas("Cuotas canceladas", "fa-ban", "text-slate-400", canceladas, deuda)}
                ${cuotas.length === 0 ? '<p class="text-xs text-slate-500 italic">Esta deuda todavía no tiene cuotas generadas.</p>' : ""}
            </div>

            <div class="pt-3 border-t border-slate-800 space-y-2">
                <div class="flex items-center justify-between">
                    <h4 class="text-[11px] font-bold uppercase tracking-wider text-slate-400">Historial de pagos</h4>
                    <span class="text-[10px] text-slate-500">${pagos.length} ${pagos.length === 1 ? "pago" : "pagos"}</span>
                </div>
                ${historial}
            </div>
        </div>`;
}

async function dmCargarDetalle(deudaId, silencioso = false) {
    if (!deudaId) {
        dmState.detalle = null;
        dmRenderDetalle();
        return;
    }

    const token = ++dmState.cargaDetalleToken;
    const contenido = dmEl("dmDetalleContenido");
    if (!silencioso && dmState.detalle) contenido.classList.add("opacity-60", "pointer-events-none");

    try {
        const detalle = await get(`deudas-mensuales/${deudaId}`);
        if (token !== dmState.cargaDetalleToken) return;
        dmState.detalle = detalle;
        dmRenderDetalle();
    } catch (error) {
        if (token !== dmState.cargaDetalleToken) return;
        dmState.detalle = null;
        dmRenderDetalle();
        mostrarNotificacion(error.message || "No se pudo cargar la deuda mensual", "error");
    } finally {
        if (!silencioso) contenido.classList.remove("opacity-60", "pointer-events-none");
    }
}

async function dmSeleccionarDeuda(deudaId) {
    dmState.seleccionadaId = Number(deudaId);
    dmRenderLista();
    const url = new URL(window.location.href);
    url.searchParams.set("deuda", deudaId);
    url.searchParams.delete("nueva");
    window.history.replaceState(null, "", url.toString());
    await dmCargarDetalle(deudaId);
}
