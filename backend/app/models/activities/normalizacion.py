from datetime import datetime

from sqlalchemy import (
    DateTime,
    ForeignKey,
    Integer,
    JSON,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class ActivitiesRecordNormalization(Base):
    __tablename__ = "activities_record_normalizations"

    __table_args__ = (
        UniqueConstraint(
            "actividad_id",
            "tipo",
            "indice",
            name="uq_activities_record_normalization_item",
        ),
    )

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True,
    )

    actividad_id: Mapped[int] = mapped_column(
        ForeignKey(
            "activities_records.id",
            ondelete="CASCADE",
        ),
        nullable=False,
        index=True,
    )

    # site, equipo, material o tipo_actividad
    tipo: Mapped[str] = mapped_column(
        String(30),
        nullable=False,
    )

    # Permite identificar elementos dentro de listas JSON.
    # Para site y actividad_otro se utiliza 0.
    indice: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
    )

    # Copia del dato original ingresado por el técnico.
    # Nunca se reemplaza durante la normalización.
    valor_original: Mapped[dict] = mapped_column(
        JSON,
        nullable=False,
    )

    estado: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="pendiente",
        server_default="pendiente",
    )

    site_id: Mapped[int | None] = mapped_column(
        ForeignKey(
            "activities_sites.id",
            ondelete="SET NULL",
        ),
        nullable=True,
    )

    equipo_id: Mapped[int | None] = mapped_column(
        ForeignKey(
            "activities_equipment.id",
            ondelete="SET NULL",
        ),
        nullable=True,
    )

    material_id: Mapped[int | None] = mapped_column(
        ForeignKey(
            "activities_materials.id",
            ondelete="SET NULL",
        ),
        nullable=True,
    )

    tipo_actividad_id: Mapped[int | None] = mapped_column(
        ForeignKey(
            "activities_types.id",
            ondelete="SET NULL",
        ),
        nullable=True,
    )

    normalizado_por: Mapped[int | None] = mapped_column(
        ForeignKey(
            "usuarios.id",
            ondelete="SET NULL",
        ),
        nullable=True,
    )

    fecha_normalizacion: Mapped[datetime | None] = mapped_column(
        DateTime,
        nullable=True,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        nullable=False,
        default=datetime.utcnow,
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        nullable=False,
        default=datetime.utcnow,
        onupdate=datetime.utcnow,
    )
