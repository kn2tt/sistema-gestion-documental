/* =========================================================
   REGISTRO DE ACTIVIDADES
   CONFIGURACIÓN - PROYECTOS
   ========================================================= */


/* =========================================================
   1. CONFIGURACIÓN GENERAL
   ========================================================= */

const PROYECTOS_API_URL = "http://127.0.0.1:8000";

const PROYECTOS_ENDPOINT =
    `${PROYECTOS_API_URL}/actividades/proyectos/`;

const CLIENTES_PROYECTOS_ENDPOINT =
    `${PROYECTOS_API_URL}/actividades/clientes/`;


/* =========================================================
   2. VARIABLES
   ========================================================= */

let proyectosActuales = [];
let clientesProyectos = [];

let proyectoEditandoId = null;
let proyectoPendienteCambioEstado = null;


/* =========================================================
   3. ELEMENTOS DEL DOM
   ========================================================= */

const proyectosPorCliente = document.getElementById(
    "proyectosPorCliente"
);

const proyectoForm = document.getElementById(
    "proyectoForm"
);

const btnNuevoProyecto = document.getElementById(
    "btnNuevoProyecto"
);

const btnGuardarProyecto = document.getElementById(
    "btnGuardarProyecto"
);

const btnConfirmarCambioEstadoProyecto = document.getElementById(
    "btnConfirmarCambioEstadoProyecto"
);

const proyectoModal = bootstrap.Modal.getOrCreateInstance(
    document.getElementById("proyectoModal")
);

const cambiarEstadoProyectoModal =
    bootstrap.Modal.getOrCreateInstance(
        document.getElementById("cambiarEstadoProyectoModal")
    );


/* =========================================================
   4. PETICIONES AL BACKEND
   ========================================================= */

async function proyectosApiFetch(url, opciones = {}) {

    return fetch(url, {
        ...opciones,
        credentials: "include"
    });

}


/* =========================================================
   5. UTILIDADES
   ========================================================= */

function escaparHTMLProyecto(valor) {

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


async function obtenerErrorProyecto(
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


function iniciarCargaBotonProyecto(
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


function finalizarCargaBotonProyecto(
    boton,
    estadoOriginal
) {

    if (!boton || !estadoOriginal) {
        return;
    }

    boton.innerHTML = estadoOriginal.contenido;
    boton.disabled = estadoOriginal.deshabilitado;

}


function obtenerNombreClienteProyecto(clienteId) {

    const cliente = clientesProyectos.find(
        item => String(item.id) === String(clienteId)
    );

    return cliente
        ? cliente.nombre
        : "Cliente no encontrado";

}


/* =========================================================
   6. CARGAR CLIENTES Y PROYECTOS
   ========================================================= */

async function cargarProyectos() {

    proyectosPorCliente.innerHTML = `
        <div class="text-center py-4 text-muted">
            <span
                class="spinner-border spinner-border-sm me-2"
                role="status"
                aria-hidden="true">
            </span>
            Cargando proyectos...
        </div>
    `;

    try {

        const [respuestaClientes, respuestaProyectos] =
            await Promise.all([

                proyectosApiFetch(
                    CLIENTES_PROYECTOS_ENDPOINT
                ),

                proyectosApiFetch(
                    PROYECTOS_ENDPOINT
                )

            ]);

        if (!respuestaClientes.ok) {

            throw new Error(
                await obtenerErrorProyecto(
                    respuestaClientes,
                    "No se pudieron cargar los clientes."
                )
            );

        }

        if (!respuestaProyectos.ok) {

            throw new Error(
                await obtenerErrorProyecto(
                    respuestaProyectos,
                    "No se pudieron cargar los proyectos."
                )
            );

        }

        clientesProyectos = await respuestaClientes.json();
        proyectosActuales = await respuestaProyectos.json();

        actualizarResumenProyectos();
        renderizarProyectos();

    } catch (error) {

        console.error(
            "Error al cargar proyectos:",
            error
        );

        proyectosPorCliente.innerHTML = `
            <div class="text-center py-4 text-muted">
                No se pudo cargar el catálogo de proyectos.
            </div>
        `;

        mostrarNotificacion(
            error.message || "No se pudieron consultar los proyectos.",
            "error"
        );

    }

}


/* =========================================================
   7. ACTUALIZAR RESUMEN
   ========================================================= */

function actualizarResumenProyectos() {

    const total = proyectosActuales.length;

    const activos = proyectosActuales.filter(
        proyecto => proyecto.estado === "activo"
    ).length;

    const inactivos = total - activos;

    document.getElementById("totalProyectos").textContent =
        total;

    document.getElementById("proyectosActivos").textContent =
        activos;

    document.getElementById("proyectosInactivos").textContent =
        inactivos;

}


/* =========================================================
   8. MOSTRAR PROYECTOS AGRUPADOS POR CLIENTE
   ========================================================= */

function renderizarProyectos() {

    proyectosPorCliente.innerHTML = "";

    if (clientesProyectos.length === 0) {

        proyectosPorCliente.innerHTML = `
            <div class="text-center py-4 text-muted">
                <i class="bi bi-building me-2"></i>
                Primero debes registrar clientes para poder asociar proyectos.
            </div>
        `;

        return;
    }

    clientesProyectos.forEach(function (cliente) {

        const proyectosCliente = proyectosActuales.filter(
            proyecto =>
                String(proyecto.cliente_id) === String(cliente.id)
        );

        /* TARJETA DEL CLIENTE */

        const tarjeta = document.createElement("article");

        tarjeta.className = "client-project-card";
        tarjeta.dataset.clientId = cliente.id;


        /* CABECERA */

        const cabecera = document.createElement("div");

        cabecera.className = "client-project-header";


        const principal = document.createElement("div");

        principal.className = "client-project-main";


        const icono = document.createElement("div");

        icono.className = "client-project-icon";
        icono.innerHTML = '<i class="bi bi-building"></i>';


        const informacion = document.createElement("div");


        const nombre = document.createElement("strong");

        nombre.textContent = cliente.nombre;


        const detalle = document.createElement("span");

        detalle.textContent =
            `${proyectosCliente.length} ${
                proyectosCliente.length === 1
                    ? "proyecto registrado"
                    : "proyectos registrados"
            }`;


        informacion.append(nombre, detalle);

        principal.append(icono, informacion);


        /* ACCIONES */

        const acciones = document.createElement("div");

        acciones.className = "client-project-actions";

        /* ESTADO DEL CLIENTE */

        const estadoCliente = document.createElement("span");

        estadoCliente.className = cliente.activo
            ? "status-badge success"
            : "status-badge neutral";

        estadoCliente.textContent = cliente.activo
            ? "Activo"
            : "Inactivo";

        /* BOTÓN NUEVO PROYECTO */

        const botonNuevoProyecto = document.createElement("button");

        botonNuevoProyecto.type = "button";

        botonNuevoProyecto.className =
            "btn btn-outline-primary btn-sm";

        botonNuevoProyecto.dataset.accion = "nuevo-proyecto";
        botonNuevoProyecto.dataset.clientId = cliente.id;

        botonNuevoProyecto.innerHTML =
            '<i class="bi bi-plus-lg"></i> Proyecto';

        /* BOTÓN DESPLEGAR */

        const botonToggle = document.createElement("button");

        botonToggle.type = "button";
        botonToggle.className = "btn-icon client-toggle";
        botonToggle.title = "Mostrar proyectos";

        botonToggle.setAttribute("aria-label", "Mostrar proyectos");
        botonToggle.setAttribute("aria-expanded", "false");

        botonToggle.innerHTML =
            '<i class="bi bi-chevron-down"></i>';

        /* ORDEN ORIGINAL DE GESTIÓN DOCUMENTAL */

        acciones.append(
            estadoCliente,
            botonNuevoProyecto,
            botonToggle
        );

        cabecera.append(principal, acciones);


        /* CUERPO DESPLEGABLE */

        const cuerpo = document.createElement("div");

        cuerpo.className = "client-project-body";
        cuerpo.style.display = "none";


        if (proyectosCliente.length === 0) {

            const mensaje = document.createElement("div");

            mensaje.className = "text-muted";
            mensaje.style.fontSize = "12px";
            mensaje.style.padding = "14px";

            mensaje.textContent =
                "Este cliente todavía no tiene proyectos registrados.";

            cuerpo.appendChild(mensaje);

        } else {

            proyectosCliente.forEach(function (proyecto) {

                const elemento = document.createElement("article");

                elemento.className = "project-item";
                elemento.dataset.projectId = proyecto.id;


                /* CABECERA DEL PROYECTO */

                const cabeceraProyecto =
                    document.createElement("div");

                cabeceraProyecto.className = "project-item-header";


                const principalProyecto =
                    document.createElement("div");

                principalProyecto.className = "project-item-main";


                const iconoProyecto =
                    document.createElement("div");

                iconoProyecto.className = "project-item-icon";
                iconoProyecto.innerHTML =
                    '<i class="bi bi-folder2"></i>';


                const informacionProyecto =
                    document.createElement("div");


                const nombreProyecto =
                    document.createElement("strong");

                nombreProyecto.textContent = proyecto.nombre;


                const detalleProyecto =
                    document.createElement("span");

                const fechas = [];

                if (proyecto.fecha_inicio) {
                    fechas.push(
                        `Inicio: ${proyecto.fecha_inicio}`
                    );
                }

                if (proyecto.fecha_fin) {
                    fechas.push(
                        `Fin: ${proyecto.fecha_fin}`
                    );
                }

                detalleProyecto.textContent =
                    fechas.length > 0
                        ? fechas.join(" · ")
                        : "Sin fechas establecidas";


                informacionProyecto.append(
                    nombreProyecto,
                    detalleProyecto
                );

                principalProyecto.append(
                    iconoProyecto,
                    informacionProyecto
                );


                /* ACCIONES DEL PROYECTO */

                const accionesProyecto =
                    document.createElement("div");

                accionesProyecto.className = "project-item-actions";

                /* ESTADO DEL PROYECTO */

                const estadoProyecto =
                    document.createElement("span");

                estadoProyecto.className =
                    proyecto.estado === "activo"
                        ? "status-badge success"
                        : "status-badge neutral";

                estadoProyecto.textContent =
                    proyecto.estado === "activo"
                        ? "Activo"
                        : "Inactivo";

                /* BOTÓN EDITAR */

                const botonEditar =
                    document.createElement("button");

                botonEditar.type = "button";
                botonEditar.className = "table-action";
                botonEditar.title = "Editar proyecto";

                botonEditar.setAttribute(
                    "aria-label",
                    "Editar proyecto"
                );

                botonEditar.dataset.accion = "editar";
                botonEditar.dataset.id = proyecto.id;

                botonEditar.innerHTML =
                    '<i class="bi bi-pencil"></i>';

                /* BOTÓN CAMBIAR ESTADO */

                const botonEstado =
                    document.createElement("button");

                botonEstado.type = "button";
                botonEstado.className = "table-action";

                const activar = proyecto.estado !== "activo";

                botonEstado.title = activar
                    ? "Activar proyecto"
                    : "Desactivar proyecto";

                botonEstado.setAttribute(
                    "aria-label",
                    botonEstado.title
                );

                botonEstado.dataset.accion = "estado";
                botonEstado.dataset.id = proyecto.id;

                botonEstado.innerHTML = activar
                    ? '<i class="bi bi-toggle-off"></i>'
                    : '<i class="bi bi-toggle-on"></i>';

                accionesProyecto.append(
                    estadoProyecto,
                    botonEditar,
                    botonEstado
                );


                cabeceraProyecto.append(
                    principalProyecto,
                    accionesProyecto
                );

                elemento.appendChild(cabeceraProyecto);

                cuerpo.appendChild(elemento);

            });

        }

        tarjeta.append(cabecera, cuerpo);

        proyectosPorCliente.appendChild(tarjeta);

    });

}


/* =========================================================
   9. ABRIR MODAL NUEVO PROYECTO
   ========================================================= */

function abrirModalNuevoProyecto(clienteId = null) {

    proyectoEditandoId = null;

    proyectoForm.reset();

    const selector = document.getElementById(
        "clienteProyecto"
    );

    cargarOpcionesClientesProyecto(clienteId || "");

    // Si se abrió desde una tarjeta, bloquear el cliente.
    selector.disabled = clienteId !== null;

    document.getElementById(
        "proyectoModalLabel"
    ).textContent = "Nuevo proyecto";

    btnGuardarProyecto.innerHTML = `
        <i class="bi bi-check-lg"></i>
        Guardar proyecto
    `;

    proyectoModal.show();

}


/* =========================================================
   10. CARGAR OPCIONES DE CLIENTES
   ========================================================= */

function cargarOpcionesClientesProyecto(clienteSeleccionado = "") {

    const selector = document.getElementById(
        "clienteProyecto"
    );

    selector.innerHTML = `
        <option value="">Selecciona un cliente</option>
    `;

    clientesProyectos
        .filter(cliente => cliente.activo)
        .forEach(function (cliente) {

            const opcion = document.createElement("option");

            opcion.value = cliente.id;
            opcion.textContent = cliente.nombre;

            if (
                String(cliente.id) === String(clienteSeleccionado)
            ) {
                opcion.selected = true;
            }

            selector.appendChild(opcion);

        });

}


/* =========================================================
   11. EDITAR PROYECTO
   ========================================================= */

function abrirModalEditarProyecto(id) {

    const proyecto = proyectosActuales.find(
        item => item.id === id
    );

    if (!proyecto) {

        mostrarNotificacion(
            "No se encontró el proyecto seleccionado.",
            "error"
        );

        return;
    }

    proyectoEditandoId = proyecto.id;

    proyectoForm.reset();

    cargarOpcionesClientesProyecto(proyecto.cliente_id);

    document.getElementById("proyectoModalLabel").textContent =
        "Editar proyecto";

    document.getElementById("nombreProyecto").value =
        proyecto.nombre || "";

    document.getElementById("descripcionProyecto").value =
        proyecto.descripcion || "";

    document.getElementById("fechaInicioProyecto").value =
        proyecto.fecha_inicio || "";

    document.getElementById("fechaFinProyecto").value =
        proyecto.fecha_fin || "";

    btnGuardarProyecto.innerHTML = `
        <i class="bi bi-check-lg"></i>
        Guardar cambios
    `;

    proyectoModal.show();

}


/* =========================================================
   12. GUARDAR PROYECTO
   ========================================================= */

async function guardarProyecto(evento) {

    evento.preventDefault();

    const clienteId = document.getElementById(
        "clienteProyecto"
    ).value;

    const nombre = document.getElementById(
        "nombreProyecto"
    ).value.trim();

    const descripcion = document.getElementById(
        "descripcionProyecto"
    ).value.trim();

    const fechaInicio = document.getElementById(
        "fechaInicioProyecto"
    ).value;

    const fechaFin = document.getElementById(
        "fechaFinProyecto"
    ).value;


    if (!clienteId) {

        mostrarNotificacion(
            "Selecciona un cliente para el proyecto.",
            "warning"
        );

        return;
    }

    if (!nombre) {

        mostrarNotificacion(
            "Ingresa el nombre del proyecto.",
            "warning"
        );

        return;
    }

    if (
        fechaInicio &&
        fechaFin &&
        fechaFin < fechaInicio
    ) {

        mostrarNotificacion(
            "La fecha de finalización no puede ser anterior a la fecha de inicio.",
            "warning"
        );

        return;
    }


    const editando = proyectoEditandoId !== null;

    const datos = {
        cliente_id: Number(clienteId),
        nombre,
        descripcion: descripcion || null,
        fecha_inicio: fechaInicio || null,
        fecha_fin: fechaFin || null
    };

    if (!editando) {
        datos.estado = "activo";
    }


    const url = editando
        ? `${PROYECTOS_ENDPOINT}${proyectoEditandoId}`
        : PROYECTOS_ENDPOINT;

    const metodo = editando ? "PUT" : "POST";


    const estadoBoton = iniciarCargaBotonProyecto(
        btnGuardarProyecto,
        editando ? "Actualizando..." : "Guardando..."
    );


    try {

        const respuesta = await proyectosApiFetch(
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
                await obtenerErrorProyecto(
                    respuesta,
                    "No se pudo guardar el proyecto."
                )
            );

        }


        proyectoModal.hide();

        proyectoForm.reset();

        proyectoEditandoId = null;


        mostrarNotificacion(
            editando
                ? "El proyecto se actualizó correctamente."
                : "El proyecto se registró correctamente.",
            "success"
        );

        await cargarProyectos();

    } catch (error) {

        console.error(
            "Error al guardar proyecto:",
            error
        );

        mostrarNotificacion(
            error.message || "No se pudo guardar el proyecto.",
            "error"
        );

    } finally {

        finalizarCargaBotonProyecto(
            btnGuardarProyecto,
            estadoBoton
        );

    }

}


/* =========================================================
   13. PREPARAR CAMBIO DE ESTADO
   ========================================================= */

function abrirConfirmacionCambioEstadoProyecto(id) {

    const proyecto = proyectosActuales.find(
        item => item.id === id
    );

    if (!proyecto) {

        mostrarNotificacion(
            "No se encontró el proyecto seleccionado.",
            "error"
        );

        return;
    }

    proyectoPendienteCambioEstado = proyecto;

    const activar = proyecto.estado !== "activo";

    document.getElementById(
        "cambiarEstadoProyectoModalLabel"
    ).textContent = activar
        ? "Activar proyecto"
        : "Desactivar proyecto";

    document.getElementById(
        "cambiarEstadoProyectoNombre"
    ).textContent = activar
        ? `¿Deseas activar el proyecto ${proyecto.nombre}?`
        : `¿Deseas desactivar el proyecto ${proyecto.nombre}?`;

    document.getElementById(
        "cambiarEstadoProyectoMensaje"
    ).textContent = activar
        ? "El proyecto volverá a estar disponible para utilizarse en el Registro de Actividades."
        : "El proyecto dejará de estar disponible para nuevos registros. Sus datos se conservarán.";

    document.getElementById(
        "cambiarEstadoProyectoIcono"
    ).className = activar
        ? "bi bi-check-circle"
        : "bi bi-exclamation-triangle";

    btnConfirmarCambioEstadoProyecto.innerHTML = `
        <i class="bi bi-check-lg"></i>
        ${activar ? "Confirmar activación" : "Confirmar desactivación"}
    `;

    cambiarEstadoProyectoModal.show();

}


/* =========================================================
   14. CONFIRMAR CAMBIO DE ESTADO
   ========================================================= */

async function confirmarCambioEstadoProyecto() {

    if (!proyectoPendienteCambioEstado) {

        mostrarNotificacion(
            "No se pudo identificar el proyecto seleccionado.",
            "error"
        );

        return;
    }

    const proyecto = proyectoPendienteCambioEstado;

    const nuevoEstado =
        proyecto.estado !== "activo"
            ? "activo"
            : "inactivo";


    const estadoBoton = iniciarCargaBotonProyecto(
        btnConfirmarCambioEstadoProyecto,
        "Actualizando..."
    );


    try {

        const respuesta = await proyectosApiFetch(
            `${PROYECTOS_ENDPOINT}${proyecto.id}`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    estado: nuevoEstado
                })
            }
        );

        if (!respuesta.ok) {

            throw new Error(
                await obtenerErrorProyecto(
                    respuesta,
                    "No se pudo actualizar el estado del proyecto."
                )
            );

        }

        cambiarEstadoProyectoModal.hide();

        proyectoPendienteCambioEstado = null;


        mostrarNotificacion(
            nuevoEstado === "activo"
                ? "El proyecto fue activado correctamente."
                : "El proyecto fue desactivado correctamente.",
            "success"
        );

        await cargarProyectos();

    } catch (error) {

        console.error(
            "Error al cambiar el estado del proyecto:",
            error
        );

        mostrarNotificacion(
            error.message || "No se pudo actualizar el estado del proyecto.",
            "error"
        );

    } finally {

        finalizarCargaBotonProyecto(
            btnConfirmarCambioEstadoProyecto,
            estadoBoton
        );

    }

}


/* =========================================================
   15. EVENTOS DE LAS TARJETAS
   ========================================================= */

proyectosPorCliente.addEventListener(
    "click",
    function (evento) {

        /* NUEVO PROYECTO DESDE CLIENTE */

        const botonNuevo = evento.target.closest(
            'button[data-accion="nuevo-proyecto"]'
        );

        if (botonNuevo) {

            const clienteId = Number(
                botonNuevo.dataset.clientId
            );

            abrirModalNuevoProyecto(clienteId);

            return;

        }

        /* DESPLEGAR CLIENTE */

        const botonToggle = evento.target.closest(
            ".client-toggle"
        );

        if (botonToggle) {

            const tarjeta = botonToggle.closest(
                ".client-project-card"
            );

            if (!tarjeta) {
                return;
            }

            const cuerpo = tarjeta.querySelector(
                ".client-project-body"
            );

            const icono = botonToggle.querySelector("i");

            if (!cuerpo) {
                return;
            }

            const estaOculto =
                cuerpo.style.display === "none";

            if (estaOculto) {

                cuerpo.style.display = "";

                botonToggle.title = "Ocultar proyectos";
                botonToggle.setAttribute(
                    "aria-label",
                    "Ocultar proyectos"
                );
                botonToggle.setAttribute(
                    "aria-expanded",
                    "true"
                );

                if (icono) {
                    icono.className = "bi bi-chevron-up";
                }

            } else {

                cuerpo.style.display = "none";

                botonToggle.title = "Mostrar proyectos";
                botonToggle.setAttribute(
                    "aria-label",
                    "Mostrar proyectos"
                );
                botonToggle.setAttribute(
                    "aria-expanded",
                    "false"
                );

                if (icono) {
                    icono.className = "bi bi-chevron-down";
                }

            }

            return;

        }


        /* ACCIONES DE PROYECTOS */

        const botonAccion = evento.target.closest(
            "button[data-accion]"
        );

        if (!botonAccion) {
            return;
        }

        const id = Number(botonAccion.dataset.id);

        if (botonAccion.dataset.accion === "editar") {
            abrirModalEditarProyecto(id);
        }

        if (botonAccion.dataset.accion === "estado") {
            abrirConfirmacionCambioEstadoProyecto(id);
        }

    }
);


/* =========================================================
   16. EVENTOS GENERALES
   ========================================================= */

btnNuevoProyecto.addEventListener(
    "click",
    abrirModalNuevoProyecto
);

proyectoForm.addEventListener(
    "submit",
    guardarProyecto
);

btnConfirmarCambioEstadoProyecto.addEventListener(
    "click",
    confirmarCambioEstadoProyecto
);


/* LIMPIAR MODALES */

document.getElementById("proyectoModal")
    .addEventListener("hidden.bs.modal", function () {

        proyectoForm.reset();

        proyectoEditandoId = null;

        document.getElementById(
            "clienteProyecto"
        ).disabled = false;

    });

document.getElementById("cambiarEstadoProyectoModal")
    .addEventListener("hidden.bs.modal", function () {

        proyectoPendienteCambioEstado = null;

    });


/* =========================================================
   17. INICIALIZACIÓN
   ========================================================= */

cargarProyectos();
