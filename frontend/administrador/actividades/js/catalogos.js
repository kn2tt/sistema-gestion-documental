
/* =========================================================
   REGISTRO DE ACTIVIDADES
   CONFIGURACIÓN - NAVEGACIÓN DE CATÁLOGOS
   ========================================================= */

document.addEventListener("DOMContentLoaded", function () {

    const tabs = document.querySelectorAll(".configuration-tab");
    const panels = document.querySelectorAll(".configuration-panel");

    const resumenes = {
        personal: document.getElementById("resumenPersonal"),
        clientes: document.getElementById("resumenClientes"),
        proyectos: document.getElementById("resumenProyectos"),
        sites: document.getElementById("resumenSites"),
        "tipos-actividades": document.getElementById("resumenTiposActividades"),
        equipos: document.getElementById("resumenEquipos"),
        materiales: document.getElementById("resumenMateriales")
    };

    tabs.forEach(function (tab) {

        tab.addEventListener("click", function () {

            const target = tab.dataset.tab;

            tabs.forEach(function (item) {
                item.classList.remove("active");
                item.setAttribute("aria-selected", "false");
            });

            panels.forEach(function (panel) {
                panel.classList.remove("active");
            });

            tab.classList.add("active");
            tab.setAttribute("aria-selected", "true");

            const selectedPanel = document.getElementById(
                "panel-" + target
            );

            if (selectedPanel) {
                selectedPanel.classList.add("active");
            }

            Object.entries(resumenes).forEach(function ([key, elemento]) {

                if (elemento) {
                    elemento.classList.toggle(
                        "d-none",
                        target !== key
                    );
                }

            });

        });

    });

});
