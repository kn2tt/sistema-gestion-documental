(function () {
    "use strict";

    const API_URL = "https://sistema-gestion-documental-dtnr.onrender.com";
    const ENDPOINT = `${API_URL}/actividades/registros/tecnico/mis-registros`;

    let registros = [];
    let estadoActual = "pendiente";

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

    function nombreCliente(registro) {
        return registro.cliente?.seleccionado || "Sin cliente";
    }

    function nombreProyecto(registro) {
        return registro.proyecto?.seleccionado || "";
    }

    function nombreSite(registro) {
        const site = registro.site || {};
        return [site.codigo, site.nombre].filter(Boolean).join(" - ") || "Sin site";
    }

    function fechaTexto(fecha) {
        if (!fecha) return "—";
        const partes = String(fecha).slice(0, 10).split("-");
        return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : fecha;
    }

    function estadoTexto(estado) {
        return ({
            pendiente: "Pendiente",
            observado: "Observada",
            aprobado: "Aprobada"
        })[estado] || estado;
    }

    function claseEstado(estado) {
        return `activity-status-${estado}`;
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

    function actualizarUsuario(usuario) {
        const nombre = `${usuario?.nombre || ""} ${usuario?.apellido || ""}`.trim() || "Técnico";
        const iniciales = nombre.split(/\s+/).slice(0, 2).map(p => p[0]).join("").toUpperCase();

        $("sidebarUserName").textContent = nombre;
        $("sidebarUserEmail").textContent = usuario?.correo || "Usuario del sistema";
        $("sidebarUserAvatar").textContent = iniciales;
        $("topbarUserName").textContent = nombre;
        $("topbarUserAvatar").textContent = iniciales;
    }

    function actualizarResumen() {
        const cantidad = estado =>
            registros.filter(item => item.estado === estado).length;

        $("totalRegistros").textContent = registros.length;
        $("totalPendientes").textContent = cantidad("pendiente");
        $("totalObservadas").textContent = cantidad("observado");
        $("totalAprobadas").textContent = cantidad("aprobado");

        [
            "totalRegistros",
            "totalPendientes",
            "totalObservadas",
            "totalAprobadas"
        ].forEach(id => {
            $(id)?.classList.remove("skeleton-value");
        });
    }

    function renderizar() {
        const busqueda = $("buscarRegistro").value.trim().toLowerCase();

        const filtrados = registros.filter(registro => {
            const coincideEstado = estadoActual === "todos" || registro.estado === estadoActual;
            const texto = [
                registro.id,
                nombreCliente(registro),
                nombreProyecto(registro),
                nombreSite(registro),
                registro.descripcion
            ].join(" ").toLowerCase();

            return coincideEstado && texto.includes(busqueda);
        });

        if (!filtrados.length) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7">
                        <div class="activities-empty-state">
                            <i class="bi bi-inbox"></i>
                            <strong>No hay registros para mostrar</strong>
                            <span>Cuando registres una actividad aparecerá en esta lista.</span>
                        </div>
                    </td>
                </tr>
            `;
        } else {
            tbody.innerHTML = filtrados.map(registro => `
                <tr>
                    <td>
                        <div class="activities-record-name">
                            <strong>Actividad #${registro.id}</strong>
                            <span>${escaparHTML(registro.usuario_nombre || "Registro propio")}</span>
                        </div>
                    </td>
                    <td>${fechaTexto(registro.fecha)}</td>
                    <td>
                        <div class="activities-record-name">
                            <strong>${escaparHTML(nombreCliente(registro))}</strong>
                            <span>${escaparHTML(nombreProyecto(registro) || "Sin proyecto")}</span>
                        </div>
                    </td>
                    <td>${escaparHTML(nombreSite(registro))}</td>
                    <td>
                        <span class="activity-status ${claseEstado(registro.estado)}">
                            ${estadoTexto(registro.estado)}
                        </span>
                    </td>
                    <td>v${Number(registro.version || 1)}</td>
                    <td class="text-end">
                        <a class="table-action view" href="detalle.html?id=${registro.id}" title="Ver detalle">
                            <i class="bi bi-eye"></i>
                        </a>
                        ${registro.estado === "observado" ? `
                            <a class="table-action edit" href="registrar.html?id=${registro.id}" title="Corregir registro">
                                <i class="bi bi-pencil-square"></i>
                            </a>
                        ` : ""}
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
            const [usuario, datos] = await Promise.all([
                obtenerJSON(`${API_URL}/auth/me`),
                obtenerJSON(ENDPOINT)
            ]);

            actualizarUsuario(usuario);
            registros = Array.isArray(datos) ? datos : [];
            registros.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

            actualizarResumen();
            renderizar();
        } catch (error) {
            console.error(error);
            tbody.innerHTML = `
                <tr><td colspan="7" class="text-center py-4 text-danger">
                    ${escaparHTML(error.message || "No se pudieron cargar tus registros.")}
                </td></tr>
            `;

            tbody.setAttribute("aria-busy", "false");

            [
                "totalRegistros",
                "totalPendientes",
                "totalObservadas",
                "totalAprobadas"
            ].forEach(id => {
                $(id)?.classList.remove("skeleton-value");
            });

            $("totalResultados").classList.remove("skeleton-line-text");

            notificar(error.message || "No se pudieron cargar tus registros.", "error");
        }
    }

    document.querySelectorAll(".activities-status-views [data-estado]")
        .forEach(boton => {
            boton.addEventListener("click", () => {
                estadoActual = boton.dataset.estado;

                document.querySelectorAll(
                    ".activities-status-views [data-estado]"
                ).forEach(item => {
                    const activo = item === boton;

                    item.classList.toggle("active", activo);
                    item.setAttribute("aria-pressed", String(activo));
                });

                renderizar();
            });
        });

    $("buscarRegistro").addEventListener("input", renderizar);

    iniciar();
})();