from datetime import date, datetime

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class ActivitiesRecord(Base):
    __tablename__ = "activities_records"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True,
    )

    usuario_id: Mapped[int] = mapped_column(
        ForeignKey("usuarios.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    usuario_nombre: Mapped[str] = mapped_column(
        String(201),
        nullable=False,
    )

    fecha: Mapped[date] = mapped_column(
        Date,
        nullable=False,
    )

    hora_inicio: Mapped[str] = mapped_column(
        String(10),
        nullable=False,
    )

    hora_fin: Mapped[str] = mapped_column(
        String(10),
        nullable=False,
    )

    personal: Mapped[dict] = mapped_column(
        JSON,
        nullable=False,
    )

    cliente: Mapped[dict] = mapped_column(
        JSON,
        nullable=False,
    )

    proyecto: Mapped[dict | None] = mapped_column(
        JSON,
        nullable=True,
    )

    actividades: Mapped[list] = mapped_column(
        JSON,
        nullable=False,
    )

    actividad_otro: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    site: Mapped[dict] = mapped_column(
        JSON,
        nullable=False,
    )

    site_manual: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False,
    )

    site_id: Mapped[int | None] = mapped_column(
        ForeignKey("activities_sites.id", ondelete="RESTRICT"),
        nullable=True,
        index=True,
    )

    site_catalogo: Mapped["ActivitiesSite | None"] = relationship(
        "ActivitiesSite",
        foreign_keys=[site_id],
    )

    descripcion: Mapped[str] = mapped_column(
        Text,
        nullable=False,
    )

    equipos: Mapped[list] = mapped_column(
        JSON,
        nullable=False,
    )

    materiales: Mapped[list] = mapped_column(
        JSON,
        nullable=False,
    )

    culminado: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
    )

    avance: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    pendientes: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    estado: Mapped[str] = mapped_column(
        String(20),
        default="pendiente",
        server_default="pendiente",
        nullable=False,
        index=True,
    )

    observacion: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    revisado_por: Mapped[int | None] = mapped_column(
        ForeignKey("usuarios.id", ondelete="SET NULL"),
        nullable=True,
    )

    fecha_revision: Mapped[datetime | None] = mapped_column(
        DateTime,
        nullable=True,
    )

    version: Mapped[int] = mapped_column(
        Integer,
        default=1,
        server_default="1",
        nullable=False,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow,
        nullable=False,
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow,
        onupdate=datetime.utcnow,
        nullable=False,
    )

    evidencias: Mapped[list["ActivitiesRecordEvidence"]] = relationship(
        back_populates="registro",
        cascade="all, delete-orphan",
        order_by="ActivitiesRecordEvidence.id",
    )

    revisiones: Mapped[list["ActivitiesRecordReview"]] = relationship(
        back_populates="registro",
        cascade="all, delete-orphan",
        order_by="ActivitiesRecordReview.id",
    )

    tipos_relacionados: Mapped[list["ActivitiesRecordType"]] = relationship(
        back_populates="registro",
        cascade="all, delete-orphan",
        order_by="ActivitiesRecordType.orden",
    )

    equipos_relacionados: Mapped[list["ActivitiesRecordEquipment"]] = relationship(
        back_populates="registro",
        cascade="all, delete-orphan",
        order_by="ActivitiesRecordEquipment.orden",
    )

    materiales_relacionados: Mapped[list["ActivitiesRecordMaterial"]] = relationship(
        back_populates="registro",
        cascade="all, delete-orphan",
        order_by="ActivitiesRecordMaterial.orden",
    )



class ActivitiesRecordEvidence(Base):
    __tablename__ = "activities_record_evidences"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True,
    )

    actividad_id: Mapped[int] = mapped_column(
        ForeignKey("activities_records.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    storage_key: Mapped[str] = mapped_column(
        String(500),
        nullable=False,
    )

    nombre_archivo: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )

    tipo_contenido: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
    )

    tamano_bytes: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    activa: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
        server_default="true",
        nullable=False,
    )

    fecha_carga: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow,
        nullable=False,
    )

    registro: Mapped["ActivitiesRecord"] = relationship(
        back_populates="evidencias",
    )


class ActivitiesRecordReview(Base):
    __tablename__ = "activities_record_reviews"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True,
    )

    actividad_id: Mapped[int] = mapped_column(
        ForeignKey("activities_records.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    usuario_id: Mapped[int | None] = mapped_column(
        ForeignKey("usuarios.id", ondelete="SET NULL"),
        nullable=True,
    )

    accion: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
    )

    estado_anterior: Mapped[str | None] = mapped_column(
        String(20),
        nullable=True,
    )

    estado_nuevo: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
    )

    observacion: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    version: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    datos_snapshot: Mapped[dict] = mapped_column(
        JSON,
        nullable=False,
    )

    fecha: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow,
        nullable=False,
    )

    registro: Mapped["ActivitiesRecord"] = relationship(
        back_populates="revisiones",
    )
