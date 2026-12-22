from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.activities.normalizacion import (
    ActivitiesRecordNormalization,
)

from app.models.activities.registro import ActivitiesRecord
from app.models.activities.site import ActivitiesSite
from app.models.activities.equipo import ActivitiesEquipment
from app.models.activities.material import ActivitiesMaterial
from app.models.activities.tipo_actividad import ActivitiesType


class ActivitiesRecordNormalizationService:

    def __init__(self, db: Session):
        self.db = db

    # =====================================================
    # CONSULTAR NORMALIZACIONES
    # =====================================================

    def listar_por_actividad(self, actividad_id: int):

        registro = self.db.get(
            ActivitiesRecord,
            actividad_id,
        )

        if not registro:
            raise ValueError(
                "El registro de actividad no existe."
            )

        normalizaciones = self.db.execute(
            select(ActivitiesRecordNormalization)
            .where(
                ActivitiesRecordNormalization.actividad_id
                == actividad_id
            )
            .order_by(
                ActivitiesRecordNormalization.tipo,
                ActivitiesRecordNormalization.indice,
            )
        ).scalars().all()

        return [
            self._serializar(item)
            for item in normalizaciones
        ]

    @staticmethod
    def _serializar(item):

        return {
            "id": item.id,
            "actividad_id": item.actividad_id,
            "tipo": item.tipo,
            "indice": item.indice,
            "valor_original": item.valor_original,
            "estado": item.estado,
            "site_id": item.site_id,
            "equipo_id": item.equipo_id,
            "material_id": item.material_id,
            "tipo_actividad_id": item.tipo_actividad_id,
            "normalizado_por": item.normalizado_por,
            "fecha_normalizacion": (
                item.fecha_normalizacion.isoformat()
                if item.fecha_normalizacion else None
            ),
        }

    # =====================================================
    # VALIDACIONES
    # =====================================================

    @staticmethod
    def _obtener_nombre(valor_original):

        nombre = (
            valor_original.get("nombre")
            or valor_original.get("nombreEquipo")
            or ""
        )

        nombre = str(nombre).strip()

        if not nombre:
            raise ValueError(
                "El dato original no contiene un nombre válido."
            )

        return nombre

    def _obtener_registro(self, actividad_id):

        registro = self.db.get(
            ActivitiesRecord,
            actividad_id,
        )

        if not registro:
            raise ValueError(
                "El registro de actividad no existe."
            )

        return registro

    def _obtener_normalizacion(self, normalizacion_id):

        item = self.db.get(
            ActivitiesRecordNormalization,
            normalizacion_id,
        )

        if not item:
            raise ValueError(
                "La normalización solicitada no existe."
            )

        if item.estado == "normalizado":
            raise ValueError(
                "Este dato ya fue normalizado."
            )

        return item

    # =====================================================
    # VINCULAR ELEMENTO EXISTENTE
    # =====================================================

    def _vincular_existente(
        self,
        item,
        catalogo_id,
    ):

        modelos = {
            "site": (ActivitiesSite, "site_id"),
            "equipo": (ActivitiesEquipment, "equipo_id"),
            "material": (ActivitiesMaterial, "material_id"),
            "tipo_actividad": (
                ActivitiesType,
                "tipo_actividad_id",
            ),
        }

        configuracion = modelos.get(item.tipo)

        if not configuracion:
            raise ValueError(
                "El tipo de normalización no es válido."
            )

        modelo, campo_id = configuracion

        catalogo = self.db.get(
            modelo,
            catalogo_id,
        )

        if not catalogo:
            raise ValueError(
                "El elemento seleccionado no existe en el catálogo."
            )

        if item.tipo == "site":
            registro = self._obtener_registro(
                item.actividad_id
            )

            cliente_id = (
                registro.cliente.get("id")
                if isinstance(registro.cliente, dict)
                else None
            )

            if catalogo.cliente_id != cliente_id:
                raise ValueError(
                    "El site seleccionado no pertenece "
                    "al cliente de la actividad."
                )

        setattr(item, campo_id, catalogo.id)

    # =====================================================
    # CREAR ELEMENTO NUEVO EN CATÁLOGO
    # =====================================================

    def _crear_en_catalogo(
        self,
        item,
        datos,
    ):

        original = item.valor_original or {}

        nombre = (
            datos.nombre.strip()
            if datos.nombre and datos.nombre.strip()
            else self._obtener_nombre(original)
        )

        if item.tipo == "site":

            registro = self._obtener_registro(
                item.actividad_id
            )

            cliente_id = (
                registro.cliente.get("id")
                if isinstance(registro.cliente, dict)
                else None
            )

            if not cliente_id:
                raise ValueError(
                    "No se pudo identificar el cliente "
                    "de la actividad para crear el site."
                )

            codigo = (
                datos.codigo.strip()
                if datos.codigo and datos.codigo.strip()
                else str(original.get("codigo") or "").strip()
            )

            if not codigo:
                raise ValueError(
                    "Debes indicar el código del site."
                )

            catalogo = ActivitiesSite(
                codigo=codigo,
                nombre=nombre,
                cliente_id=cliente_id,
                estado="activo",
            )

            self.db.add(catalogo)
            self.db.flush()

            item.site_id = catalogo.id

        elif item.tipo == "equipo":

            part_number = (
                datos.part_number.strip()
                if datos.part_number and datos.part_number.strip()
                else str(original.get("partNumber") or "").strip()
            )

            if not part_number:
                raise ValueError(
                    "Debes indicar el Part Number del equipo."
                )

            tiene_serial = (
                datos.tiene_serial
                if datos.tiene_serial is not None
                else bool(original.get("requiereSerialNumber"))
            )

            catalogo = ActivitiesEquipment(
                nombre=nombre,
                part_number=part_number,
                tiene_serial=tiene_serial,
            )

            self.db.add(catalogo)
            self.db.flush()

            item.equipo_id = catalogo.id

        elif item.tipo == "material":

            tipo = (
                datos.tipo_especificacion.strip()
                if datos.tipo_especificacion
                and datos.tipo_especificacion.strip()
                else str(original.get("tipo") or "").strip()
            )

            medida = (
                datos.unidad_medida.strip()
                if datos.unidad_medida
                and datos.unidad_medida.strip()
                else str(original.get("medida") or "").strip()
            )

            if not tipo or not medida:
                raise ValueError(
                    "Debes indicar el tipo o especificación "
                    "y la unidad de medida del material."
                )

            catalogo = ActivitiesMaterial(
                nombre=nombre,
                tipo_especificacion=tipo,
                unidad_medida=medida,
            )

            self.db.add(catalogo)
            self.db.flush()

            item.material_id = catalogo.id

        elif item.tipo == "tipo_actividad":

            descripcion = (
                datos.descripcion.strip()
                if datos.descripcion
                and datos.descripcion.strip()
                else None
            )

            catalogo = ActivitiesType(
                nombre=nombre,
                descripcion=descripcion,
                estado="activo",
            )

            self.db.add(catalogo)
            self.db.flush()

            item.tipo_actividad_id = catalogo.id

        else:
            raise ValueError(
                "El tipo de normalización no es válido."
            )

    # =====================================================
    # RESOLVER NORMALIZACIÓN
    # =====================================================

    def _obtener_catalogo_vinculado(self, item):
        modelos = {
            "site": (ActivitiesSite, item.site_id),
            "equipo": (ActivitiesEquipment, item.equipo_id),
            "material": (ActivitiesMaterial, item.material_id),
            "tipo_actividad": (
                ActivitiesType,
                item.tipo_actividad_id,
            ),
        }

        modelo, catalogo_id = modelos[item.tipo]

        catalogo = self.db.get(modelo, catalogo_id)

        if not catalogo:
            raise ValueError(
                "No se pudo recuperar el elemento del catálogo."
            )

        return catalogo

    def _actualizar_dato_registro(self, item, catalogo):
        registro = self._obtener_registro(item.actividad_id)
        original = item.valor_original or {}

        if item.tipo == "site":
            registro.site = {
                "id": catalogo.id,
                "codigo": catalogo.codigo,
                "nombre": catalogo.nombre,
                "clienteNombre": original.get("clienteNombre", ""),
            }
            registro.site_manual = False

        elif item.tipo == "equipo":
            equipos = [
                dict(equipo)
                for equipo in (registro.equipos or [])
            ]

            if item.indice >= len(equipos):
                raise ValueError(
                    "No se encontró el equipo que debe normalizarse."
                )

            equipo = equipos[item.indice]

            equipo.update({
                "id": catalogo.id,
                "nombre": catalogo.nombre,
                "partNumber": catalogo.part_number,
                "equipoManual": False,
                "requiereSerialNumber": catalogo.tiene_serial,
            })

            equipos[item.indice] = equipo
            registro.equipos = equipos

        elif item.tipo == "material":
            materiales = [
                dict(material)
                for material in (registro.materiales or [])
            ]

            if item.indice >= len(materiales):
                raise ValueError(
                    "No se encontró el material que debe normalizarse."
                )

            material = materiales[item.indice]

            material.update({
                "id": catalogo.id,
                "nombre": catalogo.nombre,
                "tipo": catalogo.tipo_especificacion,
                "medida": catalogo.unidad_medida,
                "materialManual": False,
            })

            materiales[item.indice] = material
            registro.materiales = materiales

        elif item.tipo == "tipo_actividad":
            registro.actividad_otro = catalogo.nombre

        registro.updated_at = datetime.utcnow()

    def resolver(
        self,
        normalizacion_id: int,
        usuario_id: int,
        datos,
    ):
        item = self._obtener_normalizacion(
            normalizacion_id
        )

        try:
            if datos.crear and datos.catalogo_id:
                raise ValueError(
                    "Selecciona vincular un elemento existente "
                    "o crear uno nuevo, no ambas opciones."
                )

            if datos.crear:
                self._crear_en_catalogo(
                    item,
                    datos,
                )

            elif datos.catalogo_id:
                self._vincular_existente(
                    item,
                    datos.catalogo_id,
                )

            else:
                raise ValueError(
                    "Debes seleccionar un elemento del catálogo "
                    "o indicar que deseas crear uno nuevo."
                )

            catalogo = self._obtener_catalogo_vinculado(item)

            self._actualizar_dato_registro(
                item,
                catalogo,
            )

            item.estado = "normalizado"
            item.normalizado_por = usuario_id
            item.fecha_normalizacion = datetime.utcnow()
            item.updated_at = datetime.utcnow()

            self.db.commit()
            self.db.refresh(item)

            return self._serializar(item)

        except Exception:
            self.db.rollback()
            raise
