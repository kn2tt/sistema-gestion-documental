function marcarCamposObligatorios() {
    const campos = document.querySelectorAll(
        'input[required]:not([type="hidden"]), select[required], textarea[required]'
    );

    campos.forEach((campo) => {
        let etiqueta = null;

        // Buscar la etiqueta asociada mediante el atributo for.
        if (campo.id) {
            etiqueta = document.querySelector(
                `label[for="${campo.id}"]`
            );
        }

        // Si no tiene asociación mediante for, buscar una etiqueta
        // que lo contenga o que esté inmediatamente antes.
        if (!etiqueta) {
            etiqueta = campo.closest("label");

            if (
                !etiqueta &&
                campo.previousElementSibling?.tagName === "LABEL"
            ) {
                etiqueta = campo.previousElementSibling;
            }
        }

        if (!etiqueta) return;

        // Evitar que el asterisco se agregue más de una vez.
        if (etiqueta.querySelector(".required-field-indicator")) {
            return;
        }

        const indicador = document.createElement("span");

        indicador.className = "required-field-indicator";
        indicador.textContent = "*";
        indicador.setAttribute("aria-hidden", "true");

        indicador.style.color = "#dc2626";
        indicador.style.fontWeight = "700";
        indicador.style.marginLeft = "3px";

        etiqueta.appendChild(indicador);
    });
}

// Marcar los campos que ya existen.
marcarCamposObligatorios();

// Detectar campos agregados dinámicamente o cambios en required.
const observadorCamposObligatorios = new MutationObserver(() => {
    marcarCamposObligatorios();
});

observadorCamposObligatorios.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["required", "id", "for"]
});
