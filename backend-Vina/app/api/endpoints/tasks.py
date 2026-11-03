# app/api/endpoints/tasks.py
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import List, Optional

from app.models.user import Utilisateur
from app.core.database import get_db
from app.api.deps import get_current_user
from app.api.access import get_accessible_project, get_accessible_resource, accessible_project_ids
from app.models.task import Tache, SousTache
from app.models.phase import Phase
from app.schemas.task_schema import (
    TaskCreate, TaskUpdate, TaskStatusUpdate, TaskResponse,
    SubTaskCreate, SubTaskResponse
)

from app.models.role import Role


def _check_role(db: Session, role_id: Optional[int], project_id: int) -> None:
    if role_id is None:
        return
    role = db.get(Role, role_id)
    if role is None or role.id_projet != project_id:
        raise HTTPException(status_code=400, detail="Le rôle indiqué n’appartient pas à ce projet.")


router = APIRouter(prefix="/tasks", tags=["Tâches"])

def _check_phase(db: Session, id_phase: Optional[int], id_projet: int) -> None:
    """Vérifie que la phase existe et appartient bien au projet de la tâche."""
    if id_phase is None:
        return
    phase = db.query(Phase).filter(Phase.id_phase == id_phase).first()
    if not phase or phase.id_projet != id_projet:
        raise HTTPException(status_code=400, detail="La phase indiquée n'appartient pas à ce projet.")


# ------------------------------------------------------------------
# ENDPOINTS TÂCHES
# ------------------------------------------------------------------

@router.get("/", response_model=List[TaskResponse])
def get_tasks(
    project_id: Optional[int] = Query(None, description="Filtrer par ID projet"),
    statut: Optional[str] = Query(None, description="Filtrer par statut"),
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Récupère la liste des tâches avec filtres optionnels."""
    if project_id is not None:
        get_accessible_project(db, current_user, project_id)
    query = db.query(Tache).filter(Tache.id_projet.in_(accessible_project_ids(db, current_user)))
    if project_id is not None:
        query = query.filter(Tache.id_projet == project_id)
    if statut:
        query = query.filter(Tache.statut == statut)
    return query.all()

@router.post("/", response_model=TaskResponse, status_code=status.HTTP_201_CREATED)
def create_task(
    task_data: TaskCreate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Crée une nouvelle tâche."""
    get_accessible_project(db, current_user, task_data.id_projet, permission="planning")
    _check_phase(db, task_data.id_phase, task_data.id_projet)
    _check_role(db, task_data.id_role, task_data.id_projet)
    new_task = Tache(**task_data.model_dump())
    db.add(new_task)
    db.commit()
    db.refresh(new_task)
    return new_task

@router.get("/{task_id}", response_model=TaskResponse)
def get_task_by_id(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Récupère les détails d'une tâche avec ses sous-tâches."""
    task = db.query(Tache).filter(Tache.id_tache == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Tâche non trouvée.")
    get_accessible_resource(db, current_user, task)
    return task

@router.put("/{task_id}", response_model=TaskResponse)
def update_task(
    task_id: int, task_data: TaskUpdate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Met à jour l'ensemble des champs d'une tâche."""
    task = db.query(Tache).filter(Tache.id_tache == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Tâche non trouvée.")
    get_accessible_resource(db, current_user, task, permission="planning")

    update_data = task_data.model_dump(exclude_unset=True)
    if update_data.get("id_phase") is not None:
        _check_phase(db, update_data["id_phase"], task.id_projet)
    if update_data.get("id_role") is not None:
        _check_role(db, update_data["id_role"], task.id_projet)
    for field, value in update_data.items():
        setattr(task, field, value)

    db.commit()
    db.refresh(task)
    return task

@router.patch("/{task_id}/status", response_model=TaskResponse)
def update_task_status(
    task_id: int, status_data: TaskStatusUpdate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Mise à jour rapide du statut (idéal pour le Drag & Drop Kanban)."""
    task = db.query(Tache).filter(Tache.id_tache == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Tâche non trouvée.")
    get_accessible_resource(db, current_user, task, permission="planning")

    task.statut = status_data.statut
    db.commit()
    db.refresh(task)
    return task

@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Supprime une tâche et ses sous-tâches associées."""
    task = db.query(Tache).filter(Tache.id_tache == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Tâche non trouvée.")
    get_accessible_resource(db, current_user, task, permission="planning")

    db.delete(task)
    db.commit()
    return None

# ------------------------------------------------------------------
# ENDPOINTS SOUS-TÂCHES
# ------------------------------------------------------------------

@router.post("/{task_id}/subtasks", response_model=SubTaskResponse, status_code=status.HTTP_201_CREATED)
def create_subtask(
    task_id: int, subtask_data: SubTaskCreate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Ajoute une sous-tâche à une tâche existante."""
    task = db.query(Tache).filter(Tache.id_tache == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Tâche parent non trouvée.")
    get_accessible_resource(db, current_user, task, permission="planning")

    new_subtask = SousTache(id_tache=task_id, **subtask_data.model_dump())
    db.add(new_subtask)
    db.commit()
    db.refresh(new_subtask)
    return new_subtask

@router.get("/{task_id}/subtasks", response_model=List[SubTaskResponse])
def get_subtasks(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Récupère la liste des sous-tâches d'une tâche spécifique."""
    task = db.query(Tache).filter(Tache.id_tache == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Tâche non trouvée.")
    get_accessible_resource(db, current_user, task)

    return db.query(SousTache).filter(SousTache.id_tache == task_id).all()

@router.put("/subtasks/{subtask_id}", response_model=SubTaskResponse)
def update_subtask(
    subtask_id: int, subtask_data: SubTaskCreate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Met à jour les détails d'une sous-tâche."""
    subtask = db.query(SousTache).filter(SousTache.id_soustache == subtask_id).first()
    if not subtask:
        raise HTTPException(status_code=404, detail="Sous-tâche non trouvée.")
    get_accessible_resource(db, current_user, subtask, permission="planning")

    update_data = subtask_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(subtask, field, value)

    db.commit()
    db.refresh(subtask)
    return subtask

@router.delete("/subtasks/{subtask_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_subtask(
    subtask_id: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Supprime une sous-tâche."""
    subtask = db.query(SousTache).filter(SousTache.id_soustache == subtask_id).first()
    if not subtask:
        raise HTTPException(status_code=404, detail="Sous-tâche non trouvée.")
    get_accessible_resource(db, current_user, subtask, permission="planning")

    db.delete(subtask)
    db.commit()
    return None

@router.patch("/subtasks/{subtask_id}/toggle", response_model=SubTaskResponse)
def toggle_subtask_status(
    subtask_id: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Bascule l'état d'une sous-tâche (Cochée / Décochée)."""
    subtask = db.query(SousTache).filter(SousTache.id_soustache == subtask_id).first()
    if not subtask:
        raise HTTPException(status_code=404, detail="Sous-tâche non trouvée.")
    get_accessible_resource(db, current_user, subtask, permission="planning")

    subtask.status_s = not subtask.status_s
    db.commit()
    db.refresh(subtask)
    return subtask
