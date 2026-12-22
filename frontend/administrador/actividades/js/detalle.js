(function () {
    "use strict";

    const API_URL = "http://127.0.0.1:8000";
    const BASE = `${API_URL}/actividades/registros`;

    const parametros = new URLSearchParams(window.location.search);
    const recordId = parametros.get("id");
    const origenBandeja = parametros.get("origen");

    const $ = id => document.getElementById(id);

    // Establecer el módulo activo antes de que sidebar.js cargue el menú.
    const sidebarMount = $("sidebarMount");

    if (sidebarMount) {
        sidebarMount.dataset.active = origenBandeja === "aprobadas"
            ? "activities-approved"
            : "activities-pending";
    }

    function notificar(mensaje, tipo = "info") {
        window.mostrarNotificacion(mensaje, tipo);
    }

    let registroActual = null;

    const modalObservar = bootstrap.Modal.getOrCreateInstance(
        $("modalObservar")
    );

    const modalAprobar = bootstrap.Modal.getOrCreateInstance(
        $("modalAprobar")
    );

    function escaparHTML(valor) {
        return String(valor ?? "").replace(/[&<>"']/g, caracter => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
        })[caracter]);
    }

    function fechaTexto(fecha) {
        if (!fecha) return "—";
        const partes = String(fecha).slice(0, 10).split("-");
        return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : fecha;
    }

    function fechaHoraTexto(fecha) {
        if (!fecha) return "—";
        const valor = new Date(fecha);
        return Number.isNaN(valor.getTime())
            ? fecha
            : valor.toLocaleString("es-PE", {
                dateStyle: "short",
                timeStyle: "short"
            });
    }

    function estadoTexto(estado) {
        return ({
            pendiente: "Pendiente de revisión",
            observado: "Observada",
            aprobado: "Aprobada"
        })[estado] || estado || "Sin estado";
    }

    async function apiFetch(url, opciones = {}) {
        return window.activitiesApiFetch(API_URL, url, opciones);
    }

    async function obtenerJSON(url) {
        const respuesta = await apiFetch(url);
        const data = await respuesta.json().catch(() => ({}));
        if (!respuesta.ok) throw new Error(data.detail || "No se pudo obtener la información.");
        return data;
    }

    const NORMALIZACIONES_URL = `${API_URL}/actividades/normalizaciones`;

    const CATALOGOS_NORMALIZACION = {
        site: {
            url: "/actividades/sites/activos",
            nombre: item => `${item.codigo} - ${item.nombre}`
        },
        equipo: {
            url: "/actividades/equipos/activos",
            nombre: item => `${item.nombre} - ${item.part_number}`
        },
        material: {
            url: "/actividades/materiales/activos",
            nombre: item => `${item.nombre} - ${item.tipo_especificacion} - ${item.unidad_medida}`
        },
        tipo_actividad: {
            url: "/actividades/tipos/activos",
            nombre: item => item.nombre
        }
    };

    function nombreTipoNormalizacion(tipo) {
        return ({
            site: "Site",
            equipo: "Equipo",
            material: "Material",
            tipo_actividad: "Tipo de actividad"
        })[tipo] || tipo;
    }

    function valorOriginalTexto(valor) {
        if (!valor || typeof valor !== "object") {
            return escaparHTML(valor || "Sin información");
        }

        return Object.entries(valor)
            .map(([clave, contenido]) =>
                `<div><strong>${escaparHTML(clave)}:</strong> ${escaparHTML(contenido ?? "—")}</div>`
            )
            .join("");
    }

    async function cargarNormalizaciones() {
        const contenedor = $("normalizacionesActividad");

        try {
            const normalizaciones = await obtenerJSON(
                `${NORMALIZACIONES_URL}/actividad/${recordId}`
            );

            if (!normalizaciones.length) {
                contenedor.innerHTML = `
                    <div class="configuration-card activities-normalization-card">
                        <div class="activities-detail-header">
                            <div>
                                <h2>Normalización de datos</h2>
                                <p>No se encontraron datos manuales que requieran normalización.</p>
                            </div>
                            <span class="activity-status activity-status-aprobado">
                                Sin pendientes
                            </span>
                        </div>
                    </div>
                `;
                return;
            }

            const pendientes = normalizaciones.filter(
                item => item.estado !== "normalizado"
            );

            contenedor.innerHTML = `
                <div class="configuration-card activities-normalization-card">
                    <div class="activities-detail-header">
                        <div>
                            <h2>Normalización de datos</h2>
                            <p>Datos manuales detectados en el registro original.</p>
                        </div>
                        <span class="activity-status ${pendientes.length ? "activity-status-pendiente" : "activity-status-aprobado"}">
                            ${pendientes.length
                                ? `${pendientes.length} pendiente${pendientes.length === 1 ? "" : "s"}`
                                : "Todo normalizado"}
                        </span>
                    </div>

                    <div class="activities-normalization-list">
                        ${normalizaciones.map(item => `
                            <article class="activities-normalization-item" data-normalizacion-id="${item.id}">
                                <div class="activities-normalization-item-header">
                                    <div>
                                        <strong>${escaparHTML(nombreTipoNormalizacion(item.tipo))}</strong>
                                        <span>Dato original del técnico</span>
                                    </div>
                                    <span class="activity-status ${item.estado === "normalizado" ? "activity-status-aprobado" : "activity-status-pendiente"}">
                                        ${item.estado === "normalizado" ? "Normalizado" : "Pendiente"}
                                    </span>
                                </div>

                                <div class="activities-normalization-original">
                                    ${valorOriginalTexto(item.valor_original)}
                                </div>

                                ${item.estado === "normalizado" ? `
                                    <div class="activities-normalization-resolved">
                                        <i class="bi bi-check-circle-fill"></i>
                                        Este dato ya está vinculado al catálogo.
                                    </div>
                                ` : `
                                    <div class="activities-normalization-controls">
                                        <div class="activities-loading">
                                            Preparando opciones del catálogo...
                                        </div>
                                    </div>
                                `}
                            </article>
                        `).join("")}
                    </div>
                </div>
            `;

            await Promise.all(
                normalizaciones
                    .filter(item => item.estado !== "normalizado")
                    .map(cargarOpcionesNormalizacion)
            );

        } catch (error) {
            console.error(error);
            contenedor.innerHTML = `
                <div class="configuration-card p-4">
                    <strong>No se pudieron cargar las normalizaciones.</strong>
                    <p class="mb-0 mt-2 text-danger">${escaparHTML(error.message)}</p>
                </div>
            `;
        }
    }

    function camposCrearNormalizacion(tipo, original = {}) {
        const campos = {
            site: `
                <div class="row g-3">
                    <div class="col-md-6">
                        <label class="form-label">Código del site</label>
                        <input class="form-control" data-campo="codigo"
                            maxlength="100"
                            value="${escaparHTML(original.codigo || "")}"
                            placeholder="Código del site">
                    </div>
                    <div class="col-md-6">
                        <label class="form-label">Nombre del site</label>
                        <input class="form-control" data-campo="nombre"
                            maxlength="150"
                            value="${escaparHTML(original.nombre || "")}"
                            placeholder="Nombre del site">
                    </div>
                </div>
            `,
            equipo: `
                <div class="row g-3">
                    <div class="col-md-6">
                        <label class="form-label">Nombre del equipo</label>
                        <input class="form-control" data-campo="nombre"
                            maxlength="150"
                            value="${escaparHTML(original.nombre || original.nombreEquipo || "")}">
                    </div>
                    <div class="col-md-6">
                        <label class="form-label">Part Number</label>
                        <input class="form-control" data-campo="part_number"
                            maxlength="100"
                            value="${escaparHTML(original.partNumber || "")}">
                    </div>
                    <div class="col-12">
                        <div class="form-check">
                            <input class="form-check-input" type="checkbox"
                                data-campo="tiene_serial"
                                ${original.requiereSerialNumber ? "checked" : ""}>
                            <label class="form-check-label">
                                El equipo requiere número de serie
                            </label>
                        </div>
                    </div>
                </div>
            `,
            material: `
                <div class="row g-3">
                    <div class="col-md-4">
                        <label class="form-label">Nombre del material</label>
                        <input class="form-control" data-campo="nombre"
                            maxlength="150"
                            value="${escaparHTML(original.nombre || "")}">
                    </div>
                    <div class="col-md-4">
                        <label class="form-label">Tipo / especificación</label>
                        <input class="form-control" data-campo="tipo_especificacion"
                            maxlength="200"
                            value="${escaparHTML(original.tipo || "")}">
                    </div>
                    <div class="col-md-4">
                        <label class="form-label">Unidad de medida</label>
                        <input class="form-control" data-campo="unidad_medida"
                            maxlength="50"
                            value="${escaparHTML(original.medida || "")}">
                    </div>
                </div>
            `,
            tipo_actividad: `
                <div class="row g-3">
                    <div class="col-md-6">
                        <label class="form-label">Nombre del tipo de actividad</label>
                        <input class="form-control" data-campo="nombre"
                            maxlength="150"
                            value="${escaparHTML(original.nombre || "")}">
                    </div>
                    <div class="col-md-6">
                        <label class="form-label">Descripción (opcional)</label>
                        <input class="form-control" data-campo="descripcion"
                            value=""
                            placeholder="Descripción del tipo de actividad">
                    </div>
                </div>
            `
        };

        return campos[tipo] || "";
    }

    async function cargarOpcionesNormalizacion(item) {
        const configuracion = CATALOGOS_NORMALIZACION[item.tipo];

        const tarjeta = document.querySelector(
            `[data-normalizacion-id="${item.id}"]`
        );

        if (!configuracion || !tarjeta) return;

        try {
            const catalogo = await obtenerJSON(
                `${API_URL}${configuracion.url}`
            );

            const controles = tarjeta.querySelector(
                ".activities-normalization-controls"
            );

            controles.innerHTML = `
                <label class="form-label">¿Cómo deseas normalizar este dato?</label>

                <select class="form-select" data-normalizacion-mode>
                    <option value="existente">Vincular con un elemento existente</option>
                    <option value="crear">Crear un elemento nuevo en el catálogo</option>
                </select>

                <div data-normalizacion-existente>
                    <label class="form-label">Elemento del catálogo</label>
                    <select class="form-select" data-normalizacion-catalogo>
                        <option value="">Selecciona un elemento</option>
                        ${catalogo.map(elemento => `
                            <option value="${elemento.id}">
                                ${escaparHTML(configuracion.nombre(elemento))}
                            </option>
                        `).join("")}
                    </select>
                </div>

                <div data-normalizacion-crear hidden>
                    ${camposCrearNormalizacion(item.tipo, item.valor_original || {})}
                </div>

                <div class="activities-normalization-actions">
                    <button type="button"
                            class="btn btn-primary btn-sm"
                            data-normalizacion-resolver
                            data-id="${item.id}">
                        <i class="bi bi-check-lg"></i>
                        Confirmar normalización
                    </button>
                </div>
            `;

            tarjeta.dataset.tipo = item.tipo;

        } catch (error) {
            console.error(error);

            const controles = tarjeta.querySelector(
                ".activities-normalization-controls"
            );

            if (controles) {
                controles.innerHTML = `
                    <span class="text-danger">
                        No se pudo cargar el catálogo:
                        ${escaparHTML(error.message)}
                    </span>
                `;
            }
        }
    }

    async function resolverNormalizacion(boton) {
        const id = boton.dataset.id;

        const tarjeta = document.querySelector(
            `[data-normalizacion-id="${id}"]`
        );

        if (!tarjeta) return;

        const modo = tarjeta.querySelector(
            "[data-normalizacion-mode]"
        ).value;

        const datos = {
            crear: modo === "crear"
        };

        if (modo === "existente") {
            const catalogoId = tarjeta.querySelector(
                "[data-normalizacion-catalogo]"
            ).value;

            if (!catalogoId) {
                notificar(
                    "Selecciona un elemento del catálogo.",
                    "error"
                );
                return;
            }

            datos.catalogo_id = Number(catalogoId);

        } else {
            const campos = tarjeta.querySelectorAll("[data-campo]");

            campos.forEach(campo => {
                const nombre = campo.dataset.campo;

                datos[nombre] = campo.type === "checkbox"
                    ? campo.checked
                    : campo.value.trim();
            });

            const obligatorios = {
                site: ["codigo", "nombre"],
                equipo: ["nombre", "part_number"],
                material: [
                    "nombre",
                    "tipo_especificacion",
                    "unidad_medida"
                ],
                tipo_actividad: ["nombre"]
            };

            const faltantes = (obligatorios[tarjeta.dataset.tipo] || [])
                .filter(campo => !datos[campo]);

            if (faltantes.length) {
                notificar(
                    "Completa todos los campos obligatorios.",
                    "error"
                );
                return;
            }
        }

        const estadoOriginal = iniciarCargaBoton(
            boton,
            "Normalizando..."
        );

        try {
            const respuesta = await apiFetch(
                `${NORMALIZACIONES_URL}/${id}/resolver`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(datos)
                }
            );

            const resultado = await respuesta.json().catch(() => ({}));

            if (!respuesta.ok) {
                throw new Error(
                    resultado.detail || "No se pudo normalizar el dato."
                );
            }

            notificar(
                "El dato fue normalizado correctamente.",
                "success"
            );

            await cargarNormalizaciones();

        } catch (error) {
            notificar(
                error.message || "No se pudo completar la normalización.",
                "error"
            );

            finalizarCargaBoton(boton, estadoOriginal);
        }
    }


    $("normalizacionesActividad").addEventListener("change", evento => {
        const selector = evento.target.closest(
            "[data-normalizacion-mode]"
        );

        if (!selector) return;

        const tarjeta = selector.closest(
            "[data-normalizacion-id]"
        );

        const existente = tarjeta.querySelector(
            "[data-normalizacion-existente]"
        );

        const crear = tarjeta.querySelector(
            "[data-normalizacion-crear]"
        );

        const modoCrear = selector.value === "crear";

        existente.hidden = modoCrear;
        crear.hidden = !modoCrear;
    });

    $("normalizacionesActividad").addEventListener("click", evento => {
        const boton = evento.target.closest(
            "[data-normalizacion-resolver]"
        );

        if (!boton || boton.disabled) return;

        resolverNormalizacion(boton);
    });



    function listaTexto(items) {
        if (!Array.isArray(items) || !items.length) {
            return '<span class="text-muted">No especificado</span>';
        }

        return `
            <ul class="activities-detail-list">
                ${items.map(item => `<li>${escaparHTML(item)}</li>`).join("")}
            </ul>
        `;
    }

    function renderizarRegistro(registro) {
        registroActual = registro;

        const botonVolver = $("btnVolverBandeja");

        if (botonVolver) {
            const estaAprobada = registro.estado === "aprobado";

            botonVolver.href = estaAprobada
                ? "aprobadas.html"
                : "pendientes.html";

            botonVolver.innerHTML = `
                <i class="bi bi-arrow-left"></i>
                Volver a ${estaAprobada ? "aprobadas" : "pendientes"}
            `;
        }

        const estado = registro.estado;
        const evidencias = (registro.evidencias || []).filter(item => item.activa);
        const personal = registro.personal?.seleccionados || [];
        const personalTexto = personal.map(item =>
            `${item.nombres || ""} ${item.apellidos || ""}`.trim()
        ).filter(Boolean);

        const cliente = registro.cliente?.seleccionado || "Sin cliente";
        const proyecto = registro.proyecto?.seleccionado || "Sin proyecto";
        const site = registro.site || {};
        const siteTexto = [site.codigo, site.nombre].filter(Boolean).join(" - ");

        $("detalleEstado").hidden = false;
        $("detalleEstado").className = `activities-detail-status ${estado}`;
        $("detalleEstado").innerHTML = `
            <div>
                <strong>${estadoTexto(estado)}</strong>
                <span>Actividad #${registro.id} · Versión ${registro.version} · Enviada por ${escaparHTML(registro.usuario_nombre)}</span>
            </div>
            ${estado === "pendiente" ? `
                <div class="activities-review-actions">
                    <button type="button" class="btn btn-activity-observe" id="btnObservar">
                        <i class="bi bi-exclamation-circle"></i> Observar
                    </button>
                    <button type="button" class="btn btn-activity-approve" id="btnAprobar">
                        <i class="bi bi-check-lg"></i>
                        Aprobar
                    </button>
                </div>
            ` : ""}
        `;

        $("detalleActividad").innerHTML = `
            <div class="configuration-card activities-detail-card">
                <div class="activities-detail-header">
                    <div>
                        <h2>Información general</h2>
                        <p>Datos principales del registro enviado por el técnico.</p>
                    </div>
                    <span class="activity-status activity-status-${estado}">${estadoTexto(estado)}</span>
                </div>

                <div class="activities-detail-fields">
                    <div><span>Fecha de actividad</span><strong>${fechaTexto(registro.fecha)}</strong></div>
                    <div><span>Horario</span><strong>${escaparHTML(registro.hora_inicio)} - ${escaparHTML(registro.hora_fin)}</strong></div>
                    <div><span>Técnico responsable</span><strong>${escaparHTML(registro.usuario_nombre)}</strong></div>
                    <div><span>Cliente</span><strong>${escaparHTML(cliente)}</strong></div>
                    <div><span>Proyecto</span><strong>${escaparHTML(proyecto)}</strong></div>
                    <div><span>Site</span><strong>${escaparHTML(siteTexto || "Sin site")}</strong></div>
                </div>

                <div class="activities-detail-block">
                    <h3>Personal participante</h3>
                    ${listaTexto(personalTexto)}
                </div>

                <div class="activities-detail-block">
                    <h3>Tipos de actividad</h3>
                    ${listaTexto(registro.actividades)}
                    ${registro.actividad_otro ? `<p><strong>Otra actividad:</strong> ${escaparHTML(registro.actividad_otro)}</p>` : ""}
                </div>

                <div class="activities-detail-block">
                    <h3>Descripción del trabajo</h3>
                    <p class="activities-detail-description">${escaparHTML(registro.descripcion)}</p>
                </div>

                <div class="activities-detail-block">
                    <h3>Equipos utilizados</h3>
                    ${(registro.equipos || []).length ? `
                        <div class="table-responsive">
                            <table class="admin-table">
                                <thead><tr><th>Equipo</th><th>Part Number</th><th>Número de serie</th></tr></thead>
                                <tbody>
                                    ${registro.equipos.map(item => `
                                        <tr>
                                            <td>${escaparHTML(item.nombre)}</td>
                                            <td>${escaparHTML(item.partNumber || "—")}</td>
                                            <td>${escaparHTML(item.serialNumber || "—")}</td>
                                        </tr>
                                    `).join("")}
                                </tbody>
                            </table>
                        </div>
                    ` : '<span class="activities-detail-empty">No se registraron equipos.</span>'}
                </div>

                <div class="activities-detail-block">
                    <h3>Materiales utilizados</h3>
                    ${(registro.materiales || []).length ? `
                        <div class="table-responsive">
                            <table class="admin-table">
                                <thead><tr><th>Material</th><th>Tipo / especificación</th><th>Unidad</th><th>Cantidad</th></tr></thead>
                                <tbody>
                                    ${registro.materiales.map(item => `
                                        <tr>
                                            <td>${escaparHTML(item.nombre)}</td>
                                            <td>${escaparHTML(item.tipo || "—")}</td>
                                            <td>${escaparHTML(item.medida || "—")}</td>
                                            <td>${escaparHTML(item.cantidad)}</td>
                                        </tr>
                                    `).join("")}
                                </tbody>
                            </table>
                        </div>
                    ` : '<span class="activities-detail-empty">No se registraron materiales.</span>'}
                </div>

                <div class="activities-detail-block">
                    <h3>Resultado de la actividad</h3>
                    <p><strong>¿Culminada?</strong> ${registro.culminado ? "Sí" : "No"}</p>
                    ${!registro.culminado ? `
                        <p><strong>Avance:</strong> ${escaparHTML(registro.avance || "—")}</p>
                        <p><strong>Pendientes:</strong> ${escaparHTML(registro.pendientes || "—")}</p>
                    ` : ""}
                </div>

                ${registro.observacion ? `
                    <div class="activities-detail-block">
                        <h3>Última observación</h3>
                        <p>${escaparHTML(registro.observacion)}</p>
                    </div>
                ` : ""}

                <div class="activities-detail-block">
                    <h3>Evidencias fotográficas (${evidencias.length})</h3>
                    <div class="activities-evidence-grid" id="evidenciasGrid">
                        ${evidencias.length ? evidencias.map(item => `
                            <button type="button" class="activities-evidence-item" data-evidence-id="${item.id}">
                                <i class="bi bi-image"></i>
                                <span>${escaparHTML(item.nombre_archivo)}</span>
                                <small>${(Number(item.tamano_bytes || 0) / 1024 / 1024).toFixed(2)} MB</small>
                            </button>
                        `).join("") : '<span class="text-muted">No hay evidencias activas.</span>'}
                    </div>
                </div>
            </div>
        `;

        if (estado === "pendiente") {
            $("btnObservar")?.addEventListener("click", () => {
                $("motivoObservacion").value = "";
                modalObservar.show();
            });

            $("btnAprobar")?.addEventListener("click", aprobarRegistro);
        }

        $("evidenciasGrid")?.addEventListener("click", abrirEvidencia);
    }

    async function abrirEvidencia(evento) {
        const boton = evento.target.closest("[data-evidence-id]");
        if (!boton || !registroActual) return;

        try {
            const resultado = await obtenerJSON(
                `${BASE}/admin/${registroActual.id}/evidencias/${boton.dataset.evidenceId}/url`
            );

            if (resultado.url) {
                window.open(resultado.url, "_blank", "noopener");
            } else {
                notificar("No se pudo obtener el enlace de la fotografía.", "error");
            }
        } catch (error) {
            notificar(error.message, "error");
        }
    }

    async function aprobarRegistro() {
        if (!registroActual || registroActual.estado !== "pendiente") return;

        modalAprobar.show();
    }

    async function observarRegistro() {
        const observacion = $("motivoObservacion").value.trim();

        if (!observacion) {
            notificar(
                "Debes indicar el motivo de la observación.",
                "error"
            );

            $("motivoObservacion").focus();
            return;
        }

        await revisarRegistro({
            accion: "observar",
            observacion
        });
    }

    function iniciarCargaBoton(boton, texto = "Procesando...") {
        if (!boton) return null;

        const estadoOriginal = {
            contenido: boton.innerHTML,
            deshabilitado: boton.disabled
        };

        boton.disabled = true;
        boton.setAttribute("aria-busy", "true");

        boton.innerHTML = `
            <span
                class="spinner-border spinner-border-sm me-2"
                role="status"
                aria-hidden="true">
            </span>
            ${texto}
        `;

        return estadoOriginal;
    }

    function finalizarCargaBoton(boton, estadoOriginal) {
        if (!boton || !estadoOriginal) return;

        boton.innerHTML = estadoOriginal.contenido;
        boton.disabled = estadoOriginal.deshabilitado;
        boton.removeAttribute("aria-busy");
    }

    async function revisarRegistro(datos) {
        const botonConfirmacion = datos.accion === "aprobar"
            ? $("btnConfirmarAprobacion")
            : $("btnConfirmarObservacion");

        const textoCarga = datos.accion === "aprobar"
            ? "Aprobando..."
            : "Devolviendo...";

        const estadoOriginal = iniciarCargaBoton(
            botonConfirmacion,
            textoCarga
        );

        const botones = document.querySelectorAll(
            ".activities-review-actions button, #btnConfirmarObservacion, #btnConfirmarAprobacion"
        );

        botones.forEach(boton => {
            if (boton !== botonConfirmacion) {
                boton.disabled = true;
            }
        });

        try {
            const respuesta = await apiFetch(
                `${BASE}/admin/${recordId}/revisar`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(datos)
                }
            );

            const resultado = await respuesta.json().catch(() => ({}));

            if (!respuesta.ok) {
                throw new Error(
                    resultado.detail || "No se pudo registrar la revisión."
                );
            }

            if (datos.accion === "aprobar") {
                modalAprobar.hide();

                notificar(
                    "La actividad fue aprobada correctamente.",
                    "success"
                );

                window.setTimeout(() => {
                    window.location.href = "aprobadas.html";
                }, 2900);

            } else {
                modalObservar.hide();

                notificar(
                    "La actividad fue devuelta al técnico para su corrección.",
                    "success"
                );

                window.setTimeout(() => {
                    window.location.href = "pendientes.html";
                }, 2900);
            }

        } catch (error) {
            notificar(
                error.message || "No se pudo completar la revisión.",
                "error"
            );

        } finally {
            finalizarCargaBoton(
                botonConfirmacion,
                estadoOriginal
            );

            botones.forEach(boton => {
                if (boton !== botonConfirmacion) {
                    boton.disabled = false;
                }
            });
        }
    }

    function renderizarHistorial(historial) {
        const contenedor = $("historialActividad");

        if (!Array.isArray(historial) || !historial.length) {
            contenedor.innerHTML = `
                <div class="activities-empty-state">
                    <i class="bi bi-clock-history"></i>
                    <strong>Sin movimientos registrados</strong>
                    <span>El historial aparecerá cuando se realice una revisión.</span>
                </div>
            `;
            return;
        }

        contenedor.innerHTML = historial.map(item => `
            <div class="activities-history-item">
                <div class="activities-history-marker"></div>
                <div class="activities-history-content">
                    <div class="activities-history-title">
                        <strong>${escaparHTML(item.accion)}</strong>
                        <span>Versión ${item.version}</span>
                    </div>
                    <p>
                        ${escaparHTML(estadoTexto(item.estado_anterior))} 
                        <i class="bi bi-arrow-right"></i>
                        ${escaparHTML(estadoTexto(item.estado_nuevo))}
                    </p>
                    ${item.observacion ? `<div class="activities-history-observation">${escaparHTML(item.observacion)}</div>` : ""}
                    <small>${fechaHoraTexto(item.fecha)}</small>
                </div>
            </div>
        `).join("");
    }

    async function iniciar() {
        if (!recordId) {
            $("detalleActividad").innerHTML = `
                <div class="configuration-card p-4">No se indicó el registro que deseas consultar.</div>
            `;
            return;
        }

        try {
            const [registro, historial] = await Promise.all([
                obtenerJSON(`${BASE}/admin/${recordId}`),
                obtenerJSON(`${BASE}/admin/${recordId}/historial`)
            ]);

            renderizarRegistro(registro);
            renderizarHistorial(historial);
            await cargarNormalizaciones();

            if (registro.estado === "aprobado") {
                $("btnVolverBandeja").href = "aprobadas.html";
                $("btnVolverBandeja").innerHTML = '<i class="bi bi-arrow-left"></i> Volver a aprobadas';
            }
        } catch (error) {
            console.error(error);
            $("detalleActividad").innerHTML = `
                <div class="configuration-card p-4 text-danger">
                    ${escaparHTML(error.message || "No se pudo cargar la actividad.")}
                </div>
            `;
            $("historialActividad").innerHTML = "";
            notificar(error.message || "No se pudo cargar la actividad.", "error");
        }
    }

    $("btnConfirmarObservacion").addEventListener(
        "click",
        observarRegistro
    );

    $("btnConfirmarAprobacion").addEventListener(
        "click",
        () => revisarRegistro({
            accion: "aprobar"
        })
    );

    iniciar();
})();