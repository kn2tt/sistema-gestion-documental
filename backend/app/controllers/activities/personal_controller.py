from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.auth import require_admin

from app.schemas.activities.personal import (
    PersonalCreate,
    PersonalResponse,
    PersonalUpdate,
)

from app.services.activities.personal_service import PersonalService


router = APIRouter(
    prefix="/actividades/personal",
    tags=["Registro de Actividades - Personal"]
)


@router.get(
    "/",
    response_model=list[PersonalResponse],
    dependencies=[Depends(require_admin)]
)
def listar_personal(
    db: Session = Depends(get_db)
):
    service = PersonalService(db)

    return service.get_all()


@router.get(
    "/activos",
    response_model=list[PersonalResponse]
)
def listar_personal_activo(
    db: Session = Depends(get_db)
):
    service = PersonalService(db)

    return service.get_active()


@router.get(
    "/{personal_id}",
    response_model=PersonalResponse,
    dependencies=[Depends(require_admin)]
)
def obtener_personal(
    personal_id: int,
    db: Session = Depends(get_db)
):
    service = PersonalService(db)

    personal = service.get_by_id(personal_id)

    if not personal:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="El personal no existe."
        )

    return personal


@router.post(
    "/",
    response_model=PersonalResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_admin)]
)
def crear_personal(
    data: PersonalCreate,
    db: Session = Depends(get_db)
):
    service = PersonalService(db)

    try:
        return service.create(data)

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error)
        )


@router.put(
    "/{personal_id}",
    response_model=PersonalResponse,
    dependencies=[Depends(require_admin)]
)
def actualizar_personal(
    personal_id: int,
    data: PersonalUpdate,
    db: Session = Depends(get_db)
):
    service = PersonalService(db)

    try:
        return service.update(personal_id, data)

    except ValueError as error:
        codigo = (
            status.HTTP_404_NOT_FOUND
            if str(error) == "El personal no existe."
            else status.HTTP_400_BAD_REQUEST
        )

        raise HTTPException(
            status_code=codigo,
            detail=str(error)
        )


@router.delete(
    "/{personal_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_admin)]
)
def eliminar_personal(
    personal_id: int,
    db: Session = Depends(get_db)
):
    service = PersonalService(db)

    try:
        service.delete(personal_id)

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error)
        )

    return None
