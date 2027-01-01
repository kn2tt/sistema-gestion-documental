
window.activitiesApiFetch = async function (
    apiUrl,
    url,
    opciones = {}
) {
    const metodo = (
        opciones.method || "GET"
    ).toUpperCase();

    const metodosProtegidos = [
        "POST",
        "PUT",
        "PATCH",
        "DELETE"
    ];

    const headers = new Headers(
        opciones.headers || {}
    );

    if (metodosProtegidos.includes(metodo)) {
        const respuestaCSRF = await fetch(
            `${apiUrl}/auth/csrf`,
            {
                method: "GET",
                credentials: "include",
                cache: "no-store"
            }
        );

        if (!respuestaCSRF.ok) {
            throw new Error(
                "No se pudo obtener el token de seguridad."
            );
        }

        const datosCSRF = await respuestaCSRF.json();

        if (!datosCSRF.csrf_token) {
            throw new Error(
                "El servidor no devolvió el token CSRF."
            );
        }

        headers.set(
            "X-CSRF-Token",
            datosCSRF.csrf_token
        );
    }

    return fetch(url, {
        ...opciones,
        headers,
        credentials: "include"
    });
};
