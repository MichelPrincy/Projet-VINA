# app/schemas/task_schema.py
from pydantic import BaseModel, ConfigDict, Field
from typing import Optional, List, Literal
from app.schemas.role_schema import RoleResponse

TaskStatus = Literal["a_faire", "en_cours", "a_valider", "termine"]
PriorityLevel = Literal["Basse", "Moyenne", "Elevée", "Urgent"]

class SubTaskBase(BaseModel):
    nom_soustache: str
    status_s: bool = False

class SubTaskCreate(SubTaskBase):
    pass

class SubTaskUpdate(BaseModel):
    nom_soustache: Optional[str] = None
    status_s: Optional[bool] = None

class SubTaskResponse(SubTaskBase):
    id_soustache: int
    id_tache: int
    model_config = ConfigDict(from_attributes=True)

class TaskBase(BaseModel):
    title: str
    detail: Optional[str] = None
    statut: TaskStatus = "a_faire"
    priorite: PriorityLevel = "Moyenne"
    # Aucune conversion : ISO, JJ/MM/AAAA, texte localisé, etc.
    date_debut: Optional[str] = Field(default=None, max_length=100)
    date_fin: Optional[str] = Field(default=None, max_length=100)
    due_date: Optional[str] = Field(default=None, max_length=100)
    charge_estimee: Optional[float] = None
    id_role: Optional[int] = None  # Assignation d'un rôle à la tâche
    id_phase: Optional[int] = None  # Phase du projet à laquelle appartient la tâche

class TaskCreate(TaskBase):
    id_projet: int

class TaskUpdate(BaseModel):
    title: Optional[str] = None
    detail: Optional[str] = None
    statut: Optional[TaskStatus] = None
    priorite: Optional[PriorityLevel] = None
    date_debut: Optional[str] = Field(default=None, max_length=100)
    date_fin: Optional[str] = Field(default=None, max_length=100)
    due_date: Optional[str] = Field(default=None, max_length=100)
    charge_estimee: Optional[float] = None
    id_role: Optional[int] = None
    id_phase: Optional[int] = None

class TaskStatusUpdate(BaseModel):
    statut: TaskStatus

class TaskResponse(TaskBase):
    id_tache: int
    id_projet: int
    role: Optional[RoleResponse] = None
    subtasks: List[SubTaskResponse] = []

    model_config = ConfigDict(from_attributes=True)
