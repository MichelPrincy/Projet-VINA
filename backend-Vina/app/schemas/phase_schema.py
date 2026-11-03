# app/schemas/phase_schema.py
from pydantic import BaseModel, ConfigDict
from typing import Optional, Literal

StatutPhase = Literal["À venir", "En cours", "Terminée"]

class PhaseBase(BaseModel):
    nom_phase: str
    date_debut: Optional[str] = None
    date_fin: Optional[str] = None
    statut: StatutPhase = "À venir"

class PhaseCreate(PhaseBase):
    id_projet: int

class PhaseUpdate(BaseModel):
    nom_phase: Optional[str] = None
    date_debut: Optional[str] = None
    date_fin: Optional[str] = None
    statut: Optional[StatutPhase] = None

class PhaseResponse(PhaseBase):
    id_phase: int
    id_projet: int

    model_config = ConfigDict(from_attributes=True)