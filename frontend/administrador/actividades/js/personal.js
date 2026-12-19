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
let personalPendienteEliminacionId = null;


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

const btnActualizarPersonal = document.getElementById(
    "btnActualizarPersonal"
);

const btnConfirmarEliminarPersonal = document.getElementById(
    "btnConfirmarEliminarPersonal"
);

const personalModal = bootstrap.Modal.getOrCreateInstance(
    document.getElementById("personalModal")
);

const editarPersonalModal = bootstrap.Modal.getOrCreateInstance(
    document.getElementById("editarPersonalModal")
);

const eliminarPersonalModal = bootstrap.Modal.getOrCreateInstance(
    document.getElementById("eliminarPersonalModal")
);


/* =========================================================
   4. PETICIONES AL BACKEND
   ========================================================= */

async function apiFetch(url, opciones = {}) {
    return window.activitiesApiFetch(
        API_URL,
        url,
        opciones
    );
}


/* =========================================================
   5. UTILIDADES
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


function obtenerNombreCompleto(persona) {

    return `${persona.nombres} ${persona.apellidos}`.trim();

}


function obtenerIniciales(nombres, apellidos) {

    const primeraInicial = nombres.trim().charAt(0);
    const segundaInicial = apellidos.trim().charAt(0);

    return (
        primeraInicial + segundaInicial
    ).toUpperCase();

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


/* =========================================================
   6. ESTADO DE CARGA DE BOTONES
   ========================================================= */

function iniciarCargaBoton(
    boton,
    texto = "Procesando..."
) {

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


function finalizarCargaBoton(
    boton,
    estadoOriginal
) {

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
            <td colspan="4" class="text-center py-4">
                <span
                    class="spinner-border spinner-border-sm me-2"
                    role="status"
                    aria-hidden="true">
                </span>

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
                <td colspan="4" class="text-center py-4 text-muted">
                    No se pudo cargar el catálogo de personal.
                </td>
            </tr>
        `;

        mostrarNotificacion(
            error.message || "No se pudo consultar el personal.",
            "error"
        );

    }

}


/* =========================================================
   8. ACTUALIZAR RESUMEN
   ========================================================= */

function actualizarResumenPersonal() {

    const total = personalActual.length;

    const activos = personalActual.filter(
        persona => persona.activo
    ).length;

    const inactivos = total - activos;

    document.getElementById("totalPersonal").textContent =
        total;

    document.getElementById("personalActivo").textContent =
        activos;

    document.getElementById("personalInactivo").textContent =
        inactivos;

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
                <td colspan="4" class="text-center py-4 text-muted">
                    <i class="bi bi-people me-2"></i>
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
                <span class="status-badge success">
                    Activo
                </span>
            `
            : `
                <span class="status-badge neutral">
                    Inactivo
                </span>
            `;

        return `
            <tr>

                <td>
                    <div class="table-user">

                        <div class="table-avatar">
                            ${iniciales}
                        </div>

                        <div>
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
                            class="table-action"
                            title="Editar personal"
                            aria-label="Editar personal"
                            data-accion="editar"
                            data-id="${persona.id}"
                        >
                            <i class="bi bi-pencil"></i>
                        </button>

                        <button
                            type="button"
                            class="table-action"
                            title="Eliminar personal"
                            aria-label="Eliminar personal"
                            data-accion="eliminar"
                            data-id="${persona.id}"
                        >
                            <i class="bi bi-trash"></i>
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

        mostrarNotificacion(
            "No se encontró el registro seleccionado.",
            "error"
        );

        return;
    }

    personalEditandoId = persona.id;

    document.getElementById("editarNombres").value =
        persona.nombres;

    document.getElementById("editarApellidos").value =
        persona.apellidos;

    document.getElementById("editarDocumentoIdentidad").value =
        persona.documento_identidad || "";

    document.getElementById("editarPersonalEstado").value =
        String(persona.activo);

    editarPersonalModal.show();

}


/* =========================================================
   13. GUARDAR NUEVO PERSONAL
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

        mostrarNotificacion(
            "Completa los nombres y apellidos.",
            "warning"
        );

        return;
    }

    const datos = {
        nombres,
        apellidos,
        documento_identidad: documento || null,
        activo: true
    };

    const estadoBoton = iniciarCargaBoton(
        btnGuardarPersonal,
        "Guardando..."
    );

    try {

        const respuesta = await apiFetch(
            PERSONAL_ENDPOINT,
            {
                method: "POST",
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
                    "No se pudo registrar el personal."
                )
            );

        }

        personalModal.hide();
        personalForm.reset();

        mostrarNotificacion(
            "El personal se registró correctamente.",
            "success"
        );

        await cargarPersonal();

    } catch (error) {

        console.error(
            "Error al registrar personal:",
            error
        );

        mostrarNotificacion(
            error.message || "No se pudo registrar el personal.",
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
   14. ACTUALIZAR PERSONAL
   ========================================================= */

async function actualizarPersonal() {

    if (personalEditandoId === null) {
        return;
    }

    const nombres = document.getElementById("editarNombres")
        .value.trim();

    const apellidos = document.getElementById("editarApellidos")
        .value.trim();

    const documento = document.getElementById(
        "editarDocumentoIdentidad"
    ).value.trim();

    const activo = document.getElementById(
        "editarPersonalEstado"
    ).value === "true";

    if (!nombres || !apellidos) {

        mostrarNotificacion(
            "Completa los nombres y apellidos.",
            "warning"
        );

        return;
    }

    const datos = {
        nombres,
        apellidos,
        documento_identidad: documento || null,
        activo
    };

    const estadoBoton = iniciarCargaBoton(
        btnActualizarPersonal,
        "Actualizando..."
    );

    try {

        const respuesta = await apiFetch(
            `${PERSONAL_ENDPOINT}${personalEditandoId}`,
            {
                method: "PUT",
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
                    "No se pudo actualizar el personal."
                )
            );

        }

        editarPersonalModal.hide();

        mostrarNotificacion(
            "Los datos del personal se actualizaron correctamente.",
            "success"
        );

        await cargarPersonal();

    } catch (error) {

        console.error(
            "Error al actualizar personal:",
            error
        );

        mostrarNotificacion(
            error.message || "No se pudo actualizar el personal.",
            "error"
        );

    } finally {

        finalizarCargaBoton(
            btnActualizarPersonal,
            estadoBoton
        );

    }

}


/* =========================================================
   15. ELIMINAR PERSONAL
   ========================================================= */

function abrirConfirmacionEliminarPersonal(id) {

    const persona = personalActual.find(
        item => item.id === id
    );

    if (!persona) {

        mostrarNotificacion(
            "No se encontró el registro seleccionado.",
            "error"
        );

        return;
    }

    personalPendienteEliminacionId = persona.id;

    document.getElementById(
        "eliminarPersonalNombre"
    ).textContent = `¿Eliminar a ${obtenerNombreCompleto(persona)}?`;

    eliminarPersonalModal.show();

}


async function confirmarEliminarPersonal() {

    if (personalPendienteEliminacionId === null) {
        return;
    }

    const id = personalPendienteEliminacionId;

    const estadoBoton = iniciarCargaBoton(
        btnConfirmarEliminarPersonal,
        "Eliminando..."
    );

    try {

        const respuesta = await apiFetch(
            `${PERSONAL_ENDPOINT}${id}`,
            {
                method: "DELETE"
            }
        );

        if (!respuesta.ok) {

            throw new Error(
                await obtenerMensajeError(
                    respuesta,
                    "No se pudo eliminar el registro de personal."
                )
            );

        }

        eliminarPersonalModal.hide();

        personalPendienteEliminacionId = null;

        mostrarNotificacion(
            "El registro de personal se eliminó correctamente.",
            "success"
        );

        await cargarPersonal();

    } catch (error) {

        console.error(
            "Error al eliminar personal:",
            error
        );

        mostrarNotificacion(
            error.message || "No se pudo eliminar el personal.",
            "error"
        );

    } finally {

        finalizarCargaBoton(
            btnConfirmarEliminarPersonal,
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

        if (accion === "eliminar") {
            abrirConfirmacionEliminarPersonal(id);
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

btnActualizarPersonal.addEventListener(
    "click",
    actualizarPersonal
);

btnConfirmarEliminarPersonal.addEventListener(
    "click",
    confirmarEliminarPersonal
);

buscarPersonal.addEventListener(
    "input",
    renderizarPersonal
);

filtroEstado.addEventListener(
    "change",
    renderizarPersonal
);


/* LIMPIAR ESTADO AL CERRAR LOS MODALES */

document.getElementById("personalModal")
    .addEventListener("hidden.bs.modal", function () {

        personalForm.reset();

    });


document.getElementById("editarPersonalModal")
    .addEventListener("hidden.bs.modal", function () {

        personalEditandoId = null;

    });


document.getElementById("eliminarPersonalModal")
    .addEventListener("hidden.bs.modal", function () {

        personalPendienteEliminacionId = null;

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