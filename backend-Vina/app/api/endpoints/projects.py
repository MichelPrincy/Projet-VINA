# app/api/endpoints/projects.py
import math
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session
from typing import List

from app.core.database import get_db
from app.models.project import Projet
from app.models.task import Tache
from app.models.user import Utilisateur
from app.schemas.project_schema import ProjectCreate, ProjectResponse, TaskSummary
from app.api.deps import get_current_user
from app.api.access import get_accessible_project, project_privilege, project_permissions
from app.services.invitations import check_member_change

router = APIRouter(prefix="/projects", tags=["Projets"])

# Règle de progression (explicite et documentée) : chaque tâche compte selon son statut.
#   à faire = 0 %, en cours = 50 %, à valider = 75 %, terminée = 100 %
TASK_WEIGHTS = {"a_faire": 0.0, "en_cours": 0.5, "a_valider": 0.75, "termine": 1.0}


def _compute_progress(summary: TaskSummary) -> float:
    if summary.total == 0:
        return 0.0
    points = sum(getattr(summary, status_name) * weight for status_name, weight in TASK_WEIGHTS.items())
    # Même arrondi que le front (Math.round(x * 10) / 10) pour que le pourcentage ne bouge pas à l'ouverture du projet
    return math.floor(points / summary.total * 1000 + 0.5) / 10


def _build_responses(db: Session, projects: List[Projet], user: Utilisateur) -> List[ProjectResponse]:
    """Construit les réponses avec le résumé des tâches et la progression calculée (une seule requête)."""
    summaries = {p.id_projet: TaskSummary() for p in projects}
    if summaries:
        rows = (
            db.query(Tache.id_projet, Tache.statut, func.count(Tache.id_tache))
            .filter(Tache.id_projet.in_(list(summaries.keys())))
            .group_by(Tache.id_projet, Tache.statut)
            .all()
        )
        for project_id, task_status, count in rows:
            summary = summaries[project_id]
            if task_status in TASK_WEIGHTS:
                setattr(summary, task_status, count)
            summary.total += count

    responses = []
    for project in projects:
        response = ProjectResponse.model_validate(project)
        response.my_privilege = project_privilege(project, user.id_utilisateur) or "viewer"
        response.member_privileges = {str(pk): project_privilege(project, pk) for pk in set([project.id_utilisateur, *(project.membres_equipe or [])])}
        response.permissions = project_permissions(response.my_privilege)
        response.resume_taches = summaries[project.id_projet]
        response.progress = _compute_progress(response.resume_taches)
        responses.append(response)
    return responses


@router.get("/", response_model=List[ProjectResponse])
def get_user_projects(
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user)
):
    """
    Retourne tous les projets liés à l'utilisateur :
    - S'il en est le chef de projet (id_utilisateur)
    - Ou s'il est listé dans la colonne membres_equipe
    """
    all_projects = db.query(Projet).all()
    user_projects = []

    for project in all_projects:
        is_owner = project.id_utilisateur == current_user.id_utilisateur
        members = project.membres_equipe or []
        is_collaborator = current_user.id_utilisateur in members

        if is_owner or is_collaborator:
            user_projects.append(project)

    return _build_responses(db, user_projects, current_user)

@router.post("/", response_model=ProjectResponse, status_code=status.HTTP_201_CREATED)
def create_project(
    payload: ProjectCreate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user)
):
    # Le chef de projet est toujours l'utilisateur connecté (on ne fait pas confiance au corps de la requête)
    data = payload.model_dump()
    if set(data.get("membres_equipe") or []) - {current_user.id_utilisateur}:
        raise HTTPException(409, "Créez le projet puis invitez l'équipe par e-mail.")
    data["membres_equipe"] = []
    data["id_utilisateur"] = current_user.id_utilisateur
    new_project = Projet(**data)
    db.add(new_project)
    db.commit()
    db.refresh(new_project)
    return _build_responses(db, [new_project], current_user)[0]

@router.get("/{project_id}", response_model=ProjectResponse)
def get_project_by_id(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user)
):
    """Récupère un projet par son ID (chef de projet ou membre)."""
    project = get_accessible_project(db, current_user, project_id)
    return _build_responses(db, [project], current_user)[0]

@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user)
):
    """Supprime le projet (administrateur du projet, créateur ou délégué)."""
    project = get_accessible_project(db, current_user, project_id, owner_only=True)
    db.delete(project)
    db.commit()
    return None

@router.put("/{project_id}", response_model=ProjectResponse)
def update_project(
    project_id: int,
    project_data: ProjectCreate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user)
):
    """Met à jour les détails du projet (administrateur du projet)."""
    project = get_accessible_project(db, current_user, project_id, owner_only=True)

    update_data = project_data.model_dump(exclude_unset=True)
    # Le propriétaire ne change pas et la progression est calculée à partir des tâches
    update_data.pop("id_utilisateur", None)
    update_data.pop("progress", None)
    if "membres_equipe" in update_data:
        check_member_change(project, update_data["membres_equipe"])
        if set(update_data["membres_equipe"]) != set(project.membres_equipe or []):
            raise HTTPException(409, "Utilisez la gestion d’équipe pour retirer un membre.")
    for field, value in update_data.items():
        setattr(project, field, value)

    db.commit()
    db.refresh(project)
    return _build_responses(db, [project], current_user)[0]
