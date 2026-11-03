"""Migration et parcours e-mail sur PostgreSQL, dans une transaction annulée.

Ne contacte ni Gmail ni un fournisseur IA. N'affiche aucun lien ou secret.
Peut s'exécuter avant ou après application de la migration.
"""
from importlib.util import spec_from_file_location, module_from_spec
from pathlib import Path
from unittest.mock import patch
from urllib.parse import urlsplit, parse_qs
from uuid import uuid4
from alembic.migration import MigrationContext
from alembic.operations import Operations
from sqlalchemy import inspect, text
from sqlalchemy.orm import Session
from cryptography.fernet import Fernet
from app.core.database import engine
from app.core.config import settings
from app.models import Utilisateur, Projet, ProjectInvitation
from app.schemas.mail_schema import RegistrationStart, RegistrationComplete, OnboardingAnswers
from app.services import registration, invitations, mailer


def main():
    if engine.dialect.name != "postgresql":
        raise RuntimeError("Vérification PostgreSQL uniquement.")
    connection = engine.connect()
    outer = connection.begin()
    migrated = "registration_requests" in inspect(connection).get_table_names()
    project_id = None
    try:
        if not migrated:
            path = Path(__file__).resolve().parents[1] / "alembic/versions/a7d419c2e630_registration_invitations_profiles.py"
            spec = spec_from_file_location("mail_migration", path)
            migration = module_from_spec(spec)
            spec.loader.exec_module(migration)
            migration.op = Operations(MigrationContext.configure(connection))
            migration.upgrade()
        outbox = []
        with patch.multiple(settings, SMTP_USERNAME="verification@example.org", SMTP_PASSWORD="test-only",
                            MAIL_CREDENTIALS_KEY=Fernet.generate_key().decode(), FRONTEND_URL="http://localhost:3000"), \
             patch.object(mailer, "deliver", side_effect=lambda *args: outbox.append(args)), \
             Session(bind=connection, join_transaction_mode="create_savepoint") as db:
            marker = uuid4().hex
            owner = Utilisateur(nom_utilisateur="verify_mail_" + marker, email="verification@example.org", motdepasse="unused")
            # Éviter une collision avec un compte réel éventuel en gardant un expéditeur de test unique.
            owner.email = marker + "@example.org"
            db.add(owner)
            db.flush()
            with patch.object(settings, "SMTP_USERNAME", owner.email):
                project = Projet(nom_projet="Vérification invitation annulée", id_utilisateur=owner.id_utilisateur, membres_equipe=[])
                db.add(project)
                db.commit()
                project_id = project.id_projet
                target = "invite_" + marker + "@example.org"
                invitation = invitations.send(db, owner, project_id, target)
                assert project.membres_equipe == []
                invite_token = parse_qs(urlsplit(outbox[-1][6]).fragment)["invitation"][0]
                registration.start(db, RegistrationStart(nom_utilisateur="new_" + marker, email=target,
                                   motdepasse="test-password-123", invitation_token=invite_token), "isolated-test")
                assert db.query(Utilisateur).filter_by(email_key=target).first() is None
                token = parse_qs(urlsplit(outbox[-1][6]).fragment)["registration"][0]
                user, result = registration.complete(db, RegistrationComplete(token=token, answers=OnboardingAnswers(
                    role="PMO", projectDomain="Santé", priorityGoal="Suivi", teamSize="Petite équipe")))
                assert result["joined_project_id"] == project_id
                db.refresh(project)
                assert user.id_utilisateur in project.membres_equipe
                assert user.email_verified_at is not None
                assert user.onboarding["projectDomain"] == "Santé"
                assert db.get(ProjectInvitation, invitation.id).status == "accepted"
        if not migrated:
            migration.downgrade()
            assert "registration_requests" not in inspect(connection).get_table_names()
        print("PostgreSQL : migration, inscription vérifiée, questionnaire et invitation acceptée vérifiés.")
    finally:
        outer.rollback()
        connection.close()
    with engine.connect() as check:
        if project_id:
            assert check.execute(text("SELECT COUNT(*) FROM projet WHERE id_projet=:id"), {"id": project_id}).scalar_one() == 0
        assert ("registration_requests" in inspect(check).get_table_names()) == migrated
    print("Transaction externe annulée ; aucune donnée de vérification conservée, aucun e-mail envoyé.")


if __name__ == "__main__":
    main()
