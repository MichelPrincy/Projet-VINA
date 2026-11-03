from datetime import timedelta
import secrets
from fastapi import HTTPException
from app.api.access import get_accessible_project
from app.models import ProjectInvitation, Projet, Utilisateur
from app.services import mailer
from app.services.registration import now, aware, token_hash, rate_limit
from app.core.config import settings


def owner_project(db, user, project_id):
    return get_accessible_project(db, user, project_id, permission="admin")


def describe(row):
    return {"id": row.id, "id_projet": row.id_projet, "email": row.email,
            "status": "expired" if row.status == "pending" and aware(row.expires_at) <= now() else row.status,
            "created_at": row.created_at, "sent_at": row.sent_at, "expires_at": row.expires_at,
            "accepted_at": row.accepted_at, "privilege": row.privilege}


def send(db, user, project_id, email, row=None, privilege=None):
    project = owner_project(db, user, project_id)
    email = str(email).strip().casefold()
    account = db.query(Utilisateur).filter_by(email_key=email).first()
    if account and (account.id_utilisateur == project.id_utilisateur or account.id_utilisateur in (project.membres_equipe or [])):
        raise HTTPException(409, "Cette personne fait déjà partie du projet.")
    sender, password = mailer.sender_credentials(db, user)
    if row is None:
        row = db.query(ProjectInvitation).filter_by(id_projet=project_id, email=email).order_by(ProjectInvitation.id.desc()).first()
    if row and row.status == "pending" and aware(row.sent_at) + timedelta(seconds=settings.MAIL_RESEND_SECONDS) > now():
        raise HTTPException(429, "Une invitation vient d'être envoyée à cette adresse. Patientez avant de la renvoyer.")
    rate_limit(db, "invitation", email, f"user:{user.id_utilisateur}")
    if row is None:
        row = ProjectInvitation(id_projet=project_id, email=email, invited_by=user.id_utilisateur)
        db.add(row)
    row.privilege = privilege or row.privilege or "viewer"
    token = secrets.token_urlsafe(32)
    row.status, row.token_hash, row.invited_by = "pending", token_hash(token), user.id_utilisateur
    row.sent_at, row.expires_at = now(), now() + timedelta(hours=settings.INVITATION_TTL_HOURS)
    row.accepted_at, row.accepted_by = None, None
    link = mailer.action_link("invitation", token)
    try:
        db.flush()
        mailer.deliver(sender, password, user.nom_utilisateur, email, f"Invitation à rejoindre {project.nom_projet} sur VINA",
                       f"{user.nom_utilisateur} ({user.email}) vous invite à rejoindre le projet « {project.nom_projet} » avec le droit {row.privilege}.\nOuvrez le lien pour accepter. Si vous n'avez pas encore de compte VINA, vous pourrez vérifier votre adresse puis répondre au questionnaire avant de le créer. Aucun accès n'est ajouté avant acceptation.", link, "Rejoindre le projet")
        db.commit()
        db.refresh(row)
    except Exception:
        db.rollback()
        raise
    return row


def check_member_change(project, requested):
    if requested is None:
        raise HTTPException(422, "L'équipe doit être une liste d'identifiants.")
    if set(requested) - (set(project.membres_equipe or []) | {project.id_utilisateur}):
        raise HTTPException(409, "Ajoutez les nouveaux membres avec une invitation par e-mail et leur acceptation.")
