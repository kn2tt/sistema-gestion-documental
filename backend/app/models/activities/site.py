from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class ActivitiesSite(Base):
    __tablename__ = "activities_sites"

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True
    )

    codigo: Mapped[str] = mapped_column(
        String(100),
        nullable=False
    )

    nombre: Mapped[str] = mapped_column(
        String(150),
        nullable=False
    )

    cliente_id: Mapped[int] = mapped_column(
        ForeignKey("activities_clients.id"),
        nullable=False,
        index=True
    )

    estado: Mapped[str] = mapped_column(
        String(30),
        nullable=False,
        default="activo"
    )
