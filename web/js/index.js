
// ==================== CONSTANTES ====================
const ROUTES = {
    PANEL_CONTROL: "pages/panelControl.html",
    LOGIN: "pages/login.html",
};

const API_ENDPOINTS = {
    TOKEN_LIFE: "health/token",
};


// ==================== INICIALIZACIÓN ====================
document.addEventListener("DOMContentLoaded", async () => {
    mostrarInfoDebug()
    try {
        const sesionValida = await validarYRedireccionarSesion();
        if (!sesionValida) {
            redirigir(ROUTES.LOGIN);
        }
    } catch (error) {
        console.error("Error en validación de sesión:", error);
        redirigir(ROUTES.LOGIN);
    }
});


// ==================== GESTIÓN DE SESIÓN ====================

/**
 * Valida la sesión y redirige al panel de control si es válida.
 * Valida el token que exista en el almacenamiento de esta sesión.
 * @returns {Promise<boolean>} - True si la sesión es válida
 */
async function validarYRedireccionarSesion() {
    // El token puede estar solo en sessionStorage cuando el usuario no
    // seleccionó "Recordar sesión". Validarlo sin convertirlo en persistente.
    if (!obtenerToken()) {
        console.log("✗ No hay token local");
        return false;
    }

    if (await verificarTokenLife()) {
        console.log("✓ Token local válido");
        redirigir(ROUTES.PANEL_CONTROL);
        return true;
    }

    console.log("✗ El token local no es válido");
    return false;
}

/**
 * Verifica que el token sea válido en la API.
 * @returns {Promise<boolean>} - True si el token es válido
 */
async function verificarTokenLife() {
    try {
        const token = obtenerToken();
        
        if (!token) {
            console.warn("⚠ Token no encontrado");
            cerrarSesion();
            return false;
        }

        const response = await get(API_ENDPOINTS.TOKEN_LIFE);
        console.log("Respuesta de vida del token:", response);
        if (response?.status !== "true") {
            console.warn("⚠ Token inválido o expirado");
            cerrarSesion();
            return false;
        }

        return true;
    } catch (error) {
        console.error("Error verificando vida del token:", error);
        cerrarSesion();
        return false;
    }
}

// ==================== UTILIDADES ====================

/**
 * Redirige a la URL especificada.
 * @param {string} url - La URL a la que redirigir
 */
function redirigir(url) {
    window.location.href = url;
}

/**
 * Muestra información de depuración sobre la sesión.
 */
function mostrarInfoDebug() {
    console.group("📊 Información de Sesión");
    console.log("Token:", obtenerToken() || "No disponible");
    console.log("Sesión recordada:", localStorage.getItem("remember_session"));
    console.log("Memoria:", performance.memory || "No disponible");
    console.groupEnd();
}

