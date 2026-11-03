"""Outil de lecture autorisée : aucune identité ou donnée secrète envoyée au modèle."""
import json
from fastapi import HTTPException
from app.api.access import get_accessible_project
from app.core.config import settings
from app.models import (Phase, Tache, SousTache, CadreLogique, ObjectifSpecifique,
                        Resultat, Activite, Jalon, Livrable, Evaluation, Indicateur, Risque,
                        Role, Couleur, IndicateurValeur)


def build_context(db, user, project_ids):
    sources = {}

    def add(prefix, rows, fields):
        for row in rows:
            key = str(getattr(row, fields[0]))
            sources[f"{prefix}:{key}"] = {f: getattr(row, f) for f in fields}

    for project_id in dict.fromkeys(project_ids):
        p = get_accessible_project(db, user, project_id)
        add("projet", [p], ["id_projet", "key", "nom_projet", "description", "client", "datedebut", "date_fin", "budget_prevu", "status", "typologie", "sante", "membres_equipe"])
        sources[f"projet:{project_id}"]["owner_id"] = p.id_utilisateur
        for role in db.query(Role).filter_by(id_projet=project_id):
            add("role", [role], ["id_role", "id_projet", "nom_role", "id_couleur"])
            sources[f"role:{role.id_role}"]["id_utilisateurs"] = sorted(u.id_utilisateur for u in role.membres)
        add("couleur", db.query(Couleur).order_by(Couleur.id_couleur), ["id_couleur", "valeur"])
        phases = db.query(Phase).filter(Phase.id_projet == project_id).all()
        tasks = db.query(Tache).filter(Tache.id_projet == project_id).all()
        add("phase", phases, ["id_phase", "id_projet", "nom_phase", "date_debut", "date_fin", "statut"])
        add("tache", tasks, ["id_tache", "id_projet", "id_phase", "id_role", "title", "detail", "statut", "priorite", "charge_estimee", "date_debut", "date_fin", "due_date"])
        add("soustache", db.query(SousTache).join(Tache).filter(Tache.id_projet == project_id), ["id_soustache", "id_tache", "nom_soustache", "status_s"])
        add("jalon", db.query(Jalon).join(Phase).filter(Phase.id_projet == project_id), ["id_jalon", "id_phase", "nom_jalon", "date_echeance", "statut"])
        add("livrable", db.query(Livrable).join(Jalon).join(Phase).filter(Phase.id_projet == project_id), ["id_livrable", "id_jalon", "nom_livrable", "statut"])
        for cadre in db.query(CadreLogique).filter(CadreLogique.id_projet == project_id):
            add("cadre", [cadre], ["id_cadre_logique", "id_projet", "objectif_general", "indicateurs", "source_verification", "hypotheses"])
            for obj in cadre.objectifs_specifiques:
                add("objectif", [obj], ["id_objectif_specifique", "id_cadre_logique", "libelle", "indicateurs", "source_verification", "hypotheses"])
                for result in obj.resultats:
                    add("resultat", [result], ["id_resultat", "id_objectif_specifique", "libelle", "indicateurs", "source_verification", "hypotheses"])
                    add("activite", result.activites, ["id_activite", "id_resultat", "libelle", "indicateurs", "source_verification", "hypotheses"])
        for evaluation in db.query(Evaluation).filter(Evaluation.id_projet == project_id):
            add("evaluation", [evaluation], ["id_evaluation", "id_projet", "type_evaluation", "statut", "commentaires", "score_global"])
            add("critere", evaluation.criteres, ["id_critere", "id_evaluation", "critere", "score", "argumentaire"])
            add("recommandation", evaluation.recommandations, ["id_recommandation", "id_evaluation", "libelle", "id_responsable", "echeance", "statut"])
        add("indicateur", db.query(Indicateur).filter(Indicateur.id_projet == project_id), ["id_indicateur", "id_projet", "nom_indicateur", "valeur_reference", "valeur_cible", "valeur_actuelle", "date_cible", "unite", "frequence", "source_verification"])
        add("valeur", db.query(IndicateurValeur).join(Indicateur).filter(Indicateur.id_projet == project_id), ["id_valeur", "id_indicateur", "valeur", "commentaire"])
        add("risque", db.query(Risque).filter(Risque.id_projet == project_id), ["id_risque", "id_projet", "type_item", "intitule", "description", "probabilite", "impact", "plan_mitigation", "statut", "escalade", "id_proprietaire"])
    result = {"project_ids": list(dict.fromkeys(project_ids)), "sources": sources}
    if user.onboarding:
        result["user_profile"] = {key: user.onboarding[key] for key in ("role", "projectDomain", "priorityGoal", "teamSize") if key in user.onboarding}
    # Pas de troncature silencieuse : le demandeur doit réduire le périmètre.
    if len(json.dumps(result, ensure_ascii=False, default=str)) > settings.AI_MAX_CONTEXT_CHARS:
        raise HTTPException(413, "Contexte trop grand ; réduire le périmètre ou relever AI_MAX_CONTEXT_CHARS.")
    return result
