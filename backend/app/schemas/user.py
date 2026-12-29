from datetime import datetime

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    model_validator,
)


class UserBase(BaseModel):
    nombre: str
    apellido: str
    correo: EmailStr
    rol: str


class UserCreate(UserBase):
    password: str


class UserUpdate(BaseModel):
    nombre: str | None = None
    apellido: str | None = None
    correo: EmailStr | None = None
    rol: str | None = None
    activo: bool | None = None
    password: str | None = None


class UserResponse(UserBase):
    id: int
    activo: bool
    tema: str = "claro"
    correo_confirmacion_actividad: bool = True
    fecha_creacion: datetime
    online: bool = False
    ultimo_acceso: datetime | None = None

    model_config = ConfigDict(from_attributes=True)


class UserPreferencesUpdate(BaseModel):
    tema: str | None = Field(default=None)
    correo_confirmacion_actividad: bool | None = None

    @model_validator(mode="after")
    def validar_preferencias(self):
        if (
            self.tema is None
            and self.correo_confirmacion_actividad is None
        ):
            raise ValueError(
                "Debes indicar al menos una preferencia."
            )

        if self.tema is not None and self.tema not in {
            "claro",
            "oscuro",
        }:
            raise ValueError(
                "El tema debe ser claro u oscuro."
            )

        return self
    