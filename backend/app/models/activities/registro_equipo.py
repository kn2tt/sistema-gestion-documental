from sqlalchemy import ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class ActivitiesRecordEquipment(Base):
    __tablename__ = "activities_record_equipment"

    __table_args__ = (
        UniqueConstraint(
            "actividad_id",
            "orden",
            name="uq_activities_record_equipment_orden",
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

    equipo_id: Mapped[int] = mapped_column(
        ForeignKey("activities_equipment.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    orden: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
    )

    serial_number: Mapped[str | None] = mapped_column(
        String(150),
        nullable=True,
    )

    registro: Mapped["ActivitiesRecord"] = relationship(
        back_populates="equipos_relacionados",
    )

    equipo: Mapped["ActivitiesEquipment"] = relationship(
        "ActivitiesEquipment",
    )