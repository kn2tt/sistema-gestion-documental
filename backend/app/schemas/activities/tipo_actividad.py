from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class ActivitiesTypeBase(BaseModel):

    nombre: str = Field(
        min_length=1,
        max_length=150
    )

    descripcion: str | None = None

    estado: Literal["activo", "inactivo"] = "activo"


class ActivitiesTypeCreate(ActivitiesTypeBase):
    pass


class ActivitiesTypeUpdate(BaseModel):

    nombre: str | None = Field(
        default=None,
        min_length=1,
        max_length=150
    )

    descripcion: str | None = None

    estado: Literal["activo", "inactivo"] | None = None


class ActivitiesTypeResponse(ActivitiesTypeBase):

    id: int

    model_config = ConfigDict(from_attributes=True)