"""Trois privilèges par projet et par invitation.

Revision ID: b8e620d4f731
Revises: a7d419c2e630
"""
from alembic import op
import sqlalchemy as sa

revision = "b8e620d4f731"
down_revision = "a7d419c2e630"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("projet", sa.Column("member_privileges", sa.JSON(), nullable=False, server_default="{}"))
    op.add_column("project_invitations", sa.Column("privilege", sa.String(10), nullable=False, server_default="viewer"))
    # Conserver le travail quotidien des anciens collaborateurs ; aucune délégation admin implicite.
    table = sa.table("projet", sa.column("id_projet", sa.Integer), sa.column("id_utilisateur", sa.Integer),
                     sa.column("membres_equipe", sa.JSON), sa.column("member_privileges", sa.JSON))
    conn = op.get_bind()
    for row in conn.execute(sa.select(table.c.id_projet, table.c.id_utilisateur, table.c.membres_equipe)).mappings():
        roles = {str(pk): "editor" for pk in (row["membres_equipe"] or []) if pk != row["id_utilisateur"]}
        conn.execute(table.update().where(table.c.id_projet == row["id_projet"]).values(member_privileges=roles))
    op.create_check_constraint("ck_invitation_privilege", "project_invitations", "privilege IN ('admin', 'editor', 'viewer')")


def downgrade():
    op.drop_constraint("ck_invitation_privilege", "project_invitations", type_="check")
    op.drop_column("project_invitations", "privilege")
    op.drop_column("projet", "member_privileges")
