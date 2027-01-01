(function () {
    "use strict";

    const logoutButton = document.getElementById("logoutButton");

    if (!logoutButton) {
        return;
    }

    const API_URL = (
        logoutButton.dataset.apiUrl ||
        "https://sistema-gestion-documental-dtnr.onrender.com"
    ).replace(/\/$/, "");

    const LOGIN_URL = logoutButton.dataset.loginUrl || "../index.html";

    // =========================================
    // CONTROL DE SESIÓN
    // =========================================

    let cerrandoSesion = false;
    let intervaloActividad = null;
    let redirigiendoPorExpiracion = false;
    let verificacionSesionEnCurso = null;

    function redirigirPorSesionExpirada(
        motivo = "motivo_no_especificado"
    ) {
        if (cerrandoSesion || redirigiendoPorExpiracion) {
            return;
        }

        redirigiendoPorExpiracion = true;

        clearInterval(intervaloActividad);

        const rutaActual =
            window.location.pathname +
            window.location.search +
            window.location.hash;

        const coincidencia = window.location.pathname.match(
            /\/(administrador|tecnico|documentador)\//
        );

        if (coincidencia) {
            const posicion = coincidencia.index;
            const basePath = window.location.pathname.substring(
                0,
                posicion
            );

            const rutaPermitida = [
                `${basePath}/administrador/`,
                `${basePath}/tecnico/`,
                `${basePath}/documentador/`
            ];

            const rutaValida = rutaPermitida.some(
                prefijo => window.location.pathname.startsWith(prefijo)
            );

            if (rutaValida) {
                sessionStorage.setItem(
                    "return_after_login",
                    rutaActual
                );
            }
        }

        sessionStorage.setItem("session_expired", "1");

        const urlLogin = new URL(
            LOGIN_URL,
            window.location.href
        );

        urlLogin.searchParams.set("expired", "1");

        window.location.replace(urlLogin.href);
    }

    // =========================================
    // VERIFICAR SESIÓN ANTES DE REDIRIGIR
    // =========================================

    async function verificarSesionAntesDeRedirigir(motivo) {
        if (cerrandoSesion || redirigiendoPorExpiracion) {
            return;
        }

        // Evitar varias verificaciones simultáneas.
        if (verificacionSesionEnCurso) {
            return verificacionSesionEnCurso;
        }

        verificacionSesionEnCurso = (async function () {
            try {
                const respuesta = await fetchOriginal(
                    `${API_URL}/auth/me`,
                    {
                        method: "GET",
                        credentials: "include",
                        cache: "no-store"
                    }
                );

                if (respuesta.status === 401) {
                    redirigirPorSesionExpirada(
                        `${motivo}. Verificación de /auth/me: HTTP 401`
                    );
                }

            } catch (error) {
                // Un error de conexión no demuestra que la sesión haya expirado.
            }
        })();

        try {
            await verificacionSesionEnCurso;
        } finally {
            verificacionSesionEnCurso = null;
        }
    }

    // =========================================
    // INTERCEPTAR RESPUESTAS API
    // =========================================

    const fetchOriginal = window.fetch.bind(window);

    window.fetch = async function (...args) {
        const entrada = args[0];

        const urlOriginal = entrada instanceof Request
            ? entrada.url
            : entrada instanceof URL
                ? entrada.href
                : entrada;

        const metodo = args[1]?.method ||
            (entrada instanceof Request ? entrada.method : "GET");

        let urlPeticion;

        try {
            urlPeticion = new URL(
                urlOriginal,
                window.location.href
            );
        } catch (error) {
            return fetchOriginal(...args);
        }

        const origenAPI = new URL(
            API_URL,
            window.location.href
        ).origin;

        const esPeticionAPI = urlPeticion.origin === origenAPI;

        try {
            const respuesta = await fetchOriginal(...args);

            if (
                esPeticionAPI &&
                respuesta.status === 401 &&
                !cerrandoSesion
            ) {
                const ruta = urlPeticion.pathname;

                const motivo = (
                    `HTTP 401 en ${metodo.toUpperCase()} ${ruta}`
                );

                // Si /auth/me devuelve 401, la sesión no está vigente.
                if (ruta.endsWith("/auth/me")) {
                    redirigirPorSesionExpirada(motivo);
                } else {
                    // Comprobar primero si la sesión continúa vigente.
                    await verificarSesionAntesDeRedirigir(motivo);
                }
            }

            return respuesta;

        } catch (error) {
            throw error;
        }
    };

    // =========================================
    // REGISTRO AUTOMÁTICO DE ACTIVIDAD
    // =========================================

    async function registrarActividad() {
        if (cerrandoSesion) {
            return;
        }

        try {
            await fetch(`${API_URL}/auth/me`, {
                method: "GET",
                credentials: "include",
                cache: "no-store"
            });
        } catch (error) {
            // No mostrar notificaciones por fallos temporales.
        }
    }

    // Registrar actividad al ingresar a una página.
    registrarActividad();

    // Mantener actualizada la actividad cada 30 segundos.
    intervaloActividad = setInterval(
        registrarActividad,
        30000
    );

    // Registrar actividad cuando se vuelve a la pestaña.
    document.addEventListener("visibilitychange", function () {
        if (!document.hidden) {
            registrarActividad();
        }
    });

    // =========================================
    // CREAR MODAL AUTOMÁTICAMENTE
    // =========================================

    const modalHTML = `
        <div
            class="modal fade"
            id="logoutConfirmModal"
            tabindex="-1"
            aria-labelledby="logoutConfirmModalLabel"
            aria-hidden="true"
        >
            <div class="modal-dialog modal-dialog-centered">
                <div class="modal-content">

                    <div class="modal-header">
                        <h5
                            class="modal-title"
                            id="logoutConfirmModalLabel"
                        >
                            Cerrar sesión
                        </h5>

                        <button
                            type="button"
                            class="btn-close"
                            data-bs-dismiss="modal"
                            aria-label="Cerrar"
                            id="logoutCloseButton"
                        ></button>
                    </div>

                    <div class="modal-body">
                        <div class="text-center">

                            <div class="mb-3">
                                <i
                                    class="bi bi-box-arrow-right"
                                    style="font-size: 32px; color: #dc2626;"
                                ></i>
                            </div>

                            <p
                                class="mb-2"
                                style="font-size: 14px; font-weight: 600;"
                            >
                                ¿Deseas cerrar tu sesión?
                            </p>

                            <p
                                class="text-muted mb-0"
                                style="font-size: 13px;"
                            >
                                Tendrás que volver a iniciar sesión para acceder al sistema.
                            </p>

                        </div>
                    </div>

                    <div class="modal-footer">

                        <button
                            type="button"
                            class="btn btn-light"
                            data-bs-dismiss="modal"
                            id="logoutCancelButton"
                        >
                            Cancelar
                        </button>

                        <button
                            type="button"
                            class="btn btn-danger"
                            id="confirmLogoutButton"
                        >
                            <i class="bi bi-box-arrow-right"></i>
                            Cerrar sesión
                        </button>

                    </div>

                </div>
            </div>
        </div>
    `;

    document.body.insertAdjacentHTML("beforeend", modalHTML);

    // =========================================
    // ELEMENTOS DEL MODAL
    // =========================================

    const modalElement = document.getElementById(
        "logoutConfirmModal"
    );

    const confirmButton = document.getElementById(
        "confirmLogoutButton"
    );

    const closeButton = document.getElementById(
        "logoutCloseButton"
    );

    const cancelButton = document.getElementById(
        "logoutCancelButton"
    );

    const logoutModal = bootstrap.Modal.getOrCreateInstance(
        modalElement
    );

    // =========================================
    // ABRIR MODAL
    // =========================================

    logoutButton.addEventListener("click", function () {
        if (cerrandoSesion) {
            return;
        }

        logoutModal.show();
    });

    // =========================================
    // CONFIRMAR CIERRE DE SESIÓN
    // =========================================

    confirmButton.addEventListener("click", async function () {
        if (cerrandoSesion) {
            return;
        }

        const textoOriginal = confirmButton.innerHTML;

        try {
            cerrandoSesion = true;

            confirmButton.disabled = true;

            confirmButton.innerHTML = `
                <span
                    class="spinner-border spinner-border-sm me-2"
                    aria-hidden="true"
                ></span>
                Cerrando sesión...
            `;

            closeButton.disabled = true;
            cancelButton.disabled = true;

            // Obtener token CSRF.
            const csrfResponse = await fetch(
                `${API_URL}/auth/csrf`,
                {
                    method: "GET",
                    credentials: "include"
                }
            );

            if (!csrfResponse.ok) {
                throw new Error(
                    "No se pudo validar la solicitud de cierre de sesión."
                );
            }

            const csrfData = await csrfResponse.json();

            if (!csrfData.csrf_token) {
                throw new Error(
                    "No se pudo obtener el token de seguridad."
                );
            }

            // Ejecutar cierre de sesión.
            const logoutResponse = await fetch(
                `${API_URL}/auth/logout`,
                {
                    method: "POST",
                    credentials: "include",
                    headers: {
                        "X-CSRF-Token": csrfData.csrf_token
                    }
                }
            );

            if (!logoutResponse.ok) {
                throw new Error(
                    "No se pudo cerrar la sesión."
                );
            }

            // Limpiar cualquier ruta guardada por una sesión expirada.
            sessionStorage.removeItem("return_after_login");
            sessionStorage.removeItem("session_expired");
            localStorage.removeItem("qdt_tema");

            // Volver al inicio de sesión.
            window.location.replace(LOGIN_URL);

        } catch (error) {
            console.error(
                "Error al cerrar sesión:",
                error
            );

            cerrandoSesion = false;

            confirmButton.disabled = false;
            confirmButton.innerHTML = textoOriginal;

            closeButton.disabled = false;
            cancelButton.disabled = false;

            window.mostrarNotificacion(
                error.message,
                "error",
                "No se pudo cerrar sesión"
            );
        }
    });

    // =========================================
    // LIMPIAR ERRORES AL CERRAR EL MODAL
    // =========================================

    modalElement.addEventListener(
        "hidden.bs.modal",
        function () {
            const mensajeError = modalElement.querySelector(
                ".logout-error-message"
            );

            if (mensajeError) {
                mensajeError.remove();
            }
        }
    );

    // =========================================
    // CENTRO DE NOTIFICACIONES
    // =========================================

    const centroNotificaciones = document.createElement("script");

    centroNotificaciones.src = (
        "../shared/js/centro-notificaciones.js"
    );

    document.body.appendChild(centroNotificaciones);


    // =========================================
    // PREFERENCIAS PERSONALES
    // =========================================

    async function inicializarPreferencias() {
        const usuarioMenu = document.querySelector(".topbar-user");

        if (!usuarioMenu) {
            return;
        }

        const menuHTML = `
            <div class="personal-preferences-menu" id="personalPreferencesMenu" hidden>
                <div class="preferences-heading">
                    <strong>Preferencias personales</strong>
                </div>

                <div class="preferences-section">
                    <span class="preferences-label">Tema de la interfaz</span>

                    <div class="preferences-theme-options">
                        <button type="button" data-theme-value="claro">
                            <i class="bi bi-sun"></i>
                            Claro
                        </button>

                        <button type="button" data-theme-value="oscuro">
                            <i class="bi bi-moon"></i>
                            Oscuro
                        </button>
                    </div>
                </div>

                <div class="preferences-email" id="preferencesEmailSection" hidden>
                    <label>
                        <span>
                            <strong>Correo de confirmación</strong>
                            <small>Recibir un correo al registrar una actividad nueva.</small>
                        </span>

                        <input type="checkbox" id="preferencesEmailToggle">
                    </label>
                </div>
            </div>
        `;

        const contenedor = usuarioMenu.parentElement;

        if (!contenedor) {
            return;
        }

        contenedor.classList.add("personal-preferences-container");

        contenedor.insertAdjacentHTML("beforeend", menuHTML);

        const menu = document.getElementById(
            "personalPreferencesMenu"
        );

        const emailSection = document.getElementById(
            "preferencesEmailSection"
        );

        const emailToggle = document.getElementById(
            "preferencesEmailToggle"
        );

        const themeButtons = menu.querySelectorAll(
            "[data-theme-value]"
        );

        function aplicarTema(tema) {
            if (tema !== "oscuro" && tema !== "claro") {
                return;
            }

            // Actualizar inmediatamente la apariencia.
            if (typeof window.aplicarTemaQDT === "function") {
                window.aplicarTemaQDT(tema);
            } else {
                document.documentElement.dataset.theme = tema;
                document.documentElement.style.colorScheme =
                    tema === "oscuro" ? "dark" : "light";
            }

            // Mantener una copia local para las siguientes navegaciones.
            try {
                localStorage.setItem("qdt_tema", tema);
            } catch (error) {
                console.warn("No se pudo guardar el tema localmente.", error);
            }

            themeButtons.forEach(button => {
                button.classList.toggle(
                    "active",
                    button.dataset.themeValue === tema
                );
            });
        }


        async function actualizarPreferencias(datos) {
            const csrfResponse = await fetch(
                `${API_URL}/auth/csrf`,
                {
                    method: "GET",
                    credentials: "include",
                    cache: "no-store"
                }
            );

            if (!csrfResponse.ok) {
                throw new Error("No se pudo obtener el token de seguridad.");
            }

            const csrfData = await csrfResponse.json();

            if (!csrfData.csrf_token) {
                throw new Error("No se obtuvo el token CSRF.");
            }

            const response = await fetch(
                `${API_URL}/preferencias/`,
                {
                    method: "PATCH",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json",
                        "X-CSRF-Token": csrfData.csrf_token
                    },
                    body: JSON.stringify(datos)
                }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.detail || "No se pudieron guardar las preferencias."
                );
            }

            return result;
        }

        try {
            const response = await fetch(
                `${API_URL}/preferencias/`,
                {
                    method: "GET",
                    credentials: "include",
                    cache: "no-store"
                }
            );

            if (!response.ok) {
                throw new Error("No se pudieron consultar las preferencias.");
            }

            const preferencias = await response.json();

            aplicarTema(preferencias.tema || "claro");

            if (preferencias.correo_confirmacion_actividad !== null) {
                emailSection.hidden = false;

                emailToggle.checked =
                    preferencias.correo_confirmacion_actividad;
            }

        } catch (error) {
            console.error("Error al cargar preferencias:", error);
        }

        usuarioMenu.setAttribute("role", "button");
        usuarioMenu.setAttribute("tabindex", "0");
        usuarioMenu.setAttribute("aria-haspopup", "true");
        usuarioMenu.setAttribute("aria-expanded", "false");

        function alternarMenu() {
            menu.hidden = !menu.hidden;

            usuarioMenu.setAttribute(
                "aria-expanded",
                String(!menu.hidden)
            );
        }

        usuarioMenu.addEventListener("click", alternarMenu);

        usuarioMenu.addEventListener("keydown", event => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                alternarMenu();
            }
        });

        document.addEventListener("click", event => {
            if (
                !usuarioMenu.contains(event.target) &&
                !menu.contains(event.target)
            ) {
                menu.hidden = true;
                usuarioMenu.setAttribute("aria-expanded", "false");
            }
        });

        themeButtons.forEach(button => {
            button.addEventListener("click", async () => {
                const tema = button.dataset.themeValue;

                const temaAnterior =
                    document.documentElement.dataset.theme || "claro";

                themeButtons.forEach(item => {
                    item.disabled = true;
                });

                // Aplicar primero el cambio visual.
                aplicarTema(tema);

                try {
                    await actualizarPreferencias({ tema });

                    window.mostrarNotificacion?.(
                        "Tema actualizado correctamente.",
                        "success"
                    );

                } catch (error) {
                    // Si falla el servidor, recuperar el tema anterior.
                    aplicarTema(temaAnterior);

                    window.mostrarNotificacion?.(
                        error.message,
                        "error"
                    );

                } finally {
                    themeButtons.forEach(item => {
                        item.disabled = false;
                    });
                }
            });
        });


        emailToggle.addEventListener("change", async () => {
            const valorAnterior = !emailToggle.checked;

            emailToggle.disabled = true;

            try {
                await actualizarPreferencias({
                    correo_confirmacion_actividad: emailToggle.checked
                });

                window.mostrarNotificacion?.(
                    "Preferencia de correo actualizada.",
                    "success"
                );

            } catch (error) {
                emailToggle.checked = valorAnterior;

                window.mostrarNotificacion?.(
                    error.message,
                    "error"
                );

            } finally {
                emailToggle.disabled = false;
            }
        });
    }

    inicializarPreferencias();

})();
