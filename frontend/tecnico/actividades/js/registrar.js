(function () {
    "use strict";

    const API_URL = "http://127.0.0.1:8000";
    const BASE = `${API_URL}/actividades`;

    const params = new URLSearchParams(window.location.search);
    const recordId = params.get("id");

    let personalCatalogo = [];
    let clientesCatalogo = [];
    let proyectosCatalogo = [];
    let sitesCatalogo = [];
    let tiposCatalogo = [];
    let equiposCatalogo = [];
    let materialesCatalogo = [];

    let equiposSeleccionados = [];
    let materialesSeleccionados = [];
    let registroActual = null;
    let evidenciasActivasActuales = 0;

    const selectoresMultiples = new Map();

    const $ = id => document.getElementById(id);

    const form = $("actividadForm");
    const botonGuardar = $("btnGuardarActividad");

    function escaparHTML(valor) {
        return String(valor ?? "").replace(/[&<>"']/g, caracter => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[caracter]);
    }

    async function apiFetch(url, opciones = {}) {
        if (typeof window.activitiesApiFetch !== "function") {
            throw new Error("No se pudo inicializar el servicio de comunicación con el servidor.");
        }

        return window.activitiesApiFetch(API_URL, url, opciones);
    }

    async function obtenerJSON(url) {
        const respuesta = await apiFetch(url);
        const data = await respuesta.json().catch(() => ({}));

        if (!respuesta.ok) {
            const detalle = Array.isArray(data.detail)
                ? data.detail.map(item => item.msg).join(" ")
                : data.detail;

            throw new Error(detalle || "No se pudieron cargar los datos.");
        }

        return data;
    }

    async function enviarJSON(url, metodo, datos) {
        const respuesta = await apiFetch(url, {
            method: metodo,
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(datos)
        });

        const data = await respuesta.json().catch(() => ({}));

        if (!respuesta.ok) {
            const detalle = Array.isArray(data.detail)
                ? data.detail.map(item => item.msg).join(" ")
                : data.detail;

            throw new Error(detalle || "No se pudo guardar la actividad.");
        }

        return data;
    }

    function notificar(mensaje, tipo = "info") {
        if (typeof window.mostrarNotificacion === "function") {
            window.mostrarNotificacion(mensaje, tipo);
        } else {
            alert(mensaje);
        }
    }

    function llenarSelect(elemento, registros, textoVacio, obtenerValor, obtenerTexto) {
        elemento.innerHTML = "";

        const opcionInicial = document.createElement("option");
        opcionInicial.value = "";
        opcionInicial.textContent = textoVacio;
        elemento.appendChild(opcionInicial);

        registros.forEach(registro => {
            const option = document.createElement("option");

            option.value = obtenerValor(registro);
            option.textContent = obtenerTexto(registro);

            elemento.appendChild(option);
        });
    }

    function obtenerSeleccionMultiple(elemento) {
        return Array.from(elemento.selectedOptions)
            .map(option => option.value);
    }

    // =====================================================
    // SELECTORES MÚLTIPLES CON BÚSQUEDA
    // =====================================================

    function crearSelectorMultiple(elemento, textoBusqueda) {
        if (!elemento || selectoresMultiples.has(elemento)) {
            return;
        }

        const contenedor = document.createElement("div");
        contenedor.className = "activities-multiselect";

        contenedor.innerHTML = `
            <div class="activities-multiselect-header">
                <div class="activities-multiselect-information">
                    <strong class="activities-multiselect-count">
                        0 seleccionados
                    </strong>
                    <span>
                        Selecciona todas las opciones que correspondan.
                    </span>
                </div>

                <button
                    type="button"
                    class="activities-multiselect-clear"
                >
                    Limpiar
                </button>
            </div>

            <div class="activities-multiselect-search">
                <i class="bi bi-search"></i>

                <input
                    type="search"
                    class="form-control"
                    placeholder="${escaparHTML(textoBusqueda)}"
                    autocomplete="off"
                    aria-label="${escaparHTML(textoBusqueda)}"
                >
            </div>

            <div
                class="activities-multiselect-options"
                role="group"
            ></div>
        `;

        elemento.parentNode.insertBefore(contenedor, elemento);

        elemento.classList.add("activities-native-select");
        elemento.removeAttribute("required");
        elemento.setAttribute("aria-hidden", "true");
        elemento.setAttribute("tabindex", "-1");

        const ayuda = elemento.nextElementSibling;

        if (ayuda && ayuda.classList.contains("form-text")) {
            ayuda.hidden = true;
        }

        const buscar = contenedor.querySelector("input");
        const lista = contenedor.querySelector(".activities-multiselect-options");
        const contador = contenedor.querySelector(".activities-multiselect-count");
        const limpiar = contenedor.querySelector(".activities-multiselect-clear");

        function renderizar() {
            const opciones = Array.from(elemento.options)
                .filter(option => option.value !== "");

            const seleccionadas = opciones.filter(option => option.selected);

            contador.textContent =
                `${seleccionadas.length} seleccionado${seleccionadas.length === 1 ? "" : "s"}`;

            const filtro = buscar.value.trim().toLocaleLowerCase();

            const visibles = opciones.filter(option =>
                option.textContent.toLocaleLowerCase().includes(filtro)
            );

            if (!visibles.length) {
                lista.innerHTML = `
                    <div class="activities-multiselect-empty">
                        <i class="bi bi-search"></i>
                        <span>No se encontraron opciones.</span>
                    </div>
                `;
                return;
            }

            lista.innerHTML = visibles.map(option => `
                <label class="activities-multiselect-option">
                    <input
                        type="checkbox"
                        value="${escaparHTML(option.value)}"
                        ${option.selected ? "checked" : ""}
                    >
                    <span>${escaparHTML(option.textContent)}</span>
                </label>
            `).join("");
        }

        lista.addEventListener("change", evento => {
            const checkbox = evento.target.closest('input[type="checkbox"]');

            if (!checkbox) {
                return;
            }

            const option = Array.from(elemento.options)
                .find(item => item.value === checkbox.value);

            if (option) {
                option.selected = checkbox.checked;

                elemento.dispatchEvent(
                    new Event("change", { bubbles: true })
                );
            }

            renderizar();
        });

        buscar.addEventListener("input", renderizar);

        limpiar.addEventListener("click", () => {
            Array.from(elemento.options).forEach(option => {
                option.selected = false;
            });

            elemento.dispatchEvent(
                new Event("change", { bubbles: true })
            );

            renderizar();
        });

        selectoresMultiples.set(elemento, renderizar);

        renderizar();
    }

    function actualizarSelectorMultiple(elemento) {
        const renderizar = selectoresMultiples.get(elemento);

        if (renderizar) {
            renderizar();
        }
    }

    function actualizarTodosLosSelectoresMultiples() {
        selectoresMultiples.forEach(renderizar => renderizar());
    }

    function seleccionarOpciones(elemento, valores) {
        const conjunto = new Set((valores || []).map(String));

        Array.from(elemento.options).forEach(option => {
            option.selected = conjunto.has(String(option.value));
        });

        actualizarSelectorMultiple(elemento);
    }

    // =====================================================
    // USUARIO Y SESIÓN
    // =====================================================

    function actualizarUsuario(usuario) {
        const nombre = `${usuario?.nombre || ""} ${usuario?.apellido || ""}`.trim()
            || "Técnico";

        const iniciales = nombre
            .split(/\s+/)
            .slice(0, 2)
            .map(parte => parte[0])
            .join("")
            .toUpperCase();

        $("sidebarUserName").textContent = nombre;
        $("sidebarUserEmail").textContent = usuario?.correo || "Usuario del sistema";
        $("sidebarUserAvatar").textContent = iniciales;

        $("topbarUserName").textContent = nombre;
        $("topbarUserAvatar").textContent = iniciales;
    }

    async function cargarUsuario() {
        try {
            // La ruta debe apuntar al backend, no al servidor del frontend.
            const usuario = await obtenerJSON(`${API_URL}/auth/me`);

            if (usuario.rol !== "tecnico") {
                notificar(
                    "No tienes permisos para acceder al Registro de Actividades.",
                    "warning"
                );

                window.location.replace("../../index.html");
                return false;
            }

            actualizarUsuario(usuario);

            return true;

        } catch (error) {
            console.error("No se pudo validar la sesión:", error);

            window.location.replace("../../index.html");

            return false;
        }
    }

    // =====================================================
    // CATÁLOGOS
    // =====================================================

    async function cargarCatalogos() {
        const resultados = await Promise.all([
            obtenerJSON(`${BASE}/personal/activos`),
            obtenerJSON(`${BASE}/clientes/activos`),
            obtenerJSON(`${BASE}/tipos/activos`),
            obtenerJSON(`${BASE}/equipos/activos`),
            obtenerJSON(`${BASE}/materiales/activos`)
        ]);

        personalCatalogo = resultados[0];
        clientesCatalogo = resultados[1];
        tiposCatalogo = resultados[2];
        equiposCatalogo = resultados[3];
        materialesCatalogo = resultados[4];

        llenarSelect(
            $("personalSelect"),
            personalCatalogo,
            "Selecciona el personal",
            item => item.id,
            item => `${item.nombres} ${item.apellidos}`.trim()
        );

        llenarSelect(
            $("clienteSelect"),
            clientesCatalogo,
            "Seleccionar cliente",
            item => item.id,
            item => item.nombre
        );

        llenarSelect(
            $("tipoActividadSelect"),
            tiposCatalogo,
            "Seleccionar tipos de actividad",
            item => item.nombre,
            item => item.nombre
        );

        llenarSelect(
            $("equipoSelect"),
            equiposCatalogo,
            "Seleccionar equipo",
            item => item.id,
            item => item.nombre
        );

        llenarSelect(
            $("materialSelect"),
            materialesCatalogo,
            "Seleccionar material",
            item => item.id,
            item => item.nombre
        );

        crearSelectorMultiple(
            $("personalSelect"),
            "Buscar personal..."
        );

        crearSelectorMultiple(
            $("tipoActividadSelect"),
            "Buscar tipo de actividad..."
        );
    }

    async function cargarProyectosYSites(clienteId) {
        proyectosCatalogo = [];
        sitesCatalogo = [];

        $("proyectoSelect").innerHTML =
            '<option value="">Sin proyecto específico</option>';

        $("siteSelect").innerHTML =
            '<option value="">Seleccionar site</option>';

        $("proyectoSelect").disabled = true;
        $("siteSelect").disabled = true;

        if (!clienteId) {
            return;
        }

        const [proyectos, sites] = await Promise.all([
            obtenerJSON(`${BASE}/proyectos/cliente/${clienteId}/activos`),
            obtenerJSON(`${BASE}/sites/cliente/${clienteId}/activos`)
        ]);

        proyectosCatalogo = proyectos;
        sitesCatalogo = sites;

        llenarSelect(
            $("proyectoSelect"),
            proyectosCatalogo,
            "Sin proyecto específico",
            item => item.id,
            item => item.nombre
        );

        llenarSelect(
            $("siteSelect"),
            sitesCatalogo,
            "Seleccionar site",
            item => item.id,
            item => `${item.codigo ? item.codigo + " - " : ""}${item.nombre}`
        );

        $("proyectoSelect").disabled = false;
        $("siteSelect").disabled = false;
    }

    // =====================================================
    // VISTAS CONDICIONALES
    // =====================================================

    function actualizarVistaSiteManual() {
        const manual = $("siteManual").checked;

        $("siteManualContainer").hidden = !manual;
        $("siteCatalogoContainer").hidden = manual;

        $("siteSelect").required = !manual;
        $("siteCodigoManual").required = manual;
        $("siteNombreManual").required = manual;
    }

    function actualizarVistaAvance() {
        const culminado = document.querySelector(
            "input[name='culminado']:checked"
        )?.value;

        $("avanceSection").hidden = culminado !== "no";

        $("avance").required = culminado === "no";
        $("pendientes").required = culminado === "no";
    }

    // =====================================================
    // EQUIPOS
    // =====================================================

    function renderizarEquipos() {
        $("equiposLista").innerHTML = equiposSeleccionados.map((equipo, index) => `
            <div class="activities-selected-item">
                <div>
                    <strong>${escaparHTML(equipo.nombre)}</strong>

                    <span>
                        ${equipo.partNumber
                            ? `Part Number: ${escaparHTML(equipo.partNumber)}`
                            : ""}

                        ${equipo.serialNumber
                            ? ` · Serie: ${escaparHTML(equipo.serialNumber)}`
                            : ""}
                    </span>
                </div>

                <button
                    type="button"
                    class="table-action delete"
                    data-quitar-equipo="${index}"
                    title="Retirar"
                    aria-label="Retirar equipo"
                >
                    <i class="bi bi-trash"></i>
                </button>
            </div>
        `).join("");
    }

    function agregarEquipo() {
        const id = $("equipoSelect").value;
        const manual = $("equipoManual").checked;

        const catalogo = equiposCatalogo.find(
            item => String(item.id) === id
        );

        if (!manual && !catalogo) {
            notificar(
                "Selecciona un equipo o activa el registro manual.",
                "warning"
            );
            return;
        }

        const nombre = manual
            ? $("equipoNombreManual").value.trim()
            : catalogo.nombre;

        if (!nombre) {
            notificar("Ingresa el nombre del equipo.", "warning");
            return;
        }

        const partNumber = $("equipoPartNumber").value.trim()
            || catalogo?.part_number
            || "";

        const serialNumber = $("equipoSerialNumber").value.trim();

        if (catalogo?.tiene_serial && !serialNumber) {
            notificar(
                "Debes ingresar el número de serie de este equipo.",
                "warning"
            );
            return;
        }

        equiposSeleccionados.push({
            nombre,
            partNumber,
            serialNumber,
            equipoManual: manual,
            requiereSerialNumber: Boolean(catalogo?.tiene_serial)
        });

        $("equipoSelect").value = "";
        $("equipoPartNumber").value = "";
        $("equipoSerialNumber").value = "";
        $("equipoNombreManual").value = "";

        $("equipoManual").checked = false;
        $("equipoSelect").disabled = false;
        $("equipoManualContainer").hidden = true;

        renderizarEquipos();
    }

    // =====================================================
    // MATERIALES
    // =====================================================

    function renderizarMateriales() {
        $("materialesLista").innerHTML = materialesSeleccionados.map((material, index) => `
            <div class="activities-selected-item">
                <div>
                    <strong>${escaparHTML(material.nombre)}</strong>

                    <span>
                        ${escaparHTML(material.tipo || "")}
                        ${material.medida
                            ? ` · ${escaparHTML(material.medida)}`
                            : ""}
                        · Cantidad: ${escaparHTML(material.cantidad)}
                    </span>
                </div>

                <button
                    type="button"
                    class="table-action delete"
                    data-quitar-material="${index}"
                    title="Retirar"
                    aria-label="Retirar material"
                >
                    <i class="bi bi-trash"></i>
                </button>
            </div>
        `).join("");
    }

    function agregarMaterial() {
        const id = $("materialSelect").value;

        const material = materialesCatalogo.find(
            item => String(item.id) === id
        );

        if (!material) {
            notificar("Selecciona un material.", "warning");
            return;
        }

        const cantidad = Number($("materialCantidad").value);

        if (!Number.isFinite(cantidad) || cantidad <= 0) {
            notificar(
                "Ingresa una cantidad válida para el material.",
                "warning"
            );
            return;
        }

        materialesSeleccionados.push({
            nombre: material.nombre,
            tipo: $("materialTipo").value.trim()
                || material.tipo_especificacion
                || "",
            medida: $("materialMedida").value.trim()
                || material.unidad_medida
                || "",
            cantidad
        });

        $("materialSelect").value = "";
        $("materialTipo").value = "";
        $("materialMedida").value = "";
        $("materialCantidad").value = "";

        renderizarMateriales();
    }

    // =====================================================
    // DATOS DEL FORMULARIO
    // =====================================================

    function obtenerDatosFormulario() {
        const clienteId = $("clienteSelect").value;

        const cliente = clientesCatalogo.find(
            item => String(item.id) === clienteId
        );

        const proyectoId = $("proyectoSelect").value;

        const proyecto = proyectosCatalogo.find(
            item => String(item.id) === proyectoId
        );

        const siteId = $("siteSelect").value;

        const site = sitesCatalogo.find(
            item => String(item.id) === siteId
        );

        const personal = obtenerSeleccionMultiple($("personalSelect"))
            .map(id => personalCatalogo.find(
                item => String(item.id) === id
            ))
            .filter(Boolean)
            .map(item => ({
                id: item.id,
                nombres: item.nombres,
                apellidos: item.apellidos,
                documento_identidad: item.documento_identidad
            }));

        const actividades = obtenerSeleccionMultiple(
            $("tipoActividadSelect")
        );

        const culminado =
            document.querySelector(
                "input[name='culminado']:checked"
            )?.value === "si";

        return {
            fecha: $("fechaActividad").value,
            hora_inicio: $("horaInicio").value,
            hora_fin: $("horaFin").value,

            personal: {
                seleccionados: personal,
                otro: null
            },

            cliente: {
                seleccionado: cliente?.nombre || null,
                id: cliente?.id || null
            },

            proyecto: proyecto ? {
                seleccionado: proyecto.nombre,
                id: proyecto.id
            } : null,

            actividades,

            actividad_otro: $("actividadOtro").value.trim() || null,

            site: $("siteManual").checked
                ? {
                    codigo: $("siteCodigoManual").value.trim(),
                    nombre: $("siteNombreManual").value.trim(),
                    clienteNombre: cliente?.nombre || ""
                }
                : site ? {
                    id: site.id,
                    codigo: site.codigo || "",
                    nombre: site.nombre,
                    clienteNombre: cliente?.nombre || ""
                } : {},

            site_manual: $("siteManual").checked,

            descripcion: $("descripcion").value.trim(),

            equipos: equiposSeleccionados,
            materiales: materialesSeleccionados,

            culminado,

            avance: culminado
                ? null
                : $("avance").value.trim(),

            pendientes: culminado
                ? null
                : $("pendientes").value.trim()
        };
    }

    // =====================================================
    // VALIDACIONES
    // =====================================================

    function validarFormulario(datos, archivos) {
        if (!datos.fecha || !datos.hora_inicio || !datos.hora_fin) {
            return "Completa la fecha y el horario de la actividad.";
        }

        if (datos.hora_inicio === datos.hora_fin) {
            return "La hora de inicio y la hora de fin no pueden ser iguales.";
        }

        if (!datos.personal.seleccionados.length) {
            return "Selecciona al menos una persona participante.";
        }

        if (!datos.cliente.seleccionado) {
            return "Selecciona un cliente.";
        }

        if (!datos.actividades.length) {
            return "Selecciona al menos un tipo de actividad.";
        }

        if (datos.site_manual) {
            if (!datos.site.codigo || !datos.site.nombre) {
                return "Completa el código y el nombre del site manual.";
            }
        } else if (!datos.site.id) {
            return "Selecciona un site.";
        }

        if (!datos.descripcion) {
            return "Ingresa la descripción de la actividad.";
        }

        const culminadoSeleccionado = document.querySelector(
            "input[name='culminado']:checked"
        );

        if (!culminadoSeleccionado) {
            return "Indica si la actividad quedó culminada o pendiente.";
        }

        if (!datos.culminado && (!datos.avance || !datos.pendientes)) {
            return "Completa el avance y los pendientes de la actividad.";
        }

        if (!recordId && !archivos.length) {
            return "Debes adjuntar al menos una evidencia fotográfica.";
        }

        if (
            recordId
            && evidenciasActivasActuales === 0
            && !archivos.length
        ) {
            return "Debes adjuntar al menos una evidencia fotográfica.";
        }

        if (evidenciasActivasActuales + archivos.length > 20) {
            return "El registro no puede superar las 20 evidencias fotográficas.";
        }

        for (const archivo of archivos) {
            if (!["image/jpeg", "image/png", "image/webp"].includes(archivo.type)) {
                return `El archivo ${archivo.name} no tiene un formato permitido.`;
            }

            if (archivo.size > 10 * 1024 * 1024) {
                return `El archivo ${archivo.name} supera el límite de 10 MB.`;
            }
        }

        return null;
    }

    // =====================================================
    // EVIDENCIAS
    // =====================================================

    function mostrarArchivosSeleccionados() {
        const archivos = Array.from($("evidencias").files || []);

        $("evidenciasSeleccionadas").innerHTML = archivos.map(archivo => `
            <div class="activities-file-item">
                <i class="bi bi-image"></i>

                <span>${escaparHTML(archivo.name)}</span>

                <small>
                    ${(archivo.size / 1024 / 1024).toFixed(2)} MB
                </small>
            </div>
        `).join("");
    }

    async function subirEvidenciasNuevas(id, archivos) {
        for (const archivo of archivos) {
            const datos = new FormData();

            datos.append("archivo", archivo);

            const respuesta = await apiFetch(
                `${BASE}/registros/tecnico/${id}/evidencias`,
                {
                    method: "POST",
                    body: datos
                }
            );

            const resultado = await respuesta.json().catch(() => ({}));

            if (!respuesta.ok) {
                throw new Error(
                    resultado.detail || `No se pudo subir ${archivo.name}.`
                );
            }
        }
    }

    // =====================================================
    // CARGAR REGISTRO OBSERVADO PARA CORRECCIÓN
    // =====================================================

    function obtenerPersonalIds(registro) {
        return (registro?.personal?.seleccionados || [])
            .map(persona => persona.id)
            .filter(id => id !== undefined && id !== null);
    }

    async function cargarRegistroExistente() {
        registroActual = await obtenerJSON(
            `${BASE}/registros/tecnico/${recordId}`
        );

        if (registroActual.estado !== "observado") {
            notificar(
                "Solo puedes corregir registros que hayan sido observados.",
                "warning"
            );

            window.location.replace(`detalle.html?id=${recordId}`);

            return false;
        }

        $("pageTitle").textContent = "Corregir actividad observada";
        $("breadcrumbTitle").textContent = "Corregir actividad";

        $("pageDescription").textContent =
            "Realiza las correcciones solicitadas y vuelve a enviar el mismo registro.";

        $("btnGuardarTexto").textContent = "Guardar y reenviar";

        $("observacionContainer").hidden = false;

        $("observacionTexto").textContent =
            registroActual.observacion
            || "El administrador solicitó correcciones.";

        $("fechaActividad").value = registroActual.fecha || "";
        $("horaInicio").value = registroActual.hora_inicio || "";
        $("horaFin").value = registroActual.hora_fin || "";

        $("descripcion").value = registroActual.descripcion || "";
        $("actividadOtro").value = registroActual.actividad_otro || "";

        $("avance").value = registroActual.avance || "";
        $("pendientes").value = registroActual.pendientes || "";

        seleccionarOpciones(
            $("personalSelect"),
            obtenerPersonalIds(registroActual)
        );

        const cliente = clientesCatalogo.find(item =>
            item.nombre === registroActual.cliente?.seleccionado
            || String(item.id) === String(registroActual.cliente?.id)
        );

        if (cliente) {
            $("clienteSelect").value = String(cliente.id);

            await cargarProyectosYSites(cliente.id);
        }

        const proyecto = proyectosCatalogo.find(item =>
            item.nombre === registroActual.proyecto?.seleccionado
            || String(item.id) === String(registroActual.proyecto?.id)
        );

        if (proyecto) {
            $("proyectoSelect").value = String(proyecto.id);
        }

        if (registroActual.site_manual) {
            $("siteManual").checked = true;

            $("siteCodigoManual").value =
                registroActual.site?.codigo || "";

            $("siteNombreManual").value =
                registroActual.site?.nombre || "";

        } else {
            const site = sitesCatalogo.find(item =>
                String(item.id) === String(registroActual.site?.id)
                || item.codigo === registroActual.site?.codigo
            );

            if (site) {
                $("siteSelect").value = String(site.id);
            }
        }

        seleccionarOpciones(
            $("tipoActividadSelect"),
            registroActual.actividades || []
        );

        equiposSeleccionados = Array.isArray(registroActual.equipos)
            ? registroActual.equipos.map(item => ({ ...item }))
            : [];

        materialesSeleccionados = Array.isArray(registroActual.materiales)
            ? registroActual.materiales.map(item => ({ ...item }))
            : [];

        if (registroActual.culminado) {
            document.querySelector(
                'input[name="culminado"][value="si"]'
            ).checked = true;
        } else {
            document.querySelector(
                'input[name="culminado"][value="no"]'
            ).checked = true;
        }

        actualizarVistaAvance();
        actualizarVistaSiteManual();

        renderizarEquipos();
        renderizarMateriales();

        const activas = (registroActual.evidencias || [])
            .filter(item => item.activa);

        evidenciasActivasActuales = activas.length;

        $("evidenciasExistentes").innerHTML = activas.length
            ? `
                <p class="activities-existing-note">
                    <i class="bi bi-paperclip"></i>
                    El registro conserva ${activas.length} evidencia(s) cargada(s).
                    Puedes adjuntar fotografías adicionales.
                </p>
            `
            : `
                <p class="activities-existing-note">
                    Este registro no tiene evidencias activas.
                    Adjunta al menos una antes de reenviar.
                </p>
            `;

        $("evidencias").required = !activas.length;

        return true;
    }

    // =====================================================
    // GUARDAR Y ENVIAR
    // =====================================================

    async function guardarActividad(evento) {
        evento.preventDefault();

        const archivos = Array.from($("evidencias").files || []);
        const datos = obtenerDatosFormulario();

        const error = validarFormulario(datos, archivos);

        if (error) {
            notificar(error, "warning");
            return;
        }

        botonGuardar.disabled = true;

        botonGuardar.innerHTML = `
            <span class="spinner-border spinner-border-sm me-2"></span>
            Procesando...
        `;

        try {
            // NUEVO REGISTRO
            if (!recordId) {
                const formData = new FormData();

                formData.append("datos", JSON.stringify(datos));

                archivos.forEach(archivo => {
                    formData.append("archivos", archivo);
                });

                const respuesta = await apiFetch(
                    `${BASE}/registros/tecnico/`,
                    {
                        method: "POST",
                        body: formData
                    }
                );

                const resultado = await respuesta.json().catch(() => ({}));

                if (!respuesta.ok) {
                    const detalle = Array.isArray(resultado.detail)
                        ? resultado.detail.map(item => item.msg).join(" ")
                        : resultado.detail;

                    throw new Error(
                        detalle || "No se pudo registrar la actividad."
                    );
                }

                notificar(
                    "La actividad fue enviada para revisión.",
                    "success"
                );

                window.location.href = `detalle.html?id=${resultado.id}`;

                return;
            }

            // CORRECCIÓN DE REGISTRO OBSERVADO
            await enviarJSON(
                `${BASE}/registros/tecnico/${recordId}`,
                "PUT",
                datos
            );

            if (archivos.length) {
                await subirEvidenciasNuevas(recordId, archivos);
            }

            const reenviado = await apiFetch(
                `${BASE}/registros/tecnico/${recordId}/reenviar`,
                {
                    method: "POST"
                }
            );

            const resultado = await reenviado.json().catch(() => ({}));

            if (!reenviado.ok) {
                throw new Error(
                    resultado.detail || "No se pudo reenviar la actividad."
                );
            }

            notificar(
                "La actividad corregida fue reenviada para revisión.",
                "success"
            );

            window.location.href = `detalle.html?id=${recordId}`;

        } catch (error) {
            console.error("Error al guardar la actividad:", error);

            notificar(
                error.message || "Ocurrió un error al guardar la actividad.",
                "error"
            );

        } finally {
            botonGuardar.disabled = false;

            botonGuardar.innerHTML = `
                <i class="bi bi-send"></i>
                <span id="btnGuardarTexto">
                    ${recordId ? "Guardar y reenviar" : "Enviar actividad"}
                </span>
            `;
        }
    }

    // =====================================================
    // EVENTOS
    // =====================================================

    $("clienteSelect").addEventListener("change", async () => {
        try {
            await cargarProyectosYSites($("clienteSelect").value);
        } catch (error) {
            notificar(error.message, "error");
        }
    });

    $("siteManual").addEventListener(
        "change",
        actualizarVistaSiteManual
    );

    document.querySelectorAll('input[name="culminado"]').forEach(input => {
        input.addEventListener("change", actualizarVistaAvance);
    });

    $("equipoManual").addEventListener("change", () => {
        const manual = $("equipoManual").checked;

        $("equipoSelect").disabled = manual;
        $("equipoManualContainer").hidden = !manual;

        if (manual) {
            $("equipoSelect").value = "";
        } else {
            $("equipoNombreManual").value = "";
        }
    });

    $("equipoSelect").addEventListener("change", () => {
        const equipo = equiposCatalogo.find(
            item => String(item.id) === $("equipoSelect").value
        );

        if (equipo) {
            $("equipoPartNumber").value = equipo.part_number || "";
            $("equipoSerialNumber").value = "";
        }
    });

    $("materialSelect").addEventListener("change", () => {
        const material = materialesCatalogo.find(
            item => String(item.id) === $("materialSelect").value
        );

        if (material) {
            $("materialTipo").value =
                material.tipo_especificacion || "";

            $("materialMedida").value =
                material.unidad_medida || "";
        }
    });

    $("btnAgregarEquipo").addEventListener(
        "click",
        agregarEquipo
    );

    $("btnAgregarMaterial").addEventListener(
        "click",
        agregarMaterial
    );

    $("equiposLista").addEventListener("click", evento => {
        const boton = evento.target.closest("[data-quitar-equipo]");

        if (!boton) {
            return;
        }

        equiposSeleccionados.splice(
            Number(boton.dataset.quitarEquipo),
            1
        );

        renderizarEquipos();
    });

    $("materialesLista").addEventListener("click", evento => {
        const boton = evento.target.closest("[data-quitar-material]");

        if (!boton) {
            return;
        }

        materialesSeleccionados.splice(
            Number(boton.dataset.quitarMaterial),
            1
        );

        renderizarMateriales();
    });

    $("evidencias").addEventListener(
        "change",
        mostrarArchivosSeleccionados
    );

    form.addEventListener("submit", guardarActividad);

    // =====================================================
    // INICIALIZACIÓN
    // =====================================================

    function obtenerFechaLocal() {
        const fecha = new Date();

        const anio = fecha.getFullYear();
        const mes = String(fecha.getMonth() + 1).padStart(2, "0");
        const dia = String(fecha.getDate()).padStart(2, "0");

        return `${anio}-${mes}-${dia}`;
    }

    async function iniciar() {
        try {
            const usuarioValido = await cargarUsuario();

            if (!usuarioValido) {
                return;
            }

            await cargarCatalogos();

            if (recordId) {
                const registroValido = await cargarRegistroExistente();

                if (!registroValido) {
                    return;
                }
            } else {
                $("fechaActividad").value = obtenerFechaLocal();
            }

            actualizarVistaSiteManual();
            actualizarVistaAvance();
            actualizarTodosLosSelectoresMultiples();

        } catch (error) {
            console.error(
                "Error al inicializar el formulario:",
                error
            );

            notificar(
                error.message || "No se pudo inicializar el formulario.",
                "error"
            );
        }
    }

    iniciar();

})();
