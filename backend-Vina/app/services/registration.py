"""Parcours e-mail : aucun utilisateur avant preuve du lien et questionnaire complet."""
from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import secrets
from fastapi import HTTPException
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from app.core.config import settings
from app.core.security import hash_password, create_access_token
from app.api.access import get_accessible_project
from app.models import Utilisateur, RegistrationRequest, ProjectInvitation, MailEvent
from app.services import mailer


def now():
    return datetime.now(timezone.utc)


def aware(value):
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value


def token_hash(token):
    return hashlib.sha256(token.encode()).hexdigest()


def rate_limit(db, purpose, recipient, actor):
    def digest(value):
        return hmac.new(settings.JWT_SECRET_KEY.encode(), value.encode(), hashlib.sha256).hexdigest()
    recipient_key, actor_key = digest(recipient.casefold()), digest(str(actor))
    if db.get_bind().dialect.name == "postgresql":
        for key in sorted({recipient_key, actor_key}):
            db.execute(text("SELECT pg_advisory_xact_lock(:key)"), {"key": int.from_bytes(bytes.fromhex(key[:16]), signed=True)})
    since = now() - timedelta(hours=1)
    query = db.query(MailEvent).filter(MailEvent.purpose == purpose, MailEvent.created_at >= since)
    if query.filter(MailEvent.recipient_hash == recipient_key).count() >= 5 or query.filter(MailEvent.actor_hash == actor_key).count() >= 30:
        raise HTTPException(429, "Trop de demandes d'e-mail. Réessayez plus tard.")
    db.add(MailEvent(purpose=purpose, recipient_hash=recipient_key, actor_hash=actor_key))


def invitation_for_token(db, token, lock=False):
    query = db.query(ProjectInvitation).filter_by(token_hash=token_hash(token))
    row = query.with_for_update().first() if lock else query.first()
    if row is None:
        raise HTTPException(404, "Invitation introuvable ou remplacée par un nouvel envoi.")
    if row.status == "revoked" or aware(row.expires_at) <= now():
        raise HTTPException(410, "Cette invitation est expirée ou annulée. Demandez un nouvel envoi.")
    return row


def registration_for_token(db, token, lock=False):
    query = db.query(RegistrationRequest).filter_by(token_hash=token_hash(token))
    row = query.with_for_update().first() if lock else query.first()
    if row is None:
        raise HTTPException(404, "Lien d'inscription introuvable ou remplacé.")
    if row.consumed_at is not None or aware(row.expires_at) <= now():
        raise HTTPException(410, "Ce lien d'inscription a expiré ou a déjà été utilisé.")
    return row


def start(db, payload, actor):
    email = str(payload.email).casefold()
    username = payload.nom_utilisateur.strip()
    sender, password = mailer.platform_credentials()
    invitation = invitation_for_token(db, payload.invitation_token) if payload.invitation_token else None
    if invitation and invitation.email != email:
        raise HTTPException(403, "L'inscription doit utiliser l'adresse invitée.")
    if db.query(Utilisateur).filter_by(email_key=email).first():
        raise HTTPException(409, "Un compte utilise déjà cette adresse. Connectez-vous à VINA.")
    if db.query(Utilisateur).filter_by(username_key=username.casefold()).first():
        raise HTTPException(409, "Ce nom d'utilisateur est déjà pris.")
    rate_limit(db, "registration", email, actor)
    row = db.query(RegistrationRequest).filter_by(email=email).with_for_update().first()
    if row and row.consumed_at is None and aware(row.sent_at) + timedelta(seconds=settings.MAIL_RESEND_SECONDS) > now():
        raise HTTPException(429, "Un lien vient d'être envoyé. Patientez avant d'en demander un autre.")
    if row is None:
        row = RegistrationRequest(email=email)
        db.add(row)
    token = secrets.token_urlsafe(32)
    row.username, row.username_key = username, username.casefold()
    row.password_hash = hash_password(payload.motdepasse.get_secret_value())
    row.token_hash, row.sent_at = token_hash(token), now()
    row.expires_at, row.consumed_at = now() + timedelta(hours=settings.REGISTRATION_TTL_HOURS), None
    row.invitation_id = invitation.id if invitation else None
    row.invitation_hash = invitation.token_hash if invitation else None
    link = mailer.action_link("registration", token)
    try:
        db.flush()
        mailer.deliver(sender, password, settings.MAIL_FROM_NAME, email, "Confirmez votre inscription à VINA",
                       f"Bonjour {username},\nOuvrez ce lien pour confirmer votre adresse et répondre au questionnaire. Votre compte sera créé seulement après ces étapes. Le lien est valable {settings.REGISTRATION_TTL_HOURS} heures.", link, "Continuer mon inscription")
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Une inscription est déjà en cours. Réessayez après quelques instants.") from None
    except Exception:
        db.rollback()
        raise
    return {"email": email, "message": "Un lien d'inscription a été envoyé. Consultez votre boîte mail pour continuer.", "expires_in_hours": settings.REGISTRATION_TTL_HOURS}


def join_invitation(db, invitation, user):
    if user.email.casefold() != invitation.email:
        raise HTTPException(403, "Connectez-vous avec l'adresse destinataire de cette invitation.")
    # Projet verrouillé : deux acceptations différentes ne doivent pas perdre un membre JSON.
    from app.models import Projet
    project = db.query(Projet).filter_by(id_projet=invitation.id_projet).with_for_update().first()
    if project is None:
        raise HTTPException(404, "Le projet n'existe plus.")
    from app.api.access import project_privilege
    if project_privilege(project, invitation.invited_by) != "admin":
        raise HTTPException(410, "L'auteur de l'invitation n'est plus administrateur : demandez une nouvelle invitation.")
    members = list(project.membres_equipe or [])
    if invitation.status == "accepted":
        if user.id_utilisateur in members or project.id_utilisateur == user.id_utilisateur:
            return project
        raise HTTPException(410, "Cette invitation a déjà été utilisée et l'accès a été retiré.")
    if invitation.status != "pending" or aware(invitation.expires_at) <= now():
        raise HTTPException(410, "Cette invitation n'est plus active.")
    if user.id_utilisateur != project.id_utilisateur and user.id_utilisateur not in members:
        project.membres_equipe = [*members, user.id_utilisateur]
        project.member_privileges = {**(project.member_privileges or {}), str(user.id_utilisateur): invitation.privilege}
    invitation.status, invitation.accepted_by, invitation.accepted_at = "accepted", user.id_utilisateur, now()
    if user.email_verified_at is None:
        user.email_verified_at = now()
    return project


def complete(db, payload):
    pending = registration_for_token(db, payload.token, lock=True)
    if db.query(Utilisateur).filter_by(email_key=pending.email).first() or db.query(Utilisateur).filter_by(username_key=pending.username_key).first():
        raise HTTPException(409, "Ce compte ou nom d'utilisateur existe déjà. Connectez-vous ou recommencez l'inscription.")
    try:
        user = Utilisateur(nom_utilisateur=pending.username, email=pending.email, motdepasse=pending.password_hash,
                           niveau_acces="Lecteur", status="offline", email_verified_at=now(),
                           onboarding=payload.answers.model_dump(), onboarding_completed_at=now())
        db.add(user)
        db.flush()
        joined, warning = None, None
        if pending.invitation_id is not None:
            invitation = db.get(ProjectInvitation, pending.invitation_id)
            if invitation:
                from app.models import Projet
                db.query(Projet).filter_by(id_projet=invitation.id_projet).with_for_update().first()
                db.refresh(invitation, with_for_update=True)
            if invitation and invitation.status == "pending" and invitation.token_hash == pending.invitation_hash and aware(invitation.expires_at) > now():
                try:
                    joined = join_invitation(db, invitation, user).id_projet
                except HTTPException as exc:
                    if exc.status_code not in {404, 410}:
                        raise
                    warning = "Le compte est créé, mais l'invitation n'est plus active. Demandez un nouvel envoi."
            else:
                warning = "Le compte est créé, mais l'invitation a expiré ou a été annulée."
        pending.consumed_at, pending.password_hash = now(), None
        db.commit()
        db.refresh(user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Un compte existe déjà avec ces identifiants. Connectez-vous ou recommencez.") from None
    except Exception:
        db.rollback()
        raise
    return user, {"access_token": create_access_token({"sub": str(user.id_utilisateur)}), "token_type": "bearer",
                  "joined_project_id": joined, "invitation_warning": warning}
