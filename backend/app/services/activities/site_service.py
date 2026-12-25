from sqlalchemy.orm import Session

from app.models.activities.site import ActivitiesSite
from app.models.activities.cliente import ActivitiesClient
from app.models.activities.registro import ActivitiesRecord
from app.models.activities.normalizacion import ActivitiesRecordNormalization

from app.repositories.activities.site_repository import (
    ActivitiesSiteRepository,
)

from app.repositories.activities.cliente_repository import (
    ActivitiesClientRepository,
)

from app.schemas.activities.site import (
    ActivitiesSiteCreate,
    ActivitiesSiteUpdate,
)


class ActivitiesSiteService:

    def __init__(self, db: Session):
        self.db = db
        self.repository = ActivitiesSiteRepository(db)
        self.client_repository = ActivitiesClientRepository(db)

    def get_by_id(self, site_id: int) -> ActivitiesSite | None:
        return self.repository.get_by_id(site_id)

    def get_by_client(self, client_id: int) -> list[ActivitiesSite]:
        return self.repository.get_by_client(client_id)

    def get_by_client_active(self, client_id: int) -> list[ActivitiesSite]:
        return self.repository.get_by_client_active(client_id)

    def get_all(self) -> list[ActivitiesSite]:
        return self.repository.get_all()

    def get_active(self) -> list[ActivitiesSite]:
        return self.repository.get_active()

    def _validar_cliente(self, client_id: int) -> ActivitiesClient:

        client = self.client_repository.get_by_id(client_id)

        if not client:
            raise ValueError("El cliente indicado no existe.")

        if not client.activo:
            raise ValueError(
                "No se puede asociar un site a un cliente inactivo."
            )

        return client

    def create(self, data: ActivitiesSiteCreate) -> ActivitiesSite:

        self._validar_cliente(data.cliente_id)

        codigo = data.codigo.strip()
        nombre = data.nombre.strip()

        if not codigo:
            raise ValueError("El código del site es obligatorio.")

        if not nombre:
            raise ValueError("El nombre del site es obligatorio.")

        site = ActivitiesSite(
            codigo=codigo,
            nombre=nombre,
            cliente_id=data.cliente_id,
            estado=data.estado,
        )

        return self.repository.create(site)

    def update(
        self,
        site_id: int,
        data: ActivitiesSiteUpdate
    ) -> ActivitiesSite:

        site = self.repository.get_by_id(site_id)

        if not site:
            raise ValueError("El site no existe.")

        cambios = data.model_dump(exclude_unset=True)

        cliente_id = cambios.get("cliente_id", site.cliente_id)
        self._validar_cliente(cliente_id)

        for campo in ("codigo", "nombre"):

            if campo in cambios:

                valor = cambios[campo]

                if valor is None or not valor.strip():
                    raise ValueError(
                        f"El campo {campo} del site es obligatorio."
                    )

                cambios[campo] = valor.strip()

        for campo, valor in cambios.items():
            setattr(site, campo, valor)

        return self.repository.update(site)

    def delete(self, site_id: int) -> None:
        site = self.repository.get_by_id(site_id)

        if not site:
            raise ValueError("El site no existe.")

        utilizado = self.db.query(
            ActivitiesRecord.id
        ).filter(
            ActivitiesRecord.site_id == site_id
        ).first()

        normalizado = self.db.query(
            ActivitiesRecordNormalization.id
        ).filter(
            ActivitiesRecordNormalization.site_id == site_id
        ).first()

        if utilizado or normalizado:
            raise ValueError(
                "No se puede eliminar este site porque "
                "está vinculado a uno o más registros."
            )

        self.repository.delete(site)
