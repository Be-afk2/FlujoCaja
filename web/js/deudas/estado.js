// Módulo: estado y helpers compartidos.

// ==================== ESTADO ====================

const deudasState = {
    entidades: [],
    entidad: null,
    entidadSeleccionadaId: null,
    monedas: [],
    cuentas: [],
    monedasMap: {},
    cuentasMap: {},
    filtroMoneda: "todas",
    filtroTipoEntidad: "todas",
    busquedaEntidad: "",
    filtroDireccion: "todas",
    filtroEstado: "todas",
    filtroOrden: "vencimiento",
    historialAbierto: new Set(),
    cargaDetalleToken: 0,
    deudaObjetivoParaPago: null,
    pagoAEditar: null,
    entidadParaEliminar: null,
    deudaParaEliminar: null,
    pagoParaEliminar: null,
};

const deudasEl = id => document.getElementById(id);

let busquedaTimer = null;

// ==================== HELPERS ====================

function aNumero(valor) {
    const numero = Number(valor);
    return Number.isFinite(numero) ? numero : 0;
}

function formatearNumero(valor) {
    return formatoNumero(aNumero(valor));
}

function monedaInfo(monedaId) {
    return deudasState.monedasMap[Number(monedaId)] || null;
}

function monedaSimbolo(monedaId) {
    return monedaInfo(monedaId)?.simbolo || "$";
}

function formatoMoneda(monto, monedaId) {
    return formatoMonto(monto, monedaSimbolo(monedaId));
}

function formatoAgregado(monto) {
    return formatoMontoAgregado(monto);
}

function fechaLegible(fecha) {
    return formatearFechaLegible(fecha);
}

function fechaInput(fecha) {
    return formatoFechaInput(fecha);
}

function tipoEntidadLabel(tipo) {
    return { persona: "Persona", empresa: "Empresa", otro: "Otro" }[tipo] || "Otro";
}

function estadoLabel(estado) {
    return { pendiente: "Pendiente", vencida: "Vencida", pagada: "Pagada" }[estado] || estado;
}

function iniciales(nombre) {
    return String(nombre || "")
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map(parte => parte[0])
        .slice(0, 2)
        .join("")
        .toUpperCase() || "?";
}

function cuentaPorId(cuentaId) {
    return deudasState.cuentasMap[Number(cuentaId)] || null;
}

function buscarDeuda(deudaId) {
    const deuda = (deudasState.entidad?.deudas || []).find(item => Number(item.id) === Number(deudaId));
    return deuda || null;
}

function abrirModal(id) {
    abrirModalCompartido(id);
}

function cerrarModal(id) {
    cerrarModalCompartido(id);
}

function bloquearBoton(boton, bloqueado, texto) {
    if (!boton) return;
    boton.disabled = bloqueado;
    if (texto) boton.textContent = texto;
    boton.classList.toggle("opacity-50", bloqueado);
    boton.classList.toggle("cursor-not-allowed", bloqueado);
}
