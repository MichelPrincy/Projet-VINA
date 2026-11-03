# app/schemas/framework_schema.py
from pydantic import BaseModel, ConfigDict
from typing import Optional, List, Literal


# ------------------------------------------------------------------
# MATRICE DU CADRE LOGIQUE (champs communs aux 4 niveaux)
# ------------------------------------------------------------------
class MatriceFields(BaseModel):
    indicateurs: Optional[str] = None           # Indicateurs objectivement vérifiables
    source_verification: Optional[str] = None   # Sources de vérification
    hypotheses: Optional[str] = None            # Hypothèses / risques


# ------------------------------------------------------------------
# ACTIVITÉS
# ------------------------------------------------------------------
class ActiviteBase(MatriceFields):
    libelle: str

class ActiviteCreate(ActiviteBase):
    id_resultat: int

class ActiviteUpdate(MatriceFields):
    libelle: Optional[str] = None

class ActiviteResponse(ActiviteBase):
    id_activite: int
    id_resultat: int

    model_config = ConfigDict(from_attributes=True)


# ------------------------------------------------------------------
# RÉSULTATS
# ------------------------------------------------------------------
class ResultatBase(MatriceFields):
    libelle: str

class ResultatCreate(ResultatBase):
    id_objectif_specifique: int

class ResultatUpdate(MatriceFields):
    libelle: Optional[str] = None

class ResultatResponse(ResultatBase):
    id_resultat: int
    id_objectif_specifique: int
    activites: List[ActiviteResponse] = []

    model_config = ConfigDict(from_attributes=True)


# ------------------------------------------------------------------
# OBJECTIFS SPÉCIFIQUES
# ------------------------------------------------------------------
class ObjectifSpecifiqueBase(MatriceFields):
    libelle: str

class ObjectifSpecifiqueCreate(ObjectifSpecifiqueBase):
    id_cadre_logique: int

class ObjectifSpecifiqueUpdate(MatriceFields):
    libelle: Optional[str] = None

class ObjectifSpecifiqueResponse(ObjectifSpecifiqueBase):
    id_objectif_specifique: int
    id_cadre_logique: int
    resultats: List[ResultatResponse] = []

    model_config = ConfigDict(from_attributes=True)


# ------------------------------------------------------------------
# CADRE LOGIQUE
# ------------------------------------------------------------------
class CadreLogiqueBase(MatriceFields):
    objectif_general: str

class CadreLogiqueCreate(CadreLogiqueBase):
    id_projet: int

class CadreLogiqueUpdate(MatriceFields):
    objectif_general: Optional[str] = None

class CadreLogiqueResponse(CadreLogiqueBase):
    id_cadre_logique: int
    id_projet: int
    objectifs_specifiques: List[ObjectifSpecifiqueResponse] = []

    model_config = ConfigDict(from_attributes=True)


# ------------------------------------------------------------------
# LIVRABLES
# ------------------------------------------------------------------
LivrableStatut = Literal["À faire", "En cours", "Livré"]

class LivrableCreate(BaseModel):
    nom_livrable: str
    statut: LivrableStatut = "En cours"
    id_jalon: Optional[int] = None  # facultatif : l'id du jalon est pris dans l'URL

class LivrableUpdate(BaseModel):
    nom_livrable: Optional[str] = None
    statut: Optional[LivrableStatut] = None

class LivrableResponse(BaseModel):
    id_livrable: int
    id_jalon: int
    nom_livrable: str
    statut: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


# ------------------------------------------------------------------
# JALONS
# ------------------------------------------------------------------
JalonStatut = Literal["À venir", "Atteint", "En retard"]

class JalonCreate(BaseModel):
    id_phase: int
    nom_jalon: str
    date_echeance: Optional[str] = None
    statut: JalonStatut = "À venir"

class JalonUpdate(BaseModel):
    id_phase: Optional[int] = None
    nom_jalon: Optional[str] = None
    date_echeance: Optional[str] = None
    statut: Optional[JalonStatut] = None

class JalonResponse(BaseModel):
    id_jalon: int
    id_phase: int
    nom_jalon: str
    date_echeance: Optional[str] = None
    statut: Optional[str] = None
    livrables: List[LivrableResponse] = []

    model_config = ConfigDict(from_attributes=True)
