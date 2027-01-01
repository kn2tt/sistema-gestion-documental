"""crear sites actividades"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "e5f7a9c2b314"
down_revision: Union[str, Sequence[str], None] = "d4c8a21f7b90"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:

    op.create_table(
        "activities_sites",

        sa.Column(
            "id",
            sa.Integer(),
            nullable=False
        ),

        sa.Column(
            "codigo",
            sa.String(length=100),
            nullable=False
        ),

        sa.Column(
            "nombre",
            sa.String(length=150),
            nullable=False
        ),

        sa.Column(
            "cliente_id",
            sa.Integer(),
            nullable=False
        ),

        sa.Column(
            "estado",
            sa.String(length=30),
            nullable=False
        ),

        sa.ForeignKeyConstraint(
            ["cliente_id"],
            ["activities_clients.id"]
        ),

        sa.PrimaryKeyConstraint("id")
    )

    op.create_index(
        op.f("ix_activities_sites_id"),
        "activities_sites",
        ["id"],
        unique=False
    )

    op.create_index(
        op.f("ix_activities_sites_cliente_id"),
        "activities_sites",
        ["cliente_id"],
        unique=False
    )


def downgrade() -> None:

    op.drop_index(
        op.f("ix_activities_sites_cliente_id"),
        table_name="activities_sites"
    )

    op.drop_index(
        op.f("ix_activities_sites_id"),
        table_name="activities_sites"
    )

    op.drop_table("activities_sites")
