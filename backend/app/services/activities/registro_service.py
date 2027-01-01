import re
import uuid
import logging
from decimal import Decimal

from datetime import datetime
from io import BytesIO
from pathlib import Path

from sqlalchemy.orm import Session

from app.core.storage import (
    subir_evidencia,
    eliminar_evidencia,
    descargar_evidencia_contenido,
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

from app.models.activities.normalizacion import (
    ActivitiesRecordNormalization,
)

from app.models.activities.registro_tipo import ActivitiesRecordType
from app.models.activities.registro_equipo import ActivitiesRecordEquipment
from app.models.activities.registro_material import ActivitiesRecordMaterial

from app.models.activities.site import ActivitiesSite
from app.models.activities.equipo import ActivitiesEquipment
from app.models.activities.material import ActivitiesMaterial
from app.models.activities.tipo_actividad import ActivitiesType

from app.services.notification_service import NotificationService

from app.services.mailjet_service import MailjetService

MAX_EVIDENCE_SIZE = 10 * 1024 * 1024
MAX_EVIDENCE_FILES = 20

ALLOWED_EVIDENCE_EXTENSIONS = {
    ".jpg",
    ".jpeg",
    ".png",
    ".webp",
}

MIME_BY_EXTENSION = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
}


logger = logging.getLogger(__name__)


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

    def _tiene_normalizacion_pendiente(self, actividad_id):
        return (
            self.db.query(ActivitiesRecordNormalization.id)
            .filter(
                ActivitiesRecordNormalization.actividad_id == actividad_id,
                ActivitiesRecordNormalization.estado == "pendiente",
            )
            .first()
            is not None
        )

    def _datos_registro(self, record):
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
            "normalizacion_pendiente": (
                self._tiene_normalizacion_pendiente(record.id)
            ),
            "observacion": record.observacion,
            "revisado_por": record.revisado_por,
            "fecha_revision": (
                record.fecha_revision.isoformat()
                if record.fecha_revision else None
            ),
            "version": record.version,
            "created_at": (
                record.created_at.isoformat()
                if record.created_at else None
            ),
            "updated_at": (
                record.updated_at.isoformat()
                if record.updated_at else None
            ),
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

    def _incrementar_version_correccion_si_corresponde(
        self,
        record,
    ):
        """
        Incrementa la versión una sola vez por cada ciclo
        de corrección posterior a una observación.
        """

        historial = self.repository.get_reviews(record.id)

        ultima_observacion = next(
            (
                item
                for item in reversed(historial)
                if item.accion == "observar"
            ),
            None,
        )

        if (
            ultima_observacion
            and record.version == ultima_observacion.version
        ):
            record.version += 1

        record.updated_at = datetime.utcnow()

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

    # =====================================================
    # NORMALIZACIONES PENDIENTES
    # =====================================================

    def _registrar_normalizaciones_pendientes(self, record):
        """
        Registra o actualiza los datos manuales que requieren
        normalización, conservando las normalizaciones ya resueltas
        cuando el valor original no ha cambiado.
        """

        pendientes = []

        if record.site_manual and record.site:
            pendientes.append((
                "site",
                0,
                dict(record.site),
            ))

        for indice, equipo in enumerate(record.equipos or []):
            if isinstance(equipo, dict) and equipo.get("equipoManual"):
                pendientes.append((
                    "equipo",
                    indice,
                    dict(equipo),
                ))

        for indice, material in enumerate(record.materiales or []):
            if isinstance(material, dict) and material.get("materialManual"):
                pendientes.append((
                    "material",
                    indice,
                    dict(material),
                ))

        if record.actividad_otro and record.actividad_otro.strip():
            pendientes.append((
                "tipo_actividad",
                0,
                {"nombre": record.actividad_otro.strip()},
            ))

        existentes = (
            self.db.query(ActivitiesRecordNormalization)
            .filter(
                ActivitiesRecordNormalization.actividad_id == record.id
            )
            .all()
        )

        por_clave = {
            (item.tipo, item.indice): item
            for item in existentes
        }

        claves_actuales = set()

        nuevas = []

        for tipo, indice, valor_original in pendientes:
            clave = (tipo, indice)
            claves_actuales.add(clave)

            anterior = por_clave.get(clave)

            if anterior:
                if (
                    anterior.estado == "normalizado"
                    and anterior.valor_original == valor_original
                ):
                    continue

                if (
                    anterior.estado != "normalizado"
                    and anterior.valor_original == valor_original
                ):
                    continue

                if anterior.estado == "normalizado":
                    anterior.estado = "pendiente"
                    anterior.normalizado_por = None
                    anterior.fecha_normalizacion = None
                    anterior.site_id = None
                    anterior.equipo_id = None
                    anterior.material_id = None
                    anterior.tipo_actividad_id = None

                anterior.valor_original = valor_original
                anterior.updated_at = datetime.utcnow()
                continue

            nuevas.append(
                ActivitiesRecordNormalization(
                    actividad_id=record.id,
                    tipo=tipo,
                    indice=indice,
                    valor_original=valor_original,
                    estado="pendiente",
                )
            )

        # Las normalizaciones pendientes que ya no corresponden
        # a datos manuales se eliminan. Las resueltas se conservan.
        for item in existentes:
            clave = (item.tipo, item.indice)

            if (
                item.estado != "normalizado"
                and clave not in claves_actuales
            ):
                self.db.delete(item)

        if nuevas:
            self.db.add_all(nuevas)

        self.db.flush()

        return nuevas


    # =====================================================
    # SINCRONIZACIÓN DE RELACIONES CON CATÁLOGOS
    # =====================================================

    def _sincronizar_relaciones_catalogos(self, record):
        """
        Sincroniza los datos JSON del registro con las relaciones
        oficiales de Sites, tipos, equipos y materiales.

        Los elementos manuales sin ID permanecen sin relación
        hasta que sean normalizados.
        """

        # -------------------------------------------------
        # SITE
        # -------------------------------------------------

        site_id = None

        if not record.site_manual and isinstance(record.site, dict):
            site_id = record.site.get("id")

        if site_id:
            site = self.db.get(ActivitiesSite, int(site_id))

            if not site:
                raise ValueError(
                    "El Site seleccionado ya no existe en el catálogo."
                )

            cliente_id = (record.cliente or {}).get("id")

            if cliente_id and site.cliente_id != int(cliente_id):
                raise ValueError(
                    "El Site seleccionado no pertenece al cliente."
                )

            record.site_id = site.id
        else:
            record.site_id = None

        # -------------------------------------------------
        # EQUIPOS
        # -------------------------------------------------

        self.db.query(ActivitiesRecordEquipment).filter(
            ActivitiesRecordEquipment.actividad_id == record.id
        ).delete(synchronize_session=False)

        for indice, equipo_data in enumerate(record.equipos or []):
            if not isinstance(equipo_data, dict):
                continue

            equipo_id = equipo_data.get("id")

            if not equipo_id:
                continue

            equipo = self.db.get(
                ActivitiesEquipment,
                int(equipo_id),
            )

            if not equipo:
                raise ValueError(
                    f"El equipo de la posición {indice + 1} "
                    "ya no existe en el catálogo."
                )

            serial = (
                equipo_data.get("serialNumber")
                or equipo_data.get("serial_number")
                or None
            )

            if equipo.tiene_serial and not serial:
                raise ValueError(
                    f"El equipo {equipo.nombre} requiere número de serie."
                )

            self.db.add(
                ActivitiesRecordEquipment(
                    actividad_id=record.id,
                    equipo_id=equipo.id,
                    orden=indice,
                    serial_number=serial,
                )
            )

        # -------------------------------------------------
        # MATERIALES
        # -------------------------------------------------

        self.db.query(ActivitiesRecordMaterial).filter(
            ActivitiesRecordMaterial.actividad_id == record.id
        ).delete(synchronize_session=False)

        for indice, material_data in enumerate(record.materiales or []):
            if not isinstance(material_data, dict):
                continue

            material_id = material_data.get("id")

            if not material_id:
                continue

            material = self.db.get(
                ActivitiesMaterial,
                int(material_id),
            )

            if not material:
                raise ValueError(
                    f"El material de la posición {indice + 1} "
                    "ya no existe en el catálogo."
                )

            cantidad = Decimal(
                str(material_data.get("cantidad") or 0)
            )

            if cantidad <= 0:
                raise ValueError(
                    f"La cantidad del material {material.nombre} "
                    "debe ser mayor que cero."
                )

            self.db.add(
                ActivitiesRecordMaterial(
                    actividad_id=record.id,
                    material_id=material.id,
                    orden=indice,
                    cantidad=cantidad,
                )
            )

        # -------------------------------------------------
        # TIPOS DE ACTIVIDAD
        # -------------------------------------------------

        self.db.query(ActivitiesRecordType).filter(
            ActivitiesRecordType.actividad_id == record.id
        ).delete(synchronize_session=False)

        tipos_vinculados = set()

        for indice, actividad_data in enumerate(record.actividades or []):
            if isinstance(actividad_data, dict):
                tipo_id = actividad_data.get("id")
                nombre = actividad_data.get("nombre")
            else:
                valor = str(actividad_data).strip()
                tipo_id = int(valor) if valor.isdigit() else None
                nombre = None if tipo_id else valor

            tipo = None

            if tipo_id:
                tipo = self.db.get(ActivitiesType, tipo_id)
            elif nombre:
                tipo = self.db.query(ActivitiesType).filter(
                    ActivitiesType.nombre == nombre
                ).first()

            if not tipo:
                if tipo_id:
                    raise ValueError(
                        f"El tipo de actividad con ID {tipo_id} "
                        "ya no existe en el catálogo."
                    )

                # Los nombres libres sin correspondencia permanecen
                # sin relación; no se inventan identificadores.
                continue

            if tipo.id in tipos_vinculados:
                continue

            tipos_vinculados.add(tipo.id)

            self.db.add(
                ActivitiesRecordType(
                    actividad_id=record.id,
                    tipo_actividad_id=tipo.id,
                    orden=indice,
                )
            )

        self.db.flush()

    # =====================================================
    # VALIDACIÓN DE EVIDENCIAS
    # =====================================================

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
        extension,
    ):
        if not contenido:
            raise ValueError(
                "El archivo está vacío."
            )

        if len(contenido) > MAX_EVIDENCE_SIZE:
            raise ValueError(
                "Cada fotografía puede pesar como máximo 10 MB."
            )

        mime_esperado = MIME_BY_EXTENSION.get(extension)

        if not mime_esperado:
            raise ValueError(
                "El formato de la fotografía no está permitido."
            )

        mime_declarado = (
            (tipo_contenido or "")
            .split(";")[0]
            .strip()
            .lower()
        )

        if mime_declarado == "image/jpg":
            mime_declarado = "image/jpeg"

        if mime_declarado not in (
            "",
            "application/octet-stream",
            mime_esperado,
        ):
            raise ValueError(
                "El tipo de contenido no coincide con la extensión."
            )

        if extension in (".jpg", ".jpeg"):
            firma_valida = (
                len(contenido) >= 3
                and contenido[:3] == b"\xff\xd8\xff"
            )

        elif extension == ".png":
            firma_valida = contenido.startswith(
                b"\x89PNG\r\n\x1a\n"
            )

        elif extension == ".webp":
            firma_valida = (
                len(contenido) >= 12
                and contenido[:4] == b"RIFF"
                and contenido[8:12] == b"WEBP"
            )

        else:
            firma_valida = False

        if not firma_valida:
            raise ValueError(
                "El contenido del archivo no corresponde "
                "a una imagen JPG, PNG o WEBP válida."
            )

        return mime_esperado

    @staticmethod
    def _preparar_evidencias(archivos):
        if not archivos:
            raise ValueError(
                "Debes subir al menos una evidencia fotográfica."
            )

        if len(archivos) > MAX_EVIDENCE_FILES:
            raise ValueError(
                f"Puedes adjuntar como máximo "
                f"{MAX_EVIDENCE_FILES} fotografías por envío."
            )

        preparados = []

        for archivo in archivos:
            nombre, extension = (
                ActivitiesRecordService._normalizar_nombre_archivo(
                    archivo.get("nombre_archivo")
                )
            )

            contenido = archivo.get("contenido") or b""

            mime = (
                ActivitiesRecordService._validar_archivo(
                    archivo.get("tipo_contenido"),
                    contenido,
                    extension,
                )
            )

            preparados.append({
                "nombre_archivo": nombre,
                "extension": extension,
                "tipo_contenido": mime,
                "contenido": contenido,
            })

        return preparados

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

        registros = self.repository.get_all(estado)

        return [
            self._datos_registro(registro)
            for registro in registros
        ]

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
        record = self._obtener_registro(record_id)

        return self._datos_registro(record)

    def obtener_historial(self, record_id):
        self._obtener_registro(record_id)

        return self.repository.get_reviews(record_id)

    # =====================================================
    # CREAR REGISTRO CON TODAS SUS EVIDENCIAS
    # =====================================================

    def crear_registro(
        self,
        data: ActivitiesRecordCreate,
        usuario,
        archivos,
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

        evidencias_preparadas = (
            self._preparar_evidencias(archivos)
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

        archivos_subidos = []

        try:
            self.repository.create(record)

            self._sincronizar_relaciones_catalogos(record)

            self._registrar_normalizaciones_pendientes(record)

            for archivo in evidencias_preparadas:
                storage_key = (
                    f"actividades/registros/{record.id}/"
                    f"{uuid.uuid4().hex}"
                    f"{archivo['extension']}"
                )

                subir_evidencia(
                    BytesIO(archivo["contenido"]),
                    storage_key,
                    archivo["tipo_contenido"],
                )

                archivos_subidos.append(storage_key)

                evidencia = ActivitiesRecordEvidence(
                    actividad_id=record.id,
                    storage_key=storage_key,
                    nombre_archivo=archivo["nombre_archivo"],
                    tipo_contenido=archivo["tipo_contenido"],
                    tamano_bytes=len(archivo["contenido"]),
                    activa=True,
                )

                self.repository.create_evidence(evidencia)

            self._registrar_historial(
                record=record,
                usuario_id=usuario.id,
                accion="envio",
                estado_anterior=None,
                estado_nuevo="pendiente",
            )

            self.repository.commit()

            # Notificar a los administradores.
            NotificationService.crear_para_rol(
                db=self.db,
                rol="administrador",
                tipo="actividad_enviada",
                titulo="Nueva actividad pendiente",
                mensaje=(
                    f"{record.usuario_nombre} envió un registro "
                    "de actividad para su revisión."
                ),
                actor_id=usuario.id,
                entidad_tipo="actividad",
                entidad_id=record.id,
            )

            NotificationService.persistir(self.db)

            # Enviar confirmación únicamente al técnico que creó
            # una actividad nueva y tiene habilitada esta preferencia.
            # Un fallo de Mailjet nunca debe invalidar el registro.
            try:
                MailjetService.enviar_confirmacion_actividad(
                    usuario=usuario,
                    actividad=record,
                )
            except Exception:
                logger.exception(
                    "No se pudo enviar la confirmación de la actividad #%s.",
                    record.id,
                )

            return record

        except Exception:
            self.repository.rollback()

            # PostgreSQL y R2 no comparten transacción.
            # Si falla el envío, limpiar los objetos ya cargados.
            for storage_key in archivos_subidos:
                try:
                    eliminar_evidencia(storage_key)
                except Exception:
                    pass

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

            self._incrementar_version_correccion_si_corresponde(
                record
            )

            self._sincronizar_relaciones_catalogos(record)
            self._registrar_normalizaciones_pendientes(record)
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

        evidencias_activas = self.repository.get_evidences(
            record.id
        )

        if not evidencias_activas:
            raise ValueError(
                "Debes conservar o agregar al menos "
                "una evidencia antes de reenviar."
            )

        try:
            record.estado = "pendiente"
            record.observacion = None
            record.revisado_por = None
            record.fecha_revision = None
            record.updated_at = datetime.utcnow()

            # Eliminar únicamente las normalizaciones que siguen pendientes.
            # Las que ya fueron resueltas deben conservar sus vínculos al catálogo.
            self.db.query(ActivitiesRecordNormalization).filter(
                ActivitiesRecordNormalization.actividad_id == record.id,
                ActivitiesRecordNormalization.estado != "normalizado",
            ).delete(synchronize_session=False)

            self.db.flush()

            # Registrar nuevamente los datos manuales que todavía requieren
            # normalización, evitando duplicar los elementos ya resueltos.
            self._registrar_normalizaciones_pendientes(record)
            self._sincronizar_relaciones_catalogos(record)
            self.repository.update(record)

            self._registrar_historial(
                record=record,
                usuario_id=usuario_id,
                accion="reenviar",
                estado_anterior="observado",
                estado_nuevo="pendiente",
            )

            self.repository.commit()

            # Notificar a los administradores.
            NotificationService.crear_para_rol(
                db=self.db,
                rol="administrador",
                tipo="actividad_reenviada",
                titulo="Actividad corregida y reenviada",
                mensaje=(
                    f"{record.usuario_nombre} corrigió y reenvió "
                    "un registro de actividad para su revisión."
                ),
                actor_id=usuario_id,
                entidad_tipo="actividad",
                entidad_id=record.id,
            )

            NotificationService.persistir(self.db)

            return record

        except Exception:
            self.repository.rollback()
            raise

    # =====================================================
    # AGREGAR EVIDENCIA DURANTE UNA CORRECCIÓN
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

        if record.estado != "observado":
            raise ValueError(
                "Solo puedes agregar evidencias "
                "a registros observados."
            )

        if (
            len(self.repository.get_evidences(record.id))
            >= MAX_EVIDENCE_FILES
        ):
            raise ValueError(
                f"El registro ya tiene el máximo de "
                f"{MAX_EVIDENCE_FILES} evidencias activas."
            )

        nombre, extension = self._normalizar_nombre_archivo(
            nombre_archivo
        )

        mime = self._validar_archivo(
            tipo_contenido,
            contenido,
            extension,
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
                mime,
            )

            archivo_subido = True

            evidencia = ActivitiesRecordEvidence(
                actividad_id=record.id,
                storage_key=storage_key,
                nombre_archivo=nombre,
                tipo_contenido=mime,
                tamano_bytes=len(contenido),
                activa=True,
            )

            self.repository.create_evidence(evidencia)

            self._incrementar_version_correccion_si_corresponde(
                record
            )

            self.repository.update(record)

            self._registrar_historial(
                record=record,
                usuario_id=usuario_id,
                accion="agregar_evidencia",
                estado_anterior="observado",
                estado_nuevo="observado",
                observacion=(
                    f"Se agregó la evidencia: {nombre}"
                ),
            )

            self.repository.commit()

            return evidencia

        except Exception:
            self.repository.rollback()

            if archivo_subido:
                try:
                    eliminar_evidencia(storage_key)
                except Exception:
                    pass

            raise

    # =====================================================
    # RETIRAR EVIDENCIA DURANTE UNA CORRECCIÓN
    # =====================================================

    def retirar_evidencia(
        self,
        record_id,
        evidence_id,
        usuario_id,
    ):
        record = self._obtener_registro_bloqueado(record_id)

        self._validar_propietario(
            record,
            usuario_id,
        )

        if record.estado != "observado":
            raise ValueError(
                "Solo puedes retirar evidencias de registros observados."
            )

        evidencia = self.repository.get_evidence_by_id(evidence_id)

        if (
            evidencia is None
            or evidencia.actividad_id != record.id
            or not evidencia.activa
        ):
            raise ValueError("La evidencia no existe.")

        storage_key = evidencia.storage_key
        tipo_contenido = evidencia.tipo_contenido

        # Conservar temporalmente el archivo para poder restaurarlo
        # si falla la actualización de la base de datos.
        contenido_respaldo = descargar_evidencia_contenido(storage_key)

        # Retirar físicamente el objeto de Cloudflare R2.
        eliminar_evidencia(storage_key)

        try:
            self.repository.deactivate_evidence(evidencia)

            self._incrementar_version_correccion_si_corresponde(
                record
            )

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
                "mensaje": "La evidencia fue retirada correctamente."
            }

        except Exception:
            self.repository.rollback()

            # Si falla la base de datos, restaurar el archivo en R2
            # para no dejar una evidencia activa sin su archivo.
            try:
                subir_evidencia(
                    BytesIO(contenido_respaldo),
                    storage_key,
                    tipo_contenido,
                )
            except Exception as error:
                raise RuntimeError(
                    "No se pudo completar la operación ni restaurar "
                    "la evidencia en Cloudflare R2. Es necesario revisar "
                    "el almacenamiento."
                ) from error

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

        evidencias_activas = self.repository.get_evidences(
            record.id
        )

        if not evidencias_activas:
            raise ValueError(
                "No se puede revisar el registro porque "
                "no tiene evidencias fotográficas activas."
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

            # Notificar al técnico responsable.
            if data.accion == "aprobar":

                NotificationService.crear_para_usuario(
                    db=self.db,
                    usuario_id=record.usuario_id,
                    tipo="actividad_aprobada",
                    titulo="Actividad aprobada",
                    mensaje=(
                        f"Tu registro de actividad #{record.id} "
                        "fue aprobado por el administrador."
                    ),
                    actor_id=administrador_id,
                    entidad_tipo="actividad",
                    entidad_id=record.id,
                )

            elif data.accion == "observar":

                NotificationService.crear_para_usuario(
                    db=self.db,
                    usuario_id=record.usuario_id,
                    tipo="actividad_observada",
                    titulo="Actividad observada",
                    mensaje=(
                        f"Tu registro de actividad #{record.id} "
                        "fue observado. Revisa las observaciones "
                        "y realiza las correcciones correspondientes."
                    ),
                    actor_id=administrador_id,
                    entidad_tipo="actividad",
                    entidad_id=record.id,
                )

            NotificationService.persistir(self.db)

            return record

        except Exception:
            self.repository.rollback()
            raise
