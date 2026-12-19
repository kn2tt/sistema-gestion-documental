/* =========================================================
   REGISTRO DE ACTIVIDADES
   CONFIGURACIÓN - CLIENTES
   ========================================================= */


/* =========================================================
   1. CONFIGURACIÓN GENERAL
   ========================================================= */

const CLIENTES_API_URL = "http://127.0.0.1:8000";
const CLIENTES_ENDPOINT = `${CLIENTES_API_URL}/actividades/clientes/`;


/* =========================================================
   2. VARIABLES
   ========================================================= */

let clientesActuales = [];
let clienteEditandoId = null;
let clienteEliminandoId = null;


/* =========================================================
   3. ELEMENTOS DEL DOM
   ========================================================= */

const clientesGrid = document.getElementById("clientesGrid");

const buscarCliente = document.getElementById("buscarCliente");

const filtroEstadoCliente = document.getElementById("filtroEstadoCliente");

const btnNuevoCliente = document.getElementById("btnNuevoCliente");

const clienteForm = document.getElementById("clienteForm");

const editarClienteForm = document.getElementById("editarClienteForm");

const btnGuardarCliente = document.getElementById("btnGuardarCliente");

const btnActualizarCliente = document.getElementById("btnActualizarCliente");

const btnConfirmarEliminarCliente = document.getElementById(
    "btnConfirmarEliminarCliente"
);


/* =========================================================
   4. MODALES
   ========================================================= */

const clienteModal = bootstrap.Modal.getOrCreateInstance(
    document.getElementById("clienteModal")
);

const verClienteModal = bootstrap.Modal.getOrCreateInstance(
    document.getElementById("verClienteModal")
);

const editarClienteModal = bootstrap.Modal.getOrCreateInstance(
    document.getElementById("editarClienteModal")
);

const eliminarClienteModal = bootstrap.Modal.getOrCreateInstance(
    document.getElementById("eliminarClienteModal")
);


/* =========================================================
   5. PETICIONES AL BACKEND
   ========================================================= */

async function clientesApiFetch(url, opciones = {}) {

    return fetch(url, {
        ...opciones,
        credentials: "include"
    });

}


/* =========================================================
   6. UTILIDADES
   ========================================================= */

function escaparHTMLCliente(valor) {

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


async function obtenerErrorCliente(respuesta, mensajePorDefecto) {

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


function iniciarCargaBotonCliente(boton, texto = "Procesando...") {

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


function finalizarCargaBotonCliente(boton, estadoOriginal) {

    if (!boton || !estadoOriginal) {
        return;
    }

    boton.innerHTML = estadoOriginal.contenido;
    boton.disabled = estadoOriginal.deshabilitado;

}


/* =========================================================
   7. CARGAR CLIENTES
   ========================================================= */

async function cargarClientes() {

    clientesGrid.innerHTML = `
        <div class="text-center py-4 text-muted">
            <span class="spinner-border spinner-border-sm me-2"></span>
            Cargando clientes...
        </div>
    `;

    try {

        const respuesta = await clientesApiFetch(CLIENTES_ENDPOINT);

        if (!respuesta.ok) {

            throw new Error(
                await obtenerErrorCliente(
                    respuesta,
                    "No se pudieron cargar los clientes."
                )
            );

        }

        clientesActuales = await respuesta.json();

        actualizarResumenClientes();
        renderizarClientes();

    } catch (error) {

        console.error("Error al cargar clientes:", error);

        clientesGrid.innerHTML = `
            <div class="text-center py-4 text-muted">
                No se pudo cargar el catálogo de clientes.
            </div>
        `;

        mostrarNotificacion(
            error.message || "No se pudieron consultar los clientes.",
            "error"
        );

    }

}


/* =========================================================
   8. ACTUALIZAR RESUMEN
   ========================================================= */

function actualizarResumenClientes() {

    const total = clientesActuales.length;

    const activos = clientesActuales.filter(
        cliente => cliente.activo
    ).length;

    const inactivos = total - activos;

    document.getElementById("totalClientes").textContent = total;

    document.getElementById("clientesActivos").textContent = activos;

    document.getElementById("clientesInactivos").textContent = inactivos;

}


/* =========================================================
   9. FILTRAR CLIENTES
   ========================================================= */

function obtenerClientesFiltrados() {

    const busqueda = buscarCliente.value
        .trim()
        .toLocaleLowerCase("es");

    const estado = filtroEstadoCliente.value;

    return clientesActuales.filter(cliente => {

        const nombre = (cliente.nombre || "")
            .toLocaleLowerCase("es");

        const ruc = (cliente.ruc || "")
            .toLocaleLowerCase("es");

        const coincideBusqueda =
            nombre.includes(busqueda) ||
            ruc.includes(busqueda);

        const coincideEstado =
            estado === "todos" ||
            (estado === "activo" && cliente.activo) ||
            (estado === "inactivo" && !cliente.activo);

        return coincideBusqueda && coincideEstado;

    });

}


/* =========================================================
   10. MOSTRAR CLIENTES EN TARJETAS
   ========================================================= */


/* =========================================================
   POSICIONAR MENÚ DE CLIENTES
   ========================================================= */

function posicionarMenuCliente(boton, menu) {

    // Mostrar primero para poder calcular sus dimensiones.
    menu.classList.add("show");

    requestAnimationFrame(() => {

        const rectBoton = boton.getBoundingClientRect();

        const alturaMenu = menu.offsetHeight;
        const anchoMenu = menu.offsetWidth;

        const espacioAbajo =
            window.innerHeight - rectBoton.bottom;

        const espacioArriba = rectBoton.top;

        const separacion = 6;
        const margen = 10;

        // Determinar si conviene abrir hacia arriba.
        const abrirArriba =
            espacioAbajo < alturaMenu + separacion &&
            espacioArriba > espacioAbajo;

        // Limitar la altura cuando no existe espacio suficiente.
        const espacioDisponible = abrirArriba
            ? espacioArriba - separacion - margen
            : espacioAbajo - separacion - margen;

        if (espacioDisponible < alturaMenu) {
            menu.style.maxHeight =
                `${Math.max(100, espacioDisponible)}px`;
        } else {
            menu.style.maxHeight = "";
        }

        // Calcular posición vertical.
        let posicionTop;

        if (abrirArriba) {
            posicionTop =
                rectBoton.top -
                Math.min(alturaMenu, espacioDisponible) -
                separacion;
        } else {
            posicionTop =
                rectBoton.bottom + separacion;
        }

        // Evitar que el menú salga de la pantalla.
        posicionTop = Math.max(
            margen,
            Math.min(
                posicionTop,
                window.innerHeight - margen -
                Math.min(alturaMenu, espacioDisponible)
            )
        );

        // Alinear el menú al lado derecho del botón.
        let posicionLeft =
            rectBoton.right - anchoMenu;

        posicionLeft = Math.max(
            margen,
            Math.min(
                posicionLeft,
                window.innerWidth - anchoMenu - margen
            )
        );

        menu.style.top = `${posicionTop}px`;
        menu.style.left = `${posicionLeft}px`;

    });
}


/* Cerrar menús cuando se desplaza la página */
window.addEventListener("scroll", () => {

    document.querySelectorAll(
        "#panel-clientes .client-actions-menu.show"
    ).forEach(menu => {

        menu.classList.remove("show");

        const tarjeta = menu.closest(".entity-card");

        tarjeta?.classList.remove("menu-abierto");

    });

}, true);


/* Cerrar menús al cambiar el tamaño de la ventana */
window.addEventListener("resize", () => {

    document.querySelectorAll(
        "#panel-clientes .client-actions-menu.show"
    ).forEach(menu => {

        menu.classList.remove("show");

        const tarjeta = menu.closest(".entity-card");

        tarjeta?.classList.remove("menu-abierto");

    });

});


function renderizarClientes() {

    const registros = obtenerClientesFiltrados();

    document.getElementById("contadorClientes").textContent =
        `${registros.length} ${
            registros.length === 1 ? "registro" : "registros"
        }`;

    if (registros.length === 0) {

        clientesGrid.innerHTML = `
            <div class="text-muted py-4">
                <i class="bi bi-building me-2"></i>
                No se encontraron registros de clientes.
            </div>
        `;

        return;
    }

    clientesGrid.innerHTML = registros.map(cliente => {

        const nombre = escaparHTMLCliente(cliente.nombre);

        const ruc = cliente.ruc
            ? `RUC: ${escaparHTMLCliente(cliente.ruc)}`
            : "RUC no registrado";

        const estado = cliente.activo ? "Activo" : "Inactivo";

        return `
            <div class="entity-card">

                <div class="entity-card-icon">
                    <i class="bi bi-building"></i>
                </div>

                <div class="entity-card-content">

                    <strong>${nombre}</strong>

                    <span>${ruc}</span>

                    <small class="${cliente.activo ? "client-status-active" : "client-status-inactive"}">
                        ${estado}
                    </small>

                </div>

                <div class="client-actions">

                    <button
                        type="button"
                        class="table-action"
                        title="Opciones"
                        aria-label="Opciones de ${nombre}"
                        data-menu-cliente="${cliente.id}"
                    >
                        <i class="bi bi-three-dots"></i>
                    </button>

                    <div class="client-actions-menu">

                        <button
                            type="button"
                            class="client-menu-item"
                            data-accion="ver"
                            data-id="${cliente.id}"
                        >
                            <i class="bi bi-eye"></i>
                            Visualizar cliente
                        </button>

                        <button
                            type="button"
                            class="client-menu-item"
                            data-accion="editar"
                            data-id="${cliente.id}"
                        >
                            <i class="bi bi-pencil"></i>
                            Editar cliente
                        </button>

                        <button
                            type="button"
                            class="client-menu-item"
                            data-accion="eliminar"
                            data-id="${cliente.id}"
                        >
                            <i class="bi bi-trash"></i>
                            Eliminar cliente
                        </button>

                    </div>

                </div>

            </div>
        `;

    }).join("");

}


/* =========================================================
   11. MENÚ DE TRES PUNTOS
   ========================================================= */

function cerrarMenusClientes() {

    document.querySelectorAll(".client-actions-menu.show").forEach(
        menu => menu.classList.remove("show")
    );

    document.querySelectorAll(".entity-card.menu-abierto").forEach(
        tarjeta => tarjeta.classList.remove("menu-abierto")
    );

}



clientesGrid.addEventListener("click", function(evento) {

    const botonMenu = evento.target.closest("[data-menu-cliente]");

    if (botonMenu) {

        const acciones = botonMenu.closest(".client-actions");
        const menu = acciones.querySelector(".client-actions-menu");
        const tarjeta = botonMenu.closest(".entity-card");

        const estabaAbierto = menu.classList.contains("show");

        cerrarMenusClientes();

        if (!estabaAbierto) {

            tarjeta.classList.add("menu-abierto");

            // Posiciona el menú según el espacio disponible.
            posicionarMenuCliente(botonMenu, menu);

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

    cerrarMenusClientes();

    if (accion === "ver") {
        abrirModalVerCliente(id);
    }

    if (accion === "editar") {
        abrirModalEditarCliente(id);
    }

    if (accion === "eliminar") {
        abrirModalEliminarCliente(id);
    }

});


document.addEventListener("click", function(evento) {

    if (!evento.target.closest(".client-actions")) {
        cerrarMenusClientes();
    }

});


/* =========================================================
   12. VISUALIZAR CLIENTE
   ========================================================= */

function abrirModalVerCliente(id) {

    const cliente = clientesActuales.find(
        item => item.id === id
    );

    if (!cliente) {

        mostrarNotificacion(
            "No se encontró el cliente seleccionado.",
            "error"
        );

        return;
    }

    document.getElementById("verClienteNombre").textContent =
        cliente.nombre || "Nombre no registrado";

    document.getElementById("verClienteRuc").textContent =
        cliente.ruc || "RUC no registrado";

    document.getElementById("verClienteEstado").textContent =
        cliente.activo ? "Activo" : "Inactivo";

    verClienteModal.show();

}


/* =========================================================
   13. NUEVO CLIENTE
   ========================================================= */

function abrirModalNuevoCliente() {

    clienteEditandoId = null;

    clienteForm.reset();

    clienteModal.show();

}


/* =========================================================
   14. EDITAR CLIENTE
   ========================================================= */

function abrirModalEditarCliente(id) {

    const cliente = clientesActuales.find(
        item => item.id === id
    );

    if (!cliente) {

        mostrarNotificacion(
            "No se encontró el cliente seleccionado.",
            "error"
        );

        return;
    }

    clienteEditandoId = cliente.id;

    document.getElementById("editarNombreCliente").value =
        cliente.nombre || "";

    document.getElementById("editarRucCliente").value =
        cliente.ruc || "";

    document.getElementById("editarEstadoCliente").value =
        String(cliente.activo);

    editarClienteModal.show();

}


/* =========================================================
   15. GUARDAR NUEVO CLIENTE
   ========================================================= */

async function guardarCliente(evento) {

    evento.preventDefault();

    const nombre = document.getElementById("nombreCliente")
        .value.trim();

    const ruc = document.getElementById("rucCliente")
        .value.trim();

    if (!nombre) {

        mostrarNotificacion(
            "Ingresa el nombre del cliente.",
            "warning"
        );

        return;
    }

    if (ruc && !/^\d{11}$/.test(ruc)) {

        mostrarNotificacion(
            "El RUC debe contener exactamente 11 dígitos.",
            "warning"
        );

        return;
    }

    const datos = {
        nombre,
        ruc: ruc || null,
        activo: true
    };

    const estadoBoton = iniciarCargaBotonCliente(
        btnGuardarCliente,
        "Guardando..."
    );

    try {

        const respuesta = await clientesApiFetch(
            CLIENTES_ENDPOINT,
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
                await obtenerErrorCliente(
                    respuesta,
                    "No se pudo registrar el cliente."
                )
            );

        }

        clienteModal.hide();
        clienteForm.reset();

        mostrarNotificacion(
            "El cliente se registró correctamente.",
            "success"
        );

        await cargarClientes();

    } catch (error) {

        console.error("Error al registrar cliente:", error);

        mostrarNotificacion(
            error.message || "No se pudo registrar el cliente.",
            "error"
        );

    } finally {

        finalizarCargaBotonCliente(
            btnGuardarCliente,
            estadoBoton
        );

    }

}


/* =========================================================
   16. ACTUALIZAR CLIENTE
   ========================================================= */

async function actualizarCliente(evento) {

    evento.preventDefault();

    if (!clienteEditandoId) {

        mostrarNotificacion(
            "No se pudo identificar el cliente.",
            "error"
        );

        return;
    }

    const nombre = document.getElementById("editarNombreCliente")
        .value.trim();

    const ruc = document.getElementById("editarRucCliente")
        .value.trim();

    const activo = document.getElementById("editarEstadoCliente")
        .value === "true";

    if (!nombre) {

        mostrarNotificacion(
            "Ingresa el nombre del cliente.",
            "warning"
        );

        return;
    }

    if (ruc && !/^\d{11}$/.test(ruc)) {

        mostrarNotificacion(
            "El RUC debe contener exactamente 11 dígitos.",
            "warning"
        );

        return;
    }

    const datos = {
        nombre,
        ruc: ruc || null,
        activo
    };

    const estadoBoton = iniciarCargaBotonCliente(
        btnActualizarCliente,
        "Actualizando..."
    );

    try {

        const respuesta = await clientesApiFetch(
            `${CLIENTES_ENDPOINT}${clienteEditandoId}`,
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
                await obtenerErrorCliente(
                    respuesta,
                    "No se pudo actualizar el cliente."
                )
            );

        }

        editarClienteModal.hide();

        clienteEditandoId = null;

        mostrarNotificacion(
            "El cliente se actualizó correctamente.",
            "success"
        );

        await cargarClientes();

    } catch (error) {

        console.error("Error al actualizar cliente:", error);

        mostrarNotificacion(
            error.message || "No se pudo actualizar el cliente.",
            "error"
        );

    } finally {

        finalizarCargaBotonCliente(
            btnActualizarCliente,
            estadoBoton
        );

    }

}


/* =========================================================
   17. PREPARAR ELIMINACIÓN
   ========================================================= */

function abrirModalEliminarCliente(id) {

    const cliente = clientesActuales.find(
        item => item.id === id
    );

    if (!cliente) {

        mostrarNotificacion(
            "No se encontró el cliente seleccionado.",
            "error"
        );

        return;
    }

    clienteEliminandoId = cliente.id;

    document.getElementById("eliminarClienteMensaje").textContent =
        `Se eliminará el cliente "${cliente.nombre}". Esta acción no se puede deshacer.`;

    eliminarClienteModal.show();

}


/* =========================================================
   18. CONFIRMAR ELIMINACIÓN
   ========================================================= */

async function confirmarEliminarCliente() {

    if (!clienteEliminandoId) {

        mostrarNotificacion(
            "No se pudo identificar el cliente.",
            "error"
        );

        return;
    }

    const estadoBoton = iniciarCargaBotonCliente(
        btnConfirmarEliminarCliente,
        "Eliminando..."
    );

    try {

        const respuesta = await clientesApiFetch(
            `${CLIENTES_ENDPOINT}${clienteEliminandoId}`,
            {
                method: "DELETE"
            }
        );

        if (!respuesta.ok) {

            throw new Error(
                await obtenerErrorCliente(
                    respuesta,
                    "No se pudo eliminar el cliente."
                )
            );

        }

        eliminarClienteModal.hide();

        clienteEliminandoId = null;

        mostrarNotificacion(
            "El cliente se eliminó correctamente.",
            "success"
        );

        await cargarClientes();

    } catch (error) {

        console.error("Error al eliminar cliente:", error);

        mostrarNotificacion(
            error.message || "No se pudo eliminar el cliente.",
            "error"
        );

    } finally {

        finalizarCargaBotonCliente(
            btnConfirmarEliminarCliente,
            estadoBoton
        );

    }

}


/* =========================================================
   19. EVENTOS GENERALES
   ========================================================= */

btnNuevoCliente.addEventListener(
    "click",
    abrirModalNuevoCliente
);

clienteForm.addEventListener(
    "submit",
    guardarCliente
);

editarClienteForm.addEventListener(
    "submit",
    actualizarCliente
);

btnConfirmarEliminarCliente.addEventListener(
    "click",
    confirmarEliminarCliente
);

buscarCliente.addEventListener(
    "input",
    renderizarClientes
);

filtroEstadoCliente.addEventListener(
    "change",
    renderizarClientes
);


/* =========================================================
   20. LIMPIAR ESTADOS DE LOS MODALES
   ========================================================= */

document.getElementById("clienteModal")
    .addEventListener("hidden.bs.modal", function() {

        clienteForm.reset();

    });


document.getElementById("editarClienteModal")
    .addEventListener("hidden.bs.modal", function() {

        editarClienteForm.reset();
        clienteEditandoId = null;

    });


document.getElementById("eliminarClienteModal")
    .addEventListener("hidden.bs.modal", function() {

        clienteEliminandoId = null;

    });


/* =========================================================
   21. INICIALIZACIÓN
   ========================================================= */

cargarClientes();
