// Módulo: renderizado y filtros visuales de deudas.

function renderDeudasEntidad(entidad) {
    const contenedor = deudasEl("listaDeudasContainer");
    if (!contenedor) return;

    let deudas = [...(entidad.deudas || [])];

    if (deudasState.filtroDireccion !== "todas") {
        deudas = deudas.filter(deuda => deuda.direccion === deudasState.filtroDireccion);
    }
    if (deudasState.filtroEstado !== "todas") {
        deudas = deudas.filter(deuda => deuda.estado === deudasState.filtroEstado);
    }
    if (deudasState.filtroMoneda !== "todas") {
        deudas = deudas.filter(deuda => Number(deuda.moneda_id) === Number(deudasState.filtroMoneda));
    }

    if (deudasState.filtroOrden === "vencimiento") {
        deudas.sort((a, b) => String(a.vencimiento || "9999-12-31").localeCompare(String(b.vencimiento || "9999-12-31")));
    } else if (deudasState.filtroOrden === "monto") {
        deudas.sort((a, b) => aNumero(b.monto_original) - aNumero(a.monto_original));
    } else {
        deudas.sort((a, b) => String(b.fecha || "").localeCompare(String(a.fecha || "")));
    }

    if (deudas.length === 0) {
        contenedor.innerHTML = `
            <div class="p-8 text-center bg-slate-950/40 rounded-xl border border-dashed border-slate-800">
                <i class="fa-solid fa-receipt text-slate-600 text-3xl mb-2"></i>
                <p class="text-sm font-semibold text-slate-300">No hay deudas registradas con los filtros aplicados</p>
                <p class="text-xs text-slate-500 mt-1 mb-3">Probá cambiando los filtros o creá una nueva deuda.</p>
                <button type="button" data-accion="nueva-deuda" class="px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold rounded-lg text-xs">
                    + Nueva deuda
                </button>
            </div>`;
        return;
    }

    contenedor.innerHTML = deudas.map(deuda => {
        const monedaId = Number(deuda.moneda_id);
        const original = aNumero(deuda.monto_original);
        const pendiente = Math.max(0, aNumero(deuda.pendiente));
        const abonado = Math.max(0, aNumero(deuda.total_abonos));
        const porcentaje = original > 0 ? Math.min(100, Math.round((abonado / original) * 100)) : 0;
        const esCobrar = deuda.direccion === "cobrar";
        const pagos = deuda.pagos || [];
        const abierto = deudasState.historialAbierto.has(Number(deuda.id));

        let estadoClase = "bg-slate-700 text-slate-300";
        if (deuda.estado === "pendiente") estadoClase = "bg-amber-500/10 text-amber-400 border border-amber-500/30";
        if (deuda.estado === "vencida") estadoClase = "bg-rose-500/10 text-rose-400 border border-rose-500/30";

        const filasPagos = pagos.map(pago => {
            const cuenta = cuentaPorId(pago.cuenta_id);
            const monedaDistinta = cuenta && Number(cuenta.moneda_id) !== monedaId;
            return `
                <tr class="hover:bg-slate-900/60">
                    <td class="py-2 font-medium">${fechaLegible(pago.fecha)}</td>
                    <td class="py-2 font-bold text-emerald-400">${formatoMoneda(pago.monto, monedaId)}</td>
                    <td class="py-2 text-slate-400">
                        ${escaparHtml(cuenta?.nombre || `Cuenta ${pago.cuenta_id}`)}
                        ${monedaDistinta ? `<i class="fa-solid fa-triangle-exclamation text-amber-400 ml-1" title="Cuenta en otra moneda, sin conversión"></i>` : ""}
                    </td>
                    <td class="py-2 text-slate-400 truncate max-w-[140px]">${escaparHtml(pago.descripcion || "Sin nota")}</td>
                    <td class="py-2 text-right space-x-1">
                        <button type="button" data-accion="editar-pago" data-deuda-id="${deuda.id}" data-pago-id="${pago.id}" title="Editar abono" class="p-1 hover:text-white text-slate-400">
                            <i class="fa-solid fa-pen text-[11px]"></i>
                        </button>
                        <button type="button" data-accion="eliminar-pago" data-deuda-id="${deuda.id}" data-pago-id="${pago.id}" title="Eliminar abono" class="p-1 hover:text-rose-400 text-slate-400">
                            <i class="fa-solid fa-trash-can text-[11px]"></i>
                        </button>
                    </td>
                </tr>`;
        }).join("");

        return `
            <div class="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 sm:p-5 transition-all hover:border-slate-700 shadow-sm" id="deudaCard-${deuda.id}">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
                    <div class="flex items-center gap-2 flex-wrap">
                        <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${
                            esCobrar
                                ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                                : "bg-rose-500/10 text-rose-400 border border-rose-500/30"
                        }">
                            <i class="fa-solid ${esCobrar ? "fa-arrow-down" : "fa-arrow-up"} text-[10px]"></i>
                            ${esCobrar ? "Me deben" : "Yo debo"}
                        </span>
                        <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold ${estadoClase}">
                            ${estadoLabel(deuda.estado)}
                        </span>
                        <span class="text-xs text-slate-400">Reg: ${fechaLegible(deuda.fecha)}</span>
                    </div>

                    <div class="flex items-center gap-2">
                        ${pendiente > 0
                            ? `<button type="button" data-accion="pagar" data-deuda-id="${deuda.id}" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-600 text-slate-950 transition-colors shadow-sm">
                                   <i class="fa-solid ${esCobrar ? "fa-arrow-down" : "fa-arrow-up"} text-[10px]"></i>
                                   <span>${esCobrar ? "Registrar cobro" : "Registrar pago"}</span>
                               </button>`
                            : `<span class="text-xs font-semibold text-slate-500 px-2 py-1 bg-slate-900 rounded-lg">
                                   <i class="fa-solid fa-check text-emerald-500"></i> Liquidada
                               </span>`}
                        <button type="button" data-accion="editar-deuda" data-deuda-id="${deuda.id}" title="Editar deuda" class="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors">
                            <i class="fa-solid fa-pen-to-square text-xs"></i>
                        </button>
                        <button type="button" data-accion="eliminar-deuda" data-deuda-id="${deuda.id}" title="Eliminar deuda" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors">
                            <i class="fa-solid fa-trash text-xs"></i>
                        </button>
                    </div>
                </div>

                <div class="py-3 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                    <div class="md:col-span-7">
                        <h4 class="font-bold text-sm sm:text-base text-white">${escaparHtml(deuda.descripcion || "Deuda sin descripción")}</h4>
                        <div class="flex items-center gap-3 text-xs text-slate-400 mt-1">
                            <span>Vencimiento:
                                <strong class="${deuda.estado === "vencida" ? "text-rose-400 font-semibold" : "text-slate-300"}">${fechaLegible(deuda.vencimiento)}</strong>
                            </span>
                        </div>
                    </div>

                    <div class="md:col-span-5 flex flex-col sm:items-end justify-center">
                        <div class="flex items-baseline gap-2">
                            <span class="text-xs text-slate-400">Pendiente:</span>
                            <span class="text-lg font-bold ${esCobrar ? "text-emerald-400" : "text-rose-400"}">${formatoMoneda(pendiente, monedaId)}</span>
                        </div>
                        <div class="text-[11px] text-slate-500">Original: ${formatoMoneda(original, monedaId)}</div>
                    </div>
                </div>

                <div class="space-y-1">
                    <div class="flex justify-between text-[11px] text-slate-400 font-medium">
                        <span>Progreso de amortización: ${porcentaje}%</span>
                        <span>Abonado: ${formatoMoneda(abonado, monedaId)}</span>
                    </div>
                    <div class="w-full bg-slate-900 rounded-full h-2 overflow-hidden border border-slate-800">
                        <div class="h-full bg-emerald-500 rounded-full transition-all duration-300" style="width: ${porcentaje}%"></div>
                    </div>
                </div>

                <div class="mt-3 pt-3 border-t border-slate-900 flex items-center justify-between">
                    <button type="button" data-accion="historial" data-deuda-id="${deuda.id}" class="text-xs text-slate-400 hover:text-emerald-400 font-semibold flex items-center gap-1.5 transition-colors">
                        <i class="fa-solid fa-clock-rotate-left"></i>
                        <span>Ver historial (${pagos.length} abonos)</span>
                        <i class="fa-solid fa-chevron-down text-[10px] transition-transform ${abierto ? "rotate-180" : ""}"></i>
                    </button>
                    <span class="text-[11px] text-slate-500">ID #${deuda.id}</span>
                </div>

                <div id="historialPagos-${deuda.id}" class="${abierto ? "" : "hidden"} mt-3 pt-3 border-t border-slate-800 space-y-2">
                    ${pagos.length === 0
                        ? `<p class="text-xs text-slate-500 italic py-2">Todavía no hay pagos registrados para esta deuda.</p>`
                        : `<div class="overflow-x-auto">
                               <table class="w-full text-left text-xs">
                                   <thead>
                                       <tr class="text-slate-500 border-b border-slate-800">
                                           <th class="pb-2 font-semibold">Fecha</th>
                                           <th class="pb-2 font-semibold">Monto</th>
                                           <th class="pb-2 font-semibold">Cuenta</th>
                                           <th class="pb-2 font-semibold">Nota</th>
                                           <th class="pb-2 font-semibold text-right">Acciones</th>
                                       </tr>
                                   </thead>
                                   <tbody class="divide-y divide-slate-800/60 text-slate-300">${filasPagos}</tbody>
                               </table>
                           </div>`}
                </div>
            </div>`;
    }).join("");
}

function toggleHistorial(deudaId) {
    const id = Number(deudaId);
    const abierto = deudasState.historialAbierto.has(id);
    const contenedor = deudasEl(`historialPagos-${id}`);

    if (abierto) {
        deudasState.historialAbierto.delete(id);
        contenedor?.classList.add("hidden");
    } else {
        deudasState.historialAbierto.add(id);
        contenedor?.classList.remove("hidden");
    }

    const boton = document.querySelector(`[data-accion="historial"][data-deuda-id="${id}"]`);
    boton?.querySelector(".fa-chevron-down")?.classList.toggle("rotate-180", !abierto);
}
