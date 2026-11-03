"""API IA : jobs, commandes métier validables et rapports."""
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, BackgroundTasks, HTTPException
from fastapi.responses import Response
from sqlalchemy.orm import Session
from app.api.deps import get_current_user
from app.api.access import get_accessible_project, accessible_project_ids
from app.core.database import get_db
from app.models import AIGeneration, Utilisateur
from app.schemas.ai_schema import GenerationRequest, Approval, ReportTransition, PortfolioQuestion
from app.services import ai as service, ai_provider
from app.services import report_export
from typing import Literal

router = APIRouter(prefix="/ai", tags=["Assistant IA & rapports"])


@router.get("/status")
def ai_status(user: Utilisateur = Depends(get_current_user)):
    try:
        _, base, model = ai_provider.configuration()
        return {"configured": True, "base_url": base, "model": model,
                "kinds": list(service.OUTPUTS), "prompt_version": "vina-v3-chat"}
    except HTTPException:
        return {"configured": False, "message": "Renseigner AI_API_KEY et le fournisseur/modèle dans l'environnement."}


@router.get("/usage")
def usage(db: Session = Depends(get_db), user: Utilisateur = Depends(get_current_user)):
    month = datetime.now(timezone.utc).replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    jobs = db.query(AIGeneration).filter(AIGeneration.id_utilisateur == user.id_utilisateur,
                                         AIGeneration.created_at >= month).all()
    return {"since": month, "generations": len(jobs),
            "tokens_reported": sum((job.usage or {}).get("total_tokens", 0) for job in jobs),
            "usage_unknown": sum(not bool(job.usage) for job in jobs),
            "hourly_request_limit": 20, "inflight_limit": 2}


@router.post("/projects/{project_id}/generations", status_code=202)
def generate(project_id: int, request: GenerationRequest, background: BackgroundTasks,
             db: Session = Depends(get_db), user: Utilisateur = Depends(get_current_user)):
    job = service.enqueue(db, user, project_id, request)
    background.add_task(service.execute, job.id)
    return service.serialize(job)


@router.post("/assistant", status_code=202)
def portfolio_question(request: PortfolioQuestion, background: BackgroundTasks,
                       db: Session = Depends(get_db), user: Utilisateur = Depends(get_current_user)):
    job = service.enqueue(db, user, request.project_ids[0],
                          GenerationRequest(kind="question", instructions=request.question), request.project_ids)
    background.add_task(service.execute, job.id)
    return service.serialize(job)


@router.get("/projects/{project_id}/generations")
def history(project_id: int, limit: int = 20, before_id: int | None = None,
            db: Session = Depends(get_db), user: Utilisateur = Depends(get_current_user)):
    get_accessible_project(db, user, project_id)
    if limit < 1 or limit > 100:
        raise HTTPException(422, "limit doit être compris entre 1 et 100.")
    allowed = set(accessible_project_ids(db, user))
    query = db.query(AIGeneration).filter_by(id_projet=project_id)
    if before_id is not None:
        query = query.filter(AIGeneration.id < before_id)
    rows = query.order_by(AIGeneration.id.desc()).limit(limit).all()
    return [service.serialize(job) for job in rows if set(job.context["project_ids"]).issubset(allowed)]


@router.get("/generations/{job_id}")
def generation(job_id: int, db: Session = Depends(get_db), user: Utilisateur = Depends(get_current_user)):
    return service.serialize(service.accessible_job(db, user, job_id))


@router.get("/generations/{job_id}/sources")
def sources(job_id: int, db: Session = Depends(get_db), user: Utilisateur = Depends(get_current_user)):
    context = service.accessible_job(db, user, job_id).context
    # Les préférences personnelles et le contexte conversationnel envoyés au modèle
    # ne font pas partie des pièces justificatives partageables avec l'équipe.
    return {key: context[key] for key in ("project_ids", "sources", "notes") if key in context}


@router.post("/generations/{job_id}/apply")
def apply_suggestion(job_id: int, approval: Approval, db: Session = Depends(get_db),
                     user: Utilisateur = Depends(get_current_user)):
    job = service.accessible_job(db, user, job_id)
    return service.serialize(service.apply(db, user, job, approval.output, approval.revision))


@router.post("/generations/{job_id}/preview")
def preview_changes(job_id: int, approval: Approval, db: Session = Depends(get_db),
                    user: Utilisateur = Depends(get_current_user)):
    from app.services import ai_actions
    job = service.accessible_job(db, user, job_id)
    if job.kind not in {"changes", "chat"} or job.status != "ready" or job.applied_at is not None:
        raise HTTPException(409, "Seule une proposition de modifications prête peut être prévisualisée.")
    try:
        output = service.validate_output(job.kind, approval.output if approval.output is not None else job.output, job.context)
    except (ValueError, TypeError):
        raise HTTPException(422, "Proposition de modifications invalide.") from None
    if not output["operations"]:
        raise HTTPException(400, "Cette réponse ne contient aucune action à appliquer.")
    return ai_actions.preview(db, user, job, output)


@router.put("/reports/{job_id}")
def revise_report(job_id: int, approval: Approval, db: Session = Depends(get_db),
                  user: Utilisateur = Depends(get_current_user)):
    job = service.accessible_job(db, user, job_id, owner=True)
    # Verrou sur PostgreSQL pour sérialiser édition/validation/publication.
    db.refresh(job, with_for_update=True)
    if job.kind not in {"report", "meeting"} or job.status != "ready" or job.report_state not in {"Brouillon", "Relu"}:
        raise HTTPException(409, "Seul un rapport prêt non validé peut être révisé.")
    previous_output = job.output
    try:
        job.output = service.validate_output(job.kind, approval.output, job.context)
    except (ValueError, TypeError):
        raise HTTPException(422, "Révision invalide ou sources inconnues.") from None
    job.report_state = "Brouillon"
    job.validation_history = [*job.validation_history, {
        "action": "edit", "user_id": user.id_utilisateur, "at": datetime.now(timezone.utc).isoformat(),
        "previous_output": previous_output,
    }]
    db.commit()
    return service.serialize(job)


@router.post("/reports/{job_id}/transition")
def transition_report(job_id: int, request: ReportTransition, db: Session = Depends(get_db),
                      user: Utilisateur = Depends(get_current_user)):
    job = service.accessible_job(db, user, job_id, owner=True)
    db.refresh(job, with_for_update=True)
    if job.kind not in {"report", "meeting"} or job.status != "ready":
        raise HTTPException(409, "Rapport non prêt.")
    transitions = {"review": ("Brouillon", "Relu"), "validate": ("Relu", "Validé"), "publish": ("Validé", "Diffusé")}
    before, after = transitions[request.action]
    if job.report_state != before:
        raise HTTPException(409, f"Transition impossible depuis {job.report_state}.")
    job.report_state = after
    job.validation_history = [*job.validation_history, {
        "action": request.action, "user_id": user.id_utilisateur, "at": datetime.now(timezone.utc).isoformat(),
    }]
    db.commit()
    return service.serialize(job)


@router.get("/reports/{job_id}/export")
def export_report(job_id: int, format: Literal["md", "docx", "pdf"] = "md",
                  db: Session = Depends(get_db), user: Utilisateur = Depends(get_current_user)):
    job = service.accessible_job(db, user, job_id)
    if job.kind not in {"report", "meeting"} or job.status != "ready" or job.report_state not in {"Validé", "Diffusé"}:
        raise HTTPException(409, "L'export est réservé aux rapports validés.")
    content, mime = service.report_markdown(job), "text/markdown; charset=utf-8"
    if format == "docx":
        content, mime = report_export.docx_bytes(job), "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    elif format == "pdf":
        content, mime = report_export.pdf_bytes(job), "application/pdf"
    return Response(content, media_type=mime,
                    headers={"Content-Disposition": f'attachment; filename="vina-rapport-{job_id}.{format}"'})
