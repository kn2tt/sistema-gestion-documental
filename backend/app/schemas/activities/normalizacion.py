from pydantic import BaseModel, Field


class ActivitiesRecordNormalizationResolve(BaseModel):
    catalogo_id: int | None = None
    crear: bool = False

    nombre: str | None = None
    codigo: str | None = None
    part_number: str | None = None
    tiene_serial: bool | None = None
    tipo_especificacion: str | None = None
    unidad_medida: str | None = None
    descripcion: str | None = None

    class Config:
        extra = "forbid"