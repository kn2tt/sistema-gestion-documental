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
let clientePendienteCambioEstado = null;


/* =========================================================
   3. ELEMENTOS DEL DOM
   ========================================================= */

const clienteForm = document.getElementById("clienteForm");

const clientesTablaBody = document.getElementById(
    "clientesTablaBody"
);

const buscarCliente = document.getElementById(
    "buscarCliente"
);

const filtroEstadoCliente = document.getElementById(
    "filtroEstadoCliente"
);

const btnNuevoCliente = document.getElementById(
    "btnNuevoCliente"
);

const btnGuardarCliente = document.getElementById(
    "btnGuardarCliente"
);

const btnConfirmarCambioEstadoCliente = document.getElementById(
    "btnConfirmarCambioEstadoCliente"
);

const clienteModal = bootstrap.Modal.getOrCreateInstance(
    document.getElementById("clienteModal")
);

const cambiarEstadoClienteModal =
    bootstrap.Modal.getOrCreateInstance(
        document.getElementById("cambiarEstadoClienteModal")
    );


/* =========================================================
   4. PETICIONES AL BACKEND
   ========================================================= */

async function clientesApiFetch(url, opciones = {}) {

    return fetch(url, {
        ...opciones,
        credentials: "include"
    });

}


/* =========================================================
   5. UTILIDADES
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


async function obtenerErrorCliente(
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


function iniciarCargaBotonCliente(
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


function finalizarCargaBotonCliente(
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
   6. CARGAR CLIENTES
   ========================================================= */

async function cargarClientes() {

    clientesTablaBody.innerHTML = `
        <tr>
            <td colspan="4" class="text-center py-4">
                <span
                    class="spinner-border spinner-border-sm me-2"
                    role="status"
                    aria-hidden="true">
                </span>
                Cargando clientes...
            </td>
        </tr>
    `;

    try {

        const respuesta = await clientesApiFetch(
            CLIENTES_ENDPOINT
        );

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

        console.error(
            "Error al cargar clientes:",
            error
        );

        clientesTablaBody.innerHTML = `
            <tr>
                <td colspan="4" class="text-center py-4 text-muted">
                    No se pudo cargar el catálogo de clientes.
                </td>
            </tr>
        `;

        mostrarNotificacion(
            error.message || "No se pudieron consultar los clientes.",
            "error"
        );

    }

}


/* =========================================================
   7. ACTUALIZAR RESUMEN
   ========================================================= */

function actualizarResumenClientes() {

    const total = clientesActuales.length;

    const activos = clientesActuales.filter(
        cliente => cliente.activo
    ).length;

    const inactivos = total - activos;

    document.getElementById("totalClientes").textContent =
        total;

    document.getElementById("clientesActivos").textContent =
        activos;

    document.getElementById("clientesInactivos").textContent =
        inactivos;

}


/* =========================================================
   8. FILTRAR CLIENTES
   ========================================================= */

function obtenerClientesFiltrados() {

    const busqueda = buscarCliente.value
        .trim()
        .toLocaleLowerCase("es");

    const estado = filtroEstadoCliente.value;

    return clientesActuales.filter(cliente => {

        const nombre = (
            cliente.nombre || ""
        ).toLocaleLowerCase("es");

        const ruc = (
            cliente.ruc || ""
        ).toLocaleLowerCase("es");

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
   9. MOSTRAR CLIENTES
   ========================================================= */

function renderizarClientes() {

    const registros = obtenerClientesFiltrados();

    document.getElementById("contadorClientes").textContent =
        `${registros.length} ${
            registros.length === 1 ? "registro" : "registros"
        }`;

    if (registros.length === 0) {

        clientesTablaBody.innerHTML = `
            <tr>
                <td colspan="4" class="text-center py-4 text-muted">
                    <i class="bi bi-building me-2"></i>
                    No se encontraron registros de clientes.
                </td>
            </tr>
        `;

        return;
    }

    clientesTablaBody.innerHTML = registros.map(cliente => {

        const nombre = escaparHTMLCliente(cliente.nombre);

        const ruc = cliente.ruc
            ? escaparHTMLCliente(cliente.ruc)
            : "No registrado";

        const estadoHTML = cliente.activo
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

        const accionEstado = cliente.activo
            ? "Desactivar"
            : "Activar";

        const iconoEstado = cliente.activo
            ? "bi-toggle-on"
            : "bi-toggle-off";

        return `
            <tr>

                <td>
                    <div class="table-user">
                        <div class="table-avatar">
                            <i class="bi bi-building"></i>
                        </div>

                        <div>
                            <strong>${nombre}</strong>
                            <span>ID: ${cliente.id}</span>
                        </div>
                    </div>
                </td>

                <td>${ruc}</td>

                <td>${estadoHTML}</td>

                <td>
                    <div class="personal-actions">

                        <button
                            type="button"
                            class="table-action"
                            title="Editar cliente"
                            aria-label="Editar cliente"
                            data-accion="editar"
                            data-id="${cliente.id}"
                        >
                            <i class="bi bi-pencil"></i>
                        </button>

                        <button
                            type="button"
                            class="table-action"
                            title="${accionEstado}"
                            aria-label="${accionEstado}"
                            data-accion="estado"
                            data-id="${cliente.id}"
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
   10. NUEVO CLIENTE
   ========================================================= */

function abrirModalNuevoCliente() {

    clienteEditandoId = null;

    clienteForm.reset();

    document.getElementById(
        "clienteModalLabel"
    ).textContent = "Nuevo cliente";

    btnGuardarCliente.innerHTML = `
        <i class="bi bi-check-lg"></i>
        Guardar cliente
    `;

    clienteModal.show();

}


/* =========================================================
   11. EDITAR CLIENTE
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

    document.getElementById(
        "clienteModalLabel"
    ).textContent = "Editar cliente";

    document.getElementById("nombreCliente").value =
        cliente.nombre;

    document.getElementById("rucCliente").value =
        cliente.ruc || "";

    btnGuardarCliente.innerHTML = `
        <i class="bi bi-check-lg"></i>
        Guardar cambios
    `;

    clienteModal.show();

}


/* =========================================================
   12. GUARDAR CLIENTE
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

    const editando = clienteEditandoId !== null;

    const datos = {
        nombre,
        ruc: ruc || null
    };

    if (!editando) {
        datos.activo = true;
    }

    const url = editando
        ? `${CLIENTES_ENDPOINT}${clienteEditandoId}`
        : CLIENTES_ENDPOINT;

    const metodo = editando ? "PUT" : "POST";

    const estadoBoton = iniciarCargaBotonCliente(
        btnGuardarCliente,
        editando ? "Actualizando..." : "Guardando..."
    );

    try {

        const respuesta = await clientesApiFetch(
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
                await obtenerErrorCliente(
                    respuesta,
                    "No se pudo guardar el cliente."
                )
            );

        }

        clienteModal.hide();
        clienteForm.reset();
        clienteEditandoId = null;

        mostrarNotificacion(
            editando
                ? "El cliente se actualizó correctamente."
                : "El cliente se registró correctamente.",
            "success"
        );

        await cargarClientes();

    } catch (error) {

        console.error(
            "Error al guardar cliente:",
            error
        );

        mostrarNotificacion(
            error.message || "No se pudo guardar el cliente.",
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
   13. PREPARAR CAMBIO DE ESTADO
   ========================================================= */

function abrirConfirmacionCambioEstadoCliente(id) {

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

    clientePendienteCambioEstado = cliente;

    const activar = !cliente.activo;

    document.getElementById(
        "cambiarEstadoClienteModalLabel"
    ).textContent = activar
        ? "Activar cliente"
        : "Desactivar cliente";

    document.getElementById(
        "cambiarEstadoClienteNombre"
    ).textContent = activar
        ? `¿Deseas activar a ${cliente.nombre}?`
        : `¿Deseas desactivar a ${cliente.nombre}?`;

    document.getElementById(
        "cambiarEstadoClienteMensaje"
    ).textContent = activar
        ? "El cliente volverá a estar disponible para utilizarse en el Registro de Actividades."
        : "El cliente dejará de estar disponible para nuevos registros. Sus datos se conservarán.";

    document.getElementById(
        "cambiarEstadoClienteIcono"
    ).className = activar
        ? "bi bi-check-circle"
        : "bi bi-exclamation-triangle";

    btnConfirmarCambioEstadoCliente.innerHTML = `
        <i class="bi bi-check-lg"></i>
        ${activar ? "Confirmar activación" : "Confirmar desactivación"}
    `;

    cambiarEstadoClienteModal.show();

}


/* =========================================================
   14. CONFIRMAR CAMBIO DE ESTADO
   ========================================================= */

async function confirmarCambioEstadoCliente() {

    if (!clientePendienteCambioEstado) {

        mostrarNotificacion(
            "No se pudo identificar el cliente seleccionado.",
            "error"
        );

        return;
    }

    const cliente = clientePendienteCambioEstado;
    const nuevoEstado = !cliente.activo;

    const estadoBoton = iniciarCargaBotonCliente(
        btnConfirmarCambioEstadoCliente,
        "Actualizando..."
    );

    try {

        const respuesta = await clientesApiFetch(
            `${CLIENTES_ENDPOINT}${cliente.id}`,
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
                await obtenerErrorCliente(
                    respuesta,
                    "No se pudo actualizar el estado del cliente."
                )
            );

        }

        cambiarEstadoClienteModal.hide();
        clientePendienteCambioEstado = null;

        mostrarNotificacion(
            nuevoEstado
                ? "El cliente fue activado correctamente."
                : "El cliente fue desactivado correctamente.",
            "success"
        );

        await cargarClientes();

    } catch (error) {

        console.error(
            "Error al cambiar el estado del cliente:",
            error
        );

        mostrarNotificacion(
            error.message || "No se pudo actualizar el estado del cliente.",
            "error"
        );

    } finally {

        finalizarCargaBotonCliente(
            btnConfirmarCambioEstadoCliente,
            estadoBoton
        );

    }

}


/* =========================================================
   15. EVENTOS DE LA TABLA
   ========================================================= */

clientesTablaBody.addEventListener(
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
            abrirModalEditarCliente(id);
        }

        if (accion === "estado") {
            abrirConfirmacionCambioEstadoCliente(id);
        }

    }
);


/* =========================================================
   16. EVENTOS GENERALES
   ========================================================= */

btnNuevoCliente.addEventListener(
    "click",
    abrirModalNuevoCliente
);

clienteForm.addEventListener(
    "submit",
    guardarCliente
);

btnConfirmarCambioEstadoCliente.addEventListener(
    "click",
    confirmarCambioEstadoCliente
);

buscarCliente.addEventListener(
    "input",
    renderizarClientes
);

filtroEstadoCliente.addEventListener(
    "change",
    renderizarClientes
);


/* LIMPIAR ESTADO AL CERRAR LOS MODALES */

document.getElementById("clienteModal")
    .addEventListener("hidden.bs.modal", function () {

        clienteForm.reset();
        clienteEditandoId = null;

    });

document.getElementById("cambiarEstadoClienteModal")
    .addEventListener("hidden.bs.modal", function () {

        clientePendienteCambioEstado = null;

    });


/* =========================================================
   17. INICIALIZACIÓN
   ========================================================= */

cargarClientes();