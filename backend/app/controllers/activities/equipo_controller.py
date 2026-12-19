from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.auth import require_admin

from app.schemas.activities.equipo import (
    ActivitiesEquipmentCreate,
    ActivitiesEquipmentResponse,
    ActivitiesEquipmentUpdate,
)

from app.services.activities.equipo_service import (
    ActivitiesEquipmentService,
)


router = APIRouter(
    prefix="/actividades/equipos",
    tags=["Registro de Actividades - Equipos"]
)


@router.get(
    "/",
    response_model=list[ActivitiesEquipmentResponse],
    dependencies=[Depends(require_admin)]
)
def listar_equipos(db: Session = Depends(get_db)):

    service = ActivitiesEquipmentService(db)

    return service.get_all()


@router.get(
    "/{equipo_id}",
    response_model=ActivitiesEquipmentResponse,
    dependencies=[Depends(require_admin)]
)
def obtener_equipo(
    equipo_id: int,
    db: Session = Depends(get_db)
):

    service = ActivitiesEquipmentService(db)
    equipo = service.get_by_id(equipo_id)

    if not equipo:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="El equipo no existe."
        )

    return equipo


@router.get(
    "/activos",
    response_model=list[ActivitiesEquipmentResponse],
)
def listar_equipos_disponibles(
    db: Session = Depends(get_db),
):
    service = ActivitiesEquipmentService(db)
    return service.get_all()


@router.post(
    "/",
    response_model=ActivitiesEquipmentResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_admin)]
)
def crear_equipo(
    data: ActivitiesEquipmentCreate,
    db: Session = Depends(get_db)
):

    service = ActivitiesEquipmentService(db)

    try:
        return service.create(data)

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error)
        )


@router.put(
    "/{equipo_id}",
    response_model=ActivitiesEquipmentResponse,
    dependencies=[Depends(require_admin)]
)
def actualizar_equipo(
    equipo_id: int,
    data: ActivitiesEquipmentUpdate,
    db: Session = Depends(get_db)
):

    service = ActivitiesEquipmentService(db)

    try:
        return service.update(equipo_id, data)

    except ValueError as error:

        codigo = (
            status.HTTP_404_NOT_FOUND
            if str(error) == "El equipo no existe."
            else status.HTTP_400_BAD_REQUEST
        )

        raise HTTPException(
            status_code=codigo,
            detail=str(error)
        )


@router.delete(
    "/{equipo_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_admin)]
)
def eliminar_equipo(
    equipo_id: int,
    db: Session = Depends(get_db)
):

    service = ActivitiesEquipmentService(db)

    try:
        service.delete(equipo_id)

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error)
        )

    return None
