# app/schemas/user_schema.py
from pydantic import BaseModel, EmailStr, ConfigDict
from typing import Optional, Literal
from app.schemas.mail_schema import OnboardingAnswers

CompanyType = Literal["ALTIORA CONNECT", "E PREST"]
UserPrivilege = Literal["Administrateur", "Éditeur", "Lecteur"]
UserStatus = Literal["online", "busy", "offline"]

class UserBase(BaseModel):
    nom_utilisateur: str
    email: EmailStr
    niveau_acces: UserPrivilege = "Lecteur"
    avatar: Optional[str] = None
    status: UserStatus = "offline"

class UserCreate(UserBase):
    motdepasse: str

class UserLogin(BaseModel):
    """Schéma pour la connexion (authentification)"""
    login: str 
    motdepasse: str

class UserUpdate(BaseModel):
    nom_utilisateur: Optional[str] = None
    email: Optional[EmailStr] = None
    motdepasse: Optional[str] = None
    niveau_acces: Optional[UserPrivilege] = None
    avatar: Optional[str] = None
    status: Optional[UserStatus] = None
    onboarding: Optional[OnboardingAnswers] = None

class UserResponse(UserBase):
    id_utilisateur: int

    model_config = ConfigDict(from_attributes=True)


class UserPrivateResponse(UserResponse):
    onboarding: dict | None = None
    email_verified: bool = False

# app/schemas/user_schema.py (Ajouts en bas de fichier)

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"

class TokenData(BaseModel):
    user_id: Optional[int] = None
