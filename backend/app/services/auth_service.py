import hashlib
import secrets

from dataclasses import dataclass
from datetime import datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import settings
from app.models.user import User
from app.models.user_session import UserSession
from app.repositories.user_repository import UserRepository
from app.services.user_service import password_hash
from app.services.auth_protection_service import (
    AuthProtectionService,
    AuthenticationLockedError,
)


DUMMY_PASSWORD_HASH = password_hash.hash(
    "clave-ficticia-para-verificacion"
)


@dataclass
class AuthenticatedSession:
    user: User
    session: UserSession


class AuthService:

    def __init__(self, db: Session):
        self.db = db
        self.user_repository = UserRepository(db)
        self.protection_service = AuthProtectionService(db)

    @staticmethod
    def hash_token(token: str) -> str:
        return hashlib.sha256(
            token.encode("utf-8")
        ).hexdigest()

    def login(
        self,
        correo: str,
        password: str,
        client_ip: str,
        previous_token: str | None = None,
        remember_me: bool = False,
    ) -> tuple[User, str, str]:

        correo = correo.strip().lower()
        now = datetime.utcnow()

        try:
            (
                account_state,
                ip_state,
                remaining_lock,
            ) = self.protection_service.obtener_estados(
                correo,
                client_ip,
            )

            if remaining_lock > 0:
                self.db.commit()

                raise AuthenticationLockedError(
                    remaining_lock
                )

            user = self.user_repository.get_by_email(correo)

            stored_hash = (
                user.password_hash
                if user
                else DUMMY_PASSWORD_HASH
            )

            try:
                password_valid = password_hash.verify(
                    password,
                    stored_hash,
                )
            except Exception:
                password_valid = False

            if not user or not password_valid or not user.activo:

                account_lock = (
                    self.protection_service.registrar_fallo_cuenta(
                        account_state,
                        now,
                    )
                )

                ip_lock = (
                    self.protection_service.registrar_fallo_ip(
                        ip_state,
                        now,
                    )
                )

                self.db.commit()

                retry_after = max(
                    account_lock,
                    ip_lock,
                )

                if retry_after > 0:
                    raise AuthenticationLockedError(
                        retry_after
                    )

                raise ValueError(
                    "Credenciales incorrectas."
                )

            self.protection_service.resetear_cuenta(
                account_state,
                now,
            )

            if previous_token:
                previous_hash = self.hash_token(
                    previous_token
                )

                previous_session = self.db.execute(
                    select(UserSession).where(
                        UserSession.token_hash == previous_hash,
                        UserSession.revoked_at.is_(None),
                    )
                ).scalar_one_or_none()

                if previous_session:
                    previous_session.revoked_at = now

            session_token = secrets.token_urlsafe(32)
            csrf_token = secrets.token_urlsafe(32)

            # Determinar la duración de la sesión.
            if remember_me:
                session_expiration = now + timedelta(
                    days=settings.SESSION_REMEMBER_DAYS
                )
            else:
                session_expiration = now + timedelta(
                    hours=settings.SESSION_TTL_HOURS
                )

            user_session = UserSession(
                user_id=user.id,
                token_hash=self.hash_token(session_token),
                csrf_token_hash=self.hash_token(csrf_token),
                created_at=now,
                expires_at=session_expiration,
                last_activity_at=now,
            )

            self.db.add(user_session)
            self.db.commit()

            return user, session_token, csrf_token

        except Exception:
            self.db.rollback()
            raise

    def get_session(
        self,
        token: str | None,
    ) -> AuthenticatedSession | None:

        if not token:
            return None

        token_hash = self.hash_token(token)
        now = datetime.utcnow()

        user_session = self.db.execute(
            select(UserSession).where(
                UserSession.token_hash == token_hash,
                UserSession.revoked_at.is_(None),
                UserSession.expires_at > now,
            )
        ).scalar_one_or_none()

        if not user_session:
            return None

        user = self.user_repository.get_by_id(
            user_session.user_id
        )

        if not user or not user.activo:
            user_session.revoked_at = now
            self.db.commit()
            return None

        user_session.last_activity_at = now
        self.db.commit()

        return AuthenticatedSession(
            user=user,
            session=user_session,
        )

    def rotate_csrf_token(
        self,
        auth_session: AuthenticatedSession,
    ) -> str:

        csrf_token = secrets.token_urlsafe(32)

        auth_session.session.csrf_token_hash = (
            self.hash_token(csrf_token)
        )

        self.db.commit()

        return csrf_token

    def verify_csrf_token(
        self,
        auth_session: AuthenticatedSession,
        csrf_token: str | None,
    ) -> bool:

        if not csrf_token:
            return False

        received_hash = self.hash_token(csrf_token)

        return secrets.compare_digest(
            received_hash,
            auth_session.session.csrf_token_hash,
        )

    def logout(
        self,
        auth_session: AuthenticatedSession,
    ) -> None:

        auth_session.session.revoked_at = datetime.utcnow()
        self.db.commit()
