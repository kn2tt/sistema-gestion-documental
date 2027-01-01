from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi import Depends
from fastapi import Request
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError
from sqlalchemy import text

from fastapi import HTTPException

from contextlib import asynccontextmanager
from zoneinfo import ZoneInfo

from apscheduler.schedulers.background import BackgroundScheduler

from app.services.assignment_scheduler import (
    actualizar_asignaciones_por_fecha,
)

from app.services.assignment_state_service import (
    sincronizar_estados_documentacion_existentes,
)

from app.core.storage import verificar_conexion_storage

from app.core.database import engine, settings

from app.core.auth import (
    get_current_user,
    require_admin,
    require_csrf_for_unsafe,
)

from app.controllers.user_controller import router as user_router
from app.controllers.auth_controller import router as auth_router
from app.controllers.client_controller import router as client_router
from app.controllers.project_controller import router as project_router
from app.controllers.site_controller import router as site_router
from app.controllers.scope_controller import router as scope_router
from app.controllers.checklist_template_controller import (
    router as checklist_template_router,
)
from app.controllers.generated_checklist_controller import (
    router as generated_checklist_router,
)
from app.controllers.document_type_controller import (
    router as document_type_router,
)
from app.controllers.template_controller import (
    router as template_router,
)
from app.controllers.photo_requirement_controller import (
    router as photo_requirement_router,
)
from app.controllers.assignment_controller import (
    router as assignment_router,
)
from app.controllers.evidence_controller import (
    router as evidence_router,
)
from app.controllers.document_controller import (
    router as document_router,
)
from app.controllers.subproject_controller import (
    router as subproject_router,
)
from app.controllers.indicator_controller import (
    router as indicator_router,
)
from app.controllers.notification_controller import (
    router as notification_router,
)
from app.controllers.preferences_controller import (
    router as preferences_router,
)
from app.controllers.mobile_auth_controller import (
    router as mobile_auth_router,
)
from app.controllers.mobile_evidence_controller import (
    router as mobile_evidence_router,
)

#
# SISTEMA DE REGISTRO DE ACTIVIDADES
#

from app.controllers.activities.personal_controller import (
    router as activities_personal_router,
)
from app.controllers.activities.cliente_controller import (
    router as activities_cliente_router,
)
from app.controllers.activities.proyecto_controller import (
    router as activities_proyecto_router,
)
from app.controllers.activities.site_controller import (
    router as activities_site_router,
)
from app.controllers.activities.tipo_actividad_controller import (
    router as activities_tipo_router,
)
from app.controllers.activities.equipo_controller import (
    router as activities_equipo_router,
)
from app.controllers.activities.material_controller import (
    router as activities_material_router,
)
from app.controllers.activities.registro_controller import (
    router as activities_registro_router,
)
from app.controllers.activities.normalizacion_controller import (
    router as activities_normalizacion_router,
)


scheduler = BackgroundScheduler(
    timezone=ZoneInfo("America/Lima")
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Procesar las asignaciones pendientes al iniciar el backend.
    actualizar_asignaciones_por_fecha()

    # Sincronizar asignaciones que ya cumplen las condiciones
    # para pasar al estado En Documentación.
    sincronizar_estados_documentacion_existentes()

    # Revisar periódicamente si hay asignaciones que deban comenzar.
    scheduler.add_job(
        actualizar_asignaciones_por_fecha,
        trigger="interval",
        minutes=1,
        id="actualizar_asignaciones_por_fecha",
        replace_existing=True,
        max_instances=1,
    )

    scheduler.start()

    try:
        yield
    finally:
        scheduler.shutdown(wait=False)


app = FastAPI(
    title="Sistema de Gestión Documental",
    description=(
        "API para la gestión de documentación técnica "
        "de proyectos de telecomunicaciones"
    ),
    version="1.0.0",
    lifespan=lifespan,
)


@app.exception_handler(IntegrityError)
async def manejar_error_integridad(
    request: Request,
    exc: IntegrityError,
):
    error_original = exc.orig

    codigo_error = (
        getattr(error_original, "sqlstate", None)
        or getattr(error_original, "pgcode", None)
    )

    # Error de clave foránea en PostgreSQL.
    if codigo_error == "23503":

        if request.method == "DELETE":
            mensaje = (
                "No se puede eliminar este registro porque tiene "
                "información relacionada. Primero elimina o reasigna "
                "los registros asociados."
            )
        else:
            mensaje = (
                "No se puede completar la operación porque existen "
                "referencias a registros que no están disponibles."
            )

    else:
        mensaje = (
            "No se pudo completar la operación debido a un conflicto "
            "con los datos existentes."
        )

    return JSONResponse(
        status_code=409,
        content={
            "detail": mensaje
        },
    )


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        origin.strip()
        for origin in settings.FRONTEND_ORIGINS.split(",")
        if origin.strip()
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)

app.include_router(auth_router)

app.include_router(
    preferences_router,
    dependencies=[Depends(require_csrf_for_unsafe)],
)

app.include_router(mobile_auth_router)

app.include_router(
    notification_router,
    dependencies=[Depends(get_current_user)],
)

# =========================================================
# MÓDULOS DE ADMINISTRACIÓN
# Solo el administrador puede acceder.
# =========================================================

app.include_router(
    user_router,
    dependencies=[Depends(require_admin)],
)

app.include_router(
    client_router,
    dependencies=[Depends(require_admin)],
)

app.include_router(
    project_router,
    dependencies=[Depends(require_admin)],
)

app.include_router(
    site_router,
    dependencies=[Depends(require_admin)],
)

app.include_router(
    scope_router,
    dependencies=[Depends(require_admin)],
)

app.include_router(
    checklist_template_router,
    dependencies=[Depends(require_admin)],
)

app.include_router(
    document_type_router,
    dependencies=[Depends(require_admin)],
)

app.include_router(
    template_router,
    dependencies=[Depends(require_admin)],
)

app.include_router(
    photo_requirement_router,
    dependencies=[Depends(require_admin)],
)

app.include_router(
    subproject_router,
    dependencies=[Depends(require_admin)],
)


# =========================================================
# MÓDULOS OPERATIVOS
# Por ahora requieren una sesión válida.
# Los permisos por asignación se implementarán después.
# =========================================================

app.include_router(
    assignment_router,
    dependencies=[Depends(get_current_user)],
)

app.include_router(
    generated_checklist_router,
    dependencies=[Depends(get_current_user)],
)

app.include_router(
    evidence_router,
    dependencies=[Depends(get_current_user)],
)

app.include_router(
    mobile_evidence_router
)

app.include_router(
    document_router,
    dependencies=[Depends(get_current_user)],
)

app.include_router(indicator_router)

# =========================================================
# MÓDULOS OPERATIVOS DEL SISTEMA DE REGISTRO DE ACTIVIDADES
# =========================================================

activities_router_dependencies = [
    Depends(get_current_user),
    Depends(require_csrf_for_unsafe),
]

app.include_router(
    activities_personal_router,
    dependencies=activities_router_dependencies
)

app.include_router(
    activities_cliente_router,
    dependencies=activities_router_dependencies
)

app.include_router(
    activities_proyecto_router,
    dependencies=activities_router_dependencies
)

app.include_router(
    activities_site_router,
    dependencies=activities_router_dependencies
)

app.include_router(
    activities_tipo_router,
    dependencies=activities_router_dependencies
)

app.include_router(
    activities_equipo_router,
    dependencies=activities_router_dependencies
)

app.include_router(
    activities_material_router,
    dependencies=activities_router_dependencies
)

app.include_router(
    activities_registro_router,
    dependencies=activities_router_dependencies
)

app.include_router(
    activities_normalizacion_router,
    dependencies=activities_router_dependencies,
)

# TEST

@app.get("/")
def inicio():
    return {
        "mensaje": "Sistema de Gestión Documental funcionando",
        "version": "1.0.0",
    }


@app.get(
    "/test-db",
    dependencies=[Depends(require_admin)],
)
def test_db():
    with engine.connect() as connection:
        resultado = connection.execute(text("SELECT 1"))
        valor = resultado.scalar()

    return {
        "database": "PostgreSQL",
        "conexion": "exitosa",
        "resultado": valor,
    }

@app.get(
    "/test-storage",
    dependencies=[Depends(require_admin)],
)
def test_storage():
    try:
        return verificar_conexion_storage()

    except RuntimeError as error:
        raise HTTPException(
            status_code=503,
            detail=str(error),
        )