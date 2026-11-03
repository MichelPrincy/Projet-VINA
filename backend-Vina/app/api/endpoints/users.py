# app/api/endpoints/users.py
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError
from typing import List

from app.core.database import get_db
from app.core.security import hash_password, verify_password, create_access_token
from app.models.user import Utilisateur
from app.schemas.user_schema import UserUpdate, UserResponse, UserPrivateResponse, UserLogin, Token
from app.schemas.mail_schema import RegistrationStart
from app.services import registration
from app.api.deps import get_current_user

# Routes PUBLIQUES : connexion et création de compte (aucun token possible à ce stade).
public_router = APIRouter(prefix="/users", tags=["Utilisateurs"])
# Routes PROTÉGÉES : tout le reste exige un JWT valide (routeur inclus dans protected_router).
router = APIRouter(prefix="/users", tags=["Utilisateurs"])


def _is_admin(user: Utilisateur) -> bool:
    return user.niveau_acces == "Administrateur"


def _ensure_self_or_admin(current_user: Utilisateur, user_id: int):
    """Un utilisateur ne peut modifier ou supprimer que son propre compte (sauf administrateur)."""
    if current_user.id_utilisateur != user_id and not _is_admin(current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Vous ne pouvez modifier que votre propre compte."
        )


# ------------------------------------------------------------------
# ENDPOINTS PUBLICS
# ------------------------------------------------------------------
@public_router.post("/", status_code=status.HTTP_202_ACCEPTED)
def create_user(user_data: RegistrationStart, request: Request, db: Session = Depends(get_db)):
    """Envoie un lien : aucun compte avant vérification de l'e-mail et questionnaire."""
    return registration.start(db, user_data, request.client.host if request.client else "unknown")


@public_router.post("/login", response_model=Token)
def login_user(credentials: UserLogin, db: Session = Depends(get_db)):
    """Authentifie l'utilisateur et génère un JWT token."""
    user = db.query(Utilisateur).filter(
        or_(
            Utilisateur.email_key == credentials.login.strip().casefold(),
            Utilisateur.username_key == credentials.login.strip().casefold()
        )
    ).first()

    db_password_hash = getattr(user, "motdepasse", getattr(user, "mot_de_passe", None)) if user else None

    if not user or not db_password_hash or not verify_password(credentials.motdepasse, db_password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Identifiant ou mot de passe incorrect."
        )

    # Création du token d'accès contenant l'ID de l'utilisateur dans 'sub'
    access_token = create_access_token(data={"sub": str(user.id_utilisateur)})
    return {"access_token": access_token, "token_type": "bearer"}


# ------------------------------------------------------------------
# ENDPOINTS PROTÉGÉS (JWT obligatoire)
# ------------------------------------------------------------------
@router.get("/", response_model=List[UserResponse])
def get_all_users(db: Session = Depends(get_db)):
    """Récupère la liste des utilisateurs (utile pour constituer les équipes de projet)."""
    return db.query(Utilisateur).order_by(Utilisateur.nom_utilisateur).all()


@router.get("/me", response_model=UserPrivateResponse)
def read_user_me(current_user: Utilisateur = Depends(get_current_user)):
    """Récupère le profil de l'utilisateur connecté."""
    return current_user


@router.get("/email/{email}", response_model=UserResponse)
def get_user_by_email(email: str, db: Session = Depends(get_db)):
    """Récupère les détails d'un utilisateur par son email."""
    user = db.query(Utilisateur).filter(Utilisateur.email == email).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Utilisateur non trouvé."
        )
    return user


@router.get("/{user_id}", response_model=UserResponse)
def get_user_by_id(user_id: int, db: Session = Depends(get_db)):
    """Récupère les détails d'un utilisateur par son ID."""
    user = db.query(Utilisateur).filter(Utilisateur.id_utilisateur == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Utilisateur non trouvé."
        )
    return user


@router.put("/{user_id}", response_model=UserResponse)
def update_user(
    user_id: int,
    user_data: UserUpdate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Met à jour un compte (le sien, ou n'importe lequel pour un administrateur)."""
    _ensure_self_or_admin(current_user, user_id)

    user = db.query(Utilisateur).filter(Utilisateur.id_utilisateur == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Utilisateur non trouvé."
        )

    update_data = user_data.model_dump(exclude_unset=True)

    for field in ("email", "nom_utilisateur", "onboarding"):
        if field in update_data and update_data[field] is None:
            raise HTTPException(422, "Ce champ ne peut pas être nul.")
    if "onboarding" in update_data and current_user.id_utilisateur != user_id:
        raise HTTPException(403, "Seul l'utilisateur modifie ses préférences IA.")
    if "onboarding" in update_data:
        user.onboarding_completed_at = registration.now()
    if "email" in update_data and str(update_data["email"]).casefold() != user.email_key:
        user.email_verified_at = None

    # Seul un administrateur peut changer un niveau d'accès
    if "niveau_acces" in update_data and not _is_admin(current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Seul un administrateur peut modifier le niveau d'accès."
        )

    # Unicité de l'email et du nom d'utilisateur (identifiants de connexion)
    new_email = update_data.get("email")
    if new_email and new_email != user.email:
        if db.query(Utilisateur).filter(Utilisateur.email_key == str(new_email).casefold(), Utilisateur.id_utilisateur != user_id).first():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Un utilisateur avec cet email existe déjà."
            )
    new_name = update_data.get("nom_utilisateur")
    if new_name and new_name != user.nom_utilisateur:
        if db.query(Utilisateur).filter(Utilisateur.username_key == new_name.strip().casefold(), Utilisateur.id_utilisateur != user_id).first():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Ce nom d'utilisateur est déjà pris."
            )

    # Si le mot de passe est mis à jour, le hacher
    if "motdepasse" in update_data and update_data["motdepasse"]:
        raw_password = update_data.pop("motdepasse")
        hashed_pwd = hash_password(raw_password)
        if hasattr(user, "motdepasse"):
            user.motdepasse = hashed_pwd
        elif hasattr(user, "mot_de_passe"):
            user.mot_de_passe = hashed_pwd
    else:
        update_data.pop("motdepasse", None)

    for field, value in update_data.items():
        setattr(user, field, value)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Ce nom d'utilisateur ou cette adresse e-mail est déjà utilisé.") from None
    db.refresh(user)
    return user


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Supprime un compte (le sien, ou n'importe lequel pour un administrateur)."""
    _ensure_self_or_admin(current_user, user_id)

    user = db.query(Utilisateur).filter(Utilisateur.id_utilisateur == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Utilisateur non trouvé."
        )

    try:
        db.delete(user)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Suppression impossible : ce compte est encore lié à des projets, des tâches ou des messages."
        )
    return None
