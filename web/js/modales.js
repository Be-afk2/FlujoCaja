// Control común de modales: foco inicial, foco atrapado, Escape y backdrop.
const focoAnteriorPorModal = new WeakMap();

function modalVisible(modal) {
    return modal && !modal.classList.contains('hidden');
}

function modalActivo() {
    return [...document.querySelectorAll('[role="dialog"]')].reverse().find(modalVisible) || null;
}

function elementosEnfocables(modal) {
    return [...modal.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )].filter(elemento => elemento.getClientRects().length > 0);
}

function abrirModalCompartido(id) {
    const modal = document.getElementById(id);
    if (!modal) return;

    focoAnteriorPorModal.set(modal, document.activeElement);
    modal.classList.remove('hidden');
    const objetivo = elementosEnfocables(modal)[0] || modal;
    if (objetivo === modal && !modal.hasAttribute('tabindex')) modal.setAttribute('tabindex', '-1');
    objetivo.focus();
}

function cerrarModalCompartido(id) {
    const modal = document.getElementById(id);
    if (!modal) return;

    modal.classList.add('hidden');
    const anterior = focoAnteriorPorModal.get(modal);
    if (anterior?.isConnected && typeof anterior.focus === 'function') anterior.focus();
}

function inicializarModales() {
    if (document.documentElement.dataset.modalesInicializados === 'true') return;
    document.documentElement.dataset.modalesInicializados = 'true';

    document.addEventListener('click', event => {
        const botonCerrar = event.target.closest('.modal-cerrar, [data-dm-cerrar]');
        if (botonCerrar) {
            const id = botonCerrar.dataset.modal
                || botonCerrar.dataset.dmCerrar
                || botonCerrar.closest('[role="dialog"]')?.id;
            if (id) cerrarModalCompartido(id);
            return;
        }

        const modal = event.target.closest('[role="dialog"]');
        if (modal && event.target === modal) cerrarModalCompartido(modal.id);
    });

    document.addEventListener('keydown', event => {
        const modal = modalActivo();
        if (!modal) return;

        if (event.key === 'Escape') {
            event.preventDefault();
            cerrarModalCompartido(modal.id);
            return;
        }

        if (event.key !== 'Tab') return;
        const enfocables = elementosEnfocables(modal);
        if (!enfocables.length) {
            event.preventDefault();
            modal.focus();
            return;
        }

        const primero = enfocables[0];
        const ultimo = enfocables[enfocables.length - 1];
        if (event.shiftKey && (document.activeElement === primero || !modal.contains(document.activeElement))) {
            event.preventDefault();
            ultimo.focus();
        } else if (!event.shiftKey && (document.activeElement === ultimo || !modal.contains(document.activeElement))) {
            event.preventDefault();
            primero.focus();
        }
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', inicializarModales, { once: true });
} else {
    inicializarModales();
}
