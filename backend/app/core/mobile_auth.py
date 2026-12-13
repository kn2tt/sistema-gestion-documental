from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.mobile_session import MobileSession
from app.models.user import User
from app.services.mobile_auth_service import MobileAuthService


bearer_scheme = HTTPBearer(auto_error=False)


def get_mobile_session(
    credentials: HTTPAuthorizationCredentials | None = Depends(
        bearer_scheme
    ),
    db: Session = Depends(get_db),
) -> MobileSession:

    if not credentials or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Se requiere una sesión móvil válida.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    mobile_session = MobileAuthService(db).obtener_sesion(
        credentials.credentials,
        actualizar_actividad=True,
    )

    if not mobile_session:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="La sesión móvil no es válida o ha expirado.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return mobile_session


def get_mobile_current_user(
    mobile_session: MobileSession = Depends(get_mobile_session),
    db: Session = Depends(get_db),
) -> User:

    user = db.get(User, mobile_session.user_id)

    if not user or not user.activo:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="El usuario no está disponible.",
        )

    if user.rol.strip().lower() != "tecnico":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Esta sesión no tiene permisos de técnico.",
        )

    return user
