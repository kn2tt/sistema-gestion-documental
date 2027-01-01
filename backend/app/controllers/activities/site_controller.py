from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.auth import require_admin

from app.schemas.activities.site import (
    ActivitiesSiteCreate,
    ActivitiesSiteResponse,
    ActivitiesSiteUpdate,
)

from app.services.activities.site_service import (
    ActivitiesSiteService,
)


router = APIRouter(
    prefix="/actividades/sites",
    tags=["Registro de Actividades - Sites"]
)


@router.get(
    "/",
    response_model=list[ActivitiesSiteResponse],
    dependencies=[Depends(require_admin)]
)
def listar_sites(db: Session = Depends(get_db)):

    service = ActivitiesSiteService(db)
    return service.get_all()


@router.get(
    "/activos",
    response_model=list[ActivitiesSiteResponse]
)
def listar_sites_activos(db: Session = Depends(get_db)):

    service = ActivitiesSiteService(db)
    return service.get_active()


@router.get(
    "/cliente/{client_id}",
    response_model=list[ActivitiesSiteResponse],
    dependencies=[Depends(require_admin)]
)
def listar_sites_por_cliente(
    client_id: int,
    db: Session = Depends(get_db)
):

    service = ActivitiesSiteService(db)
    return service.get_by_client(client_id)


@router.get(
    "/cliente/{client_id}/activos",
    response_model=list[ActivitiesSiteResponse]
)
def listar_sites_activos_por_cliente(
    client_id: int,
    db: Session = Depends(get_db)
):

    service = ActivitiesSiteService(db)
    return service.get_by_client_active(client_id)


@router.get(
    "/{site_id}",
    response_model=ActivitiesSiteResponse,
    dependencies=[Depends(require_admin)]
)
def obtener_site(
    site_id: int,
    db: Session = Depends(get_db)
):

    service = ActivitiesSiteService(db)
    site = service.get_by_id(site_id)

    if not site:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="El site no existe."
        )

    return site


@router.post(
    "/",
    response_model=ActivitiesSiteResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_admin)]
)
def crear_site(
    data: ActivitiesSiteCreate,
    db: Session = Depends(get_db)
):

    service = ActivitiesSiteService(db)

    try:
        return service.create(data)

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error)
        )


@router.put(
    "/{site_id}",
    response_model=ActivitiesSiteResponse,
    dependencies=[Depends(require_admin)]
)
def actualizar_site(
    site_id: int,
    data: ActivitiesSiteUpdate,
    db: Session = Depends(get_db)
):

    service = ActivitiesSiteService(db)

    try:
        return service.update(site_id, data)

    except ValueError as error:

        codigo = (
            status.HTTP_404_NOT_FOUND
            if str(error) == "El site no existe."
            else status.HTTP_400_BAD_REQUEST
        )

        raise HTTPException(
            status_code=codigo,
            detail=str(error)
        )


@router.delete(
    "/{site_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_admin)]
)
def eliminar_site(
    site_id: int,
    db: Session = Depends(get_db)
):

    service = ActivitiesSiteService(db)

    try:
        service.delete(site_id)

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error)
        )

    return None
