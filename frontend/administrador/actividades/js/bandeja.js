(function () {
    "use strict";

    const API_URL = "https://sistema-gestion-documental-dtnr.onrender.com";
    const ESTADO = window.location.pathname.endsWith("aprobadas.html")
        ? "aprobado"
        : "pendiente";

    const ENDPOINT = `${API_URL}/actividades/registros/admin/?estado=${ESTADO}`;

    let registros = [];

    const $ = id => document.getElementById(id);
    const tbody = $("registrosTablaBody");

    window.SkeletonUI?.mostrarTabla(tbody, {
        filas: 4,
        columnas: 7
    });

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

    function clienteTexto(registro) {
        return registro.cliente?.seleccionado || "Sin cliente";
    }

    function proyectoTexto(registro) {
        return registro.proyecto?.seleccionado || "Sin proyecto";
    }

    function siteTexto(registro) {
        const site = registro.site || {};
        return [site.codigo, site.nombre].filter(Boolean).join(" - ") || "Sin site";
    }

    function notificar(mensaje, tipo = "info") {
        if (typeof window.mostrarNotificacion === "function") {
            window.mostrarNotificacion(mensaje, tipo);
        } else {
            alert(mensaje);
        }
    }

    async function obtenerJSON(url) {
        const respuesta = await fetch(url, { credentials: "include", cache: "no-store" });
        const data = await respuesta.json().catch(() => ({}));
        if (!respuesta.ok) throw new Error(data.detail || "No se pudo consultar la información.");
        return data;
    }

    function actualizarResumen() {
        $("totalRegistros").textContent = registros.length;

        $("totalEvidencias").textContent = registros.reduce(
            (total, item) => total + (item.evidencias || []).filter(e => e.activa).length,
            0
        );

        $("totalTecnicos").textContent = new Set(
            registros.map(item => item.usuario_id)
        ).size;

        [
            "totalRegistros",
            "totalEvidencias",
            "totalTecnicos"
        ].forEach(id => {
            $(id)?.classList.remove("skeleton-value");
        });
    }

    function renderizar() {
        const busqueda = $("buscarRegistro").value.trim().toLowerCase();

        const filtrados = registros.filter(registro => {
            const texto = [
                registro.id,
                registro.usuario_nombre,
                clienteTexto(registro),
                proyectoTexto(registro),
                siteTexto(registro),
                registro.descripcion
            ].join(" ").toLowerCase();

            return texto.includes(busqueda);
        });

        if (!filtrados.length) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7">
                        <div class="activities-empty-state">
                            <i class="bi bi-inbox"></i>
                            <strong>No hay actividades ${ESTADO === "pendiente" ? "pendientes" : "aprobadas"}</strong>
                            <span>Los registros aparecerán aquí cuando corresponda.</span>
                        </div>
                    </td>
                </tr>
            `;
        } else {
            tbody.innerHTML = filtrados.map(registro => `
                <tr class="${registro.normalizacion_pendiente ? "requires-normalization" : ""}">
                    <td>
                        <div class="activities-record-name">
                            <div class="activities-record-title">
                                <strong>Actividad #${registro.id}</strong>

                                ${registro.normalizacion_pendiente ? `
                                    <span
                                        class="activities-normalization-indicator"
                                        title="Esta actividad requiere normalización"
                                        aria-label="Requiere normalización"
                                    >
                                        <svg
                                            viewBox="0 0 24 24"
                                            aria-hidden="true"
                                        >
                                            <path
                                                d="M10.35 3.85a1.9 1.9 0 0 1 3.3 0l7.1 12.3a1.9 1.9 0 0 1-1.65 2.85H4.9a1.9 1.9 0 0 1-1.65-2.85z"
                                            />
                                            <path d="M12 8v4.8"/>
                                            <circle cx="12" cy="16.1" r=".75"/>
                                        </svg>
                                    </span>
                                ` : ""}
                            </div>

                            <span>Versión ${registro.version}</span>
                        </div>
                    </td>
                    <td>${escaparHTML(registro.usuario_nombre)}</td>
                    <td>${fechaTexto(registro.fecha)}</td>
                    <td>
                        <div class="activities-record-name">
                            <strong>${escaparHTML(clienteTexto(registro))}</strong>
                            <span>${escaparHTML(proyectoTexto(registro))}</span>
                        </div>
                    </td>
                    <td>${escaparHTML(siteTexto(registro))}</td>
                    ${ESTADO === "pendiente" ? `
                        <td>${(registro.evidencias || []).filter(e => e.activa).length}</td>
                    ` : `
                        <td>${registro.fecha_revision ? new Date(registro.fecha_revision).toLocaleString("es-PE") : "—"}</td>
                    `}
                    <td class="text-end">
                        <a class="table-action view"
                        href="detalle.html?id=${registro.id}&origen=${ESTADO === "aprobado" ? "aprobadas" : "pendientes"}"
                        title="Revisar detalle">
                            <i class="bi bi-eye"></i>
                        </a>
                    </td>
                </tr>
            `).join("");
        }

        $("totalResultados").textContent =
            `${filtrados.length} registro${filtrados.length === 1 ? "" : "s"} encontrado${filtrados.length === 1 ? "" : "s"}`;

        tbody.setAttribute("aria-busy", "false");
        $("totalResultados").classList.remove("skeleton-line-text");
    }

    async function iniciar() {
        try {
            registros = await obtenerJSON(ENDPOINT);
            if (!Array.isArray(registros)) registros = [];

            registros.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

            actualizarResumen();
            renderizar();
        } catch (error) {
            console.error(error);
            tbody.innerHTML = `
                <tr><td colspan="7" class="text-center py-4 text-danger">
                    ${escaparHTML(error.message || "No se pudieron cargar los registros.")}
                </td></tr>
            `;

            tbody.setAttribute("aria-busy", "false");

            [
                "totalRegistros",
                "totalEvidencias",
                "totalTecnicos"
            ].forEach(id => {
                $(id)?.classList.remove("skeleton-value");
            });

            $("totalResultados").classList.remove("skeleton-line-text");

            notificar(error.message || "No se pudieron cargar los registros.", "error");
        }
    }

    $("buscarRegistro").addEventListener("input", renderizar);

    iniciar();
})();