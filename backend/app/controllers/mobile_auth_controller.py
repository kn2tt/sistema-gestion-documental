from fastapi import (
    APIRouter,
    Depends,
    Header,
    HTTPException,
    status,
)
from sqlalchemy.orm import Session

from app.core.auth import require_csrf
from app.core.database import get_db
from app.core.mobile_auth import get_mobile_session
from app.models.mobile_session import MobileSession
from app.schemas.mobile_auth import (
    MobileConsumeCodeRequest,
    MobileLaunchCodeRequest,
)
from app.services.auth_service import AuthenticatedSession
from app.services.mobile_auth_service import MobileAuthService


router = APIRouter(
    prefix="/auth/mobile",
    tags=["Autenticación móvil"],
)


@router.post("/launch-code")
def generar_codigo_lanzamiento(
    data: MobileLaunchCodeRequest,
    auth_session: AuthenticatedSession = Depends(require_csrf),
    db: Session = Depends(get_db),
):
    try:
        resultado = MobileAuthService(db).crear_codigo_lanzamiento(
            user_id=auth_session.user.id,
            assignment_id=data.assignment_id,
            item_id=data.item_id,
            return_url=str(data.return_url),
        )

        return {
            "code": resultado["codigo"],
            "expires_in": 120,
        }

    except PermissionError as error:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=str(error),
        )

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error),
        )


@router.post("/consume")
def consumir_codigo_lanzamiento(
    data: MobileConsumeCodeRequest,
    authorization: str | None = Header(
        default=None,
        alias="Authorization",
    ),
    db: Session = Depends(get_db),
):
    session_token = None

    if authorization:
        scheme, separator, token = authorization.partition(" ")

        if not separator or scheme.lower() != "bearer" or not token.strip():
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="El encabezado de autorización no es válido.",
            )

        session_token = token.strip()

    try:
        return MobileAuthService(db).consumir_codigo_lanzamiento(
            code=data.code,
            session_token=session_token,
        )

    except PermissionError as error:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=str(error),
        )

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error),
        )


@router.post(
    "/logout",
    status_code=status.HTTP_204_NO_CONTENT,
)
def cerrar_sesion_movil(
    mobile_session: MobileSession = Depends(get_mobile_session),
    db: Session = Depends(get_db),
):
    MobileAuthService(db).cerrar_sesion(mobile_session)

    return None
