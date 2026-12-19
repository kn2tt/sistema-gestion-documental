/* =========================================================
   REGISTRO DE ACTIVIDADES
   CONFIGURACIÓN - MATERIALES
   ========================================================= */

const MATERIALES_API_URL = "http://127.0.0.1:8000";

const MATERIALES_ENDPOINT =
    `${MATERIALES_API_URL}/actividades/materiales/`;

let materialesActuales = [];
let materialEditandoId = null;
let materialEliminandoId = null;


/* =========================================================
   ELEMENTOS DEL DOM
   ========================================================= */

const materialesTablaBody = document.getElementById(
    "materialesTablaBody"
);

const buscarMaterial = document.getElementById("buscarMaterial");
const contadorMateriales = document.getElementById("contadorMateriales");

const btnNuevoMaterial = document.getElementById("btnNuevoMaterial");
const materialForm = document.getElementById("materialForm");
const btnGuardarMaterial = document.getElementById("btnGuardarMaterial");

const btnConfirmarEliminarMaterial = document.getElementById(
    "btnConfirmarEliminarMaterial"
);


/* =========================================================
   MODALES
   ========================================================= */

const materialModal = bootstrap.Modal.getOrCreateInstance(
    document.getElementById("materialModal")
);

const eliminarMaterialModal = bootstrap.Modal.getOrCreateInstance(
    document.getElementById("eliminarMaterialModal")
);


/* =========================================================
   PETICIONES AL BACKEND
   ========================================================= */

async function materialesApiFetch(url, opciones = {}) {
    return window.activitiesApiFetch(
        MATERIALES_API_URL,
        url,
        opciones
    );
}


/* =========================================================
   UTILIDADES
   ========================================================= */

function escaparHTMLMaterial(valor) {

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


async function obtenerErrorMaterial(respuesta, mensajePorDefecto) {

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


function iniciarCargaBotonMaterial(
    boton,
    texto = "Procesando..."
) {

    const estadoOriginal = {
        contenido: boton.innerHTML,
        deshabilitado: boton.disabled
    };

    boton.disabled = true;

    boton.innerHTML = `
        <span class="spinner-border spinner-border-sm me-2"
              role="status"
              aria-hidden="true"></span>
        ${texto}
    `;

    return estadoOriginal;

}


function finalizarCargaBotonMaterial(boton, estadoOriginal) {

    if (!boton || !estadoOriginal) {
        return;
    }

    boton.innerHTML = estadoOriginal.contenido;
    boton.disabled = estadoOriginal.deshabilitado;

}


/* =========================================================
   CARGAR MATERIALES
   ========================================================= */

async function cargarMateriales() {

    materialesTablaBody.innerHTML = `
        <tr>
            <td colspan="4" class="text-center py-4 text-muted">
                <span class="spinner-border spinner-border-sm me-2"></span>
                Cargando materiales...
            </td>
        </tr>
    `;

    try {

        const respuesta = await materialesApiFetch(
            MATERIALES_ENDPOINT
        );

        if (!respuesta.ok) {

            throw new Error(
                await obtenerErrorMaterial(
                    respuesta,
                    "No se pudieron cargar los materiales."
                )
            );

        }

        materialesActuales = await respuesta.json();

        actualizarResumenMateriales();
        renderizarMateriales();

    } catch (error) {

        console.error("Error al cargar materiales:", error);

        materialesTablaBody.innerHTML = `
            <tr>
                <td colspan="4" class="text-center py-4 text-muted">
                    No se pudieron cargar los materiales.
                </td>
            </tr>
        `;

        contadorMateriales.textContent = "0 registros";

        mostrarNotificacion(
            error.message || "No se pudieron consultar los materiales.",
            "error"
        );

    }

}


/* =========================================================
   ACTUALIZAR RESUMEN
   ========================================================= */

function actualizarResumenMateriales() {

    const total = materialesActuales.length;

    const tipos = new Set(
        materialesActuales.map(material =>
            material.tipo_especificacion.trim().toLowerCase()
        )
    );

    const unidades = new Set(
        materialesActuales.map(material =>
            material.unidad_medida.trim().toLowerCase()
        )
    );

    document.getElementById("totalMateriales").textContent = total;

    document.getElementById("tiposMateriales").textContent =
        tipos.size;

    document.getElementById("unidadesMateriales").textContent =
        unidades.size;

}


/* =========================================================
   FILTRAR MATERIALES
   ========================================================= */

function obtenerMaterialesFiltrados() {

    const busqueda = buscarMaterial.value.trim().toLowerCase();

    return materialesActuales.filter(material => {

        const nombre = (material.nombre || "").toLowerCase();

        const tipo = (
            material.tipo_especificacion || ""
        ).toLowerCase();

        const unidad = (
            material.unidad_medida || ""
        ).toLowerCase();

        return (
            nombre.includes(busqueda) ||
            tipo.includes(busqueda) ||
            unidad.includes(busqueda)
        );

    });

}


/* =========================================================
   MOSTRAR MATERIALES
   ========================================================= */

function renderizarMateriales() {

    const registros = obtenerMaterialesFiltrados();

    contadorMateriales.textContent =
        `${registros.length} ${
            registros.length === 1 ? "registro" : "registros"
        }`;

    if (registros.length === 0) {

        materialesTablaBody.innerHTML = `
            <tr>
                <td colspan="4" class="text-center py-4 text-muted">
                    <i class="bi bi-box-seam me-2"></i>
                    No se encontraron materiales.
                </td>
            </tr>
        `;

        return;
    }

    materialesTablaBody.innerHTML = registros.map(material => {

        const nombre = escaparHTMLMaterial(material.nombre);
        const tipo = escaparHTMLMaterial(
            material.tipo_especificacion
        );
        const unidad = escaparHTMLMaterial(material.unidad_medida);

        return `
            <tr>

                <td>
                    <div class="table-user">
                        <div class="table-avatar">
                            <i class="bi bi-box-seam"></i>
                        </div>

                        <div>
                            <strong>${nombre}</strong>
                            <span>ID: ${material.id}</span>
                        </div>
                    </div>
                </td>

                <td>${tipo}</td>

                <td>${unidad}</td>

                <td>
                    <div class="materiales-actions">

                        <button type="button"
                                class="table-action"
                                title="Editar material"
                                aria-label="Editar material"
                                data-accion="editar"
                                data-id="${material.id}">
                            <i class="bi bi-pencil"></i>
                        </button>

                        <button type="button"
                                class="table-action"
                                title="Eliminar material"
                                aria-label="Eliminar material"
                                data-accion="eliminar"
                                data-id="${material.id}">
                            <i class="bi bi-trash"></i>
                        </button>

                    </div>
                </td>

            </tr>
        `;

    }).join("");

}


/* =========================================================
   EVENTOS DE LA TABLA
   ========================================================= */

materialesTablaBody.addEventListener("click", function(evento) {

    const boton = evento.target.closest("button[data-accion]");

    if (!boton) {
        return;
    }

    const id = Number(boton.dataset.id);
    const accion = boton.dataset.accion;

    if (accion === "editar") {
        abrirModalEditarMaterial(id);
    }

    if (accion === "eliminar") {
        abrirConfirmacionEliminarMaterial(id);
    }

});


/* =========================================================
   NUEVO MATERIAL
   ========================================================= */

function abrirModalNuevoMaterial() {

    materialEditandoId = null;

    materialForm.reset();

    document.getElementById("materialModalLabel").textContent =
        "Nuevo material";

    btnGuardarMaterial.innerHTML = `
        <i class="bi bi-check-lg"></i>
        Guardar material
    `;

    materialModal.show();

}


/* =========================================================
   EDITAR MATERIAL
   ========================================================= */

function abrirModalEditarMaterial(id) {

    const material = materialesActuales.find(
        item => Number(item.id) === Number(id)
    );

    if (!material) {

        mostrarNotificacion(
            "No se encontró el material seleccionado.",
            "error"
        );

        return;
    }

    materialEditandoId = material.id;

    document.getElementById("nombreMaterial").value =
        material.nombre || "";

    document.getElementById("tipoEspecificacionMaterial").value =
        material.tipo_especificacion || "";

    document.getElementById("unidadMedidaMaterial").value =
        material.unidad_medida || "";

    document.getElementById("materialModalLabel").textContent =
        "Editar material";

    btnGuardarMaterial.innerHTML = `
        <i class="bi bi-check-lg"></i>
        Guardar cambios
    `;

    materialModal.show();

}


/* =========================================================
   GUARDAR MATERIAL
   ========================================================= */

async function guardarMaterial(evento) {

    evento.preventDefault();

    const nombre = document.getElementById("nombreMaterial")
        .value.trim();

    const tipo = document.getElementById(
        "tipoEspecificacionMaterial"
    ).value.trim();

    const unidad = document.getElementById(
        "unidadMedidaMaterial"
    ).value.trim();

    if (!nombre) {

        mostrarNotificacion(
            "Ingresa el nombre del material.",
            "warning"
        );

        return;
    }

    if (!tipo) {

        mostrarNotificacion(
            "Ingresa el tipo o especificación del material.",
            "warning"
        );

        return;
    }

    if (!unidad) {

        mostrarNotificacion(
            "Ingresa la unidad de medida del material.",
            "warning"
        );

        return;
    }

    const editando = materialEditandoId !== null;

    const datos = {
        nombre,
        tipo_especificacion: tipo,
        unidad_medida: unidad
    };

    const url = editando
        ? `${MATERIALES_ENDPOINT}${materialEditandoId}`
        : MATERIALES_ENDPOINT;

    const metodo = editando ? "PUT" : "POST";

    const estadoBoton = iniciarCargaBotonMaterial(
        btnGuardarMaterial,
        editando ? "Actualizando..." : "Guardando..."
    );

    try {

        const respuesta = await materialesApiFetch(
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
                await obtenerErrorMaterial(
                    respuesta,
                    "No se pudo guardar el material."
                )
            );

        }

        materialModal.hide();

        materialForm.reset();
        materialEditandoId = null;

        mostrarNotificacion(
            editando
                ? "El material se actualizó correctamente."
                : "El material se registró correctamente.",
            "success"
        );

        await cargarMateriales();

    } catch (error) {

        console.error("Error al guardar material:", error);

        mostrarNotificacion(
            error.message || "No se pudo guardar el material.",
            "error"
        );

    } finally {

        finalizarCargaBotonMaterial(
            btnGuardarMaterial,
            estadoBoton
        );

    }

}


/* =========================================================
   PREPARAR ELIMINACIÓN
   ========================================================= */

function abrirConfirmacionEliminarMaterial(id) {

    const material = materialesActuales.find(
        item => Number(item.id) === Number(id)
    );

    if (!material) {

        mostrarNotificacion(
            "No se encontró el material seleccionado.",
            "error"
        );

        return;
    }

    materialEliminandoId = material.id;

    document.getElementById("eliminarMaterialMensaje").textContent =
        `Se eliminará "${material.nombre} - ${material.tipo_especificacion}".`;

    eliminarMaterialModal.show();

}


/* =========================================================
   CONFIRMAR ELIMINACIÓN
   ========================================================= */

async function confirmarEliminarMaterial() {

    if (materialEliminandoId === null) {

        mostrarNotificacion(
            "No se pudo identificar el material seleccionado.",
            "error"
        );

        return;
    }

    const estadoBoton = iniciarCargaBotonMaterial(
        btnConfirmarEliminarMaterial,
        "Eliminando..."
    );

    try {

        const respuesta = await materialesApiFetch(
            `${MATERIALES_ENDPOINT}${materialEliminandoId}`,
            {
                method: "DELETE"
            }
        );

        if (!respuesta.ok) {

            throw new Error(
                await obtenerErrorMaterial(
                    respuesta,
                    "No se pudo eliminar el material."
                )
            );

        }

        eliminarMaterialModal.hide();

        materialEliminandoId = null;

        mostrarNotificacion(
            "El material se eliminó correctamente.",
            "success"
        );

        await cargarMateriales();

    } catch (error) {

        console.error("Error al eliminar material:", error);

        mostrarNotificacion(
            error.message || "No se pudo eliminar el material.",
            "error"
        );

    } finally {

        finalizarCargaBotonMaterial(
            btnConfirmarEliminarMaterial,
            estadoBoton
        );

    }

}


/* =========================================================
   EVENTOS GENERALES
   ========================================================= */

btnNuevoMaterial.addEventListener(
    "click",
    abrirModalNuevoMaterial
);

materialForm.addEventListener(
    "submit",
    guardarMaterial
);

btnConfirmarEliminarMaterial.addEventListener(
    "click",
    confirmarEliminarMaterial
);

buscarMaterial.addEventListener(
    "input",
    renderizarMateriales
);


/* =========================================================
   LIMPIAR ESTADOS DE LOS MODALES
   ========================================================= */

document.getElementById("materialModal")
    .addEventListener("hidden.bs.modal", function() {

        materialForm.reset();
        materialEditandoId = null;

    });


document.getElementById("eliminarMaterialModal")
    .addEventListener("hidden.bs.modal", function() {

        materialEliminandoId = null;

    });


/* =========================================================
   INICIALIZACIÓN
   ========================================================= */

cargarMateriales();
