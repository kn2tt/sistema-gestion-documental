(function () {
    "use strict";

    document.addEventListener("DOMContentLoaded", async function () {

        const mount = document.getElementById("sidebarMount");

        if (!mount) {
            return;
        }

        const sidebarUrl = mount.dataset.sidebarUrl;
        const base = mount.dataset.base;
        const active = mount.dataset.active;
        const loginUrl = mount.dataset.loginUrl;

        try {

            const response = await fetch(sidebarUrl);

            if (!response.ok) {
                throw new Error("No se pudo cargar el menú de navegación.");
            }

            let html = await response.text();

            html = html
                .replaceAll("{{BASE}}", base)
                .replaceAll("{{LOGIN_URL}}", loginUrl);

            mount.outerHTML = html;

            // Marcar la opción activa.
            if (active) {

                const activeItem = document.querySelector(
                    `[data-menu-key="${active}"]`
                );

                activeItem?.classList.add("active");
            }

            // Menú móvil.
            const sidebar = document.getElementById("sidebar");

            const mobileMenuButton = document.getElementById(
                "mobileMenuButton"
            );

            const sidebarOverlay = document.getElementById(
                "sidebarOverlay"
            );

            function abrirSidebar() {
                sidebar?.classList.add("show");
                sidebarOverlay?.classList.add("show");
            }

            function cerrarSidebar() {
                sidebar?.classList.remove("show");
                sidebarOverlay?.classList.remove("show");
            }

            mobileMenuButton?.addEventListener(
                "click",
                abrirSidebar
            );

            sidebarOverlay?.addEventListener(
                "click",
                cerrarSidebar
            );

            sidebar?.querySelectorAll(".nav-item").forEach(item => {
                item.addEventListener("click", cerrarSidebar);
            });

            // Cargar el cierre de sesión después de insertar el sidebar.
            const logoutScript = document.createElement("script");

            logoutScript.src = new URL(
                mount?.dataset.logoutScript ||
                "../../shared/js/logout.js",
                document.baseURI
            ).href;

            logoutScript.onload = function () {

                // Cargar el centro de notificaciones después
                // de que exista el botón de cerrar sesión.
                const notificationsScript = document.createElement("script");

                notificationsScript.src = new URL(
                    "centro-notificaciones.js",
                    logoutScript.src
                ).href;

                document.body.appendChild(notificationsScript);
            };

            document.body.appendChild(logoutScript);

        } catch (error) {

            console.error("Error al cargar el sidebar:", error);

            mount.innerHTML = `
                <div class="alert alert-danger m-3">
                    No se pudo cargar el menú del sistema.
                    Recarga la página para intentarlo nuevamente.
                </div>
            `;
        }

    });

})();
