from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.auth import require_admin

from app.schemas.activities.material import (
    ActivitiesMaterialCreate,
    ActivitiesMaterialResponse,
    ActivitiesMaterialUpdate,
)

from app.services.activities.material_service import (
    ActivitiesMaterialService,
)


router = APIRouter(
    prefix="/actividades/materiales",
    tags=["Registro de Actividades - Materiales"]
)


@router.get(
    "/",
    response_model=list[ActivitiesMaterialResponse],
    dependencies=[Depends(require_admin)]
)
def listar_materiales(db: Session = Depends(get_db)):

    service = ActivitiesMaterialService(db)

    return service.get_all()


@router.get(
    "/activos",
    response_model=list[ActivitiesMaterialResponse],
)
def listar_materiales_disponibles(
    db: Session = Depends(get_db),
):
    service = ActivitiesMaterialService(db)
    return service.get_all()


@router.get(
    "/{material_id}",
    response_model=ActivitiesMaterialResponse,
    dependencies=[Depends(require_admin)]
)
def obtener_material(
    material_id: int,
    db: Session = Depends(get_db)
):

    service = ActivitiesMaterialService(db)
    material = service.get_by_id(material_id)

    if not material:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="El material no existe."
        )

    return material


@router.post(
    "/",
    response_model=ActivitiesMaterialResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_admin)]
)
def crear_material(
    data: ActivitiesMaterialCreate,
    db: Session = Depends(get_db)
):

    service = ActivitiesMaterialService(db)

    try:
        return service.create(data)

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error)
        )


@router.put(
    "/{material_id}",
    response_model=ActivitiesMaterialResponse,
    dependencies=[Depends(require_admin)]
)
def actualizar_material(
    material_id: int,
    data: ActivitiesMaterialUpdate,
    db: Session = Depends(get_db)
):

    service = ActivitiesMaterialService(db)

    try:
        return service.update(material_id, data)

    except ValueError as error:

        codigo = (
            status.HTTP_404_NOT_FOUND
            if str(error) == "El material no existe."
            else status.HTTP_400_BAD_REQUEST
        )

        raise HTTPException(
            status_code=codigo,
            detail=str(error)
        )


@router.delete(
    "/{material_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_admin)]
)
def eliminar_material(
    material_id: int,
    db: Session = Depends(get_db)
):

    service = ActivitiesMaterialService(db)

    try:
        service.delete(material_id)

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error)
        )

    return None
