"""Vérifie la migration et les droits PostgreSQL dans une transaction annulée."""
from importlib.util import spec_from_file_location, module_from_spec
from pathlib import Path
from uuid import uuid4
from alembic.migration import MigrationContext
from alembic.operations import Operations
from sqlalchemy import inspect, text
from sqlalchemy.orm import Session
from fastapi import HTTPException
from app.core.database import engine
from app.models import Utilisateur, Projet, ProjectInvitation
from app.api.access import get_accessible_project, project_privilege
from app.api.endpoints.mail import change_member_privilege
from app.schemas.mail_schema import PrivilegeChange
from app.services.registration import now, join_invitation
from datetime import timedelta


def main():
    if engine.dialect.name != "postgresql":
        raise RuntimeError("Cette vérification attend PostgreSQL.")
    with engine.connect() as connection:
        outer = connection.begin()
        migrated = "member_privileges" in {c["name"] for c in inspect(connection).get_columns("projet")}
        project_id = None
        try:
            path = Path(__file__).resolve().parents[1] / "alembic/versions/b8e620d4f731_project_privileges.py"
            spec = spec_from_file_location("privileges_migration", path)
            migration = module_from_spec(spec)
            spec.loader.exec_module(migration)
            migration.op = Operations(MigrationContext.configure(connection))
            if not migrated:
                migration.upgrade()
                rows = connection.execute(text("SELECT id_utilisateur, membres_equipe, member_privileges FROM projet")).mappings()
                for row in rows:
                    assert row["member_privileges"] == {str(pk): "editor" for pk in (row["membres_equipe"] or []) if pk != row["id_utilisateur"]}
            with Session(bind=connection, join_transaction_mode="create_savepoint") as db:
                marker = uuid4().hex
                users = [Utilisateur(nom_utilisateur=f"acl_{marker}_{i}", email=f"acl_{marker}_{i}@example.org", motdepasse="unused") for i in range(3)]
                db.add_all(users); db.flush()
                owner, member, invited = users
                project = Projet(id_utilisateur=owner.id_utilisateur, nom_projet="Vérification droits annulée",
                                 membres_equipe=[member.id_utilisateur], member_privileges={str(member.id_utilisateur): "editor"})
                db.add(project); db.commit(); project_id = project.id_projet
                get_accessible_project(db, member, project_id, permission="planning")
                try:
                    get_accessible_project(db, member, project_id, permission="admin")
                    raise AssertionError("Un éditeur ne doit pas administrer le projet.")
                except HTTPException as exc:
                    assert exc.status_code == 403
                change_member_privilege(project_id, member.id_utilisateur, PrivilegeChange(privilege="admin"), db, owner)
                get_accessible_project(db, member, project_id, permission="admin")
                invitation = ProjectInvitation(id_projet=project_id, email=invited.email, token_hash=uuid4().hex * 2,
                    invited_by=member.id_utilisateur, privilege="viewer", status="pending", expires_at=now()+timedelta(days=1))
                db.add(invitation); db.flush()
                join_invitation(db, invitation, invited); db.commit()
                assert project_privilege(project, invited.id_utilisateur) == "viewer"
                change_member_privilege(project_id, member.id_utilisateur, PrivilegeChange(privilege="viewer"), db, owner)
                try:
                    get_accessible_project(db, member, project_id, permission="planning")
                    raise AssertionError("La rétrogradation doit retirer les droits d'écriture.")
                except HTTPException as exc:
                    assert exc.status_code == 403
                db.rollback()
            if not migrated:
                migration.downgrade()
                assert "member_privileges" not in {c["name"] for c in inspect(connection).get_columns("projet")}
            print("PostgreSQL : migration, anciens membres, délégation admin, invitation lecteur et rétrogradation vérifiés.")
        finally:
            outer.rollback()
    with engine.connect() as check:
        assert ("member_privileges" in {c["name"] for c in inspect(check).get_columns("projet")}) == migrated
        if project_id:
            assert check.execute(text("SELECT count(*) FROM projet WHERE id_projet=:id"), {"id": project_id}).scalar_one() == 0
    print("Transaction annulée ; aucune donnée de test conservée, aucun e-mail envoyé.")


if __name__ == "__main__":
    main()
