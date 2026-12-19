from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.auth import require_admin

from app.schemas.activities.tipo_actividad import (
    ActivitiesTypeCreate,
    ActivitiesTypeResponse,
    ActivitiesTypeUpdate,
)

from app.services.activities.tipo_actividad_service import (
    ActivitiesTypeService,
)


router = APIRouter(
    prefix="/actividades/tipos",
    tags=["Registro de Actividades - Tipos de actividades"]
)


@router.get(
    "/",
    response_model=list[ActivitiesTypeResponse],
    dependencies=[Depends(require_admin)]
)
def listar_tipos_actividad(db: Session = Depends(get_db)):

    service = ActivitiesTypeService(db)
    return service.get_all()


@router.get(
    "/activos",
    response_model=list[ActivitiesTypeResponse]
)
def listar_tipos_actividad_activos(db: Session = Depends(get_db)):

    service = ActivitiesTypeService(db)
    return service.get_active()


@router.get(
    "/{tipo_id}",
    response_model=ActivitiesTypeResponse,
    dependencies=[Depends(require_admin)]
)
def obtener_tipo_actividad(
    tipo_id: int,
    db: Session = Depends(get_db)
):

    service = ActivitiesTypeService(db)
    tipo = service.get_by_id(tipo_id)

    if not tipo:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="El tipo de actividad no existe."
        )

    return tipo


@router.post(
    "/",
    response_model=ActivitiesTypeResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_admin)]
)
def crear_tipo_actividad(
    data: ActivitiesTypeCreate,
    db: Session = Depends(get_db)
):

    service = ActivitiesTypeService(db)

    try:
        return service.create(data)

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error)
        )


@router.put(
    "/{tipo_id}",
    response_model=ActivitiesTypeResponse,
    dependencies=[Depends(require_admin)]
)
def actualizar_tipo_actividad(
    tipo_id: int,
    data: ActivitiesTypeUpdate,
    db: Session = Depends(get_db)
):

    service = ActivitiesTypeService(db)

    try:
        return service.update(tipo_id, data)

    except ValueError as error:

        codigo = (
            status.HTTP_404_NOT_FOUND
            if str(error) == "El tipo de actividad no existe."
            else status.HTTP_400_BAD_REQUEST
        )

        raise HTTPException(
            status_code=codigo,
            detail=str(error)
        )


@router.delete(
    "/{tipo_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_admin)]
)
def eliminar_tipo_actividad(
    tipo_id: int,
    db: Session = Depends(get_db)
):

    service = ActivitiesTypeService(db)

    try:
        service.delete(tipo_id)

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error)
        )

    return None