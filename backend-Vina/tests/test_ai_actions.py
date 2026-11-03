"""Écritures IA HTTP : aperçus annulés, atomicité et règles métier existantes."""
import json
from unittest.mock import patch
from fastapi import HTTPException
from sqlalchemy.orm import Session
from test_security import DatabaseCase
from app.core.config import settings
from app.models import AIGeneration, Projet, Phase, Tache, SousTache, Evaluation, Indicateur, Risque
from app.services import ai, ai_provider


def operation(entity, action, data=None, pk=None, ref=None):
    return {"entity": entity, "action": action, "id": pk, "ref": ref,
            "data": data or {}, "reason": "Modification demandée par le propriétaire."}


class ActionTests(DatabaseCase):
    def setUp(self):
        super().setUp()
        self.proposal = {"resume": "Préparer la recette.", "operations": [operation("tache", "update", {"title": "Titre proposé", "statut": "en_cours"}, 1)]}
        self.config = patch.multiple(settings, AI_API_KEY="test-key", AI_PROVIDER="custom",
                                     AI_BASE_URL="https://provider.example/v1", AI_MODEL="test-model")
        self.sessions = patch.object(ai, "SessionLocal", lambda: Session(self.engine))
        self.provider = patch.object(ai_provider, "complete", side_effect=self.complete)
        for item in (self.config, self.sessions, self.provider):
            item.start()

    def tearDown(self):
        for item in (self.provider, self.sessions, self.config):
            item.stop()
        super().tearDown()

    def complete(self, messages, schema):
        self.prompt = json.loads(messages[1]["content"])
        return self.proposal, {"total_tokens": 10}, "test-model"

    async def generate(self, operations=None):
        if operations is not None:
            self.proposal = {"resume": "Modifications demandées.", "operations": operations}
        status, body = await self.call("POST", "/ai/projects/1/generations", {"kind": "changes", "instructions": "Modifier le projet"})
        self.assertEqual(status, 202, body)
        _, body = await self.call("GET", f'/ai/generations/{body["id"]}')
        self.assertEqual(body["status"], "ready", body)
        return f'/ai/generations/{body["id"]}'

    async def preview(self, path, output=None):
        status, body = await self.call("POST", path + "/preview", {"confirm": True, **({"output": output} if output else {})})
        self.assertEqual(status, 200, body)
        return body

    async def apply(self, path, preview, output=None):
        return await self.call("POST", path + "/apply", {"confirm": True, "revision": preview["revision"], **({"output": output} if output else {})})

    async def test_preview_does_not_write_then_apply_updates_kanban_and_audit(self):
        path = await self.generate()
        self.assertIn("tache", self.prompt["outils_autorises"])
        preview = await self.preview(path)
        change = next(c for c in preview["changes"] if c["source"] == "tache:1")
        self.assertEqual(change["before"]["statut"], "a_faire")
        self.assertEqual(change["after"]["statut"], "en_cours")
        with Session(self.engine) as db:
            self.assertEqual(db.get(Tache, 1).title, "Tâche")
        status, body = await self.apply(path, preview)
        self.assertEqual(status, 200, body)
        self.assertEqual(body["applied_entities"][0]["action"], "update")
        self.assertEqual(body["validation_history"][-1]["changes"], preview["changes"])
        self.assertEqual((await self.apply(path, preview))[0], 409)
        _, tasks = await self.call("GET", "/tasks/?project_id=1")
        self.assertEqual(tasks[0]["title"], "Titre proposé")

    async def test_parent_aliases_and_all_project_domains(self):
        path = await self.generate([
            operation("projet", "update", {"nom_projet": "Nouveau nom", "budget_prevu": 400, "membres_equipe": [3]}, 1),
            operation("role", "create", {"nom_role": "Recette", "id_utilisateurs": [3]}, ref="r"),
            operation("phase", "create", {"nom_phase": "Recette", "date_debut": "fin novembre"}, ref="p"),
            operation("tache", "create", {"title": "Tester", "id_phase": "$p", "id_role": "$r", "due_date": "décembre"}, ref="t"),
            operation("soustache", "create", {"nom_soustache": "Relire", "id_tache": "$t"}, ref="s"),
            operation("soustache", "update", {"status_s": True}, "$s"),
            operation("jalon", "create", {"id_phase": "$p", "nom_jalon": "Validation"}, ref="j"),
            operation("livrable", "create", {"id_jalon": "$j", "nom_livrable": "PV"}, ref="l"),
            operation("evaluation", "create", {"commentaires": "Brouillon IA"}, ref="e"),
            operation("recommandation", "create", {"id_evaluation": "$e", "libelle": "Documenter", "id_responsable": 3}),
            operation("indicateur", "create", {"nom_indicateur": "Tests", "valeur_cible": 20}, ref="i"),
            operation("valeur", "create", {"id_indicateur": "$i", "valeur": 4, "commentaire": "Saisie confirmée"}),
            operation("risque", "create", {"intitule": "Retard", "id_proprietaire": 3}),
            operation("cadre", "update", {"objectif_general": "Objectif mis à jour"}, 1),
            operation("objectif", "create", {"id_cadre_logique": 1, "libelle": "Recette"}, ref="o"),
            operation("resultat", "create", {"id_objectif_specifique": "$o", "libelle": "Qualité"}, ref="res"),
            operation("activite", "create", {"id_resultat": "$res", "libelle": "Vérifier"}),
            operation("livrable", "update", {"statut": "Livré"}, "$l"),
        ])
        preview = await self.preview(path)
        with Session(self.engine) as db:
            self.assertEqual(db.get(Projet, 1).nom_projet, "Projet 1")
            self.assertEqual(db.query(Evaluation).count(), 0)
        status, body = await self.apply(path, preview)
        self.assertEqual(status, 200, body)
        self.assertEqual(len(body["applied_entities"]), 18)
        with Session(self.engine) as db:
            self.assertEqual(db.get(Projet, 1).nom_projet, "Nouveau nom")
            task = db.query(Tache).filter_by(title="Tester").one()
            self.assertTrue(task.subtasks[0].status_s)
            self.assertEqual(db.query(Indicateur).one().valeur_actuelle, 4)

    async def test_failure_after_first_write_rolls_back_entire_batch(self):
        path = await self.generate([operation("phase", "create", {"nom_phase": "Ne pas conserver"}),
                                    operation("tache", "update", {"title": "Interdit"}, 2)])
        status, _ = await self.call("POST", path + "/preview", {"confirm": True})
        self.assertEqual(status, 403)
        with Session(self.engine) as db:
            self.assertEqual(db.query(Phase).count(), 2)
            self.assertEqual(db.get(AIGeneration, int(path.rsplit("/", 1)[-1])).status, "ready")

    async def test_application_failure_rolls_back_claim_and_all_writes(self):
        path = await self.generate([operation("phase", "create", {"nom_phase": "Ne pas conserver"}),
                                    operation("tache", "update", {"title": "Titre", "id_phase": 1}, 1)])
        preview = await self.preview(path)
        with patch("app.api.endpoints.tasks._check_phase", side_effect=HTTPException(409, "Contrainte simulée")):
            status, _ = await self.apply(path, preview)
        self.assertEqual(status, 409)
        with Session(self.engine) as db:
            self.assertEqual(db.query(Phase).count(), 2)
            self.assertEqual(db.get(Tache, 1).title, "Tâche")
            self.assertEqual(db.get(AIGeneration, int(path.rsplit("/", 1)[-1])).status, "ready")

    async def test_concurrent_project_change_invalidates_preview(self):
        path = await self.generate()
        preview = await self.preview(path)
        with Session(self.engine) as db:
            db.get(Tache, 1).detail = "Modification concurrente"
            db.commit()
        self.assertEqual((await self.apply(path, preview))[0], 409)

    async def test_preview_includes_cascade_children_and_deletion_applies(self):
        path = await self.generate([operation("tache", "delete", pk=1)])
        preview = await self.preview(path)
        self.assertEqual({c["source"] for c in preview["changes"]}, {"tache:1", "soustache:1"})
        self.assertTrue(all(c["action"] == "delete" for c in preview["changes"]))
        self.assertEqual((await self.apply(path, preview))[0], 200)
        with Session(self.engine) as db:
            self.assertIsNone(db.get(Tache, 1))
            self.assertIsNone(db.get(SousTache, 1))

    async def test_preview_required_and_edited_or_stale_preview_rejected(self):
        path = await self.generate()
        self.assertEqual((await self.call("POST", path + "/apply", {"confirm": True}))[0], 409)
        preview = await self.preview(path)
        edited = {"resume": "Révision", "operations": [operation("tache", "update", {"title": "Autre choix"}, 1)]}
        self.assertEqual((await self.apply(path, preview, edited))[0], 409)
        preview = await self.preview(path, edited)
        self.assertEqual((await self.apply(path, preview, edited))[0], 200)

    async def test_viewer_cannot_request_preview_or_apply_commands(self):
        with Session(self.engine) as db:
            db.get(Projet, 1).member_privileges = {"3": "viewer"}
            db.commit()
        self.assertEqual((await self.call("POST", "/ai/projects/1/generations", {"kind": "changes"}, user=3))[0], 403)
        path = await self.generate()
        for suffix in ("/preview", "/apply"):
            self.assertEqual((await self.call("POST", path + suffix, {"confirm": True}, user=3))[0], 403)

    async def test_invalid_fields_scope_and_domain_rules(self):
        cases = [
            operation("tache", "update", {"id_phase": 2}, 1),
            operation("tache", "update", {"title": "x" * 201}, 1),
            operation("tache", "update", {"title": None}, 1),
            operation("tache", "update", {"statut": "inventé"}, 1),
            operation("tache", "update", {"id_projet": 2}, 1),
            operation("projet", "update", {"id_utilisateur": 2}, 1),
            operation("projet", "update", {"membres_equipe": [999]}, 1),
            operation("tache", "update", {"sql": "DROP TABLE tache"}, 1),
            operation("risque", "create", {"intitule": "Test", "id_proprietaire": 2}),
            operation("projet", "delete", pk=1),
            operation("valeur", "delete", pk=1),
            operation("soustache", "create", {"id_tache": "$inconnu", "nom_soustache": "Test"}),
            operation("evaluation", "create", {"statut": "Validé"}),
        ]
        for op in cases:
            path = await self.generate([op])
            status, body = await self.call("POST", path + "/preview", {"confirm": True})
            self.assertIn(status, (403, 422), (op, status, body))
        # Une ancienne référence incohérente ne doit pas permettre d'altérer un autre projet par cascade.
        with Session(self.engine) as db:
            db.get(Tache, 2).id_phase = 1
            db.get(Tache, 2).id_role = 1
            db.commit()
        for entity in ("phase", "role"):
            path = await self.generate([operation(entity, "delete", pk=1)])
            self.assertEqual((await self.call("POST", path + "/preview", {"confirm": True}))[0], 409)
        with Session(self.engine) as db:
            self.assertEqual(db.get(Tache, 2).id_phase, 1)
            self.assertEqual(db.get(Tache, 2).id_role, 1)

    async def test_existing_criteria_update_reuses_ids_and_validated_evaluation_protected(self):
        criteria = [{"critere": "Pertinence", "score": 3, "argumentaire": "À vérifier"}]
        _, evaluation = await self.call("POST", "/evaluations/", {"id_projet": 1, "criteres": criteria})
        original_id = evaluation["criteres"][0]["id_critere"]
        criteria[0]["score"] = 4
        path = await self.generate([operation("evaluation", "update", {"criteres": criteria}, evaluation["id_evaluation"])])
        preview = await self.preview(path)
        self.assertEqual((await self.apply(path, preview))[0], 200)
        _, evaluations = await self.call("GET", "/evaluations/project/1")
        self.assertEqual(evaluations[0]["criteres"][0]["id_critere"], original_id)
        self.assertEqual(evaluations[0]["score_global"], 4)
        with Session(self.engine) as db:
            db.get(Evaluation, evaluation["id_evaluation"]).statut = "Validé"
            db.commit()
        path = await self.generate([operation("evaluation", "delete", pk=evaluation["id_evaluation"])])
        self.assertEqual((await self.call("POST", path + "/preview", {"confirm": True}))[0], 400)

    async def test_modify_then_delete_each_domain_using_existing_rules(self):
        # Chaque mutation est prévisualisée et appliquée, les suppressions restent permises aux brouillons.
        _, ev = await self.call("POST", "/evaluations/", {"id_projet": 1})
        _, rec = await self.call("POST", f'/evaluations/{ev["id_evaluation"]}/recommandations', {"libelle": "À suivre"})
        _, ind = await self.call("POST", "/evaluations/indicateurs", {"id_projet": 1, "nom_indicateur": "KPI", "valeur_cible": 10})
        _, risk = await self.call("POST", "/evaluations/risques", {"id_projet": 1, "intitule": "Retard"})
        rows = [("phase", 1, {"statut": "En cours"}), ("role", 1, {"nom_role": "Nouveau rôle"}),
                ("soustache", 1, {"status_s": True}), ("objectif", 1, {"libelle": "Objectif révisé"}),
                ("resultat", 1, {"libelle": "Résultat révisé"}), ("activite", 1, {"libelle": "Activité révisée"}),
                ("jalon", 1, {"statut": "Atteint"}), ("livrable", 1, {"statut": "Livré"}),
                ("evaluation", ev["id_evaluation"], {"commentaires": "Révision"}),
                ("recommandation", rec["id_recommandation"], {"statut": "En cours"}),
                ("indicateur", ind["id_indicateur"], {"valeur_cible": 12}),
                ("risque", risk["id_risque"], {"statut": "Sous contrôle"})]
        path = await self.generate([operation(entity, "update", data, pk) for entity, pk, data in rows])
        preview = await self.preview(path)
        self.assertEqual((await self.apply(path, preview))[0], 200)
        # Enfants avant parents pour éviter de demander deux fois une suppression en cascade.
        deletes = [(entity, pk) for entity, pk, _ in reversed(rows)]
        path = await self.generate([operation(entity, "delete", pk=pk) for entity, pk in deletes])
        preview = await self.preview(path)
        self.assertEqual((await self.apply(path, preview))[0], 200)

    async def test_cadre_replacement_lists_deleted_descendants(self):
        path = await self.generate([operation("cadre", "delete", pk=1),
                                    operation("cadre", "create", {"objectif_general": "Nouvelle finalité"})])
        preview = await self.preview(path)
        deleted = {c["source"] for c in preview["changes"] if c["action"] == "delete"}
        self.assertTrue({"objectif:1", "resultat:1", "activite:1"}.issubset(deleted))
        self.assertEqual((await self.apply(path, preview))[0], 200)

    async def test_phase_deletion_previews_detached_tasks_and_cascades(self):
        with Session(self.engine) as db:
            db.get(Tache, 1).id_phase = 1
            db.commit()
        path = await self.generate([operation("phase", "delete", pk=1)])
        preview = await self.preview(path)
        changes = {c["source"]: c for c in preview["changes"]}
        self.assertIsNone(changes["tache:1"]["after"]["id_phase"])
        self.assertEqual(changes["livrable:1"]["action"], "delete")
        self.assertEqual((await self.apply(path, preview))[0], 200)
        with Session(self.engine) as db:
            self.assertIsNone(db.get(Tache, 1).id_phase)
