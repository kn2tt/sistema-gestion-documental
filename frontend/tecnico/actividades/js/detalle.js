(function () {
    "use strict";

    const API_URL = "https://sistema-gestion-documental-dtnr.onrender.com";
    const BASE = `${API_URL}/actividades/registros`;
    const recordId = new URLSearchParams(window.location.search).get("id");

    const $ = id => document.getElementById(id);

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

    function estadoTexto(estado) {
        return ({
            pendiente: "Pendiente de revisión",
            observado: "Requiere correcciones",
            aprobado: "Aprobada"
        })[estado] || estado;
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
        if (!respuesta.ok) throw new Error(data.detail || "No se pudo obtener la información.");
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

    function listaTexto(items, propiedad = null) {
        if (!Array.isArray(items) || !items.length) return '<span class="text-muted">No especificado</span>';
        return `<ul class="activities-detail-list">${items.map(item => {
            const texto = propiedad ? item?.[propiedad] : item;
            return `<li>${escaparHTML(texto)}</li>`;
        }).join("")}</ul>`;
    }

    function renderizarRegistro(registro) {
        const estado = registro.estado;
        const evidencias = (registro.evidencias || []).filter(item => item.activa);

        $("detalleEstado").hidden = false;
        $("detalleEstado").className = `activities-detail-status ${estado}`;
        $("detalleEstado").innerHTML = `
            <div>
                <strong>${estadoTexto(estado)}</strong>
                <span>Registro #${registro.id} · Versión ${registro.version}</span>
            </div>
            ${estado === "observado" ? `
                <a class="btn btn-primary" href="registrar.html?id=${registro.id}">
                    <i class="bi bi-pencil-square"></i> Corregir registro
                </a>
            ` : ""}
        `;

        const personal = registro.personal?.seleccionados || [];
        const personalTexto = personal.map(item =>
            `${item.nombres || ""} ${item.apellidos || ""}`.trim()
        ).filter(Boolean);

        const cliente = registro.cliente?.seleccionado || "Sin cliente";
        const proyecto = registro.proyecto?.seleccionado || "Sin proyecto";
        const site = registro.site || {};
        const siteTexto = [site.codigo, site.nombre].filter(Boolean).join(" - ");

        $("detalleActividad").innerHTML = `
            <div class="configuration-card activities-detail-card">

                ${estado === "observado" ? `
                    <div class="activities-observation activities-detail-observation">
                        <div class="activities-observation-icon">
                            <i class="bi bi-exclamation-triangle-fill"></i>
                        </div>

                        <div>
                            <strong>Motivo de observación</strong>
                            <p>${escaparHTML(
                                registro.observacion ||
                                "No se recibió el motivo de observación."
                            )}</p>
                        </div>
                    </div>
                ` : ""}

                <div class="activities-detail-header">
                    <div>
                        <h2>Información general</h2>
                        <p>Datos principales del registro de actividad.</p>
                    </div>
                    <span class="activity-status activity-status-${estado}">${estadoTexto(estado)}</span>
                </div>

                <div class="activities-detail-fields">
                    <div><span>Fecha</span><strong>${fechaTexto(registro.fecha)}</strong></div>
                    <div><span>Horario</span><strong>${escaparHTML(registro.hora_inicio)} - ${escaparHTML(registro.hora_fin)}</strong></div>
                    <div><span>Cliente</span><strong>${escaparHTML(cliente)}</strong></div>
                    <div><span>Proyecto</span><strong>${escaparHTML(proyecto)}</strong></div>
                    <div><span>Site</span><strong>${escaparHTML(siteTexto || "Sin site")}</strong></div>
                    <div><span>Registrado por</span><strong>${escaparHTML(registro.usuario_nombre)}</strong></div>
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

        $("evidenciasGrid")?.addEventListener("click", async evento => {
            const boton = evento.target.closest("[data-evidence-id]");
            if (!boton) return;

            try {
                const evidenciaId = boton.dataset.evidenceId;
                const resultado = await obtenerJSON(
                    `${BASE}/tecnico/${registro.id}/evidencias/${evidenciaId}/url`
                );

                if (resultado.url) {
                    window.open(resultado.url, "_blank", "noopener");
                } else {
                    notificar("No se pudo obtener el enlace de la fotografía.", "error");
                }
            } catch (error) {
                notificar(error.message, "error");
            }
        });
    }

    async function iniciar() {
        if (!recordId) {
            $("detalleActividad").innerHTML = `
                <div class="configuration-card p-4">No se indicó el registro que deseas consultar.</div>
            `;
            $("detalleActividad").setAttribute("aria-busy", "false");
            return;
        }

        try {
            const [usuario, registro] = await Promise.all([
                obtenerJSON(`${API_URL}/auth/me`),
                obtenerJSON(`${BASE}/tecnico/${recordId}`)
            ]);

            actualizarUsuario(usuario);
            renderizarRegistro(registro);

            $("detalleActividad").setAttribute("aria-busy", "false");
        } catch (error) {
            console.error(error);
            $("detalleActividad").innerHTML = `
                <div class="configuration-card p-4 text-danger">
                    ${escaparHTML(error.message || "No se pudo cargar el registro.")}
                </div>
            `;

            $("detalleActividad").setAttribute("aria-busy", "false");

            notificar(error.message || "No se pudo cargar el registro.", "error");
        }
    }

    iniciar();
})();