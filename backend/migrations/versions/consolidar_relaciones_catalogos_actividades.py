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
    # BACKFILL DE RELACIONES HISTÓRICAS
    # =====================================================

    conexion = op.get_bind()

    def entero_seguro(valor):
        try:
            return int(valor) if valor is not None else None
        except (TypeError, ValueError):
            return None

    def obtener_normalizaciones(actividad_id):
        filas = conexion.execute(
            sa.text("""
                SELECT
                    tipo,
                    indice,
                    site_id,
                    equipo_id,
                    material_id,
                    tipo_actividad_id
                FROM activities_record_normalizations
                WHERE actividad_id = :actividad_id
                  AND estado = 'normalizado'
            """),
            {"actividad_id": actividad_id},
        ).mappings().all()

        return {
            (fila["tipo"], fila["indice"]): fila
            for fila in filas
        }

    registros = conexion.execute(
        sa.text("""
            SELECT
                id,
                cliente,
                site,
                actividades,
                equipos,
                materiales
            FROM activities_records
            ORDER BY id
        """)
    ).mappings().all()

    for registro in registros:
        actividad_id = registro["id"]
        normalizaciones = obtener_normalizaciones(actividad_id)

        # -------------------------------------------------
        # SITE
        # -------------------------------------------------

        site = registro["site"] or {}
        site_id = None

        if isinstance(site, dict):
            site_id = entero_seguro(site.get("id"))

        normalizacion_site = normalizaciones.get(("site", 0))

        if not site_id and normalizacion_site:
            site_id = normalizacion_site["site_id"]

        if site_id:
            cliente = registro["cliente"] or {}
            cliente_id = (
                entero_seguro(cliente.get("id"))
                if isinstance(cliente, dict)
                else None
            )

            site_valido = conexion.execute(
                sa.text("""
                    SELECT id
                    FROM activities_sites
                    WHERE id = :site_id
                      AND (
                          :cliente_id IS NULL
                          OR cliente_id = :cliente_id
                      )
                """),
                {
                    "site_id": site_id,
                    "cliente_id": cliente_id,
                },
            ).scalar_one_or_none()

            if site_valido:
                conexion.execute(
                    sa.text("""
                        UPDATE activities_records
                        SET site_id = :site_id
                        WHERE id = :actividad_id
                    """),
                    {
                        "site_id": site_id,
                        "actividad_id": actividad_id,
                    },
                )

        # -------------------------------------------------
        # EQUIPOS
        # -------------------------------------------------

        equipos = registro["equipos"] or []

        if isinstance(equipos, list):
            for indice, equipo in enumerate(equipos):
                if not isinstance(equipo, dict):
                    continue

                equipo_id = entero_seguro(equipo.get("id"))

                normalizacion = normalizaciones.get(
                    ("equipo", indice)
                )

                if not equipo_id and normalizacion:
                    equipo_id = normalizacion["equipo_id"]

                if not equipo_id:
                    continue

                existe = conexion.execute(
                    sa.text("""
                        SELECT id
                        FROM activities_equipment
                        WHERE id = :id
                    """),
                    {"id": equipo_id},
                ).scalar_one_or_none()

                if not existe:
                    continue

                serial = (
                    equipo.get("serialNumber")
                    or equipo.get("serial_number")
                    or None
                )

                conexion.execute(
                    sa.text("""
                        INSERT INTO activities_record_equipment (
                            actividad_id,
                            equipo_id,
                            orden,
                            serial_number
                        )
                        VALUES (
                            :actividad_id,
                            :equipo_id,
                            :orden,
                            :serial_number
                        )
                        ON CONFLICT (actividad_id, orden)
                        DO UPDATE SET
                            equipo_id = EXCLUDED.equipo_id,
                            serial_number = EXCLUDED.serial_number
                    """),
                    {
                        "actividad_id": actividad_id,
                        "equipo_id": equipo_id,
                        "orden": indice,
                        "serial_number": serial,
                    },
                )

        # -------------------------------------------------
        # MATERIALES
        # -------------------------------------------------

        materiales = registro["materiales"] or []

        if isinstance(materiales, list):
            for indice, material in enumerate(materiales):
                if not isinstance(material, dict):
                    continue

                material_id = entero_seguro(material.get("id"))

                normalizacion = normalizaciones.get(
                    ("material", indice)
                )

                if not material_id and normalizacion:
                    material_id = normalizacion["material_id"]

                if not material_id:
                    continue

                existe = conexion.execute(
                    sa.text("""
                        SELECT id
                        FROM activities_materials
                        WHERE id = :id
                    """),
                    {"id": material_id},
                ).scalar_one_or_none()

                if not existe:
                    continue

                cantidad = material.get("cantidad")

                try:
                    cantidad = float(cantidad)
                except (TypeError, ValueError):
                    continue

                if cantidad <= 0:
                    continue

                conexion.execute(
                    sa.text("""
                        INSERT INTO activities_record_materials (
                            actividad_id,
                            material_id,
                            orden,
                            cantidad
                        )
                        VALUES (
                            :actividad_id,
                            :material_id,
                            :orden,
                            :cantidad
                        )
                        ON CONFLICT (actividad_id, orden)
                        DO UPDATE SET
                            material_id = EXCLUDED.material_id,
                            cantidad = EXCLUDED.cantidad
                    """),
                    {
                        "actividad_id": actividad_id,
                        "material_id": material_id,
                        "orden": indice,
                        "cantidad": cantidad,
                    },
                )

        # -------------------------------------------------
        # TIPOS DE ACTIVIDAD
        # -------------------------------------------------

        actividades = registro["actividades"] or []
        tipos_insertados = set()
        siguiente_orden = 0

        if isinstance(actividades, list):
            for indice, actividad in enumerate(actividades):
                tipo_id = None
                nombre = None

                if isinstance(actividad, dict):
                    tipo_id = entero_seguro(actividad.get("id"))
                    nombre = actividad.get("nombre")
                elif isinstance(actividad, str):
                    nombre = actividad.strip()

                if not tipo_id and nombre:
                    tipo_id = conexion.execute(
                        sa.text("""
                            SELECT id
                            FROM activities_types
                            WHERE LOWER(TRIM(nombre)) =
                                  LOWER(TRIM(:nombre))
                            LIMIT 1
                        """),
                        {"nombre": nombre},
                    ).scalar_one_or_none()

                if not tipo_id or tipo_id in tipos_insertados:
                    continue

                existe = conexion.execute(
                    sa.text("""
                        SELECT id
                        FROM activities_types
                        WHERE id = :id
                    """),
                    {"id": tipo_id},
                ).scalar_one_or_none()

                if not existe:
                    continue

                conexion.execute(
                    sa.text("""
                        INSERT INTO activities_record_types (
                            actividad_id,
                            tipo_actividad_id,
                            orden
                        )
                        VALUES (
                            :actividad_id,
                            :tipo_id,
                            :orden
                        )
                        ON CONFLICT (actividad_id, orden)
                        DO NOTHING
                    """),
                    {
                        "actividad_id": actividad_id,
                        "tipo_id": tipo_id,
                        "orden": siguiente_orden,
                    },
                )

                tipos_insertados.add(tipo_id)
                siguiente_orden += 1

        # Tipo de actividad que fue ingresado como texto libre
        normalizacion_otro = normalizaciones.get(
            ("tipo_actividad", 0)
        )

        if normalizacion_otro:
            tipo_id = normalizacion_otro["tipo_actividad_id"]

            if tipo_id and tipo_id not in tipos_insertados:
                conexion.execute(
                    sa.text("""
                        INSERT INTO activities_record_types (
                            actividad_id,
                            tipo_actividad_id,
                            orden
                        )
                        VALUES (
                            :actividad_id,
                            :tipo_id,
                            :orden
                        )
                        ON CONFLICT (actividad_id, orden)
                        DO NOTHING
                    """),
                    {
                        "actividad_id": actividad_id,
                        "tipo_id": tipo_id,
                        "orden": siguiente_orden,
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