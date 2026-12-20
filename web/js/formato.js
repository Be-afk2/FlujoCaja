// Utilidades de formato compartidas por las páginas.

function escaparHtml(valor) {
    return String(valor ?? '').replace(/[&<>"']/g, caracter => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
    }[caracter]));
}

function formatoNumero(valor, locale = 'es-AR', opciones = {}) {
    const numero = Number(valor);
    return (Number.isFinite(numero) ? numero : 0).toLocaleString(locale, {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
        ...opciones,
    });
}

function formatoMonto(monto, simbolo = '$', locale = 'es-AR') {
    return `${simbolo} ${formatoNumero(monto, locale)}`;
}

function formatoMontoAgregado(monto, locale = 'es-AR') {
    return `Σ ${formatoNumero(monto, locale)}`;
}

function formatearDinero(monto, simbolo = '$') {
    return `${simbolo}${formatoNumero(monto, 'en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
}

function fechaParaAPI(iso) {
    if (!iso) return null;
    const [anio, mes, dia] = String(iso).split('-');
    return `${dia}-${mes}-${anio}`;
}

function formatearFechaLegible(iso) {
    if (!iso) return '—';
    const [anio, mes, dia] = String(iso).slice(0, 10).split('-');
    return `${dia}/${mes}/${anio}`;
}

function formatoFechaInput(fecha) {
    return fecha ? String(fecha).slice(0, 10) : '';
}

function fechaHoyISO() {
    const hoy = new Date();
    const mes = String(hoy.getMonth() + 1).padStart(2, '0');
    const dia = String(hoy.getDate()).padStart(2, '0');
    return `${hoy.getFullYear()}-${mes}-${dia}`;
}

function observarCambioDeDia(alCambiar) {
    let ultimoDia = fechaHoyISO();
    const comprobar = () => {
        const hoy = fechaHoyISO();
        if (hoy === ultimoDia) return;
        ultimoDia = hoy;
        alCambiar();
    };
    document.addEventListener('visibilitychange', comprobar);
    window.addEventListener('focus', comprobar);
    window.setInterval(comprobar, 60000);
}
