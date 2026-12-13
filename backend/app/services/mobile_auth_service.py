import hashlib
import secrets

from datetime import datetime, timedelta
from urllib.parse import urlparse

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.mobile_session import MobileSession
from app.models.mobile_launch_code import MobileLaunchCode
from app.models.user import User
from app.services.evidence_service import EvidenceService


class MobileAuthService:

    INACTIVITY_HOURS = 7
    MAX_SESSION_HOURS = 12
    LAUNCH_CODE_MINUTES = 2

    ALLOWED_RETURN_HOST = "qdt-gestion-documental.netlify.app"

    def __init__(self, db: Session):
        self.db = db
        self.evidence_service = EvidenceService(db)

    @staticmethod
    def hash_token(token: str) -> str:
        return hashlib.sha256(
            token.encode("utf-8")
        ).hexdigest()

    # =====================================================
    # VALIDAR URL DE RETORNO
    # =====================================================

    def _validar_return_url(self, return_url: str) -> str:

        url = str(return_url or "").strip()
        parsed = urlparse(url)

        if (
            parsed.scheme != "https"
            or parsed.netloc != self.ALLOWED_RETURN_HOST
            or parsed.hostname != self.ALLOWED_RETURN_HOST
            or parsed.username is not None
            or parsed.password is not None
            or parsed.port is not None
        ):
            raise ValueError(
                "La dirección de retorno no está permitida."
            )

        if not parsed.path.startswith("/"):
            raise ValueError(
                "La ruta de retorno no es válida."
            )

        return url

    # =====================================================
    # VALIDAR CONTEXTO DE CAPTURA
    # =====================================================

    def _validar_contexto(
        self,
        user_id: int,
        assignment_id: int,
        item_id: int,
    ):

        user = self.db.get(User, user_id)

        if user is None or not user.activo:
            raise PermissionError(
                "El usuario no existe o está inactivo."
            )

        if user.rol.strip().lower() != "tecnico":
            raise PermissionError(
                "Solo los técnicos pueden utilizar la captura móvil."
            )

        assignment = (
            self.evidence_service._validar_asignacion_tecnico(
                assignment_id,
                user_id,
            )
        )

        self.evidence_service._validar_edicion_tecnico(
            assignment
        )

        checklist = (
            self.evidence_service._validar_checklist_publicado(
                assignment_id
            )
        )

        item = (
            self.evidence_service._validar_item_checklist(
                item_id,
                checklist.id,
            )
        )

        self.evidence_service._validar_requisito(
            item.requisito_fotografico_id,
            assignment.tipo_documento_id,
        )

        return {
            "usuario": user,
            "asignacion": assignment,
            "checklist": checklist,
            "item": item,
        }

    # =====================================================
    # GENERAR CÓDIGO DE LANZAMIENTO
    # =====================================================

    def crear_codigo_lanzamiento(
        self,
        user_id: int,
        assignment_id: int,
        item_id: int,
        return_url: str,
    ):

        now = datetime.utcnow()

        return_url = self._validar_return_url(
            return_url
        )

        self._validar_contexto(
            user_id,
            assignment_id,
            item_id,
        )

        code = secrets.token_urlsafe(32)

        launch_code = MobileLaunchCode(
            user_id=user_id,
            assignment_id=assignment_id,
            item_id=item_id,
            code_hash=self.hash_token(code),
            return_url=return_url,
            created_at=now,
            expires_at=now + timedelta(
                minutes=self.LAUNCH_CODE_MINUTES
            ),
        )

        try:
            self.db.add(launch_code)
            self.db.commit()

        except Exception:
            self.db.rollback()
            raise

        return {
            "codigo": code,
            "expira_en": launch_code.expires_at,
            "asignacion_id": assignment_id,
            "item_id": item_id,
            "return_url": return_url,
        }

    # =====================================================
    # VALIDAR SESIÓN MÓVIL
    # =====================================================

    def obtener_sesion(
        self,
        token: str | None,
        actualizar_actividad: bool = True,
    ):

        if not token:
            return None

        now = datetime.utcnow()
        token_hash = self.hash_token(token)

        mobile_session = self.db.execute(
            select(MobileSession).where(
                MobileSession.token_hash == token_hash,
                MobileSession.revoked_at.is_(None),
            )
        ).scalar_one_or_none()

        if mobile_session is None:
            return None

        if (
            mobile_session.expires_at <= now
            or mobile_session.max_expires_at <= now
            or (
                mobile_session.last_activity_at
                + timedelta(hours=self.INACTIVITY_HOURS)
            ) <= now
        ):
            mobile_session.revoked_at = now
            self.db.commit()
            return None

        user = self.db.get(
            User,
            mobile_session.user_id,
        )

        if user is None or not user.activo:
            mobile_session.revoked_at = now
            self.db.commit()
            return None

        if actualizar_actividad:
            nueva_expiracion = min(
                now + timedelta(hours=self.INACTIVITY_HOURS),
                mobile_session.max_expires_at,
            )

            mobile_session.last_activity_at = now
            mobile_session.expires_at = nueva_expiracion

            self.db.commit()

        return {
            "usuario": user,
            "sesion": mobile_session,
        }

    # =====================================================
    # CONSUMIR CÓDIGO DE LANZAMIENTO
    # =====================================================

    def consumir_codigo_lanzamiento(
        self,
        code: str,
        session_token: str | None = None,
    ):

        now = datetime.utcnow()

        if not code:
            raise ValueError(
                "El código de lanzamiento es obligatorio."
            )

        code_hash = self.hash_token(code)

        try:
            launch_code = self.db.execute(
                select(MobileLaunchCode)
                .where(
                    MobileLaunchCode.code_hash == code_hash,
                    MobileLaunchCode.consumed_at.is_(None),
                    MobileLaunchCode.expires_at > now,
                )
                .with_for_update()
            ).scalar_one_or_none()

            if launch_code is None:
                raise ValueError(
                    "El código de lanzamiento no es válido, "
                    "ya fue utilizado o ha expirado."
                )

            contexto = self._validar_contexto(
                launch_code.user_id,
                launch_code.assignment_id,
                launch_code.item_id,
            )

            authenticated = self.obtener_sesion(
                session_token,
                actualizar_actividad=False,
            )

            mobile_session = None
            new_session_token = None

            if authenticated:
                if (
                    authenticated["usuario"].id
                    != launch_code.user_id
                ):
                    raise PermissionError(
                        "El código pertenece a otro usuario."
                    )

                mobile_session = authenticated["sesion"]

            else:
                new_session_token = secrets.token_urlsafe(32)

                max_expires_at = now + timedelta(
                    hours=self.MAX_SESSION_HOURS
                )

                mobile_session = MobileSession(
                    user_id=launch_code.user_id,
                    token_hash=self.hash_token(
                        new_session_token
                    ),
                    created_at=now,
                    last_activity_at=now,
                    expires_at=min(
                        now + timedelta(
                            hours=self.INACTIVITY_HOURS
                        ),
                        max_expires_at,
                    ),
                    max_expires_at=max_expires_at,
                )

                self.db.add(mobile_session)

            launch_code.consumed_at = now

            if authenticated:
                mobile_session.last_activity_at = now
                mobile_session.expires_at = min(
                    now + timedelta(
                        hours=self.INACTIVITY_HOURS
                    ),
                    mobile_session.max_expires_at,
                )

            self.db.commit()

            return {
                "token_sesion": new_session_token,
                "usuario": {
                    "id": contexto["usuario"].id,
                    "nombre": contexto["usuario"].nombre,
                    "apellido": contexto["usuario"].apellido,
                },
                "contexto": {
                    "asignacion_id": launch_code.assignment_id,
                    "item_id": launch_code.item_id,
                    "titulo_item": contexto["item"].titulo,
                    "return_url": launch_code.return_url,
                },
                "expira_en": mobile_session.expires_at,
                "expira_definitivamente_en": (
                    mobile_session.max_expires_at
                ),
            }

        except Exception:
            self.db.rollback()
            raise

    # =====================================================
    # CERRAR SESIÓN MÓVIL
    # =====================================================

    def cerrar_sesion(self, mobile_session: MobileSession):

        mobile_session.revoked_at = datetime.utcnow()

        try:
            self.db.commit()

        except Exception:
            self.db.rollback()
            raise
