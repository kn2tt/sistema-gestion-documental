from pydantic import BaseModel, ConfigDict, Field


class ActivitiesClientBase(BaseModel):
    nombre: str = Field(
        min_length=1,
        max_length=150
    )

    ruc: str | None = Field(
        default=None,
        max_length=11,
        pattern=r"^\d{11}$"
    )


class ActivitiesClientCreate(ActivitiesClientBase):
    activo: bool = True


class ActivitiesClientUpdate(BaseModel):
    nombre: str | None = Field(
        default=None,
        min_length=1,
        max_length=150
    )

    ruc: str | None = Field(
        default=None,
        max_length=11,
        pattern=r"^\d{11}$"
    )

    activo: bool | None = None


class ActivitiesClientResponse(ActivitiesClientBase):
    id: int
    activo: bool

    model_config = ConfigDict(from_attributes=True)
