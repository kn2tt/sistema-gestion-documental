/* =========================================================
   REGISTRO DE ACTIVIDADES
   CONFIGURACIÓN - NAVEGACIÓN DE CATÁLOGOS
   ========================================================= */

document.addEventListener("DOMContentLoaded", function () {

    const tabs = document.querySelectorAll(".configuration-tab");
    const panels = document.querySelectorAll(".configuration-panel");

    const resumenPersonal = document.getElementById("resumenPersonal");
    const resumenClientes = document.getElementById("resumenClientes");

    tabs.forEach(function (tab) {

        tab.addEventListener("click", function () {

            const target = tab.dataset.tab;

            // Actualizar pestañas
            tabs.forEach(function (item) {
                item.classList.remove("active");
                item.setAttribute("aria-selected", "false");
            });

            // Actualizar paneles
            panels.forEach(function (panel) {
                panel.classList.remove("active");
            });

            tab.classList.add("active");
            tab.setAttribute("aria-selected", "true");

            const selectedPanel = document.getElementById("panel-" + target);

            if (selectedPanel) {
                selectedPanel.classList.add("active");
            }

            // Mostrar el resumen correspondiente
            if (resumenPersonal) {
                resumenPersonal.classList.toggle("d-none", target !== "personal");
            }

            if (resumenClientes) {
                resumenClientes.classList.toggle("d-none", target !== "clientes");
            }

        });

    });

});
