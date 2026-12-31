// Módulo: eventos e inicialización.

// ==================== EVENTOS ====================

function dmEnlazarEventos() {
    dmEl("dmBtnNuevaDeuda")?.addEventListener("click", () => dmAbrirModalDeuda());
    dmEl("dmBtnPagarAtrasadas")?.addEventListener("click", dmAbrirModalLote);
    dmEl("dmBtnPagarLote")?.addEventListener("click", dmPagarLote);

    dmEl("dmTabRecurrente")?.addEventListener("click", () => dmSetModoFormulario("recurrente"));
    dmEl("dmTabPlan")?.addEventListener("click", () => dmSetModoFormulario("cuotas"));
    dmEl("dmFormDeuda")?.addEventListener("submit", dmGuardarDeuda);
    dmEl("dmFormPago")?.addEventListener("submit", dmGuardarPago);

    dmEl("dmTipo")?.addEventListener("change", async event => {
        await cargarSubtipos("dmSubtipo", event.target.value, null);
    });

    dmEl("dmBtnConfirmarCancelar")?.addEventListener("click", dmConfirmarCancelar);
    dmEl("dmBtnConfirmarEliminar")?.addEventListener("click", dmConfirmarEliminar);
    dmEl("dmBtnConfirmarEliminarPago")?.addEventListener("click", dmConfirmarEliminarPago);

    dmEl("dmBtnCanceladas")?.addEventListener("click", () => {
        dmState.canceladasAbierto = !dmState.canceladasAbierto;
        dmRenderLista();
    });

    dmEl("dmFiltroMoneda")?.addEventListener("change", event => {
        dmState.filtros.moneda = event.target.value;
        dmCargarTodo();
    });
    dmEl("dmFiltroTipo")?.addEventListener("change", event => {
        dmState.filtros.tipo = event.target.value;
        dmCargarTodo();
    });
    dmEl("dmFiltroEstado")?.addEventListener("change", event => {
        dmState.filtros.estado = event.target.value;
        if (event.target.value === "canceladas") dmState.canceladasAbierto = true;
        dmRenderLista();
    });
    dmEl("dmFiltroModalidad")?.addEventListener("change", event => {
        dmState.filtros.modalidad = event.target.value;
        dmCargarTodo();
    });
    dmEl("dmBusqueda")?.addEventListener("input", event => {
        dmState.filtros.busqueda = event.target.value;
        clearTimeout(dmState.busquedaTimer);
        dmState.busquedaTimer = setTimeout(dmRenderLista, 150);
    });
    dmEl("dmBtnLimpiarFiltros")?.addEventListener("click", dmLimpiarFiltros);
    dmEl("dmBtnLimpiarVacio")?.addEventListener("click", dmLimpiarFiltros);

    dmEl("dmListaLote")?.addEventListener("change", dmActualizarTotalLote);

    dmEl("dmListaVencidas")?.addEventListener("click", dmManejarClickLista);
    dmEl("dmListaActivas")?.addEventListener("click", dmManejarClickLista);
    dmEl("dmListaCanceladas")?.addEventListener("click", dmManejarClickLista);

    dmEl("dmDetalleContenido")?.addEventListener("click", event => {
        const accion = event.target.closest("[data-dm-accion]");
        if (!accion) return;

        const tipo = accion.dataset.dmAccion;
        const cuotaId = accion.dataset.cuotaId ? Number(accion.dataset.cuotaId) : null;
        const pagoId = accion.dataset.pagoId ? Number(accion.dataset.pagoId) : null;

        if (tipo === "pagar-proxima") {
            const proxima = dmState.detalle?.proxima;
            if (proxima) dmAbrirModalPago(proxima.id);
        }
        if (tipo === "pagar-cuota" && cuotaId) dmAbrirModalPago(cuotaId);
        if (tipo === "pagar-atrasadas") dmAbrirModalLote(dmState.detalle?.id);
        if (tipo === "editar") dmAbrirModalDeuda(dmState.detalle?.id);
        if (tipo === "cancelar") dmAbrirConfirmarCancelar();
        if (tipo === "eliminar") dmAbrirConfirmarEliminar();
        if (tipo === "editar-pago" && cuotaId && pagoId) dmAbrirModalPago(cuotaId, pagoId);
        if (tipo === "eliminar-pago" && cuotaId && pagoId) dmAbrirConfirmarEliminarPago(cuotaId, pagoId);
    });
}

function dmManejarClickLista(event) {
    const tarjeta = event.target.closest("[data-dm-id]");
    if (tarjeta) dmSeleccionarDeuda(Number(tarjeta.dataset.dmId));
}

// ==================== INICIALIZACIÓN ====================

async function dmInit() {
    dmEnlazarEventos();
    observarCambioDeDia(async () => {
        try {
            await sincronizarDeudasMensuales();
            await dmCargarTodo();
        } catch (error) {
            mostrarNotificacion(error.message || "No se pudieron actualizar las cuotas", "error");
        }
    });

    try {
        await Promise.all([
            dmCargarCatalogos(),
            sincronizarDeudasMensuales(),
        ]);

        const params = new URLSearchParams(window.location.search);
        const deudaId = params.get("deuda");
        const entidadId = params.get("entidad");
        dmState.seleccionadaId = deudaId ? Number(deudaId) : null;
        dmState.entidadInicial = entidadId ? Number(entidadId) : null;
        dmState.nuevaAlIniciar = params.get("nueva") === "1";

        await dmCargarTodo();

        if (dmState.nuevaAlIniciar) {
            await dmAbrirModalDeuda();
            const url = new URL(window.location.href);
            url.searchParams.delete("nueva");
            url.searchParams.delete("entidad");
            window.history.replaceState(null, "", url.toString());
        }
    } catch (error) {
        console.error("Error inicializando deudas mensuales:", error);
        mostrarNotificacion(error.message || "No se pudieron cargar las deudas mensuales", "error");
        dmEl("dmListaVacia").classList.remove("hidden");
    }
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", dmInit);
} else {
    dmInit();
}
