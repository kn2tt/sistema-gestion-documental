from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.activities.proyecto import ActivitiesProject


class ActivitiesProjectRepository:

    def __init__(self, db: Session):
        self.db = db

    def get_by_id(
        self,
        project_id: int
    ) -> ActivitiesProject | None:

        statement = select(ActivitiesProject).where(
            ActivitiesProject.id == project_id
        )

        return self.db.execute(statement).scalar_one_or_none()

    def get_by_client(
        self,
        client_id: int
    ) -> list[ActivitiesProject]:

        statement = (
            select(ActivitiesProject)
            .where(ActivitiesProject.cliente_id == client_id)
            .order_by(ActivitiesProject.nombre)
        )

        return list(
            self.db.execute(statement).scalars().all()
        )

    def get_by_client_active(
        self,
        client_id: int
    ) -> list[ActivitiesProject]:

        statement = (
            select(ActivitiesProject)
            .where(
                ActivitiesProject.cliente_id == client_id,
                ActivitiesProject.estado == "activo"
            )
            .order_by(ActivitiesProject.nombre)
        )

        return list(
            self.db.execute(statement).scalars().all()
        )

    def get_all(self) -> list[ActivitiesProject]:

        statement = select(ActivitiesProject).order_by(
            ActivitiesProject.nombre
        )

        return list(
            self.db.execute(statement).scalars().all()
        )

    def get_active(self) -> list[ActivitiesProject]:

        statement = (
            select(ActivitiesProject)
            .where(ActivitiesProject.estado == "activo")
            .order_by(ActivitiesProject.nombre)
        )

        return list(
            self.db.execute(statement).scalars().all()
        )

    def create(
        self,
        project: ActivitiesProject
    ) -> ActivitiesProject:

        self.db.add(project)
        self.db.commit()
        self.db.refresh(project)

        return project

    def update(
        self,
        project: ActivitiesProject
    ) -> ActivitiesProject:

        self.db.commit()
        self.db.refresh(project)

        return project

    def delete(
        self,
        project: ActivitiesProject
    ) -> None:

        self.db.delete(project)
        self.db.commit()
