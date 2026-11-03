"""Contrats HTTP e-mail, sur SQLite temporaire ; aucun e-mail externe envoyé."""
from datetime import timedelta
import json
from urllib.parse import urlsplit, parse_qs
from unittest.mock import patch
from cryptography.fernet import Fernet
from fastapi import HTTPException
from sqlalchemy.orm import Session
from test_security import DatabaseCase, request
from app.models import Utilisateur, Projet, RegistrationRequest, ProjectInvitation, UserMailAccount, MailEvent, AIGeneration
from app.services import mailer, registration
from app.services.ai_context import build_context
from app.core.config import settings

ANSWERS = {"role": "Chef de projet / PMO", "projectDomain": "Santé", "priorityGoal": "Suivre les résultats", "teamSize": "6 à 25 personnes"}


class MailFlowTests(DatabaseCase):
    def setUp(self):
        super().setUp()
        self.sent = []
        self.config = patch.multiple(settings, SMTP_USERNAME="u1@example.org", SMTP_PASSWORD="test-app-password",
                                     MAIL_CREDENTIALS_KEY=Fernet.generate_key().decode(), FRONTEND_URL="http://localhost:3000")
        self.delivery = patch.object(mailer, "deliver", side_effect=lambda *args: self.sent.append(args))
        self.authorize = patch.object(mailer, "verify_credentials")
        self.config.start()
        self.send_mock = self.delivery.start()
        self.verify_mock = self.authorize.start()

    def tearDown(self):
        self.authorize.stop()
        self.delivery.stop()
        self.config.stop()
        super().tearDown()

    def token(self, index=-1):
        return next(iter(parse_qs(urlsplit(self.sent[index][6]).fragment).values()))[0]

    async def signup(self, email="new@example.org", username="new-user", invitation=None):
        data = {"email": email, "nom_utilisateur": username, "motdepasse": "password-test-123"}
        if invitation:
            data["invitation_token"] = invitation
        status, body = await self.call("POST", "/users/", data, user=None)
        self.assertEqual(status, 202, body)
        return self.token(), body

    async def invite(self, email="u2@example.org"):
        status, body = await self.call("POST", "/projects/1/invitations", {"email": email})
        self.assertEqual(status, 201, body)
        return self.token(), body

    async def test_registration_waits_for_link_and_complete_questionnaire(self):
        token, body = await self.signup(email="New@Example.ORG")
        self.assertEqual(body["email"], "new@example.org")
        self.assertNotIn(token, json.dumps(body))
        with Session(self.engine) as db:
            self.assertEqual(db.query(Utilisateur).count(), 3)
            pending = db.query(RegistrationRequest).one()
            self.assertNotEqual(pending.password_hash, "password-test-123")
            self.assertNotEqual(pending.token_hash, token)
        self.assertEqual((await self.call("POST", "/users/login", {"login": "new@example.org", "motdepasse": "password-test-123"}, user=None))[0], 401)
        status, inspected = await self.call("POST", "/users/registration/inspect", {"token": token}, user=None)
        self.assertEqual(status, 200)
        self.assertEqual(inspected["nom_utilisateur"], "new-user")
        self.assertNotIn("password_hash", inspected)
        self.assertEqual((await self.call("POST", "/users/registration/complete", {"token": token, "answers": {"role": "PMO"}}, user=None))[0], 422)
        status, completed = await self.call("POST", "/users/registration/complete", {"token": token, "answers": ANSWERS}, user=None)
        self.assertEqual(status, 201, completed)
        self.assertTrue(completed["user"]["email_verified"])
        self.assertEqual(completed["user"]["onboarding"], ANSWERS)
        self.assertEqual(completed["user"]["niveau_acces"], "Lecteur")
        status, profile = await request("GET", "/api/v1/users/me", token=completed["access_token"])
        self.assertEqual(status, 200)
        self.assertEqual(profile["onboarding"], ANSWERS)
        with Session(self.engine) as db:
            self.assertIsNone(db.query(RegistrationRequest).one().password_hash)
        self.assertEqual((await self.call("POST", "/users/registration/complete", {"token": token, "answers": ANSWERS}, user=None))[0], 410)
        self.assertEqual((await self.call("POST", "/users/login", {"login": "NEW@EXAMPLE.ORG", "motdepasse": "password-test-123"}, user=None))[0], 200)

    async def test_existing_account_acceptance_is_required_and_email_bound(self):
        token, invitation = await self.invite()
        self.assertEqual(self.sent[-1][0], "u1@example.org")
        with Session(self.engine) as db:
            self.assertEqual(db.get(Projet, 1).membres_equipe, [3])
            self.assertNotEqual(db.get(ProjectInvitation, invitation["id"]).token_hash, token)
        _, info = await self.call("POST", "/invitations/inspect", {"token": token}, user=None)
        self.assertTrue(info["account_exists"])
        self.assertEqual((await self.call("POST", "/invitations/accept", {"token": token}, user=None))[0], 401)
        self.assertEqual((await self.call("POST", "/invitations/accept", {"token": token}, user=1))[0], 403)
        for _ in range(2):
            status, body = await self.call("POST", "/invitations/accept", {"token": token}, user=2)
            self.assertEqual(status, 200, body)
        with Session(self.engine) as db:
            self.assertEqual(db.get(Projet, 1).membres_equipe.count(2), 1)
            self.assertIsNotNone(db.get(Utilisateur, 2).email_verified_at)
        self.assertEqual((await self.call("DELETE", "/projects/1/members/2"))[0], 204)
        self.assertEqual((await self.call("POST", "/invitations/accept", {"token": token}, user=2))[0], 410)

    async def test_new_invitee_verifies_email_before_account_and_membership(self):
        invite_token, _ = await self.invite("invitee@example.org")
        _, info = await self.call("POST", "/invitations/inspect", {"token": invite_token}, user=None)
        self.assertFalse(info["account_exists"])
        registration_token, _ = await self.signup("invitee@example.org", "invited-person", invite_token)
        with Session(self.engine) as db:
            self.assertEqual(db.query(Utilisateur).count(), 3)
            self.assertEqual(db.get(Projet, 1).membres_equipe, [3])
        status, body = await self.call("POST", "/users/registration/complete", {"token": registration_token, "answers": ANSWERS}, user=None)
        self.assertEqual(status, 201, body)
        self.assertEqual(body["joined_project_id"], 1)
        with Session(self.engine) as db:
            user_id = body["user"]["id_utilisateur"]
            self.assertIn(user_id, db.get(Projet, 1).membres_equipe)
            self.assertEqual(db.query(ProjectInvitation).one().status, "accepted")

    async def test_invitation_cancelled_during_signup_does_not_grant_access(self):
        invite_token, invitation = await self.invite("invitee@example.org")
        token, _ = await self.signup("invitee@example.org", "invited-person", invite_token)
        self.assertEqual((await self.call("DELETE", f'/invitations/{invitation["id"]}'))[0], 204)
        status, body = await self.call("POST", "/users/registration/complete", {"token": token, "answers": ANSWERS}, user=None)
        self.assertEqual(status, 201)
        self.assertIsNone(body["joined_project_id"])
        self.assertTrue(body["invitation_warning"])
        with Session(self.engine) as db:
            self.assertNotIn(body["user"]["id_utilisateur"], db.get(Projet, 1).membres_equipe)

    async def test_invitation_cannot_be_used_to_register_different_email(self):
        token, _ = await self.invite("invitee@example.org")
        status, _ = await self.call("POST", "/users/", {"nom_utilisateur": "other", "email": "other@example.org", "motdepasse": "password-test-123", "invitation_token": token}, user=None)
        self.assertEqual(status, 403)

    async def test_owner_only_invites_and_direct_addition_is_blocked(self):
        for actor in (2, 3):
            self.assertEqual((await self.call("POST", "/projects/1/invitations", {"email": "other@example.org"}, user=actor))[0], 403)
            self.assertEqual((await self.call("GET", "/projects/1/invitations", user=actor))[0], 403)
        payload = {"id_utilisateur": 1, "nom_projet": "Direct", "membres_equipe": [2]}
        self.assertEqual((await self.call("POST", "/projects/", payload))[0], 409)
        self.assertEqual((await self.call("PUT", "/projects/1", payload))[0], 409)
        self.assertEqual(len(self.sent), 0)

    async def test_resend_rotates_token_and_cancel_invalidates_it(self):
        old, invitation = await self.invite()
        self.assertEqual((await self.call("POST", f'/invitations/{invitation["id"]}/resend'))[0], 429)
        with Session(self.engine) as db:
            db.get(ProjectInvitation, invitation["id"]).sent_at = registration.now() - timedelta(minutes=2)
            db.commit()
        self.assertEqual((await self.call("POST", f'/invitations/{invitation["id"]}/resend'))[0], 200)
        new = self.token()
        self.assertNotEqual(new, old)
        self.assertEqual((await self.call("POST", "/invitations/inspect", {"token": old}, user=None))[0], 404)
        self.assertEqual((await self.call("DELETE", f'/invitations/{invitation["id"]}', user=3))[0], 403)
        self.assertEqual((await self.call("DELETE", f'/invitations/{invitation["id"]}'))[0], 204)
        self.assertEqual((await self.call("POST", "/invitations/accept", {"token": new}, user=2))[0], 410)

    async def test_expired_links_are_refused(self):
        token, _ = await self.signup()
        with Session(self.engine) as db:
            db.query(RegistrationRequest).one().expires_at = registration.now() - timedelta(seconds=1)
            db.commit()
        self.assertEqual((await self.call("POST", "/users/registration/inspect", {"token": token}, user=None))[0], 410)
        self.assertEqual((await self.call("POST", "/users/registration/complete", {"token": token, "answers": ANSWERS}, user=None))[0], 410)
        token, invitation = await self.invite()
        with Session(self.engine) as db:
            db.get(ProjectInvitation, invitation["id"]).expires_at = registration.now() - timedelta(seconds=1)
            db.commit()
        self.assertEqual((await self.call("POST", "/invitations/inspect", {"token": token}, user=None))[0], 410)

    async def test_delivery_failure_does_not_claim_success_or_create_accounts(self):
        self.send_mock.side_effect = HTTPException(502, "Envoi refusé")
        status, _ = await self.call("POST", "/users/", {"email": "new@example.org", "nom_utilisateur": "new", "motdepasse": "password-test-123"}, user=None)
        self.assertEqual(status, 502)
        self.assertEqual((await self.call("POST", "/projects/1/invitations", {"email": "u2@example.org"}))[0], 502)
        with Session(self.engine) as db:
            self.assertEqual(db.query(Utilisateur).count(), 3)
            self.assertEqual(db.query(RegistrationRequest).count(), 0)
            self.assertEqual(db.query(ProjectInvitation).count(), 0)
            self.assertEqual(db.query(MailEvent).count(), 0)

    async def test_gmail_authorization_encrypted_and_sender_is_current_user(self):
        secret = "gmail-test-only-123"
        self.assertFalse((await self.call("GET", "/users/me/mail-account", user=2))[1]["configured"])
        status, body = await self.call("PUT", "/users/me/mail-account", {"app_password": secret}, user=2)
        self.assertEqual(status, 200)
        self.assertTrue(body["configured"])
        self.verify_mock.assert_called_with("u2@example.org", secret)
        with Session(self.engine) as db:
            record = db.get(UserMailAccount, 2)
            self.assertNotEqual(record.encrypted_password, secret)
            self.assertEqual(mailer.credential_cipher().decrypt(record.encrypted_password.encode()).decode(), secret)
            context = build_context(db, db.get(Utilisateur, 2), [2])
            self.assertNotIn(secret, json.dumps(context))
        _, users = await self.call("GET", "/users/")
        self.assertNotIn("encrypted_password", json.dumps(users))
        self.assertEqual((await self.call("POST", "/projects/2/invitations", {"email": "new@example.org"}, user=2))[0], 201)
        self.assertEqual(self.sent[-1][0], "u2@example.org")
        self.assertEqual((await self.call("DELETE", "/users/me/mail-account", user=2))[0], 204)
        self.assertFalse((await self.call("GET", "/users/me/mail-account", user=2))[1]["configured"])

    async def test_profile_is_persisted_private_and_used_only_for_current_ai_user(self):
        status, body = await self.call("PUT", "/users/me/onboarding", ANSWERS)
        self.assertEqual(status, 200)
        self.assertEqual(body["onboarding"], ANSWERS)
        self.assertEqual((await self.call("GET", "/users/me"))[1]["onboarding"], ANSWERS)
        _, public = await self.call("GET", "/users/1", user=3)
        self.assertNotIn("onboarding", public)
        with Session(self.engine) as db:
            self.assertEqual(build_context(db, db.get(Utilisateur, 1), [1])["user_profile"], ANSWERS)
            self.assertNotIn("user_profile", build_context(db, db.get(Utilisateur, 3), [1]))
            context = build_context(db, db.get(Utilisateur, 1), [1])
            job = AIGeneration(id_projet=1, id_utilisateur=1, kind="question", status="ready", request={"kind": "question"}, context=context)
            db.add(job)
            db.commit()
            job_id = job.id
        _, shared_sources = await self.call("GET", f"/ai/generations/{job_id}/sources", user=3)
        self.assertNotIn("user_profile", shared_sources)
        self.assertEqual((await self.call("PUT", "/users/2", {"onboarding": ANSWERS}))[0], 403)

    async def test_missing_smtp_and_cipher_fail_without_success(self):
        with patch.object(settings, "SMTP_PASSWORD", ""):
            self.assertEqual((await self.call("POST", "/users/", {"email": "new@example.org", "nom_utilisateur": "new", "motdepasse": "password-test-123"}, user=None))[0], 503)
        with patch.object(settings, "MAIL_CREDENTIALS_KEY", ""):
            self.assertEqual((await self.call("PUT", "/users/me/mail-account", {"app_password": "test-app-password"}, user=2))[0], 503)
        self.assertEqual(len(self.sent), 0)

    async def test_signup_validation_does_not_echo_secrets_and_no_privilege_bypass(self):
        secret = "short"
        status, body = await self.call("POST", "/users/", {"email": "new@example.org", "nom_utilisateur": "new", "motdepasse": secret}, user=None)
        self.assertEqual(status, 422)
        self.assertNotIn(secret, json.dumps(body))
        for update in [{"email": "bad"}, {"nom_utilisateur": "u2@example.org"}, {"niveau_acces": "Administrateur"}]:
            payload = {"email": "new@example.org", "nom_utilisateur": "new", "motdepasse": "password-test-123", **update}
            self.assertEqual((await self.call("POST", "/users/", payload, user=None))[0], 422)

    async def test_normalized_uniqueness_and_registration_cooldown(self):
        status, _ = await self.call("POST", "/users/", {"email": "U1@EXAMPLE.ORG", "nom_utilisateur": "new", "motdepasse": "password-test-123"}, user=None)
        self.assertEqual(status, 409)
        status, _ = await self.call("POST", "/users/", {"email": "new@example.org", "nom_utilisateur": "USER1", "motdepasse": "password-test-123"}, user=None)
        self.assertEqual(status, 409)
        await self.signup()
        self.assertEqual((await self.call("POST", "/users/", {"email": "NEW@example.org", "nom_utilisateur": "new", "motdepasse": "password-test-123"}, user=None))[0], 429)
        self.assertEqual((await self.call("PUT", "/users/1", {"nom_utilisateur": "USER1", "email": "U1@EXAMPLE.ORG"}))[0], 200)
