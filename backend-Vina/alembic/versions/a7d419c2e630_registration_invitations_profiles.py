"""Inscriptions vérifiées, profils IA et invitations d'équipe.

Revision ID: a7d419c2e630
Revises: f2b9a74d6801
"""
from alembic import op
import sqlalchemy as sa

revision = "a7d419c2e630"
down_revision = "f2b9a74d6801"
branch_labels = None
depends_on = None


def upgrade():
    bind = op.get_bind()
    users = bind.execute(sa.text("SELECT id_utilisateur, email, nom_utilisateur FROM utilisateur")).mappings().all()
    emails, names = set(), set()
    normalized = []
    for user in users:
        email, name = user["email"].strip().casefold(), user["nom_utilisateur"].strip().casefold()
        if not email or not name or email in emails or name in names or len(email) > 255 or len(name) > 150:
            raise RuntimeError("Identifiants existants ambigus après normalisation : les corriger avant la migration, sans suppression automatique.")
        emails.add(email)
        names.add(name)
        normalized.append({"id": user["id_utilisateur"], "email": email, "name": name})
    op.add_column("utilisateur", sa.Column("email_key", sa.String(255), nullable=True))
    op.add_column("utilisateur", sa.Column("username_key", sa.String(150), nullable=True))
    op.add_column("utilisateur", sa.Column("email_verified_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("utilisateur", sa.Column("onboarding", sa.JSON(), nullable=True))
    op.add_column("utilisateur", sa.Column("onboarding_completed_at", sa.DateTime(timezone=True), nullable=True))
    for values in normalized:
        bind.execute(sa.text("UPDATE utilisateur SET email_key=:email, username_key=:name WHERE id_utilisateur=:id"), values)
    op.alter_column("utilisateur", "email_key", nullable=False)
    op.alter_column("utilisateur", "username_key", nullable=False)
    op.create_unique_constraint("uq_utilisateur_email_key", "utilisateur", ["email_key"])
    op.create_unique_constraint("uq_utilisateur_username_key", "utilisateur", ["username_key"])
    op.create_table("project_invitations",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("id_projet", sa.Integer(), sa.ForeignKey("projet.id_projet", ondelete="CASCADE"), nullable=False),
        sa.Column("email", sa.String(255), nullable=False), sa.Column("token_hash", sa.String(64), unique=True, nullable=False),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("invited_by", sa.Integer(), sa.ForeignKey("utilisateur.id_utilisateur", ondelete="CASCADE"), nullable=False),
        sa.Column("accepted_by", sa.Integer(), sa.ForeignKey("utilisateur.id_utilisateur", ondelete="SET NULL")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("sent_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("accepted_at", sa.DateTime(timezone=True)))
    op.create_index("ix_project_invitations_id_projet", "project_invitations", ["id_projet"])
    op.create_table("registration_requests",
        sa.Column("id", sa.Integer(), primary_key=True), sa.Column("email", sa.String(255), unique=True, nullable=False),
        sa.Column("username", sa.String(150), nullable=False), sa.Column("username_key", sa.String(150), nullable=False),
        sa.Column("password_hash", sa.String(255)), sa.Column("token_hash", sa.String(64), unique=True, nullable=False),
        sa.Column("invitation_id", sa.Integer(), sa.ForeignKey("project_invitations.id", ondelete="SET NULL")),
        sa.Column("invitation_hash", sa.String(64)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("sent_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("consumed_at", sa.DateTime(timezone=True)))
    op.create_table("user_mail_accounts",
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("utilisateur.id_utilisateur", ondelete="CASCADE"), primary_key=True),
        sa.Column("email", sa.String(255), nullable=False), sa.Column("encrypted_password", sa.Text(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False))
    op.create_table("mail_events", sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("purpose", sa.String(30), nullable=False), sa.Column("recipient_hash", sa.String(64), nullable=False),
        sa.Column("actor_hash", sa.String(64), nullable=False), sa.Column("created_at", sa.DateTime(timezone=True), nullable=False))
    op.create_index("ix_mail_events_recipient_hash", "mail_events", ["recipient_hash"])
    op.create_index("ix_mail_events_actor_hash", "mail_events", ["actor_hash"])


def downgrade():
    for table in ("mail_events", "user_mail_accounts", "registration_requests", "project_invitations"):
        op.drop_table(table)
    op.drop_constraint("uq_utilisateur_username_key", "utilisateur", type_="unique")
    op.drop_constraint("uq_utilisateur_email_key", "utilisateur", type_="unique")
    for field in ("onboarding_completed_at", "onboarding", "email_verified_at", "username_key", "email_key"):
        op.drop_column("utilisateur", field)
