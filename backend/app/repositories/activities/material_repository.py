from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.activities.material import ActivitiesMaterial


class ActivitiesMaterialRepository:

    def __init__(self, db: Session):
        self.db = db

    def get_by_id(
        self,
        material_id: int
    ) -> ActivitiesMaterial | None:

        statement = select(ActivitiesMaterial).where(
            ActivitiesMaterial.id == material_id
        )

        return self.db.execute(statement).scalar_one_or_none()

    def get_all(self) -> list[ActivitiesMaterial]:

        statement = select(ActivitiesMaterial).order_by(
            ActivitiesMaterial.nombre,
            ActivitiesMaterial.tipo_especificacion
        )

        return list(
            self.db.execute(statement).scalars().all()
        )

    def create(
        self,
        material: ActivitiesMaterial
    ) -> ActivitiesMaterial:

        self.db.add(material)
        self.db.commit()
        self.db.refresh(material)

        return material

    def update(
        self,
        material: ActivitiesMaterial
    ) -> ActivitiesMaterial:

        self.db.commit()
        self.db.refresh(material)

        return material

    def delete(
        self,
        material: ActivitiesMaterial
    ) -> None:

        self.db.delete(material)
        self.db.commit()
