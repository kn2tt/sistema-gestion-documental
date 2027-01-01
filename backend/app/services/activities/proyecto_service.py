from sqlalchemy.orm import Session

from app.models.activities.proyecto import ActivitiesProject
from app.models.activities.cliente import ActivitiesClient

from app.repositories.activities.proyecto_repository import (
    ActivitiesProjectRepository,
)

from app.repositories.activities.cliente_repository import (
    ActivitiesClientRepository,
)

from app.schemas.activities.proyecto import (
    ActivitiesProjectCreate,
    ActivitiesProjectUpdate,
)


class ActivitiesProjectService:

    def __init__(self, db: Session):
        self.repository = ActivitiesProjectRepository(db)
        self.client_repository = ActivitiesClientRepository(db)

    def get_by_id(
        self,
        project_id: int
    ) -> ActivitiesProject | None:

        return self.repository.get_by_id(project_id)

    def get_by_client(
        self,
        client_id: int
    ) -> list[ActivitiesProject]:

        return self.repository.get_by_client(client_id)

    def get_by_client_active(
        self,
        client_id: int
    ) -> list[ActivitiesProject]:

        return self.repository.get_by_client_active(client_id)

    def get_all(self) -> list[ActivitiesProject]:
        return self.repository.get_all()

    def get_active(self) -> list[ActivitiesProject]:
        return self.repository.get_active()

    def _validar_cliente(
        self,
        client_id: int
    ) -> ActivitiesClient:

        client = self.client_repository.get_by_id(client_id)

        if not client:
            raise ValueError(
                "El cliente indicado no existe."
            )

        if not client.activo:
            raise ValueError(
                "No se puede asociar un proyecto a un cliente inactivo."
            )

        return client

    def create(
        self,
        data: ActivitiesProjectCreate
    ) -> ActivitiesProject:

        self._validar_cliente(data.cliente_id)

        nombre = data.nombre.strip()

        if not nombre:
            raise ValueError(
                "El nombre del proyecto es obligatorio."
            )

        descripcion = (
            data.descripcion.strip()
            if data.descripcion
            else None
        )

        project = ActivitiesProject(
            cliente_id=data.cliente_id,
            nombre=nombre,
            descripcion=descripcion or None,
            fecha_inicio=data.fecha_inicio,
            fecha_fin=data.fecha_fin,
            estado=data.estado,
        )

        return self.repository.create(project)

    def update(
        self,
        project_id: int,
        data: ActivitiesProjectUpdate
    ) -> ActivitiesProject:

        project = self.repository.get_by_id(project_id)

        if not project:
            raise ValueError(
                "El proyecto no existe."
            )

        cambios = data.model_dump(exclude_unset=True)

        cliente_id = cambios.get(
            "cliente_id",
            project.cliente_id
        )

        self._validar_cliente(cliente_id)

        nombre = cambios.get("nombre", project.nombre)

        if nombre is not None:
            nombre = nombre.strip()

            if not nombre:
                raise ValueError(
                    "El nombre del proyecto no puede estar vacío."
                )

            cambios["nombre"] = nombre

        if "descripcion" in cambios:
            descripcion = cambios["descripcion"]

            cambios["descripcion"] = (
                descripcion.strip() or None
                if descripcion
                else None
            )

        fecha_inicio = cambios.get(
            "fecha_inicio",
            project.fecha_inicio
        )

        fecha_fin = cambios.get(
            "fecha_fin",
            project.fecha_fin
        )

        if (
            fecha_inicio is not None
            and fecha_fin is not None
            and fecha_fin < fecha_inicio
        ):
            raise ValueError(
                "La fecha de fin no puede ser anterior a la fecha de inicio."
            )

        for campo, valor in cambios.items():
            setattr(project, campo, valor)

        return self.repository.update(project)

    def delete(self, project_id: int) -> None:

        project = self.repository.get_by_id(project_id)

        if not project:
            raise ValueError(
                "El proyecto no existe."
            )

        self.repository.delete(project)
