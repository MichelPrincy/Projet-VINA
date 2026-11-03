"""Droits du projet : refus sans mutation, délégation et révocation immédiate."""
from unittest.mock import patch
from urllib.parse import urlsplit, parse_qs
from sqlalchemy.orm import Session
from fastapi import WebSocketDisconnect
from test_security import DatabaseCase
from app.models import Projet, Utilisateur, ProjectInvitation, AIGeneration, Tache
from app.services import mailer
from app.services.ai_context import build_context


class PrivilegeTests(DatabaseCase):
    async def test_project_responses_and_fail_closed_missing_privilege(self):
        for actor, role in [(1, "admin"), (3, "editor")]:
            status, project = await self.call("GET", "/projects/1", user=actor)
            self.assertEqual(status, 200)
            self.assertEqual(project["my_privilege"], role)
            self.assertEqual(project["permissions"]["manage_team"], role == "admin")
            self.assertEqual(project["member_privileges"], {"1": "admin", "3": "editor"})
        with Session(self.engine) as db:
            db.get(Projet, 1).member_privileges = {}
            db.get(Utilisateur, 3).niveau_acces = "Administrateur"
            db.commit()
        _, project = await self.call("GET", "/projects/1", user=3)
        self.assertEqual(project["my_privilege"], "viewer")
        self.assertEqual((await self.call("PATCH", "/tasks/1/status", {"statut": "termine"}, user=3))[0], 403)

    async def test_only_admin_assigns_rights_and_creator_is_immutable(self):
        path = "/projects/1/members/3/privilege"
        for actor in (2, 3, None):
            self.assertEqual((await self.call("PATCH", path, {"privilege": "admin"}, user=actor))[0], 401 if actor is None else 403)
        for invalid in ("owner", "Administrateur", "visitor", "", None):
            self.assertEqual((await self.call("PATCH", path, {"privilege": invalid}))[0], 422)
        self.assertEqual((await self.call("PATCH", path, {"privilege": "admin"}))[0], 200)
        self.assertEqual((await self.call("PUT", "/projects/1", {"id_utilisateur": 3, "nom_projet": "Administration déléguée"}, user=3))[0], 200)
        self.assertEqual((await self.call("PATCH", "/projects/1/members/1/privilege", {"privilege": "viewer"}, user=3))[0], 409)
        self.assertEqual((await self.call("DELETE", "/projects/1/members/1", user=3))[0], 409)
        self.assertEqual((await self.call("PATCH", "/projects/1/members/2/privilege", {"privilege": "admin"}, user=3))[0], 404)
        self.assertEqual((await self.call("PATCH", "/projects/2/members/3/privilege", {"privilege": "admin"}, user=3))[0], 403)
        self.assertEqual((await self.call("PUT", "/projects/1", {"id_utilisateur": 1, "nom_projet": "x", "member_privileges": {"3": "admin"}}))[0], 422)
        _, project = await self.call("GET", "/projects/1")
        self.assertEqual(project["id_utilisateur"], 1)

    async def test_same_jwt_loses_write_then_read_access_immediately(self):
        token_before = self.tokens[3]
        self.assertEqual((await self.call("PATCH", "/projects/1/members/3/privilege", {"privilege": "viewer"}))[0], 200)
        self.assertEqual((await self.call("GET", "/tasks/1", user=3))[0], 200)
        self.assertEqual((await self.call("DELETE", "/tasks/1", user=3))[0], 403)
        self.assertEqual((await self.call("DELETE", "/projects/1/members/3"))[0], 204)
        self.assertEqual((await self.call("GET", "/tasks/1", user=3))[0], 403)
        self.assertEqual(self.tokens[3], token_before)

    async def test_editor_other_modules_denied_and_viewer_reads_do_not_write(self):
        for actor in (3,):
            for path, payload in [
                ("/evaluations/", {"id_projet": 1}),
                ("/evaluations/risques", {"id_projet": 1, "intitule": "Retard"}),
                ("/evaluations/indicateurs", {"id_projet": 1, "nom_indicateur": "Qualité", "valeur_cible": 10}),
                ("/alerts/projects/1/refresh", None),
                ("/projects/1/invitations", {"email": "client@example.org"}),
            ]:
                self.assertEqual((await self.call("POST", path, payload, user=actor))[0], 403, path)
        with Session(self.engine) as db:
            db.get(Projet, 1).member_privileges = {"3": "viewer"}
            db.commit()
        def snapshot():
            from app.core.database import Base
            with Session(self.engine) as db:
                return {t.name: db.execute(t.select()).all() for t in Base.metadata.sorted_tables}
        before = snapshot()
        for path in ("/projects/1", "/tasks/1", "/phases/project/1", "/alerts/projects/1", "/alerts/projects/1/health"):
            self.assertEqual((await self.call("GET", path, user=3))[0], 200)
        self.assertEqual(snapshot(), before)
        with patch.object(mailer, "deliver") as delivery:
            self.assertEqual((await self.call("POST", "/ai/projects/1/generations", {"kind": "chat", "instructions": "Ajoute une tâche"}, user=3))[0], 403)
            delivery.assert_not_called()

    async def test_invited_privilege_persists_and_replay_does_not_restore_old_rights(self):
        sent = []
        with patch.object(mailer, "sender_credentials", return_value=("u1@example.org", "test")), \
             patch.object(mailer, "deliver", side_effect=lambda *args: sent.append(args)):
            status, invite = await self.call("POST", "/projects/1/invitations", {"email": "u2@example.org", "privilege": "admin"})
            self.assertEqual(status, 201, invite)
            token = parse_qs(urlsplit(sent[0][6]).fragment)["invitation"][0]
            self.assertEqual((await self.call("PATCH", f'/invitations/{invite["id"]}/privilege', {"privilege": "editor"}, user=3))[0], 403)
            self.assertEqual((await self.call("PATCH", f'/invitations/{invite["id"]}/privilege', {"privilege": "editor"}))[0], 200)
            self.assertEqual((await self.call("POST", "/invitations/accept", {"token": token}, user=2))[0], 200)
            _, project = await self.call("GET", "/projects/1", user=2)
            self.assertEqual(project["my_privilege"], "editor")
            await self.call("PATCH", "/projects/1/members/2/privilege", {"privilege": "viewer"})
            self.assertEqual((await self.call("POST", "/invitations/accept", {"token": token}, user=2))[0], 200)
            _, project = await self.call("GET", "/projects/1", user=2)
            self.assertEqual(project["my_privilege"], "viewer")

    async def test_delegated_admin_invites_but_demotion_revokes_pending_links(self):
        await self.call("PATCH", "/projects/1/members/3/privilege", {"privilege": "admin"})
        sent = []
        with patch.object(mailer, "sender_credentials", return_value=("u3@example.org", "test")), \
             patch.object(mailer, "deliver", side_effect=lambda *args: sent.append(args)):
            status, invite = await self.call("POST", "/projects/1/invitations", {"email": "u2@example.org", "privilege": "admin"}, user=3)
            self.assertEqual(status, 201, invite)
            token = parse_qs(urlsplit(sent[0][6]).fragment)["invitation"][0]
            self.assertEqual((await self.call("POST", "/invitations/inspect", {"token": token}, user=None))[0], 200)
            await self.call("PATCH", "/projects/1/members/3/privilege", {"privilege": "editor"})
            self.assertEqual((await self.call("POST", "/invitations/accept", {"token": token}, user=2))[0], 410)
            with Session(self.engine) as db:
                self.assertEqual(db.get(ProjectInvitation, invite["id"]).status, "revoked")
                self.assertNotIn(2, db.get(Projet, 1).membres_equipe)

    async def test_ai_mixed_batch_cannot_escalate_editor_and_revocation_blocks_apply(self):
        with Session(self.engine) as db:
            context = build_context(db, db.get(Utilisateur, 1), [1])
            output = {"resume": "Lot", "operations": [
                {"entity": "tache", "action": "update", "id": 1, "ref": None, "data": {"title": "Interdit"}, "reason": "test"},
                {"entity": "projet", "action": "update", "id": 1, "ref": None, "data": {"nom_projet": "Escalade"}, "reason": "test"},
            ]}
            job = AIGeneration(id_projet=1, id_utilisateur=1, kind="changes", status="ready", request={"kind": "changes"}, context=context, output=output)
            db.add(job); db.commit(); job_id = job.id
        path = f"/ai/generations/{job_id}"
        self.assertEqual((await self.call("POST", path+"/preview", {"confirm": True}, user=3))[0], 403)
        _, preview = await self.call("POST", path+"/preview", {"confirm": True})
        self.assertEqual((await self.call("POST", path+"/apply", {"confirm": True, "revision": preview["revision"]}, user=3))[0], 403)
        await self.call("PATCH", "/projects/1/members/3/privilege", {"privilege": "viewer"})
        self.assertEqual((await self.call("POST", path+"/apply", {"confirm": True, "revision": preview["revision"]}, user=3))[0], 403)
        with Session(self.engine) as db:
            self.assertEqual(db.get(Tache, 1).title, "Tâche")
            self.assertEqual(db.get(AIGeneration, job_id).status, "ready")

    async def test_websocket_rechecks_privilege_before_every_message(self):
        from app.api.endpoints import chat
        from app.models import Chat
        case = self
        class Socket:
            messages = []
            count = 0
            closed = None
            async def accept(self): pass
            async def close(self, code): self.closed = code
            async def send_json(self, value): self.messages.append(value)
            async def receive_json(self):
                self.count += 1
                if self.count == 2:
                    with Session(case.engine) as db:
                        db.get(Projet, 1).member_privileges = {"3": "viewer"}
                        db.commit()
                if self.count > 2: raise WebSocketDisconnect()
                return {"message": "Message éditeur", "channel": "general"}
        socket = Socket()
        with patch.object(chat, "SessionLocal", lambda: Session(self.engine)):
            await chat.chat_websocket_endpoint(socket, 1, self.tokens[3])
        self.assertEqual(socket.closed, 1008)
        with Session(self.engine) as db:
            self.assertEqual(db.query(Chat).count(), 1)
        self.assertNotIn(socket, chat.manager.tokens)

    async def test_revoked_recipient_receives_no_websocket_broadcast(self):
        from app.api.endpoints import chat
        class Socket:
            messages = []
            closed = None
            async def send_json(self, value): self.messages.append(value)
            async def close(self, code): self.closed = code
        socket = Socket()
        chat.manager.register(socket, 1, self.tokens[3])
        with Session(self.engine) as db:
            db.get(Projet, 1).membres_equipe = []
            db.commit()
        with patch.object(chat, "SessionLocal", lambda: Session(self.engine)):
            await chat.manager.broadcast_to_project({"message": "Confidentiel"}, 1)
        self.assertEqual(socket.closed, 1008)
        self.assertEqual(socket.messages, [])
