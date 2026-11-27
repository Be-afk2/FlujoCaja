/** @type {import('tailwindcss').Config} */
module.exports = {
    darkMode: "class",
    content: [
        "./web/**/*.html",
        "./web/js/**/*.js",
        "!./web/vendor/**",
    ],
    theme: {
        extend: {
            colors: {
                // Tema base (antes repetido en cada página)
                primary: "#10b981",
                "background-dark": "#0f172a",
                "background-light": "#0a192f",
                "card-dark": "#1e293b",
                "border-dark": "#334155",
                // Paleta navy de CrearCuenta
                "navy-muted": "#112240",
                "navy-light": "#233554",
                // Paleta del splash (index.html)
                surface: "#0c1324",
                "on-surface": "#dce1fb",
                "primary-container": "#10b981",
                "secondary-container": "#3c4a5e",
                "navy-border": "#1e293b",
                "emerald-glow": "#34d399",
                "on-primary": "#003824",
                "on-primary-container": "#00422b",
                "on-surface-variant": "#bbcabf",
                // Paleta de panelControl / transacciones
                brand: {
                    DEFAULT: "#10b77f",
                    600: "#059666",
                },
                // Paleta de cuentas
                dark: {
                    900: "#0f172a",
                    800: "#1e293b",
                },
            },
            spacing: {
                "stack-sm": "8px",
                "base": "4px",
                "stack-lg": "32px",
            },
            fontFamily: {
                sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
                display: ["Inter", "sans-serif"],
                "label-caps": ["ui-monospace", "SFMono-Regular", "monospace"],
                "body-sm": ["Inter"],
                "headline-xl": ["Inter", "sans-serif"],
            },
            fontSize: {
                "label-caps": [
                    "12px",
                    {
                        lineHeight: "16px",
                        letterSpacing: "0.05em",
                        fontWeight: "500",
                    },
                ],
                "body-sm": [
                    "14px",
                    {
                        lineHeight: "20px",
                        fontWeight: "400",
                    },
                ],
                "headline-xl": [
                    "48px",
                    {
                        lineHeight: "56px",
                        letterSpacing: "-0.02em",
                        fontWeight: "700",
                    },
                ],
            },
        },
    },
};
