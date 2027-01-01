"""crear catalogo personal actividades

Revision ID: 1b401afb5e98
Revises: b24a17780f45
Create Date: 2026-12-16 21:51:30.833750

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '1b401afb5e98'
down_revision: Union[str, Sequence[str], None] = 'b24a17780f45'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'activities_personal',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('nombres', sa.String(length=120), nullable=False),
        sa.Column('apellidos', sa.String(length=120), nullable=False),
        sa.Column('documento_identidad', sa.String(length=20), nullable=True),
        sa.Column('activo', sa.Boolean(), nullable=False),
        sa.PrimaryKeyConstraint('id')
    )

    op.create_index(
        op.f('ix_activities_personal_id'),
        'activities_personal',
        ['id'],
        unique=False
    )


def downgrade() -> None:
    op.drop_index(
        op.f('ix_activities_personal_id'),
        table_name='activities_personal'
    )

    op.drop_table('activities_personal')
