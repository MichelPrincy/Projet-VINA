from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.api.deps import get_current_user
from app.models import Utilisateur, Projet, ProjectInvitation, UserMailAccount
from app.schemas.mail_schema import LinkToken, RegistrationComplete, InvitationCreate, MailAccountInput, OnboardingAnswers, PrivilegeChange
from app.api.access import project_privilege
from app.schemas.user_schema import UserPrivateResponse
from app.services import registration, invitations, mailer

public_router = APIRouter(tags=["Inscription vérifiée & invitations"])
router = APIRouter(tags=["Équipe, invitations & Gmail"])


@public_router.post("/users/registration/inspect")
def inspect_registration(payload: LinkToken, db: Session = Depends(get_db)):
    row = registration.registration_for_token(db, payload.token)
    return {"email": row.email, "nom_utilisateur": row.username, "expires_at": row.expires_at,
            "questionnaire_version": "vina-onboarding-v1"}


@public_router.post("/users/registration/complete", status_code=201)
def complete_registration(payload: RegistrationComplete, db: Session = Depends(get_db)):
    user, session = registration.complete(db, payload)
    return {**session, "user": UserPrivateResponse.model_validate(user)}


@public_router.post("/invitations/inspect")
def inspect_invitation(payload: LinkToken, db: Session = Depends(get_db)):
    row = registration.invitation_for_token(db, payload.token)
    project, owner = db.get(Projet, row.id_projet), db.get(Utilisateur, row.invited_by)
    if project is None or owner is None or project_privilege(project, row.invited_by) != "admin":
        raise HTTPException(410, "Cette invitation n'est plus disponible.")
    return {"email": row.email, "project_name": project.nom_projet, "inviter_name": owner.nom_utilisateur,
            "account_exists": db.query(Utilisateur).filter_by(email_key=row.email).first() is not None,
            "status": row.status, "expires_at": row.expires_at, "privilege": row.privilege}


@router.post("/invitations/accept")
def accept_invitation(payload: LinkToken, db: Session = Depends(get_db), user: Utilisateur = Depends(get_current_user)):
    row = registration.invitation_for_token(db, payload.token)
    # Même ordre de verrous que l'envoi : projet puis invitation.
    if db.query(Projet).filter_by(id_projet=row.id_projet).with_for_update().first() is None:
        raise HTTPException(404, "Le projet n'existe plus.")
    db.expire(row)
    row = registration.invitation_for_token(db, payload.token, lock=True)
    project = registration.join_invitation(db, row, user)
    db.commit()
    return {"project_id": project.id_projet, "message": "Invitation acceptée. Vous faites maintenant partie du projet."}


@router.get("/projects/{project_id}/invitations")
def list_invitations(project_id: int, db: Session = Depends(get_db), user: Utilisateur = Depends(get_current_user)):
    invitations.owner_project(db, user, project_id)
    return [invitations.describe(row) for row in db.query(ProjectInvitation).filter_by(id_projet=project_id).order_by(ProjectInvitation.id.desc()).limit(100)]


@router.post("/projects/{project_id}/invitations", status_code=201)
def create_invitation(project_id: int, payload: InvitationCreate, db: Session = Depends(get_db), user: Utilisateur = Depends(get_current_user)):
    return invitations.describe(invitations.send(db, user, project_id, payload.email, privilege=payload.privilege))


def owned_invitation(db, user, invitation_id):
    row = db.get(ProjectInvitation, invitation_id)
    if row is None:
        raise HTTPException(404, "Invitation introuvable.")
    invitations.owner_project(db, user, row.id_projet)
    db.refresh(row, with_for_update=True)
    return row


@router.post("/invitations/{invitation_id}/resend")
def resend_invitation(invitation_id: int, db: Session = Depends(get_db), user: Utilisateur = Depends(get_current_user)):
    row = owned_invitation(db, user, invitation_id)
    return invitations.describe(invitations.send(db, user, row.id_projet, row.email, row))


@router.delete("/invitations/{invitation_id}", status_code=204)
def cancel_invitation(invitation_id: int, db: Session = Depends(get_db), user: Utilisateur = Depends(get_current_user)):
    row = owned_invitation(db, user, invitation_id)
    if row.status == "accepted":
        raise HTTPException(409, "Retirez le membre de l'équipe pour supprimer son accès.")
    row.status = "revoked"
    db.commit()


@router.patch("/invitations/{invitation_id}/privilege")
def change_invitation_privilege(invitation_id: int, payload: PrivilegeChange,
                                db: Session = Depends(get_db), user: Utilisateur = Depends(get_current_user)):
    row = owned_invitation(db, user, invitation_id)
    if row.status != "pending" or registration.aware(row.expires_at) <= registration.now():
        raise HTTPException(409, "Modifiez le droit du membre accepté, ou envoyez une nouvelle invitation.")
    row.privilege = payload.privilege
    db.commit()
    return invitations.describe(row)


@router.get("/users/me/mail-account")
def mail_account(db: Session = Depends(get_db), user: Utilisateur = Depends(get_current_user)):
    return mailer.sender_status(db, user)


@router.put("/users/me/mail-account")
def authorize_gmail(payload: MailAccountInput, db: Session = Depends(get_db), user: Utilisateur = Depends(get_current_user)):
    password = payload.app_password.get_secret_value().replace(" ", "")
    cipher = mailer.credential_cipher()
    mailer.verify_credentials(user.email.casefold(), password)
    row = db.get(UserMailAccount, user.id_utilisateur)
    if row is None:
        row = UserMailAccount(user_id=user.id_utilisateur)
        db.add(row)
    row.email, row.encrypted_password, row.updated_at = user.email.casefold(), cipher.encrypt(password.encode()).decode(), registration.now()
    if user.email_verified_at is None:
        user.email_verified_at = registration.now()
    db.commit()
    return mailer.sender_status(db, user)


@router.delete("/users/me/mail-account", status_code=204)
def disconnect_gmail(db: Session = Depends(get_db), user: Utilisateur = Depends(get_current_user)):
    row = db.get(UserMailAccount, user.id_utilisateur)
    if row:
        db.delete(row)
        db.commit()


@router.put("/users/me/onboarding", response_model=UserPrivateResponse)
def update_onboarding(payload: OnboardingAnswers, db: Session = Depends(get_db), user: Utilisateur = Depends(get_current_user)):
    user.onboarding, user.onboarding_completed_at = payload.model_dump(), registration.now()
    db.commit()
    db.refresh(user)
    return user


@router.delete("/projects/{project_id}/members/{member_id}", status_code=204)
def remove_member(project_id: int, member_id: int, db: Session = Depends(get_db), user: Utilisateur = Depends(get_current_user)):
    project = invitations.owner_project(db, user, project_id)
    if member_id == project.id_utilisateur:
        raise HTTPException(409, "Le propriétaire ne peut pas être retiré de son projet.")
    project.membres_equipe = [pk for pk in (project.membres_equipe or []) if pk != member_id]
    project.member_privileges = {pk: role for pk, role in (project.member_privileges or {}).items() if pk != str(member_id)}
    # Un administrateur retiré ne doit pas laisser d'invitations actives donnant encore accès.
    db.query(ProjectInvitation).filter_by(id_projet=project_id, invited_by=member_id, status="pending").update({"status": "revoked"})
    from app.models import Role
    for role in db.query(Role).filter_by(id_projet=project_id):
        role.membres = [member for member in role.membres if member.id_utilisateur != member_id]
    db.commit()


@router.patch("/projects/{project_id}/members/{member_id}/privilege")
def change_member_privilege(project_id: int, member_id: int, payload: PrivilegeChange,
                            db: Session = Depends(get_db), user: Utilisateur = Depends(get_current_user)):
    project = invitations.owner_project(db, user, project_id)
    if member_id == project.id_utilisateur:
        raise HTTPException(409, "Le créateur reste administrateur de son projet.")
    if member_id not in (project.membres_equipe or []):
        raise HTTPException(404, "Cette personne n'est pas membre du projet.")
    previous = project_privilege(project, member_id)
    project.member_privileges = {**(project.member_privileges or {}), str(member_id): payload.privilege}
    if previous == "admin" and payload.privilege != "admin":
        db.query(ProjectInvitation).filter_by(id_projet=project_id, invited_by=member_id, status="pending").update({"status": "revoked"})
    db.commit()
    return {"member_id": member_id, "privilege": payload.privilege}
