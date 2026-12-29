(() => {
    try {
        const temaGuardado = localStorage.getItem("qdt_tema");

        if (temaGuardado === "oscuro" || temaGuardado === "claro") {
            document.documentElement.dataset.theme = temaGuardado;
        }
    } catch (error) {
        console.warn("No se pudo recuperar el tema guardado.", error);
    }
})();
