# app/api/endpoints/framework.py
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from app.models.user import Utilisateur
from app.core.database import get_db
from app.api.deps import get_current_user
from app.api.access import get_accessible_project, get_accessible_resource
from app.models.phase import Phase
from app.models.framework import (
    CadreLogique, ObjectifSpecifique, Resultat, Activite, Jalon, Livrable
)
from app.schemas.framework_schema import (
    CadreLogiqueCreate, CadreLogiqueUpdate, CadreLogiqueResponse,
    ObjectifSpecifiqueCreate, ObjectifSpecifiqueUpdate, ObjectifSpecifiqueResponse,
    ResultatCreate, ResultatUpdate, ResultatResponse,
    ActiviteCreate, ActiviteUpdate, ActiviteResponse,
    JalonCreate, JalonUpdate, JalonResponse,
    LivrableCreate, LivrableUpdate, LivrableResponse
)

router = APIRouter(prefix="/framework", tags=["Cadre Logique & Jalons"])


def _get_or_404(db: Session, model, pk_column, pk_value: int, message: str, current_user: Utilisateur, *, permission: str = "read"):
    """Retourne l'enregistrement demandé ou lève une erreur 404."""
    obj = db.query(model).filter(pk_column == pk_value).first()
    if not obj:
        raise HTTPException(status_code=404, detail=message)
    get_accessible_resource(db, current_user, obj, permission=permission)
    return obj


def _apply_update(obj, data: dict, required_text: tuple = ()):
    """Applique une mise à jour partielle ; les champs texte obligatoires ne peuvent pas être vidés."""
    for field in required_text:
        if field in data and not (data[field] or "").strip():
            raise HTTPException(status_code=400, detail="Le libellé ne peut pas être vide.")
    for field, value in data.items():
        setattr(obj, field, value)


# ------------------------------------------------------------------
# CADRE LOGIQUE (niveau 1 : objectif général)
# ------------------------------------------------------------------

@router.get("/cadre-logique/projet/{project_id}", response_model=CadreLogiqueResponse)
def get_cadre_logique_by_project(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Récupère le cadre logique complet d'un projet (objectifs, résultats et activités)."""
    get_accessible_project(db, current_user, project_id)
    cadre = db.query(CadreLogique).filter(CadreLogique.id_projet == project_id).first()
    if not cadre:
        raise HTTPException(status_code=404, detail="Cadre logique non trouvé pour ce projet.")
    return cadre

@router.post("/cadre-logique", response_model=CadreLogiqueResponse, status_code=status.HTTP_201_CREATED)
def create_cadre_logique(
    cadre_data: CadreLogiqueCreate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Initialise le cadre logique d'un projet."""
    get_accessible_project(db, current_user, cadre_data.id_projet, permission="admin")
    existing = db.query(CadreLogique).filter(CadreLogique.id_projet == cadre_data.id_projet).first()
    if existing:
        raise HTTPException(status_code=400, detail="Un cadre logique existe déjà pour ce projet.")

    new_cadre = CadreLogique(**cadre_data.model_dump())
    db.add(new_cadre)
    db.commit()
    db.refresh(new_cadre)
    return new_cadre

@router.put("/cadre-logique/{cadre_id}", response_model=CadreLogiqueResponse)
def update_cadre_logique(
    cadre_id: int, cadre_data: CadreLogiqueUpdate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Met à jour l'objectif général et sa ligne de matrice."""
    cadre = _get_or_404(db, CadreLogique, CadreLogique.id_cadre_logique, cadre_id, "Cadre logique non trouvé.", current_user, permission="admin")
    _apply_update(cadre, cadre_data.model_dump(exclude_unset=True), ("objectif_general",))
    db.commit()
    db.refresh(cadre)
    return cadre

# ------------------------------------------------------------------
# OBJECTIFS SPÉCIFIQUES (niveau 2)
# ------------------------------------------------------------------

@router.post("/objectifs-specifiques", response_model=ObjectifSpecifiqueResponse, status_code=status.HTTP_201_CREATED)
def add_objectif_specifique(
    obj_data: ObjectifSpecifiqueCreate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Ajoute un objectif spécifique au cadre logique."""
    _get_or_404(db, CadreLogique, CadreLogique.id_cadre_logique, obj_data.id_cadre_logique, "Cadre logique non trouvé.", current_user, permission="admin")
    new_obj = ObjectifSpecifique(**obj_data.model_dump())
    db.add(new_obj)
    db.commit()
    db.refresh(new_obj)
    return new_obj

@router.put("/objectifs-specifiques/{objectif_id}", response_model=ObjectifSpecifiqueResponse)
def update_objectif_specifique(
    objectif_id: int, obj_data: ObjectifSpecifiqueUpdate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Modifie un objectif spécifique."""
    obj = _get_or_404(db, ObjectifSpecifique, ObjectifSpecifique.id_objectif_specifique, objectif_id, "Objectif spécifique non trouvé.", current_user, permission="admin")
    _apply_update(obj, obj_data.model_dump(exclude_unset=True), ("libelle",))
    db.commit()
    db.refresh(obj)
    return obj

@router.delete("/objectifs-specifiques/{objectif_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_objectif_specifique(
    objectif_id: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Supprime un objectif spécifique avec ses résultats et activités."""
    obj = _get_or_404(db, ObjectifSpecifique, ObjectifSpecifique.id_objectif_specifique, objectif_id, "Objectif spécifique non trouvé.", current_user, permission="admin")
    db.delete(obj)
    db.commit()

# ------------------------------------------------------------------
# RÉSULTATS (niveau 3)
# ------------------------------------------------------------------

@router.post("/resultats", response_model=ResultatResponse, status_code=status.HTTP_201_CREATED)
def add_resultat(
    res_data: ResultatCreate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Ajoute un résultat attendu à un objectif spécifique."""
    _get_or_404(db, ObjectifSpecifique, ObjectifSpecifique.id_objectif_specifique, res_data.id_objectif_specifique, "Objectif spécifique non trouvé.", current_user, permission="admin")
    new_res = Resultat(**res_data.model_dump())
    db.add(new_res)
    db.commit()
    db.refresh(new_res)
    return new_res

@router.put("/resultats/{resultat_id}", response_model=ResultatResponse)
def update_resultat(
    resultat_id: int, res_data: ResultatUpdate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Modifie un résultat attendu."""
    res = _get_or_404(db, Resultat, Resultat.id_resultat, resultat_id, "Résultat non trouvé.", current_user, permission="admin")
    _apply_update(res, res_data.model_dump(exclude_unset=True), ("libelle",))
    db.commit()
    db.refresh(res)
    return res

@router.delete("/resultats/{resultat_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_resultat(
    resultat_id: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Supprime un résultat et ses activités."""
    res = _get_or_404(db, Resultat, Resultat.id_resultat, resultat_id, "Résultat non trouvé.", current_user, permission="admin")
    db.delete(res)
    db.commit()

# ------------------------------------------------------------------
# ACTIVITÉS (niveau 4)
# ------------------------------------------------------------------

@router.post("/activites", response_model=ActiviteResponse, status_code=status.HTTP_201_CREATED)
def add_activite(
    act_data: ActiviteCreate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Ajoute une activité clé à un résultat."""
    _get_or_404(db, Resultat, Resultat.id_resultat, act_data.id_resultat, "Résultat non trouvé.", current_user, permission="admin")
    new_act = Activite(**act_data.model_dump())
    db.add(new_act)
    db.commit()
    db.refresh(new_act)
    return new_act

@router.put("/activites/{activite_id}", response_model=ActiviteResponse)
def update_activite(
    activite_id: int, act_data: ActiviteUpdate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Modifie une activité."""
    act = _get_or_404(db, Activite, Activite.id_activite, activite_id, "Activité non trouvée.", current_user, permission="admin")
    _apply_update(act, act_data.model_dump(exclude_unset=True), ("libelle",))
    db.commit()
    db.refresh(act)
    return act

@router.delete("/activites/{activite_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_activite(
    activite_id: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Supprime une activité."""
    act = _get_or_404(db, Activite, Activite.id_activite, activite_id, "Activité non trouvée.", current_user, permission="admin")
    db.delete(act)
    db.commit()

# ------------------------------------------------------------------
# JALONS
# ------------------------------------------------------------------

@router.get("/jalons/projet/{project_id}", response_model=List[JalonResponse])
def get_jalons_by_project(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Récupère tous les jalons d'un projet (toutes phases confondues), avec leurs livrables."""
    get_accessible_project(db, current_user, project_id)
    return (
        db.query(Jalon)
        .join(Phase, Jalon.id_phase == Phase.id_phase)
        .filter(Phase.id_projet == project_id)
        .order_by(Jalon.id_jalon)
        .all()
    )

@router.get("/jalons/phase/{phase_id}", response_model=List[JalonResponse])
def get_jalons_by_phase(
    phase_id: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Récupère la liste des jalons d'une phase, avec leurs livrables."""
    _get_or_404(db, Phase, Phase.id_phase, phase_id, "Phase non trouvée.", current_user)
    return db.query(Jalon).filter(Jalon.id_phase == phase_id).order_by(Jalon.id_jalon).all()

@router.post("/jalons", response_model=JalonResponse, status_code=status.HTTP_201_CREATED)
def create_jalon(
    jalon_data: JalonCreate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Crée un jalon pour une phase de projet."""
    _get_or_404(db, Phase, Phase.id_phase, jalon_data.id_phase, "Phase non trouvée.", current_user, permission="admin")
    new_jalon = Jalon(**jalon_data.model_dump())
    db.add(new_jalon)
    db.commit()
    db.refresh(new_jalon)
    return new_jalon

@router.put("/jalons/{jalon_id}", response_model=JalonResponse)
def update_jalon(
    jalon_id: int, jalon_data: JalonUpdate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Met à jour les détails d'un jalon (nom, date, statut, phase)."""
    jalon = _get_or_404(db, Jalon, Jalon.id_jalon, jalon_id, "Jalon non trouvé.", current_user, permission="admin")
    update_data = jalon_data.model_dump(exclude_unset=True)
    if update_data.get("id_phase") is not None:
        phase = _get_or_404(db, Phase, Phase.id_phase, update_data["id_phase"], "Phase non trouvée.", current_user, permission="admin")
        if phase.id_projet != get_accessible_resource(db, current_user, jalon, permission="admin").id_projet:
            raise HTTPException(status_code=400, detail="La phase doit appartenir au même projet que le jalon.")
    _apply_update(jalon, update_data, ("nom_jalon",))
    db.commit()
    db.refresh(jalon)
    return jalon

@router.delete("/jalons/{jalon_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_jalon(
    jalon_id: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Supprime un jalon et ses livrables."""
    jalon = _get_or_404(db, Jalon, Jalon.id_jalon, jalon_id, "Jalon non trouvé.", current_user, permission="admin")
    db.delete(jalon)
    db.commit()

# ------------------------------------------------------------------
# LIVRABLES
# ------------------------------------------------------------------

@router.post("/jalons/{jalon_id}/livrables", response_model=LivrableResponse, status_code=status.HTTP_201_CREATED)
def add_livrable(
    jalon_id: int, livrable_data: LivrableCreate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Ajoute un livrable lié à un jalon."""
    _get_or_404(db, Jalon, Jalon.id_jalon, jalon_id, "Jalon parent non trouvé.", current_user, permission="admin")
    new_livrable = Livrable(id_jalon=jalon_id, **livrable_data.model_dump(exclude={"id_jalon"}))
    db.add(new_livrable)
    db.commit()
    db.refresh(new_livrable)
    return new_livrable

@router.put("/livrables/{livrable_id}", response_model=LivrableResponse)
def update_livrable(
    livrable_id: int, livrable_data: LivrableUpdate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Modifie le nom ou le statut d'un livrable."""
    livrable = _get_or_404(db, Livrable, Livrable.id_livrable, livrable_id, "Livrable non trouvé.", current_user, permission="admin")
    _apply_update(livrable, livrable_data.model_dump(exclude_unset=True), ("nom_livrable",))
    db.commit()
    db.refresh(livrable)
    return livrable

@router.delete("/livrables/{livrable_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_livrable(
    livrable_id: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Supprime un livrable."""
    livrable = _get_or_404(db, Livrable, Livrable.id_livrable, livrable_id, "Livrable non trouvé.", current_user, permission="admin")
    db.delete(livrable)
    db.commit()
