from sqlalchemy.orm import Session

from app.models.activities.cliente import ActivitiesClient

from app.repositories.activities.cliente_repository import (
    ActivitiesClientRepository,
)

from app.schemas.activities.cliente import (
    ActivitiesClientCreate,
    ActivitiesClientUpdate,
)


class ActivitiesClientService:

    def __init__(self, db: Session):
        self.repository = ActivitiesClientRepository(db)

    def get_by_id(
        self,
        client_id: int
    ) -> ActivitiesClient | None:

        return self.repository.get_by_id(client_id)

    def get_all(self) -> list[ActivitiesClient]:
        return self.repository.get_all()

    def get_active(self) -> list[ActivitiesClient]:
        return self.repository.get_active()

    def create(
        self,
        data: ActivitiesClientCreate
    ) -> ActivitiesClient:

        nombre = data.nombre.strip()

        if not nombre:
            raise ValueError(
                "El nombre del cliente es obligatorio."
            )

        ruc = data.ruc.strip() if data.ruc else None

        client = ActivitiesClient(
            nombre=nombre,
            ruc=ruc,
            activo=data.activo,
        )

        return self.repository.create(client)

    def update(
        self,
        client_id: int,
        data: ActivitiesClientUpdate
    ) -> ActivitiesClient:

        client = self.repository.get_by_id(client_id)

        if not client:
            raise ValueError("El cliente no existe.")

        cambios = data.model_dump(exclude_unset=True)

        for campo, valor in cambios.items():

            if campo == "nombre":
                valor = valor.strip() if valor is not None else valor

                if not valor:
                    raise ValueError(
                        "El nombre del cliente no puede estar vacío."
                    )

            elif campo == "ruc" and valor is not None:
                valor = valor.strip() or None

            setattr(client, campo, valor)

        return self.repository.update(client)

    def delete(self, client_id: int) -> None:

        client = self.repository.get_by_id(client_id)

        if not client:
            raise ValueError("El cliente no existe.")

        self.repository.delete(client)
