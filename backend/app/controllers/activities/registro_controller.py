from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    UploadFile,
    status,
)
from fastapi.encoders import jsonable_encoder
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.auth import require_roles, require_csrf
from app.models.user import User

from app.schemas.activities.registro import (
    ActivitiesRecordCreate,
    ActivitiesRecordUpdate,
    ActivitiesRecordResponse,
    ActivitiesRecordEvidenceResponse,
    ActivitiesRecordReviewResponse,
    ActivitiesRecordReviewCreate,
)

from app.services.activities.registro_service import (
    ActivitiesRecordService,
    MAX_EVIDENCE_SIZE,
    MAX_EVIDENCE_FILES,
)


router = APIRouter(
    prefix="/actividades/registros",
    tags=["Registro de Actividades - Registros"],
)


# =========================================================
# MANEJO DE ERRORES
# =========================================================

def convertir_error(error: Exception):
    mensaje = str(error)

    if isinstance(error, PermissionError):
        codigo = status.HTTP_403_FORBIDDEN

    elif isinstance(error, ValueError):
        codigo = (
            status.HTTP_404_NOT_FOUND
            if "no existe" in mensaje.lower()
            else status.HTTP_400_BAD_REQUEST
        )

    elif isinstance(error, RuntimeError):
        codigo = status.HTTP_502_BAD_GATEWAY

    else:
        codigo = status.HTTP_500_INTERNAL_SERVER_ERROR

    raise HTTPException(
        status_code=codigo,
        detail=mensaje,
    )


# =========================================================
# OPERACIONES DEL TÉCNICO / DOCUMENTADOR
# =========================================================

@router.post(
    "/tecnico/",
    response_model=ActivitiesRecordResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[
        Depends(require_csrf),
    ],
)
async def crear_registro_tecnico(
    datos: str = Form(...),
    archivos: list[UploadFile] = File(...),
    db: Session = Depends(get_db),
    usuario: User = Depends(
        require_roles("tecnico", "documentador")
    ),
):
    try:
        if not archivos:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=(
                    "Debes subir al menos una evidencia fotográfica."
                ),
            )

        if len(archivos) > MAX_EVIDENCE_FILES:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=(
                    f"Puedes adjuntar como máximo "
                    f"{MAX_EVIDENCE_FILES} fotografías por envío."
                ),
            )

        try:
            data = ActivitiesRecordCreate.model_validate_json(
                datos
            )

        except ValidationError as error:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=jsonable_encoder(
                    error.errors(include_url=False)
                ),
            )

        archivos_preparados = []

        for archivo in archivos:
            contenido = await archivo.read(
                MAX_EVIDENCE_SIZE + 1
            )

            if len(contenido) > MAX_EVIDENCE_SIZE:
                raise HTTPException(
                    status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                    detail=(
                        f"La fotografía {archivo.filename or ''} "
                        "supera el límite de 10 MB."
                    ),
                )

            archivos_preparados.append({
                "nombre_archivo": archivo.filename or "",
                "tipo_contenido": archivo.content_type or "",
                "contenido": contenido,
            })

        service = ActivitiesRecordService(db)

        return service.crear_registro(
            data=data,
            usuario=usuario,
            archivos=archivos_preparados,
        )

    except (
        ValueError,
        PermissionError,
        RuntimeError,
    ) as error:
        convertir_error(error)

    finally:
        for archivo in archivos:
            await archivo.close()


@router.get(
    "/tecnico/mis-registros",
    response_model=list[ActivitiesRecordResponse],
)
def listar_mis_registros(
    estado: str | None = Query(default=None),
    db: Session = Depends(get_db),
    usuario: User = Depends(
        require_roles("tecnico", "documentador")
    ),
):
    service = ActivitiesRecordService(db)

    try:
        return service.listar_mis_registros(
            usuario.id,
            estado,
        )

    except ValueError as error:
        convertir_error(error)


@router.get(
    "/tecnico/{record_id}",
    response_model=ActivitiesRecordResponse,
)
def obtener_mi_registro(
    record_id: int,
    db: Session = Depends(get_db),
    usuario: User = Depends(
        require_roles("tecnico", "documentador")
    ),
):
    service = ActivitiesRecordService(db)

    try:
        return service.obtener_mi_registro(
            record_id,
            usuario.id,
        )

    except (
        ValueError,
        PermissionError,
    ) as error:
        convertir_error(error)


@router.put(
    "/tecnico/{record_id}",
    response_model=ActivitiesRecordResponse,
    dependencies=[
        Depends(require_csrf),
    ],
)
def corregir_registro_tecnico(
    record_id: int,
    data: ActivitiesRecordUpdate,
    db: Session = Depends(get_db),
    usuario: User = Depends(
        require_roles("tecnico", "documentador")
    ),
):
    service = ActivitiesRecordService(db)

    try:
        return service.actualizar_registro(
            record_id,
            usuario.id,
            data,
        )

    except (
        ValueError,
        PermissionError,
        RuntimeError,
    ) as error:
        convertir_error(error)


@router.post(
    "/tecnico/{record_id}/reenviar",
    response_model=ActivitiesRecordResponse,
    dependencies=[
        Depends(require_csrf),
    ],
)
def reenviar_registro_tecnico(
    record_id: int,
    db: Session = Depends(get_db),
    usuario: User = Depends(
        require_roles("tecnico", "documentador")
    ),
):
    service = ActivitiesRecordService(db)

    try:
        return service.reenviar_registro(
            record_id,
            usuario.id,
        )

    except (
        ValueError,
        PermissionError,
        RuntimeError,
    ) as error:
        convertir_error(error)


@router.post(
    "/tecnico/{record_id}/evidencias",
    response_model=ActivitiesRecordEvidenceResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[
        Depends(require_csrf),
    ],
)
async def agregar_evidencia_tecnico(
    record_id: int,
    archivo: UploadFile = File(...),
    db: Session = Depends(get_db),
    usuario: User = Depends(
        require_roles("tecnico", "documentador")
    ),
):
    try:
        contenido = await archivo.read(
            MAX_EVIDENCE_SIZE + 1
        )

        service = ActivitiesRecordService(db)

        return service.agregar_evidencia(
            record_id=record_id,
            usuario_id=usuario.id,
            nombre_archivo=archivo.filename or "",
            tipo_contenido=archivo.content_type or "",
            contenido=contenido,
        )

    except (
        ValueError,
        PermissionError,
        RuntimeError,
    ) as error:
        convertir_error(error)

    finally:
        await archivo.close()


@router.delete(
    "/tecnico/{record_id}/evidencias/{evidence_id}",
    dependencies=[
        Depends(require_csrf),
    ],
)
def retirar_evidencia_tecnico(
    record_id: int,
    evidence_id: int,
    db: Session = Depends(get_db),
    usuario: User = Depends(
        require_roles("tecnico", "documentador")
    ),
):
    service = ActivitiesRecordService(db)

    try:
        return service.retirar_evidencia(
            record_id,
            evidence_id,
            usuario.id,
        )

    except (
        ValueError,
        PermissionError,
        RuntimeError,
    ) as error:
        convertir_error(error)


@router.get(
    "/tecnico/{record_id}/evidencias/{evidence_id}/url",
)
def obtener_url_evidencia_tecnico(
    record_id: int,
    evidence_id: int,
    db: Session = Depends(get_db),
    usuario: User = Depends(
        require_roles("tecnico", "documentador")
    ),
):
    service = ActivitiesRecordService(db)

    try:
        return {
            "url": service.obtener_url_evidencia(
                record_id,
                evidence_id,
                usuario_id=usuario.id,
            )
        }

    except (
        ValueError,
        PermissionError,
        RuntimeError,
    ) as error:
        convertir_error(error)


# =========================================================
# OPERACIONES DEL ADMINISTRADOR
# =========================================================

@router.get(
    "/admin/",
    response_model=list[ActivitiesRecordResponse],
    dependencies=[
        Depends(require_roles("administrador"))
    ],
)
def listar_registros_admin(
    estado: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    service = ActivitiesRecordService(db)

    try:
        return service.listar_registros(estado)

    except ValueError as error:
        convertir_error(error)


@router.get(
    "/admin/{record_id}",
    response_model=ActivitiesRecordResponse,
    dependencies=[
        Depends(require_roles("administrador"))
    ],
)
def obtener_registro_admin(
    record_id: int,
    db: Session = Depends(get_db),
):
    service = ActivitiesRecordService(db)

    try:
        return service.obtener_registro_admin(
            record_id
        )

    except ValueError as error:
        convertir_error(error)


@router.post(
    "/admin/{record_id}/revisar",
    response_model=ActivitiesRecordResponse,
    dependencies=[
        Depends(require_roles("administrador")),
        Depends(require_csrf),
    ],
)
def revisar_registro_admin(
    record_id: int,
    data: ActivitiesRecordReviewCreate,
    db: Session = Depends(get_db),
    administrador: User = Depends(
        require_roles("administrador")
    ),
):
    service = ActivitiesRecordService(db)

    try:
        return service.revisar_registro(
            record_id,
            administrador.id,
            data,
        )

    except (
        ValueError,
        PermissionError,
        RuntimeError,
    ) as error:
        convertir_error(error)


@router.get(
    "/admin/{record_id}/historial",
    response_model=list[ActivitiesRecordReviewResponse],
    dependencies=[
        Depends(require_roles("administrador"))
    ],
)
def obtener_historial_admin(
    record_id: int,
    db: Session = Depends(get_db),
):
    service = ActivitiesRecordService(db)

    try:
        return service.obtener_historial(
            record_id
        )

    except ValueError as error:
        convertir_error(error)


@router.get(
    "/admin/{record_id}/evidencias/{evidence_id}/url",
    dependencies=[
        Depends(require_roles("administrador"))
    ],
)
def obtener_url_evidencia_admin(
    record_id: int,
    evidence_id: int,
    db: Session = Depends(get_db),
):
    service = ActivitiesRecordService(db)

    try:
        return {
            "url": service.obtener_url_evidencia(
                record_id,
                evidence_id,
                es_admin=True,
            )
        }

    except (
        ValueError,
        RuntimeError,
    ) as error:
        convertir_error(error)
