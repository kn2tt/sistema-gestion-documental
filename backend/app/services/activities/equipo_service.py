from sqlalchemy.orm import Session

from app.models.activities.equipo import ActivitiesEquipment
from app.models.activities.registro_equipo import ActivitiesRecordEquipment
from app.models.activities.normalizacion import ActivitiesRecordNormalization

from app.repositories.activities.equipo_repository import (
    ActivitiesEquipmentRepository,
)

from app.schemas.activities.equipo import (
    ActivitiesEquipmentCreate,
    ActivitiesEquipmentUpdate,
)


class ActivitiesEquipmentService:

    def __init__(self, db: Session):
        self.db = db
        self.repository = ActivitiesEquipmentRepository(db)

    def get_by_id(
        self,
        equipo_id: int
    ) -> ActivitiesEquipment | None:

        return self.repository.get_by_id(equipo_id)

    def get_all(self) -> list[ActivitiesEquipment]:

        return self.repository.get_all()

    def create(
        self,
        data: ActivitiesEquipmentCreate
    ) -> ActivitiesEquipment:

        nombre = data.nombre.strip()
        part_number = data.part_number.strip()

        if not nombre:
            raise ValueError(
                "El nombre del equipo es obligatorio."
            )

        if not part_number:
            raise ValueError(
                "El Part Number es obligatorio."
            )

        equipo = ActivitiesEquipment(
            nombre=nombre,
            part_number=part_number,
            tiene_serial=data.tiene_serial,
        )

        return self.repository.create(equipo)

    def update(
        self,
        equipo_id: int,
        data: ActivitiesEquipmentUpdate
    ) -> ActivitiesEquipment:

        equipo = self.repository.get_by_id(equipo_id)

        if not equipo:
            raise ValueError("El equipo no existe.")

        cambios = data.model_dump(exclude_unset=True)

        if "nombre" in cambios:

            nombre = cambios["nombre"]

            if nombre is None or not nombre.strip():
                raise ValueError(
                    "El nombre del equipo es obligatorio."
                )

            cambios["nombre"] = nombre.strip()

        if "part_number" in cambios:

            part_number = cambios["part_number"]

            if part_number is None or not part_number.strip():
                raise ValueError(
                    "El Part Number es obligatorio."
                )

            cambios["part_number"] = part_number.strip()

        for campo, valor in cambios.items():
            setattr(equipo, campo, valor)

        return self.repository.update(equipo)

    def delete(self, equipo_id: int) -> None:
        equipo = self.repository.get_by_id(equipo_id)

        if not equipo:
            raise ValueError("El equipo no existe.")

        utilizado = self.db.query(
            ActivitiesRecordEquipment.id
        ).filter(
            ActivitiesRecordEquipment.equipo_id == equipo_id
        ).first()

        normalizado = self.db.query(
            ActivitiesRecordNormalization.id
        ).filter(
            ActivitiesRecordNormalization.equipo_id == equipo_id
        ).first()

        if utilizado or normalizado:
            raise ValueError(
                "No se puede eliminar este equipo porque "
                "está vinculado a uno o más registros."
            )

        self.repository.delete(equipo)
