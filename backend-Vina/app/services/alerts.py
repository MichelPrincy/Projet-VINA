"""Règles déterministes, dates textuelles interprétées sans modifier leur stockage."""
from datetime import date, datetime, timezone
import json
import logging
from pathlib import Path
from sqlalchemy.exc import IntegrityError
from app.models import Projet, Phase, Tache, Jalon, Indicateur, Risque, Alerte
from app.core.database import SessionLocal

RULES = json.loads((Path(__file__).parents[1] / "core/alert_rules.json").read_text())
logger = logging.getLogger(__name__)


def parse_date(text):
    if not text:
        return None
    try:
        return datetime.fromisoformat(text.replace("Z", "+00:00")).date()
    except (ValueError, AttributeError):
        for fmt in ("%d/%m/%Y", "%d-%m-%Y", "%Y/%m/%d"):
            try:
                return datetime.strptime(text, fmt).date()
            except (ValueError, TypeError):
                pass
    return None


def evaluate(db, project_id, today=None):
    today = today or datetime.now(timezone.utc).date()
    events = []

    def emit(rule, entity, severity, details):
        events.append({"type_alerte": rule, "entity_key": entity, "severity": severity,
                       "regle_declenchante": RULES["version"] + ":" + rule,
                       "details": details})

    def deadline(entity, raw):
        parsed = parse_date(raw)
        if raw and parsed is None:
            emit("date_non_interpretable", entity, "orange", {"date": raw, "message": "Date textuelle à préciser pour le calcul des retards."})
        elif parsed and parsed < today:
            days = (today - parsed).days
            emit("echeance_depassee", entity, "rouge" if days >= RULES["late_red_days"] else "orange",
                 {"date": raw, "jours_retard": days})

    for task in db.query(Tache).filter(Tache.id_projet == project_id, Tache.statut != "termine"):
        deadline(f"tache:{task.id_tache}", task.due_date or task.date_fin)
    for milestone in db.query(Jalon).join(Phase).filter(Phase.id_projet == project_id):
        if milestone.statut != "Atteint":
            deadline(f"jalon:{milestone.id_jalon}", milestone.date_echeance)
    for indicator in db.query(Indicateur).filter(Indicateur.id_projet == project_id):
        target_date = parse_date(indicator.date_cible)
        if indicator.date_cible and target_date is None:
            emit("date_non_interpretable", f"indicateur:{indicator.id_indicateur}", "orange", {"date": indicator.date_cible})
        current = indicator.valeur_actuelle
        delta = indicator.valeur_cible - indicator.valeur_reference
        missed = current is None or (current < indicator.valeur_cible if delta >= 0 else current > indicator.valeur_cible)
        if target_date and target_date < today and missed:
            emit("indicateur_sous_cible", f"indicateur:{indicator.id_indicateur}", "orange",
                 {"cible": indicator.valeur_cible, "realise": current, "date_cible": indicator.date_cible})
    for risk in db.query(Risque).filter(Risque.id_projet == project_id, Risque.statut != "Clôturé"):
        score = RULES["probability"].get(risk.probabilite, 2) * RULES["impact"].get(risk.impact, 2)
        if score >= RULES["critical_risk_score"] or risk.escalade:
            emit("risque_critique", f"risque:{risk.id_risque}", "rouge",
                 {"criticite": score, "escalade": risk.escalade})
    return {"id_projet": project_id, "sante": "rouge" if any(e["severity"] == "rouge" for e in events)
            else "orange" if events else "vert", "rule_version": RULES["version"],
            "calculated_at": today.isoformat(), "events": events,
            "limites": ["Budget consommé et trajectoire périodique non disponibles : aucune alerte financière inventée."]}


def refresh(db, project_id):
    result = evaluate(db, project_id)
    existing = {(a.type_alerte, a.entity_key): a for a in db.query(Alerte).filter(
        Alerte.id_projet == project_id, Alerte.entity_key.is_not(None)).all()}
    seen = set()
    for event in result["events"]:
        key = (event["type_alerte"], event["entity_key"])
        seen.add(key)
        alert = existing.get(key)
        if alert is None:
            alert = Alerte(id_projet=project_id, date_declenchement=datetime.now(timezone.utc).isoformat(), statut="non_lue")
            db.add(alert)
        elif not alert.active:
            alert.statut = "non_lue"
            alert.date_declenchement = datetime.now(timezone.utc).isoformat()
        for name, value in event.items():
            setattr(alert, name, value)
        alert.active = True
    for key, alert in existing.items():
        if key not in seen:
            alert.active = False
            alert.statut = "resolue"
    try:
        db.commit()
    except IntegrityError:
        # Deux scans concurrents : la contrainte évite le doublon ; le suivant synchronisera.
        db.rollback()
    return result


def scan_all():
    with SessionLocal() as db:
        for project_id, in db.query(Projet.id_projet).all():
            refresh(db, project_id)
