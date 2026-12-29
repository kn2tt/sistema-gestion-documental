import base64
import json
import logging
import re
import html
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from app.core.database import settings


logger = logging.getLogger(__name__)


class MailjetService:

    URL = "https://api.mailjet.com/v3.1/send"

    @classmethod
    def enviar_confirmacion_actividad(
        cls,
        usuario,
        actividad,
    ) -> bool:

        if usuario.rol.lower() != "tecnico":
            return False

        if not usuario.correo_confirmacion_actividad:
            return False

        correo = (usuario.correo or "").strip()

        if not re.match(
            r"^[^\s@]+@[^\s@]+\.[^\s@]+$",
            correo,
        ):
            logger.warning(
                "No se envió la confirmación: correo inválido "
                "para el usuario %s.",
                usuario.id,
            )
            return False

        if not all([
            settings.MAILJET_API_KEY,
            settings.MAILJET_SECRET_KEY,
            settings.EMAIL_FROM_MAILJET,
        ]):
            logger.warning(
                "Mailjet no está configurado. "
                "No se enviará el correo de confirmación."
            )
            return False

        nombre = (
            f"{usuario.nombre} {usuario.apellido}"
        ).strip()

        nombre_html = html.escape(nombre)

        actividad_id = actividad.id

        payload = {
            "Messages": [
                {
                    "From": {
                        "Email": settings.EMAIL_FROM_MAILJET,
                        "Name": settings.EMAIL_FROM_NAME,
                    },
                    "To": [
                        {
                            "Email": correo,
                            "Name": nombre,
                        }
                    ],
                    "Subject": (
                        f"Registro de actividad #{actividad_id} recibido"
                    ),
                    "HTMLPart": f"""
                        <div style="
                            font-family: Arial, sans-serif;
                            color: #333;
                            max-width: 600px;
                            margin: auto;
                            padding: 24px;
                        ">
                            <h2 style="color: #2457a7;">
                                Registro recibido correctamente
                            </h2>

                            <p>Hola, {nombre_html}.</p>

                            <p>
                                Tu registro de actividad
                                <strong>#{actividad_id}</strong>
                                fue enviado correctamente al
                                Sistema de Gestión Documental.
                            </p>

                            <p>
                                El registro quedó pendiente de
                                revisión por parte del administrador.
                            </p>

                            <p>
                                Puedes consultar su estado desde
                                el módulo de actividades.
                            </p>

                            <hr>

                            <small>
                                Este es un mensaje automático.
                                Por favor, no respondas a este correo.
                            </small>
                        </div>
                    """,
                    "TextPart": (
                        f"Hola, {nombre}. "
                        f"Tu registro de actividad #{actividad_id} "
                        "fue recibido correctamente y quedó "
                        "pendiente de revisión."
                    ),
                }
            ]
        }

        credenciales = (
            f"{settings.MAILJET_API_KEY}:"
            f"{settings.MAILJET_SECRET_KEY}"
        ).encode("utf-8")

        autorizacion = base64.b64encode(
            credenciales
        ).decode("ascii")

        request = Request(
            cls.URL,
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Authorization": f"Basic {autorizacion}",
                "Content-Type": "application/json",
            },
            method="POST",
        )

        try:
            with urlopen(request, timeout=15) as response:
                response.read()

            logger.info(
                "Confirmación de actividad #%s enviada a usuario %s.",
                actividad_id,
                usuario.id,
            )

            return True

        except HTTPError as error:
            detalle = error.read().decode(
                "utf-8",
                errors="replace",
            )

            logger.error(
                "Mailjet rechazó el correo de actividad #%s: %s",
                actividad_id,
                detalle,
            )

        except (URLError, TimeoutError, OSError) as error:
            logger.error(
                "Error de conexión con Mailjet para actividad #%s: %s",
                actividad_id,
                error,
            )

        except Exception:
            logger.exception(
                "Error inesperado al enviar confirmación "
                "de actividad #%s.",
                actividad_id,
            )

        return False