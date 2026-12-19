/* =========================================================
   REGISTRO DE ACTIVIDADES
   CONFIGURACIÓN - EQUIPOS
   ========================================================= */

const EQUIPOS_API_URL = "http://127.0.0.1:8000";

const EQUIPOS_ENDPOINT = `${EQUIPOS_API_URL}/actividades/equipos/`;

let equiposActuales = [];
let equipoEditandoId = null;
let equipoEliminandoId = null;


/* =========================================================
   ELEMENTOS DEL DOM
   ========================================================= */

const equiposTablaBody = document.getElementById("equiposTablaBody");
const buscarEquipo = document.getElementById("buscarEquipo");
const contadorEquipos = document.getElementById("contadorEquipos");

const btnNuevoEquipo = document.getElementById("btnNuevoEquipo");
const equipoForm = document.getElementById("equipoForm");
const btnGuardarEquipo = document.getElementById("btnGuardarEquipo");
const btnConfirmarEliminarEquipo = document.getElementById(
    "btnConfirmarEliminarEquipo"
);


/* =========================================================
   MODALES
   ========================================================= */

const equipoModal = bootstrap.Modal.getOrCreateInstance(
    document.getElementById("equipoModal")
);

const verEquipoModal = bootstrap.Modal.getOrCreateInstance(
    document.getElementById("verEquipoModal")
);

const eliminarEquipoModal = bootstrap.Modal.getOrCreateInstance(
    document.getElementById("eliminarEquipoModal")
);


/* =========================================================
   PETICIONES AL BACKEND
   ========================================================= */

async function equiposApiFetch(url, opciones = {}) {

    return fetch(url, {
        ...opciones,
        credentials: "include"
    });

}


/* =========================================================
   UTILIDADES
   ========================================================= */

function escaparHTMLEquipo(valor) {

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


async function obtenerErrorEquipo(respuesta, mensajePorDefecto) {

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


function iniciarCargaBotonEquipo(boton, texto = "Procesando...") {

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


function finalizarCargaBotonEquipo(boton, estadoOriginal) {

    if (!boton || !estadoOriginal) {
        return;
    }

    boton.innerHTML = estadoOriginal.contenido;
    boton.disabled = estadoOriginal.deshabilitado;

}


/* =========================================================
   CARGAR EQUIPOS
   ========================================================= */

async function cargarEquipos() {

    equiposTablaBody.innerHTML = `
        <tr>
            <td colspan="4" class="text-center py-4 text-muted">
                <span class="spinner-border spinner-border-sm me-2"></span>
                Cargando equipos...
            </td>
        </tr>
    `;

    try {

        const respuesta = await equiposApiFetch(EQUIPOS_ENDPOINT);

        if (!respuesta.ok) {
            throw new Error(
                await obtenerErrorEquipo(
                    respuesta,
                    "No se pudieron cargar los equipos."
                )
            );
        }

        equiposActuales = await respuesta.json();

        actualizarResumenEquipos();
        renderizarEquipos();

    } catch (error) {

        console.error("Error al cargar equipos:", error);

        equiposTablaBody.innerHTML = `
            <tr>
                <td colspan="4" class="text-center py-4 text-muted">
                    No se pudieron cargar los equipos.
                </td>
            </tr>
        `;

        contadorEquipos.textContent = "0 registros";

        mostrarNotificacion(
            error.message || "No se pudieron consultar los equipos.",
            "error"
        );

    }

}

equiposTablaBody.addEventListener("click", function(evento) {

    const boton = evento.target.closest("button[data-accion]");

    if (!boton) {
        return;
    }

    const id = Number(boton.dataset.id);
    const accion = boton.dataset.accion;

    if (accion === "ver") {
        verEquipo(id);
    }

    if (accion === "editar") {
        abrirModalEditarEquipo(id);
    }

    if (accion === "eliminar") {
        abrirConfirmacionEliminarEquipo(id);
    }

});

/* =========================================================
   ACTUALIZAR RESUMEN
   ========================================================= */

function actualizarResumenEquipos() {

    const total = equiposActuales.length;

    const conSerial = equiposActuales.filter(
        equipo => equipo.tiene_serial === true
    ).length;

    const sinSerial = total - conSerial;

    document.getElementById("totalEquipos").textContent = total;
    document.getElementById("equiposConSerial").textContent = conSerial;
    document.getElementById("equiposSinSerial").textContent = sinSerial;

}


/* =========================================================
   FILTRAR EQUIPOS
   ========================================================= */

function obtenerEquiposFiltrados() {

    const busqueda = buscarEquipo.value.trim().toLowerCase();

    return equiposActuales.filter(equipo => {

        const nombre = (equipo.nombre || "").toLowerCase();
        const partNumber = (equipo.part_number || "").toLowerCase();

        return (
            nombre.includes(busqueda) ||
            partNumber.includes(busqueda)
        );

    });

}


/* =========================================================
   MOSTRAR EQUIPOS
   ========================================================= */


function renderizarEquipos() {

    const registros = obtenerEquiposFiltrados();

    contadorEquipos.textContent =
        `${registros.length} ${
            registros.length === 1 ? "registro" : "registros"
        }`;

    if (registros.length === 0) {

        equiposTablaBody.innerHTML = `
            <tr>
                <td colspan="4" class="text-center py-4 text-muted">
                    <i class="bi bi-tools me-2"></i>
                    No se encontraron registros de equipos.
                </td>
            </tr>
        `;

        return;
    }

    equiposTablaBody.innerHTML = registros.map(equipo => {

        const nombre = escaparHTMLEquipo(equipo.nombre);
        const partNumber = escaparHTMLEquipo(equipo.part_number);

        const serialHTML = equipo.tiene_serial
            ? `
                <span class="status-badge success">
                    Sí
                </span>
            `
            : `
                <span class="status-badge neutral">
                    No
                </span>
            `;

        return `
            <tr>

                <td>
                    <div class="table-user">
                        <div class="table-avatar">
                            <i class="bi bi-tools"></i>
                        </div>

                        <div>
                            <strong>${nombre}</strong>
                            <span>ID: ${equipo.id}</span>
                        </div>
                    </div>
                </td>

                <td>
                    ${partNumber}
                </td>

                <td>
                    ${serialHTML}
                </td>

                <td>
                    <div class="equipos-actions">

                        <button type="button"
                                class="table-action"
                                title="Ver equipo"
                                aria-label="Ver equipo"
                                data-accion="ver"
                                data-id="${equipo.id}">
                            <i class="bi bi-eye"></i>
                        </button>

                        <button type="button"
                                class="table-action"
                                title="Editar equipo"
                                aria-label="Editar equipo"
                                data-accion="editar"
                                data-id="${equipo.id}">
                            <i class="bi bi-pencil"></i>
                        </button>

                        <button type="button"
                                class="table-action"
                                title="Eliminar equipo"
                                aria-label="Eliminar equipo"
                                data-accion="eliminar"
                                data-id="${equipo.id}">
                            <i class="bi bi-trash"></i>
                        </button>

                    </div>
                </td>

            </tr>
        `;

    }).join("");

}


/* =========================================================
   CONSULTAR EQUIPO
   ========================================================= */

async function verEquipo(id) {

    try {

        const respuesta = await equiposApiFetch(
            `${EQUIPOS_ENDPOINT}${id}`
        );

        if (!respuesta.ok) {

            throw new Error(
                await obtenerErrorEquipo(
                    respuesta,
                    "No se pudo consultar el equipo."
                )
            );

        }

        const equipo = await respuesta.json();

        document.getElementById("verNombreEquipo").textContent =
            equipo.nombre || "Nombre no registrado";

        document.getElementById("verPartNumberEquipo").textContent =
            equipo.part_number || "No registrado";

        document.getElementById("verSerialEquipo").textContent =
            equipo.tiene_serial ? "Sí tiene" : "No tiene";

        verEquipoModal.show();

    } catch (error) {

        console.error("Error al consultar equipo:", error);

        mostrarNotificacion(
            error.message || "No se pudo consultar el equipo.",
            "error"
        );

    }

}


/* =========================================================
   NUEVO EQUIPO
   ========================================================= */

function abrirModalNuevoEquipo() {

    equipoEditandoId = null;

    equipoForm.reset();

    document.getElementById("equipoModalLabel").textContent =
        "Nuevo equipo";

    btnGuardarEquipo.innerHTML = `
        <i class="bi bi-check-lg"></i>
        Guardar equipo
    `;

    equipoModal.show();

}


/* =========================================================
   EDITAR EQUIPO
   ========================================================= */

function abrirModalEditarEquipo(id) {

    const equipo = equiposActuales.find(
        item => Number(item.id) === Number(id)
    );

    if (!equipo) {

        mostrarNotificacion(
            "No se encontró el equipo seleccionado.",
            "error"
        );

        return;
    }

    equipoEditandoId = equipo.id;

    equipoForm.reset();

    document.getElementById("nombreEquipo").value =
        equipo.nombre || "";

    document.getElementById("partNumberEquipo").value =
        equipo.part_number || "";

    document.getElementById("tieneSerialEquipo").checked =
        equipo.tiene_serial === true;

    document.getElementById("equipoModalLabel").textContent =
        "Editar equipo";

    btnGuardarEquipo.innerHTML = `
        <i class="bi bi-check-lg"></i>
        Guardar cambios
    `;

    equipoModal.show();

}


/* =========================================================
   GUARDAR EQUIPO
   ========================================================= */

async function guardarEquipo(evento) {

    evento.preventDefault();

    const nombre = document.getElementById("nombreEquipo")
        .value.trim();

    const partNumber = document.getElementById("partNumberEquipo")
        .value.trim();

    const tieneSerial = document.getElementById("tieneSerialEquipo")
        .checked;

    if (!nombre) {

        mostrarNotificacion(
            "Ingresa el nombre del equipo.",
            "warning"
        );

        return;
    }

    if (!partNumber) {

        mostrarNotificacion(
            "Ingresa el Part Number del equipo.",
            "warning"
        );

        return;
    }

    const editando = equipoEditandoId !== null;

    const datos = {
        nombre,
        part_number: partNumber,
        tiene_serial: tieneSerial
    };

    const url = editando
        ? `${EQUIPOS_ENDPOINT}${equipoEditandoId}`
        : EQUIPOS_ENDPOINT;

    const metodo = editando ? "PUT" : "POST";

    const estadoBoton = iniciarCargaBotonEquipo(
        btnGuardarEquipo,
        editando ? "Actualizando..." : "Guardando..."
    );

    try {

        const respuesta = await equiposApiFetch(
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
                await obtenerErrorEquipo(
                    respuesta,
                    "No se pudo guardar el equipo."
                )
            );

        }

        equipoModal.hide();

        equipoForm.reset();
        equipoEditandoId = null;

        mostrarNotificacion(
            editando
                ? "El equipo se actualizó correctamente."
                : "El equipo se registró correctamente.",
            "success"
        );

        await cargarEquipos();

    } catch (error) {

        console.error("Error al guardar equipo:", error);

        mostrarNotificacion(
            error.message || "No se pudo guardar el equipo.",
            "error"
        );

    } finally {

        finalizarCargaBotonEquipo(
            btnGuardarEquipo,
            estadoBoton
        );

    }

}


/* =========================================================
   PREPARAR ELIMINACIÓN
   ========================================================= */

function abrirConfirmacionEliminarEquipo(id) {

    const equipo = equiposActuales.find(
        item => Number(item.id) === Number(id)
    );

    if (!equipo) {

        mostrarNotificacion(
            "No se encontró el equipo seleccionado.",
            "error"
        );

        return;
    }

    equipoEliminandoId = equipo.id;

    document.getElementById("eliminarEquipoMensaje").textContent =
        `Se eliminará el equipo "${equipo.nombre}". Esta acción no se puede deshacer.`;

    eliminarEquipoModal.show();

}


/* =========================================================
   CONFIRMAR ELIMINACIÓN
   ========================================================= */

async function confirmarEliminarEquipo() {

    if (equipoEliminandoId === null) {

        mostrarNotificacion(
            "No se pudo identificar el equipo seleccionado.",
            "error"
        );

        return;
    }

    const estadoBoton = iniciarCargaBotonEquipo(
        btnConfirmarEliminarEquipo,
        "Eliminando..."
    );

    try {

        const respuesta = await equiposApiFetch(
            `${EQUIPOS_ENDPOINT}${equipoEliminandoId}`,
            {
                method: "DELETE"
            }
        );

        if (!respuesta.ok) {

            throw new Error(
                await obtenerErrorEquipo(
                    respuesta,
                    "No se pudo eliminar el equipo."
                )
            );

        }

        eliminarEquipoModal.hide();

        equipoEliminandoId = null;

        mostrarNotificacion(
            "El equipo se eliminó correctamente.",
            "success"
        );

        await cargarEquipos();

    } catch (error) {

        console.error("Error al eliminar equipo:", error);

        mostrarNotificacion(
            error.message || "No se pudo eliminar el equipo.",
            "error"
        );

    } finally {

        finalizarCargaBotonEquipo(
            btnConfirmarEliminarEquipo,
            estadoBoton
        );

    }

}


/* =========================================================
   EVENTOS DE LAS TARJETAS
   ========================================================= */

equiposGrid.addEventListener("click", function(evento) {

    const botonMenu = evento.target.closest("[data-menu-equipo]");

    if (botonMenu) {

        const acciones = botonMenu.closest(".client-actions");
        const menu = acciones.querySelector(".client-actions-menu");
        const tarjeta = botonMenu.closest(".installation-card");

        const estabaAbierto = menu.classList.contains("show");

        cerrarMenusEquipos();

        if (!estabaAbierto) {

            tarjeta.classList.add("menu-abierto");

            posicionarMenuEquipo(botonMenu, menu);

        }

        evento.stopPropagation();
        return;

    }

    const opcion = evento.target.closest(".client-menu-item");

    if (!opcion) {
        return;
    }

    const id = Number(opcion.dataset.id);
    const accion = opcion.dataset.accion;

    cerrarMenusEquipos();

    if (accion === "ver") {
        verEquipo(id);
    }

    if (accion === "editar") {
        abrirModalEditarEquipo(id);
    }

    if (accion === "eliminar") {
        abrirConfirmacionEliminarEquipo(id);
    }

});


/* =========================================================
   CERRAR MENÚS
   ========================================================= */

document.addEventListener("click", function(evento) {

    if (!evento.target.closest("#panel-equipos .client-actions")) {
        cerrarMenusEquipos();
    }

});


window.addEventListener("scroll", cerrarMenusEquipos, true);

window.addEventListener("resize", cerrarMenusEquipos);


/* =========================================================
   EVENTOS GENERALES
   ========================================================= */

btnNuevoEquipo.addEventListener(
    "click",
    abrirModalNuevoEquipo
);

equipoForm.addEventListener(
    "submit",
    guardarEquipo
);

btnConfirmarEliminarEquipo.addEventListener(
    "click",
    confirmarEliminarEquipo
);

buscarEquipo.addEventListener(
    "input",
    renderizarEquipos
);


/* =========================================================
   LIMPIAR ESTADOS DE LOS MODALES
   ========================================================= */

document.getElementById("equipoModal")
    .addEventListener("hidden.bs.modal", function() {

        equipoForm.reset();
        equipoEditandoId = null;

    });


document.getElementById("eliminarEquipoModal")
    .addEventListener("hidden.bs.modal", function() {

        equipoEliminandoId = null;

    });


/* =========================================================
   INICIALIZACIÓN
   ========================================================= */

cargarEquipos();
