from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Request,
    Response,
    status,
)
from sqlalchemy.orm import Session

from app.core.auth import (
    get_authenticated_session,
    get_current_user,
    require_csrf,
)
from app.core.database import get_db, settings
from app.models.user import User
from app.schemas.auth import (
    CsrfResponse,
    LoginRequest,
    LoginResponse,
)
from app.schemas.user import UserResponse
from app.services.auth_service import (
    AuthService,
    AuthenticatedSession,
)
from app.services.auth_protection_service import (
    AuthenticationLockedError,
)


router = APIRouter(
    prefix="/auth",
    tags=["Autenticación"],
)


def configurar_cookie(
    response: Response,
    token: str,
    remember_me: bool = False,
) -> None:

    same_site = settings.SESSION_COOKIE_SAMESITE.lower()

    if same_site not in ("lax", "strict", "none"):
        raise RuntimeError(
            "SESSION_COOKIE_SAMESITE debe ser lax, strict o none."
        )

    if same_site == "none" and not settings.SESSION_COOKIE_SECURE:
        raise RuntimeError(
            "SameSite=None requiere SESSION_COOKIE_SECURE=True."
        )

    cookie_options = {
        "key": settings.SESSION_COOKIE_NAME,
        "value": token,
        "httponly": True,
        "secure": settings.SESSION_COOKIE_SECURE,
        "samesite": same_site,
        "path": "/",
    }

    # Solo crear una cookie persistente si el usuario
    # seleccionó la opción Recordarme.
    if remember_me:
        cookie_options["max_age"] = (
            settings.SESSION_REMEMBER_DAYS * 24 * 60 * 60
        )

    response.set_cookie(**cookie_options)


@router.post(
    "/login",
    response_model=LoginResponse,
)
def iniciar_sesion(
    data: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):

    previous_token = request.cookies.get(
        settings.SESSION_COOKIE_NAME
    )

    client_ip = (
        request.client.host
        if request.client
        else "unknown"
    )

    service = AuthService(db)

    try:
        user, session_token, csrf_token = service.login(
            correo=str(data.correo).lower(),
            password=data.password,
            client_ip=client_ip,
            previous_token=previous_token,
            remember_me=data.remember_me,
        )

    except AuthenticationLockedError as error:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail={
                "message": str(error),
                "retry_after": error.retry_after,
            },
            headers={"Retry-After": str(error.retry_after)},
        )

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(error),
        )

    configurar_cookie(
        response,
        session_token,
        remember_me=data.remember_me,
    )

    return LoginResponse(
        usuario=user,
        csrf_token=csrf_token,
    )


@router.get(
    "/me",
    response_model=UserResponse,
)
def obtener_sesion_actual(
    user: User = Depends(get_current_user),
):
    return user


@router.get(
    "/csrf",
    response_model=CsrfResponse,
)
def renovar_token_csrf(
    auth_session: AuthenticatedSession = Depends(
        get_authenticated_session
    ),
    db: Session = Depends(get_db),
):
    csrf_token = AuthService(db).rotate_csrf_token(
        auth_session
    )

    return CsrfResponse(
        csrf_token=csrf_token
    )


@router.post(
    "/logout",
    status_code=status.HTTP_204_NO_CONTENT,
)
def cerrar_sesion(
    response: Response,
    auth_session: AuthenticatedSession = Depends(
        require_csrf
    ),
    db: Session = Depends(get_db),
):

    AuthService(db).logout(auth_session)

    response.delete_cookie(
        key=settings.SESSION_COOKIE_NAME,
        path="/",
        httponly=True,
        secure=settings.SESSION_COOKIE_SECURE,
        samesite=settings.SESSION_COOKIE_SAMESITE.lower(),
    )

    response.status_code = status.HTTP_204_NO_CONTENT
    return None
