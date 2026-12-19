from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.activities.site import ActivitiesSite


class ActivitiesSiteRepository:

    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, site_id: int) -> ActivitiesSite | None:

        statement = select(ActivitiesSite).where(
            ActivitiesSite.id == site_id
        )

        return self.db.execute(statement).scalar_one_or_none()

    def get_by_client(self, client_id: int) -> list[ActivitiesSite]:

        statement = (
            select(ActivitiesSite)
            .where(ActivitiesSite.cliente_id == client_id)
            .order_by(ActivitiesSite.nombre)
        )

        return list(self.db.execute(statement).scalars().all())

    def get_by_client_active(self, client_id: int) -> list[ActivitiesSite]:

        statement = (
            select(ActivitiesSite)
            .where(
                ActivitiesSite.cliente_id == client_id,
                ActivitiesSite.estado == "activo"
            )
            .order_by(ActivitiesSite.nombre)
        )

        return list(self.db.execute(statement).scalars().all())

    def get_all(self) -> list[ActivitiesSite]:

        statement = select(ActivitiesSite).order_by(
            ActivitiesSite.nombre
        )

        return list(self.db.execute(statement).scalars().all())

    def get_active(self) -> list[ActivitiesSite]:

        statement = (
            select(ActivitiesSite)
            .where(ActivitiesSite.estado == "activo")
            .order_by(ActivitiesSite.nombre)
        )

        return list(self.db.execute(statement).scalars().all())

    def create(self, site: ActivitiesSite) -> ActivitiesSite:

        self.db.add(site)
        self.db.commit()
        self.db.refresh(site)

        return site

    def update(self, site: ActivitiesSite) -> ActivitiesSite:

        self.db.commit()
        self.db.refresh(site)

        return site

    def delete(self, site: ActivitiesSite) -> None:

        self.db.delete(site)
        self.db.commit()
