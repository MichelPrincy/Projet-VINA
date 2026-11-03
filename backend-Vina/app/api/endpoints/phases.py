# app/api/endpoints/phases.py
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from app.models.user import Utilisateur
from app.core.database import get_db
from app.api.deps import get_current_user
from app.api.access import get_accessible_project, get_accessible_resource
from app.models.phase import Phase
from app.schemas.phase_schema import PhaseCreate, PhaseUpdate, PhaseResponse

router = APIRouter(prefix="/phases", tags=["Phases"])

@router.get("/project/{project_id}", response_model=List[PhaseResponse])
def get_phases_by_project(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Récupère la liste de toutes les phases rattachées à un projet."""
    get_accessible_project(db, current_user, project_id)
    return db.query(Phase).filter(Phase.id_projet == project_id).all()

@router.post("/", response_model=PhaseResponse, status_code=status.HTTP_201_CREATED)
def create_phase(
    phase_data: PhaseCreate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Crée une nouvelle phase dans un projet."""
    get_accessible_project(db, current_user, phase_data.id_projet, permission="planning")
    new_phase = Phase(**phase_data.model_dump())
    db.add(new_phase)
    db.commit()
    db.refresh(new_phase)
    return new_phase

@router.get("/{phase_id}", response_model=PhaseResponse)
def get_phase_by_id(
    phase_id: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Récupère les détails d'une phase par son ID."""
    phase = db.query(Phase).filter(Phase.id_phase == phase_id).first()
    if not phase:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Phase non trouvée.")
    get_accessible_resource(db, current_user, phase)
    return phase

@router.put("/{phase_id}", response_model=PhaseResponse)
def update_phase(
    phase_id: int, phase_data: PhaseUpdate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Met à jour les détails d'une phase."""
    phase = db.query(Phase).filter(Phase.id_phase == phase_id).first()
    if not phase:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Phase non trouvée.")
    get_accessible_resource(db, current_user, phase, permission="planning")

    update_data = phase_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(phase, field, value)

    db.commit()
    db.refresh(phase)
    return phase

@router.delete("/{phase_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_phase(
    phase_id: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Supprime une phase."""
    phase = db.query(Phase).filter(Phase.id_phase == phase_id).first()
    if not phase:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Phase non trouvée.")
    get_accessible_resource(db, current_user, phase, permission="planning")

    db.delete(phase)
    db.commit()
    return None
