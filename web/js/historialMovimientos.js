const histTamanoPagina = 25;
const histEstado = {
    pagina: 1,
    total: 0,
    filtros: new URLSearchParams(),
    cuentas: new Map(),
    tipos: new Map(),
    monedas: new Map(),
    solicitud: 0,
};

const histEl = id => document.getElementById(id);

async function histTodasCategorias() {
    const categorias = [];
    for (let pagina = 1; ; pagina++) {
        const lote = await getCached(`tipos/?pagina=${pagina}&cantidad=100`);
        categorias.push(...lote);
        if (lote.length < 100) return categorias;
    }
}

function histOpciones(id, elementos, etiqueta) {
    const select = histEl(id);
    elementos.forEach(item => {
        const opcion = document.createElement('option');
        opcion.value = item.id;
        opcion.textContent = etiqueta(item);
        select.appendChild(opcion);
    });
}

async function histCargarCatalogos() {
    const [cuentas, tipos, monedas] = await Promise.all([
        getCached('cuentas/'),
        histTodasCategorias(),
        getCached('monedas/'),
    ]);
    histEstado.cuentas = new Map(cuentas.map(cuenta => [cuenta.id, cuenta]));
    histEstado.tipos = new Map(tipos.map(tipo => [tipo.id, tipo.nombre]));
    histEstado.monedas = new Map(monedas.map(moneda => [moneda.id, moneda]));
    histOpciones('histCuenta', cuentas, cuenta => cuenta.nombre);
    histOpciones('histTipo', tipos, tipo => tipo.nombre);
    histOpciones('histMoneda', monedas, moneda => moneda.nombre);
}

function histLeerFiltros() {
    const filtros = new URLSearchParams();
    const desde = histEl('histDesde').value;
    const hasta = histEl('histHasta').value;
    if (desde && hasta && desde > hasta) {
        histEl('histMensaje').textContent = 'La fecha desde debe ser anterior o igual a la fecha hasta.';
        return null;
    }
    if (desde) filtros.set('fecha_desde', fechaParaAPI(desde));
    if (hasta) filtros.set('fecha_hasta', fechaParaAPI(hasta));
    [
        ['histClase', 'es_ingreso'],
        ['histTipo', 'tipo_id'],
        ['histCuenta', 'cuenta_id'],
        ['histMoneda', 'moneda_id'],
        ['histDeuda', 'es_deuda'],
    ].forEach(([id, campo]) => {
        const valor = histEl(id).value;
        if (valor !== '') filtros.set(campo, valor);
    });
    return filtros;
}

function histRenderFilas(movimientos) {
    const cuerpo = histEl('histFilas');
    cuerpo.replaceChildren();
    movimientos.forEach(mov => {
        const cuenta = histEstado.cuentas.get(mov.cuenta_id);
        const moneda = histEstado.monedas.get(cuenta?.moneda_id);
        const fila = document.createElement('tr');
        const valores = [
            formatearFechaLegible(mov.fecha),
            histEstado.tipos.get(mov.tipo_id) || 'Categoría desconocida',
            mov.descripcion || '—',
            cuenta?.nombre || 'Cuenta desconocida',
            mov.es_ingreso ? 'Ingreso' : 'Gasto',
            formatearDinero(mov.monto, moneda?.simbolo || '$'),
        ];
        valores.forEach((valor, indice) => {
            const celda = document.createElement('td');
            celda.className = 'px-4 py-3 text-sm text-slate-300';
            if (indice >= 4) celda.classList.add(mov.es_ingreso ? 'text-emerald-500' : 'text-rose-400');
            if (indice === 5) celda.classList.add('text-right');
            celda.textContent = valor;
            fila.appendChild(celda);
        });
        cuerpo.appendChild(fila);
    });
}

function histActualizarBotones(cargando = false) {
    histEl('histAnterior').disabled = cargando || histEstado.pagina <= 1;
    histEl('histSiguiente').disabled = cargando || histEstado.pagina * histTamanoPagina >= histEstado.total;
}

async function histCargar() {
    const solicitud = ++histEstado.solicitud;
    const query = new URLSearchParams(histEstado.filtros);
    query.set('pagina', String(histEstado.pagina));
    query.set('cantidad', String(histTamanoPagina));
    histEl('histMensaje').textContent = 'Cargando movimientos...';
    histEl('histFilas').replaceChildren();
    histEl('histPagina').textContent = '';
    histActualizarBotones(true);
    try {
        const respuesta = await get(`movimientos/?${query}`);
        if (solicitud !== histEstado.solicitud) return;
        histEstado.total = respuesta.total;
        histRenderFilas(respuesta.data);
        const paginas = Math.max(1, Math.ceil(respuesta.total / histTamanoPagina));
        histEl('histMensaje').textContent = respuesta.total
            ? `${respuesta.total} movimientos encontrados`
            : 'No hay movimientos para estos filtros.';
        histEl('histPagina').textContent = `Página ${histEstado.pagina} de ${paginas}`;
    } catch (error) {
        if (solicitud !== histEstado.solicitud) return;
        histEstado.total = 0;
        histEl('histMensaje').textContent = error.message || 'No se pudieron cargar los movimientos.';
    } finally {
        if (solicitud === histEstado.solicitud) histActualizarBotones();
    }
}

async function histIniciar() {
    histActualizarBotones(true);
    histEl('historialFiltros').addEventListener('submit', event => {
        event.preventDefault();
        const filtros = histLeerFiltros();
        if (!filtros) return;
        histEstado.filtros = filtros;
        histEstado.pagina = 1;
        histCargar();
    });
    histEl('histLimpiar').addEventListener('click', () => {
        histEl('historialFiltros').reset();
        histEstado.filtros = new URLSearchParams();
        histEstado.pagina = 1;
        histCargar();
    });
    histEl('histAnterior').addEventListener('click', () => {
        if (histEstado.pagina > 1) {
            histEstado.pagina--;
            histCargar();
        }
    });
    histEl('histSiguiente').addEventListener('click', () => {
        if (histEstado.pagina * histTamanoPagina < histEstado.total) {
            histEstado.pagina++;
            histCargar();
        }
    });
    histEl('histExportar').addEventListener('click', async () => {
        const boton = histEl('histExportar');
        boton.disabled = true;
        try {
            await downloadFile(`movimientos/export?${histEstado.filtros}`, `movimientos_${fechaHoyISO()}.csv`);
        } catch (error) {
            histEl('histMensaje').textContent = error.message || 'No se pudo exportar el historial.';
        } finally {
            boton.disabled = false;
        }
    });
    try {
        await histCargarCatalogos();
        await histCargar();
    } catch (error) {
        histEl('histMensaje').textContent = error.message || 'No se pudieron cargar los filtros.';
    }
}

document.addEventListener('DOMContentLoaded', histIniciar);
