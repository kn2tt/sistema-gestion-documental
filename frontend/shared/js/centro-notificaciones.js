(function () {
    "use strict";

    const logoutButton = document.getElementById("logoutButton");

    if (
        !logoutButton ||
        window.__centroNotificacionesInicializado
    ) {
        return;
    }

    window.__centroNotificacionesInicializado = true;

    const API_URL = (
        logoutButton.dataset.apiUrl ||
        "https://sistema-gestion-documental-dtnr.onrender.com"
    ).replace(/\/$/, "");

    const rutaActual = window.location.pathname;

    const rol = rutaActual.includes("/administrador/")
        ? "administrador"
        : rutaActual.includes("/documentador/")
            ? "documentador"
            : "tecnico";

    const coincidenciaRol = rutaActual.match(
        /\/(administrador|tecnico|documentador)\//
    );

    const baseRol = coincidenciaRol
        ? rutaActual.substring(
            0,
            coincidenciaRol.index + coincidenciaRol[0].length
        )
        : "";

    // =========================================
    // CARGAR ESTILOS
    // =========================================

    const enlaceCSS = document.createElement("link");
    enlaceCSS.rel = "stylesheet";
    enlaceCSS.href = new URL(
        "../css/centro-notificaciones.css",
        document.currentScript.src
    ).href;

    document.head.appendChild(enlaceCSS);

    // =========================================
    // BOTÓN DE NOTIFICACIONES
    // =========================================

    const topbarRight = document.querySelector(".topbar-right");

    if (!topbarRight) return;

    let botonNotificaciones = topbarRight.querySelector(
        ".notification-button"
    );

    if (!botonNotificaciones) {
        botonNotificaciones = document.createElement("button");

        botonNotificaciones.type = "button";
        botonNotificaciones.className = (
            "topbar-button notification-button"
        );

        botonNotificaciones.title = "Notificaciones";
        botonNotificaciones.setAttribute(
            "aria-label",
            "Notificaciones"
        );

        botonNotificaciones.innerHTML = `
            <i class="bi bi-bell"></i>
            <span class="notification-dot"></span>
        `;

        const divisor = topbarRight.querySelector(
            ".topbar-divider"
        );

        topbarRight.insertBefore(
            botonNotificaciones,
            divisor || topbarRight.firstChild
        );
    }

    // =========================================
    // CONTENEDOR
    // =========================================

    let notificationWrapper = botonNotificaciones.closest(
        ".notification-center-wrapper"
    );

    if (!notificationWrapper) {
        notificationWrapper = document.createElement("div");

        notificationWrapper.className = "notification-center-wrapper";

        const padreBoton = botonNotificaciones.parentNode;

        padreBoton.insertBefore(
            notificationWrapper,
            botonNotificaciones
        );

        notificationWrapper.appendChild(botonNotificaciones);
    }

    const puntoRojo = botonNotificaciones.querySelector(
        ".notification-dot"
    );

    botonNotificaciones.setAttribute(
        "aria-expanded",
        "false"
    );

    // =========================================
    // PANEL
    // =========================================

    const panel = document.createElement("section");

    panel.className = "notification-center-panel";
    panel.hidden = true;

    panel.setAttribute(
        "aria-label",
        "Centro de notificaciones"
    );

    panel.innerHTML = `
        <div class="notification-center-header">
            <div>
                <strong>Notificaciones</strong>
                <span>Actividad reciente del sistema</span>
            </div>

            <button
                type="button"
                class="notification-center-read-all"
                id="notificationReadAll"
            >
                Marcar todas como leídas
            </button>
        </div>

        <div
            class="notification-center-list"
            id="notificationList"
        ></div>

        <div
            class="notification-center-empty"
            id="notificationEmpty"
            hidden
        >
            <i class="bi bi-bell-slash"></i>
            <strong>No tienes notificaciones</strong>
            <span>Cuando ocurra una actividad importante aparecerá aquí.</span>
        </div>
    `;

    notificationWrapper.appendChild(panel);

    const lista = panel.querySelector("#notificationList");
    const vacio = panel.querySelector("#notificationEmpty");

    const botonMarcarTodas = panel.querySelector(
        "#notificationReadAll"
    );

    let notificacionesActuales = [];
    let noLeidasActuales = 0;

    // =========================================
    // UTILIDADES
    // =========================================

    function actualizarIndicador(cantidad) {
        const hayNoLeidas = Number(cantidad) > 0;

        botonNotificaciones.classList.toggle(
            "has-unread",
            hayNoLeidas
        );

        if (puntoRojo) {
            puntoRojo.hidden = !hayNoLeidas;
        }

        botonNotificaciones.setAttribute(
            "aria-label",
            hayNoLeidas
                ? `Notificaciones, ${cantidad} sin leer`
                : "Notificaciones"
        );
    }


    function formatearFecha(fecha) {
        if (!fecha) return "";

        // El backend almacena las fechas sin zona horaria,
        // pero sus valores representan UTC.
        let fechaUTC = String(fecha).trim();

        const tieneZonaHoraria = /(?:Z|[+-]\d{2}:\d{2})$/i.test(fechaUTC);

        if (!tieneZonaHoraria) {
            fechaUTC += "Z";
        }

        const valor = new Date(fechaUTC);

        if (Number.isNaN(valor.getTime())) {
            return "";
        }

        return valor.toLocaleString("es-PE", {
            timeZone: "America/Lima",
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hour12: true
        });
    }


    function obtenerDestino(notificacion) {
        const id = notificacion.entidad_id;

        // =========================================
        // REGISTRO DE ACTIVIDADES
        // =========================================

        if (
            id &&
            notificacion.entidad_tipo === "actividad"
        ) {
            return (
                `${baseRol}actividades/detalle.html` +
                `?id=${encodeURIComponent(id)}`
            );
        }

        // =========================================
        // NOTIFICACIONES GENERALES
        // =========================================

        if (
            !id ||
            notificacion.entidad_tipo !== "asignacion"
        ) {
            return rol === "administrador"
                ? `${baseRol}dashboard.html`
                : `${baseRol}asignaciones.html`;
        }

        const parametro = `?id=${encodeURIComponent(id)}`;

        // =========================================
        // CHECKLIST
        // =========================================

        if (
            rol === "administrador" &&
            notificacion.tipo === "checklist_enviado"
        ) {
            return `${baseRol}detalle-evidencias.html${parametro}`;
        }

        // =========================================
        // DOCUMENTOS
        // =========================================

        if (
            rol === "administrador" &&
            notificacion.tipo === "documento_cargado"
        ) {
            return `${baseRol}detalle-documentos.html${parametro}`;
        }

        // =========================================
        // ASIGNACIONES
        // =========================================

        return `${baseRol}detalle-asignacion.html${parametro}`;
    }

    async function solicitar(url, opciones = {}) {
        const respuesta = await fetch(
            `${API_URL}${url}`,
            {
                ...opciones,
                credentials: "include",
                cache: "no-store",
                headers: {
                    ...(opciones.headers || {})
                }
            }
        );

        if (respuesta.status === 401) {
            return null;
        }

        const data = await respuesta.json().catch(
            () => ({})
        );

        if (!respuesta.ok) {
            throw new Error(
                data.detail || "No se pudo completar la operación."
            );
        }

        return data;
    }

    // =========================================
    // ELIMINAR NOTIFICACIÓN
    // =========================================

    async function eliminarNotificacion(item, elemento) {
        if (elemento.classList.contains("is-removing")) {
            return;
        }

        const indiceOriginal = notificacionesActuales.findIndex(
            notificacion => notificacion.id === item.id
        );

        if (indiceOriginal === -1) return;

        const boton = elemento.querySelector(
            ".notification-center-item"
        );

        if (boton) {
            boton.disabled = true;
        }

        // =====================================
        // ACTUALIZACIÓN VISUAL INMEDIATA
        // =====================================

        elemento.classList.add("is-removing");

        notificacionesActuales.splice(indiceOriginal, 1);

        if (!item.leida) {
            noLeidasActuales = Math.max(
                0,
                noLeidasActuales - 1
            );
        }

        actualizarIndicador(noLeidasActuales);

        vacio.hidden = notificacionesActuales.length > 0;
        lista.hidden = notificacionesActuales.length === 0;

        botonMarcarTodas.hidden = !notificacionesActuales.some(
            notificacion => !notificacion.leida
        );

        // Retirar el elemento después de su animación.
        window.setTimeout(function () {
            elemento.remove();
        }, 230);

        // =====================================
        // ELIMINACIÓN EN EL SERVIDOR
        // =====================================

        try {
            const resultado = await solicitar(
                `/notificaciones/${item.id}`,
                {
                    method: "DELETE"
                }
            );

            if (!resultado) {
                throw new Error(
                    "No se pudo validar tu sesión."
                );
            }

        } catch (error) {
            console.error(
                "No se pudo eliminar la notificación:",
                error
            );

            // =================================
            // RESTAURAR SI FALLA EL SERVIDOR
            // =================================

            const yaExiste = notificacionesActuales.some(
                notificacion => notificacion.id === item.id
            );

            if (!yaExiste) {
                notificacionesActuales.splice(
                    Math.min(
                        indiceOriginal,
                        notificacionesActuales.length
                    ),
                    0,
                    item
                );

                if (!item.leida) {
                    noLeidasActuales++;
                }
            }

            actualizarIndicador(noLeidasActuales);

            renderizarNotificaciones(
                notificacionesActuales
            );
        }
    }

    // =========================================
    // GESTO DE DESLIZAMIENTO
    // =========================================

    function configurarDeslizamiento(boton, elemento, item) {
        let inicioX = 0;
        let inicioY = 0;
        let desplazamientoX = 0;
        let arrastrando = false;
        let gestoHorizontal = false;
        let ignorarClick = false;
        let pointerId = null;

        const distanciaEliminar = 90;
        const desplazamientoMaximo = 120;

        boton.addEventListener("pointerdown", function (evento) {
            if (evento.button !== 0 && evento.pointerType === "mouse") {
                return;
            }

            if (elemento.classList.contains("is-removing")) {
                return;
            }

            inicioX = evento.clientX;
            inicioY = evento.clientY;

            desplazamientoX = 0;
            arrastrando = true;
            gestoHorizontal = false;
            pointerId = evento.pointerId;

            boton.classList.add("is-dragging");

            try {
                boton.setPointerCapture(pointerId);
            } catch (_) {
                // Algunos navegadores pueden no permitir capturar el puntero.
            }
        });

        boton.addEventListener("pointermove", function (evento) {
            if (!arrastrando || evento.pointerId !== pointerId) {
                return;
            }

            const diferenciaX = evento.clientX - inicioX;
            const diferenciaY = evento.clientY - inicioY;

            if (
                !gestoHorizontal &&
                Math.abs(diferenciaX) > 8 &&
                Math.abs(diferenciaX) > Math.abs(diferenciaY)
            ) {
                gestoHorizontal = true;
            }

            if (!gestoHorizontal) return;

            elemento.classList.add("is-swiping");

            desplazamientoX = Math.max(
                -desplazamientoMaximo,
                Math.min(0, diferenciaX)
            );

            boton.style.transform = (
                `translateX(${desplazamientoX}px)`
            );

            boton.style.transition = "none";

            if (evento.cancelable) {
                evento.preventDefault();
            }
        });

        function finalizarGesto(evento) {
            if (!arrastrando || evento.pointerId !== pointerId) {
                return;
            }

            arrastrando = false;

            boton.classList.remove("is-dragging");
            elemento.classList.remove("is-swiping");

            boton.style.transition = "";

            if (
                gestoHorizontal &&
                Math.abs(desplazamientoX) >= distanciaEliminar
            ) {
                ignorarClick = true;

                boton.style.transform = (
                    "translateX(-120%)"
                );

                elemento.classList.add("is-deleting");

                eliminarNotificacion(item, elemento);

            } else {
                boton.style.transform = "";

                if (gestoHorizontal) {
                    ignorarClick = true;

                    window.setTimeout(function () {
                        ignorarClick = false;
                    }, 350);
                }
            }

            pointerId = null;
            desplazamientoX = 0;
        }

        boton.addEventListener("pointerup", finalizarGesto);
        boton.addEventListener("pointercancel", finalizarGesto);

        boton.addEventListener("click", function (evento) {
            if (ignorarClick) {
                evento.preventDefault();
                evento.stopPropagation();

                ignorarClick = false;
            }
        }, true);
    }

    // =========================================
    // CREAR ELEMENTO
    // =========================================

    function crearElementoNotificacion(item) {
        const elemento = document.createElement("div");

        elemento.className = "notification-center-swipe";

        const accionEliminar = document.createElement("div");

        accionEliminar.className = (
            "notification-center-delete-action"
        );

        accionEliminar.innerHTML = `
            <i class="bi bi-trash3"></i>
            <span>Eliminar</span>
        `;

        const boton = document.createElement("button");

        boton.type = "button";

        boton.className = (
            "notification-center-item" +
            (item.leida ? "" : " unread")
        );

        const icono = document.createElement("span");
        icono.className = "notification-center-icon";

        const iconoInterno = document.createElement("i");
        iconoInterno.className = "bi bi-bell";

        icono.appendChild(iconoInterno);

        const contenido = document.createElement("span");
        contenido.className = "notification-center-content";

        const titulo = document.createElement("strong");
        titulo.textContent = item.titulo || "Notificación";

        const mensaje = document.createElement("span");
        mensaje.textContent = item.mensaje || "";

        const fecha = document.createElement("small");
        fecha.textContent = formatearFecha(
            item.fecha_creacion
        );

        contenido.appendChild(titulo);

        if (item.normalizacion_pendiente) {
            const advertencia = document.createElement("span");

            advertencia.className = "notification-normalization-warning";

            advertencia.innerHTML = `
                <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path
                        d="M10.35 3.85a1.9 1.9 0 0 1 3.3 0l7.1 12.3a1.9 1.9 0 0 1-1.65 2.85H4.9a1.9 1.9 0 0 1-1.65-2.85z"
                    />
                    <path d="M12 8v4.8"/>
                    <circle cx="12" cy="16.1" r=".75"/>
                </svg>

                <span>Requiere normalización</span>
            `;

            contenido.appendChild(advertencia);
        }

        contenido.append(mensaje, fecha);

        const indicador = document.createElement("span");
        indicador.className = "notification-center-unread-dot";

        boton.append(
            icono,
            contenido,
            indicador
        );

        configurarDeslizamiento(
            boton,
            elemento,
            item
        );

        boton.addEventListener("click", async function () {
            if (elemento.classList.contains("is-removing")) {
                return;
            }

            try {
                if (!item.leida) {
                    await solicitar(
                        `/notificaciones/${item.id}/leida`,
                        {
                            method: "PATCH"
                        }
                    );
                }

                // El administrador no debe abrir actividades
                // que ya fueron observadas y devueltas al técnico.
                if (
                    rol === "administrador" &&
                    item.entidad_tipo === "actividad" &&
                    item.entidad_id
                ) {
                    const registro = await solicitar(
                        `/actividades/registros/admin/${encodeURIComponent(item.entidad_id)}`
                    );

                    if (!registro) {
                        return;
                    }

                    if (registro.estado === "observado") {
                        window.mostrarNotificacion(
                            "Esta actividad fue observada y devuelta al técnico para su corrección. Ya no se encuentra pendiente de revisión.",
                            "warning"
                        );

                        return;
                    }
                }

                window.location.href = obtenerDestino(item);

            } catch (error) {
                console.error(
                    "No se pudo validar el destino de la notificación:",
                    error
                );

                window.mostrarNotificacion(
                    error.message || "No se pudo verificar el estado de la actividad.",
                    "error"
                );
            }
        });

        elemento.append(
            accionEliminar,
            boton
        );

        return elemento;
    }

    // =========================================
    // RENDERIZAR NOTIFICACIONES
    // =========================================

    function renderizarNotificaciones(items) {
        lista.replaceChildren();

        vacio.hidden = items.length > 0;
        lista.hidden = items.length === 0;

        botonMarcarTodas.hidden = !items.some(
            item => !item.leida
        );

        items.forEach(item => {
            lista.appendChild(
                crearElementoNotificacion(item)
            );
        });
    }

    // =========================================
    // CONSULTAR NOTIFICACIONES
    // =========================================

    async function cargarNotificaciones() {
        try {
            const resultado = await solicitar(
                "/notificaciones/?limite=15"
            );

            if (!resultado) {
                actualizarIndicador(0);
                return;
            }

            notificacionesActuales = Array.isArray(
                resultado.items
            )
                ? resultado.items
                : [];

            noLeidasActuales = Number(
                resultado.no_leidas || 0
            );

            actualizarIndicador(noLeidasActuales);

            if (!panel.hidden) {
                renderizarNotificaciones(
                    notificacionesActuales
                );
            }

        } catch (error) {
            console.error(
                "Error al consultar notificaciones:",
                error
            );
        }
    }

    // =========================================
    // MARCAR TODAS COMO LEÍDAS
    // =========================================

    botonMarcarTodas.addEventListener(
        "click",
        async function () {
            botonMarcarTodas.disabled = true;

            try {
                await solicitar(
                    "/notificaciones/leidas",
                    {
                        method: "PATCH"
                    }
                );

                await cargarNotificaciones();

            } catch (error) {
                console.error(
                    "No se pudieron marcar las notificaciones:",
                    error
                );

            } finally {
                botonMarcarTodas.disabled = false;
            }
        }
    );

    // =========================================
    // ABRIR Y CERRAR PANEL
    // =========================================

    function cerrarPanel() {
        panel.hidden = true;

        botonNotificaciones.setAttribute(
            "aria-expanded",
            "false"
        );
    }

    botonNotificaciones.addEventListener(
        "click",
        async function (evento) {
            evento.stopPropagation();

            const abrir = panel.hidden;

            panel.hidden = !abrir;

            botonNotificaciones.setAttribute(
                "aria-expanded",
                String(abrir)
            );

            if (abrir) {
                await cargarNotificaciones();

                renderizarNotificaciones(
                    notificacionesActuales
                );
            }
        }
    );

    document.addEventListener("click", function (evento) {
        if (!notificationWrapper.contains(evento.target)) {
            cerrarPanel();
        }
    });

    document.addEventListener("keydown", function (evento) {
        if (evento.key === "Escape") {
            cerrarPanel();
        }
    });

    // =========================================
    // ACTUALIZACIÓN AUTOMÁTICA
    // =========================================

    cargarNotificaciones();

    window.setInterval(function () {
        if (!document.hidden) {
            cargarNotificaciones();
        }
    }, 45000);

    document.addEventListener(
        "visibilitychange",
        function () {
            if (!document.hidden) {
                cargarNotificaciones();
            }
        }
    );

})();
