from datetime import date, datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class ActivitiesRecordCreate(BaseModel):
    fecha: date
    hora_inicio: str = Field(min_length=1, max_length=10)
    hora_fin: str = Field(min_length=1, max_length=10)

    personal: dict
    cliente: dict
    proyecto: dict | None = None

    actividades: list[Any] = Field(min_length=1)
    actividad_otro: str | None = None

    site: dict
    site_manual: bool = False

    descripcion: str = Field(min_length=1)

    equipos: list[Any] = Field(default_factory=list)
    materiales: list[Any] = Field(default_factory=list)

    culminado: bool
    avance: str | None = None
    pendientes: str | None = None

    @model_validator(mode="after")
    def validar_avance(self):
        if not self.culminado:
            if not self.avance or not self.avance.strip():
                raise ValueError(
                    "Debes indicar el avance de la actividad."
                )

            if not self.pendientes or not self.pendientes.strip():
                raise ValueError(
                    "Debes indicar las actividades pendientes."
                )

        return self


class ActivitiesRecordUpdate(ActivitiesRecordCreate):
    pass


class ActivitiesRecordEvidenceResponse(BaseModel):
    id: int
    nombre_archivo: str
    tipo_contenido: str
    tamano_bytes: int
    activa: bool
    fecha_carga: datetime
    url: str | None = None

    model_config = ConfigDict(from_attributes=True)


class ActivitiesRecordReviewResponse(BaseModel):
    id: int
    usuario_id: int | None
    accion: str
    estado_anterior: str | None
    estado_nuevo: str
    observacion: str | None
    version: int
    datos_snapshot: dict
    fecha: datetime

    model_config = ConfigDict(from_attributes=True)


class ActivitiesRecordResponse(BaseModel):
    id: int
    usuario_id: int
    usuario_nombre: str

    fecha: date
    hora_inicio: str
    hora_fin: str

    personal: dict
    cliente: dict
    proyecto: dict | None

    actividades: list[Any]
    actividad_otro: str | None

    site: dict
    site_manual: bool

    descripcion: str
    equipos: list[Any]
    materiales: list[Any]

    culminado: bool
    avance: str | None
    pendientes: str | None

    estado: Literal["pendiente", "aprobado", "observado"]
    observacion: str | None
    revisado_por: int | None
    fecha_revision: datetime | None

    normalizacion_pendiente: bool = False

    version: int
    created_at: datetime
    updated_at: datetime

    evidencias: list[ActivitiesRecordEvidenceResponse] = Field(
        default_factory=list
    )

    model_config = ConfigDict(from_attributes=True)


class ActivitiesRecordReviewCreate(BaseModel):
    accion: Literal["aprobar", "observar"]
    observacion: str | None = None

    @model_validator(mode="after")
    def validar_observacion(self):
        if self.accion == "observar":
            if not self.observacion or not self.observacion.strip():
                raise ValueError(
                    "Debes indicar el motivo de la observación."
                )

        return self
