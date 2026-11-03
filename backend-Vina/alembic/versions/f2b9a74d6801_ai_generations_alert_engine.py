"""Générations IA et événements du moteur d'alertes.

Revision ID: f2b9a74d6801
Revises: e1a7d3c94b20
"""
from alembic import op
import sqlalchemy as sa

revision = "f2b9a74d6801"
down_revision = "e1a7d3c94b20"
branch_labels = depends_on = None


def upgrade():
    op.create_table(
        "ai_generations",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("id_projet", sa.Integer(), sa.ForeignKey("projet.id_projet"), nullable=False),
        sa.Column("id_utilisateur", sa.Integer(), sa.ForeignKey("utilisateur.id_utilisateur"), nullable=False),
        sa.Column("kind", sa.String(30), nullable=False),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("report_state", sa.String(20), nullable=False),
        sa.Column("request", sa.JSON(), nullable=False),
        sa.Column("context", sa.JSON(), nullable=False),
        sa.Column("output", sa.JSON()), sa.Column("usage", sa.JSON()),
        sa.Column("error", sa.Text()), sa.Column("model", sa.String(200)),
        sa.Column("prompt_version", sa.String(30), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("finished_at", sa.DateTime(timezone=True)),
        sa.Column("applied_at", sa.DateTime(timezone=True)),
        sa.Column("applied_by", sa.Integer(), sa.ForeignKey("utilisateur.id_utilisateur")),
        sa.Column("validation_history", sa.JSON(), nullable=False),
        sa.Column("applied_entities", sa.JSON()),
    )
    op.create_index("ix_ai_generations_id_projet", "ai_generations", ["id_projet"])
    op.add_column("alerte", sa.Column("entity_key", sa.String(100)))
    op.add_column("alerte", sa.Column("severity", sa.String(20), nullable=False, server_default="orange"))
    op.add_column("alerte", sa.Column("active", sa.Boolean(), nullable=False, server_default=sa.true()))
    op.add_column("alerte", sa.Column("details", sa.JSON()))
    op.create_unique_constraint("uq_alerte_event", "alerte", ["id_projet", "type_alerte", "entity_key"])


def downgrade():
    op.drop_constraint("uq_alerte_event", "alerte", type_="unique")
    for column in ["details", "active", "severity", "entity_key"]:
        op.drop_column("alerte", column)
    op.drop_index("ix_ai_generations_id_projet", table_name="ai_generations")
    op.drop_table("ai_generations")
