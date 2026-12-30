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

const buscarTipoActividad = document.getElementById(
    "buscarTipoActividad"
);

const filtroEstadoTipoActividad = document.getElementById(
    "filtroEstadoTipoActividad"
);

const contadorTiposActividades = document.getElementById(
    "contadorTiposActividades"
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

const verTipoActividadModal = bootstrap.Modal.getOrCreateInstance(
    document.getElementById("verTipoActividadModal")
);

const eliminarTipoActividadModal = bootstrap.Modal.getOrCreateInstance(
    document.getElementById("eliminarTipoActividadModal")
);


/* =========================================================
   5. PETICIONES AL BACKEND
   ========================================================= */

async function tiposActividadesApiFetch(url, opciones = {}) {
    return window.activitiesApiFetch(
        TIPOS_ACTIVIDADES_API_URL,
        url,
        opciones
    );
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

        contadorTiposActividades.textContent = "0 registros";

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
   9. FILTRAR TIPOS DE ACTIVIDADES
   ========================================================= */

function obtenerTiposActividadesFiltrados() {

    const busqueda = buscarTipoActividad.value
        .trim()
        .toLowerCase();

    const estado = filtroEstadoTipoActividad.value;

    return tiposActividadesActuales.filter(tipo => {

        const nombre = (tipo.nombre || "").toLowerCase();
        const descripcion = (tipo.descripcion || "").toLowerCase();

        const coincideBusqueda =
            nombre.includes(busqueda) ||
            descripcion.includes(busqueda);

        const coincideEstado =
            !estado || tipo.estado === estado;

        return coincideBusqueda && coincideEstado;

    });

}


/* =========================================================
   10. CERRAR MENÚS
   ========================================================= */


function cerrarMenusTiposActividades() {

    document.querySelectorAll(
        "#panel-tipos-actividades .client-actions-menu"
    ).forEach(menu => {
        menu.classList.remove("show");
    });

    // Limpiar todas las tarjetas, incluso si algún menú
    // quedó cerrado visualmente pero conservó su estado.
    document.querySelectorAll(
        "#panel-tipos-actividades .installation-card.menu-abierto"
    ).forEach(tarjeta => {
        tarjeta.classList.remove("menu-abierto");
    });

}


/* =========================================================
   11. POSICIONAR MENÚ
   ========================================================= */

function posicionarMenuTipoActividad(boton, menu) {

    menu.classList.add("show");

    const rectBoton = boton.getBoundingClientRect();

    const alturaMenu = menu.offsetHeight;
    const anchoMenu = menu.offsetWidth;

    const espacioAbajo =
        window.innerHeight - rectBoton.bottom;

    const espacioArriba = rectBoton.top;

    const separacion = 6;

    const abrirArriba =
        espacioAbajo < alturaMenu + separacion &&
        espacioArriba > espacioAbajo;

    let posicionTop;

    if (abrirArriba) {

        posicionTop =
            rectBoton.top -
            alturaMenu -
            separacion;

    } else {

        posicionTop =
            rectBoton.bottom +
            separacion;

    }

    let posicionLeft =
        rectBoton.right - anchoMenu;

    if (posicionLeft + anchoMenu > window.innerWidth - 10) {
        posicionLeft = window.innerWidth - anchoMenu - 10;
    }

    if (posicionLeft < 10) {
        posicionLeft = 10;
    }

    menu.style.top = posicionTop + "px";
    menu.style.left = posicionLeft + "px";

}


/* =========================================================
   12. MOSTRAR TIPOS DE ACTIVIDADES
   ========================================================= */

function renderizarTiposActividades() {

    const registros = obtenerTiposActividadesFiltrados();

    contadorTiposActividades.textContent =
        `${registros.length} ${
            registros.length === 1 ? "registro" : "registros"
        }`;

    if (registros.length === 0) {

        const hayFiltros =
            buscarTipoActividad.value.trim() !== "" ||
            filtroEstadoTipoActividad.value !== "";

        tiposActividadesGrid.innerHTML = `
            <div class="text-muted py-4">
                <i class="bi bi-list-task me-2"></i>
                ${
                    hayFiltros
                        ? "No se encontraron tipos de actividades con los filtros seleccionados."
                        : "Todavía no hay tipos de actividades registrados."
                }
            </div>
        `;

        return;
    }

    tiposActividadesGrid.innerHTML = registros.map(tipo => {

        const nombre = escaparHTMLTipoActividad(tipo.nombre);

        const descripcion = tipo.descripcion
            ? escaparHTMLTipoActividad(tipo.descripcion)
            : "Sin descripción registrada.";

        const activo = tipo.estado === "activo";

        return `
            <div class="installation-card tipo-actividad-card">

                <div class="installation-icon">
                    <i class="bi bi-list-task"></i>
                </div>

                <div class="installation-card-content">

                    <strong>${nombre}</strong>

                    <span>${descripcion}</span>

                    <span class="${
                        activo
                            ? "tipo-actividad-status-active"
                            : "tipo-actividad-status-inactive"
                    }">
                        ${activo ? "Activo" : "Inactivo"}
                    </span>

                </div>

                <div class="client-actions">

                    <button
                        type="button"
                        class="table-action"
                        title="Opciones"
                        aria-label="Opciones de ${nombre}"
                        data-menu-tipo-actividad="${tipo.id}">
                        <i class="bi bi-three-dots"></i>
                    </button>

                    <div class="client-actions-menu">

                        <button
                            type="button"
                            class="client-menu-item"
                            data-accion="ver"
                            data-id="${tipo.id}">
                            <i class="bi bi-eye"></i>
                            Ver tipo de actividad
                        </button>

                        <button
                            type="button"
                            class="client-menu-item"
                            data-accion="editar"
                            data-id="${tipo.id}">
                            <i class="bi bi-pencil"></i>
                            Editar tipo
                        </button>

                        <button
                            type="button"
                            class="client-menu-item"
                            data-accion="eliminar"
                            data-id="${tipo.id}">
                            <i class="bi bi-trash"></i>
                            Eliminar tipo
                        </button>

                    </div>

                </div>

            </div>
        `;

    }).join("");

}


/* =========================================================
   VER TIPO DE ACTIVIDAD
   ========================================================= */

async function verTipoActividad(id) {

    try {

        const respuesta = await tiposActividadesApiFetch(
            `${TIPOS_ACTIVIDADES_ENDPOINT}${id}`
        );

        if (!respuesta.ok) {

            throw new Error(
                await obtenerErrorTipoActividad(
                    respuesta,
                    "No se pudo consultar el tipo de actividad."
                )
            );

        }

        const tipo = await respuesta.json();

        document.getElementById(
            "verNombreTipoActividad"
        ).textContent =
            tipo.nombre || "Nombre no registrado";

        document.getElementById(
            "verDescripcionTipoActividad"
        ).textContent =
            tipo.descripcion || "Sin descripción registrada.";

        document.getElementById(
            "verEstadoTipoActividad"
        ).textContent =
            tipo.estado === "activo" ? "Activo" : "Inactivo";

        verTipoActividadModal.show();

    } catch (error) {

        console.error(
            "Error al consultar el tipo de actividad:",
            error
        );

        mostrarNotificacion(
            error.message || "No se pudo consultar el tipo de actividad.",
            "error"
        );

    }

}


/* =========================================================
   13. ABRIR MODAL NUEVO TIPO
   ========================================================= */

function abrirModalNuevoTipoActividad() {

    cerrarMenusTiposActividades();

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
   14. EDITAR TIPO DE ACTIVIDAD
   ========================================================= */

function abrirModalEditarTipoActividad(id) {

    cerrarMenusTiposActividades();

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
   15. GUARDAR TIPO DE ACTIVIDAD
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
   16. PREPARAR ELIMINACIÓN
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
   17. CONFIRMAR ELIMINACIÓN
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
   18. EVENTOS DE LAS TARJETAS
   ========================================================= */

tiposActividadesGrid.addEventListener(
    "click",
    function(evento) {

        const botonMenu = evento.target.closest(
            "[data-menu-tipo-actividad]"
        );

        if (botonMenu) {

            const acciones = botonMenu.closest(
                ".client-actions"
            );

            const menu = acciones.querySelector(
                ".client-actions-menu"
            );

            const tarjeta = botonMenu.closest(
                ".installation-card"
            );

            const estabaAbierto = menu.classList.contains("show");

            cerrarMenusTiposActividades();

            if (!estabaAbierto) {

                tarjeta.classList.add("menu-abierto");

                posicionarMenuTipoActividad(
                    botonMenu,
                    menu
                );

            }

            evento.stopPropagation();
            return;

        }

        const opcion = evento.target.closest(
            ".client-menu-item"
        );

        if (!opcion) {
            return;
        }

        const id = Number(opcion.dataset.id);
        const accion = opcion.dataset.accion;

        cerrarMenusTiposActividades();

        if (accion === "ver") {
            verTipoActividad(id);
        }

        if (accion === "editar") {
            abrirModalEditarTipoActividad(id);
        }

        if (accion === "eliminar") {
            abrirConfirmacionEliminarTipoActividad(id);
        }

    }
);


/* =========================================================
   19. CERRAR MENÚS AL HACER CLIC FUERA
   ========================================================= */

document.addEventListener("click", function(evento) {

    if (!evento.target.closest(
        "#panel-tipos-actividades .client-actions"
    )) {
        cerrarMenusTiposActividades();
    }

});


/* Cerrar menús al desplazar la página */

window.addEventListener("scroll", () => {

    cerrarMenusTiposActividades();

}, true);


/* Cerrar menús al cambiar el tamaño de la ventana */

window.addEventListener("resize", () => {

    cerrarMenusTiposActividades();

});


/* =========================================================
   20. EVENTOS GENERALES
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

buscarTipoActividad.addEventListener(
    "input",
    renderizarTiposActividades
);

filtroEstadoTipoActividad.addEventListener(
    "change",
    renderizarTiposActividades
);


/* =========================================================
   21. LIMPIAR ESTADOS DE LOS MODALES
   ========================================================= */

document.getElementById("tipoActividadModal")
    .addEventListener("hidden.bs.modal", function() {

        tipoActividadForm.reset();

        tipoActividadEditandoId = null;

        document.getElementById(
            "contenedorEstadoTipoActividad"
        ).style.display = "none";

    });


document.getElementById("eliminarTipoActividadModal")
    .addEventListener("hidden.bs.modal", function() {

        tipoActividadEliminandoId = null;

    });


// Cerrar cualquier menú antes de mostrar un modal.
[
    "tipoActividadModal",
    "verTipoActividadModal",
    "eliminarTipoActividadModal"
].forEach(id => {

    const modal = document.getElementById(id);

    modal?.addEventListener("show.bs.modal", () => {
        cerrarMenusTiposActividades();
    });

});


/* =========================================================
   22. INICIALIZACIÓN
   ========================================================= */

cargarTiposActividades();
