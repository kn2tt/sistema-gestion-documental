"""Consolidar relaciones entre registros y catálogos de actividades."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a7c9e2f4b610"

down_revision: Union[str, Sequence[str], None] = "f6a9c2d31b80"

branch_labels = None
depends_on = None


def upgrade() -> None:

    # =====================================================
    # RELACIÓN DIRECTA CON SITES
    # =====================================================

    op.add_column(
        "activities_records",
        sa.Column(
            "site_id",
            sa.Integer(),
            nullable=True,
        ),
    )

    op.create_index(
        "ix_activities_records_site_id",
        "activities_records",
        ["site_id"],
    )

    op.create_foreign_key(
        "fk_activities_records_site_id",
        "activities_records",
        "activities_sites",
        ["site_id"],
        ["id"],
        ondelete="RESTRICT",
    )

    # =====================================================
    # TIPOS DE ACTIVIDAD POR REGISTRO
    # =====================================================

    op.create_table(
        "activities_record_types",

        sa.Column("id", sa.Integer(), primary_key=True),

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
            "tipo_actividad_id",
            sa.Integer(),
            sa.ForeignKey(
                "activities_types.id",
                ondelete="RESTRICT",
            ),
            nullable=False,
        ),

        sa.Column(
            "orden",
            sa.Integer(),
            nullable=False,
            server_default="0",
        ),

        sa.UniqueConstraint(
            "actividad_id",
            "orden",
            name="uq_activities_record_types_orden",
        ),
    )

    op.create_index(
        "ix_activities_record_types_actividad_id",
        "activities_record_types",
        ["actividad_id"],
    )

    op.create_index(
        "ix_activities_record_types_tipo_actividad_id",
        "activities_record_types",
        ["tipo_actividad_id"],
    )

    # =====================================================
    # EQUIPOS POR REGISTRO
    # =====================================================

    op.create_table(
        "activities_record_equipment",

        sa.Column("id", sa.Integer(), primary_key=True),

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
            "equipo_id",
            sa.Integer(),
            sa.ForeignKey(
                "activities_equipment.id",
                ondelete="RESTRICT",
            ),
            nullable=False,
        ),

        sa.Column(
            "orden",
            sa.Integer(),
            nullable=False,
            server_default="0",
        ),

        sa.Column(
            "serial_number",
            sa.String(150),
            nullable=True,
        ),

        sa.UniqueConstraint(
            "actividad_id",
            "orden",
            name="uq_activities_record_equipment_orden",
        ),
    )

    op.create_index(
        "ix_activities_record_equipment_actividad_id",
        "activities_record_equipment",
        ["actividad_id"],
    )

    op.create_index(
        "ix_activities_record_equipment_equipo_id",
        "activities_record_equipment",
        ["equipo_id"],
    )

    # =====================================================
    # MATERIALES POR REGISTRO
    # =====================================================

    op.create_table(
        "activities_record_materials",

        sa.Column("id", sa.Integer(), primary_key=True),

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
            "material_id",
            sa.Integer(),
            sa.ForeignKey(
                "activities_materials.id",
                ondelete="RESTRICT",
            ),
            nullable=False,
        ),

        sa.Column(
            "orden",
            sa.Integer(),
            nullable=False,
            server_default="0",
        ),

        sa.Column(
            "cantidad",
            sa.Numeric(12, 3),
            nullable=False,
        ),

        sa.UniqueConstraint(
            "actividad_id",
            "orden",
            name="uq_activities_record_materials_orden",
        ),
    )

    op.create_index(
        "ix_activities_record_materials_actividad_id",
        "activities_record_materials",
        ["actividad_id"],
    )

    op.create_index(
        "ix_activities_record_materials_material_id",
        "activities_record_materials",
        ["material_id"],
    )

    # =====================================================
    # MIGRACIÓN SEGURA DE SITES YA VINCULADOS
    # =====================================================

    conexion = op.get_bind()

    registros = conexion.execute(
        sa.text("""
            SELECT id, site
            FROM activities_records
        """)
    ).mappings().all()

    for registro in registros:

        site = registro["site"]

        if not isinstance(site, dict):
            continue

        site_id = site.get("id")

        if not site_id:
            continue

        existe = conexion.execute(
            sa.text("""
                SELECT id
                FROM activities_sites
                WHERE id = :site_id
            """),
            {"site_id": site_id},
        ).scalar_one_or_none()

        if existe:
            conexion.execute(
                sa.text("""
                    UPDATE activities_records
                    SET site_id = :site_id
                    WHERE id = :registro_id
                """),
                {
                    "site_id": site_id,
                    "registro_id": registro["id"],
                },
            )


def downgrade() -> None:

    op.drop_index(
        "ix_activities_record_materials_material_id",
        table_name="activities_record_materials",
    )

    op.drop_index(
        "ix_activities_record_materials_actividad_id",
        table_name="activities_record_materials",
    )

    op.drop_table("activities_record_materials")

    op.drop_index(
        "ix_activities_record_equipment_equipo_id",
        table_name="activities_record_equipment",
    )

    op.drop_index(
        "ix_activities_record_equipment_actividad_id",
        table_name="activities_record_equipment",
    )

    op.drop_table("activities_record_equipment")

    op.drop_index(
        "ix_activities_record_types_tipo_actividad_id",
        table_name="activities_record_types",
    )

    op.drop_index(
        "ix_activities_record_types_actividad_id",
        table_name="activities_record_types",
    )

    op.drop_table("activities_record_types")

    op.drop_constraint(
        "fk_activities_records_site_id",
        "activities_records",
        type_="foreignkey",
    )

    op.drop_index(
        "ix_activities_records_site_id",
        table_name="activities_records",
    )

    op.drop_column(
        "activities_records",
        "site_id",
    )