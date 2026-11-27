// ==================== CONFIGURACIÓN ====================
const CONFIG = {
    baseUrl: 'http://127.0.0.1:8000/',
    timeout: 5000,
    headers: {
        'Content-Type': 'application/json'
    }
};

const TOKEN_KEY = "auth_token";
const CACHE_KEY_PREFIX = "flujocaja:catalog:";
const DEFAULT_CACHE_TTL_MS = 45000;
const inFlightRequests = new Map();
let cacheGeneration = 0;

const THEME_KEY = "app_theme";

function aplicarTemaGlobal() {
    const tema = localStorage.getItem(THEME_KEY) || "dark";
    document.documentElement.classList.toggle("dark", tema === "dark");
}

aplicarTemaGlobal();

function guardarToken(token) {
    invalidateCatalogCache(true);
    sessionStorage.setItem(TOKEN_KEY, token);
    if (localStorage.getItem("remember_session") === "true") {
        localStorage.setItem(TOKEN_KEY, token);
    } else {
        // No conservar un token anterior recordado cuando el usuario inicia
        // sesión con "Recordar sesión" desactivado. obtenerToken() usa
        // localStorage como fallback al abrir una ventana nueva.
        localStorage.removeItem(TOKEN_KEY);
    }
}

function obtenerToken() {
    return sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY);
}

function cerrarSesion() {
    invalidateCatalogCache(true);
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem('deudas_mensuales_badge_cache');
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem("remember_session");
}

// ==================== UTILIDADES ====================

/**
 * Escapa texto para insertarlo de forma segura dentro de HTML.
 * @param {*} valor
 * @returns {string}
 */
function escaparHtml(valor) {
    return String(valor ?? '').replace(/[&<>"']/g, caracter => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
    }[caracter]));
}

/**
 * Realiza una petición HTTP genérica a la API.
 * @param {string} path - Ruta de la petición (sin incluir baseUrl)
 * @param {Object} options - Opciones de configuración
 * @param {string} options.method - Método HTTP (GET, POST, PUT, DELETE)
 * @param {Object} options.data - Datos a enviar en el cuerpo (para POST/PUT)
 * @param {Object} options.headers - Headers adicionales a enviar
 * @returns {Promise<Object>} Respuesta parseada como JSON
 * @throws {Error} Si la petición falla o la respuesta no es válida
 */
const PUBLIC_PATHS = ["auth/login", "auth/register", "health"];

function request(path, { method = 'GET', data = null, headers = {} } = {}) {
    const metodo = method.toUpperCase();
    const esSyncSinCambios = metodo === 'POST' && path === 'deudas-mensuales/sincronizar';
    const clave = `${metodo}:${path}:${data == null ? '' : JSON.stringify(data)}`;
    const pendiente = inFlightRequests.get(clave);
    if (pendiente) return pendiente;

    // Invalidar al comenzar una escritura para que ninguna lectura posterior
    // reutilice catálogos anteriores mientras la mutación está en curso.
    if (metodo !== 'GET' && !esSyncSinCambios) invalidateCatalogCache();

    const url = `${CONFIG.baseUrl}${path}`;
    const requestPromise = (async () => {
        const requestHeaders = { ...CONFIG.headers, ...headers };
        const token = obtenerToken();
        if (token && !PUBLIC_PATHS.includes(path)) {
            requestHeaders["Authorization"] = `Bearer ${token}`;
        }

        const options = {
            method: metodo,
            headers: requestHeaders,
            signal: AbortSignal.timeout(CONFIG.timeout)
        };

        if (data && (metodo === 'POST' || metodo === 'PUT')) {
            options.body = JSON.stringify(data);
        }

        try {
            const response = await fetch(url, options);

            if (response.status === 401 && !PUBLIC_PATHS.includes(path)) {
                cerrarSesion();
                redirigirLogin();
            }

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({
                    error: `HTTP ${response.status}: ${response.statusText}`,
                    status: response.status,
                    path: url
                }));

                const error = new Error(errorData.error || errorData.message || errorData.detail || 'Error en la petición');
                error.status = errorData.status || response.status;
                error.data = errorData;
                throw error;
            }

            const resultado = await response.json();
            if (
                metodo !== 'GET' &&
                (!esSyncSinCambios || Number(resultado?.cuotas_creadas) > 0)
            ) invalidateCatalogCache();
            return resultado;
        } catch (error) {
            console.error(`❌ Error en petición ${metodo} ${url}:`, error);
            throw error;
        }
    })();

    inFlightRequests.set(clave, requestPromise);
    requestPromise.then(
        () => { if (inFlightRequests.get(clave) === requestPromise) inFlightRequests.delete(clave); },
        () => { if (inFlightRequests.get(clave) === requestPromise) inFlightRequests.delete(clave); }
    );
    return requestPromise;
}

function invalidateCatalogCache(clearAllRequests = false) {
    cacheGeneration += 1;
    try {
        for (let i = sessionStorage.length - 1; i >= 0; i -= 1) {
            const key = sessionStorage.key(i);
            if (key?.startsWith(CACHE_KEY_PREFIX)) sessionStorage.removeItem(key);
        }
    } catch (error) {
        console.warn('No se pudo limpiar el cache de catálogos:', error);
    }
    for (const key of inFlightRequests.keys()) {
        if (clearAllRequests || key.startsWith('GET:')) inFlightRequests.delete(key);
    }
}

/** Lee y cachea una respuesta de catálogo en sessionStorage. */
async function getCached(path, ttlMs = DEFAULT_CACHE_TTL_MS) {
    const cacheKey = `${CACHE_KEY_PREFIX}${path}`;
    const ahora = Date.now();
    try {
        const guardado = JSON.parse(sessionStorage.getItem(cacheKey) || 'null');
        if (
            guardado &&
            Object.prototype.hasOwnProperty.call(guardado, 'value') &&
            ahora - guardado.timestamp < ttlMs
        ) {
            return guardado.value;
        }
        sessionStorage.removeItem(cacheKey);
    } catch (_) {
        try { sessionStorage.removeItem(cacheKey); } catch (error) { /* storage no disponible */ }
    }

    const generacion = cacheGeneration;
    const value = await request(path, { method: 'GET' });
    if (generacion === cacheGeneration) {
        try {
            sessionStorage.setItem(cacheKey, JSON.stringify({ timestamp: Date.now(), value }));
        } catch (error) {
            console.warn('No se pudo guardar el cache de catálogos:', error);
        }
    }
    return value;
}

/**
 * Función para hacer una petición GET a una ruta específica.
 * @param {string} path - La ruta a la cual se realizará la petición.
 * @returns {Promise<Object>} - Una promesa que resuelve con la respuesta de la petición.
 */
async function get(path) {
    return request(path, { method: 'GET' });
}

/**
 * Función para hacer una petición POST a una ruta específica con datos opcionales.
 * @param {string} path - La ruta a la cual se realizará la petición.
 * @param {Object} data - Los datos que se enviarán en la petición (opcional).
 * @returns {Promise<Object>} - Una promesa que resuelve con la respuesta de la petición.
 */
async function post(path, data = {}) {
    return request(path, { method: 'POST', data });
}

/** Genera cuotas recurrentes pendientes antes de cargar vistas de deudas. */
async function sincronizarDeudasMensuales() {
    const resultado = await post('deudas-mensuales/sincronizar');
    if (Number(resultado?.cuotas_creadas) > 0) {
        window.dispatchEvent(new CustomEvent('deudas-mensuales-actualizadas'));
    }
    return resultado;
}

/**
 * Función para hacer una petición DELETE a una ruta específica.
 * @param {string} path - La ruta a la cual se realizará la petición.
 * @returns {Promise<Object>} - Una promesa que resuelve con la respuesta de la petición.
 */
async function deleteRequest(path) {
    return request(path, { method: 'DELETE' });
}

/**
 * Función para hacer una petición PUT a una ruta específica con datos.
 * @param {string} path - La ruta a la cual se realizará la petición.
 * @param {Object} data - Los datos que se enviarán en la petición.
 * @returns {Promise<Object>} - Una promesa que resuelve con la respuesta de la petición.
 */
async function putRequest(path, data = {}) {
    return request(path, { method: 'PUT', data });
}

/**
 * Descarga un archivo binario desde la API con el token de sesión.
 * @param {string} path - Ruta del endpoint (ej: 'datos/backup').
 * @param {string} nombreArchivo - Nombre con el que se guarda el archivo.
 */
async function downloadFile(path, nombreArchivo) {
    const token = obtenerToken();
    const response = await fetch(`${CONFIG.baseUrl}${path}`, {
        headers: token ? { "Authorization": `Bearer ${token}` } : {}
    });

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: `HTTP ${response.status}` }));
        throw new Error(errorData.error || 'Error al descargar el archivo');
    }

    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nombreArchivo;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

/**
 * Sube un archivo (multipart) a la API con el token de sesión.
 * @param {string} path - Ruta del endpoint (ej: 'datos/restaurar').
 * @param {File} file - Archivo a enviar.
 * @returns {Promise<Object>} Respuesta JSON.
 */
async function uploadFile(path, file) {
    const token = obtenerToken();
    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch(`${CONFIG.baseUrl}${path}`, {
        method: 'POST',
        headers: token ? { "Authorization": `Bearer ${token}` } : {},
        body: formData
    });

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: `HTTP ${response.status}` }));
        throw new Error(errorData.error || 'Error al subir el archivo');
    }

    const resultado = await response.json();
    invalidateCatalogCache();
    return resultado;
}

// ==================== HELPERS UI / DATOS ====================

/**
 * Redirige a la pantalla de login resolviendo la ruta según la ubicación actual.
 */
function redirigirLogin() {
    const estaEnPages = window.location.pathname.includes('/pages/');
    window.location.href = estaEnPages ? 'login.html' : 'pages/login.html';
}

/**
 * Formatea un monto como moneda con un símbolo dado.
 * @param {number} monto
 * @param {string} simbolo - Símbolo de la moneda (por defecto '$').
 * @returns {string}
 */
function formatearDinero(monto, simbolo = '$') {
    const numero = Number(monto) || 0;
    return simbolo + numero.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/**
 * Convierte fecha ISO (YYYY-MM-DD) al formato que espera la API (dd-mm-YYYY).
 * @param {string} iso - Fecha en formato YYYY-MM-DD (de input date) o vacío.
 * @returns {string|null} null si no hay fecha (la API usará hoy).
 */
function fechaParaAPI(iso) {
    if (!iso) return null;
    const [anio, mes, dia] = iso.split('-');
    return `${dia}-${mes}-${anio}`;
}

/**
 * Convierte una fecha ISO (YYYY-MM-DD) a formato de display dd/mm/YYYY.
 * @param {string} iso
 * @returns {string}
 */
function formatearFechaLegible(iso) {
    if (!iso) return '—';
    const [anio, mes, dia] = iso.split('-');
    return `${dia}/${mes}/${anio}`;
}

/**
 * Devuelve la fecha de hoy en formato ISO (YYYY-MM-DD).
 * @returns {string}
 */
function fechaHoyISO() {
    return new Date().toISOString().split('T')[0];
}

/**
 * Aplica el signo a un monto según si es ingreso o gasto.
 * @param {number} monto
 * @param {boolean} esIngreso
 * @returns {number}
 */
function montoConSigno(monto, esIngreso) {
    return esIngreso ? Math.abs(monto) : -Math.abs(monto);
}

/**
 * Alterna la apariencia de pestañas tipo Gasto/Ingreso.
 * @param {string} tabId - ID de la pestaña que se activa.
 * @param {string} activo - Clase CSS de la pestaña activa.
 * @param {string} inactivo - ID de la pestaña que se desactiva.
 */
function alternarTab(tabId, activo, inactivo) {
    document.getElementById(tabId).classList.add(activo);
    document.getElementById(tabId).classList.remove('text-slate-500');
    document.getElementById(inactivo).classList.remove(activo === 'income-active' ? 'expense-active' : 'income-active');
    document.getElementById(inactivo).classList.add('text-slate-500');
}

/**
 * Llena el selector de subtipos según el tipo seleccionado.
 * @param {string} selectId - ID del elemento select.
 * @param {number|null} tipoId - ID del tipo (o null para limpiar).
 * @param {number|null} seleccionado - ID de subtipo a preseleccionar.
 */
async function cargarSubtipos(selectId, tipoId, seleccionado = null) {
    const select = document.getElementById(selectId);
    if (!select) return;
    if (!tipoId) {
        select.innerHTML = '<option value="">Seleccionar subtipo</option>';
        return;
    }
    const resp = await getCached(`subtipos/?tipo_id=${tipoId}`);
    select.innerHTML = '<option value="">Seleccionar subtipo</option>' +
        (resp.subtipos || []).map(s =>
            `<option value="${s.id}" ${Number(s.id) === Number(seleccionado) ? 'selected' : ''}>${s.nombre}</option>`
        ).join('');
}

/**
 * Llena un <select> con las cuentas del usuario.
 * @param {string} selectId - ID del elemento select.
 * @param {number|null} seleccionado - ID de cuenta a preseleccionar.
 * @param {Array|null} cuentas - Lista ya cargada (opcional, evita otra petición).
 */
async function cargarSelectorCuentas(selectId, seleccionado = null, cuentas = null) {
    const select = document.getElementById(selectId);
    if (!select) return;
    const lista = cuentas || await getCached('cuentas/');
    select.innerHTML = '<option value="">Seleccionar cuenta</option>' +
        lista.map(c => `<option value="${c.id}" data-moneda="${c.moneda_id}" ${Number(c.id) === Number(seleccionado) ? 'selected' : ''}>${escaparHtml(c.nombre)}</option>`).join('');
    return lista;
}

/**
 * Llena un <select> con las monedas disponibles.
 * @param {string} selectId - ID del elemento select.
 * @param {number|null} seleccionado - ID de moneda a preseleccionar.
 * @param {Array|null} monedas - Lista ya cargada (opcional, evita otra petición).
 */
async function cargarSelectorMonedas(selectId, seleccionado = null, monedas = null) {
    const select = document.getElementById(selectId);
    if (!select) return;
    const lista = monedas || await getCached('monedas/');
    select.innerHTML = '<option value="">Seleccionar moneda</option>' +
        lista.map(m => `<option value="${m.id}" ${Number(m.id) === Number(seleccionado) ? 'selected' : ''}>${escaparHtml(m.nombre)} (${escaparHtml(m.simbolo)})</option>`).join('');
    return lista;
}

/**
 * Llena un <select> con los tipos de movimiento.
 * @param {string} selectId - ID del elemento select.
 * @param {number|null} seleccionado - ID de tipo a preseleccionar.
 */
async function cargarSelectorTipos(selectId, seleccionado = null) {
    const select = document.getElementById(selectId);
    if (!select) return;
    const tipos = await getCached('tipos/?cantidad=50');
    select.innerHTML = '<option value="">Seleccionar tipo</option>' +
        tipos.map(t => `<option value="${t.id}" ${Number(t.id) === Number(seleccionado) ? 'selected' : ''}>${t.nombre}</option>`).join('');
    return tipos;
}

/**
 * Renderiza una tabla de movimientos en un <tbody>.
 * @param {string} tbodyId - ID del tbody destino.
 * @param {Array} movimientos - Lista de MovimientoResponse.
 * @param {Object} opciones
 * @param {Object} opciones.cuentasMap - Mapa id -> nombre de cuenta.
 * @param {Object} opciones.tiposMap - Mapa id -> nombre de tipo.
 * @param {Object} opciones.simbolosMap - Mapa cuenta_id -> símbolo de moneda.
 * @param {boolean} opciones.conAcciones - Si mostrar botones Editar/Eliminar.
 * @param {Function|null} opciones.onEditar - Callback con el movimiento.
 * @param {Function|null} opciones.onEliminar - Callback con el movimiento.
 */
function renderTablaMovimientos(tbodyId, movimientos, { cuentasMap = {}, tiposMap = {}, simbolosMap = {}, conAcciones = false, onEditar = null, onEliminar = null } = {}) {
    const tbody = document.getElementById(tbodyId);
    if (!tbody) return;

    if (!movimientos || movimientos.length === 0) {
        tbody.innerHTML = `<tr><td colspan="${conAcciones ? 5 : 4}" class="px-4 py-8 text-center text-slate-500">No hay movimientos registrados.</td></tr>`;
        return;
    }

    tbody.innerHTML = movimientos.map(m => {
        const esIngreso = Number(m.monto) > 0;
        const simbolo = simbolosMap[m.cuenta_id] || '$';
        const montoHtml = `<span class="font-bold ${esIngreso ? 'text-emerald-500' : 'text-rose-500'}">${esIngreso ? '+' : ''}${formatearDinero(m.monto, simbolo)}</span>`;
        const nombreTipo = tiposMap[m.tipo_id] || `Tipo ${m.tipo_id}`;
        const nombreCuenta = cuentasMap[m.cuenta_id] || `Cuenta ${m.cuenta_id}`;
        const badgeDeuda = m.es_deuda
            ? '<span class="ml-2 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">Deuda</span>'
            : '';
        const acciones = conAcciones
            ? (m.es_deuda
                ? `<div class="flex justify-end">
                     <a href="deudas.html" class="px-3 py-1 text-xs font-semibold rounded-lg bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 transition-colors">Gestionar en Deudas</a>
                   </div>`
                : `<div class="flex gap-2 justify-end">
                     <button type="button" data-accion="editar" data-id="${m.id}" class="px-3 py-1 text-xs font-semibold rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 transition-colors">Editar</button>
                     <button type="button" data-accion="eliminar" data-id="${m.id}" class="px-3 py-1 text-xs font-semibold rounded-lg bg-rose-600/20 text-rose-400 hover:bg-rose-600/30 transition-colors">Eliminar</button>
                   </div>`)
            : '';
        return `<tr class="border-b border-slate-800">
            <td class="px-4 py-3 text-sm text-slate-400 whitespace-nowrap">${formatearFechaLegible(m.fecha)}</td>
            <td class="px-4 py-3 text-sm text-slate-200">${nombreTipo}${badgeDeuda}</td>
            <td class="px-4 py-3 text-sm text-slate-400">${nombreCuenta}</td>
            <td class="px-4 py-3 text-sm text-right">${montoHtml}</td>
            ${conAcciones ? `<td class="px-4 py-3">${acciones}</td>` : ''}
        </tr>`;
    }).join('');

    if (conAcciones) {
        tbody.querySelectorAll('[data-accion]').forEach(btn => {
            const id = Number(btn.getAttribute('data-id'));
            const mov = movimientos.find(x => Number(x.id) === id);
            btn.addEventListener('click', () => {
                if (btn.getAttribute('data-accion') === 'editar' && onEditar) onEditar(mov);
                if (btn.getAttribute('data-accion') === 'eliminar' && onEliminar) onEliminar(mov);
            });
        });
    }
}

