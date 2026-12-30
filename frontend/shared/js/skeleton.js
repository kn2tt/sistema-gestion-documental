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
     * Muestra tarjetas skeleton para catálogos en cuadrícula.
     */
    function mostrarTarjetas(contenedor, opciones = {}) {
        if (!contenedor) return;

        const cantidad = opciones.cantidad ?? 4;

        establecerCarga(contenedor, true);

        contenedor.innerHTML = Array.from(
            { length: cantidad },
            () => `
                <div class="skeleton-catalog-card" aria-hidden="true">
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
     * Finaliza el estado de carga.
     */
    function finalizarTabla(tbody) {
        establecerCarga(tbody, false);
    }

    window.SkeletonUI = {
        mostrarTabla,
        mostrarTarjetas,
        establecerCarga,
        finalizarTabla
    };

})(window);
