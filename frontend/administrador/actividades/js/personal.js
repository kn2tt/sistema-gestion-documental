/* =========================================================
   REGISTRO DE ACTIVIDADES
   CONFIGURACIÓN - PERSONAL
   ========================================================= */


/* =========================================================
   1. CONFIGURACIÓN GENERAL
   ========================================================= */

const API_URL = "http://127.0.0.1:8000";
const PERSONAL_ENDPOINT = `${API_URL}/actividades/personal/`;


/* =========================================================
   2. VARIABLES
   ========================================================= */

let personalActual = [];
let personalEditandoId = null;
let personalPendienteCambioEstado = null;

const personalModal = bootstrap.Modal.getOrCreateInstance(
    document.getElementById("personalModal")
);

const cambiarEstadoPersonalModal =
    bootstrap.Modal.getOrCreateInstance(
        document.getElementById("cambiarEstadoPersonalModal")
    );


/* =========================================================
   3. ELEMENTOS DEL DOM
   ========================================================= */

const personalForm = document.getElementById("personalForm");

const personalTablaBody = document.getElementById(
    "personalTablaBody"
);

const buscarPersonal = document.getElementById(
    "buscarPersonal"
);

const filtroEstado = document.getElementById(
    "filtroEstado"
);

const btnNuevoPersonal = document.getElementById(
    "btnNuevoPersonal"
);

const btnGuardarPersonal = document.getElementById(
    "btnGuardarPersonal"
);

const btnConfirmarCambioEstado = document.getElementById(
    "btnConfirmarCambioEstado"
);


/* =========================================================
   4. PETICIONES AL BACKEND
   ========================================================= */

async function apiFetch(url, opciones = {}) {

    return fetch(url, {
        ...opciones,
        credentials: "include"
    });

}


/* =========================================================
   5. NOTIFICACIONES
   ========================================================= */

function mostrarMensaje(mensaje, tipo = "info") {

    if (typeof window.mostrarNotificacion === "function") {

        window.mostrarNotificacion(mensaje, tipo);

        return;
    }

    alert(mensaje);
}


/* =========================================================
   6. UTILIDADES
   ========================================================= */

function escaparHTML(valor) {

    return String(valor ?? "").replace(
        /[&<>"']/g,
        caracter => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[caracter]
    );

}


function obtenerIniciales(nombres, apellidos) {

    const primeraInicial = nombres.trim().charAt(0);
    const segundaInicial = apellidos.trim().charAt(0);

    return (
        primeraInicial + segundaInicial
    ).toUpperCase();

}


function obtenerNombreCompleto(persona) {

    return `${persona.nombres} ${persona.apellidos}`.trim();

}


async function obtenerMensajeError(
    respuesta,
    mensajePorDefecto
) {

    try {

        const resultado = await respuesta.json();
        const detalle = resultado.detail;

        if (Array.isArray(detalle)) {

            return detalle
                .map(error => error.msg || mensajePorDefecto)
                .join("\n");

        }

        if (typeof detalle === "string") {
            return detalle;
        }

        return mensajePorDefecto;

    } catch (error) {

        return mensajePorDefecto;

    }

}


function iniciarCargaBoton(boton, texto = "Procesando...") {

    if (!boton) {
        return null;
    }

    const estadoOriginal = {
        contenido: boton.innerHTML,
        deshabilitado: boton.disabled
    };

    boton.disabled = true;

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

    if (!boton || !estadoOriginal) {
        return;
    }

    boton.innerHTML = estadoOriginal.contenido;
    boton.disabled = estadoOriginal.deshabilitado;

}


/* =========================================================
   7. CARGAR PERSONAL
   ========================================================= */

async function cargarPersonal() {

    personalTablaBody.innerHTML = `
        <tr>
            <td colspan="4" class="personal-loading">
                <span class="spinner-border spinner-border-sm"></span>
                Cargando personal...
            </td>
        </tr>
    `;

    try {

        const respuesta = await apiFetch(
            PERSONAL_ENDPOINT
        );

        if (!respuesta.ok) {

            throw new Error(
                await obtenerMensajeError(
                    respuesta,
                    "No se pudo cargar el personal."
                )
            );

        }

        personalActual = await respuesta.json();

        actualizarResumenPersonal();
        renderizarPersonal();

    } catch (error) {

        console.error(
            "Error al cargar personal:",
            error
        );

        personalTablaBody.innerHTML = `
            <tr>
                <td colspan="4" class="personal-empty">
                    <i class="bi bi-exclamation-circle"></i>
                    No se pudo cargar el catálogo de personal.
                </td>
            </tr>
        `;

        mostrarMensaje(
            error.message || "Error al consultar el personal.",
            "error"
        );

    }

}


/* =========================================================
   8. ACTUALIZAR RESUMEN
   ========================================================= */

function actualizarResumenPersonal() {

    const total = personalActual.length;

    const habilitados = personalActual.filter(
        persona => persona.activo
    ).length;

    const deshabilitados = total - habilitados;

    document.getElementById("totalPersonal").textContent =
        total;

    document.getElementById("personalActivo").textContent =
        habilitados;

    document.getElementById("personalInactivo").textContent =
        deshabilitados;

}


/* =========================================================
   9. FILTRAR PERSONAL
   ========================================================= */

function obtenerPersonalFiltrado() {

    const busqueda = buscarPersonal.value
        .trim()
        .toLocaleLowerCase("es");

    const estado = filtroEstado.value;

    return personalActual.filter(persona => {

        const nombreCompleto = obtenerNombreCompleto(
            persona
        ).toLocaleLowerCase("es");

        const documento = (
            persona.documento_identidad || ""
        ).toLocaleLowerCase("es");

        const coincideBusqueda =
            nombreCompleto.includes(busqueda) ||
            documento.includes(busqueda);

        const coincideEstado =
            estado === "todos" ||
            (estado === "activo" && persona.activo) ||
            (estado === "inactivo" && !persona.activo);

        return coincideBusqueda && coincideEstado;

    });

}


/* =========================================================
   10. MOSTRAR PERSONAL
   ========================================================= */

function renderizarPersonal() {

    const registros = obtenerPersonalFiltrado();

    document.getElementById("contadorPersonal").textContent =
        `${registros.length} ${
            registros.length === 1 ? "registro" : "registros"
        }`;

    if (registros.length === 0) {

        personalTablaBody.innerHTML = `
            <tr>
                <td colspan="4" class="personal-empty">
                    <i class="bi bi-people"></i>
                    No se encontraron registros de personal.
                </td>
            </tr>
        `;

        return;
    }

    personalTablaBody.innerHTML = registros.map(persona => {

        const nombre = escaparHTML(persona.nombres);
        const apellidos = escaparHTML(persona.apellidos);

        const documento = persona.documento_identidad
            ? escaparHTML(persona.documento_identidad)
            : "No registrado";

        const iniciales = escaparHTML(
            obtenerIniciales(
                persona.nombres,
                persona.apellidos
            )
        );

        const estadoHTML = persona.activo
            ? `
                <span class="personal-status enabled">
                    Habilitado
                </span>
            `
            : `
                <span class="personal-status disabled">
                    Deshabilitado
                </span>
            `;

        const accionEstado = persona.activo
            ? "Deshabilitar"
            : "Habilitar";

        const iconoEstado = persona.activo
            ? "bi-toggle-on"
            : "bi-toggle-off";

        return `
            <tr>

                <td>
                    <div class="personal-user-cell">

                        <div class="personal-avatar">
                            ${iniciales}
                        </div>

                        <div class="personal-user-info">
                            <strong>
                                ${nombre} ${apellidos}
                            </strong>

                            <span>
                                ID: ${persona.id}
                            </span>
                        </div>

                    </div>
                </td>

                <td>
                    ${documento}
                </td>

                <td>
                    ${estadoHTML}
                </td>

                <td>
                    <div class="personal-actions">

                        <button
                            type="button"
                            class="personal-action"
                            title="Editar personal"
                            aria-label="Editar personal"
                            data-accion="editar"
                            data-id="${persona.id}"
                        >
                            <i class="bi bi-pencil"></i>
                        </button>

                        <button
                            type="button"
                            class="personal-action"
                            title="${accionEstado}"
                            aria-label="${accionEstado}"
                            data-accion="estado"
                            data-id="${persona.id}"
                        >
                            <i class="bi ${iconoEstado}"></i>
                        </button>

                    </div>
                </td>

            </tr>
        `;

    }).join("");

}


/* =========================================================
   11. NUEVO PERSONAL
   ========================================================= */

function abrirModalNuevoPersonal() {

    personalEditandoId = null;

    personalForm.reset();

    document.getElementById("personalModalLabel").textContent =
        "Nuevo personal";

    btnGuardarPersonal.innerHTML = `
        <i class="bi bi-check-lg"></i>
        Guardar personal
    `;

    personalModal.show();

}


/* =========================================================
   12. EDITAR PERSONAL
   ========================================================= */

function abrirModalEditarPersonal(id) {

    const persona = personalActual.find(
        item => item.id === id
    );

    if (!persona) {

        mostrarMensaje(
            "No se encontró el registro seleccionado.",
            "error"
        );

        return;
    }

    personalEditandoId = persona.id;

    document.getElementById("personalModalLabel").textContent =
        "Editar personal";

    document.getElementById("nombres").value =
        persona.nombres;

    document.getElementById("apellidos").value =
        persona.apellidos;

    document.getElementById("documentoIdentidad").value =
        persona.documento_identidad || "";

    btnGuardarPersonal.innerHTML = `
        <i class="bi bi-check-lg"></i>
        Guardar cambios
    `;

    personalModal.show();

}


/* =========================================================
   13. GUARDAR PERSONAL
   ========================================================= */

async function guardarPersonal(evento) {

    evento.preventDefault();

    const nombres = document.getElementById("nombres")
        .value.trim();

    const apellidos = document.getElementById("apellidos")
        .value.trim();

    const documento = document.getElementById(
        "documentoIdentidad"
    ).value.trim();

    if (!nombres || !apellidos) {

        mostrarMensaje(
            "Completa los nombres y apellidos.",
            "warning"
        );

        return;
    }

    const editando = personalEditandoId !== null;

    const datos = {
        nombres,
        apellidos,
        documento_identidad: documento || null
    };

    // Al crear, el registro siempre inicia habilitado.
    if (!editando) {
        datos.activo = true;
    }

    const url = editando
        ? `${PERSONAL_ENDPOINT}${personalEditandoId}`
        : PERSONAL_ENDPOINT;

    const metodo = editando ? "PUT" : "POST";

    const estadoBoton = iniciarCargaBoton(
        btnGuardarPersonal,
        "Guardando..."
    );

    try {

        const respuesta = await apiFetch(
            url,
            {
                method: metodo,
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(datos)
            }
        );

        if (!respuesta.ok) {

            throw new Error(
                await obtenerMensajeError(
                    respuesta,
                    "No se pudo guardar el registro."
                )
            );

        }

        personalModal.hide();

        personalForm.reset();

        personalEditandoId = null;

        mostrarMensaje(
            editando
                ? "Los datos del personal se actualizaron correctamente."
                : "El personal se registró y quedó habilitado correctamente.",
            "success"
        );

        await cargarPersonal();

    } catch (error) {

        console.error(
            "Error al guardar personal:",
            error
        );

        mostrarMensaje(
            error.message || "No se pudo guardar el registro.",
            "error"
        );

    } finally {

        finalizarCargaBoton(
            btnGuardarPersonal,
            estadoBoton
        );

    }

}


/* =========================================================
   14. PREPARAR CONFIRMACIÓN DE ESTADO
   ========================================================= */

function abrirConfirmacionCambioEstado(id) {

    const persona = personalActual.find(
        item => item.id === id
    );

    if (!persona) {

        mostrarMensaje(
            "No se encontró el registro seleccionado.",
            "error"
        );

        return;
    }

    personalPendienteCambioEstado = persona;

    const habilitar = !persona.activo;
    const nombre = obtenerNombreCompleto(persona);

    const titulo = document.getElementById(
        "cambiarEstadoPersonalModalLabel"
    );

    const nombreElemento = document.getElementById(
        "cambiarEstadoPersonalNombre"
    );

    const mensaje = document.getElementById(
        "cambiarEstadoPersonalMensaje"
    );

    const icono = document.getElementById(
        "cambiarEstadoPersonalIcono"
    );

    titulo.textContent = habilitar
        ? "Habilitar personal"
        : "Deshabilitar personal";

    nombreElemento.textContent = habilitar
        ? `¿Deseas habilitar a ${nombre}?`
        : `¿Deseas deshabilitar a ${nombre}?`;

    mensaje.textContent = habilitar
        ? "El registro volverá a estar disponible para utilizarse en el Registro de Actividades."
        : "El registro dejará de estar disponible para utilizarse en el Registro de Actividades. Sus datos se conservarán.";

    btnConfirmarCambioEstado.className = habilitar
        ? "btn btn-success"
        : "btn btn-warning";

    btnConfirmarCambioEstado.innerHTML = habilitar
        ? `<i class="bi bi-toggle-on"></i> Habilitar personal`
        : `<i class="bi bi-toggle-off"></i> Deshabilitar personal`;

    icono.className = habilitar
        ? "bi bi-person-check"
        : "bi bi-exclamation-triangle";

    cambiarEstadoPersonalModal.show();

}


/* =========================================================
   15. CONFIRMAR CAMBIO DE ESTADO
   ========================================================= */

async function confirmarCambioEstadoPersonal() {

    if (!personalPendienteCambioEstado) {

        mostrarMensaje(
            "No se pudo identificar el registro seleccionado.",
            "error"
        );

        return;
    }

    const persona = personalPendienteCambioEstado;
    const nuevoEstado = !persona.activo;

    const estadoBoton = iniciarCargaBoton(
        btnConfirmarCambioEstado,
        "Actualizando..."
    );

    try {

        const respuesta = await apiFetch(
            `${PERSONAL_ENDPOINT}${persona.id}`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    activo: nuevoEstado
                })
            }
        );

        if (!respuesta.ok) {

            throw new Error(
                await obtenerMensajeError(
                    respuesta,
                    "No se pudo actualizar el estado del personal."
                )
            );

        }

        cambiarEstadoPersonalModal.hide();

        personalPendienteCambioEstado = null;

        mostrarMensaje(
            nuevoEstado
                ? "El personal fue habilitado correctamente."
                : "El personal fue deshabilitado correctamente.",
            "success"
        );

        await cargarPersonal();

    } catch (error) {

        console.error(
            "Error al cambiar el estado del personal:",
            error
        );

        mostrarMensaje(
            error.message || "No se pudo actualizar el estado.",
            "error"
        );

    } finally {

        finalizarCargaBoton(
            btnConfirmarCambioEstado,
            estadoBoton
        );

    }

}


/* =========================================================
   16. EVENTOS DE LA TABLA
   ========================================================= */

personalTablaBody.addEventListener(
    "click",
    function (evento) {

        const boton = evento.target.closest(
            "button[data-accion]"
        );

        if (!boton) {
            return;
        }

        const id = Number(boton.dataset.id);
        const accion = boton.dataset.accion;

        if (accion === "editar") {
            abrirModalEditarPersonal(id);
        }

        if (accion === "estado") {
            abrirConfirmacionCambioEstado(id);
        }

    }
);


/* =========================================================
   17. EVENTOS GENERALES
   ========================================================= */

btnNuevoPersonal.addEventListener(
    "click",
    abrirModalNuevoPersonal
);

personalForm.addEventListener(
    "submit",
    guardarPersonal
);

btnConfirmarCambioEstado.addEventListener(
    "click",
    confirmarCambioEstadoPersonal
);

buscarPersonal.addEventListener(
    "input",
    renderizarPersonal
);

filtroEstado.addEventListener(
    "change",
    renderizarPersonal
);

document.getElementById("cambiarEstadoPersonalModal")
    .addEventListener("hidden.bs.modal", function () {

        personalPendienteCambioEstado = null;

    });


/* =========================================================
   18. SIDEBAR RESPONSIVE
   ========================================================= */

const sidebar = document.getElementById("sidebar");

const mobileMenuButton = document.getElementById(
    "mobileMenuButton"
);

const sidebarOverlay = document.getElementById(
    "sidebarOverlay"
);


function abrirSidebar() {

    sidebar.classList.add("show");
    sidebarOverlay.classList.add("show");

}


function cerrarSidebar() {

    sidebar.classList.remove("show");
    sidebarOverlay.classList.remove("show");

}


mobileMenuButton?.addEventListener(
    "click",
    abrirSidebar
);

sidebarOverlay?.addEventListener(
    "click",
    cerrarSidebar
);

document.querySelectorAll(
    ".sidebar .nav-item"
).forEach(item => {

    item.addEventListener(
        "click",
        cerrarSidebar
    );

});


/* =========================================================
   19. INICIALIZACIÓN
   ========================================================= */

cargarPersonal();
