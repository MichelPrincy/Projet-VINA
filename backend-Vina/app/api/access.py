# app/api/access.py
"""Contrôle d'accès par projet (CDC : permissions par projet, cloisonnement)."""
from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.project import Projet
from app.models.user import Utilisateur


def project_privilege(project: Projet, user_id: int) -> str | None:
    """Le rôle global du compte n'accorde aucun droit sur un projet."""
    if project.id_utilisateur == user_id:
        return "admin"
    if user_id not in (project.membres_equipe or []):
        return None
    role = (project.member_privileges or {}).get(str(user_id), "viewer")
    return role if role in {"admin", "editor", "viewer"} else "viewer"


def project_permissions(privilege: str | None) -> dict[str, bool]:
    return {"manage_project": privilege == "admin", "manage_team": privilege == "admin",
            "edit_planning": privilege in {"admin", "editor"},
            "use_ai": privilege in {"admin", "editor"}, "write_chat": privilege in {"admin", "editor"}}


def get_accessible_project(
    db: Session, user: Utilisateur, project_id: int, owner_only: bool = False, *, permission: str = "read"
) -> Projet:
    """
    Retourne le projet si l'utilisateur dispose du droit demandé.
    owner_only est un alias historique de permission="admin" (inclut les admins délégués).
    Lève 404 si le projet n'existe pas, 403 sinon.
    """
    required = "admin" if owner_only else permission
    query = db.query(Projet).filter(Projet.id_projet == project_id)
    if required != "read":
        query = query.with_for_update().populate_existing()
    project = query.first()
    if not project:
        raise HTTPException(status_code=404, detail="Projet non trouvé.")

    role = project_privilege(project, user.id_utilisateur)
    allowed = {"read": {"admin", "editor", "viewer"}, "planning": {"admin", "editor"},
               "ai": {"admin", "editor"}, "chat": {"admin", "editor"}, "admin": {"admin"}}
    if role not in allowed.get(required, set()):
        raise HTTPException(403, "Droits insuffisants sur ce projet." if role else "Accès refusé : vous ne faites pas partie de ce projet.")
    return project


def get_accessible_resource(db: Session, user: Utilisateur, resource, *, permission: str = "read") -> Projet:
    """Résout le projet d'une ressource, y compris un enfant sans id_projet."""
    from app.models.task import Tache, SousTache
    from app.models.framework import (
        CadreLogique, ObjectifSpecifique, Resultat, Activite, Jalon, Livrable,
    )
    from app.models.phase import Phase

    parents = {
        SousTache: (Tache, "id_tache"),
        ObjectifSpecifique: (CadreLogique, "id_cadre_logique"),
        Resultat: (ObjectifSpecifique, "id_objectif_specifique"),
        Activite: (Resultat, "id_resultat"),
        Jalon: (Phase, "id_phase"),
        Livrable: (Jalon, "id_jalon"),
    }
    while not hasattr(resource, "id_projet"):
        parent_model, foreign_key = parents[type(resource)]
        resource = db.get(parent_model, getattr(resource, foreign_key))
        if resource is None:
            raise HTTPException(status_code=404, detail="Ressource parente non trouvée.")
    return get_accessible_project(db, user, resource.id_projet, permission=permission)


def accessible_project_ids(db: Session, user: Utilisateur) -> list[int]:
    """Projets du propriétaire ou du membre ; aucun accès global implicite."""
    return [
        project_id
        for project_id, owner_id, members in db.query(
            Projet.id_projet, Projet.id_utilisateur, Projet.membres_equipe
        ).all()
        if owner_id == user.id_utilisateur or user.id_utilisateur in (members or [])
    ]
