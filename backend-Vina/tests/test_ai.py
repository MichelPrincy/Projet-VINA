"""Tests sans fournisseur externe : contrat HTTP et transactions réelles SQLite."""
from datetime import date, datetime, timedelta, timezone
import json
from unittest.mock import patch
import unittest
from sqlalchemy.orm import Session
from fastapi import HTTPException
from test_security import DatabaseCase, request
from app.core.config import settings
from app.models import AIGeneration, Projet, Tache, Phase, Evaluation, CadreLogique, Alerte, Indicateur, Risque
from app.services import ai, ai_provider, alerts

NARRATIVE = {"titre": "Avancement", "sections": [{"texte": "Des tâches restent ouvertes.", "sources": ["projet:1"]}], "limites": ["Données déclaratives."]}
CRITERIA = ["Pertinence", "Cohérence", "Efficacité", "Efficience", "Impact", "Durabilité"]
OUTPUTS = {
    "plan": {"phases": [{"nom_phase": "Conception", "tasks": [{"title": "Étudier", "subtasks": ["Recueillir les besoins"]}]}]},
    "phases": {"phases": [{"nom_phase": "Recette"}]},
    "tasks": {"tasks": [{"title": "Documenter", "due_date": "fin novembre", "subtasks": ["Relire"]}]},
    "subtasks": {"subtasks": ["Vérifier", "Finaliser"]},
    "evaluation": {"commentaires": "Proposition limitée aux données du projet.", "criteres": [
        {"critere": c, "score": 3, "argumentaire": "À confirmer par le chef de projet."} for c in CRITERIA]},
    "risks": {"risks": [{"intitule": "Retard de livraison", "impact": "Élevé", "probabilite": "Forte"}]},
    "indicators": {"indicators": [{"nom_indicateur": "Livrables", "valeur_reference": 0, "valeur_cible": 5, "source_verification": "Registre des livrables"}]},
    "framework": {"objectif_general": "Améliorer le suivi", "objectifs_specifiques": [
        {"libelle": "Structurer", "resultats": [{"libelle": "Plan", "activites": ["Analyser"]}]}]},
    "recommendations": {"recommendations": ["Documenter les hypothèses"]},
    "report": NARRATIVE, "meeting": NARRATIVE, "question": NARRATIVE,
}


class AITests(DatabaseCase):
    def setUp(self):
        super().setUp()
        self.config = patch.multiple(settings, AI_API_KEY="test-key", AI_PROVIDER="custom",
                                     AI_BASE_URL="https://provider.example/v1", AI_MODEL="test-model")
        self.config.start()
        self.sessions = patch.object(ai, "SessionLocal", lambda: Session(self.engine))
        self.sessions.start()
        self.provider = patch.object(ai_provider, "complete", side_effect=self.fake_complete)
        self.mock = self.provider.start()

    def tearDown(self):
        self.provider.stop()
        self.sessions.stop()
        self.config.stop()
        super().tearDown()

    def fake_complete(self, messages, schema):
        request = json.loads(messages[1]["content"])
        self.last_prompt = request
        return OUTPUTS[request["demande"]["kind"]], {"total_tokens": 100}, "test-model"

    async def generate(self, kind="plan", **scope):
        status, job = await self.call("POST", "/ai/projects/1/generations", {"kind": kind, **scope})
        self.assertEqual(status, 202)
        status, job = await self.call("GET", f'/ai/generations/{job["id"]}')
        self.assertEqual(status, 200)
        self.assertEqual(job["status"], "ready", job)
        return job

    async def test_plan_proposal_then_atomic_owner_approval(self):
        job = await self.generate()
        with Session(self.engine) as db:
            self.assertEqual(db.query(Phase).count(), 2)
        with Session(self.engine) as db:
            db.get(Projet, 1).member_privileges = {"3": "viewer"}
            db.commit()
        status, _ = await self.call("POST", f'/ai/generations/{job["id"]}/apply', {"confirm": True}, user=3)
        self.assertEqual(status, 403)
        status, body = await self.call("POST", f'/ai/generations/{job["id"]}/apply', {"confirm": True})
        self.assertEqual(status, 200)
        self.assertEqual(body["status"], "applied")
        self.assertEqual([r["type"] for r in body["applied_entities"]], ["phase", "tache", "soustache"])
        self.assertEqual((await self.call("POST", f'/ai/generations/{job["id"]}/apply', {"confirm": True}))[0], 409)
        with Session(self.engine) as db:
            self.assertEqual(db.query(Phase).count(), 3)

    async def test_edited_proposal_is_validated_before_application(self):
        job = await self.generate()
        path = f'/ai/generations/{job["id"]}/apply'
        self.assertEqual((await self.call("POST", path, {"confirm": False}))[0], 422)
        self.assertEqual((await self.call("POST", path, {"confirm": True, "output": {"phases": []}}))[0], 422)
        status, _ = await self.call("POST", path, {"confirm": True, "output": {"phases": [{"nom_phase": "Choix humain"}]}})
        self.assertEqual(status, 200)
        with Session(self.engine) as db:
            self.assertIsNotNone(db.query(Phase).filter_by(nom_phase="Choix humain").first())

    async def test_all_suggestion_types_apply_as_drafts(self):
        # Un nouveau cadre ne remplace jamais silencieusement un cadre existant.
        with Session(self.engine) as db:
            db.delete(db.get(CadreLogique, 1))
            db.commit()
        for kind, scope in [("phases", {}), ("tasks", {"phase_id": 1}), ("subtasks", {"task_id": 1}),
                            ("evaluation", {}), ("risks", {}), ("indicators", {}), ("framework", {})]:
            job = await self.generate(kind, **scope)
            status, body = await self.call("POST", f'/ai/generations/{job["id"]}/apply', {"confirm": True})
            self.assertEqual(status, 200, (kind, body))
        with Session(self.engine) as db:
            evaluation = db.query(Evaluation).first()
            self.assertEqual(evaluation.statut, "Brouillon")
            self.assertEqual(len(evaluation.criteres), 6)
            evaluation_id = evaluation.id_evaluation
        job = await self.generate("recommendations", evaluation_id=evaluation_id)
        self.assertEqual((await self.call("POST", f'/ai/generations/{job["id"]}/apply', {"confirm": True}))[0], 200)

    async def test_framework_conflict_rolls_back_claim(self):
        job = await self.generate("framework")
        self.assertEqual((await self.call("POST", f'/ai/generations/{job["id"]}/apply', {"confirm": True}))[0], 409)
        with Session(self.engine) as db:
            self.assertEqual(db.get(AIGeneration, job["id"]).status, "ready")

    async def test_scope_rejected_before_provider_call(self):
        for payload, expected in [({"kind": "subtasks"}, 422), ({"kind": "tasks", "phase_id": 2}, 403),
                                  ({"kind": "tasks", "phase_id": 999}, 404)]:
            self.assertEqual((await self.call("POST", "/ai/projects/1/generations", payload))[0], expected)
        self.mock.assert_not_called()

    async def test_nonmember_cannot_generate_read_apply_or_see_sources(self):
        self.assertEqual((await self.call("POST", "/ai/projects/1/generations", {"kind": "plan"}, user=2))[0], 403)
        job = await self.generate()
        for path in [f'/ai/generations/{job["id"]}', f'/ai/generations/{job["id"]}/sources', "/ai/projects/1/generations"]:
            self.assertEqual((await self.call("GET", path, user=2))[0], 403)
        self.assertEqual((await self.call("POST", f'/ai/generations/{job["id"]}/apply', {"confirm": True}, user=2))[0], 403)
        self.assertNotIn("projet:2", self.last_prompt["contexte"]["sources"])
        self.assertNotIn("motdepasse", json.dumps(self.last_prompt))

    async def test_revoked_membership_blocks_old_proposal(self):
        job = await self.generate()
        with Session(self.engine) as db:
            db.get(Projet, 1).membres_equipe = []
            db.commit()
        self.assertEqual((await self.call("GET", f'/ai/generations/{job["id"]}', user=3))[0], 403)

    async def test_provider_error_persisted_without_data_change(self):
        self.mock.side_effect = HTTPException(504, "Délai dépassé")
        status, body = await self.call("POST", "/ai/projects/1/generations", {"kind": "plan"})
        self.assertEqual(status, 202)
        _, job = await self.call("GET", f'/ai/generations/{body["id"]}')
        self.assertEqual(job["status"], "failed")
        self.assertEqual(job["error"], "Délai dépassé")
        with Session(self.engine) as db:
            self.assertEqual(db.query(Phase).count(), 2)

    async def test_invalid_sources_and_numeric_narrative_fail_closed(self):
        for output in [
            {**NARRATIVE, "sections": [{"texte": "Fuite", "sources": ["projet:2"]}]},
            {**NARRATIVE, "titre": "Budget 500"},
        ]:
            self.mock.side_effect = None
            self.mock.return_value = (output, {}, "test-model")
            status, body = await self.call("POST", "/ai/projects/1/generations", {"kind": "report"})
            self.assertEqual(status, 202)
            _, job = await self.call("GET", f'/ai/generations/{body["id"]}')
            self.assertEqual(job["status"], "failed")

    async def test_report_workflow_and_immutable_validated_export(self):
        job = await self.generate("report")
        path = f'/ai/reports/{job["id"]}'
        self.assertEqual((await self.call("GET", path + "/export"))[0], 409)
        self.assertEqual((await self.call("POST", path + "/transition", {"action": "publish", "confirm": True}))[0], 409)
        self.assertEqual((await self.call("PUT", path, {"confirm": True, "output": NARRATIVE}))[0], 200)
        for action in ["review", "validate", "publish"]:
            self.assertEqual((await self.call("POST", path + "/transition", {"action": action, "confirm": True}))[0], 200)
        self.assertEqual((await self.call("PUT", path, {"confirm": True, "output": NARRATIVE}))[0], 409)
        # Le helper HTTP de tests décode normalement JSON ; contrôler l'export via le service.
        with Session(self.engine) as db:
            text = ai.report_markdown(db.get(AIGeneration, job["id"]))
        self.assertIn("projet:1", text)
        self.assertIn("Données sources figées", text)

    async def test_validated_docx_pdf_and_markdown_exports(self):
        from io import BytesIO
        from docx import Document
        job = await self.generate("report")
        path = f'/ai/reports/{job["id"]}'
        for action in ["review", "validate"]:
            await self.call("POST", path + "/transition", {"action": action, "confirm": True})
        for fmt, magic in [("pdf", b"%PDF"), ("docx", b"PK"), ("md", b"# ")]:
            status, data = await request("GET", "/api/v1" + path + "/export?format=" + fmt,
                                         token=self.tokens[1], raw=True)
            self.assertEqual(status, 200)
            self.assertTrue(data.startswith(magic))
            if fmt == "docx":
                text = "\n".join(p.text for p in Document(BytesIO(data)).paragraphs)
                self.assertIn("projet:1", text)
            if fmt == "pdf":
                self.assertIn(b"%%EOF", data)
        self.assertEqual((await self.call("GET", path + "/export?format=pdf", user=2))[0], 403)

    async def test_inflight_and_hourly_generation_limits(self):
        with Session(self.engine) as db:
            for _ in range(2):
                db.add(AIGeneration(id_projet=1, id_utilisateur=1, kind="plan", request={},
                                    context={"project_ids": [1], "sources": {}}, status="pending"))
            db.commit()
        self.assertEqual((await self.call("POST", "/ai/projects/1/generations", {"kind": "plan"}))[0], 429)
        with Session(self.engine) as db:
            for job in db.query(AIGeneration):
                job.status = "failed"
            for _ in range(18):
                db.add(AIGeneration(id_projet=1, id_utilisateur=1, kind="plan", request={},
                                    context={"project_ids": [1], "sources": {}}, status="failed"))
            db.commit()
        self.assertEqual((await self.call("POST", "/ai/projects/1/generations", {"kind": "plan"}))[0], 429)
        self.mock.assert_not_called()

    async def test_application_checks_scope_again_after_generation(self):
        job = await self.generate("tasks", phase_id=1)
        with Session(self.engine) as db:
            # Phase déplacée par une autre opération après constitution du contexte.
            db.get(Phase, 1).id_projet = 2
            db.commit()
        self.assertEqual((await self.call("POST", f'/ai/generations/{job["id"]}/apply', {"confirm": True}))[0], 403)

    async def test_meeting_notes_are_sourced(self):
        job = await self.generate("meeting", instructions="Point de suivi : tâches à finaliser.")
        self.assertIn("notes", self.last_prompt["contexte"])
        self.assertEqual(job["kind"], "meeting")

    async def test_portfolio_requires_every_project_permission(self):
        self.assertEqual((await self.call("POST", "/ai/assistant", {"question": "Quels retards ?", "project_ids": [1, 2]}))[0], 403)
        self.mock.assert_not_called()
        self.assertEqual((await self.call("POST", "/ai/assistant", {"question": "Avancement ?", "project_ids": [1]}))[0], 202)

    async def test_missing_key_status_and_generation(self):
        with patch.object(settings, "AI_API_KEY", ""):
            status, result = await self.call("GET", "/ai/status")
            self.assertFalse(result["configured"])
            self.assertEqual((await self.call("POST", "/ai/projects/1/generations", {"kind": "plan"}))[0], 503)

    async def test_usage_is_private_to_current_user(self):
        await self.generate()
        _, own = await self.call("GET", "/ai/usage")
        _, other = await self.call("GET", "/ai/usage", user=2)
        self.assertEqual(own["generations"], 1)
        self.assertEqual(own["tokens_reported"], 100)
        self.assertEqual(other["generations"], 0)

    async def test_alert_scheduler_stops_with_application_lifespan(self):
        import asyncio
        from app.services import scheduler
        with patch.object(scheduler, "scan_all") as scan:
            async with scheduler.lifespan(None):
                for _ in range(50):
                    if scan.called:
                        break
                    await asyncio.sleep(0.01)
            scan.assert_called_once()

    async def test_context_limit_prevents_paid_request(self):
        with patch.object(settings, "AI_MAX_CONTEXT_CHARS", 10):
            self.assertEqual((await self.call("POST", "/ai/projects/1/generations", {"kind": "plan"}))[0], 413)
        self.mock.assert_not_called()

    async def test_alert_deduplication_acknowledgement_and_resolution(self):
        with Session(self.engine) as db:
            db.get(Tache, 1).due_date = "01/01/2020"
            db.commit()
        for _ in range(2):
            status, result = await self.call("POST", "/alerts/projects/1/refresh")
            self.assertEqual(status, 200)
            self.assertEqual(result["sante"], "rouge")
        with Session(self.engine) as db:
            rows = db.query(Alerte).all()
            self.assertEqual(len(rows), 1)
            alert_id = rows[0].id_alerte
        self.assertEqual((await self.call("POST", f"/alerts/{alert_id}/acknowledge", user=2))[0], 403)
        self.assertEqual((await self.call("POST", f"/alerts/{alert_id}/acknowledge"))[0], 200)
        with Session(self.engine) as db:
            db.get(Tache, 1).statut = "termine"
            db.commit()
        await self.call("POST", "/alerts/projects/1/refresh")
        with Session(self.engine) as db:
            alert = db.get(Alerte, alert_id)
            self.assertFalse(alert.active)
            self.assertEqual(alert.statut, "resolue")

    async def test_text_dates_and_decreasing_indicators_in_rule_engine(self):
        with Session(self.engine) as db:
            db.get(Tache, 1).due_date = "fin novembre"
            db.add(Indicateur(id_projet=1, nom_indicateur="Défauts", valeur_reference=10,
                             valeur_cible=0, valeur_actuelle=5, date_cible="2020-01-01"))
            db.add(Risque(id_projet=1, intitule="Risque", probabilite="Forte", impact="Critique"))
            db.commit()
            result = alerts.evaluate(db, 1, today=date(2026, 11, 2))
        self.assertEqual({e["type_alerte"] for e in result["events"]},
                         {"date_non_interpretable", "indicateur_sous_cible", "risque_critique"})
        self.assertEqual(result["sante"], "rouge")
        self.assertEqual((await self.call("GET", "/alerts/projects/1/health", user=2))[0], 403)


class ProviderTests(unittest.TestCase):
    def test_auto_presets_and_custom_configuration(self):
        with patch.multiple(settings, AI_PROVIDER="auto", AI_BASE_URL="", AI_MODEL="", AI_API_KEY="xai-test"):
            self.assertEqual(ai_provider.configuration()[1], "https://api.x.ai/v1")
        with patch.multiple(settings, AI_PROVIDER="auto", AI_BASE_URL="", AI_MODEL="", AI_API_KEY="nvapi-test"):
            self.assertEqual(ai_provider.configuration()[1], "https://integrate.api.nvidia.com/v1")
        with patch.multiple(settings, AI_PROVIDER="custom", AI_BASE_URL="https://custom.example/v1", AI_MODEL="my-model", AI_API_KEY="test"):
            self.assertEqual(ai_provider.configuration()[2], "my-model")

    def test_unsafe_base_urls_are_rejected(self):
        for base in ["http://remote.example/v1", "https://user:password@example.org", "https://example.org?token=secret"]:
            with patch.multiple(settings, AI_API_KEY="test", AI_BASE_URL=base, AI_MODEL="model"):
                with self.assertRaises(HTTPException):
                    ai_provider.configuration()

    def test_chat_completions_payload_and_json_fences(self):
        class Response:
            def __enter__(self): return self
            def __exit__(self, *args): pass
            def read(self, _):
                return json.dumps({"choices": [{"message": {"content": '```json\n{"subtasks":["Relire"]}\n```'}}],
                                   "usage": {"total_tokens": 12}}).encode()
        from app.schemas.ai_schema import SubtasksOutput
        with patch.multiple(settings, AI_API_KEY="test", AI_PROVIDER="custom", AI_BASE_URL="https://custom.example/v1", AI_MODEL="model"):
            with patch("app.services.ai_provider.build_opener") as opener:
                opener.return_value.open.return_value = Response()
                output, usage, model = ai_provider.complete([], SubtasksOutput)
                req = opener.return_value.open.call_args.args[0]
        self.assertEqual(req.full_url, "https://custom.example/v1/chat/completions")
        self.assertEqual(json.loads(req.data)["model"], "model")
        self.assertEqual(output, {"subtasks": ["Relire"]})
        self.assertEqual(usage["total_tokens"], 12)

    def test_provider_http_errors_are_sanitized(self):
        from urllib.error import HTTPError
        from app.schemas.ai_schema import SubtasksOutput
        for code, expected in [(401, 502), (429, 429), (500, 502)]:
            with patch.multiple(settings, AI_API_KEY="secret-test", AI_PROVIDER="custom",
                                AI_BASE_URL="https://custom.example/v1", AI_MODEL="model"):
                with patch("app.services.ai_provider.build_opener") as opener:
                    opener.return_value.open.side_effect = HTTPError("url", code, "secret-body", {}, None)
                    with self.assertRaises(HTTPException) as error:
                        ai_provider.complete([], SubtasksOutput)
            self.assertEqual(error.exception.status_code, expected)
            self.assertNotIn("secret", str(error.exception.detail))
