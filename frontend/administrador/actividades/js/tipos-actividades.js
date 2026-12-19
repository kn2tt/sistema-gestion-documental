/* =========================================================
   REGISTRO DE ACTIVIDADES
   CONFIGURACIÓN - TIPOS DE ACTIVIDADES
   ========================================================= */


/* =========================================================
   1. CONFIGURACIÓN GENERAL
   ========================================================= */

const TIPOS_ACTIVIDADES_API_URL = "http://127.0.0.1:8000";

const TIPOS_ACTIVIDADES_ENDPOINT =
    `${TIPOS_ACTIVIDADES_API_URL}/actividades/tipos/`;


/* =========================================================
   2. VARIABLES
   ========================================================= */

let tiposActividadesActuales = [];
let tipoActividadEditandoId = null;
let tipoActividadEliminandoId = null;


/* =========================================================
   3. ELEMENTOS DEL DOM
   ========================================================= */

const tiposActividadesGrid = document.getElementById(
    "tiposActividadesGrid"
);

const btnNuevoTipoActividad = document.getElementById(
    "btnNuevoTipoActividad"
);

const tipoActividadForm = document.getElementById(
    "tipoActividadForm"
);

const btnGuardarTipoActividad = document.getElementById(
    "btnGuardarTipoActividad"
);

const btnConfirmarEliminarTipoActividad = document.getElementById(
    "btnConfirmarEliminarTipoActividad"
);


/* =========================================================
   4. MODALES
   ========================================================= */

const tipoActividadModal = bootstrap.Modal.getOrCreateInstance(
    document.getElementById("tipoActividadModal")
);

const eliminarTipoActividadModal = bootstrap.Modal.getOrCreateInstance(
    document.getElementById("eliminarTipoActividadModal")
);


/* =========================================================
   5. PETICIONES AL BACKEND
   ========================================================= */

async function tiposActividadesApiFetch(url, opciones = {}) {

    return fetch(url, {
        ...opciones,
        credentials: "include"
    });

}


/* =========================================================
   6. UTILIDADES
   ========================================================= */

function escaparHTMLTipoActividad(valor) {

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


async function obtenerErrorTipoActividad(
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


function iniciarCargaBotonTipoActividad(
    boton,
    texto = "Procesando..."
) {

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


function finalizarCargaBotonTipoActividad(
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
   7. CARGAR TIPOS DE ACTIVIDADES
   ========================================================= */

async function cargarTiposActividades() {

    tiposActividadesGrid.innerHTML = `
        <div class="text-center py-4 text-muted">
            <span class="spinner-border spinner-border-sm me-2"></span>
            Cargando tipos de actividades...
        </div>
    `;

    try {

        const respuesta = await tiposActividadesApiFetch(
            TIPOS_ACTIVIDADES_ENDPOINT
        );

        if (!respuesta.ok) {

            throw new Error(
                await obtenerErrorTipoActividad(
                    respuesta,
                    "No se pudieron cargar los tipos de actividades."
                )
            );

        }

        tiposActividadesActuales = await respuesta.json();

        actualizarResumenTiposActividades();
        renderizarTiposActividades();

    } catch (error) {

        console.error(
            "Error al cargar tipos de actividades:",
            error
        );

        tiposActividadesGrid.innerHTML = `
            <div class="text-center py-4 text-muted">
                No se pudo cargar el catálogo de tipos de actividades.
            </div>
        `;

        mostrarNotificacion(
            error.message || "No se pudieron consultar los tipos de actividades.",
            "error"
        );

    }

}


/* =========================================================
   8. ACTUALIZAR RESUMEN
   ========================================================= */

function actualizarResumenTiposActividades() {

    const total = tiposActividadesActuales.length;

    const activos = tiposActividadesActuales.filter(
        tipo => tipo.estado === "activo"
    ).length;

    const inactivos = total - activos;

    document.getElementById(
        "totalTiposActividades"
    ).textContent = total;

    document.getElementById(
        "tiposActividadesActivos"
    ).textContent = activos;

    document.getElementById(
        "tiposActividadesInactivos"
    ).textContent = inactivos;

}


/* =========================================================
   9. MOSTRAR TIPOS DE ACTIVIDADES
   ========================================================= */

function renderizarTiposActividades() {

    const registros = tiposActividadesActuales;

    if (registros.length === 0) {

        tiposActividadesGrid.innerHTML = `
            <div class="text-muted py-4">
                <i class="bi bi-list-task me-2"></i>
                Todavía no hay tipos de actividades registrados.
            </div>
        `;

        return;
    }

    tiposActividadesGrid.innerHTML = registros.map(tipo => {

        const nombre = escaparHTMLTipoActividad(tipo.nombre);

        const descripcion = tipo.descripcion
            ? escaparHTMLTipoActividad(tipo.descripcion)
            : "Sin descripción";

        const activo = tipo.estado === "activo";

        return `
            <div class="entity-card tipo-actividad-card">

                <div class="entity-card-icon">
                    <i class="bi bi-list-task"></i>
                </div>

                <div class="entity-card-content">

                    <strong>${nombre}</strong>

                    <span>${descripcion}</span>

                    <small class="${
                        activo
                            ? "tipo-actividad-status-active"
                            : "tipo-actividad-status-inactive"
                    }">
                        ${activo ? "Activo" : "Inactivo"}
                    </small>

                </div>

                <div class="tipo-actividad-actions">

                    <button
                        type="button"
                        class="table-action"
                        title="Editar tipo"
                        aria-label="Editar ${nombre}"
                        data-accion="editar"
                        data-id="${tipo.id}">
                        <i class="bi bi-pencil"></i>
                    </button>

                    <button
                        type="button"
                        class="table-action"
                        title="Eliminar tipo"
                        aria-label="Eliminar ${nombre}"
                        data-accion="eliminar"
                        data-id="${tipo.id}">
                        <i class="bi bi-trash3"></i>
                    </button>

                </div>

            </div>
        `;

    }).join("");

}


/* =========================================================
   10. ABRIR MODAL NUEVO TIPO
   ========================================================= */

function abrirModalNuevoTipoActividad() {

    tipoActividadEditandoId = null;

    tipoActividadForm.reset();

    document.getElementById(
        "contenedorEstadoTipoActividad"
    ).style.display = "none";

    document.getElementById(
        "tipoActividadModalLabel"
    ).textContent = "Nuevo tipo de actividad";

    btnGuardarTipoActividad.innerHTML = `
        <i class="bi bi-check-lg"></i>
        Guardar tipo
    `;

    tipoActividadModal.show();

}


/* =========================================================
   11. EDITAR TIPO DE ACTIVIDAD
   ========================================================= */

function abrirModalEditarTipoActividad(id) {

    const tipo = tiposActividadesActuales.find(
        item => Number(item.id) === Number(id)
    );

    if (!tipo) {

        mostrarNotificacion(
            "No se encontró el tipo de actividad seleccionado.",
            "error"
        );

        return;
    }

    tipoActividadEditandoId = tipo.id;

    tipoActividadForm.reset();

    document.getElementById(
        "tipoActividadModalLabel"
    ).textContent = "Editar tipo de actividad";

    document.getElementById(
        "nombreTipoActividad"
    ).value = tipo.nombre || "";

    document.getElementById(
        "descripcionTipoActividad"
    ).value = tipo.descripcion || "";

    document.getElementById(
        "contenedorEstadoTipoActividad"
    ).style.display = "";

    document.getElementById(
        "estadoTipoActividad"
    ).value = tipo.estado || "activo";

    btnGuardarTipoActividad.innerHTML = `
        <i class="bi bi-check-lg"></i>
        Guardar cambios
    `;

    tipoActividadModal.show();

}


/* =========================================================
   12. GUARDAR TIPO DE ACTIVIDAD
   ========================================================= */

async function guardarTipoActividad(evento) {

    evento.preventDefault();

    const nombre = document.getElementById(
        "nombreTipoActividad"
    ).value.trim();

    const descripcion = document.getElementById(
        "descripcionTipoActividad"
    ).value.trim();

    if (!nombre) {

        mostrarNotificacion(
            "Ingresa el nombre del tipo de actividad.",
            "warning"
        );

        return;
    }

    const editando = tipoActividadEditandoId !== null;

    const datos = {
        nombre,
        descripcion: descripcion || null,
        estado: editando
            ? document.getElementById("estadoTipoActividad").value
            : "activo"
    };

    const url = editando
        ? `${TIPOS_ACTIVIDADES_ENDPOINT}${tipoActividadEditandoId}`
        : TIPOS_ACTIVIDADES_ENDPOINT;

    const metodo = editando ? "PUT" : "POST";

    const estadoBoton = iniciarCargaBotonTipoActividad(
        btnGuardarTipoActividad,
        editando ? "Actualizando..." : "Guardando..."
    );

    try {

        const respuesta = await tiposActividadesApiFetch(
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
                await obtenerErrorTipoActividad(
                    respuesta,
                    "No se pudo guardar el tipo de actividad."
                )
            );

        }

        tipoActividadModal.hide();

        tipoActividadForm.reset();

        tipoActividadEditandoId = null;

        mostrarNotificacion(
            editando
                ? "El tipo de actividad se actualizó correctamente."
                : "El tipo de actividad se registró correctamente.",
            "success"
        );

        await cargarTiposActividades();

    } catch (error) {

        console.error(
            "Error al guardar tipo de actividad:",
            error
        );

        mostrarNotificacion(
            error.message || "No se pudo guardar el tipo de actividad.",
            "error"
        );

    } finally {

        finalizarCargaBotonTipoActividad(
            btnGuardarTipoActividad,
            estadoBoton
        );

    }

}


/* =========================================================
   13. PREPARAR ELIMINACIÓN
   ========================================================= */

function abrirConfirmacionEliminarTipoActividad(id) {

    const tipo = tiposActividadesActuales.find(
        item => Number(item.id) === Number(id)
    );

    if (!tipo) {

        mostrarNotificacion(
            "No se encontró el tipo de actividad seleccionado.",
            "error"
        );

        return;
    }

    tipoActividadEliminandoId = tipo.id;

    document.getElementById(
        "eliminarTipoActividadMensaje"
    ).textContent =
        `Se eliminará el tipo "${tipo.nombre}". Esta acción no se puede deshacer.`;

    eliminarTipoActividadModal.show();

}


/* =========================================================
   14. CONFIRMAR ELIMINACIÓN
   ========================================================= */

async function confirmarEliminarTipoActividad() {

    if (tipoActividadEliminandoId === null) {

        mostrarNotificacion(
            "No se pudo identificar el tipo de actividad seleccionado.",
            "error"
        );

        return;
    }

    const estadoBoton = iniciarCargaBotonTipoActividad(
        btnConfirmarEliminarTipoActividad,
        "Eliminando..."
    );

    try {

        const respuesta = await tiposActividadesApiFetch(
            `${TIPOS_ACTIVIDADES_ENDPOINT}${tipoActividadEliminandoId}`,
            {
                method: "DELETE"
            }
        );

        if (!respuesta.ok) {

            throw new Error(
                await obtenerErrorTipoActividad(
                    respuesta,
                    "No se pudo eliminar el tipo de actividad."
                )
            );

        }

        eliminarTipoActividadModal.hide();

        tipoActividadEliminandoId = null;

        mostrarNotificacion(
            "El tipo de actividad se eliminó correctamente.",
            "success"
        );

        await cargarTiposActividades();

    } catch (error) {

        console.error(
            "Error al eliminar tipo de actividad:",
            error
        );

        mostrarNotificacion(
            error.message || "No se pudo eliminar el tipo de actividad.",
            "error"
        );

    } finally {

        finalizarCargaBotonTipoActividad(
            btnConfirmarEliminarTipoActividad,
            estadoBoton
        );

    }

}


/* =========================================================
   15. EVENTOS DE LOS REGISTROS
   ========================================================= */

tiposActividadesGrid.addEventListener(
    "click",
    function (evento) {

        const boton = evento.target.closest(
            "button[data-accion]"
        );

        if (!boton) {
            return;
        }

        const id = Number(boton.dataset.id);

        if (boton.dataset.accion === "editar") {
            abrirModalEditarTipoActividad(id);
        }

        if (boton.dataset.accion === "eliminar") {
            abrirConfirmacionEliminarTipoActividad(id);
        }

    }
);


/* =========================================================
   16. EVENTOS GENERALES
   ========================================================= */

btnNuevoTipoActividad.addEventListener(
    "click",
    abrirModalNuevoTipoActividad
);

tipoActividadForm.addEventListener(
    "submit",
    guardarTipoActividad
);

btnConfirmarEliminarTipoActividad.addEventListener(
    "click",
    confirmarEliminarTipoActividad
);


/* =========================================================
   17. LIMPIAR MODALES
   ========================================================= */

document.getElementById("tipoActividadModal")
    .addEventListener("hidden.bs.modal", function () {

        tipoActividadForm.reset();

        tipoActividadEditandoId = null;

        document.getElementById(
            "contenedorEstadoTipoActividad"
        ).style.display = "none";

    });


document.getElementById("eliminarTipoActividadModal")
    .addEventListener("hidden.bs.modal", function () {

        tipoActividadEliminandoId = null;

    });


/* =========================================================
   18. INICIALIZACIÓN
   ========================================================= */

cargarTiposActividades();