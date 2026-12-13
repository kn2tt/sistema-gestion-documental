from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    UploadFile,
    status,
)
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.mobile_auth import get_mobile_current_user
from app.models.user import User
from app.services.evidence_service import EvidenceService


router = APIRouter(
    prefix="/evidencias/mobile",
    tags=["Evidencias móviles"],
)


@router.post(
    "/asignaciones/{asignacion_id}/items/{item_id}",
    status_code=status.HTTP_201_CREATED,
)
async def subir_fotografia_movil(
    asignacion_id: int,
    item_id: int,
    archivo: UploadFile = File(...),
    db: Session = Depends(get_db),
    tecnico: User = Depends(get_mobile_current_user),
):
    try:
        contenido = await archivo.read(
            10 * 1024 * 1024 + 1
        )

        return EvidenceService(db).subir_fotografia(
            assignment_id=asignacion_id,
            item_id=item_id,
            tecnico_id=tecnico.id,
            nombre_archivo=archivo.filename or "",
            tipo_contenido=archivo.content_type or "",
            contenido=contenido,
        )

    except PermissionError as error:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=str(error),
        )

    except ValueError as error:
        mensaje = str(error)

        codigo = (
            status.HTTP_404_NOT_FOUND
            if "no existe" in mensaje.lower()
            else status.HTTP_400_BAD_REQUEST
        )

        raise HTTPException(
            status_code=codigo,
            detail=mensaje,
        )

    except RuntimeError as error:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(error),
        )

    finally:
        await archivo.close()
