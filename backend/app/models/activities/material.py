from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class ActivitiesMaterial(Base):
    __tablename__ = "activities_materials"

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True
    )

    nombre: Mapped[str] = mapped_column(
        String(150),
        nullable=False
    )

    tipo_especificacion: Mapped[str] = mapped_column(
        String(200),
        nullable=False
    )

    unidad_medida: Mapped[str] = mapped_column(
        String(50),
        nullable=False
    )
