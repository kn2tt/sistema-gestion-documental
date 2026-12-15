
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
    // DIAGNÓSTICO TEMPORAL DE SESIÓN
    // =========================================

    const DIAGNOSTICO_KEY = "sgd_session_diagnostic";
    const MAX_REGISTROS_DIAGNOSTICO = 200;

    function registrarDiagnostico(evento, detalles = {}) {
        try {
            const registros = JSON.parse(
                localStorage.getItem(DIAGNOSTICO_KEY) || "[]"
            );

            registros.push({
                fecha: new Date().toISOString(),
                evento,
                pagina: window.location.pathname,
                estadoPagina: document.visibilityState,
                ...detalles
            });

            localStorage.setItem(
                DIAGNOSTICO_KEY,
                JSON.stringify(
                    registros.slice(-MAX_REGISTROS_DIAGNOSTICO)
                )
            );
        } catch (error) {
            console.warn(
                "No se pudo guardar el diagnóstico de sesión:",
                error
            );
        }
    }

    registrarDiagnostico("logout_js_inicializado");

    document.addEventListener("visibilitychange", function () {
        registrarDiagnostico("visibilitychange", {
            paginaOculta: document.hidden
        });
    });

    window.addEventListener("pageshow", function (event) {
        registrarDiagnostico("pageshow", {
            restauradaDesdeCache: event.persisted
        });
    });

    window.addEventListener("pagehide", function (event) {
        registrarDiagnostico("pagehide", {
            persistidaEnCache: event.persisted
        });
    });

    window.addEventListener("focus", function () {
        registrarDiagnostico("window_focus");
    });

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

        registrarDiagnostico(
            "redireccion_por_sesion_expirada",
            { motivo }
        );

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

                registrarDiagnostico(
                    "verificacion_sesion_tras_401",
                    {
                        motivo,
                        estadoHTTP: respuesta.status,
                        ok: respuesta.ok
                    }
                );

                if (respuesta.status === 401) {
                    redirigirPorSesionExpirada(
                        `${motivo}. Verificación de /auth/me: HTTP 401`
                    );
                    return;
                }

                if (respuesta.ok) {
                    registrarDiagnostico(
                        "sesion_vigente_tras_401",
                        { motivo }
                    );
                    return;
                }

                // Otros errores no demuestran que la sesión haya expirado.
                registrarDiagnostico(
                    "verificacion_sesion_resultado_no_concluyente",
                    {
                        motivo,
                        estadoHTTP: respuesta.status
                    }
                );

            } catch (error) {
                registrarDiagnostico(
                    "error_verificando_sesion_tras_401",
                    {
                        motivo,
                        mensaje: error?.message || "Error de conexión"
                    }
                );
            }
        })();

        try {
            await verificacionSesionEnCurso;
        } finally {
            verificacionSesionEnCurso = null;
        }
    }

    // =========================================
    // INTERCEPTAR Y REGISTRAR RESPUESTAS API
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

            if (esPeticionAPI) {
                const ruta = urlPeticion.pathname;

                if (
                    respuesta.status === 401 ||
                    respuesta.status === 403 ||
                    ruta.endsWith("/auth/me")
                ) {
                    registrarDiagnostico("respuesta_api", {
                        metodo: metodo.toUpperCase(),
                        endpoint: ruta,
                        estadoHTTP: respuesta.status,
                        ok: respuesta.ok
                    });
                }

                if (
                    respuesta.status === 401 &&
                    !cerrandoSesion
                ) {
                    const motivo = (
                        `HTTP 401 en ${metodo.toUpperCase()} ${ruta}`
                    );

                    // Si el propio endpoint de autenticación devuelve 401,
                    // la sesión realmente no está siendo reconocida.
                    if (ruta.endsWith("/auth/me")) {
                        redirigirPorSesionExpirada(motivo);
                    } else {
                        // Comprobar primero si la sesión continúa vigente.
                        await verificarSesionAntesDeRedirigir(motivo);
                    }
                }
            }

            return respuesta;

        } catch (error) {
            if (esPeticionAPI) {
                registrarDiagnostico("error_red_api", {
                    metodo: metodo.toUpperCase(),
                    endpoint: urlPeticion.pathname,
                    mensaje: error?.message || "Error de conexión"
                });
            }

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

})();
