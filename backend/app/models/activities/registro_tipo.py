from sqlalchemy import ForeignKey, Integer, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class ActivitiesRecordType(Base):
    __tablename__ = "activities_record_types"

    __table_args__ = (
        UniqueConstraint(
            "actividad_id",
            "orden",
            name="uq_activities_record_types_orden",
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

    tipo_actividad_id: Mapped[int] = mapped_column(
        ForeignKey("activities_types.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    orden: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
    )

    registro: Mapped["ActivitiesRecord"] = relationship(
        back_populates="tipos_relacionados",
    )

    tipo: Mapped["ActivitiesType"] = relationship(
        "ActivitiesType",
    )