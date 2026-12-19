from sqlalchemy.orm import Session

from app.models.activities.material import ActivitiesMaterial

from app.repositories.activities.material_repository import (
    ActivitiesMaterialRepository,
)

from app.schemas.activities.material import (
    ActivitiesMaterialCreate,
    ActivitiesMaterialUpdate,
)


class ActivitiesMaterialService:

    def __init__(self, db: Session):
        self.repository = ActivitiesMaterialRepository(db)

    def get_by_id(
        self,
        material_id: int
    ) -> ActivitiesMaterial | None:

        return self.repository.get_by_id(material_id)

    def get_all(self) -> list[ActivitiesMaterial]:

        return self.repository.get_all()

    def create(
        self,
        data: ActivitiesMaterialCreate
    ) -> ActivitiesMaterial:

        nombre = data.nombre.strip()
        tipo = data.tipo_especificacion.strip()
        unidad = data.unidad_medida.strip()

        if not nombre:
            raise ValueError("El nombre del material es obligatorio.")

        if not tipo:
            raise ValueError(
                "El tipo o especificación del material es obligatorio."
            )

        if not unidad:
            raise ValueError(
                "La unidad de medida es obligatoria."
            )

        material = ActivitiesMaterial(
            nombre=nombre,
            tipo_especificacion=tipo,
            unidad_medida=unidad,
        )

        return self.repository.create(material)

    def update(
        self,
        material_id: int,
        data: ActivitiesMaterialUpdate
    ) -> ActivitiesMaterial:

        material = self.repository.get_by_id(material_id)

        if not material:
            raise ValueError("El material no existe.")

        cambios = data.model_dump(exclude_unset=True)

        campos_obligatorios = {
            "nombre": "El nombre del material es obligatorio.",
            "tipo_especificacion": (
                "El tipo o especificación del material es obligatorio."
            ),
            "unidad_medida": "La unidad de medida es obligatoria.",
        }

        for campo, mensaje in campos_obligatorios.items():

            if campo in cambios:

                valor = cambios[campo]

                if valor is None or not valor.strip():
                    raise ValueError(mensaje)

                cambios[campo] = valor.strip()

        for campo, valor in cambios.items():
            setattr(material, campo, valor)

        return self.repository.update(material)

    def delete(self, material_id: int) -> None:

        material = self.repository.get_by_id(material_id)

        if not material:
            raise ValueError("El material no existe.")

        self.repository.delete(material)
