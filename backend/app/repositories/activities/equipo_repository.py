from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.activities.equipo import ActivitiesEquipment


class ActivitiesEquipmentRepository:

    def __init__(self, db: Session):
        self.db = db

    def get_by_id(
        self,
        equipo_id: int
    ) -> ActivitiesEquipment | None:

        statement = select(ActivitiesEquipment).where(
            ActivitiesEquipment.id == equipo_id
        )

        return self.db.execute(statement).scalar_one_or_none()

    def get_all(self) -> list[ActivitiesEquipment]:

        statement = select(ActivitiesEquipment).order_by(
            ActivitiesEquipment.nombre
        )

        return list(
            self.db.execute(statement).scalars().all()
        )

    def create(
        self,
        equipo: ActivitiesEquipment
    ) -> ActivitiesEquipment:

        self.db.add(equipo)
        self.db.commit()
        self.db.refresh(equipo)

        return equipo

    def update(
        self,
        equipo: ActivitiesEquipment
    ) -> ActivitiesEquipment:

        self.db.commit()
        self.db.refresh(equipo)

        return equipo

    def delete(
        self,
        equipo: ActivitiesEquipment
    ) -> None:

        self.db.delete(equipo)
        self.db.commit()
