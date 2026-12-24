from decimal import Decimal

from sqlalchemy import (
    ForeignKey,
    Integer,
    Numeric,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class ActivitiesRecordMaterial(Base):
    __tablename__ = "activities_record_materials"

    __table_args__ = (
        UniqueConstraint(
            "actividad_id",
            "orden",
            name="uq_activities_record_materials_orden",
        ),
    )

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

    material_id: Mapped[int] = mapped_column(
        ForeignKey("activities_materials.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    orden: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
    )

    cantidad: Mapped[Decimal] = mapped_column(
        Numeric(12, 3),
        nullable=False,
    )

    registro: Mapped["ActivitiesRecord"] = relationship(
        back_populates="materiales_relacionados",
    )

    material: Mapped["ActivitiesMaterial"] = relationship(
        "ActivitiesMaterial",
    )