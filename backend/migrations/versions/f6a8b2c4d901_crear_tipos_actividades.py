"""crear tipos de actividades"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "f6a8b2c4d901"
down_revision: Union[str, Sequence[str], None] = "e5f7a9c2b314"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:

    op.create_table(
        "activities_types",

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
            "descripcion",
            sa.Text(),
            nullable=True
        ),

        sa.Column(
            "estado",
            sa.String(length=30),
            nullable=False
        ),

        sa.PrimaryKeyConstraint("id")
    )

    op.create_index(
        op.f("ix_activities_types_id"),
        "activities_types",
        ["id"],
        unique=False
    )


def downgrade() -> None:

    op.drop_index(
        op.f("ix_activities_types_id"),
        table_name="activities_types"
    )

    op.drop_table("activities_types")