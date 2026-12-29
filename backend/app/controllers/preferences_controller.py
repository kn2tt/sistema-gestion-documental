from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    status,
)
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.user import UserPreferencesUpdate


router = APIRouter(
    prefix="/preferencias",
    tags=["Preferencias personales"],
)


@router.get("/")
def obtener_preferencias(
    usuario: User = Depends(get_current_user),
):
    return {
        "tema": usuario.tema or "claro",
        "correo_confirmacion_actividad": (
            usuario.correo_confirmacion_actividad
            if usuario.rol.lower() == "tecnico"
            else None
        ),
    }


@router.patch("/")
def actualizar_preferencias(
    data: UserPreferencesUpdate,
    db: Session = Depends(get_db),
    usuario: User = Depends(get_current_user),
):
    cambios = data.model_dump(exclude_unset=True)

    if "tema" in cambios:
        usuario.tema = cambios["tema"]

    if "correo_confirmacion_actividad" in cambios:
        if usuario.rol.lower() != "tecnico":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    "Esta preferencia solo está disponible "
                    "para usuarios técnicos."
                ),
            )

        usuario.correo_confirmacion_actividad = (
            cambios["correo_confirmacion_actividad"]
        )

    db.commit()
    db.refresh(usuario)

    return {
        "mensaje": "Preferencias actualizadas correctamente.",
        "tema": usuario.tema,
        "correo_confirmacion_actividad": (
            usuario.correo_confirmacion_actividad
            if usuario.rol.lower() == "tecnico"
            else None
        ),
    }
