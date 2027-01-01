"""crear catalogo materiales actividades"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "d8f3a1b6c920"
down_revision: Union[str, Sequence[str], None] = "c9e2f4a7b610"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:

    op.create_table(
        "activities_materials",

        sa.Column(
            "id",
            sa.Integer(),
            nullable=False
        ),

        sa.Column(
            "nombre",
            sa.String(length=150),
            nullable=False
        ),

        sa.Column(
            "tipo_especificacion",
            sa.String(length=200),
            nullable=False
        ),

        sa.Column(
            "unidad_medida",
            sa.String(length=50),
            nullable=False
        ),

        sa.PrimaryKeyConstraint("id")
    )

    op.create_index(
        op.f("ix_activities_materials_id"),
        "activities_materials",
        ["id"],
        unique=False
    )


def downgrade() -> None:

    op.drop_index(
        op.f("ix_activities_materials_id"),
        table_name="activities_materials"
    )

    op.drop_table("activities_materials")
