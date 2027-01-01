from sqlalchemy import Boolean, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Personal(Base):
    __tablename__ = "activities_personal"

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True
    )

    nombres: Mapped[str] = mapped_column(
        String(120),
        nullable=False
    )

    apellidos: Mapped[str] = mapped_column(
        String(120),
        nullable=False
    )

    documento_identidad: Mapped[str | None] = mapped_column(
        String(20),
        nullable=True
    )

    activo: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
        nullable=False
    )
