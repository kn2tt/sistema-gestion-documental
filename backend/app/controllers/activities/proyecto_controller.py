from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.auth import require_admin

from app.schemas.activities.proyecto import (
    ActivitiesProjectCreate,
    ActivitiesProjectResponse,
    ActivitiesProjectUpdate,
)

from app.services.activities.proyecto_service import (
    ActivitiesProjectService,
)


router = APIRouter(
    prefix="/actividades/proyectos",
    tags=["Registro de Actividades - Proyectos"]
)


@router.get(
    "/",
    response_model=list[ActivitiesProjectResponse],
    dependencies=[Depends(require_admin)]
)
def listar_proyectos(
    db: Session = Depends(get_db)
):
    service = ActivitiesProjectService(db)

    return service.get_all()


@router.get(
    "/activos",
    response_model=list[ActivitiesProjectResponse]
)
def listar_proyectos_activos(
    db: Session = Depends(get_db)
):
    service = ActivitiesProjectService(db)

    return service.get_active()


@router.get(
    "/cliente/{client_id}",
    response_model=list[ActivitiesProjectResponse],
    dependencies=[Depends(require_admin)]
)
def listar_proyectos_por_cliente(
    client_id: int,
    db: Session = Depends(get_db)
):
    service = ActivitiesProjectService(db)

    return service.get_by_client(client_id)


@router.get(
    "/cliente/{client_id}/activos",
    response_model=list[ActivitiesProjectResponse]
)
def listar_proyectos_activos_por_cliente(
    client_id: int,
    db: Session = Depends(get_db)
):
    service = ActivitiesProjectService(db)

    return service.get_by_client_active(client_id)


@router.get(
    "/{project_id}",
    response_model=ActivitiesProjectResponse,
    dependencies=[Depends(require_admin)]
)
def obtener_proyecto(
    project_id: int,
    db: Session = Depends(get_db)
):
    service = ActivitiesProjectService(db)

    project = service.get_by_id(project_id)

    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="El proyecto no existe."
        )

    return project


@router.post(
    "/",
    response_model=ActivitiesProjectResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_admin)]
)
def crear_proyecto(
    data: ActivitiesProjectCreate,
    db: Session = Depends(get_db)
):
    service = ActivitiesProjectService(db)

    try:
        return service.create(data)

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error)
        )


@router.put(
    "/{project_id}",
    response_model=ActivitiesProjectResponse,
    dependencies=[Depends(require_admin)]
)
def actualizar_proyecto(
    project_id: int,
    data: ActivitiesProjectUpdate,
    db: Session = Depends(get_db)
):
    service = ActivitiesProjectService(db)

    try:
        return service.update(project_id, data)

    except ValueError as error:

        codigo = (
            status.HTTP_404_NOT_FOUND
            if str(error) == "El proyecto no existe."
            else status.HTTP_400_BAD_REQUEST
        )

        raise HTTPException(
            status_code=codigo,
            detail=str(error)
        )


@router.delete(
    "/{project_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_admin)]
)
def eliminar_proyecto(
    project_id: int,
    db: Session = Depends(get_db)
):
    service = ActivitiesProjectService(db)

    try:
        service.delete(project_id)

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error)
        )

    return None
