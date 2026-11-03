# app/api/endpoints/evaluations.py
from statistics import mean
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from app.core.database import get_db
from app.api.deps import get_current_user
from app.api.access import get_accessible_project
from app.models.user import Utilisateur
from app.models.evaluation import (
    Evaluation, EvaluationCritere, Recommandation, Indicateur, IndicateurValeur, Risque
)
from app.schemas.evaluation_schema import (
    EvaluationCreate, EvaluationUpdate, EvaluationResponse, CritereIn,
    RecommandationCreate, RecommandationUpdate, RecommandationResponse,
    IndicateurCreate, IndicateurUpdate, IndicateurResponse, ValeurCreate, ValeurResponse,
    RisqueCreate, RisqueUpdate, RisqueResponse
)

router = APIRouter(prefix="/evaluations", tags=["Évaluations, KPIs & Risques"])

# Les six critères OCDE-CAD : une évaluation ne peut être validée que si tous sont notés et argumentés.
CRITERES_OCDE = ("Pertinence", "Cohérence", "Efficacité", "Efficience", "Impact", "Durabilité")

# Machines à états (CDC 6.2)
EVALUATION_TRANSITIONS = {
    "Brouillon": {"Brouillon", "Validé", "Archivé"},
    "Validé": {"Validé", "Archivé"},
    "Archivé": {"Archivé"},
}
RECOMMANDATION_TRANSITIONS = {
    "Ouverte": {"Ouverte", "En cours"},
    "En cours": {"En cours", "Clôturée"},
    "Clôturée": {"Clôturée"},
}


def _get_or_404(db: Session, model, pk_column, pk_value: int, message: str):
    obj = db.query(model).filter(pk_column == pk_value).first()
    if not obj:
        raise HTTPException(status_code=404, detail=message)
    return obj


def _check_user_exists(db: Session, user_id: int | None, message: str):
    if user_id is not None and not db.query(Utilisateur).filter(Utilisateur.id_utilisateur == user_id).first():
        raise HTTPException(status_code=400, detail=message)


def _apply_update(obj, data: dict):
    for field, value in data.items():
        setattr(obj, field, value)


# ------------------------------------------------------------------
# ENDPOINTS ÉVALUATIONS DE PROJET (grille OCDE-CAD)
# ------------------------------------------------------------------

def _check_criteres(criteres: List[CritereIn]):
    names = [c.critere for c in criteres]
    if len(set(names)) != len(names):
        raise HTTPException(status_code=400, detail="Un critère ne peut être noté qu'une seule fois.")

def _require_complete(names):
    missing = [c for c in CRITERES_OCDE if c not in names]
    if missing:
        raise HTTPException(
            status_code=400,
            detail=f"Évaluation incomplète : critères manquants : {', '.join(missing)}.",
        )

def _score_global(criteres) -> float | None:
    return round(mean(c.score for c in criteres), 2) if criteres else None


@router.get("/project/{project_id}", response_model=List[EvaluationResponse])
def get_evaluations_by_project(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Récupère toutes les évaluations d'un projet (la plus récente d'abord)."""
    get_accessible_project(db, current_user, project_id)
    return (
        db.query(Evaluation)
        .filter(Evaluation.id_projet == project_id)
        .order_by(Evaluation.id_evaluation.desc())
        .all()
    )

@router.post("/", response_model=EvaluationResponse, status_code=status.HTTP_201_CREATED)
def create_evaluation(
    eval_data: EvaluationCreate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Crée une évaluation ; l'évaluateur est l'utilisateur connecté, le score global est calculé."""
    get_accessible_project(db, current_user, eval_data.id_projet, permission="admin")
    _check_criteres(eval_data.criteres)
    if eval_data.statut == "Validé":
        _require_complete([c.critere for c in eval_data.criteres])
    if eval_data.statut == "Archivé":
        raise HTTPException(status_code=400, detail="Une évaluation ne peut pas être créée directement archivée.")

    new_eval = Evaluation(
        id_projet=eval_data.id_projet,
        id_evaluateur=current_user.id_utilisateur,
        commentaires=eval_data.commentaires,
        statut=eval_data.statut,
        type_evaluation=eval_data.type_evaluation,
    )
    new_eval.criteres = [EvaluationCritere(**c.model_dump()) for c in eval_data.criteres]
    new_eval.score_global = _score_global(new_eval.criteres)

    db.add(new_eval)
    db.commit()
    db.refresh(new_eval)
    return new_eval

@router.put("/{evaluation_id}", response_model=EvaluationResponse)
def update_evaluation(
    evaluation_id: int,
    eval_data: EvaluationUpdate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Modifie une évaluation en brouillon, ou fait avancer son statut (Brouillon -> Validé -> Archivé)."""
    evaluation = _get_or_404(db, Evaluation, Evaluation.id_evaluation, evaluation_id, "Évaluation non trouvée.")
    get_accessible_project(db, current_user, evaluation.id_projet, permission="admin")

    data = eval_data.model_dump(exclude_unset=True)
    new_status = data.get("statut", evaluation.statut)

    if new_status not in EVALUATION_TRANSITIONS.get(evaluation.statut, {evaluation.statut}):
        raise HTTPException(
            status_code=400,
            detail=f"Passage impossible de « {evaluation.statut} » à « {new_status} ».",
        )

    content_changed = bool({"commentaires", "type_evaluation", "criteres"} & data.keys())
    if evaluation.statut != "Brouillon" and content_changed:
        raise HTTPException(
            status_code=400,
            detail="Une évaluation validée ou archivée n'est plus modifiable (créez une nouvelle évaluation).",
        )

    if eval_data.criteres is not None:
        _check_criteres(eval_data.criteres)
        # Réutiliser les lignes existantes : une réinsertion avant la suppression
        # de l'ancienne ligne violerait UNIQUE(id_evaluation, critere) au flush.
        existing = {critere.critere: critere for critere in evaluation.criteres}
        updated = []
        for incoming in eval_data.criteres:
            critere = existing.get(incoming.critere)
            if critere is None:
                critere = EvaluationCritere(**incoming.model_dump())
            else:
                critere.score = incoming.score
                critere.argumentaire = incoming.argumentaire
            updated.append(critere)
        # Les critères omis sont retirés via la cascade delete-orphan.
        evaluation.criteres = updated
    for field in ("commentaires", "type_evaluation"):
        if field in data:
            setattr(evaluation, field, data[field])

    if new_status == "Validé" and evaluation.statut != "Validé":
        _require_complete([c.critere for c in evaluation.criteres])

    evaluation.statut = new_status
    evaluation.score_global = _score_global(evaluation.criteres)

    db.commit()
    db.refresh(evaluation)
    return evaluation

@router.delete("/{evaluation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_evaluation(
    evaluation_id: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Supprime une évaluation en brouillon (une évaluation validée s'archive, elle ne se supprime pas)."""
    evaluation = _get_or_404(db, Evaluation, Evaluation.id_evaluation, evaluation_id, "Évaluation non trouvée.")
    get_accessible_project(db, current_user, evaluation.id_projet, permission="admin")
    if evaluation.statut != "Brouillon":
        raise HTTPException(
            status_code=400,
            detail="Seule une évaluation en brouillon peut être supprimée : archivez-la sinon.",
        )
    db.delete(evaluation)
    db.commit()
    return None

# ------------------------------------------------------------------
# ENDPOINTS RECOMMANDATIONS (suivies jusqu'à clôture)
# ------------------------------------------------------------------

@router.post(
    "/{evaluation_id}/recommandations",
    response_model=RecommandationResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_recommandation(
    evaluation_id: int,
    data: RecommandationCreate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Ajoute une recommandation (statut initial : Ouverte) à une évaluation non archivée."""
    evaluation = _get_or_404(db, Evaluation, Evaluation.id_evaluation, evaluation_id, "Évaluation non trouvée.")
    get_accessible_project(db, current_user, evaluation.id_projet, permission="admin")
    if evaluation.statut == "Archivé":
        raise HTTPException(status_code=400, detail="Cette évaluation est archivée.")
    _check_user_exists(db, data.id_responsable, "Responsable introuvable.")

    reco = Recommandation(id_evaluation=evaluation_id, statut="Ouverte", **data.model_dump())
    db.add(reco)
    db.commit()
    db.refresh(reco)
    return reco

@router.put("/recommandations/{recommandation_id}", response_model=RecommandationResponse)
def update_recommandation(
    recommandation_id: int,
    data: RecommandationUpdate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Modifie une recommandation ou fait avancer son statut (Ouverte -> En cours -> Clôturée)."""
    reco = _get_or_404(
        db, Recommandation, Recommandation.id_recommandation, recommandation_id, "Recommandation non trouvée."
    )
    evaluation = _get_or_404(db, Evaluation, Evaluation.id_evaluation, reco.id_evaluation, "Évaluation non trouvée.")
    get_accessible_project(db, current_user, evaluation.id_projet, permission="admin")

    update_data = data.model_dump(exclude_unset=True)
    new_status = update_data.get("statut", reco.statut)
    if new_status not in RECOMMANDATION_TRANSITIONS.get(reco.statut, {reco.statut}):
        raise HTTPException(
            status_code=400,
            detail=f"Passage impossible de « {reco.statut} » à « {new_status} » (Ouverte -> En cours -> Clôturée).",
        )
    if "id_responsable" in update_data:
        _check_user_exists(db, update_data["id_responsable"], "Responsable introuvable.")

    _apply_update(reco, update_data)
    db.commit()
    db.refresh(reco)
    return reco

@router.delete("/recommandations/{recommandation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_recommandation(
    recommandation_id: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Supprime une recommandation non clôturée."""
    reco = _get_or_404(
        db, Recommandation, Recommandation.id_recommandation, recommandation_id, "Recommandation non trouvée."
    )
    evaluation = _get_or_404(db, Evaluation, Evaluation.id_evaluation, reco.id_evaluation, "Évaluation non trouvée.")
    get_accessible_project(db, current_user, evaluation.id_projet, permission="admin")
    if reco.statut == "Clôturée":
        raise HTTPException(status_code=400, detail="Une recommandation clôturée ne peut pas être supprimée.")
    db.delete(reco)
    db.commit()
    return None

# ------------------------------------------------------------------
# ENDPOINTS INDICATEURS (KPIs)
# ------------------------------------------------------------------

@router.get("/indicateurs/project/{project_id}", response_model=List[IndicateurResponse])
def get_indicateurs_by_project(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Récupère les indicateurs de performance (KPIs) d'un projet."""
    get_accessible_project(db, current_user, project_id)
    return db.query(Indicateur).filter(Indicateur.id_projet == project_id).order_by(Indicateur.id_indicateur).all()

@router.post("/indicateurs", response_model=IndicateurResponse, status_code=status.HTTP_201_CREATED)
def create_indicateur(
    ind_data: IndicateurCreate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Crée un indicateur : la valeur actuelle démarre à la valeur de référence."""
    get_accessible_project(db, current_user, ind_data.id_projet, permission="admin")
    new_ind = Indicateur(**ind_data.model_dump(), valeur_actuelle=ind_data.valeur_reference)
    db.add(new_ind)
    db.commit()
    db.refresh(new_ind)
    return new_ind

@router.put("/indicateurs/{indicateur_id}", response_model=IndicateurResponse)
def update_indicateur(
    indicateur_id: int,
    ind_data: IndicateurUpdate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Modifie la définition d'un indicateur (nom, référence, cible, source...). Les valeurs se saisissent via /valeurs."""
    indicateur = _get_or_404(db, Indicateur, Indicateur.id_indicateur, indicateur_id, "Indicateur non trouvé.")
    get_accessible_project(db, current_user, indicateur.id_projet, permission="admin")
    _apply_update(indicateur, ind_data.model_dump(exclude_unset=True))
    db.commit()
    db.refresh(indicateur)
    return indicateur

@router.delete("/indicateurs/{indicateur_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_indicateur(
    indicateur_id: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Supprime un indicateur et son journal de saisies."""
    indicateur = _get_or_404(db, Indicateur, Indicateur.id_indicateur, indicateur_id, "Indicateur non trouvé.")
    get_accessible_project(db, current_user, indicateur.id_projet, permission="admin")
    db.delete(indicateur)
    db.commit()
    return None

@router.post(
    "/indicateurs/{indicateur_id}/valeurs",
    response_model=ValeurResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_valeur(
    indicateur_id: int,
    data: ValeurCreate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Saisit une nouvelle valeur (append-only) : une correction crée une nouvelle ligne tracée, rien n'est écrasé."""
    indicateur = _get_or_404(db, Indicateur, Indicateur.id_indicateur, indicateur_id, "Indicateur non trouvé.")
    get_accessible_project(db, current_user, indicateur.id_projet, permission="admin")

    valeur = IndicateurValeur(
        id_indicateur=indicateur_id,
        valeur=data.valeur,
        commentaire=data.commentaire,
        id_utilisateur=current_user.id_utilisateur,
    )
    db.add(valeur)
    indicateur.valeur_actuelle = data.valeur
    db.commit()
    db.refresh(valeur)
    return valeur

@router.get("/indicateurs/{indicateur_id}/valeurs", response_model=List[ValeurResponse])
def get_valeurs(
    indicateur_id: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Journal des saisies d'un indicateur (la plus récente d'abord)."""
    indicateur = _get_or_404(db, Indicateur, Indicateur.id_indicateur, indicateur_id, "Indicateur non trouvé.")
    get_accessible_project(db, current_user, indicateur.id_projet)
    return (
        db.query(IndicateurValeur)
        .filter(IndicateurValeur.id_indicateur == indicateur_id)
        .order_by(IndicateurValeur.id_valeur.desc())
        .all()
    )

# ------------------------------------------------------------------
# ENDPOINTS RISQUES ET PROBLÈMES
# ------------------------------------------------------------------

@router.get("/risques/project/{project_id}", response_model=List[RisqueResponse])
def get_risques_by_project(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Récupère le registre des risques et problèmes d'un projet."""
    get_accessible_project(db, current_user, project_id)
    return db.query(Risque).filter(Risque.id_projet == project_id).order_by(Risque.id_risque).all()

@router.post("/risques", response_model=RisqueResponse, status_code=status.HTTP_201_CREATED)
def create_risque(
    risque_data: RisqueCreate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Enregistre un nouveau risque ou problème."""
    get_accessible_project(db, current_user, risque_data.id_projet, permission="admin")
    _check_user_exists(db, risque_data.id_proprietaire, "Propriétaire introuvable.")
    new_risque = Risque(**risque_data.model_dump())
    db.add(new_risque)
    db.commit()
    db.refresh(new_risque)
    return new_risque

@router.put("/risques/{risque_id}", response_model=RisqueResponse)
def update_risque(
    risque_id: int,
    risque_data: RisqueUpdate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Met à jour un risque (impact, statut, plan de mitigation, propriétaire, escalade)."""
    risque = _get_or_404(db, Risque, Risque.id_risque, risque_id, "Risque non trouvé.")
    get_accessible_project(db, current_user, risque.id_projet, permission="admin")

    update_data = risque_data.model_dump(exclude_unset=True)
    if "id_proprietaire" in update_data:
        _check_user_exists(db, update_data["id_proprietaire"], "Propriétaire introuvable.")
    _apply_update(risque, update_data)
    db.commit()
    db.refresh(risque)
    return risque

@router.delete("/risques/{risque_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_risque(
    risque_id: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Supprime un risque de la base."""
    risque = _get_or_404(db, Risque, Risque.id_risque, risque_id, "Risque non trouvé.")
    get_accessible_project(db, current_user, risque.id_projet, permission="admin")
    db.delete(risque)
    db.commit()
    return None
