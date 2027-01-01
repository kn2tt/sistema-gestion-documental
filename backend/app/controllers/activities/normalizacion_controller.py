from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    status,
)

from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.auth import require_roles
from app.models.user import User

from app.schemas.activities.normalizacion import (
    ActivitiesRecordNormalizationResolve,
)

from app.services.activities.normalizacion_service import (
    ActivitiesRecordNormalizationService,
)


router = APIRouter(
    prefix="/actividades/normalizaciones",
    tags=["Registro de Actividades - Normalizaciones"],
)


@router.get(
    "/actividad/{actividad_id}",
    dependencies=[Depends(require_roles("administrador"))],
)
def listar_normalizaciones(
    actividad_id: int,
    db: Session = Depends(get_db),
):

    service = ActivitiesRecordNormalizationService(db)

    try:
        return service.listar_por_actividad(actividad_id)

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error),
        )


@router.post(
    "/{normalizacion_id}/resolver",
    dependencies=[Depends(require_roles("administrador"))],
)
def resolver_normalizacion(
    normalizacion_id: int,
    data: ActivitiesRecordNormalizationResolve,
    db: Session = Depends(get_db),
    administrador: User = Depends(
        require_roles("administrador")
    ),
):

    service = ActivitiesRecordNormalizationService(db)

    try:
        return service.resolver(
            normalizacion_id=normalizacion_id,
            usuario_id=administrador.id,
            datos=data,
        )

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error),
        )