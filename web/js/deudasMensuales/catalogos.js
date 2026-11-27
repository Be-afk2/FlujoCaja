// Módulo: carga de datos, catálogos y filtros.

// ==================== CARGA PRINCIPAL ====================

async function dmCargarTodo() {
    try {
        const query = dmQueryLista();
        const queryResumen = dmQueryResumen();
        const [deudas, resumen] = await Promise.all([
            get(`deudas-mensuales/${query ? `?${query}` : ""}`),
            get(`deudas-mensuales/resumen${queryResumen ? `?${queryResumen}` : ""}`),
        ]);

        dmState.deudas = Array.isArray(deudas) ? deudas : [];
        dmState.resumen = resumen || null;

        const existe = dmState.deudas.some(deuda => Number(deuda.id) === Number(dmState.seleccionadaId));
        if (!existe) {
            dmState.seleccionadaId = dmState.deudas[0]?.id ?? null;
        }

        dmRenderResumen();
        dmRenderLista();

        if (dmState.seleccionadaId != null) {
            await dmCargarDetalle(dmState.seleccionadaId, true);
        } else {
            dmState.detalle = null;
            dmRenderDetalle();
        }
    } catch (error) {
        console.error("Error cargando deudas mensuales:", error);
        mostrarNotificacion(error.message || "No se pudieron cargar las deudas mensuales", "error");
        dmEl("dmListaVacia").classList.remove("hidden");
    }
}

// ==================== CATÁLOGOS Y FILTROS ====================

function dmPoblarFiltros() {
    const selectMoneda = dmEl("dmFiltroMoneda");
    selectMoneda.innerHTML = '<option value="todas">Todas las monedas</option>'
        + dmState.monedas.map(moneda => `<option value="${moneda.id}">${escaparHtml(moneda.nombre)} (${escaparHtml(moneda.simbolo)})</option>`).join("");

    const selectTipo = dmEl("dmFiltroTipo");
    selectTipo.innerHTML = '<option value="todas">Todas las categorías</option>'
        + dmState.tipos.map(tipo => `<option value="${tipo.id}">${escaparHtml(tipo.nombre)}</option>`).join("");
}

function dmPoblarEntidades() {
    const select = dmEl("dmEntidad");
    select.innerHTML = '<option value="">Sin entidad</option>'
        + dmState.entidades.map(entidad => `<option value="${entidad.id}">${escaparHtml(entidad.nombre)}</option>`).join("");
}

async function dmCargarCatalogos() {
    const [monedas, cuentas, tipos, entidades] = await Promise.all([
        getCached("monedas/"),
        getCached("cuentas/"),
        getCached("tipos/?cantidad=50"),
        getCached("entidades/"),
    ]);

    dmState.monedas = Array.isArray(monedas) ? monedas : [];
    dmState.cuentas = Array.isArray(cuentas) ? cuentas : [];
    dmState.tipos = Array.isArray(tipos) ? tipos : [];
    dmState.entidades = Array.isArray(entidades) ? entidades : [];

    dmState.monedasMap = Object.fromEntries(dmState.monedas.map(moneda => [Number(moneda.id), moneda]));
    dmState.cuentasMap = Object.fromEntries(dmState.cuentas.map(cuenta => [Number(cuenta.id), cuenta]));
    dmState.tiposMap = Object.fromEntries(dmState.tipos.map(tipo => [Number(tipo.id), tipo]));
    dmState.entidadesMap = Object.fromEntries(dmState.entidades.map(entidad => [Number(entidad.id), entidad]));

    dmPoblarFiltros();
    dmPoblarEntidades();

    const selectMonedaModal = dmEl("dmMoneda");
    selectMonedaModal.innerHTML = '<option value="">Seleccionar moneda</option>'
        + dmState.monedas.map(moneda => `<option value="${moneda.id}">${escaparHtml(moneda.nombre)} (${escaparHtml(moneda.simbolo)})</option>`).join("");

    const selectTipoModal = dmEl("dmTipo");
    selectTipoModal.innerHTML = '<option value="">Seleccionar categoría</option>'
        + dmState.tipos.map(tipo => `<option value="${tipo.id}">${escaparHtml(tipo.nombre)}</option>`).join("");

    await Promise.all([
        cargarSelectorCuentas("dmCuentaDefault", null, dmState.cuentas),
        cargarSelectorCuentas("dmPagoCuenta", null, dmState.cuentas),
        cargarSelectorCuentas("dmLoteCuenta", null, dmState.cuentas),
    ]);

    dmEl("dmCuentaDefault").options[0].textContent = "Sin cuenta predeterminada";
}

function dmLimpiarFiltros() {
    dmState.filtros = {
        moneda: "todas",
        tipo: "todas",
        estado: "todas",
        modalidad: "todas",
        busqueda: "",
    };
    dmEl("dmFiltroMoneda").value = "todas";
    dmEl("dmFiltroTipo").value = "todas";
    dmEl("dmFiltroEstado").value = "todas";
    dmEl("dmFiltroModalidad").value = "todas";
    dmEl("dmBusqueda").value = "";
    dmCargarTodo();
}
