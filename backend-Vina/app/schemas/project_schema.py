# app/schemas/project_schema.py
from pydantic import BaseModel, ConfigDict, EmailStr, Field
from typing import Literal, Optional, List

# ------------------------------------------------------------------
# ENUMS ET TYPES (Alignés avec votre Frontend TypeScript)
# ---------------------------------------------------
ThemeMode = Literal["dark", "light"]
UserPrivilege = Literal["Administrateur", "Éditeur", "Lecteur"]
TaskStatus = Literal["a_faire", "en_cours", "a_valider", "termine"]
PriorityLevel = Literal["Basse", "Moyenne", "Elevée", "Urgent"]
ProjectHealth = Literal["Excellente", "Bonne", "Attention", "Critique"]

# ------------------------------------------------------------------
# UTILISATEUR SCHEMAS
# ------------------------------------------------------------------
class UserBase(BaseModel):
    nom_utilisateur: str
    email: EmailStr
    niveau_acces: UserPrivilege = "Lecteur"
    avatar: Optional[str] = None
    status: Literal["online", "busy", "offline"] = "offline"

class UserCreate(UserBase):
    motdepasse: str

class UserResponse(UserBase):
    id_utilisateur: int

    model_config = ConfigDict(from_attributes=True)


# ------------------------------------------------------------------
# SOUS-TÂCHE ET TÂCHE SCHEMAS
# ------------------------------------------------------------------
class SubTaskBase(BaseModel):
    nom_soustache: str
    status_s: bool = False

class SubTaskCreate(SubTaskBase):
    pass

class SubTaskResponse(SubTaskBase):
    id_soustache: int

    model_config = ConfigDict(from_attributes=True)


class TaskBase(BaseModel):
    title: str
    detail: Optional[str] = None
    statut: TaskStatus = "a_faire"
    priorite: PriorityLevel = "Moyenne"
    date_debut: Optional[str] = None
    date_fin: Optional[str] = None
    due_date: Optional[str] = None
    charge_estimee: Optional[float] = None

class TaskCreate(TaskBase):
    id_projet: int
    id_assigned_to: Optional[int] = None

class TaskResponse(TaskBase):
    id_tache: int
    id_projet: int
    subtasks: List[SubTaskResponse] = []

    model_config = ConfigDict(from_attributes=True)


# ------------------------------------------------------------------
# PROJET SCHEMAS
# ------------------------------------------------------------------
class ProjectBase(BaseModel):
    nom_projet: str
    key: Optional[str] = None
    description: Optional[str] = None
    client: Optional[str] = None
    datedebut: Optional[str] = None
    date_fin: Optional[str] = None
    budget_prevu: Optional[float] = 0.0
    status: Optional[str] = "En cours"
    typologie: Optional[str] = None
    sante: Optional[str] = "Excellente"
    progress: Optional[float] = 0.0
    membres_equipe: Optional[List[int]] = []

class ProjectCreate(ProjectBase):
    id_utilisateur: int
    model_config = ConfigDict(extra="forbid")

class TaskSummary(BaseModel):
    """Nombre de tâches du projet par statut (sert au calcul de la progression)."""
    a_faire: int = 0
    en_cours: int = 0
    a_valider: int = 0
    termine: int = 0
    total: int = 0


class ProjectResponse(ProjectBase):
    id_projet: int
    id_utilisateur: int
    my_privilege: Literal["admin", "editor", "viewer"] = "viewer"
    member_privileges: dict[str, Literal["admin", "editor", "viewer"]] = Field(default_factory=dict)
    permissions: dict[str, bool] = Field(default_factory=dict)
    # `progress` est calculé par le serveur à partir des tâches (voir endpoints/projects.py)
    resume_taches: TaskSummary = Field(default_factory=TaskSummary)

    model_config = ConfigDict(from_attributes=True)
