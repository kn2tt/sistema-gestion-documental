from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.activities.tipo_actividad import ActivitiesType


class ActivitiesTypeRepository:

    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, tipo_id: int) -> ActivitiesType | None:

        statement = select(ActivitiesType).where(
            ActivitiesType.id == tipo_id
        )

        return self.db.execute(statement).scalar_one_or_none()

    def get_all(self) -> list[ActivitiesType]:

        statement = select(ActivitiesType).order_by(
            ActivitiesType.nombre
        )

        return list(self.db.execute(statement).scalars().all())

    def get_active(self) -> list[ActivitiesType]:

        statement = (
            select(ActivitiesType)
            .where(ActivitiesType.estado == "activo")
            .order_by(ActivitiesType.nombre)
        )

        return list(self.db.execute(statement).scalars().all())

    def create(self, tipo: ActivitiesType) -> ActivitiesType:

        self.db.add(tipo)
        self.db.commit()
        self.db.refresh(tipo)

        return tipo

    def update(self, tipo: ActivitiesType) -> ActivitiesType:

        self.db.commit()
        self.db.refresh(tipo)

        return tipo

    def delete(self, tipo: ActivitiesType) -> None:

        self.db.delete(tipo)
        self.db.commit()