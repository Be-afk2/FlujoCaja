const COMPONENT_CACHE_PREFIX = 'flujocaja:component:v3:';

function leerComponenteCache(file) {
    try {
        return sessionStorage.getItem(`${COMPONENT_CACHE_PREFIX}${file}`);
    } catch (error) {
        console.warn('No se pudo leer el cache de componentes:', error);
        return null;
    }
}

function guardarComponenteCache(file, html) {
    try {
        sessionStorage.setItem(`${COMPONENT_CACHE_PREFIX}${file}`, html);
    } catch (error) {
        console.warn('No se pudo guardar el cache de componentes:', error);
    }
}

function mostrarEsqueletoComponente(element) {
    element.innerHTML = `
        <div class="p-6 space-y-4" aria-hidden="true">
            <div class="h-8 w-32 rounded bg-slate-800 animate-pulse"></div>
            <div class="space-y-2 pt-4">
                <div class="h-10 rounded-lg bg-slate-800/70 animate-pulse"></div>
                <div class="h-10 rounded-lg bg-slate-800/70 animate-pulse"></div>
                <div class="h-10 rounded-lg bg-slate-800/70 animate-pulse"></div>
            </div>
        </div>`;
}

function prepararComponente(element) {
    if (element.querySelector('.sidebar-link')) {
        marcarMenuActivo();
        // Estos valores dependen de la sesión y se cargan aparte del HTML base.
        void cargarNombreUsuario();
        void cargarBadgeDeudasMensuales();
    }
}

async function cargarComponente(element, file, htmlActual = null) {
    try {
        const response = await fetch(file, { cache: 'no-cache' });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const html = await response.text();
        if (html === htmlActual) return;
        guardarComponenteCache(file, html);
        element.innerHTML = html;
        prepararComponente(element);
    } catch (error) {
        console.warn(`No se pudo cargar el componente ${file}:`, error);
        if (!htmlActual) {
            element.innerHTML = '<p class="p-6 text-sm text-slate-500">Menú no disponible</p>';
        }
    }
}

function loadComponents() {
    const elementos = document.querySelectorAll('[data-component]');
    const pendientes = [];

    for (const element of elementos) {
        const file = element.getAttribute('data-component');
        const htmlCacheado = leerComponenteCache(file);
        if (htmlCacheado) {
            element.innerHTML = htmlCacheado;
            prepararComponente(element);
            pendientes.push(cargarComponente(element, file, htmlCacheado));
            continue;
        }

        // El contenido de la página aparece de inmediato; el componente llega
        // en segundo plano y se conserva para las siguientes navegaciones.
        mostrarEsqueletoComponente(element);
        pendientes.push(cargarComponente(element, file));
    }

    return Promise.all(pendientes);
}

/**
 * Marca con un brillo de selección el ítem del menú lateral
 * que corresponde a la página actual.
 */
function marcarMenuActivo() {
    const paginaActual = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase()

    document.querySelectorAll('.sidebar-link').forEach(link => {
        const href = (link.getAttribute('href') || '').split('/').pop().split('?')[0].toLowerCase()
        if (href === paginaActual) {
            link.classList.add('sidebar-active')
        }
    })
}

/**
 * Muestra en el menú lateral la cantidad de cuotas mensuales vencidas.
 */
async function cargarBadgeDeudasMensuales() {
    const badge = document.getElementById('badgeDeudasMensuales');
    if (!badge || typeof get !== 'function' || typeof obtenerToken !== 'function' || !obtenerToken()) return;

    try {
        const resumen = typeof getCached === 'function'
            ? await getCached('deudas-mensuales/resumen', 30000)
            : await get('deudas-mensuales/resumen');
        const cantidad = Number(resumen?.vencidas?.cantidad) || 0;
        badge.textContent = String(cantidad);
        badge.classList.toggle('hidden', cantidad === 0);
        badge.title = cantidad === 1 ? '1 cuota vencida' : `${cantidad} cuotas vencidas`;
    } catch (error) {
        badge.classList.add('hidden');
        console.warn('No se pudo cargar el badge de deudas mensuales:', error.message);
    }
}

window.addEventListener('deudas-mensuales-actualizadas', cargarBadgeDeudasMensuales);

async function cargarNombreUsuario() {
    const nombreEl = document.getElementById('userName');
    if (!nombreEl || typeof get !== 'function') return;

    try {
        const sesion = typeof getCached === 'function'
            ? await getCached('auth', 45000)
            : await get('auth');
        if (sesion?.user?.name) {
            nombreEl.textContent = sesion.user.name;
        }
    } catch (error) {
        console.warn('No se pudo cargar el nombre de usuario:', error.message);
    }
}

function prepararMenuCompacto() {
    const sidebar = document.querySelector('[data-purpose="sidebar"]');
    if (!sidebar) return;
    if (!sidebar.id) sidebar.id = 'menuLateral';
    document.body.classList.add('sidebar-responsive');

    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'menu-compacto';
    boton.textContent = '☰  Menú';
    boton.setAttribute('aria-controls', sidebar.id);
    boton.setAttribute('aria-expanded', 'false');

    const fondo = document.createElement('button');
    fondo.type = 'button';
    fondo.className = 'menu-fondo';
    fondo.tabIndex = -1;
    fondo.setAttribute('aria-label', 'Cerrar menú');

    function mostrarMenu(abierto) {
        sidebar.classList.toggle('sidebar-abierto', abierto);
        fondo.classList.toggle('activo', abierto);
        boton.setAttribute('aria-expanded', String(abierto));
    }

    boton.addEventListener('click', () => mostrarMenu(!sidebar.classList.contains('sidebar-abierto')));
    fondo.addEventListener('click', () => mostrarMenu(false));
    sidebar.addEventListener('click', event => {
        if (event.target.closest('a')) mostrarMenu(false);
    });
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && sidebar.classList.contains('sidebar-abierto')) {
            mostrarMenu(false);
            boton.focus();
        }
    });
    window.matchMedia('(min-width: 768px)').addEventListener('change', event => {
        if (event.matches) mostrarMenu(false);
    });
    document.body.prepend(boton, fondo);
}

prepararMenuCompacto()
loadComponents()
