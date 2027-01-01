from sqlalchemy.orm import Session

from app.models.activities.personal import Personal
from app.repositories.activities.personal_repository import (
    PersonalRepository,
)
from app.schemas.activities.personal import (
    PersonalCreate,
    PersonalUpdate,
)


class PersonalService:

    def __init__(self, db: Session):
        self.repository = PersonalRepository(db)

    def get_by_id(self, personal_id: int) -> Personal | None:
        return self.repository.get_by_id(personal_id)

    def get_all(self) -> list[Personal]:
        return self.repository.get_all()

    def get_active(self) -> list[Personal]:
        return self.repository.get_active()

    def create(self, data: PersonalCreate) -> Personal:
        personal = Personal(
            nombres=data.nombres.strip(),
            apellidos=data.apellidos.strip(),
            documento_identidad=(
                data.documento_identidad.strip()
                if data.documento_identidad
                else None
            ),
            activo=data.activo,
        )

        if not personal.nombres or not personal.apellidos:
            raise ValueError(
                "Los nombres y apellidos son obligatorios."
            )

        return self.repository.create(personal)

    def update(
        self,
        personal_id: int,
        data: PersonalUpdate
    ) -> Personal:

        personal = self.repository.get_by_id(personal_id)

        if not personal:
            raise ValueError("El personal no existe.")

        cambios = data.model_dump(exclude_unset=True)

        for campo, valor in cambios.items():

            if campo in ("nombres", "apellidos"):
                valor = valor.strip() if valor is not None else valor

                if not valor:
                    raise ValueError(
                        "Los nombres y apellidos no pueden estar vacíos."
                    )

            elif campo == "documento_identidad" and valor is not None:
                valor = valor.strip() or None

            setattr(personal, campo, valor)

        return self.repository.update(personal)

    def delete(self, personal_id: int) -> None:
        personal = self.repository.get_by_id(personal_id)

        if not personal:
            raise ValueError("El personal no existe.")

        self.repository.delete(personal)
