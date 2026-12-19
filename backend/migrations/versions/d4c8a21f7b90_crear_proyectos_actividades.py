"""crear proyectos actividades

Revision ID: d4c8a21f7b90
Revises: 2acb6c50141a
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "d4c8a21f7b90"
down_revision: Union[str, Sequence[str], None] = "2acb6c50141a"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:

    op.create_table(
        "activities_projects",

        sa.Column(
            "id",
            sa.Integer(),
            nullable=False
        ),

        sa.Column(
            "cliente_id",
            sa.Integer(),
            nullable=False
        ),

        sa.Column(
            "nombre",
            sa.String(length=200),
            nullable=False
        ),

        sa.Column(
            "descripcion",
            sa.Text(),
            nullable=True
        ),

        sa.Column(
            "fecha_inicio",
            sa.Date(),
            nullable=True
        ),

        sa.Column(
            "fecha_fin",
            sa.Date(),
            nullable=True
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
        op.f("ix_activities_projects_id"),
        "activities_projects",
        ["id"],
        unique=False
    )

    op.create_index(
        op.f("ix_activities_projects_cliente_id"),
        "activities_projects",
        ["cliente_id"],
        unique=False
    )


def downgrade() -> None:

    op.drop_index(
        op.f("ix_activities_projects_cliente_id"),
        table_name="activities_projects"
    )

    op.drop_index(
        op.f("ix_activities_projects_id"),
        table_name="activities_projects"
    )

    op.drop_table("activities_projects")
