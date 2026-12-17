from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.activities.cliente import ActivitiesClient


class ActivitiesClientRepository:

    def __init__(self, db: Session):
        self.db = db

    def get_by_id(
        self,
        client_id: int
    ) -> ActivitiesClient | None:

        statement = select(ActivitiesClient).where(
            ActivitiesClient.id == client_id
        )

        return self.db.execute(statement).scalar_one_or_none()

    def get_all(self) -> list[ActivitiesClient]:

        statement = select(ActivitiesClient).order_by(
            ActivitiesClient.nombre
        )

        return list(
            self.db.execute(statement).scalars().all()
        )

    def get_active(self) -> list[ActivitiesClient]:

        statement = (
            select(ActivitiesClient)
            .where(ActivitiesClient.activo.is_(True))
            .order_by(ActivitiesClient.nombre)
        )

        return list(
            self.db.execute(statement).scalars().all()
        )

    def create(
        self,
        client: ActivitiesClient
    ) -> ActivitiesClient:

        self.db.add(client)
        self.db.commit()
        self.db.refresh(client)

        return client

    def update(
        self,
        client: ActivitiesClient
    ) -> ActivitiesClient:

        self.db.commit()
        self.db.refresh(client)

        return client

    def delete(
        self,
        client: ActivitiesClient
    ) -> None:

        self.db.delete(client)
        self.db.commit()
