/* =========================================================
   REGISTRO DE ACTIVIDADES
   CONFIGURACIÓN - SITES
   ========================================================= */


/* =========================================================
   1. CONFIGURACIÓN GENERAL
   ========================================================= */

const SITES_API_URL = "http://127.0.0.1:8000";

const SITES_ENDPOINT =
    `${SITES_API_URL}/actividades/sites/`;

const CLIENTES_SITES_ENDPOINT =
    `${SITES_API_URL}/actividades/clientes/`;


/* =========================================================
   2. VARIABLES
   ========================================================= */

let sitesActuales = [];
let clientesSites = [];

let siteEditandoId = null;
let sitePendienteEliminacionId = null;


/* =========================================================
   3. ELEMENTOS DEL DOM
   ========================================================= */

const sitesPorCliente = document.getElementById(
    "sitesPorCliente"
);

const siteForm = document.getElementById(
    "siteForm"
);

const btnNuevoSite = document.getElementById(
    "btnNuevoSite"
);

const btnGuardarSite = document.getElementById(
    "btnGuardarSite"
);

const siteModal = bootstrap.Modal.getOrCreateInstance(
    document.getElementById("siteModal")
);

const btnConfirmarEliminarSite = document.getElementById(
    "btnConfirmarEliminarSite"
);

const eliminarSiteModal = bootstrap.Modal.getOrCreateInstance(
    document.getElementById("eliminarSiteModal")
);


/* =========================================================
   4. PETICIONES AL BACKEND
   ========================================================= */

async function sitesApiFetch(url, opciones = {}) {
    return window.activitiesApiFetch(
        SITES_API_URL,
        url,
        opciones
    );
}


/* =========================================================
   5. UTILIDADES
   ========================================================= */

function obtenerErrorSite(respuesta, mensajePorDefecto) {

    return respuesta.json()
        .then(resultado => {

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

        })
        .catch(() => mensajePorDefecto);

}


function iniciarCargaBotonSite(boton, texto = "Procesando...") {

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


function finalizarCargaBotonSite(boton, estadoOriginal) {

    if (!boton || !estadoOriginal) {
        return;
    }

    boton.innerHTML = estadoOriginal.contenido;
    boton.disabled = estadoOriginal.deshabilitado;

}


/* =========================================================
   6. CARGAR CLIENTES Y SITES
   ========================================================= */

async function cargarSites() {

    sitesPorCliente.innerHTML = `
        <div class="text-center py-4 text-muted">
            <span
                class="spinner-border spinner-border-sm me-2"
                role="status"
                aria-hidden="true">
            </span>
            Cargando sites...
        </div>
    `;

    try {

        const [respuestaClientes, respuestaSites] =
            await Promise.all([

                sitesApiFetch(CLIENTES_SITES_ENDPOINT),

                sitesApiFetch(SITES_ENDPOINT)

            ]);

        if (!respuestaClientes.ok) {
            throw new Error(
                await obtenerErrorSite(
                    respuestaClientes,
                    "No se pudieron cargar los clientes."
                )
            );
        }

        if (!respuestaSites.ok) {
            throw new Error(
                await obtenerErrorSite(
                    respuestaSites,
                    "No se pudieron cargar los sites."
                )
            );
        }

        clientesSites = await respuestaClientes.json();
        sitesActuales = await respuestaSites.json();

        actualizarResumenSites();
        renderizarSites();

    } catch (error) {

        console.error("Error al cargar sites:", error);

        sitesPorCliente.innerHTML = `
            <div class="text-center py-4 text-muted">
                No se pudo cargar el catálogo de sites.
            </div>
        `;

        mostrarNotificacion(
            error.message || "No se pudieron consultar los sites.",
            "error"
        );

    }

}


/* =========================================================
   7. ACTUALIZAR RESUMEN
   ========================================================= */

function actualizarResumenSites() {

    const total = sitesActuales.length;

    const activos = sitesActuales.filter(
        site => site.estado === "activo"
    ).length;

    const inactivos = total - activos;

    document.getElementById("totalSites").textContent = total;
    document.getElementById("sitesActivos").textContent = activos;
    document.getElementById("sitesInactivos").textContent = inactivos;

}


/* =========================================================
   8. MOSTRAR SITES AGRUPADOS POR CLIENTE
   ========================================================= */

function renderizarSites() {

    sitesPorCliente.innerHTML = "";

    if (clientesSites.length === 0) {

        sitesPorCliente.innerHTML = `
            <div class="text-center py-4 text-muted">
                <i class="bi bi-building me-2"></i>
                Primero debes registrar clientes para poder asociar sites.
            </div>
        `;

        return;
    }

    clientesSites.forEach(function (cliente) {

        const sitesCliente = sitesActuales.filter(
            site =>
                String(site.cliente_id) === String(cliente.id)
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
            `${sitesCliente.length} ${
                sitesCliente.length === 1
                    ? "site registrado"
                    : "sites registrados"
            }`;


        informacion.append(nombre, detalle);
        principal.append(icono, informacion);


        /* ACCIONES */

        const acciones = document.createElement("div");

        acciones.className = "client-project-actions";


        const estadoCliente = document.createElement("span");

        estadoCliente.className = cliente.activo
            ? "status-badge success"
            : "status-badge neutral";

        estadoCliente.textContent = cliente.activo
            ? "Activo"
            : "Inactivo";


        const botonNuevoSite = document.createElement("button");

        botonNuevoSite.type = "button";
        botonNuevoSite.className =
            "btn btn-outline-primary btn-sm";

        botonNuevoSite.dataset.accion = "nuevo-site";
        botonNuevoSite.dataset.clientId = cliente.id;

        botonNuevoSite.disabled = !cliente.activo;

        botonNuevoSite.innerHTML =
            '<i class="bi bi-plus-lg"></i> Site';


        const botonToggle = document.createElement("button");

        botonToggle.type = "button";
        botonToggle.className = "btn-icon client-toggle";
        botonToggle.title = "Mostrar sites";

        botonToggle.setAttribute("aria-label", "Mostrar sites");
        botonToggle.setAttribute("aria-expanded", "false");

        botonToggle.innerHTML =
            '<i class="bi bi-chevron-down"></i>';


        acciones.append(
            estadoCliente,
            botonNuevoSite,
            botonToggle
        );

        cabecera.append(principal, acciones);


        /* CUERPO DESPLEGABLE */

        const cuerpo = document.createElement("div");

        cuerpo.className = "client-project-body";
        cuerpo.style.display = "none";


        if (sitesCliente.length === 0) {

            const mensaje = document.createElement("div");

            mensaje.className = "text-muted";
            mensaje.style.fontSize = "12px";
            mensaje.style.padding = "14px";

            mensaje.textContent =
                "Este cliente todavía no tiene sites registrados.";

            cuerpo.appendChild(mensaje);

        } else {

            sitesCliente.forEach(function (site) {

                const elemento = document.createElement("article");

                elemento.className = "project-item";
                elemento.dataset.siteId = site.id;


                /* CABECERA DEL SITE */

                const cabeceraSite = document.createElement("div");

                cabeceraSite.className = "project-item-header";


                const principalSite = document.createElement("div");

                principalSite.className = "project-item-main";


                const iconoSite = document.createElement("div");

                iconoSite.className = "project-item-icon";
                iconoSite.innerHTML =
                    '<i class="bi bi-geo-alt"></i>';


                const informacionSite = document.createElement("div");


                const nombreSite = document.createElement("strong");

                nombreSite.textContent = site.nombre;


                const detalleSite = document.createElement("span");

                detalleSite.textContent = `Código: ${site.codigo}`;


                informacionSite.append(
                    nombreSite,
                    detalleSite
                );

                principalSite.append(
                    iconoSite,
                    informacionSite
                );


                /* ACCIONES DEL SITE */

                const accionesSite = document.createElement("div");

                accionesSite.className = "project-item-actions";


                const estadoSite = document.createElement("span");

                estadoSite.className =
                    site.estado === "activo"
                        ? "status-badge success"
                        : "status-badge neutral";

                estadoSite.textContent =
                    site.estado === "activo"
                        ? "Activo"
                        : "Inactivo";


                const botonEditar = document.createElement("button");

                botonEditar.type = "button";
                botonEditar.className = "table-action";
                botonEditar.title = "Editar site";

                botonEditar.setAttribute(
                    "aria-label",
                    "Editar site"
                );

                botonEditar.dataset.accion = "editar";
                botonEditar.dataset.id = site.id;

                botonEditar.innerHTML =
                    '<i class="bi bi-pencil"></i>';


                const botonEliminar = document.createElement("button");

                botonEliminar.type = "button";
                botonEliminar.className = "table-action";
                botonEliminar.title = "Eliminar site";

                botonEliminar.setAttribute(
                    "aria-label",
                    "Eliminar site"
                );

                botonEliminar.dataset.accion = "eliminar";
                botonEliminar.dataset.id = site.id;

                botonEliminar.innerHTML =
                    '<i class="bi bi-trash3"></i>';


                accionesSite.append(
                    estadoSite,
                    botonEditar,
                    botonEliminar
                );

                cabeceraSite.append(
                    principalSite,
                    accionesSite
                );

                elemento.appendChild(cabeceraSite);
                cuerpo.appendChild(elemento);

            });

        }

        tarjeta.append(cabecera, cuerpo);
        sitesPorCliente.appendChild(tarjeta);

    });

}


/* =========================================================
   9. CARGAR OPCIONES DE CLIENTES
   ========================================================= */

function cargarOpcionesClientesSite(clienteSeleccionado = "") {

    const selector = document.getElementById("clienteSite");

    selector.innerHTML = `
        <option value="">Selecciona un cliente</option>
    `;

    clientesSites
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
   10. ABRIR MODAL NUEVO SITE
   ========================================================= */

function abrirModalNuevoSite(clienteId = null) {

    siteEditandoId = null;

    siteForm.reset();

    document.getElementById(
        "contenedorEstadoSite"
    ).style.display = "none";

    const selector = document.getElementById("clienteSite");

    cargarOpcionesClientesSite(clienteId || "");

    selector.disabled = clienteId !== null;

    document.getElementById("siteModalLabel").textContent =
        "Nuevo site";

    btnGuardarSite.innerHTML = `
        <i class="bi bi-check-lg"></i>
        Guardar site
    `;

    siteModal.show();

}


/* =========================================================
   11. EDITAR SITE
   ========================================================= */

function abrirModalEditarSite(id) {

    const site = sitesActuales.find(
        item => Number(item.id) === Number(id)
    );

    if (!site) {

        mostrarNotificacion(
            "No se encontró el site seleccionado.",
            "error"
        );

        return;
    }

    const cliente = clientesSites.find(
        item => Number(item.id) === Number(site.cliente_id)
    );

    if (!cliente || !cliente.activo) {

        mostrarNotificacion(
            "No se puede editar un site asociado a un cliente inactivo.",
            "warning"
        );

        return;
    }

    siteEditandoId = site.id;

    siteForm.reset();

    cargarOpcionesClientesSite(site.cliente_id);

    document.getElementById("siteModalLabel").textContent =
        "Editar site";

    document.getElementById("codigoSite").value =
        site.codigo || "";

    document.getElementById("nombreSite").value =
        site.nombre || "";

    document.getElementById(
        "contenedorEstadoSite"
    ).style.display = "";

    document.getElementById("estadoSite").value =
        site.estado || "activo";

    btnGuardarSite.innerHTML = `
        <i class="bi bi-check-lg"></i>
        Guardar cambios
    `;

    siteModal.show();

}


/* =========================================================
   12. GUARDAR SITE
   ========================================================= */

async function guardarSite(evento) {

    evento.preventDefault();

    const clienteId = document.getElementById(
        "clienteSite"
    ).value;

    const codigo = document.getElementById(
        "codigoSite"
    ).value.trim();

    const nombre = document.getElementById(
        "nombreSite"
    ).value.trim();


    if (!clienteId) {

        mostrarNotificacion(
            "Selecciona un cliente para el site.",
            "warning"
        );

        return;
    }

    if (!codigo) {

        mostrarNotificacion(
            "Ingresa el código del site.",
            "warning"
        );

        return;
    }

    if (!nombre) {

        mostrarNotificacion(
            "Ingresa el nombre del site.",
            "warning"
        );

        return;
    }


    const editando = siteEditandoId !== null;

    const datos = {
        cliente_id: Number(clienteId),
        codigo,
        nombre,
        estado: editando
            ? document.getElementById("estadoSite").value
            : "activo"
    };


    const url = editando
        ? `${SITES_ENDPOINT}${siteEditandoId}`
        : SITES_ENDPOINT;

    const metodo = editando ? "PUT" : "POST";


    const estadoBoton = iniciarCargaBotonSite(
        btnGuardarSite,
        editando ? "Actualizando..." : "Guardando..."
    );


    try {

        const respuesta = await sitesApiFetch(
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
                await obtenerErrorSite(
                    respuesta,
                    "No se pudo guardar el site."
                )
            );

        }


        siteModal.hide();

        siteForm.reset();

        siteEditandoId = null;


        mostrarNotificacion(
            editando
                ? "El site se actualizó correctamente."
                : "El site se registró correctamente.",
            "success"
        );

        await cargarSites();

    } catch (error) {

        console.error("Error al guardar site:", error);

        mostrarNotificacion(
            error.message || "No se pudo guardar el site.",
            "error"
        );

    } finally {

        finalizarCargaBotonSite(
            btnGuardarSite,
            estadoBoton
        );

    }

}


/* =========================================================
   13. PREPARAR ELIMINACIÓN
   ========================================================= */

function abrirConfirmacionEliminarSite(id) {

    const site = sitesActuales.find(
        item => Number(item.id) === Number(id)
    );

    if (!site) {

        mostrarNotificacion(
            "No se encontró el site seleccionado.",
            "error"
        );

        return;
    }

    sitePendienteEliminacionId = site.id;

    document.getElementById(
        "eliminarSiteMensaje"
    ).textContent =
        `Se eliminará el site "${site.nombre}" (${site.codigo}). Esta acción no se puede deshacer.`;

    eliminarSiteModal.show();

}


/* =========================================================
   14. CONFIRMAR ELIMINACIÓN
   ========================================================= */

async function confirmarEliminarSite() {

    if (sitePendienteEliminacionId === null) {

        mostrarNotificacion(
            "No se pudo identificar el site seleccionado.",
            "error"
        );

        return;
    }

    const estadoBoton = iniciarCargaBotonSite(
        btnConfirmarEliminarSite,
        "Eliminando..."
    );

    try {

        const respuesta = await sitesApiFetch(
            `${SITES_ENDPOINT}${sitePendienteEliminacionId}`,
            {
                method: "DELETE"
            }
        );

        if (!respuesta.ok) {

            throw new Error(
                await obtenerErrorSite(
                    respuesta,
                    "No se pudo eliminar el site."
                )
            );

        }

        eliminarSiteModal.hide();

        sitePendienteEliminacionId = null;

        mostrarNotificacion(
            "El site se eliminó correctamente.",
            "success"
        );

        await cargarSites();

    } catch (error) {

        console.error("Error al eliminar site:", error);

        mostrarNotificacion(
            error.message || "No se pudo eliminar el site.",
            "error"
        );

    } finally {

        finalizarCargaBotonSite(
            btnConfirmarEliminarSite,
            estadoBoton
        );

    }

}


/* =========================================================
   15. EVENTOS DE LAS TARJETAS
   ========================================================= */

sitesPorCliente.addEventListener(
    "click",
    function (evento) {

        /* NUEVO SITE DESDE CLIENTE */

        const botonNuevo = evento.target.closest(
            'button[data-accion="nuevo-site"]'
        );

        if (botonNuevo) {

            if (botonNuevo.disabled) {
                return;
            }

            const clienteId = Number(
                botonNuevo.dataset.clientId
            );

            abrirModalNuevoSite(clienteId);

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

                botonToggle.title = "Ocultar sites";
                botonToggle.setAttribute(
                    "aria-label",
                    "Ocultar sites"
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

                botonToggle.title = "Mostrar sites";
                botonToggle.setAttribute(
                    "aria-label",
                    "Mostrar sites"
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


        /* ACCIONES DE LOS SITES */

        const botonAccion = evento.target.closest(
            "button[data-accion]"
        );

        if (!botonAccion) {
            return;
        }

        const id = Number(botonAccion.dataset.id);

        if (botonAccion.dataset.accion === "editar") {
            abrirModalEditarSite(id);
        }

        if (botonAccion.dataset.accion === "eliminar") {
            abrirConfirmacionEliminarSite(id);
        }

    }
);


/* =========================================================
   16. EVENTOS GENERALES
   ========================================================= */

btnNuevoSite.addEventListener(
    "click",
    function () {
        abrirModalNuevoSite();
    }
);

siteForm.addEventListener(
    "submit",
    guardarSite
);

btnConfirmarEliminarSite.addEventListener(
    "click",
    confirmarEliminarSite
);


/* LIMPIAR MODALES */

document.getElementById("siteModal")
    .addEventListener("hidden.bs.modal", function () {

        siteForm.reset();

        siteEditandoId = null;

        document.getElementById(
            "clienteSite"
        ).disabled = false;

        document.getElementById(
            "contenedorEstadoSite"
        ).style.display = "none";

    });


document.getElementById("eliminarSiteModal")
    .addEventListener("hidden.bs.modal", function () {

        sitePendienteEliminacionId = null;

    });


/* =========================================================
   17. INICIALIZACIÓN
   ========================================================= */

cargarSites();
