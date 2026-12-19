"""crear registros y flujo de revision de actividades"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "e4b7c2d91a60"
down_revision: Union[str, Sequence[str], None] = "d8f3a1b6c920"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:

    op.create_table(
        "activities_records",

        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column(
            "usuario_id",
            sa.Integer(),
            sa.ForeignKey("usuarios.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("usuario_nombre", sa.String(201), nullable=False),

        sa.Column("fecha", sa.Date(), nullable=False),
        sa.Column("hora_inicio", sa.String(10), nullable=False),
        sa.Column("hora_fin", sa.String(10), nullable=False),

        sa.Column("personal", sa.JSON(), nullable=False),
        sa.Column("cliente", sa.JSON(), nullable=False),
        sa.Column("proyecto", sa.JSON(), nullable=True),

        sa.Column("actividades", sa.JSON(), nullable=False),
        sa.Column("actividad_otro", sa.Text(), nullable=True),

        sa.Column("site", sa.JSON(), nullable=False),
        sa.Column(
            "site_manual",
            sa.Boolean(),
            nullable=False,
            server_default=sa.false(),
        ),

        sa.Column("descripcion", sa.Text(), nullable=False),
        sa.Column("equipos", sa.JSON(), nullable=False),
        sa.Column("materiales", sa.JSON(), nullable=False),

        sa.Column("culminado", sa.Boolean(), nullable=False),
        sa.Column("avance", sa.Text(), nullable=True),
        sa.Column("pendientes", sa.Text(), nullable=True),

        sa.Column(
            "estado",
            sa.String(20),
            nullable=False,
            server_default="pendiente",
        ),
        sa.Column("observacion", sa.Text(), nullable=True),

        sa.Column(
            "revisado_por",
            sa.Integer(),
            sa.ForeignKey("usuarios.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("fecha_revision", sa.DateTime(), nullable=True),

        sa.Column(
            "version",
            sa.Integer(),
            nullable=False,
            server_default="1",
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
    )

    op.create_index(
        "ix_activities_records_id",
        "activities_records",
        ["id"],
    )
    op.create_index(
        "ix_activities_records_usuario_id",
        "activities_records",
        ["usuario_id"],
    )
    op.create_index(
        "ix_activities_records_estado",
        "activities_records",
        ["estado"],
    )

    op.create_table(
        "activities_record_evidences",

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

        sa.Column("storage_key", sa.String(500), nullable=False),
        sa.Column("nombre_archivo", sa.String(255), nullable=False),
        sa.Column("tipo_contenido", sa.String(100), nullable=False),
        sa.Column("tamano_bytes", sa.Integer(), nullable=False),

        sa.Column(
            "activa",
            sa.Boolean(),
            nullable=False,
            server_default=sa.true(),
        ),

        sa.Column(
            "fecha_carga",
            sa.DateTime(),
            nullable=False,
            server_default=sa.func.now(),
        ),

        sa.PrimaryKeyConstraint("id"),
    )

    op.create_index(
        "ix_activities_record_evidences_id",
        "activities_record_evidences",
        ["id"],
    )
    op.create_index(
        "ix_activities_record_evidences_actividad_id",
        "activities_record_evidences",
        ["actividad_id"],
    )

    op.create_table(
        "activities_record_reviews",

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
            "usuario_id",
            sa.Integer(),
            sa.ForeignKey("usuarios.id", ondelete="SET NULL"),
            nullable=True,
        ),

        sa.Column("accion", sa.String(20), nullable=False),
        sa.Column("estado_anterior", sa.String(20), nullable=True),
        sa.Column("estado_nuevo", sa.String(20), nullable=False),
        sa.Column("observacion", sa.Text(), nullable=True),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.Column("datos_snapshot", sa.JSON(), nullable=False),

        sa.Column(
            "fecha",
            sa.DateTime(),
            nullable=False,
            server_default=sa.func.now(),
        ),

        sa.PrimaryKeyConstraint("id"),
    )

    op.create_index(
        "ix_activities_record_reviews_id",
        "activities_record_reviews",
        ["id"],
    )
    op.create_index(
        "ix_activities_record_reviews_actividad_id",
        "activities_record_reviews",
        ["actividad_id"],
    )


def downgrade() -> None:

    op.drop_index(
        "ix_activities_record_reviews_actividad_id",
        table_name="activities_record_reviews",
    )
    op.drop_index(
        "ix_activities_record_reviews_id",
        table_name="activities_record_reviews",
    )
    op.drop_table("activities_record_reviews")

    op.drop_index(
        "ix_activities_record_evidences_actividad_id",
        table_name="activities_record_evidences",
    )
    op.drop_index(
        "ix_activities_record_evidences_id",
        table_name="activities_record_evidences",
    )
    op.drop_table("activities_record_evidences")

    op.drop_index(
        "ix_activities_records_estado",
        table_name="activities_records",
    )
    op.drop_index(
        "ix_activities_records_usuario_id",
        table_name="activities_records",
    )
    op.drop_index(
        "ix_activities_records_id",
        table_name="activities_records",
    )
    op.drop_table("activities_records")
