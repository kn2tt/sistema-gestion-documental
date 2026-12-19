from sqlalchemy import Boolean, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class ActivitiesEquipment(Base):
    __tablename__ = "activities_equipment"

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True
    )

    nombre: Mapped[str] = mapped_column(
        String(150),
        nullable=False
    )

    part_number: Mapped[str] = mapped_column(
        String(100),
        nullable=False
    )

    tiene_serial: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False
    )
