
(() => {
    "use strict";

    const root = document.documentElement;

    function obtenerTemaLocal() {
        try {
            const tema = localStorage.getItem("qdt_tema");

            if (tema === "oscuro" || tema === "claro") {
                return tema;
            }
        } catch (error) {
            console.warn("No se pudo recuperar el tema guardado.", error);
        }

        return null;
    }

    function aplicarTemaInicial(tema) {
        if (tema !== "oscuro" && tema !== "claro") {
            return;
        }

        // Aplicar el tema antes de que se carguen las hojas CSS.
        root.dataset.theme = tema;
        root.style.colorScheme = tema === "oscuro" ? "dark" : "light";

        // Estilos críticos para evitar el primer renderizado en blanco.
        let style = document.getElementById("qdt-theme-initial-style");

        if (!style) {
            style = document.createElement("style");
            style.id = "qdt-theme-initial-style";
            document.head.appendChild(style);
        }

        if (tema === "oscuro") {
            style.textContent = `
                html[data-theme="oscuro"],
                html[data-theme="oscuro"] body {
                    background-color: #0f172a !important;
                    color: #e2e8f0;
                    color-scheme: dark;
                }

                html[data-theme="oscuro"] .app-layout,
                html[data-theme="oscuro"] .main-content {
                    background-color: #0f172a;
                }
            `;
        } else {
            style.textContent = `
                html[data-theme="claro"],
                html[data-theme="claro"] body {
                    background-color: #f8fafc;
                    color: #1e293b;
                    color-scheme: light;
                }
            `;
        }
    }

    const temaGuardado = obtenerTemaLocal();

    if (temaGuardado) {
        aplicarTemaInicial(temaGuardado);
    }

    // Permite que logout.js sincronice el tema sin esperar otra carga.
    window.aplicarTemaQDT = aplicarTemaInicial;
})();
