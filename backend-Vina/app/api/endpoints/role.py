# app/routers/role_router.py
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from app.core.database import get_db
from app.api.deps import get_current_user
from app.api.access import get_accessible_project, get_accessible_resource
from app.models.role import Role
from app.models.user import Utilisateur
from app.schemas.role_schema import RoleCreate, RoleResponse, RoleUpdate

router = APIRouter(prefix="/roles", tags=["Roles"])

@router.post("/", response_model=RoleResponse, status_code=status.HTTP_201_CREATED)
def create_role(
    role_in: RoleCreate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    get_accessible_project(db, current_user, role_in.id_projet, permission="admin")
    # 1. Instancier le rôle
    db_role = Role(
        nom_role=role_in.nom_role,
        id_projet=role_in.id_projet,
        id_couleur=role_in.id_couleur
    )
    
    # 2. Associer les membres sélectionnés
    if role_in.id_utilisateurs:
        membres = db.query(Utilisateur).filter(Utilisateur.id_utilisateur.in_(role_in.id_utilisateurs)).all()
        db_role.membres = membres

    db.add(db_role)
    db.commit()
    db.refresh(db_role)
    return db_role

@router.get("/projet/{id_projet}", response_model=List[RoleResponse])
def get_roles_by_projet(
    id_projet: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    get_accessible_project(db, current_user, id_projet)
    return db.query(Role).filter(Role.id_projet == id_projet).all()

@router.put("/{id_role}", response_model=RoleResponse)
def update_role(
    id_role: int, role_in: RoleUpdate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    db_role = db.query(Role).filter(Role.id_role == id_role).first()
    if not db_role:
        raise HTTPException(status_code=404, detail="Rôle non trouvé")
    get_accessible_resource(db, current_user, db_role, permission="admin")

    if role_in.nom_role is not None:
        db_role.nom_role = role_in.nom_role
    if role_in.id_couleur is not None:
        db_role.id_couleur = role_in.id_couleur
    if role_in.id_utilisateurs is not None:
        membres = db.query(Utilisateur).filter(Utilisateur.id_utilisateur.in_(role_in.id_utilisateurs)).all()
        db_role.membres = membres

    db.commit()
    db.refresh(db_role)
    return db_role

@router.delete("/{id_role}", status_code=status.HTTP_204_NO_CONTENT)
def delete_role(
    id_role: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    db_role = db.query(Role).filter(Role.id_role == id_role).first()
    if not db_role:
        raise HTTPException(status_code=404, detail="Rôle non trouvé")
    get_accessible_resource(db, current_user, db_role, permission="admin")
    db.delete(db_role)
    db.commit()
