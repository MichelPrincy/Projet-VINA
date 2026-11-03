# app/schemas/evaluation_schema.py
from pydantic import BaseModel, ConfigDict, Field, computed_field, field_serializer
from typing import Optional, List, Literal
from datetime import datetime

# Enums alignés
StatutEvaluation = Literal["Brouillon", "Validé", "Archivé"]
TypeEvaluation = Literal["Mi-parcours", "Finale"]
CritereOCDE = Literal["Pertinence", "Cohérence", "Efficacité", "Efficience", "Impact", "Durabilité"]
StatutRecommandation = Literal["Ouverte", "En cours", "Clôturée"]
FrequenceIndicateur = Literal["Hebdomadaire", "Mensuel", "Trimestriel"]
TypeRisque = Literal["Risque", "Problème"]
ImpactRisque = Literal["Bas", "Moyen", "Élevé", "Critique"]
ProbabiliteRisque = Literal["Faible", "Moyenne", "Forte"]
StatutRisque = Literal["Actif", "Sous contrôle", "Clôturé"]


def _utc_iso(value: Optional[datetime]) -> Optional[str]:
    """Les dates sont stockées en UTC sans fuseau : on ajoute Z pour que les clients les lisent correctement."""
    return value.isoformat() + "Z" if value else None


# ------------------------------------------------------------------
# SCHÉMAS ÉVALUATION (grille OCDE-CAD)
# ------------------------------------------------------------------
class CritereIn(BaseModel):
    critere: CritereOCDE
    score: int = Field(ge=1, le=5)
    argumentaire: str = Field(min_length=1)

class CritereOut(BaseModel):
    id_critere: int
    critere: str
    score: int
    argumentaire: str

    model_config = ConfigDict(from_attributes=True)


class RecommandationCreate(BaseModel):
    libelle: str = Field(min_length=1)
    id_responsable: Optional[int] = None
    echeance: Optional[str] = None

class RecommandationUpdate(BaseModel):
    libelle: Optional[str] = Field(default=None, min_length=1)
    id_responsable: Optional[int] = None
    echeance: Optional[str] = None
    statut: Optional[StatutRecommandation] = None

class RecommandationResponse(BaseModel):
    id_recommandation: int
    id_evaluation: int
    libelle: str
    id_responsable: Optional[int] = None
    responsable_nom: Optional[str] = None
    echeance: Optional[str] = None
    statut: str

    model_config = ConfigDict(from_attributes=True)


class EvaluationBase(BaseModel):
    commentaires: Optional[str] = None
    statut: StatutEvaluation = "Brouillon"
    type_evaluation: TypeEvaluation = "Mi-parcours"

class EvaluationCreate(EvaluationBase):
    id_projet: int
    criteres: List[CritereIn] = []   # l'évaluateur est l'utilisateur connecté

class EvaluationUpdate(BaseModel):
    commentaires: Optional[str] = None
    statut: Optional[StatutEvaluation] = None
    type_evaluation: Optional[TypeEvaluation] = None
    criteres: Optional[List[CritereIn]] = None  # remplace toute la liste

class EvaluationResponse(BaseModel):
    id_evaluation: int
    id_projet: int
    id_evaluateur: Optional[int] = None
    evaluateur_nom: Optional[str] = None
    type_evaluation: str
    statut: Optional[str] = None
    commentaires: Optional[str] = None
    score_global: Optional[float] = None   # moyenne des critères, calculée par le serveur
    date_evaluation: Optional[datetime] = None
    criteres: List[CritereOut] = []
    recommandations: List[RecommandationResponse] = []

    model_config = ConfigDict(from_attributes=True)

    @field_serializer("date_evaluation")
    def _serialize_date(self, value: Optional[datetime]) -> Optional[str]:
        return _utc_iso(value)


# ------------------------------------------------------------------
# SCHÉMAS INDICATEUR (KPI)
# ------------------------------------------------------------------
class IndicateurCreate(BaseModel):
    id_projet: int
    nom_indicateur: str = Field(min_length=1)
    valeur_reference: float = 0.0      # baseline
    valeur_cible: float
    date_cible: Optional[str] = None
    unite: Optional[str] = None
    frequence: FrequenceIndicateur = "Mensuel"
    source_verification: Optional[str] = None

class IndicateurUpdate(BaseModel):
    """La valeur actuelle n'est pas modifiable ici : elle vient du journal des saisies (POST .../valeurs)."""
    nom_indicateur: Optional[str] = Field(default=None, min_length=1)
    valeur_reference: Optional[float] = None
    valeur_cible: Optional[float] = None
    date_cible: Optional[str] = None
    unite: Optional[str] = None
    frequence: Optional[FrequenceIndicateur] = None
    source_verification: Optional[str] = None

class IndicateurResponse(BaseModel):
    id_indicateur: int
    id_projet: int
    nom_indicateur: str
    valeur_reference: float
    valeur_cible: float
    valeur_actuelle: Optional[float] = 0.0
    date_cible: Optional[str] = None
    unite: Optional[str] = None
    frequence: Optional[str] = None
    source_verification: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

    @computed_field
    @property
    def progression(self) -> float:
        """Atteinte de la cible en % : (actuelle - référence) / (cible - référence), bornée à 0-100."""
        reference, cible = self.valeur_reference, self.valeur_cible
        actuelle = self.valeur_actuelle if self.valeur_actuelle is not None else reference
        if cible == reference:
            return 100.0 if actuelle >= cible else 0.0
        pourcentage = (actuelle - reference) / (cible - reference) * 100
        return round(max(0.0, min(100.0, pourcentage)), 1)


class ValeurCreate(BaseModel):
    valeur: float
    commentaire: Optional[str] = None

class ValeurResponse(BaseModel):
    id_valeur: int
    id_indicateur: int
    valeur: float
    date_saisie: Optional[datetime] = None
    id_utilisateur: Optional[int] = None
    auteur_nom: Optional[str] = None
    commentaire: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

    @field_serializer("date_saisie")
    def _serialize_date(self, value: Optional[datetime]) -> Optional[str]:
        return _utc_iso(value)


# ------------------------------------------------------------------
# SCHÉMAS RISQUE
# ------------------------------------------------------------------
_PROBABILITE_POINTS = {"Faible": 1, "Moyenne": 2, "Forte": 3}
_IMPACT_POINTS = {"Bas": 1, "Moyen": 2, "Élevé": 3, "Critique": 4}


class RisqueBase(BaseModel):
    type_item: TypeRisque = "Risque"
    intitule: str = Field(min_length=1)
    description: Optional[str] = None
    impact: ImpactRisque = "Moyen"
    probabilite: ProbabiliteRisque = "Moyenne"
    plan_mitigation: Optional[str] = None
    statut: StatutRisque = "Actif"
    id_proprietaire: Optional[int] = None
    escalade: bool = False

class RisqueCreate(RisqueBase):
    id_projet: int

class RisqueUpdate(BaseModel):
    type_item: Optional[TypeRisque] = None
    intitule: Optional[str] = Field(default=None, min_length=1)
    description: Optional[str] = None
    impact: Optional[ImpactRisque] = None
    probabilite: Optional[ProbabiliteRisque] = None
    plan_mitigation: Optional[str] = None
    statut: Optional[StatutRisque] = None
    id_proprietaire: Optional[int] = None
    escalade: Optional[bool] = None

class RisqueResponse(BaseModel):
    id_risque: int
    id_projet: int
    type_item: str
    intitule: str
    description: Optional[str] = None
    impact: Optional[str] = None
    probabilite: Optional[str] = None
    plan_mitigation: Optional[str] = None
    statut: Optional[str] = None
    id_proprietaire: Optional[int] = None
    proprietaire_nom: Optional[str] = None
    escalade: bool = False

    model_config = ConfigDict(from_attributes=True)

    @computed_field
    @property
    def criticite_score(self) -> int:
        """Criticité = probabilité (1-3) x impact (1-4)."""
        return _PROBABILITE_POINTS.get(self.probabilite or "", 2) * _IMPACT_POINTS.get(self.impact or "", 2)

    @computed_field
    @property
    def criticite_niveau(self) -> str:
        score = self.criticite_score
        if score >= 9:
            return "Critique"
        if score >= 6:
            return "Élevé"
        if score >= 3:
            return "Moyen"
        return "Faible"
