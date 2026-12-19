from pydantic import BaseModel, ConfigDict, Field


class ActivitiesEquipmentCreate(BaseModel):

    nombre: str = Field(
        min_length=1,
        max_length=150
    )

    part_number: str = Field(
        min_length=1,
        max_length=100
    )

    tiene_serial: bool = False


class ActivitiesEquipmentUpdate(BaseModel):

    nombre: str | None = Field(
        default=None,
        min_length=1,
        max_length=150
    )

    part_number: str | None = Field(
        default=None,
        min_length=1,
        max_length=100
    )

    tiene_serial: bool | None = None


class ActivitiesEquipmentResponse(BaseModel):

    id: int
    nombre: str
    part_number: str
    tiene_serial: bool

    model_config = ConfigDict(from_attributes=True)
