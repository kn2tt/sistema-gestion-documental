"""crear catalogo equipos actividades"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c9e2f4a7b610"
down_revision: Union[str, Sequence[str], None] = "f6a8b2c4d901"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:

    op.create_table(
        "activities_equipment",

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
            "part_number",
            sa.String(length=100),
            nullable=False
        ),

        sa.Column(
            "tiene_serial",
            sa.Boolean(),
            nullable=False,
            server_default=sa.false()
        ),

        sa.PrimaryKeyConstraint("id")
    )

    op.create_index(
        op.f("ix_activities_equipment_id"),
        "activities_equipment",
        ["id"],
        unique=False
    )


def downgrade() -> None:

    op.drop_index(
        op.f("ix_activities_equipment_id"),
        table_name="activities_equipment"
    )

    op.drop_table("activities_equipment")
