from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class ActivitiesProjectBase(BaseModel):
    cliente_id: int

    nombre: str = Field(
        min_length=1,
        max_length=200
    )

    descripcion: str | None = None

    fecha_inicio: date | None = None

    fecha_fin: date | None = None

    estado: Literal["activo", "inactivo"] = "activo"

    @model_validator(mode="after")
    def validar_fechas(self):

        if (
            self.fecha_inicio is not None
            and self.fecha_fin is not None
            and self.fecha_fin < self.fecha_inicio
        ):
            raise ValueError(
                "La fecha de fin no puede ser anterior a la fecha de inicio."
            )

        return self


class ActivitiesProjectCreate(ActivitiesProjectBase):
    pass


class ActivitiesProjectUpdate(BaseModel):
    cliente_id: int | None = None

    nombre: str | None = Field(
        default=None,
        min_length=1,
        max_length=200
    )

    descripcion: str | None = None

    fecha_inicio: date | None = None

    fecha_fin: date | None = None

    estado: Literal["activo", "inactivo"] | None = None


class ActivitiesProjectResponse(ActivitiesProjectBase):
    id: int

    model_config = ConfigDict(from_attributes=True)
