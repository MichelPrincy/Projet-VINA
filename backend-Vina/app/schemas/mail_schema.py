from typing import Annotated, Literal
from pydantic import BaseModel, ConfigDict, EmailStr, Field, SecretStr, field_validator, ValidationInfo


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class OnboardingAnswers(Strict):
    role: str = Field(min_length=1, max_length=200)
    projectDomain: str = Field(min_length=1, max_length=300)
    priorityGoal: str = Field(min_length=1, max_length=500)
    teamSize: str = Field(min_length=1, max_length=200)


class RegistrationStart(Strict):
    nom_utilisateur: str = Field(min_length=2, max_length=150)
    email: EmailStr = Field(max_length=255)
    motdepasse: SecretStr
    invitation_token: str | None = Field(default=None, min_length=30, max_length=200)

    @field_validator("motdepasse")
    @classmethod
    def password_size(cls, value):
        if len(value.get_secret_value()) < 8 or len(value.get_secret_value().encode()) > 72:
            raise ValueError("Le mot de passe doit contenir au moins 8 caractères et au plus 72 octets UTF-8.")
        return value

    @field_validator("nom_utilisateur", "email")
    @classmethod
    def normalized_length(cls, value, info: ValidationInfo):
        if info.field_name == "nom_utilisateur" and "@" in str(value):
            raise ValueError("Le nom d'utilisateur ne doit pas être une adresse e-mail.")
        if len(str(value).casefold()) > (255 if info.field_name == "email" else 150):
            raise ValueError("Identifiant trop long après normalisation.")
        return value


class LinkToken(Strict):
    token: str = Field(min_length=30, max_length=200)


class RegistrationComplete(LinkToken):
    answers: OnboardingAnswers


class InvitationCreate(Strict):
    email: EmailStr = Field(max_length=255)
    privilege: Literal["admin", "editor", "viewer"] = "viewer"


class PrivilegeChange(Strict):
    privilege: Literal["admin", "editor", "viewer"]


class MailAccountInput(Strict):
    app_password: SecretStr

    @field_validator("app_password")
    @classmethod
    def app_password_not_empty(cls, value):
        if not 8 <= len(value.get_secret_value().replace(" ", "")) <= 200:
            raise ValueError("Renseignez un mot de passe d'application Gmail valide.")
        return value
