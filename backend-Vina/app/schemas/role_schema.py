# app/schemas/role_schema.py
from pydantic import BaseModel, ConfigDict
from typing import Optional, List
from app.schemas.user_schema import UserResponse

class CouleurBase(BaseModel):
    valeur: str

class CouleurResponse(CouleurBase):
    id_couleur: int
    model_config = ConfigDict(from_attributes=True)

class RoleBase(BaseModel):
    nom_role: str
    id_couleur: Optional[int] = None

class RoleCreate(RoleBase):
    id_projet: int
    id_utilisateurs: List[int] = []  # Liste des IDs des membres assignés au rôle

class RoleUpdate(BaseModel):
    nom_role: Optional[str] = None
    id_couleur: Optional[int] = None
    id_utilisateurs: Optional[List[int]] = None

class RoleResponse(RoleBase):
    id_role: int
    id_projet: int
    couleur: Optional[CouleurResponse] = None
    membres: List[UserResponse] = []

    model_config = ConfigDict(from_attributes=True)