"""Vérification explicite PostgreSQL : transaction externe toujours annulée.

Exécuter depuis backend-Vina. Aucun fournisseur IA appelé, aucun secret affiché.
Les séquences peuvent avancer malgré le rollback PostgreSQL.
"""
from uuid import uuid4
from sqlalchemy.orm import Session
from app.core.database import engine
from app.models import Utilisateur, Projet, Phase, Tache, SousTache, AIGeneration
from app.schemas.ai_schema import ChangesOutput, ChatOutput
from app.services import ai, ai_actions
from app.services.ai_context import build_context


def main():
    if engine.dialect.name != "postgresql":
        raise RuntimeError("Cette vérification exige PostgreSQL.")
    connection = engine.connect()
    outer = connection.begin()
    try:
        with Session(bind=connection, join_transaction_mode="create_savepoint") as db:
            user = Utilisateur(nom_utilisateur="verification_ia_" + uuid4().hex,
                               email=uuid4().hex + "@verification.invalid", motdepasse="unused")
            db.add(user)
            db.flush()
            project = Projet(id_utilisateur=user.id_utilisateur, nom_projet="Vérification CRUD IA annulée", membres_equipe=[])
            db.add(project)
            db.flush()
            task = Tache(id_projet=project.id_projet, title="Tâche avant vérification")
            db.add(task)
            db.flush()
            child = SousTache(id_tache=task.id_tache, nom_soustache="À supprimer dans le test")
            db.add(child)
            db.flush()
            output = ChatOutput.model_validate({"titre": "Test annulé", "reponse": "Proposition de vérification", "sources": [f"projet:{project.id_projet}"], "operations": [
                {"entity": "phase", "action": "create", "ref": "recette", "reason": "Test", "data": {"nom_phase": "Phase de test"}},
                {"entity": "tache", "action": "update", "id": task.id_tache, "reason": "Test", "data": {"title": "Après vérification", "statut": "en_cours", "id_phase": "$recette"}},
                {"entity": "soustache", "action": "delete", "id": child.id_soustache, "reason": "Test"},
            ]}).model_dump(mode="json")
            job = AIGeneration(id_projet=project.id_projet, id_utilisateur=user.id_utilisateur,
                               kind="chat", request={"kind": "chat", "instructions": "Créer, modifier et supprimer dans le projet de test"}, status="ready", output=output,
                               context=build_context(db, user, [project.id_projet]))
            db.add(job)
            db.commit()
            project_id, task_id, child_id = project.id_projet, task.id_tache, child.id_soustache
            preview = ai_actions.preview(db, user, job, output)
            assert len(preview["changes"]) == 3
            assert db.get(Tache, task_id).title == "Tâche avant vérification"
            assert db.get(SousTache, child_id) is not None
            assert db.query(Phase).filter_by(id_projet=project_id).count() == 0
            result = ai.apply(db, user, job, revision=preview["revision"])
            assert result.status == "applied"
            assert len(result.applied_entities) == 3
            assert db.get(Tache, task_id).statut == "en_cours"
            assert db.get(Tache, task_id).id_phase is not None
            assert db.get(SousTache, child_id) is None
            assert len(result.validation_history[-1]["changes"]) == 3
            conversation = ai.conversation_context(db, user, project_id, result.id)
            assert conversation[-1]["status"] == "applied"
            assert len(conversation[-1]["applied_entities"]) == 3
            phase_id = db.get(Tache, task_id).id_phase
            deletion = ChangesOutput.model_validate({"resume": "Suppression de phase de test", "operations": [
                {"entity": "phase", "action": "delete", "id": phase_id, "reason": "Vérifier SET NULL"}
            ]}).model_dump(mode="json")
            job = AIGeneration(id_projet=project_id, id_utilisateur=user.id_utilisateur, kind="changes",
                               request={"kind": "changes"}, status="ready", output=deletion,
                               context=build_context(db, user, [project_id]))
            db.add(job)
            db.commit()
            preview = ai_actions.preview(db, user, job, deletion)
            detached = next(c for c in preview["changes"] if c["source"] == f"tache:{task_id}")
            assert detached["after"]["id_phase"] is None
            assert db.get(Tache, task_id).id_phase == phase_id
            ai.apply(db, user, job, revision=preview["revision"])
            assert db.get(Tache, task_id).id_phase is None
        print("PostgreSQL : aperçu sans écriture et CRUD atomique vérifiés.")
    finally:
        outer.rollback()
        connection.close()
    with Session(engine) as db:
        assert db.get(Projet, project_id) is None
        assert db.get(Tache, task_id) is None
    print("Transaction externe annulée : aucune donnée de vérification conservée.")


if __name__ == "__main__":
    main()
