/* =========================================
   SKELETON LOADING - SISTEMA COMPARTIDO
   ========================================= */

(function (window) {
    "use strict";

    function establecerCarga(elemento, cargando) {
        if (!elemento) return;

        elemento.setAttribute(
            "aria-busy",
            cargando ? "true" : "false"
        );
    }

    /**
     * Genera un bloque visual skeleton.
     */
    function bloqueSkeleton(clases = "") {
        return `
            <div class="skeleton-shape ${clases}"
                 aria-hidden="true"></div>
        `;
    }

    /**
     * Muestra filas skeleton dentro de un tbody.
     */
    function mostrarTabla(tbody, opciones = {}) {
        if (!tbody) return;

        const filas = opciones.filas ?? 4;
        const columnas = opciones.columnas ?? 7;

        establecerCarga(tbody, true);

        tbody.innerHTML = Array.from(
            { length: filas },
            () => `
                <tr class="skeleton-row" aria-hidden="true">
                    ${Array.from(
                        { length: columnas },
                        () => `
                            <td>
                                <div class="skeleton-cell"></div>
                            </td>
                        `
                    ).join("")}
                </tr>
            `
        ).join("");
    }

    /**
     * Tarjetas genéricas.
     * Se conserva para no afectar otros módulos.
     */
    function mostrarTarjetas(contenedor, opciones = {}) {
        if (!contenedor) return;

        const cantidad = opciones.cantidad ?? 4;

        establecerCarga(contenedor, true);

        contenedor.innerHTML = Array.from(
            { length: cantidad },
            () => `
                <div class="skeleton-catalog-card"
                     aria-hidden="true">

                    <div class="skeleton-circle"></div>

                    <div class="skeleton-catalog-content">
                        <div class="skeleton-block"></div>
                        <div class="skeleton-block"></div>
                        <div class="skeleton-block"></div>
                    </div>

                </div>
            `
        ).join("");
    }

    /**
     * Skeleton para tarjetas entity-card.
     * Utilizado por el catálogo de clientes.
     */
    function mostrarTarjetasEntidad(contenedor, opciones = {}) {
        if (!contenedor) return;

        const cantidad = opciones.cantidad ?? 4;

        establecerCarga(contenedor, true);

        contenedor.innerHTML = Array.from(
            { length: cantidad },
            () => `
                <div class="entity-card"
                     aria-hidden="true">

                    ${bloqueSkeleton(
                        "skeleton-icon-square"
                    )}

                    <div class="entity-card-content">

                        ${bloqueSkeleton(
                            "skeleton-text-title"
                        )}

                        ${bloqueSkeleton(
                            "skeleton-text"
                        )}

                        ${bloqueSkeleton(
                            "skeleton-text-short"
                        )}

                    </div>

                    <div class="client-actions">
                        ${bloqueSkeleton(
                            "skeleton-action"
                        )}
                    </div>

                </div>
            `
        ).join("");
    }

    /**
     * Skeleton para tarjetas installation-card.
     * Utilizado por tipos de actividades.
     */
    function mostrarTarjetasInstalacion(
        contenedor,
        opciones = {}
    ) {
        if (!contenedor) return;

        const cantidad = opciones.cantidad ?? 4;

        establecerCarga(contenedor, true);

        contenedor.innerHTML = Array.from(
            { length: cantidad },
            () => `
                <div class="installation-card tipo-actividad-card"
                     aria-hidden="true">

                    ${bloqueSkeleton(
                        "skeleton-icon-square"
                    )}

                    <div class="installation-card-content">

                        ${bloqueSkeleton(
                            "skeleton-text-title"
                        )}

                        ${bloqueSkeleton(
                            "skeleton-text"
                        )}

                        ${bloqueSkeleton(
                            "skeleton-text-short"
                        )}

                    </div>

                    <div class="client-actions">
                        ${bloqueSkeleton(
                            "skeleton-action"
                        )}
                    </div>

                </div>
            `
        ).join("");
    }

    /**
     * Skeleton para estructuras agrupadas por cliente.
     * Utilizado por proyectos y sites.
     *
     * Conserva:
     * - client-project-card
     * - client-project-header
     * - client-project-main
     * - client-project-actions
     * - client-project-body
     * - project-item
     */
    function mostrarTarjetasAgrupadas(
        contenedor,
        opciones = {}
    ) {
        if (!contenedor) return;

        const cantidad = opciones.cantidad ?? 4;
        const elementosInternos = opciones.elementosInternos ?? 2;

        establecerCarga(contenedor, true);

        const generarElementoInterno = () => `
            <article class="project-item"
                     aria-hidden="true">

                <div class="project-item-header">

                    <div class="project-item-main">

                        ${bloqueSkeleton(
                            "skeleton-project-icon"
                        )}

                        <div class="skeleton-project-info">

                            ${bloqueSkeleton(
                                "skeleton-text-title"
                            )}

                            ${bloqueSkeleton(
                                "skeleton-text"
                            )}

                        </div>

                    </div>

                    <div class="project-item-actions">

                        ${bloqueSkeleton(
                            "skeleton-status"
                        )}

                        ${bloqueSkeleton(
                            "skeleton-action"
                        )}

                        ${bloqueSkeleton(
                            "skeleton-action"
                        )}

                    </div>

                </div>

            </article>
        `;

        contenedor.innerHTML = Array.from(
            { length: cantidad },
            () => `
                <article class="client-project-card"
                         aria-hidden="true">

                    <div class="client-project-header">

                        <div class="client-project-main">

                            ${bloqueSkeleton(
                                "skeleton-client-icon"
                            )}

                            <div class="skeleton-project-info">

                                ${bloqueSkeleton(
                                    "skeleton-text-title"
                                )}

                                ${bloqueSkeleton(
                                    "skeleton-text"
                                )}

                            </div>

                        </div>

                        <div class="client-project-actions">

                            ${bloqueSkeleton(
                                "skeleton-status"
                            )}

                            ${bloqueSkeleton(
                                "skeleton-action-button"
                            )}

                            ${bloqueSkeleton(
                                "skeleton-action"
                            )}

                        </div>

                    </div>

                    <div class="client-project-body"
                         style="display: none;">

                        ${Array.from(
                            { length: elementosInternos },
                            generarElementoInterno
                        ).join("")}

                    </div>

                </article>
            `
        ).join("");
    }

    /**
     * Finaliza el estado de carga.
     */
    function finalizarTabla(elemento) {
        establecerCarga(elemento, false);
    }

    /**
     * API pública.
     */
    window.SkeletonUI = {
        mostrarTabla,
        mostrarTarjetas,
        mostrarTarjetasEntidad,
        mostrarTarjetasInstalacion,
        mostrarTarjetasAgrupadas,
        establecerCarga,
        finalizarTabla
    };

})(window);
