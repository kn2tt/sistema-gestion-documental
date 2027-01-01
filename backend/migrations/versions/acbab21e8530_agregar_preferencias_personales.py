"""agregar preferencias personales"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "acbab21e8530"
down_revision: Union[str, Sequence[str], None] = "a7c9e2f4b610"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "usuarios",
        sa.Column(
            "tema",
            sa.String(length=10),
            server_default=sa.text("'claro'"),
            nullable=False,
        ),
    )

    op.add_column(
        "usuarios",
        sa.Column(
            "correo_confirmacion_actividad",
            sa.Boolean(),
            server_default=sa.text("true"),
            nullable=False,
        ),
    )


def downgrade() -> None:
    op.drop_column(
        "usuarios",
        "correo_confirmacion_actividad",
    )

    op.drop_column(
        "usuarios",
        "tema",
    )