"""Cadre logique : matrice (indicateurs, sources, hypotheses) et activites

Revision ID: c5e8b21a9f03
Revises: a3f1c9d27b64
Create Date: 2026-10-15 09:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'c5e8b21a9f03'
down_revision: Union[str, Sequence[str], None] = 'a3f1c9d27b64'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

MATRICE_COLUMNS = ('indicateurs', 'source_verification', 'hypotheses')
MATRICE_TABLES = ('cadre_logique', 'objectif_specifique', 'resultat')


def upgrade() -> None:
    """Upgrade schema (idempotent : ignore ce qui existe deja)."""
    insp = sa.inspect(op.get_bind())

    for table in MATRICE_TABLES:
        existing = {c['name'] for c in insp.get_columns(table)}
        for column in MATRICE_COLUMNS:
            if column not in existing:
                op.add_column(table, sa.Column(column, sa.Text(), nullable=True))

    if not insp.has_table('activite'):
        op.create_table(
            'activite',
            sa.Column('id_activite', sa.Integer(), nullable=False),
            sa.Column('id_resultat', sa.Integer(), nullable=False),
            sa.Column('libelle', sa.Text(), nullable=False),
            sa.Column('indicateurs', sa.Text(), nullable=True),
            sa.Column('source_verification', sa.Text(), nullable=True),
            sa.Column('hypotheses', sa.Text(), nullable=True),
            sa.ForeignKeyConstraint(['id_resultat'], ['resultat.id_resultat'], ondelete='CASCADE'),
            sa.PrimaryKeyConstraint('id_activite'),
        )
        op.create_index(op.f('ix_activite_id_activite'), 'activite', ['id_activite'], unique=False)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(op.f('ix_activite_id_activite'), table_name='activite')
    op.drop_table('activite')
    for table in MATRICE_TABLES:
        for column in MATRICE_COLUMNS:
            op.drop_column(table, column)
