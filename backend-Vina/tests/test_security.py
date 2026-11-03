"""Régressions HTTP de cloisonnement, sur SQLite en mémoire uniquement.

Exécuter depuis backend-Vina : venv/Scripts/python.exe -m unittest discover -s tests -v
Aucun serveur ni paquet de test supplémentaire nécessaire.
"""
import asyncio
import json
import os
from pathlib import Path
import secrets
import subprocess
import sys
import unittest

os.environ["DATABASE_URL"] = "sqlite:///:memory:"
os.environ["PROJECT_NAME"] = "VINA tests"
os.environ["JWT_SECRET_KEY"] = secrets.token_urlsafe(48)

import jwt
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.main import app
from app.core.database import Base, get_db
from app.core.security import create_access_token, SECRET_KEY, ALGORITHM
from app.models import (
    Utilisateur, Projet, Phase, Tache, SousTache, Role, CadreLogique,
    ObjectifSpecifique, Resultat, Activite, Jalon, Livrable,
)


async def request(method, path, token=None, payload=None, raw=False):
    """Échange ASGI HTTP complet, avec attente bloquante après le corps reçu."""
    path, _, query = path.partition("?")
    messages = []
    received = False

    async def receive():
        nonlocal received
        if not received:
            received = True
            return {"type": "http.request", "body": json.dumps(payload).encode()
                    if payload is not None else b"", "more_body": False}
        await asyncio.Event().wait()

    async def send(message):
        messages.append(message)

    headers = [(b"content-type", b"application/json")]
    if token:
        headers.append((b"authorization", f"Bearer {token}".encode()))
    await asyncio.wait_for(app({
        "type": "http", "asgi": {"version": "3.0"}, "http_version": "1.1",
        "method": method, "scheme": "http", "path": path,
        "raw_path": path.encode(), "query_string": query.encode(),
        "root_path": "", "headers": headers, "client": ("127.0.0.1", 1),
        "server": ("test", 80),
    }, receive, send), timeout=5)
    status = next(m["status"] for m in messages if m["type"] == "http.response.start")
    body = b"".join(m.get("body", b"") for m in messages if m["type"] == "http.response.body")
    return status, body if raw else json.loads(body) if body else None


# Chaque opération auparavant non cloisonnée est testée avec propriétaire,
# membre, non-membre et sans token, sur une base neuve à chaque fois.
CASES = [
    ("GET", "/tasks/?project_id=1", None, 200),
    ("POST", "/tasks/", {"id_projet": 1, "title": "nouvelle"}, 201),
    ("GET", "/tasks/1", None, 200),
    ("PUT", "/tasks/1", {"title": "modifiée"}, 200),
    ("PATCH", "/tasks/1/status", {"statut": "termine"}, 200),
    ("DELETE", "/tasks/1", None, 204),
    ("POST", "/tasks/1/subtasks", {"nom_soustache": "nouvelle"}, 201),
    ("GET", "/tasks/1/subtasks", None, 200),
    ("PUT", "/tasks/subtasks/1", {"nom_soustache": "modifiée"}, 200),
    ("DELETE", "/tasks/subtasks/1", None, 204),
    ("PATCH", "/tasks/subtasks/1/toggle", None, 200),
    ("GET", "/phases/project/1", None, 200),
    ("POST", "/phases/", {"id_projet": 1, "nom_phase": "nouvelle"}, 201),
    ("GET", "/phases/1", None, 200),
    ("PUT", "/phases/1", {"nom_phase": "modifiée"}, 200),
    ("DELETE", "/phases/1", None, 204),
    ("GET", "/roles/projet/1", None, 200),
    ("POST", "/roles/", {"id_projet": 1, "nom_role": "nouveau"}, 201),
    ("PUT", "/roles/1", {"nom_role": "modifié"}, 200),
    ("DELETE", "/roles/1", None, 204),
    ("GET", "/framework/cadre-logique/projet/1", None, 200),
    ("POST", "/framework/cadre-logique", {"id_projet": 1, "objectif_general": "nouveau"}, 201),
    ("PUT", "/framework/cadre-logique/1", {"objectif_general": "modifié"}, 200),
    ("POST", "/framework/objectifs-specifiques", {"id_cadre_logique": 1, "libelle": "nouveau"}, 201),
    ("PUT", "/framework/objectifs-specifiques/1", {"libelle": "modifié"}, 200),
    ("DELETE", "/framework/objectifs-specifiques/1", None, 204),
    ("POST", "/framework/resultats", {"id_objectif_specifique": 1, "libelle": "nouveau"}, 201),
    ("PUT", "/framework/resultats/1", {"libelle": "modifié"}, 200),
    ("DELETE", "/framework/resultats/1", None, 204),
    ("POST", "/framework/activites", {"id_resultat": 1, "libelle": "nouvelle"}, 201),
    ("PUT", "/framework/activites/1", {"libelle": "modifiée"}, 200),
    ("DELETE", "/framework/activites/1", None, 204),
    ("GET", "/framework/jalons/projet/1", None, 200),
    ("GET", "/framework/jalons/phase/1", None, 200),
    ("POST", "/framework/jalons", {"id_phase": 1, "nom_jalon": "nouveau"}, 201),
    ("PUT", "/framework/jalons/1", {"nom_jalon": "modifié"}, 200),
    ("DELETE", "/framework/jalons/1", None, 204),
    ("POST", "/framework/jalons/1/livrables", {"nom_livrable": "nouveau"}, 201),
    ("PUT", "/framework/livrables/1", {"nom_livrable": "modifié"}, 200),
    ("DELETE", "/framework/livrables/1", None, 204),
]


class DatabaseCase(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://", poolclass=StaticPool,
                                    connect_args={"check_same_thread": False})

        @event.listens_for(self.engine, "connect")
        def enable_fk(connection, _):
            connection.execute("PRAGMA foreign_keys=ON")

        Base.metadata.create_all(self.engine)
        with Session(self.engine) as db:
            db.add_all([Utilisateur(id_utilisateur=i, nom_utilisateur=f"user{i}",
                        email=f"u{i}@example.org", motdepasse="unused") for i in (1, 2, 3)])
            db.flush()
            db.add_all([Projet(id_projet=i, id_utilisateur=i, nom_projet=f"Projet {i}",
                               membres_equipe=[3] if i == 1 else [],
                               member_privileges={"3": "editor"} if i == 1 else {}) for i in (1, 2)])
            db.flush()
            for i in (1, 2):
                db.add(Phase(id_phase=i, id_projet=i, nom_phase="Phase"))
                db.add(Role(id_role=i, id_projet=i, nom_role="Rôle"))
                db.add(CadreLogique(id_cadre_logique=i, id_projet=i, objectif_general="Objectif"))
            db.flush()
            db.add_all([Tache(id_tache=i, id_projet=i, title="Tâche") for i in (1, 2)])
            db.add(Jalon(id_jalon=1, id_phase=1, nom_jalon="Jalon"))
            db.add(ObjectifSpecifique(id_objectif_specifique=1, id_cadre_logique=1, libelle="Objectif"))
            db.flush()
            db.add(SousTache(id_soustache=1, id_tache=1, nom_soustache="Sous-tâche"))
            db.add(Livrable(id_livrable=1, id_jalon=1, nom_livrable="Livrable"))
            db.add(Resultat(id_resultat=1, id_objectif_specifique=1, libelle="Résultat"))
            db.flush()
            db.add(Activite(id_activite=1, id_resultat=1, libelle="Activité"))
            db.commit()

        def database():
            with Session(self.engine) as db:
                yield db

        app.dependency_overrides[get_db] = database
        self.tokens = {i: create_access_token({"sub": str(i)}) for i in (1, 2, 3)}

    def tearDown(self):
        app.dependency_overrides.clear()
        self.engine.dispose()

    async def call(self, method, path, payload=None, user=1):
        return await request(method, "/api/v1" + path,
                             self.tokens.get(user), payload)


class ProjectSecurityTests(DatabaseCase):
    async def test_unfiltered_tasks_are_scoped(self):
        for user, project in [(1, 1), (2, 2), (3, 1)]:
            status, body = await self.call("GET", "/tasks/", user=user)
            self.assertEqual(status, 200)
            self.assertEqual([t["id_projet"] for t in body], [project])

    async def test_cross_project_references_are_rejected(self):
        for method, path, payload, expected in [
            ("POST", "/tasks/", {"id_projet": 1, "title": "x", "id_role": 2}, 400),
            ("PUT", "/tasks/1", {"id_role": 2}, 400),
            ("PUT", "/tasks/1", {"id_phase": 2}, 400),
            ("PUT", "/framework/jalons/1", {"id_phase": 2}, 403),
        ]:
            status, _ = await self.call(method, path, payload)
            self.assertEqual(status, expected)
        # Même avec l'accès aux deux projets, un jalon reste dans son projet.
        with Session(self.engine) as db:
            db.get(Projet, 2).membres_equipe = [1]
            db.get(Projet, 2).member_privileges = {"1": "admin"}
            db.commit()
        status, _ = await self.call("PUT", "/framework/jalons/1", {"id_phase": 2})
        self.assertEqual(status, 400)

    async def test_missing_resource(self):
        for path in ["/tasks/999", "/phases/999", "/framework/jalons/phase/999"]:
            self.assertEqual((await self.call("GET", path))[0], 404)

    async def test_administrator_has_no_implicit_project_access(self):
        with Session(self.engine) as db:
            db.get(Utilisateur, 2).niveau_acces = "Administrateur"
            db.commit()
        self.assertEqual((await self.call("GET", "/tasks/1", user=2))[0], 403)

    async def test_old_secret_token_rejected(self):
        token = jwt.encode({"sub": "1"}, "VOTRE_CLE_SECRETE_TRES_CURATIVE_ET_UNIQUE", algorithm=ALGORITHM)
        self.assertEqual((await request("GET", "/api/v1/tasks/", token))[0], 401)
        valid = jwt.encode({"sub": "1"}, SECRET_KEY, algorithm=ALGORITHM)
        self.assertEqual((await request("GET", "/api/v1/tasks/", valid))[0], 200)

    async def test_task_date_formats_round_trip(self):
        fields = ("date_debut", "date_fin", "due_date")
        for value in ["2026-11-02", "02/11/2026", "02-11-2026", "2 novembre 2026",
                      "2026-11-02T10:30:00+03:00", "début novembre 2026", "", "x" * 100, None]:
            dates = dict.fromkeys(fields, value)
            status, body = await self.call("POST", "/tasks/", {
                "id_projet": 1, "title": "Dates souples", **dates,
            })
            self.assertEqual(status, 201)
            task_id = body["id_tache"]
            for field in fields:
                self.assertEqual(body[field], value)
            status, loaded = await self.call("GET", f"/tasks/{task_id}")
            self.assertEqual(status, 200)
            for field in fields:
                self.assertEqual(loaded[field], value)
            status, updated = await self.call("PUT", "/tasks/1", dates)
            self.assertEqual(status, 200)
            for field in fields:
                self.assertEqual(updated[field], value)
            status, tasks = await self.call("GET", "/tasks/?project_id=1")
            self.assertEqual(status, 200)
            saved = next(t for t in tasks if t["id_tache"] == 1)
            for field in fields:
                self.assertEqual(saved[field], value)

    async def test_task_dates_reject_invalid_types_and_oversize(self):
        for field in ("date_debut", "date_fin", "due_date"):
            for value in ["x" * 101, 123, ["2026-11-02"], {"date": "2026-11-02"}]:
                for method, path, base in [
                    ("POST", "/tasks/", {"id_projet": 1, "title": "x"}),
                    ("PUT", "/tasks/1", {}),
                ]:
                    status, _ = await self.call(method, path, {**base, field: value})
                    self.assertEqual(status, 422)

    async def test_task_dates_omitted_on_update_are_preserved(self):
        dates = {"date_debut": "02/11/2026", "date_fin": "fin novembre", "due_date": "2026-11-30"}
        self.assertEqual((await self.call("PUT", "/tasks/1", dates))[0], 200)
        status, body = await self.call("PUT", "/tasks/1", {"title": "Autre titre"})
        self.assertEqual(status, 200)
        self.assertEqual({field: body[field] for field in dates}, dates)

    def test_task_date_types_match_existing_migration(self):
        import importlib.util
        from unittest.mock import patch
        from sqlalchemy import String

        migration = Path(__file__).resolve().parents[1] / "alembic/versions/17c7631528ea_change_date_debut_et_date_fin_to_varchar.py"
        spec = importlib.util.spec_from_file_location("task_dates_migration", migration)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        with patch.object(module.op, "alter_column") as alter:
            module.upgrade()
        self.assertEqual(len(alter.call_args_list), 3)
        for call in alter.call_args_list:
            table, field = call.args
            self.assertEqual(table, "tache")
            model_type = Tache.__table__.c[field].type
            self.assertIsInstance(model_type, String)
            self.assertEqual(model_type.length, call.kwargs["type_"].length)

    async def create_evaluation(self, names=("Pertinence",), statut="Brouillon"):
        status, body = await self.call("POST", "/evaluations/", {
            "id_projet": 1, "statut": statut,
            "criteres": [{"critere": name, "score": 3, "argumentaire": "Initial"} for name in names],
        })
        self.assertEqual(status, 201)
        return body

    async def test_evaluation_repeated_corrections_reuse_criterion(self):
        evaluation = await self.create_evaluation()
        criterion_id = evaluation["criteres"][0]["id_critere"]
        for score in [4, 2, 5]:
            status, body = await self.call("PUT", f'/evaluations/{evaluation["id_evaluation"]}', {
                "criteres": [{"critere": "Pertinence", "score": score, "argumentaire": f"Correction {score}"}],
            })
            self.assertEqual(status, 200)
            self.assertEqual(len(body["criteres"]), 1)
            self.assertEqual(body["criteres"][0]["id_critere"], criterion_id)
            self.assertEqual(body["criteres"][0]["argumentaire"], f"Correction {score}")
            self.assertEqual(body["score_global"], score)
        _, saved = await self.call("GET", "/evaluations/project/1")
        self.assertEqual(saved[0]["criteres"], body["criteres"])

    async def test_evaluation_add_remove_empty_and_readd(self):
        evaluation = await self.create_evaluation(("Pertinence", "Cohérence"))
        retained = evaluation["criteres"][0]["id_critere"]
        path = f'/evaluations/{evaluation["id_evaluation"]}'
        status, body = await self.call("PUT", path, {"criteres": [
            {"critere": "Impact", "score": 5, "argumentaire": "Nouveau"},
            {"critere": "Pertinence", "score": 4, "argumentaire": "Corrigé"},
        ]})
        self.assertEqual(status, 200)
        by_name = {c["critere"]: c for c in body["criteres"]}
        self.assertEqual(set(by_name), {"Pertinence", "Impact"})
        self.assertEqual(by_name["Pertinence"]["id_critere"], retained)
        self.assertEqual(body["score_global"], 4.5)
        status, body = await self.call("PUT", path, {"criteres": []})
        self.assertEqual(status, 200)
        self.assertEqual(body["criteres"], [])
        self.assertIsNone(body["score_global"])
        status, body = await self.call("PUT", path, {"criteres": [
            {"critere": "Pertinence", "score": 2, "argumentaire": "Réintroduit"},
        ]})
        self.assertEqual(status, 200)
        self.assertEqual(body["score_global"], 2)

    async def test_evaluation_duplicate_criteria_do_not_change_saved_data(self):
        evaluation = await self.create_evaluation()
        status, _ = await self.call("PUT", f'/evaluations/{evaluation["id_evaluation"]}', {
            "criteres": [{"critere": "Pertinence", "score": score, "argumentaire": "Doublon"} for score in [4, 5]],
        })
        self.assertEqual(status, 400)
        _, saved = await self.call("GET", "/evaluations/project/1")
        self.assertEqual(saved[0], evaluation)

    async def test_evaluation_full_grid_update_and_validation(self):
        names = ("Pertinence", "Cohérence", "Efficacité", "Efficience", "Impact", "Durabilité")
        evaluation = await self.create_evaluation(names)
        previous_ids = {c["critere"]: c["id_critere"] for c in evaluation["criteres"]}
        path = f'/evaluations/{evaluation["id_evaluation"]}'
        status, body = await self.call("PUT", path, {"statut": "Validé", "criteres": [
            {"critere": name, "score": 4, "argumentaire": "Revu"} for name in reversed(names)
        ]})
        self.assertEqual(status, 200)
        self.assertEqual(body["statut"], "Validé")
        self.assertEqual(body["score_global"], 4)
        self.assertEqual({c["critere"]: c["id_critere"] for c in body["criteres"]}, previous_ids)
        status, _ = await self.call("PUT", path, {"criteres": []})
        self.assertEqual(status, 400)

    async def test_evaluation_incomplete_validation_rolls_back_correction(self):
        evaluation = await self.create_evaluation()
        status, _ = await self.call("PUT", f'/evaluations/{evaluation["id_evaluation"]}', {
            "statut": "Validé", "criteres": [
                {"critere": "Pertinence", "score": 5, "argumentaire": "Non enregistré"},
            ],
        })
        self.assertEqual(status, 400)
        _, saved = await self.call("GET", "/evaluations/project/1")
        self.assertEqual(saved[0], evaluation)


def make_case(method, path, payload, success, user, privilege="editor"):
    async def test(self):
        if user == 3:
            with Session(self.engine) as db:
                db.get(Projet, 1).member_privileges = {"3": privilege}
                db.commit()
        if method == "POST" and path == "/framework/cadre-logique":
            # Ce cas doit réellement créer un cadre pour les utilisateurs autorisés.
            with Session(self.engine) as db:
                db.delete(db.get(CadreLogique, 1))
                # Les enfants sont supprimés via les cascades ORM.
                db.commit()
        def snapshot():
            with Session(self.engine) as db:
                return {table.name: db.execute(table.select()).all()
                        for table in Base.metadata.sorted_tables}

        denied = user in (2, None) or (user == 3 and method != "GET" and (privilege == "viewer" or (privilege == "editor" and not path.startswith(("/tasks", "/phases")))))
        before = snapshot() if denied else None
        status, _ = await self.call(method, path, payload, user)
        self.assertEqual(status, 401 if user is None else 403 if denied else success)
        if before is not None:
            self.assertEqual(snapshot(), before, "Une requête refusée ne doit rien modifier")
    return test


for index, case in enumerate(CASES):
    for actor, user in [("owner", 1), ("member", 3), ("outsider", 2), ("anonymous", None)]:
        setattr(ProjectSecurityTests, f"test_route_{index:02d}_{actor}", make_case(*case, user))
    for privilege in ("admin", "viewer"):
        setattr(ProjectSecurityTests, f"test_route_{index:02d}_{privilege}_member", make_case(*case, 3, privilege))


class SecretConfigurationTests(unittest.TestCase):
    def test_missing_short_and_legacy_secret_fail_closed(self):
        root = Path(__file__).resolve().parents[1]
        for secret in ["", "short", "VOTRE_CLE_SECRETE_TRES_CURATIVE_ET_UNIQUE"]:
            env = dict(os.environ, JWT_SECRET_KEY=secret)
            result = subprocess.run([sys.executable, "-c", "import app.core.security"],
                                    cwd=root, env=env, capture_output=True, timeout=20)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn(b"JWT_SECRET_KEY", result.stderr)


if __name__ == "__main__":
    unittest.main()
