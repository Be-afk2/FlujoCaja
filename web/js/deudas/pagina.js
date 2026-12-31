// Módulo: carga de datos, eventos e inicialización.

// ==================== CARGA Y EVENTOS ====================

async function recargarTodo() {
    const entidades = await getCached("entidades/");
    deudasState.entidades = Array.isArray(entidades) ? entidades : [];

    const existeSeleccionada = deudasState.entidades.some(
        entidad => Number(entidad.id) === Number(deudasState.entidadSeleccionadaId)
    );
    if (!existeSeleccionada) {
        deudasState.entidadSeleccionadaId = deudasState.entidades[0]?.id ?? null;
    }

    renderResumenGlobal();
    renderListaEntidades();

    const seleccionada = deudasState.entidadSeleccionadaId;
    const cargarDetalle = seleccionada != null
        ? cargarDetalleEntidad(seleccionada, true)
        : Promise.resolve().then(() => {
            deudasState.entidad = null;
            renderDetalleEntidad();
        });

    await Promise.all([cargarResumenMensuales(), cargarDetalle]);
}

function configurarFiltroMonedas() {
    const select = deudasEl("filtroMoneda");
    if (!select) return;

    const guardado = localStorage.getItem("filtroMoneda");
    const existeGuardado = guardado === "todas"
        || deudasState.monedas.some(moneda => String(moneda.id) === String(guardado));

    deudasState.filtroMoneda = existeGuardado
        ? guardado
        : deudasState.monedas[0] ? String(deudasState.monedas[0].id) : "todas";

    select.innerHTML = '<option value="todas">Todas las monedas</option>'
        + deudasState.monedas
            .map(moneda => `<option value="${moneda.id}">${escaparHtml(moneda.nombre)} (${escaparHtml(moneda.simbolo)})</option>`)
            .join("");
    select.value = deudasState.filtroMoneda;
}

function actualizarTabsTipo() {
    document.querySelectorAll(".tab-tipo").forEach(boton => {
        const activo = boton.dataset.tipo === deudasState.filtroTipoEntidad;
        boton.className = activo
            ? "tab-tipo flex-1 py-1.5 text-xs font-semibold rounded-lg text-slate-200 bg-slate-800 shadow-sm transition-all text-center"
            : "tab-tipo flex-1 py-1.5 text-xs font-semibold rounded-lg text-slate-400 hover:text-slate-200 transition-all text-center";
    });
}

async function cargarCatalogos() {
    const [monedas, cuentas] = await Promise.all([
        getCached("monedas/"),
        getCached("cuentas/"),
    ]);

    deudasState.monedas = Array.isArray(monedas) ? monedas : [];
    deudasState.cuentas = Array.isArray(cuentas) ? cuentas : [];
    deudasState.monedasMap = Object.fromEntries(
        deudasState.monedas.map(moneda => [Number(moneda.id), moneda])
    );
    deudasState.cuentasMap = Object.fromEntries(
        deudasState.cuentas.map(cuenta => [Number(cuenta.id), cuenta])
    );

    configurarFiltroMonedas();
}

function enlazarEventos() {
    deudasEl("btnNuevaEntidad")?.addEventListener("click", () => abrirModalEntidad(false));
    deudasEl("btnNuevaEntidadMini")?.addEventListener("click", () => abrirModalEntidad(false));
    deudasEl("btnEditarEntidad")?.addEventListener("click", () => abrirModalEntidad(true));
    deudasEl("btnEliminarEntidad")?.addEventListener("click", abrirEliminarEntidad);
    deudasEl("btnNuevaDeuda")?.addEventListener("click", () => abrirModalDeuda());

    deudasEl("formEntidad")?.addEventListener("submit", guardarEntidad);
    deudasEl("formDeuda")?.addEventListener("submit", guardarDeuda);
    deudasEl("formPago")?.addEventListener("submit", guardarPago);

    deudasEl("btnConfirmarEliminarEntidad")?.addEventListener("click", confirmarEliminarEntidad);
    deudasEl("btnConfirmarEliminarDeuda")?.addEventListener("click", confirmarEliminarDeuda);
    deudasEl("btnConfirmarEliminarPago")?.addEventListener("click", confirmarEliminarPago);

    deudasEl("btnDirCobrar")?.addEventListener("click", () => setDireccionDeuda("cobrar"));
    deudasEl("btnDirPagar")?.addEventListener("click", () => setDireccionDeuda("pagar"));

    deudasEl("checkMovimientoInicial")?.addEventListener("change", event => {
        const contenedor = deudasEl("contenedorCuentaInicial");
        if (deudasState.cuentas.length === 0) {
            event.target.checked = false;
            contenedor?.classList.remove("hidden");
        } else {
            contenedor?.classList.toggle("hidden", !event.target.checked);
        }
        actualizarExplicacionMovimiento();
    });

    deudasEl("selectMonedaDeuda")?.addEventListener("change", actualizarExplicacionMovimiento);
    deudasEl("selectCuentaInicial")?.addEventListener("change", actualizarExplicacionMovimiento);
    deudasEl("selectCuentaPago")?.addEventListener("change", () => {
        actualizarAvisoMonedaPago();
        calcularRestantePago();
    });
    deudasEl("inputMontoPago")?.addEventListener("input", calcularRestantePago);

    deudasEl("filtroMoneda")?.addEventListener("change", event => {
        deudasState.filtroMoneda = event.target.value;
        localStorage.setItem("filtroMoneda", deudasState.filtroMoneda);
        renderResumenGlobal();
        renderListaEntidades();
        renderDetalleEntidad();
        cargarResumenMensuales();
    });

    deudasEl("buscarEntidad")?.addEventListener("input", event => {
        deudasState.busquedaEntidad = event.target.value;
        clearTimeout(busquedaTimer);
        busquedaTimer = setTimeout(renderListaEntidades, 150);
    });

    document.querySelectorAll(".tab-tipo").forEach(boton => {
        boton.addEventListener("click", () => {
            deudasState.filtroTipoEntidad = boton.dataset.tipo;
            actualizarTabsTipo();
            renderListaEntidades();
        });
    });

    deudasEl("filtroDireccion")?.addEventListener("change", event => {
        deudasState.filtroDireccion = event.target.value;
        renderDeudasEntidad(deudasState.entidad);
    });
    deudasEl("filtroEstado")?.addEventListener("change", event => {
        deudasState.filtroEstado = event.target.value;
        renderDeudasEntidad(deudasState.entidad);
    });
    deudasEl("filtroOrden")?.addEventListener("change", event => {
        deudasState.filtroOrden = event.target.value;
        renderDeudasEntidad(deudasState.entidad);
    });

    deudasEl("listaEntidades")?.addEventListener("click", event => {
        if (event.target.closest('[data-accion="nueva-entidad"]')) {
            abrirModalEntidad(false);
            return;
        }
        const tarjeta = event.target.closest("[data-entidad-id]");
        if (tarjeta) seleccionarEntidad(Number(tarjeta.dataset.entidadId));
    });

    deudasEl("listaDeudasContainer")?.addEventListener("click", event => {
        const accion = event.target.closest("[data-accion]");
        if (!accion) return;

        const tipo = accion.dataset.accion;
        const deudaId = accion.dataset.deudaId ? Number(accion.dataset.deudaId) : null;
        const pagoId = accion.dataset.pagoId ? Number(accion.dataset.pagoId) : null;

        if (tipo === "nueva-deuda") abrirModalDeuda();
        if (tipo === "historial") toggleHistorial(deudaId);
        if (tipo === "pagar") abrirModalPago(deudaId);
        if (tipo === "editar-deuda") abrirModalDeuda(deudaId);
        if (tipo === "eliminar-deuda") abrirEliminarDeuda(deudaId);
        if (tipo === "editar-pago") abrirModalPago(deudaId, pagoId);
        if (tipo === "eliminar-pago") abrirEliminarPago(deudaId, pagoId);
    });

}

async function initDeudas() {
    enlazarEventos();

    try {
        await Promise.all([
            cargarCatalogos(),
            sincronizarDeudasMensuales(),
        ]);
        await recargarTodo();
    } catch (error) {
        console.error("Error inicializando deudas:", error);
        mostrarNotificacion(error.message || "No se pudieron cargar las deudas", "error");
        const contenedor = deudasEl("listaEntidades");
        if (contenedor) {
            contenedor.innerHTML = `
                <div class="text-center py-8 px-4 border border-rose-500/30 rounded-xl bg-rose-500/5 text-rose-400 text-xs">
                    No se pudieron cargar las entidades. Revisá la conexión con la API.
                </div>`;
        }
    }
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initDeudas);
} else {
    initDeudas();
}
