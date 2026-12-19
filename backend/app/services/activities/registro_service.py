import re
import uuid

from datetime import datetime
from io import BytesIO
from pathlib import Path

from sqlalchemy.orm import Session

from app.core.storage import (
    subir_evidencia,
    eliminar_evidencia,
    generar_url_evidencia,
)

from app.models.activities.registro import (
    ActivitiesRecord,
    ActivitiesRecordEvidence,
    ActivitiesRecordReview,
)

from app.repositories.activities.registro_repository import (
    ActivitiesRecordRepository,
)

from app.schemas.activities.registro import (
    ActivitiesRecordCreate,
    ActivitiesRecordUpdate,
    ActivitiesRecordReviewCreate,
)


MAX_EVIDENCE_SIZE = 10 * 1024 * 1024

ALLOWED_EVIDENCE_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp",
}

ALLOWED_EVIDENCE_EXTENSIONS = {
    ".jpg",
    ".jpeg",
    ".png",
    ".webp",
}

ALLOWED_INITIAL_REVIEW_ACTIONS = {
    "envio",
    "agregar_evidencia",
}


class ActivitiesRecordService:

    def __init__(self, db: Session):
        self.db = db
        self.repository = ActivitiesRecordRepository(db)

    # =====================================================
    # UTILIDADES
    # =====================================================

    @staticmethod
    def _nombre_usuario(usuario):
        return (
            f"{usuario.nombre} {usuario.apellido}"
        ).strip()

    @staticmethod
    def _datos_registro(record):
        evidencias = (
            ActivitiesRecordRepository
            .get_evidences
        )

        return {
            "id": record.id,
            "usuario_id": record.usuario_id,
            "usuario_nombre": record.usuario_nombre,
            "fecha": (
                record.fecha.isoformat()
                if record.fecha else None
            ),
            "hora_inicio": record.hora_inicio,
            "hora_fin": record.hora_fin,
            "personal": record.personal,
            "cliente": record.cliente,
            "proyecto": record.proyecto,
            "actividades": record.actividades,
            "actividad_otro": record.actividad_otro,
            "site": record.site,
            "site_manual": record.site_manual,
            "descripcion": record.descripcion,
            "equipos": record.equipos,
            "materiales": record.materiales,
            "culminado": record.culminado,
            "avance": record.avance,
            "pendientes": record.pendientes,
            "estado": record.estado,
            "observacion": record.observacion,
            "revisado_por": record.revisado_por,
            "fecha_revision": (
                record.fecha_revision.isoformat()
                if record.fecha_revision else None
            ),
            "version": record.version,
            "evidencias": [
                {
                    "id": evidencia.id,
                    "nombre_archivo": evidencia.nombre_archivo,
                    "storage_key": evidencia.storage_key,
                    "tipo_contenido": evidencia.tipo_contenido,
                    "tamano_bytes": evidencia.tamano_bytes,
                    "activa": evidencia.activa,
                    "fecha_carga": (
                        evidencia.fecha_carga.isoformat()
                        if evidencia.fecha_carga else None
                    ),
                }
                for evidencia in self.repository.get_evidences(
                    record.id,
                    incluir_inactivas=True,
                )
            ],
        }

    def _registrar_historial(
        self,
        record,
        usuario_id,
        accion,
        estado_anterior,
        estado_nuevo,
        observacion=None,
    ):
        review = ActivitiesRecordReview(
            actividad_id=record.id,
            usuario_id=usuario_id,
            accion=accion,
            estado_anterior=estado_anterior,
            estado_nuevo=estado_nuevo,
            observacion=observacion,
            version=record.version,
            datos_snapshot=self._datos_registro(record),
        )

        self.repository.create_review(review)

    def _validar_propietario(
        self,
        record,
        usuario_id,
    ):
        if record.usuario_id != usuario_id:
            raise PermissionError(
                "No tienes permiso para acceder a este registro."
            )

    def _obtener_registro(self, record_id):
        record = self.repository.get_by_id(record_id)

        if not record:
            raise ValueError(
                "El registro de actividad no existe."
            )

        return record

    def _obtener_registro_bloqueado(self, record_id):
        record = self.repository.get_by_id_for_update(
            record_id
        )

        if not record:
            raise ValueError(
                "El registro de actividad no existe."
            )

        return record

    @staticmethod
    def _validar_estado(estado):
        estados_validos = {
            "pendiente",
            "aprobado",
            "observado",
        }

        if estado and estado not in estados_validos:
            raise ValueError(
                "El estado indicado no es válido."
            )

    def _validar_envio_inicial(self, record):
        """
        Permite agregar fotografías mientras el registro
        permanece en su primer envío.

        El historial inicial contiene la acción 'envio',
        por lo que no debe bloquear la carga de fotografías.
        """

        if record.version != 1:
            raise ValueError(
                "Ya no es posible agregar evidencias al envío inicial."
            )

        revisiones = self.repository.get_reviews(record.id)

        if not revisiones:
            raise ValueError(
                "No se encontró el historial del envío inicial."
            )

        if any(
            revision.accion not in ALLOWED_INITIAL_REVIEW_ACTIONS
            or revision.estado_nuevo != "pendiente"
            for revision in revisiones
        ):
            raise ValueError(
                "El envío inicial ya fue cerrado para agregar evidencias."
            )

    @staticmethod
    def _normalizar_nombre_archivo(nombre_archivo):
        nombre = Path(
            nombre_archivo or "fotografia"
        ).name

        nombre = re.sub(
            r"[^a-zA-Z0-9._-]",
            "_",
            nombre,
        )

        extension = Path(nombre).suffix.lower()

        if extension not in ALLOWED_EVIDENCE_EXTENSIONS:
            raise ValueError(
                "La extensión del archivo no es válida. "
                "Utiliza JPG, PNG o WEBP."
            )

        return nombre, extension

    @staticmethod
    def _validar_archivo(
        tipo_contenido,
        contenido,
    ):
        if not contenido:
            raise ValueError(
                "El archivo está vacío."
            )

        if len(contenido) > MAX_EVIDENCE_SIZE:
            raise ValueError(
                "Cada fotografía puede pesar como máximo 10 MB."
            )

        if tipo_contenido not in ALLOWED_EVIDENCE_TYPES:
            raise ValueError(
                "Formato no permitido. Utiliza JPG, PNG o WEBP."
            )

    # =====================================================
    # CONSULTAS
    # =====================================================

    def listar_mis_registros(
        self,
        usuario_id,
        estado=None,
    ):
        self._validar_estado(estado)

        return self.repository.get_by_user(
            usuario_id,
            estado,
        )

    def listar_registros(self, estado=None):
        self._validar_estado(estado)

        return self.repository.get_all(estado)

    def obtener_mi_registro(
        self,
        record_id,
        usuario_id,
    ):
        record = self._obtener_registro(record_id)

        self._validar_propietario(
            record,
            usuario_id,
        )

        return record

    def obtener_registro_admin(self, record_id):
        return self._obtener_registro(record_id)

    def obtener_historial(self, record_id):
        self._obtener_registro(record_id)

        return self.repository.get_reviews(record_id)

    # =====================================================
    # CREAR REGISTRO
    # =====================================================

    def crear_registro(
        self,
        data: ActivitiesRecordCreate,
        usuario,
    ):
        if not data.hora_inicio.strip():
            raise ValueError(
                "Debes indicar la hora de inicio."
            )

        if not data.hora_fin.strip():
            raise ValueError(
                "Debes indicar la hora de finalización."
            )

        if not data.descripcion.strip():
            raise ValueError(
                "Debes ingresar la descripción de la actividad."
            )

        record = ActivitiesRecord(
            usuario_id=usuario.id,
            usuario_nombre=self._nombre_usuario(usuario),
            fecha=data.fecha,
            hora_inicio=data.hora_inicio.strip(),
            hora_fin=data.hora_fin.strip(),
            personal=data.personal,
            cliente=data.cliente,
            proyecto=data.proyecto,
            actividades=data.actividades,
            actividad_otro=(
                data.actividad_otro.strip()
                if data.actividad_otro
                else None
            ),
            site=data.site,
            site_manual=data.site_manual,
            descripcion=data.descripcion.strip(),
            equipos=data.equipos,
            materiales=data.materiales,
            culminado=data.culminado,
            avance=(
                data.avance.strip()
                if data.avance
                else None
            ),
            pendientes=(
                data.pendientes.strip()
                if data.pendientes
                else None
            ),
            estado="pendiente",
            version=1,
        )

        try:
            self.repository.create(record)

            self._registrar_historial(
                record=record,
                usuario_id=usuario.id,
                accion="envio",
                estado_anterior=None,
                estado_nuevo="pendiente",
            )

            self.repository.commit()

            return record

        except Exception:
            self.repository.rollback()
            raise

    # =====================================================
    # CORREGIR REGISTRO OBSERVADO
    # =====================================================

    def actualizar_registro(
        self,
        record_id,
        usuario_id,
        data: ActivitiesRecordUpdate,
    ):
        record = self._obtener_registro_bloqueado(
            record_id
        )

        self._validar_propietario(
            record,
            usuario_id,
        )

        if record.estado != "observado":
            raise ValueError(
                "Solo puedes modificar registros observados."
            )

        if not data.descripcion.strip():
            raise ValueError(
                "Debes ingresar la descripción de la actividad."
            )

        try:
            record.fecha = data.fecha
            record.hora_inicio = data.hora_inicio.strip()
            record.hora_fin = data.hora_fin.strip()
            record.personal = data.personal
            record.cliente = data.cliente
            record.proyecto = data.proyecto
            record.actividades = data.actividades
            record.actividad_otro = (
                data.actividad_otro.strip()
                if data.actividad_otro
                else None
            )
            record.site = data.site
            record.site_manual = data.site_manual
            record.descripcion = data.descripcion.strip()
            record.equipos = data.equipos
            record.materiales = data.materiales
            record.culminado = data.culminado
            record.avance = (
                data.avance.strip()
                if data.avance
                else None
            )
            record.pendientes = (
                data.pendientes.strip()
                if data.pendientes
                else None
            )

            record.version += 1
            record.updated_at = datetime.utcnow()

            self.repository.update(record)

            self._registrar_historial(
                record=record,
                usuario_id=usuario_id,
                accion="correccion",
                estado_anterior="observado",
                estado_nuevo="observado",
                observacion=record.observacion,
            )

            self.repository.commit()

            return record

        except Exception:
            self.repository.rollback()
            raise

    # =====================================================
    # REENVIAR REGISTRO CORREGIDO
    # =====================================================

    def reenviar_registro(
        self,
        record_id,
        usuario_id,
    ):
        record = self._obtener_registro_bloqueado(
            record_id
        )

        self._validar_propietario(
            record,
            usuario_id,
        )

        if record.estado != "observado":
            raise ValueError(
                "Solo puedes reenviar registros observados."
            )

        try:
            record.estado = "pendiente"
            record.observacion = None
            record.revisado_por = None
            record.fecha_revision = None
            record.updated_at = datetime.utcnow()

            self.repository.update(record)

            self._registrar_historial(
                record=record,
                usuario_id=usuario_id,
                accion="reenviar",
                estado_anterior="observado",
                estado_nuevo="pendiente",
            )

            self.repository.commit()

            return record

        except Exception:
            self.repository.rollback()
            raise

    # =====================================================
    # AGREGAR EVIDENCIA
    # =====================================================

    def agregar_evidencia(
        self,
        record_id,
        usuario_id,
        nombre_archivo,
        tipo_contenido,
        contenido,
    ):
        record = self._obtener_registro_bloqueado(
            record_id
        )

        self._validar_propietario(
            record,
            usuario_id,
        )

        if record.estado == "pendiente":
            self._validar_envio_inicial(record)

        elif record.estado != "observado":
            raise ValueError(
                "No puedes agregar evidencias a un registro aprobado."
            )

        self._validar_archivo(
            tipo_contenido,
            contenido,
        )

        nombre, extension = self._normalizar_nombre_archivo(
            nombre_archivo
        )

        storage_key = (
            f"actividades/registros/{record.id}/"
            f"{uuid.uuid4().hex}{extension}"
        )

        archivo_subido = False

        try:
            subir_evidencia(
                BytesIO(contenido),
                storage_key,
                tipo_contenido,
            )

            archivo_subido = True

            evidencia = ActivitiesRecordEvidence(
                actividad_id=record.id,
                storage_key=storage_key,
                nombre_archivo=nombre,
                tipo_contenido=tipo_contenido,
                tamano_bytes=len(contenido),
                activa=True,
            )

            self.repository.create_evidence(evidencia)

            estado_actual = record.estado

            # Durante el envío inicial la versión sigue siendo 1.
            # En una corrección observada, cada cambio genera
            # una nueva versión del registro.
            if estado_actual == "observado":
                record.version += 1

            record.updated_at = datetime.utcnow()

            self.repository.update(record)

            self._registrar_historial(
                record=record,
                usuario_id=usuario_id,
                accion="agregar_evidencia",
                estado_anterior=estado_actual,
                estado_nuevo=estado_actual,
                observacion=(
                    f"Se agregó la evidencia: {nombre}"
                ),
            )

            self.repository.commit()

            return evidencia

        except Exception:
            self.repository.rollback()

            # La base de datos y R2 no comparten una transacción.
            # Si falla PostgreSQL, se intenta eliminar el objeto
            # que ya se había subido.
            if archivo_subido:
                try:
                    eliminar_evidencia(storage_key)
                except Exception:
                    # No se reemplaza el error original por
                    # un posible error de limpieza de R2.
                    pass

            raise

    # =====================================================
    # RETIRAR EVIDENCIA
    # =====================================================

    def retirar_evidencia(
        self,
        record_id,
        evidence_id,
        usuario_id,
    ):
        record = self._obtener_registro_bloqueado(
            record_id
        )

        self._validar_propietario(
            record,
            usuario_id,
        )

        if record.estado != "observado":
            raise ValueError(
                "Solo puedes retirar evidencias de registros observados."
            )

        evidencia = self.repository.get_evidence_by_id(
            evidence_id
        )

        if (
            evidencia is None
            or evidencia.actividad_id != record.id
            or not evidencia.activa
        ):
            raise ValueError(
                "La evidencia no existe."
            )

        try:
            self.repository.deactivate_evidence(
                evidencia
            )

            record.version += 1
            record.updated_at = datetime.utcnow()

            self.repository.update(record)

            self._registrar_historial(
                record=record,
                usuario_id=usuario_id,
                accion="retirar_evidencia",
                estado_anterior="observado",
                estado_nuevo="observado",
                observacion=(
                    f"Se retiró la evidencia: "
                    f"{evidencia.nombre_archivo}"
                ),
            )

            self.repository.commit()

            return {
                "mensaje": (
                    "La evidencia fue retirada del registro."
                )
            }

        except Exception:
            self.repository.rollback()
            raise

    # =====================================================
    # OBTENER URL DE EVIDENCIA
    # =====================================================

    def obtener_url_evidencia(
        self,
        record_id,
        evidence_id,
        usuario_id=None,
        es_admin=False,
    ):
        record = self._obtener_registro(record_id)

        if not es_admin:
            self._validar_propietario(
                record,
                usuario_id,
            )

        evidencia = self.repository.get_evidence_by_id(
            evidence_id
        )

        if (
            evidencia is None
            or evidencia.actividad_id != record.id
            or not evidencia.activa
        ):
            raise ValueError(
                "La evidencia no existe."
            )

        return generar_url_evidencia(
            evidencia.storage_key,
            expiracion=3600,
        )

    # =====================================================
    # REVISIÓN DEL ADMINISTRADOR
    # =====================================================

    def revisar_registro(
        self,
        record_id,
        administrador_id,
        data: ActivitiesRecordReviewCreate,
    ):
        record = self._obtener_registro_bloqueado(
            record_id
        )

        if record.estado != "pendiente":
            raise ValueError(
                "Solo se pueden revisar registros pendientes."
            )

        estado_anterior = record.estado

        try:
            if data.accion == "aprobar":
                record.estado = "aprobado"
                record.observacion = None

            elif data.accion == "observar":
                if (
                    not data.observacion
                    or not data.observacion.strip()
                ):
                    raise ValueError(
                        "Debes indicar el motivo de la observación."
                    )

                record.estado = "observado"
                record.observacion = data.observacion.strip()

            record.revisado_por = administrador_id
            record.fecha_revision = datetime.utcnow()
            record.updated_at = datetime.utcnow()

            self.repository.update(record)

            self._registrar_historial(
                record=record,
                usuario_id=administrador_id,
                accion=data.accion,
                estado_anterior=estado_anterior,
                estado_nuevo=record.estado,
                observacion=record.observacion,
            )

            self.repository.commit()

            return record

        except Exception:
            self.repository.rollback()
            raise