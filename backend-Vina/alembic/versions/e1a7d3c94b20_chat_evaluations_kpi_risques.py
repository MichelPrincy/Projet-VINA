"""Chat horodate, evaluations OCDE-CAD, recommandations, indicateurs (serie de valeurs), risques

Revision ID: e1a7d3c94b20
Revises: c5e8b21a9f03
Create Date: 2026-10-16 09:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'e1a7d3c94b20'
down_revision: Union[str, Sequence[str], None] = 'c5e8b21a9f03'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _columns(insp, table: str) -> set:
    return {c['name'] for c in insp.get_columns(table)}


def upgrade() -> None:
    """Upgrade schema (idempotent : ignore ce qui existe deja)."""
    bind = op.get_bind()
    insp = sa.inspect(bind)

    # --- chat : horodatage des messages (les anciens messages recoivent la date de la migration)
    if 'date_envoi' not in _columns(insp, 'chat'):
        op.add_column('chat', sa.Column('date_envoi', sa.DateTime(), nullable=False, server_default=sa.func.now()))

    # --- evaluations : type (mi-parcours / finale)
    if 'type_evaluation' not in _columns(insp, 'evaluations'):
        op.add_column(
            'evaluations',
            sa.Column('type_evaluation', sa.String(length=30), nullable=False, server_default='Mi-parcours'),
        )

    # --- indicateurs : reference (baseline), cible datee, source de verification
    existing = _columns(insp, 'indicateurs')
    if 'valeur_reference' not in existing:
        op.add_column('indicateurs', sa.Column('valeur_reference', sa.Float(), nullable=False, server_default='0'))
    if 'date_cible' not in existing:
        op.add_column('indicateurs', sa.Column('date_cible', sa.String(length=50), nullable=True))
    if 'source_verification' not in existing:
        op.add_column('indicateurs', sa.Column('source_verification', sa.Text(), nullable=True))

    # --- risques : type (risque / probleme), proprietaire, escalade
    existing = _columns(insp, 'risques')
    if 'type_item' not in existing:
        op.add_column('risques', sa.Column('type_item', sa.String(length=20), nullable=False, server_default='Risque'))
    if 'escalade' not in existing:
        op.add_column('risques', sa.Column('escalade', sa.Boolean(), nullable=False, server_default=sa.false()))
    if 'id_proprietaire' not in existing:
        op.add_column('risques', sa.Column('id_proprietaire', sa.Integer(), nullable=True))
        op.create_foreign_key(
            'risques_id_proprietaire_fkey', 'risques', 'utilisateur',
            ['id_proprietaire'], ['id_utilisateur'], ondelete='SET NULL',
        )

    # --- notes argumentees par critere OCDE-CAD
    if not insp.has_table('evaluation_criteres'):
        op.create_table(
            'evaluation_criteres',
            sa.Column('id_critere', sa.Integer(), nullable=False),
            sa.Column('id_evaluation', sa.Integer(), nullable=False),
            sa.Column('critere', sa.String(length=30), nullable=False),
            sa.Column('score', sa.Integer(), nullable=False),
            sa.Column('argumentaire', sa.Text(), nullable=False),
            sa.ForeignKeyConstraint(['id_evaluation'], ['evaluations.id_evaluation'], ondelete='CASCADE'),
            sa.PrimaryKeyConstraint('id_critere'),
            sa.UniqueConstraint('id_evaluation', 'critere', name='uq_evaluation_critere'),
        )
        op.create_index(op.f('ix_evaluation_criteres_id_critere'), 'evaluation_criteres', ['id_critere'], unique=False)

    # --- recommandations suivies
    if not insp.has_table('recommandations'):
        op.create_table(
            'recommandations',
            sa.Column('id_recommandation', sa.Integer(), nullable=False),
            sa.Column('id_evaluation', sa.Integer(), nullable=False),
            sa.Column('libelle', sa.Text(), nullable=False),
            sa.Column('id_responsable', sa.Integer(), nullable=True),
            sa.Column('echeance', sa.String(length=50), nullable=True),
            sa.Column('statut', sa.String(length=30), nullable=False, server_default='Ouverte'),
            sa.ForeignKeyConstraint(['id_evaluation'], ['evaluations.id_evaluation'], ondelete='CASCADE'),
            sa.ForeignKeyConstraint(['id_responsable'], ['utilisateur.id_utilisateur'], ondelete='SET NULL'),
            sa.PrimaryKeyConstraint('id_recommandation'),
        )
        op.create_index(op.f('ix_recommandations_id_recommandation'), 'recommandations', ['id_recommandation'], unique=False)

    # --- journal des saisies d'indicateurs (append-only)
    if not insp.has_table('indicateur_valeurs'):
        op.create_table(
            'indicateur_valeurs',
            sa.Column('id_valeur', sa.Integer(), nullable=False),
            sa.Column('id_indicateur', sa.Integer(), nullable=False),
            sa.Column('valeur', sa.Float(), nullable=False),
            sa.Column('date_saisie', sa.DateTime(), nullable=False, server_default=sa.func.now()),
            sa.Column('id_utilisateur', sa.Integer(), nullable=True),
            sa.Column('commentaire', sa.Text(), nullable=True),
            sa.ForeignKeyConstraint(['id_indicateur'], ['indicateurs.id_indicateur'], ondelete='CASCADE'),
            sa.ForeignKeyConstraint(['id_utilisateur'], ['utilisateur.id_utilisateur'], ondelete='SET NULL'),
            sa.PrimaryKeyConstraint('id_valeur'),
        )
        op.create_index(op.f('ix_indicateur_valeurs_id_valeur'), 'indicateur_valeurs', ['id_valeur'], unique=False)

    # --- ancienne table "risque" (doublon de "risques", jamais utilisee par l'API) : supprimee seulement si vide
    if insp.has_table('risque'):
        if bind.execute(sa.text('SELECT COUNT(*) FROM risque')).scalar() == 0:
            op.drop_table('risque')


def downgrade() -> None:
    """Downgrade schema (la table 'risque' supprimee n'est pas recreee)."""
    op.drop_table('indicateur_valeurs')
    op.drop_table('recommandations')
    op.drop_table('evaluation_criteres')
    op.drop_constraint('risques_id_proprietaire_fkey', 'risques', type_='foreignkey')
    op.drop_column('risques', 'id_proprietaire')
    op.drop_column('risques', 'escalade')
    op.drop_column('risques', 'type_item')
    op.drop_column('indicateurs', 'source_verification')
    op.drop_column('indicateurs', 'date_cible')
    op.drop_column('indicateurs', 'valeur_reference')
    op.drop_column('evaluations', 'type_evaluation')
    op.drop_column('chat', 'date_envoi')
