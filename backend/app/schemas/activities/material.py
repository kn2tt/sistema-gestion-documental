from pydantic import BaseModel, ConfigDict, Field


class ActivitiesMaterialCreate(BaseModel):

    nombre: str = Field(
        min_length=1,
        max_length=150
    )

    tipo_especificacion: str = Field(
        min_length=1,
        max_length=200
    )

    unidad_medida: str = Field(
        min_length=1,
        max_length=50
    )


class ActivitiesMaterialUpdate(BaseModel):

    nombre: str | None = Field(
        default=None,
        min_length=1,
        max_length=150
    )

    tipo_especificacion: str | None = Field(
        default=None,
        min_length=1,
        max_length=200
    )

    unidad_medida: str | None = Field(
        default=None,
        min_length=1,
        max_length=50
    )


class ActivitiesMaterialResponse(BaseModel):

    id: int
    nombre: str
    tipo_especificacion: str
    unidad_medida: str

    model_config = ConfigDict(from_attributes=True)
