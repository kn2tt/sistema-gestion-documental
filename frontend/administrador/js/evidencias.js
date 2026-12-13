const API_URL = "https://sistema-gestion-documental-dtnr.onrender.com";

function apiFetch(url, opciones = {}) {
    return fetch(url, {
        ...opciones,
        credentials: "include"
    });
}

const contenedor = document.getElementById("evidenceTableBody");
const buscar = document.getElementById("searchInput");

const vistasEstado = document.querySelectorAll(".evidence-view-card");
let vistaActual = "pendientes";

const filtroDocumento = document.getElementById("documentTypeFilter");
const filtroFecha = document.getElementById("dateFilter");
const btnReset = document.getElementById("btnReset");

const filtroEstadoAsignacion = document.getElementById(
    "assignmentStatusFilter"
);

// Selector de clientes
const clienteEvidenciasSelect = document.getElementById(
    "clienteEvidenciasSelect"
);

const clienteEvidenciasNombre = document.getElementById(
    "clienteEvidenciasNombre"
);

const btnCambiarClienteEvidencias = document.getElementById(
    "btnCambiarClienteEvidencias"
);

const selectorClientesEvidencias = document.getElementById(
    "selectorClientesEvidencias"
);

const listaClientesEvidencias = document.getElementById(
    "listaClientesEvidencias"
);

const mensajeClientesEvidenciasVacios = document.getElementById(
    "mensajeClientesEvidenciasVacios"
);

const evidenceClientCard = document.getElementById(
    "evidenceClientCard"
);

let asignacionesData = [];

let proyectosIdsClienteEvidencias = new Set();
let clientesEvidenciasCargando = true;

const ESTADOS_ENVIADOS = new Set([
    "pendiente_documentacion",
    "en_documentacion",
    "en_revision",
    "observado",
    "completado"
]);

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
    return String(valor ?? "").trim().toLowerCase()
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function fechaISO(valor) {
    if (!valor) return "";

    const fecha = new Date(valor);

    if (Number.isNaN(fecha.getTime())) return "";

    return [
        fecha.getFullYear(),
        String(fecha.getMonth() + 1).padStart(2, "0"),
        String(fecha.getDate()).padStart(2, "0")
    ].join("-");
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

function obtenerTecnicos(asignacion) {
    if (!Array.isArray(asignacion.tecnicos)) return [];

    return asignacion.tecnicos.map(tecnico => ({
        nombre: `${tecnico.nombre ?? ""} ${tecnico.apellido ?? ""}`.trim()
    })).filter(tecnico => tecnico.nombre);
}

function iniciales(nombre) {
    return String(nombre ?? "")
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map(parte => parte[0].toUpperCase())
        .join("") || "T";
}

async function obtenerJSON(url, mensaje) {
    const respuesta = await apiFetch(url);

    let data = {};

    try {
        data = await respuesta.json();
    } catch (_) {}

    if (!respuesta.ok) {
        throw new Error(
            data.detail || `${mensaje} (HTTP ${respuesta.status}).`
        );
    }

    return data;
}

/* =========================================
   ESTADOS DE LOS REQUISITOS
   ========================================= */

function estadoRequisito(evidencias) {
    return evidencias.length ? "completa" : "pendiente";
}

function estadoGeneral(estados) {
    return estados.includes("pendiente")
        ? "pendiente"
        : "completa";
}

function datosEstadoAsignacion(estado) {
    const estados = {
        pendiente_documentacion: [
            "Pendiente de documentación",
            "status-pending",
            "bi-hourglass-split"
        ],
        en_documentacion: [
            "En documentación",
            "status-process",
            "bi-file-earmark-text"
        ],
        en_revision: [
            "En revisión",
            "status-process",
            "bi-search"
        ],
        observado: [
            "Observado",
            "status-observed",
            "bi-exclamation-circle"
        ],
        completado: [
            "Completado",
            "status-complete",
            "bi-check-circle"
        ]
    };

    const dato = estados[estado] || [
        "Enviado",
        "status-process",
        "bi-clock"
    ];

    return {
        texto: dato[0],
        clase: dato[1],
        icono: dato[2]
    };
}

/* =========================================
   CONSULTAR ASIGNACIÓN, CHECKLIST Y FOTOS
   ========================================= */

async function consultarAsignacion(asignacion) {
    const [checklist, evidencias] = await Promise.all([
        obtenerJSON(
            `${API_URL}/asignaciones/${asignacion.id}/checklist`,
            "No se pudo consultar el checklist"
        ),
        obtenerJSON(
            `${API_URL}/evidencias/asignacion/${asignacion.id}`,
            "No se pudieron consultar las evidencias"
        )
    ]);

    // Solo mostrar checklists publicados.
    if (!checklist || checklist.estado !== "publicado") {
        return null;
    }

    const items = Array.isArray(checklist.items)
        ? [...checklist.items].sort(
            (a, b) => Number(a.orden ?? 0) - Number(b.orden ?? 0)
        )
        : [];

    const fotos = Array.isArray(evidencias) ? evidencias : [];

    const estados = items.map(item => {
        const evidenciasItem = fotos.filter(
            evidencia =>
                Number(evidencia.item_checklist_id) === Number(item.id)
        );

        return estadoRequisito(evidenciasItem);
    });

    const completados = estados.filter(
        estado => estado === "completa"
    ).length;

    const pendientes = estados.filter(
        estado => estado === "pendiente"
    ).length;

    const fechas = fotos
        .map(evidencia => evidencia.fecha_carga)
        .filter(Boolean)
        .sort((a, b) => new Date(b) - new Date(a));

    const fechaActualizacion =
        fechas[0] || asignacion.fecha_asignacion || null;

    return {
        asignacion,
        items,
        fotos,
        completados,
        pendientes,
        estadoGeneral: estadoGeneral(estados),
        fechaActualizacion,
        fechaFiltro: fechaISO(fechaActualizacion)
    };
}

/* =========================================
   CARGAR ASIGNACIONES ENVIADAS
   ========================================= */

async function cargarEvidencias() {
    const inicioCargaClientes = Date.now();

    try {
        const [asignaciones, clientes] = await Promise.all([
            obtenerJSON(
                `${API_URL}/asignaciones/`,
                "No se pudieron consultar las asignaciones"
            ),
            obtenerJSON(
                `${API_URL}/clientes/activos`,
                "No se pudieron consultar los clientes"
            )
        ]);

        const enviadas = asignaciones.filter(
            asignacion => ESTADOS_ENVIADOS.has(asignacion.estado)
        );

        const resultados = await Promise.all(
            enviadas.map(async asignacion => {
                try {
                    return await consultarAsignacion(asignacion);
                } catch (error) {
                    console.warn(
                        `No se pudo cargar la asignación ${asignacion.id}:`,
                        error
                    );

                    return null;
                }
            })
        );

        asignacionesData = resultados.filter(Boolean);

        await cargarClientesEvidencias(
            clientes,
            inicioCargaClientes
        );

        actualizarResumen();
        finalizarSkeletonResumen();

        cargarTiposDocumento();
        aplicarFiltros();

        contenedor.setAttribute("aria-busy", "false");

    } catch (error) {
        console.error("Error al cargar evidencias:", error);

        contenedor.innerHTML = `
            <div class="alert alert-danger mb-0">
                <i class="bi bi-exclamation-triangle me-2"></i>
                ${escaparHTML(error.message)}
            </div>
        `;

        actualizarResumen([]);
        finalizarSkeletonResumen();

        if (listaClientesEvidencias) {
            listaClientesEvidencias.innerHTML = "";
        }

        if (mensajeClientesEvidenciasVacios) {
            mensajeClientesEvidenciasVacios.hidden = false;
            mensajeClientesEvidenciasVacios.textContent =
                "No se pudieron cargar los clientes.";
        }

        contenedor.setAttribute("aria-busy", "false");

    } finally {
        if (evidenceClientCard) {
            evidenceClientCard.classList.remove("is-loading");
            evidenceClientCard.setAttribute("aria-busy", "false");
        }

        clientesEvidenciasCargando = false;
    }
}

/* =========================================
   SELECTOR DE CLIENTES
   ========================================= */

function mostrarSelectorClientesEvidencias(mostrar) {
    if (!selectorClientesEvidencias || !btnCambiarClienteEvidencias) {
        return;
    }

    selectorClientesEvidencias.hidden = !mostrar;

    btnCambiarClienteEvidencias.setAttribute(
        "aria-expanded",
        String(mostrar)
    );
}

function actualizarClienteSeleccionadoEvidencias() {
    if (!clienteEvidenciasSelect || !clienteEvidenciasNombre) {
        return;
    }

    const opcion = clienteEvidenciasSelect.selectedOptions[0];

    clienteEvidenciasNombre.textContent =
        opcion && opcion.value
            ? opcion.textContent.trim()
            : "Seleccionar cliente";
}

function actualizarOpcionesClientesEvidencias() {
    if (!clienteEvidenciasSelect || !listaClientesEvidencias) {
        return;
    }

    listaClientesEvidencias
        .querySelectorAll(".evidence-client-option")
        .forEach(button => {
            const seleccionado =
                button.dataset.value === clienteEvidenciasSelect.value;

            button.classList.toggle("selected", seleccionado);
            button.setAttribute(
                "aria-pressed",
                String(seleccionado)
            );
        });
}

function renderizarClientesEvidencias(clientes) {
    if (!listaClientesEvidencias) return;

    listaClientesEvidencias.innerHTML = "";

    if (mensajeClientesEvidenciasVacios) {
        mensajeClientesEvidenciasVacios.hidden = clientes.length > 0;
    }

    clientes.forEach(cliente => {
        const id = cliente.id ?? cliente.client_id;
        const nombre = cliente.nombre ?? cliente.name;

        if (id == null || !nombre) return;

        const button = document.createElement("button");

        button.type = "button";
        button.className = "evidence-client-option";
        button.dataset.value = String(id);

        button.innerHTML = `
            <span class="evidence-client-option-icon">
                <i class="bi bi-building"></i>
            </span>

            <span class="evidence-client-option-name">
                ${escaparHTML(nombre)}
            </span>
        `;

        button.addEventListener("click", function () {
            seleccionarClienteEvidencias(id);
        });

        listaClientesEvidencias.appendChild(button);
    });

    actualizarOpcionesClientesEvidencias();
}

async function cargarClientesEvidencias(
    clientesCargados = null,
    inicioCarga = null
) {
    if (!clienteEvidenciasSelect || !listaClientesEvidencias) {
        return;
    }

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

    // Mantener visible el skeleton al menos 350 ms.
    if (inicioCarga !== null) {
        const tiempoTranscurrido = Date.now() - inicioCarga;
        const tiempoRestante = 350 - tiempoTranscurrido;

        if (tiempoRestante > 0) {
            await new Promise(resolve =>
                setTimeout(resolve, tiempoRestante)
            );
        }
    }

    clienteEvidenciasSelect.innerHTML = "";

    clientes.forEach(cliente => {
        const id = cliente.id ?? cliente.client_id;
        const nombre = cliente.nombre ?? cliente.name;

        if (id == null || !nombre) return;

        const opcion = document.createElement("option");

        opcion.value = String(id);
        opcion.textContent = nombre;

        clienteEvidenciasSelect.appendChild(opcion);
    });

    renderizarClientesEvidencias(clientes);
    actualizarClienteSeleccionadoEvidencias();

    if (clienteEvidenciasSelect.value) {
        await aplicarFiltroClienteEvidencias(
            clienteEvidenciasSelect.value,
            false
        );
    } else {
        proyectosIdsClienteEvidencias.clear();
    }
}

async function aplicarFiltroClienteEvidencias(
    clienteId,
    renderizar = true
) {
    proyectosIdsClienteEvidencias.clear();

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
            proyectosIdsClienteEvidencias.add(
                String(proyecto.id)
            );
        }
    });

    if (renderizar) {
        aplicarFiltros();
    }
}

function seleccionarClienteEvidencias(clienteId) {
    if (!clienteEvidenciasSelect) return;

    clienteEvidenciasSelect.value = String(clienteId);

    clienteEvidenciasSelect.dispatchEvent(
        new Event("change", { bubbles: true })
    );

    actualizarClienteSeleccionadoEvidencias();
    actualizarOpcionesClientesEvidencias();
    mostrarSelectorClientesEvidencias(false);
}

btnCambiarClienteEvidencias?.addEventListener(
    "click",
    function () {
        const abierto =
            btnCambiarClienteEvidencias.getAttribute(
                "aria-expanded"
            ) === "true";

        mostrarSelectorClientesEvidencias(!abierto);
    }
);

clienteEvidenciasSelect?.addEventListener(
    "change",
    async function () {
        actualizarClienteSeleccionadoEvidencias();
        actualizarOpcionesClientesEvidencias();

        try {
            await aplicarFiltroClienteEvidencias(this.value);
        } catch (error) {
            console.error(
                "Error al filtrar evidencias por cliente:",
                error
            );

            mostrarNotificacion(
                error.message ||
                    "No se pudieron filtrar las evidencias por cliente.",
                "error"
            );
        }
    }
);

/* =========================================
   RESUMEN
   ========================================= */

function actualizarResumen(datos = asignacionesData) {
    const total = datos.length;

    const pendientes = datos.filter(
        dato => dato.estadoGeneral === "pendiente"
    ).length;

    const completas = datos.filter(
        dato => dato.estadoGeneral === "completa"
    ).length;

    document.getElementById("totalEvidenceCount").textContent = total;
    document.getElementById("pendingEvidenceCount").textContent = pendientes;
    document.getElementById("completeEvidenceCount").textContent = completas;
}

function finalizarSkeletonResumen() {
    document.querySelectorAll(".summary-card.is-loading").forEach(card => {
        card.classList.remove("is-loading");
        card.setAttribute("aria-busy", "false");
    });

    document.querySelectorAll(".summary-card .skeleton-value").forEach(elemento => {
        elemento.classList.remove("skeleton-value");
    });
}

/* =========================================
   FILTRO DE DOCUMENTOS
   ========================================= */

function cargarTiposDocumento() {
    const tipos = [...new Set(
        asignacionesData
            .map(dato => dato.asignacion.tipo_documento_nombre)
            .filter(Boolean)
    )].sort((a, b) => a.localeCompare(b, "es"));

    filtroDocumento.innerHTML = `
        <option value="">Todos</option>
        ${tipos.map(tipo => `
            <option value="${escaparHTML(tipo)}">
                ${escaparHTML(tipo)}
            </option>
        `).join("")}
    `;
}

/* =========================================
   TARJETAS
   ========================================= */

function htmlTecnicos(tecnicos) {
    if (!tecnicos.length) {
        return `
            <div class="person-cell">
                <div class="mini-avatar">—</div>
                <span>Sin técnicos registrados</span>
            </div>
        `;
    }

    return `
        <div class="evidence-people">
            ${tecnicos.map((tecnico, index) => `
                <div class="person-cell">
                    <div class="mini-avatar ${index % 2 ? "avatar-purple" : ""}">
                        ${escaparHTML(iniciales(tecnico.nombre))}
                    </div>
                    <span>${escaparHTML(tecnico.nombre)}</span>
                </div>
            `).join("")}
        </div>
    `;
}

function htmlTarjeta(dato) {
    const asignacion = dato.asignacion;
    const estado = datosEstadoAsignacion(asignacion.estado);
    const tecnicos = obtenerTecnicos(asignacion);

    const total = dato.items.length;
    const avance = total
        ? Math.round(dato.completados / total * 100)
        : 0;

    const tipo = asignacion.tipo_documento_nombre || "Documento";

    const detallesId = `evidence-details-${asignacion.id}`;

    const detalleUrl =
        `detalle-evidencias.html?id=${encodeURIComponent(asignacion.id)}`;

    return `
        <article
            class="content-card evidence-assignment"
            data-status="${escaparHTML(asignacion.estado)}"
            data-assignment-status="${escaparHTML(asignacion.estado)}"
            data-document-type="${escaparHTML(tipo)}"
            data-date="${dato.fechaFiltro}"
        >

            <div class="evidence-assignment-header">

                <div class="evidence-assignment-main">

                    <div class="evidence-assignment-icon">
                        <i class="bi bi-folder2-open"></i>
                    </div>

                    <div class="evidence-assignment-title">

                        <div class="evidence-assignment-code">
                            <span class="assignment-code">
                                ASG-${String(asignacion.id).padStart(4, "0")}
                            </span>
                        </div>

                        <h3>
                            ${escaparHTML(asignacion.proyecto_nombre || "Proyecto sin nombre")}
                        </h3>

                        <p>
                            <i class="bi bi-geo-alt"></i>
                            Site:
                            <strong>
                                ${escaparHTML(asignacion.site_nombre || "No especificado")}
                            </strong>
                        </p>

                    </div>
                </div>

                <span class="status-badge ${estado.clase}">
                    <i class="bi ${estado.icono}"></i>
                    ${escaparHTML(estado.texto)}
                </span>

            </div>

            <div class="evidence-assignment-dropdown">

                <button
                    type="button"
                    class="evidence-details-toggle"
                    aria-expanded="false"
                    aria-controls="${detallesId}"
                >
                    <span>
                        <i class="bi bi-info-circle"></i>
                        Información de las evidencias
                    </span>

                    <i class="bi bi-chevron-down evidence-details-chevron"></i>
                </button>

                <div
                    class="evidence-assignment-details"
                    id="${detallesId}"
                    hidden
                >

                    <div class="evidence-assignment-meta">

                        <div class="evidence-meta-item">

                            <span class="evidence-meta-label">
                                Técnicos responsables
                            </span>

                            ${htmlTecnicos(tecnicos)}

                        </div>

                        <div class="evidence-meta-item">

                            <span class="evidence-meta-label">
                                Tipo de documento
                            </span>

                            <strong>
                                ${escaparHTML(tipo)}
                            </strong>

                        </div>

                        <div class="evidence-meta-item evidence-progress">

                            <span class="evidence-meta-label">
                                Progreso fotográfico
                            </span>

                            <strong>
                                ${dato.completados} de ${total} requisitos completados
                            </strong>

                            <div class="evidence-progress-track">
                                <div
                                    class="evidence-progress-fill"
                                    style="width:${avance}%"
                                ></div>
                            </div>

                            <span class="evidence-progress-caption">
                                ${avance}% completado
                            </span>

                        </div>

                    </div>

                </div>

            </div>

            <div class="evidence-assignment-footer">

                <span>
                    <i class="bi bi-calendar3"></i>
                    Última actualización:
                    ${escaparHTML(fechaTexto(dato.fechaActualizacion))}
                </span>

                <a
                    href="${detalleUrl}"
                    class="btn-secondary-custom"
                >
                    <i class="bi bi-eye"></i>
                    Ver evidencias
                </a>

            </div>

        </article>
    `;
}

/* =========================================
   FILTROS
   ========================================= */

function fechaCoincide(fecha, filtro) {
    if (!filtro) return true;
    if (!fecha) return false;

    const valor = new Date(`${fecha}T00:00:00`);
    const hoy = new Date();

    hoy.setHours(0, 0, 0, 0);

    if (filtro === "today") {
        return valor.getTime() === hoy.getTime();
    }

    if (filtro === "week") {
        const inicio = new Date(hoy);
        inicio.setDate(hoy.getDate() - 6);

        return valor >= inicio && valor <= hoy;
    }

    if (filtro === "month") {
        return valor.getMonth() === hoy.getMonth()
            && valor.getFullYear() === hoy.getFullYear();
    }

    return true;
}

function aplicarFiltros() {
    const texto = normalizar(buscar.value);
    const tipo = filtroDocumento.value;
    const fecha = filtroFecha.value;

    const filtradas = asignacionesData.filter(dato => {
        const asignacion = dato.asignacion;

        const contenido = normalizar([
            asignacion.proyecto_nombre,
            asignacion.site_nombre,
            asignacion.tipo_documento_nombre,
            ...obtenerTecnicos(asignacion).map(t => t.nombre),
            ...dato.items.map(i => i.titulo || i.requisito_nombre)
        ].join(" "));

        const estado = asignacion.estado;

        let coincideEstado = false;

        if (vistaActual === "pendientes") {
            coincideEstado = [
                "pendiente_documentacion",
                "en_documentacion",
                "en_revision"
            ].includes(estado);
        } else if (vistaActual === "observadas") {
            coincideEstado = estado === "observado";
        } else if (vistaActual === "completadas") {
            coincideEstado = estado === "completado";
        }

        return coincideEstado
            && (!texto || contenido.includes(texto))
            && (!tipo || asignacion.tipo_documento_nombre === tipo)
            && fechaCoincide(dato.fechaFiltro, fecha);
    });

    if (!filtradas.length) {
        const mensajes = {
            pendientes: "No hay asignaciones pendientes.",
            observadas: "No hay asignaciones observadas.",
            completadas: "No hay asignaciones completadas."
        };

        contenedor.innerHTML = `
            <div class="evidence-empty-state">
                <i class="bi bi-search"></i>
                <strong>${mensajes[vistaActual]}</strong>
                <span>No se encontraron asignaciones que coincidan con los filtros seleccionados.</span>
            </div>
        `;
        return;
    }

    contenedor.innerHTML = filtradas.map(htmlTarjeta).join("");
}

/* =========================================
   EVENTOS
   ========================================= */

buscar.addEventListener("input", aplicarFiltros);
filtroDocumento.addEventListener("change", aplicarFiltros);
filtroFecha.addEventListener("change", aplicarFiltros);

vistasEstado.forEach(vista => {
    vista.addEventListener("click", () => {
        vistaActual = vista.dataset.evidenceView;

        vistasEstado.forEach(elemento => {
            const seleccionada = elemento === vista;

            elemento.classList.toggle("active", seleccionada);
            elemento.setAttribute(
                "aria-pressed",
                String(seleccionada)
            );
        });

        aplicarFiltros();
    });
});

btnReset.addEventListener("click", () => {
    buscar.value = "";
    filtroDocumento.value = "";
    filtroFecha.value = "";

    aplicarFiltros();
});

// Desplegar información de cada tarjeta.
contenedor.addEventListener("click", event => {
    const boton = event.target.closest(".evidence-details-toggle");

    if (!boton) return;

    const detallesId = boton.getAttribute("aria-controls");
    const detalles = document.getElementById(detallesId);

    if (!detalles) return;

    const mostrar = detalles.hidden;

    detalles.hidden = !mostrar;

    boton.setAttribute(
        "aria-expanded",
        String(mostrar)
    );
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

document.addEventListener("DOMContentLoaded", cargarEvidencias);