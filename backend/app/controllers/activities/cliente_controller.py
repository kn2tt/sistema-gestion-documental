from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.auth import require_admin

from app.schemas.activities.cliente import (
    ActivitiesClientCreate,
    ActivitiesClientResponse,
    ActivitiesClientUpdate,
)

from app.services.activities.cliente_service import (
    ActivitiesClientService,
)


router = APIRouter(
    prefix="/actividades/clientes",
    tags=["Registro de Actividades - Clientes"]
)


@router.get(
    "/",
    response_model=list[ActivitiesClientResponse],
    dependencies=[Depends(require_admin)]
)
def listar_clientes(
    db: Session = Depends(get_db)
):
    service = ActivitiesClientService(db)

    return service.get_all()


@router.get(
    "/activos",
    response_model=list[ActivitiesClientResponse]
)
def listar_clientes_activos(
    db: Session = Depends(get_db)
):
    service = ActivitiesClientService(db)

    return service.get_active()


@router.get(
    "/{client_id}",
    response_model=ActivitiesClientResponse,
    dependencies=[Depends(require_admin)]
)
def obtener_cliente(
    client_id: int,
    db: Session = Depends(get_db)
):
    service = ActivitiesClientService(db)

    client = service.get_by_id(client_id)

    if not client:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="El cliente no existe."
        )

    return client


@router.post(
    "/",
    response_model=ActivitiesClientResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_admin)]
)
def crear_cliente(
    data: ActivitiesClientCreate,
    db: Session = Depends(get_db)
):
    service = ActivitiesClientService(db)

    try:
        return service.create(data)

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error)
        )


@router.put(
    "/{client_id}",
    response_model=ActivitiesClientResponse,
    dependencies=[Depends(require_admin)]
)
def actualizar_cliente(
    client_id: int,
    data: ActivitiesClientUpdate,
    db: Session = Depends(get_db)
):
    service = ActivitiesClientService(db)

    try:
        return service.update(client_id, data)

    except ValueError as error:

        codigo = (
            status.HTTP_404_NOT_FOUND
            if str(error) == "El cliente no existe."
            else status.HTTP_400_BAD_REQUEST
        )

        raise HTTPException(
            status_code=codigo,
            detail=str(error)
        )


@router.delete(
    "/{client_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_admin)]
)
def eliminar_cliente(
    client_id: int,
    db: Session = Depends(get_db)
):
    service = ActivitiesClientService(db)

    try:
        service.delete(client_id)

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error)
        )

    return None
