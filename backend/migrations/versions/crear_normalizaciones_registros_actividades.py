"""crear normalizaciones de datos manuales de actividades"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "f6a9c2d31b80"
down_revision: Union[str, Sequence[str], None] = "e4b7c2d91a60"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:

    op.create_table(
        "activities_record_normalizations",

        sa.Column("id", sa.Integer(), nullable=False),

        sa.Column(
            "actividad_id",
            sa.Integer(),
            sa.ForeignKey(
                "activities_records.id",
                ondelete="CASCADE",
            ),
            nullable=False,
        ),

        sa.Column(
            "tipo",
            sa.String(30),
            nullable=False,
        ),

        sa.Column(
            "indice",
            sa.Integer(),
            nullable=False,
            server_default="0",
        ),

        sa.Column(
            "valor_original",
            sa.JSON(),
            nullable=False,
        ),

        sa.Column(
            "estado",
            sa.String(20),
            nullable=False,
            server_default="pendiente",
        ),

        sa.Column(
            "site_id",
            sa.Integer(),
            sa.ForeignKey(
                "activities_sites.id",
                ondelete="SET NULL",
            ),
            nullable=True,
        ),

        sa.Column(
            "equipo_id",
            sa.Integer(),
            sa.ForeignKey(
                "activities_equipment.id",
                ondelete="SET NULL",
            ),
            nullable=True,
        ),

        sa.Column(
            "material_id",
            sa.Integer(),
            sa.ForeignKey(
                "activities_materials.id",
                ondelete="SET NULL",
            ),
            nullable=True,
        ),

        sa.Column(
            "tipo_actividad_id",
            sa.Integer(),
            sa.ForeignKey(
                "activities_types.id",
                ondelete="SET NULL",
            ),
            nullable=True,
        ),

        sa.Column(
            "normalizado_por",
            sa.Integer(),
            sa.ForeignKey(
                "usuarios.id",
                ondelete="SET NULL",
            ),
            nullable=True,
        ),

        sa.Column(
            "fecha_normalizacion",
            sa.DateTime(),
            nullable=True,
        ),

        sa.Column(
            "created_at",
            sa.DateTime(),
            nullable=False,
            server_default=sa.func.now(),
        ),

        sa.Column(
            "updated_at",
            sa.DateTime(),
            nullable=False,
            server_default=sa.func.now(),
        ),

        sa.PrimaryKeyConstraint("id"),

        sa.UniqueConstraint(
            "actividad_id",
            "tipo",
            "indice",
            name="uq_activities_record_normalization_item",
        ),
    )

    op.create_index(
        "ix_activities_record_normalizations_id",
        "activities_record_normalizations",
        ["id"],
    )

    op.create_index(
        "ix_activities_record_normalizations_actividad_id",
        "activities_record_normalizations",
        ["actividad_id"],
    )

    op.create_index(
        "ix_activities_record_normalizations_estado",
        "activities_record_normalizations",
        ["estado"],
    )


def downgrade() -> None:

    op.drop_index(
        "ix_activities_record_normalizations_estado",
        table_name="activities_record_normalizations",
    )

    op.drop_index(
        "ix_activities_record_normalizations_actividad_id",
        table_name="activities_record_normalizations",
    )

    op.drop_index(
        "ix_activities_record_normalizations_id",
        table_name="activities_record_normalizations",
    )

    op.drop_table("activities_record_normalizations")
