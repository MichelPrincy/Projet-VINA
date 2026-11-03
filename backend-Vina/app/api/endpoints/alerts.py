from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.api.access import get_accessible_project
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models import Alerte, Utilisateur
from app.services.alerts import evaluate, refresh

router = APIRouter(prefix="/alerts", tags=["Santé projet & alertes"])


@router.get("/projects/{project_id}/health")
def health(project_id: int, db: Session = Depends(get_db), user: Utilisateur = Depends(get_current_user)):
    get_accessible_project(db, user, project_id)
    return evaluate(db, project_id)


@router.post("/projects/{project_id}/refresh")
def refresh_alerts(project_id: int, db: Session = Depends(get_db), user: Utilisateur = Depends(get_current_user)):
    get_accessible_project(db, user, project_id, permission="admin")
    return refresh(db, project_id)


@router.get("/projects/{project_id}")
def list_alerts(project_id: int, active: bool = True, db: Session = Depends(get_db),
                user: Utilisateur = Depends(get_current_user)):
    get_accessible_project(db, user, project_id)
    # Lecture sans effet de bord ; le planificateur ou POST /refresh actualise les alertes.
    rows = db.query(Alerte).filter_by(id_projet=project_id, active=active).order_by(Alerte.id_alerte.desc()).all()
    return [{c.name: getattr(row, c.name) for c in Alerte.__table__.columns} for row in rows]


@router.post("/{alert_id}/acknowledge")
def acknowledge(alert_id: int, db: Session = Depends(get_db), user: Utilisateur = Depends(get_current_user)):
    alert = db.get(Alerte, alert_id)
    if alert is None:
        raise HTTPException(404, "Alerte introuvable.")
    get_accessible_project(db, user, alert.id_projet, permission="admin")
    alert.statut = "traitee" if alert.active else "resolue"
    db.commit()
    return {"id_alerte": alert.id_alerte, "statut": alert.statut}
