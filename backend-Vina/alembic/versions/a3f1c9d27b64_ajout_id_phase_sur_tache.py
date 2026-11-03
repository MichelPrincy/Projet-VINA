"""Ajout de id_phase sur tache

Revision ID: a3f1c9d27b64
Revises: 17c7631528ea
Create Date: 2026-10-14 08:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a3f1c9d27b64'
down_revision: Union[str, Sequence[str], None] = '17c7631528ea'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema : lie chaque tâche (optionnellement) à une phase du projet."""
    op.add_column('tache', sa.Column('id_phase', sa.Integer(), nullable=True))
    op.create_foreign_key(
        'tache_id_phase_fkey', 'tache', 'phases', ['id_phase'], ['id_phase'], ondelete='SET NULL'
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint('tache_id_phase_fkey', 'tache', type_='foreignkey')
    op.drop_column('tache', 'id_phase')
