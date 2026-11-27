// Módulo: estado y helpers compartidos.

// ==================== ESTADO ====================

const dmState = {
    deudas: [],
    detalle: null,
    seleccionadaId: null,
    monedas: [],
    cuentas: [],
    tipos: [],
    entidades: [],
    monedasMap: {},
    cuentasMap: {},
    tiposMap: {},
    entidadesMap: {},
    filtros: {
        moneda: "todas",
        tipo: "todas",
        estado: "todas",
        modalidad: "todas",
        busqueda: "",
    },
    resumen: null,
    canceladasAbierto: false,
    cargaDetalleToken: 0,
    busquedaTimer: null,
    deudaEditando: null,
    cuotaObjetivo: null,
    pagoEditando: null,
    loteItems: [],
    loteDeudaId: null,
    deudaParaCancelar: null,
    deudaParaEliminar: null,
    pagoParaEliminar: null,
    entidadInicial: null,
    nuevaAlIniciar: false,
};

const MESES_CORTOS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

const dmEl = id => document.getElementById(id);

// ==================== HELPERS ====================

function dmNum(valor) {
    const numero = Number(valor);
    return Number.isFinite(numero) ? numero : 0;
}

function dmNotificarCambio() {
    window.dispatchEvent(new CustomEvent("deudas-mensuales-actualizadas"));
}

function dmFormatearNumero(valor) {
    return formatoNumero(dmNum(valor));
}

function dmMoneda(monedaId) {
    return dmState.monedasMap[Number(monedaId)] || null;
}

function dmSimbolo(monedaId) {
    return dmMoneda(monedaId)?.simbolo || "$";
}

function dmImporte(monto, monedaId) {
    return formatoMonto(monto, dmSimbolo(monedaId));
}

function dmImporteFiltro(monto) {
    if (dmState.filtros.moneda === "todas") {
        return formatoMontoAgregado(monto);
    }
    return dmImporte(monto, Number(dmState.filtros.moneda));
}

function dmFechaLegible(fecha) {
    return formatearFechaLegible(fecha);
}

function dmFechaInput(fecha) {
    return formatoFechaInput(fecha);
}

function dmHoyISO() {
    return fechaHoyISO();
}

function dmTipoNombre(tipoId) {
    return dmState.tiposMap[Number(tipoId)]?.nombre || `Categoría ${tipoId}`;
}

function dmEntidadNombre(entidadId) {
    if (!entidadId) return null;
    return dmState.entidadesMap[Number(entidadId)]?.nombre || `Entidad ${entidadId}`;
}

function dmCuentaNombre(cuentaId) {
    return dmState.cuentasMap[Number(cuentaId)]?.nombre || `Cuenta ${cuentaId}`;
}

function dmCuentaMoneda(cuentaId) {
    return Number(dmState.cuentasMap[Number(cuentaId)]?.moneda_id);
}

function dmModalidadLabel(modalidad) {
    return modalidad === "cuotas" ? "Plan en cuotas" : "Recurrente";
}

function dmEstadoDeudaLabel(estado) {
    return estado === "cancelada" ? "Cancelada" : "Activa";
}

function dmEstadoCuota(cuota) {
    if (cuota.estado === "pagada") return "Pagada";
    if (cuota.estado === "cancelada") return "Cancelada";
    if (String(cuota.fecha_limite) < dmHoyISO()) return "Vencida";
    if (String(cuota.fecha_aparicion) > dmHoyISO()) return "Futura";
    return "Pendiente";
}

function dmClaseEstadoCuota(cuota) {
    const estado = dmEstadoCuota(cuota);
    if (estado === "Vencida") return "bg-rose-500/10 text-rose-400 border border-rose-500/30";
    if (estado === "Pagada") return "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30";
    if (estado === "Cancelada") return "bg-slate-700 text-slate-400 border border-slate-600";
    if (estado === "Futura") return "bg-sky-500/10 text-sky-300 border border-sky-500/30";
    return "bg-amber-500/10 text-amber-300 border border-amber-500/30";
}

function dmEstadoPagoLabel(estadoPago) {
    return {
        antes_de_tiempo: "Antes de tiempo",
        al_dia: "Al día",
        atrasada: "Atrasada",
    }[estadoPago] || "";
}

function dmPeriodo(cuota) {
    const mes = MESES_CORTOS[(Number(cuota.mes) || 1) - 1] || "";
    return `${mes} ${cuota.anio}`;
}

function dmDiasRespectoHoy(fecha) {
    if (!fecha) return 0;
    const objetivo = new Date(`${String(fecha).slice(0, 10)}T00:00:00`);
    const hoy = new Date(`${dmHoyISO()}T00:00:00`);
    return Math.round((objetivo - hoy) / 86400000);
}

function dmDiasTexto(fecha) {
    const dias = dmDiasRespectoHoy(fecha);
    if (dias < 0) return `Vencida hace ${Math.abs(dias)} ${Math.abs(dias) === 1 ? "día" : "días"}`;
    if (dias === 0) return "Vence hoy";
    return `Vence en ${dias} ${dias === 1 ? "día" : "días"}`;
}

function dmBloquearBoton(boton, bloqueado, texto) {
    if (!boton) return;
    if (!boton.dataset.textoOriginal) boton.dataset.textoOriginal = boton.textContent;
    boton.disabled = bloqueado;
    boton.textContent = texto;
    boton.classList.toggle("opacity-50", bloqueado);
    boton.classList.toggle("cursor-not-allowed", bloqueado);
}

function dmRestaurarBoton(boton) {
    if (!boton) return;
    boton.disabled = false;
    if (boton.dataset.textoOriginal) boton.textContent = boton.dataset.textoOriginal;
    boton.classList.remove("opacity-50", "cursor-not-allowed");
}

function dmAbrirModal(id) {
    abrirModalCompartido(id);
}

function dmCerrarModal(id) {
    cerrarModalCompartido(id);
}

function dmQueryLista() {
    const params = new URLSearchParams();
    const { moneda, tipo, modalidad } = dmState.filtros;
    if (moneda !== "todas") params.set("moneda_id", moneda);
    if (tipo !== "todas") params.set("tipo_id", tipo);
    if (modalidad !== "todas") params.set("modalidad", modalidad);
    return params.toString();
}

function dmQueryResumen() {
    if (dmState.filtros.moneda === "todas") return "";
    return `moneda_id=${encodeURIComponent(dmState.filtros.moneda)}`;
}
