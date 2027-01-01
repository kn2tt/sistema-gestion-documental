const API_URL = "https://sistema-gestion-documental-dtnr.onrender.com";

function apiFetch(url, opciones = {}) {
    return fetch(url, {
        ...opciones,
        credentials: "include"
    });
}

const contenedor = document.getElementById("documentTableBody");
const buscar = document.getElementById("searchInput");
const filtroTipo = document.getElementById("typeFilter");
const filtroTecnico = document.getElementById("technicianFilter");
const filtroFecha = document.getElementById("deliveryDateFilter");
const btnReset = document.getElementById("resetFilters");

// Selector de clientes
const clienteDocumentosSelect = document.getElementById(
    "clienteDocumentosSelect"
);

const clienteDocumentosNombre = document.getElementById(
    "clienteDocumentosNombre"
);

const btnCambiarClienteDocumentos = document.getElementById(
    "btnCambiarClienteDocumentos"
);

const selectorClientesDocumentos = document.getElementById(
    "selectorClientesDocumentos"
);

const listaClientesDocumentos = document.getElementById(
    "listaClientesDocumentos"
);

const mensajeClientesDocumentosVacios = document.getElementById(
    "mensajeClientesDocumentosVacios"
);

// Vistas por estado de asignación
const tarjetasVistaDocumentos = document.querySelectorAll(
    "[data-document-view]"
);

let documentosData = [];
let asignacionesData = [];
let proyectosIdsClienteDocumentos = new Set();
let vistaActualDocumentos = "pendientes";

function escaparHTML(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, caracter => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[caracter]);
}

function normalizar(valor) {
    return String(valor ?? "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
}

function fechaTexto(valor) {
    if (!valor) return "Sin fecha";

    const fecha = new Date(valor);

    if (Number.isNaN(fecha.getTime())) return "Sin fecha";

    return fecha.toLocaleDateString("es-PE", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
}

async function obtenerJSON(url, mensaje) {
    const respuesta = await apiFetch(url);
    const data = await respuesta.json().catch(() => ({}));

    if (!respuesta.ok) {
        throw new Error(
            data.detail || `${mensaje} (HTTP ${respuesta.status}).`
        );
    }

    return data;
}

/* =========================================
   ESTADOS DEL DOCUMENTO
   ========================================= */


function formatearEstado(estado) {
    if (!estado) return "No disponible";

    const estados = {
        en_revision: "En revisión",
        en_proceso: "En proceso",
        completado: "Completado",
        completada: "Completada",
        pendiente: "Pendiente",
        observado: "Observado",
        observada: "Observada",
        cancelado: "Cancelado",
        cancelada: "Cancelada"
    };

    const clave = normalizar(estado).replace(/[\s-]+/g, "_");

    if (estados[clave]) {
        return estados[clave];
    }

    return String(estado)
        .replace(/[_-]+/g, " ")
        .trim()
        .replace(/\b\p{L}/gu, letra => letra.toUpperCase());
}

function datosEstadoDocumento(estado) {
    const clave = normalizar(estado).replace(/[\s-]+/g, "_");

    const estados = {
        pendiente: {
            texto: "Pendiente",
            clase: "status-pending",
            icono: "bi-clock"
        },
        pendiente_documentacion: {
            texto: "Pendiente de documentación",
            clase: "status-pending",
            icono: "bi-clock"
        },
        en_proceso: {
            texto: "En proceso",
            clase: "status-process",
            icono: "bi-hourglass-split"
        },
        en_documentacion: {
            texto: "En documentación",
            clase: "status-process",
            icono: "bi-file-earmark-text"
        },
        en_revision: {
            texto: "En revisión",
            clase: "status-review",
            icono: "bi-search"
        },
        observado: {
            texto: "Observado",
            clase: "status-observed",
            icono: "bi-exclamation-circle"
        },
        completado: {
            texto: "Completado",
            clase: "status-complete",
            icono: "bi-check-circle"
        }
    };

    return estados[clave] || {
        texto: formatearEstado(estado),
        clase: "status-process",
        icono: "bi-file-earmark-text"
    };
}

function iconoDocumento(nombreArchivo) {
    const extension = String(nombreArchivo || "")
        .split(".")
        .pop()
        .toLowerCase();

    if (extension === "pdf") {
        return {
            icono: "bi-file-earmark-pdf",
            clase: ""
        };
    }

    if (["xls", "xlsx", "csv"].includes(extension)) {
        return {
            icono: "bi-file-earmark-spreadsheet",
            clase: "spreadsheet"
        };
    }

    if (["doc", "docx"].includes(extension)) {
        return {
            icono: "bi-file-earmark-word",
            clase: "word"
        };
    }

    return {
        icono: "bi-file-earmark",
        clase: ""
    };
}

/* =========================================
   CARGA DE DOCUMENTOS
   ========================================= */

    function mostrarSkeletonDocumentos(cantidad = 3) {
        if (!contenedor) return;

        contenedor.setAttribute("aria-busy", "true");

        contenedor.innerHTML = Array.from(
            { length: cantidad },
            () => `
                <article class="content-card document-assignment document-skeleton"
                        aria-hidden="true">

                    <div class="document-assignment-header">

                        <div class="document-assignment-main">

                            <div class="document-assignment-icon skeleton-icon"></div>

                            <div class="document-assignment-title">

                                <div class="document-assignment-code">
                                    <div class="skeleton-short"></div>
                                </div>

                                <div class="skeleton-title"></div>

                                <div class="skeleton-medium"></div>

                            </div>

                        </div>

                        <div class="skeleton-status"></div>

                    </div>

                    <div class="document-assignment-dropdown">
                        <div class="skeleton-label"></div>
                    </div>

                    <div class="document-assignment-footer">

                        <div class="skeleton-footer-text"></div>

                        <div class="document-actions">
                            <div class="skeleton-button"></div>
                        </div>

                    </div>

                </article>
            `
        ).join("");
    }


async function cargarDocumentos() {
    if (!contenedor) return;

    const inicioCargaClientes = Date.now();

    mostrarSkeletonDocumentos();

    try {
        const [documentos, asignaciones, clientes] = await Promise.all([
            obtenerJSON(
                `${API_URL}/documentos/`,
                "No se pudieron consultar los documentos"
            ),
            obtenerJSON(
                `${API_URL}/asignaciones/`,
                "No se pudieron consultar las asignaciones"
            ),
            obtenerJSON(
                `${API_URL}/clientes/activos`,
                "No se pudieron consultar los clientes"
            )
        ]);

        documentosData = Array.isArray(documentos)
            ? documentos.filter(documento => !documento.eliminado)
            : [];

        asignacionesData = Array.isArray(asignaciones)
            ? asignaciones
            : [];

        // Relacionar cada documento con su asignación.
        const asignacionesPorId = new Map(
            asignacionesData.map(asignacion => [
                String(asignacion.id),
                asignacion
            ])
        );

        documentosData = documentosData.map(documento => {
            const asignacion = asignacionesPorId.get(
                String(documento.asignacion_id)
            ) || null;

            return {
                ...documento,
                asignacion,
                estado_asignacion: asignacion?.estado || documento.estado_asignacion || null
            };
        });

        await cargarClientesDocumentos(
            clientes,
            inicioCargaClientes
        );

        cargarFiltros();
        aplicarFiltros();

    } catch (error) {
        console.error("Error al cargar documentos:", error);

        if (listaClientesDocumentos) {
            listaClientesDocumentos.innerHTML = "";
        }

        if (mensajeClientesDocumentosVacios) {
            mensajeClientesDocumentosVacios.hidden = true;
        }

        contenedor.innerHTML = `
            <div class="document-empty-state">
                <i class="bi bi-exclamation-triangle"></i>
                <strong>No se pudieron cargar los documentos</strong>
                <span>${escaparHTML(error.message)}</span>
            </div>
        `;
    } finally {
        const clienteCard = document.getElementById(
            "documentClientCard"
        );

        if (clienteCard) {
            clienteCard.classList.remove("is-loading");
            clienteCard.setAttribute("aria-busy", "false");
        }

        contenedor.setAttribute("aria-busy", "false");
    }
}

/* =========================================
   SELECTOR DE CLIENTES
   ========================================= */

function mostrarSkeletonClientesDocumentos(cantidad = 6) {
    if (!listaClientesDocumentos) return;

    if (mensajeClientesDocumentosVacios) {
        mensajeClientesDocumentosVacios.hidden = true;
    }

    listaClientesDocumentos.innerHTML = Array.from(
        { length: cantidad },
        () => `
            <div class="document-client-option document-client-skeleton"
                aria-hidden="true">
                <span class="document-client-skeleton-icon skeleton-placeholder"></span>
                <span class="document-client-skeleton-line skeleton-placeholder"></span>
            </div>
        `
    ).join("");
}

function mostrarSelectorClientesDocumentos(mostrar) {
    if (!selectorClientesDocumentos || !btnCambiarClienteDocumentos) {
        return;
    }

    selectorClientesDocumentos.hidden = !mostrar;

    btnCambiarClienteDocumentos.setAttribute(
        "aria-expanded",
        String(mostrar)
    );
}

function actualizarClienteSeleccionadoDocumentos() {
    if (!clienteDocumentosSelect || !clienteDocumentosNombre) {
        return;
    }

    const opcion = clienteDocumentosSelect.selectedOptions[0];

    clienteDocumentosNombre.textContent =
        opcion && opcion.value
            ? opcion.textContent.trim()
            : "Seleccionar cliente";
}

function actualizarOpcionesClientesDocumentos() {
    if (!clienteDocumentosSelect || !listaClientesDocumentos) {
        return;
    }

    listaClientesDocumentos
        .querySelectorAll(".document-client-option")
        .forEach(button => {
            const seleccionado =
                button.dataset.value === clienteDocumentosSelect.value;

            button.classList.toggle("selected", seleccionado);
            button.setAttribute(
                "aria-pressed",
                String(seleccionado)
            );
        });
}

function renderizarClientesDocumentos(clientes) {
    if (!listaClientesDocumentos) return;

    listaClientesDocumentos.innerHTML = "";

    if (mensajeClientesDocumentosVacios) {
        mensajeClientesDocumentosVacios.hidden = clientes.length > 0;
    }

    clientes.forEach(cliente => {
        const id = cliente.id ?? cliente.client_id;
        const nombre = cliente.nombre ?? cliente.name;

        if (id == null || !nombre) return;

        const button = document.createElement("button");
        button.type = "button";
        button.className = "document-client-option";
        button.dataset.value = String(id);

        button.innerHTML = `
            <span class="document-client-option-icon">
                <i class="bi bi-building"></i>
            </span>
            <span class="document-client-option-name">
                ${escaparHTML(nombre)}
            </span>
        `;

        button.addEventListener("click", function () {
            seleccionarClienteDocumentos(id);
        });

        listaClientesDocumentos.appendChild(button);
    });

    actualizarOpcionesClientesDocumentos();
}

async function cargarClientesDocumentos(
    clientesCargados = null,
    inicioCarga = null
) {
    if (!clienteDocumentosSelect || !listaClientesDocumentos) {
        return;
    }

    try {
        const clientes = Array.isArray(clientesCargados)
            ? clientesCargados
            : await obtenerJSON(
                `${API_URL}/clientes/activos`,
                "No se pudieron consultar los clientes"
            );

        if (!Array.isArray(clientes)) {
            throw new Error(
                "El backend no devolvió una lista de clientes."
            );
        }

        // Mantener visible el skeleton al menos 350 ms
        // para evitar que desaparezca antes de que el navegador lo muestre.
        if (inicioCarga !== null) {
            const tiempoTranscurrido = Date.now() - inicioCarga;
            const tiempoRestante = 350 - tiempoTranscurrido;

            if (tiempoRestante > 0) {
                await new Promise(resolve =>
                    setTimeout(resolve, tiempoRestante)
                );
            }
        }

        clienteDocumentosSelect.innerHTML = "";

        clientes.forEach(cliente => {
            const id = cliente.id ?? cliente.client_id;
            const nombre = cliente.nombre ?? cliente.name;

            if (id == null || !nombre) return;

            const opcion = document.createElement("option");
            opcion.value = String(id);
            opcion.textContent = nombre;

            clienteDocumentosSelect.appendChild(opcion);
        });

        renderizarClientesDocumentos(clientes);
        actualizarClienteSeleccionadoDocumentos();

        clientesDocumentosCargando = false;

        if (clienteDocumentosSelect.value) {
            await aplicarFiltroClienteDocumentos(
                clienteDocumentosSelect.value,
                false
            );
        } else {
            proyectosIdsClienteDocumentos.clear();
        }

    } catch (error) {
        clientesDocumentosCargando = false;
        console.error(
            "No se pudieron cargar los clientes:",
            error
        );

        proyectosIdsClienteDocumentos.clear();

        listaClientesDocumentos.innerHTML = "";

        if (mensajeClientesDocumentosVacios) {
            mensajeClientesDocumentosVacios.hidden = false;
            mensajeClientesDocumentosVacios.textContent =
                "No se pudieron cargar los clientes. Verifica la conexión con el servidor.";
        }

        throw error;
    }
}

async function aplicarFiltroClienteDocumentos(
    clienteId,
    renderizar = true
) {
    proyectosIdsClienteDocumentos.clear();

    if (!clienteId) {
        if (renderizar) {
            aplicarFiltros();
        }

        return;
    }

    const proyectos = await obtenerJSON(
        `${API_URL}/proyectos/cliente/${encodeURIComponent(clienteId)}`,
        "No se pudieron cargar los proyectos del cliente"
    );

    if (!Array.isArray(proyectos)) {
        throw new Error(
            "El backend no devolvió una lista de proyectos."
        );
    }

    proyectos.forEach(proyecto => {
        if (proyecto.id != null) {
            proyectosIdsClienteDocumentos.add(
                String(proyecto.id)
            );
        }
    });

    if (renderizar) {
        aplicarFiltros();
    }
}

function seleccionarClienteDocumentos(clienteId) {
    if (!clienteDocumentosSelect) return;

    clienteDocumentosSelect.value = String(clienteId);

    clienteDocumentosSelect.dispatchEvent(
        new Event("change", { bubbles: true })
    );

    actualizarClienteSeleccionadoDocumentos();
    actualizarOpcionesClientesDocumentos();
    mostrarSelectorClientesDocumentos(false);
}

btnCambiarClienteDocumentos?.addEventListener(
    "click",
    function () {
        const abierto =
            btnCambiarClienteDocumentos.getAttribute(
                "aria-expanded"
            ) === "true";

        const mostrar = !abierto;

        if (mostrar && clientesDocumentosCargando) {
            mostrarSkeletonClientesDocumentos();
        }

        mostrarSelectorClientesDocumentos(mostrar);
    }
);

clienteDocumentosSelect?.addEventListener(
    "change",
    async function () {
        actualizarClienteSeleccionadoDocumentos();
        actualizarOpcionesClientesDocumentos();

        try {
            await aplicarFiltroClienteDocumentos(this.value);
        } catch (error) {
            console.error(
                "Error al filtrar documentos por cliente:",
                error
            );

            mostrarNotificacion(
                error.message ||
                    "No se pudieron filtrar los documentos por cliente.",
                "error"
            );
        }
    }
);


/* =========================================
   FILTROS DINÁMICOS
   ========================================= */

function cargarFiltros() {
    if (filtroTipo) {
        const tipos = [...new Set(
            documentosData
                .map(documento => documento.tipo_documento_nombre)
                .filter(Boolean)
        )].sort((a, b) => a.localeCompare(b, "es"));

        filtroTipo.innerHTML = `
            <option value="">Todos</option>
            ${tipos.map(tipo => `
                <option value="${escaparHTML(tipo)}">
                    ${escaparHTML(tipo)}
                </option>
            `).join("")}
        `;
    }

    if (filtroTecnico) {
        const tecnicos = new Map();

        asignacionesData.forEach(asignacion => {
            (asignacion.tecnicos || []).forEach(tecnico => {
                if (tecnico.id == null) return;

                const nombre = [
                    tecnico.nombre,
                    tecnico.apellido
                ].filter(Boolean).join(" ").trim();

                tecnicos.set(String(tecnico.id), nombre);
            });
        });

        const opciones = [...tecnicos.entries()]
            .sort((a, b) => a[1].localeCompare(b[1], "es"));

        filtroTecnico.innerHTML = `
            <option value="">Todos</option>
            ${opciones.map(([id, nombre]) => `
                <option value="${escaparHTML(id)}">
                    ${escaparHTML(nombre)}
                </option>
            `).join("")}
        `;
    }
}

/* =========================================
   TARJETAS DE DOCUMENTOS
   ========================================= */


function htmlTarjeta(documento) {
    const estado = datosEstadoDocumento(
        documento.estado_asignacion ||
        documento.asignacion?.estado ||
        documento.estado
    );
    const archivo = documento.nombre_archivo || "Documento sin nombre";
    const icono = iconoDocumento(archivo);
    const asignacionId = documento.asignacion_id;

    const detalleUrl =
        `detalle-documentos.html?id=${encodeURIComponent(asignacionId)}`;

    const detallesId = "document-details-" +
        String(documento.id ?? `${asignacionId}-${archivo}`)
            .replace(/[^a-zA-Z0-9_-]/g, "-");

    return `
        <article class="content-card document-assignment">

            <div class="document-assignment-header">

                <div class="document-assignment-main">

                    <div class="document-assignment-icon">
                        <i class="bi bi-folder2-open"></i>
                    </div>

                    <div class="document-assignment-title">

                        <div class="document-assignment-code">
                            <span class="assignment-code">
                                ASG-${String(asignacionId).padStart(4, "0")}
                            </span>
                        </div>

                        <h3>
                            <a href="${detalleUrl}" title="Ver detalle de la asignación">
                                ${escaparHTML(documento.proyecto_nombre || "Proyecto sin nombre")}
                            </a>
                        </h3>

                        <p>
                            <i class="bi bi-geo-alt"></i>
                            Site:
                            <strong>${escaparHTML(documento.site_nombre || "No especificado")}</strong>
                        </p>

                    </div>
                </div>

                <span class="status-badge ${estado.clase}">
                    <i class="bi ${estado.icono}"></i>
                    ${escaparHTML(estado.texto)}
                </span>

            </div>

            <div class="document-assignment-dropdown">

                <button
                    type="button"
                    class="document-details-toggle"
                    aria-expanded="false"
                    aria-controls="${detallesId}"
                >
                    <span>
                        <i class="bi bi-info-circle"></i>
                        Información del documento
                    </span>

                    <i class="bi bi-chevron-down document-details-chevron"></i>
                </button>

                <div
                    class="document-assignment-details"
                    id="${detallesId}"
                    hidden
                >

                    <div class="document-assignment-meta">

                        <div class="document-meta-item">
                            <span class="document-meta-label">
                                Documento entregado
                            </span>

                            <div class="document-file">
                                <div class="document-file-icon ${icono.clase}">
                                    <i class="bi ${icono.icono}"></i>
                                </div>

                                <div class="document-file-info">
                                    <strong title="${escaparHTML(archivo)}">
                                        ${escaparHTML(archivo)}
                                    </strong>
                                    <span>
                                        Versión ${escaparHTML(documento.version ?? "—")}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div class="document-meta-item">
                            <span class="document-meta-label">
                                Tipo de documento
                            </span>
                            <strong>
                                ${escaparHTML(documento.tipo_documento_nombre || "No especificado")}
                            </strong>
                        </div>

                        <div class="document-meta-item">
                            <span class="document-meta-label">
                                Fecha de entrega
                            </span>
                            <strong>
                                ${escaparHTML(fechaTexto(documento.fecha_carga))}
                            </strong>
                        </div>

                    </div>

                </div>

            </div>

            <div class="document-assignment-footer">

                <span>
                    <i class="bi bi-file-earmark-check"></i>
                    Documento registrado en la asignación
                </span>

                <div class="document-actions">
                    <a
                        href="${detalleUrl}"
                        class="btn-secondary-custom"
                        title="Ver detalle"
                    >
                        <i class="bi bi-eye"></i>
                        Ver detalle
                    </a>
                </div>

            </div>

        </article>
    `;
}

/* =========================================
   VISTAS Y FILTROS DE DOCUMENTOS
   ========================================= */

function estadoVistaDocumento(estado) {
    if (estado === "observado") {
        return "observadas";
    }

    if (estado === "completado") {
        return "completadas";
    }

    return "pendientes";
}

function nombreVistaDocumento(vista) {
    const nombres = {
        pendientes: "Pendiente",
        observadas: "Observada",
        completadas: "Completada"
    };

    return nombres[vista] || "Pendiente";
}

function actualizarResumenDocumentos(documentos) {
    const resumen = {
        total: documentos.length,
        pendientes: 0,
        observados: 0,
        completados: 0
    };

    documentos.forEach(documento => {
        const vista = estadoVistaDocumento(
            documento.estado_asignacion
        );

        if (vista === "pendientes") {
            resumen.pendientes++;
        } else if (vista === "observadas") {
            resumen.observados++;
        } else if (vista === "completadas") {
            resumen.completados++;
        }
    });

    const valores = {
        summaryTotalDocumentos: resumen.total,
        summaryPendientesDocumentos: resumen.pendientes,
        summaryObservadosDocumentos: resumen.observados,
        summaryCompletadosDocumentos: resumen.completados
    };

    Object.entries(valores).forEach(([id, valor]) => {
        const elemento = document.getElementById(id);

        if (elemento) {
            elemento.textContent = valor;
        }
    });

    document.querySelectorAll(
        ".document-summary .summary-card"
    ).forEach(card => {
        card.classList.remove("is-loading");
    });
}

function actualizarVistaActivaDocumentos() {
    tarjetasVistaDocumentos.forEach(button => {
        const activa =
            button.dataset.documentView === vistaActualDocumentos;

        button.classList.toggle("active", activa);
        button.setAttribute("aria-pressed", String(activa));
    });
}

function aplicarFiltros() {
    const texto = normalizar(buscar?.value);
    const tipo = filtroTipo?.value || "";
    const tecnicoId = filtroTecnico?.value || "";
    const fecha = filtroFecha?.value || "";

    // Primero se aplica el cliente seleccionado.
    const documentosCliente = documentosData.filter(documento => {
        if (!clienteDocumentosSelect?.value) {
            return true;
        }

        return proyectosIdsClienteDocumentos.has(
            String(documento.asignacion?.proyecto_id)
        );
    });

    // Los contadores representan todos los documentos del cliente,
    // independientemente de los filtros secundarios.
    actualizarResumenDocumentos(documentosCliente);

    actualizarVistaActivaDocumentos();

    const filtrados = documentosCliente.filter(documento => {
        const asignacion = documento.asignacion;

        const vistaDocumento = estadoVistaDocumento(
            asignacion?.estado || documento.estado_asignacion
        );

        const tecnicos = asignacion?.tecnicos || [];

        const coincideTecnico =
            !tecnicoId ||
            tecnicos.some(tecnico =>
                String(tecnico.id) === String(tecnicoId)
            );

        const fechaDocumento = documento.fecha_carga
            ? String(documento.fecha_carga).substring(0, 10)
            : "";

        const contenido = normalizar([
            documento.nombre_archivo,
            documento.proyecto_nombre,
            documento.site_nombre,
            documento.tipo_documento_nombre,
            documento.asignacion_id,
            documento.estado,
            documento.estado_asignacion,
            documento.version,
            asignacion?.cliente_nombre,
            ...tecnicos.map(tecnico =>
                `${tecnico.nombre || ""} ${tecnico.apellido || ""}`
            )
        ].join(" "));

        return vistaDocumento === vistaActualDocumentos
            && (!texto || contenido.includes(texto))
            && (!tipo || documento.tipo_documento_nombre === tipo)
            && coincideTecnico
            && (!fecha || fechaDocumento === fecha);
    });

    if (!filtrados.length) {
        contenedor.innerHTML = `
            <div class="document-empty-state">
                <i class="bi bi-search"></i>
                <strong>No se encontraron documentos</strong>
                <span>
                    No hay documentos registrados que coincidan con los filtros seleccionados.
                </span>
            </div>
        `;

        return;
    }

    contenedor.innerHTML = filtrados
        .map(htmlTarjeta)
        .join("");

    contenedor.setAttribute("aria-busy", "false");
}


/* =========================================
   DESPLEGABLE DE INFORMACIÓN DEL DOCUMENTO
   ========================================= */

contenedor?.addEventListener("click", function (event) {
    const boton = event.target.closest(".document-details-toggle");

    if (!boton) return;

    const detallesId = boton.getAttribute("aria-controls");
    const detalles = document.getElementById(detallesId);

    if (!detalles) return;

    const mostrar = detalles.hidden;

    detalles.hidden = !mostrar;

    boton.setAttribute("aria-expanded", String(mostrar));
});

/* =========================================
   EVENTOS DE FILTROS Y VISTAS
   ========================================= */

tarjetasVistaDocumentos.forEach(button => {
    button.addEventListener("click", function () {
        const vista = this.dataset.documentView;

        if (!["pendientes", "observadas", "completadas"].includes(vista)) {
            return;
        }

        vistaActualDocumentos = vista;
        aplicarFiltros();
    });
});

buscar?.addEventListener("input", aplicarFiltros);
filtroTipo?.addEventListener("change", aplicarFiltros);
filtroTecnico?.addEventListener("change", aplicarFiltros);
filtroFecha?.addEventListener("change", aplicarFiltros);

btnReset?.addEventListener("click", function () {
    if (buscar) buscar.value = "";
    if (filtroTipo) filtroTipo.value = "";
    if (filtroTecnico) filtroTecnico.value = "";
    if (filtroFecha) filtroFecha.value = "";

    aplicarFiltros();
});

/* =========================================
   SIDEBAR MOBILE
   ========================================= */

const sidebar = document.getElementById("sidebar");
const mobileMenuButton = document.getElementById("mobileMenuButton");
const sidebarOverlay = document.getElementById("sidebarOverlay");

mobileMenuButton?.addEventListener("click", () => {
    sidebar?.classList.add("show");
    sidebarOverlay?.classList.add("show");
});

sidebarOverlay?.addEventListener("click", () => {
    sidebar?.classList.remove("show");
    sidebarOverlay?.classList.remove("show");
});

document.querySelectorAll(".sidebar .nav-item").forEach(item => {
    item.addEventListener("click", () => {
        sidebar?.classList.remove("show");
        sidebarOverlay?.classList.remove("show");
    });
});

document.addEventListener("DOMContentLoaded", cargarDocumentos);
