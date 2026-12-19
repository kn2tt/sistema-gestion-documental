from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class ActivitiesSiteBase(BaseModel):

    codigo: str = Field(
        min_length=1,
        max_length=100
    )

    nombre: str = Field(
        min_length=1,
        max_length=150
    )

    cliente_id: int

    estado: Literal["activo", "inactivo"] = "activo"


class ActivitiesSiteCreate(ActivitiesSiteBase):
    pass


class ActivitiesSiteUpdate(BaseModel):

    codigo: str | None = Field(
        default=None,
        min_length=1,
        max_length=100
    )

    nombre: str | None = Field(
        default=None,
        min_length=1,
        max_length=150
    )

    cliente_id: int | None = None

    estado: Literal["activo", "inactivo"] | None = None


class ActivitiesSiteResponse(ActivitiesSiteBase):

    id: int

    model_config = ConfigDict(from_attributes=True)
