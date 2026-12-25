from sqlalchemy.orm import Session

from app.models.activities.tipo_actividad import ActivitiesType
from app.models.activities.registro_tipo import ActivitiesRecordType
from app.models.activities.normalizacion import ActivitiesRecordNormalization

from app.repositories.activities.tipo_actividad_repository import (
    ActivitiesTypeRepository,
)

from app.schemas.activities.tipo_actividad import (
    ActivitiesTypeCreate,
    ActivitiesTypeUpdate,
)


class ActivitiesTypeService:

    def __init__(self, db: Session):
        self.db = db
        self.repository = ActivitiesTypeRepository(db)

    def get_by_id(self, tipo_id: int) -> ActivitiesType | None:
        return self.repository.get_by_id(tipo_id)

    def get_all(self) -> list[ActivitiesType]:
        return self.repository.get_all()

    def get_active(self) -> list[ActivitiesType]:
        return self.repository.get_active()

    def create(self, data: ActivitiesTypeCreate) -> ActivitiesType:

        nombre = data.nombre.strip()

        if not nombre:
            raise ValueError("El nombre del tipo de actividad es obligatorio.")

        descripcion = (
            data.descripcion.strip()
            if data.descripcion and data.descripcion.strip()
            else None
        )

        tipo = ActivitiesType(
            nombre=nombre,
            descripcion=descripcion,
            estado=data.estado,
        )

        return self.repository.create(tipo)

    def update(
        self,
        tipo_id: int,
        data: ActivitiesTypeUpdate
    ) -> ActivitiesType:

        tipo = self.repository.get_by_id(tipo_id)

        if not tipo:
            raise ValueError("El tipo de actividad no existe.")

        cambios = data.model_dump(exclude_unset=True)

        if "nombre" in cambios:

            nombre = cambios["nombre"]

            if nombre is None or not nombre.strip():
                raise ValueError(
                    "El nombre del tipo de actividad es obligatorio."
                )

            cambios["nombre"] = nombre.strip()

        if "descripcion" in cambios:

            descripcion = cambios["descripcion"]

            cambios["descripcion"] = (
                descripcion.strip()
                if descripcion and descripcion.strip()
                else None
            )

        for campo, valor in cambios.items():
            setattr(tipo, campo, valor)

        return self.repository.update(tipo)

    def delete(self, tipo_id: int) -> None:
        tipo = self.repository.get_by_id(tipo_id)

        if not tipo:
            raise ValueError("El tipo de actividad no existe.")

        utilizado = self.db.query(ActivitiesRecordType.id).filter(
            ActivitiesRecordType.tipo_actividad_id == tipo_id
        ).first()

        normalizado = self.db.query(
            ActivitiesRecordNormalization.id
        ).filter(
            ActivitiesRecordNormalization.tipo_actividad_id == tipo_id
        ).first()

        if utilizado or normalizado:
            raise ValueError(
                "No se puede eliminar este tipo de actividad porque "
                "está vinculado a uno o más registros."
            )

        self.repository.delete(tipo)