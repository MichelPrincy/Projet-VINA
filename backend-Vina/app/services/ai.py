"""Générations, application transactionnelle et circuit de validation des rapports."""
from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
import re
from fastapi import HTTPException
from sqlalchemy import update
from app.api.access import get_accessible_project, get_accessible_resource, project_privilege
from app.core.database import SessionLocal
from app.models import (AIGeneration, Phase, Tache, SousTache, Evaluation, EvaluationCritere,
                        Risque, Indicateur, Recommandation, CadreLogique, ObjectifSpecifique, Resultat, Activite)
from app.schemas.ai_schema import OUTPUTS, GenerationRequest
from app.services import ai_provider
from app.services.ai_context import build_context

PROMPT = (Path(__file__).parents[1] / "prompts/vina-v1.txt").read_text(encoding="utf-8")
NARRATIVE = {"report", "meeting", "question"}


def validate_output(kind, output, context):
    output = OUTPUTS[kind].model_validate(output).model_dump(mode="json")
    if kind == "chat":
        allowed = set(context["sources"])
        references = [*output["sources"], *(ref for section in output["sections"] for ref in section["sources"])]
        if not set(references).issubset(allowed):
            raise ValueError("Source inconnue")
    if kind in NARRATIVE:
        allowed = set(context["sources"]) | ({"notes"} if context.get("notes") else set())
        for section in output["sections"]:
            if not set(section["sources"]).issubset(allowed):
                raise ValueError("Source inconnue")
        prose = [output["titre"], *output["limites"], *(s["texte"] for s in output["sections"])]
        if any(re.search(r"\d", text) for text in prose):
            raise ValueError("Les chiffres doivent rester dans l'annexe calculée côté serveur")
    if kind == "risks":
        for risk in output["risks"]:
            if risk.get("id_proprietaire") is not None:
                raise ValueError("L'affectation d'une personne doit être humaine")
            if len(risk["intitule"]) > 255:
                raise ValueError("Intitulé trop long")
    return output


def check_scope(db, user, project_id, request):
    for pk, model in [(request.phase_id, Phase), (request.task_id, Tache), (request.evaluation_id, Evaluation)]:
        if pk is not None:
            row = db.get(model, pk)
            if row is None:
                raise HTTPException(404, "Ressource de périmètre introuvable.")
            if get_accessible_resource(db, user, row).id_projet != project_id:
                raise HTTPException(400, "La ressource doit appartenir au projet demandé.")


def conversation_context(db, user, project_id, reply_to_id):
    """Historique reconstruit côté serveur : jamais un tableau de messages fourni par le client."""
    turns, seen = [], set()
    while reply_to_id is not None and len(turns) < 12:
        if reply_to_id in seen:
            raise HTTPException(409, "Historique de conversation incohérent.")
        seen.add(reply_to_id)
        previous = accessible_job(db, user, reply_to_id)
        if previous.id_projet != project_id or previous.context["project_ids"] != [project_id]:
            raise HTTPException(403, "La conversation doit rester dans le même projet.")
        if previous.status not in {"ready", "applied", "failed"}:
            raise HTTPException(409, "Attendre la fin de la réponse précédente avant de continuer.")
        turns.append({"id": previous.id, "message": previous.request.get("instructions", ""),
                      "reponse": previous.output, "status": previous.status,
                      "applied_entities": previous.applied_entities})
        reply_to_id = previous.request.get("reply_to_id")
    return list(reversed(turns))


def enqueue(db, user, project_id, request, project_ids=None):
    for scoped_project_id in sorted(set(project_ids or [project_id])):
        get_accessible_project(db, user, scoped_project_id, permission=generation_permission(request.kind))
    check_scope(db, user, project_id, request)
    conversation = conversation_context(db, user, project_id, request.reply_to_id) if request.kind == "chat" else []
    ai_provider.configuration()  # erreur immédiate, sans job fantôme, si clé absente
    from app.models import Utilisateur
    # Sérialise l'admission des demandes d'un même utilisateur sur PostgreSQL.
    db.query(Utilisateur).filter_by(id_utilisateur=user.id_utilisateur).with_for_update().one()
    since = datetime.now(timezone.utc) - timedelta(hours=1)
    # Un processus arrêté ne doit pas laisser un utilisateur bloqué indéfiniment.
    stale = datetime.now(timezone.utc) - timedelta(minutes=10)
    db.execute(update(AIGeneration).where(
        AIGeneration.id_utilisateur == user.id_utilisateur,
        AIGeneration.status.in_(["pending", "running"]), AIGeneration.created_at < stale,
    ).values(status="failed", error="Traitement interrompu ou expiré ; relancer la demande."))
    jobs = db.query(AIGeneration).filter(AIGeneration.id_utilisateur == user.id_utilisateur)
    if jobs.filter(AIGeneration.created_at >= since).count() >= 20:
        raise HTTPException(429, "Limite VINA : vingt générations par utilisateur et par heure.")
    if jobs.filter(AIGeneration.status.in_(["pending", "running"])).count() >= 2:
        raise HTTPException(429, "Deux générations sont déjà en cours.")
    context = build_context(db, user, project_ids or [project_id])
    if request.kind == "chat":
        context["conversation"] = conversation
        context["can_apply_actions"] = True
        context["project_privilege"] = project_privilege(get_accessible_project(db, user, project_id), user.id_utilisateur)
        context["editable_entities"] = ["phase", "tache", "soustache"] if context["project_privilege"] == "editor" else "all"
        from app.core.config import settings
        if len(json.dumps(context, ensure_ascii=False, default=str)) > settings.AI_MAX_CONTEXT_CHARS:
            raise HTTPException(413, "Conversation trop longue ; commencez une nouvelle discussion.")
    if request.kind == "meeting":
        context["notes"] = request.instructions
    job = AIGeneration(id_projet=project_id, id_utilisateur=user.id_utilisateur,
                       kind=request.kind, request=request.model_dump(), context=context, status="pending")
    db.add(job)
    db.commit()
    db.refresh(job)
    return job


def execute(job_id):
    with SessionLocal() as db:
        job = db.get(AIGeneration, job_id)
        if job is None or job.status != "pending":
            return
        # Relecture des permissions à l'exécution, puis à chaque consultation/application.
        from app.models import Utilisateur
        user = db.get(Utilisateur, job.id_utilisateur)
        try:
            for project_id in job.context["project_ids"]:
                get_accessible_project(db, user, project_id, permission=generation_permission(job.kind))
            claimed = db.execute(update(AIGeneration).where(
                AIGeneration.id == job_id, AIGeneration.status == "pending"
            ).values(status="running")).rowcount
            if not claimed:
                db.rollback()
                return
            db.commit()
            command_catalog = {}
            if job.kind in {"changes", "chat"}:
                from app.services.ai_actions import catalog
                project = get_accessible_project(db, user, job.id_projet)
                command_catalog = {"outils_autorises": catalog(project_privilege(project, user.id_utilisateur))}
            messages = [
                {"role": "system", "content": PROMPT},
                {"role": "user", "content": json.dumps({
                    "demande": job.request, "contexte": job.context,
                    "schema": OUTPUTS[job.kind].model_json_schema(),
                    **command_catalog,
                }, ensure_ascii=False)},
            ]
            output, usage, model = ai_provider.complete(messages, OUTPUTS[job.kind])
            job.usage, job.model = usage, model
            job.output = validate_output(job.kind, output, job.context)
            job.status = "ready"
        except HTTPException as exc:
            job.error, job.status = str(exc.detail), "failed"
        except Exception:
            # Pas de contenu fournisseur ni de secret dans les erreurs exposées.
            job.error, job.status = "Génération invalide ou impossible ; aucune donnée métier modifiée.", "failed"
        job.finished_at = datetime.now(timezone.utc)
        db.commit()


def accessible_job(db, user, job_id, owner=False):
    job = db.get(AIGeneration, job_id)
    if job is None:
        raise HTTPException(404, "Génération introuvable.")
    get_accessible_project(db, user, job.id_projet, owner_only=owner)
    for project_id in job.context["project_ids"]:
        get_accessible_project(db, user, project_id)
    return job


def serialize(job):
    return {"request_text": job.request.get("instructions", ""), "reply_to_id": job.request.get("reply_to_id"),
            "author_id": job.id_utilisateur,
            "conversation_eligible": job.context["project_ids"] == [job.id_projet],
            **{name: getattr(job, name) for name in (
        "id", "id_projet", "kind", "status", "report_state", "output", "usage", "model", "error",
        "created_at", "finished_at", "applied_at", "applied_entities", "validation_history", "prompt_version"
    )}}


def apply(db, user, job, edited=None, revision=None):
    get_accessible_project(db, user, job.id_projet, permission=generation_permission(job.kind))
    if job.status != "ready" or job.applied_at is not None:
        raise HTTPException(409, "Génération non prête ou déjà appliquée.")
    if job.kind in NARRATIVE:
        raise HTTPException(400, "Une réponse ou un rapport utilise son circuit de relecture, pas l'application de suggestions.")
    request = GenerationRequest.model_validate(job.request)
    check_scope(db, user, job.id_projet, request)
    try:
        output = validate_output(job.kind, edited if edited is not None else job.output, job.context)
    except (ValueError, TypeError):
        raise HTTPException(422, "Proposition invalide pour ce type de suggestion.") from None
    if job.kind == "chat" and not output["operations"]:
        raise HTTPException(400, "Cette réponse ne contient aucune action à appliquer.")
    before = None
    if job.kind in {"changes", "chat"}:
        from app.services import ai_actions
        # Verrouiller les lignes du projet déjà connues avant de comparer l'aperçu.
        models = {key: cmd.model for key, cmd in ai_actions.REGISTRY.items()} | {"critere": EvaluationCritere}
        for source in sorted(build_context(db, user, [job.id_projet])["sources"]):
            entity, pk = source.split(":")
            if entity in models:
                model = models[entity]
                db.query(model).filter(next(iter(model.__table__.primary_key.columns)) == int(pk)).with_for_update().all()
        db.expire_all()
        before = build_context(db, user, [job.id_projet])
        if not revision or ai_actions.revision(before, output) != revision:
            raise HTTPException(409, "Le projet ou la proposition a changé. Vérifiez un nouvel aperçu avant d'appliquer.")
    # Compare-and-set : deux validations concurrentes ne peuvent pas créer deux plans.
    claimed = db.execute(update(AIGeneration).where(
        AIGeneration.id == job.id, AIGeneration.status == "ready", AIGeneration.applied_at.is_(None)
    ).values(status="applying")).rowcount
    if not claimed:
        db.rollback()
        raise HTTPException(409, "Génération non prête ou déjà appliquée.")
    created = []

    def add(row, entity):
        db.add(row)
        db.flush()
        pk = next(iter(row.__table__.primary_key.columns)).name
        created.append({"type": entity, "id": getattr(row, pk)})
        return row

    def task(data, phase_id):
        values = dict(data)
        subtasks = values.pop("subtasks", [])
        row = add(Tache(id_projet=job.id_projet, id_phase=phase_id, **values), "tache")
        for name in subtasks:
            add(SousTache(id_tache=row.id_tache, nom_soustache=name), "soustache")

    try:
        if job.kind in {"changes", "chat"}:
            created = ai_actions.execute(db, user, job.id_projet, output)
            db.expire_all()
        elif job.kind in {"plan", "phases"}:
            for phase in output["phases"]:
                values = dict(phase)
                tasks = values.pop("tasks", [])
                row = add(Phase(id_projet=job.id_projet, **values), "phase")
                for item in tasks:
                    task(item, row.id_phase)
        elif job.kind == "tasks":
            for item in output["tasks"]:
                task(item, request.phase_id)
        elif job.kind == "subtasks":
            for name in output["subtasks"]:
                add(SousTache(id_tache=request.task_id, nom_soustache=name), "soustache")
        elif job.kind == "evaluation":
            row = add(Evaluation(id_projet=job.id_projet, id_evaluateur=user.id_utilisateur,
                                 type_evaluation="Mi-parcours", statut="Brouillon",
                                 commentaires=output["commentaires"]), "evaluation")
            row.criteres = [EvaluationCritere(**item) for item in output["criteres"]]
            row.score_global = round(sum(c.score for c in row.criteres) / 6, 2)
        elif job.kind == "risks":
            for item in output["risks"]:
                add(Risque(id_projet=job.id_projet, **item), "risque")
        elif job.kind == "indicators":
            for item in output["indicators"]:
                add(Indicateur(id_projet=job.id_projet, valeur_actuelle=item["valeur_reference"], **item), "indicateur")
        elif job.kind == "recommendations":
            evaluation = db.get(Evaluation, request.evaluation_id)
            if evaluation.statut == "Archivé":
                raise HTTPException(409, "Évaluation archivée.")
            for text in output["recommendations"]:
                add(Recommandation(id_evaluation=request.evaluation_id, libelle=text, statut="Ouverte"), "recommandation")
        elif job.kind == "framework":
            if db.query(CadreLogique).filter_by(id_projet=job.id_projet).first():
                raise HTTPException(409, "Un cadre logique existe déjà ; aucune substitution automatique.")
            cadre = add(CadreLogique(id_projet=job.id_projet, objectif_general=output["objectif_general"]), "cadre")
            for obj in output["objectifs_specifiques"]:
                objective = add(ObjectifSpecifique(id_cadre_logique=cadre.id_cadre_logique, libelle=obj["libelle"]), "objectif")
                for result in obj["resultats"]:
                    row = add(Resultat(id_objectif_specifique=objective.id_objectif_specifique, libelle=result["libelle"]), "resultat")
                    for label in result["activites"]:
                        add(Activite(id_resultat=row.id_resultat, libelle=label), "activite")
        job.output = output
        job.status = "applied"
        job.applied_at = datetime.now(timezone.utc)
        job.applied_by = user.id_utilisateur
        job.applied_entities = created
        job.validation_history = [*job.validation_history, {
            "action": "apply", "user_id": user.id_utilisateur, "at": job.applied_at.isoformat(),
            **({"changes": ai_actions.diff(before, build_context(db, user, [job.id_projet]))} if before else {}),
        }]
        db.commit()
    except Exception:
        db.rollback()
        raise
    return job


def generation_permission(kind):
    return "ai" if kind in {"plan", "phases", "tasks", "subtasks", "changes", "chat", "question"} else "admin"


def report_markdown(job):
    output = job.output
    lines = [f"# {output['titre']}", "", f"État : {job.report_state}", ""]
    for section in output["sections"]:
        lines.extend([section["texte"], "Sources : " + ", ".join(section["sources"]), ""])
    lines.extend(["## Limites", *output["limites"], "", "## Données sources figées", ""])
    # Chiffres exacts provenant des enregistrements, jamais recopiés par le LLM.
    for ref, record in job.context["sources"].items():
        lines.extend([f"### {ref}", "```json", json.dumps(record, ensure_ascii=False, indent=2), "```", ""])
    return "\n".join(lines)
