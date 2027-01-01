from pydantic import BaseModel, ConfigDict, Field


class PersonalBase(BaseModel):
    nombres: str = Field(
        min_length=1,
        max_length=120
    )

    apellidos: str = Field(
        min_length=1,
        max_length=120
    )

    documento_identidad: str | None = Field(
        default=None,
        max_length=20
    )


class PersonalCreate(PersonalBase):
    activo: bool = True


class PersonalUpdate(BaseModel):
    nombres: str | None = Field(
        default=None,
        min_length=1,
        max_length=120
    )

    apellidos: str | None = Field(
        default=None,
        min_length=1,
        max_length=120
    )

    documento_identidad: str | None = Field(
        default=None,
        max_length=20
    )

    activo: bool | None = None


class PersonalResponse(PersonalBase):
    id: int
    activo: bool

    model_config = ConfigDict(from_attributes=True)
