"""Commandes métier autorisées, réutilisant les CRUD dans une unité de travail.

Le modèle ne fournit ni URL, ni SQL, ni nom de fonction. Le registre est fermé.
Les commit des anciens handlers deviennent des flush : seul l'appelant valide
la transaction. L'aperçu exécute le même code dans un SAVEPOINT annulé.
"""
import hashlib
import inspect
import json
import math
from dataclasses import dataclass
from fastapi import HTTPException
from pydantic import BaseModel, ValidationError
from sqlalchemy import inspect as sa_inspect
from sqlalchemy.exc import IntegrityError, DataError
from app import models as m
from app.api.access import get_accessible_project, get_accessible_resource
from app.api.endpoints import projects as p, phases as ph, tasks as t, role as r, framework as f, evaluations as e
from app.services.ai_context import build_context


@dataclass(frozen=True)
class Command:
    model: type
    create: object = None
    update: object = None
    delete: object = None
    parent: str | None = None


REGISTRY = {
    "projet": Command(m.Projet, update=p.update_project),
    "phase": Command(m.Phase, ph.create_phase, ph.update_phase, ph.delete_phase),
    "tache": Command(m.Tache, t.create_task, t.update_task, t.delete_task),
    "soustache": Command(m.SousTache, t.create_subtask, t.update_subtask, t.delete_subtask, "id_tache"),
    "role": Command(m.Role, r.create_role, r.update_role, r.delete_role),
    "cadre": Command(m.CadreLogique, f.create_cadre_logique, f.update_cadre_logique, "cascade"),
    "objectif": Command(m.ObjectifSpecifique, f.add_objectif_specifique, f.update_objectif_specifique, f.delete_objectif_specifique),
    "resultat": Command(m.Resultat, f.add_resultat, f.update_resultat, f.delete_resultat),
    "activite": Command(m.Activite, f.add_activite, f.update_activite, f.delete_activite),
    "jalon": Command(m.Jalon, f.create_jalon, f.update_jalon, f.delete_jalon),
    "livrable": Command(m.Livrable, f.add_livrable, f.update_livrable, f.delete_livrable, "id_jalon"),
    "evaluation": Command(m.Evaluation, e.create_evaluation, e.update_evaluation, e.delete_evaluation),
    "recommandation": Command(m.Recommandation, e.add_recommandation, e.update_recommandation, e.delete_recommandation, "id_evaluation"),
    "indicateur": Command(m.Indicateur, e.create_indicateur, e.update_indicateur, e.delete_indicateur),
    "valeur": Command(m.IndicateurValeur, e.add_valeur, parent="id_indicateur"),
    "risque": Command(m.Risque, e.create_risque, e.update_risque, e.delete_risque),
}
REFERENCES = {"id_phase": m.Phase, "id_role": m.Role, "id_tache": m.Tache,
              "id_cadre_logique": m.CadreLogique, "id_objectif_specifique": m.ObjectifSpecifique,
              "id_resultat": m.Resultat, "id_jalon": m.Jalon, "id_evaluation": m.Evaluation,
              "id_indicateur": m.Indicateur}


class UnitOfWork:
    def __init__(self, session):
        self.session = session

    def __getattr__(self, name):
        return getattr(self.session, name)

    def commit(self):
        self.session.flush()

    def rollback(self):
        raise RuntimeError("L'annulation appartient à l'unité de travail externe")


def payload_parameter(fn):
    return next(((name, param.annotation) for name, param in inspect.signature(fn).parameters.items()
                 if isinstance(param.annotation, type) and issubclass(param.annotation, BaseModel)), (None, None))


def catalog(privilege="admin"):
    result = {}
    for entity, command in REGISTRY.items():
        if privilege != "admin" and entity not in {"phase", "tache", "soustache"}:
            continue
        result[entity] = {}
        for action in ("create", "update", "delete"):
            fn = getattr(command, action)
            if fn:
                _, schema = payload_parameter(fn) if callable(fn) else (None, None)
                contract = schema.model_json_schema() if schema else {}
                if schema:
                    # Retirer les champs injectés par le serveur du contrat proposé au modèle.
                    hidden = {"id_utilisateur", "progress", "id_projet"}
                    for field in hidden:
                        contract.get("properties", {}).pop(field, None)
                    contract["required"] = [field for field in contract.get("required", []) if field not in hidden]
                    if entity == "projet" and action == "update":
                        contract["required"] = []
                    if command.parent and action == "create":
                        contract.setdefault("properties", {})[command.parent] = {"description": "ID existant ou $ref d'une création précédente", "anyOf": [{"type": "integer"}, {"type": "string"}]}
                        if command.parent not in contract["required"]:
                            contract["required"].append(command.parent)
                    contract["additionalProperties"] = False
                result[entity][action] = {"data_schema": contract,
                                          "parent_field": command.parent if action == "create" else None}
    return result


def scoped(db, user, project_id, model, pk):
    if type(pk) is not int or pk <= 0:
        raise HTTPException(422, "Identifiant entier positif requis.")
    row = db.get(model, pk)
    if row is None:
        raise HTTPException(404, "Élément de la proposition introuvable.")
    resource = row
    if isinstance(row, m.Projet):
        actual = get_accessible_project(db, user, row.id_projet)
    else:
        if isinstance(row, m.Recommandation):
            resource = db.get(m.Evaluation, row.id_evaluation)
        elif isinstance(row, m.IndicateurValeur):
            resource = db.get(m.Indicateur, row.id_indicateur)
        actual = get_accessible_resource(db, user, resource)
    if actual.id_projet != project_id:
        raise HTTPException(403, "La commande vise un autre projet.")
    return row


def _resolve(value, aliases):
    if isinstance(value, str) and value.startswith("$"):
        if value[1:] not in aliases:
            raise HTTPException(422, "Référence locale inconnue : créer le parent avant son enfant.")
        return aliases[value[1:]]
    return value


def _validate_fields(db, project, model, data, row=None):
    members = set(project.membres_equipe or []) | {project.id_utilisateur}
    for field in ("id_proprietaire", "id_responsable"):
        if data.get(field) is not None and data[field] not in members:
            raise HTTPException(422, "Le responsable doit appartenir à l'équipe du projet.")
    for field in ("id_utilisateurs", "membres_equipe"):
        if field in data:
            ids = data[field]
            if not isinstance(ids, list) or any(type(i) is not int for i in ids):
                raise HTTPException(422, "Liste d'identifiants utilisateurs requise.")
            if field == "id_utilisateurs" and not set(ids).issubset(members):
                raise HTTPException(422, "Les membres du rôle doivent appartenir au projet.")
            if db.query(m.Utilisateur).filter(m.Utilisateur.id_utilisateur.in_(ids)).count() != len(set(ids)):
                raise HTTPException(422, "Utilisateur inexistant.")
    if data.get("id_couleur") is not None and db.get(m.Couleur, data["id_couleur"]) is None:
        raise HTTPException(422, "Couleur inexistante.")
    for field, value in data.items():
        column = model.__table__.columns.get(field)
        if value is None and column is not None and not column.nullable:
            raise HTTPException(422, f"Le champ {field} est obligatoire.")
        if isinstance(value, float) and not math.isfinite(value):
            raise HTTPException(422, "Valeur numérique non finie interdite.")
        if column is not None and isinstance(value, str):
            limit = getattr(column.type, "length", None)
            if limit and len(value) > limit:
                raise HTTPException(422, f"Le champ {field} dépasse {limit} caractères.")
            if not column.nullable and not value.strip():
                raise HTTPException(422, f"Le champ {field} ne peut pas être vide.")
    for field in ("charge_estimee", "budget_prevu"):
        if isinstance(data.get(field), (int, float)) and data[field] < 0:
            raise HTTPException(422, "La charge et le budget doivent être positifs.")


def execute(db, user, project_id, output):
    project = get_accessible_project(db, user, project_id, permission="planning")
    # Vérifier tout le lot avant la première écriture, y compris les suppressions en cascade.
    for op in output["operations"]:
        get_accessible_project(db, user, project_id, permission="planning" if op["entity"] in {"phase", "tache", "soustache"} else "admin")
    aliases, applied = {}, []
    unit = UnitOfWork(db)
    for index, op in enumerate(output["operations"]):
        try:
            command = REGISTRY[op["entity"]]
            fn = getattr(command, op["action"])
            if not fn:
                raise HTTPException(422, "Cette opération n'est pas disponible pour cet élément.")
            data = dict(op["data"])
            for key in REFERENCES:
                if key in data:
                    data[key] = _resolve(data[key], aliases)
                    if data[key] is not None:
                        scoped(db, user, project_id, REFERENCES[key], data[key])
            if "id_projet" in data and data["id_projet"] != project_id:
                raise HTTPException(403, "Changement de projet interdit.")
            if {"id_utilisateur", "progress", "score_global", "valeur_actuelle"} & data.keys():
                raise HTTPException(422, "Les champs d'identité ou calculés ne sont pas modifiables.")
            row = None
            pk = None
            if op["action"] != "create":
                pk = _resolve(op["id"], aliases)
                row = scoped(db, user, project_id, command.model, pk)
            if op["action"] == "delete" and command.model in (m.Phase, m.Role):
                foreign_key = m.Tache.id_phase if command.model is m.Phase else m.Tache.id_role
                if db.query(m.Tache).filter(foreign_key == pk, m.Tache.id_projet != project_id).first():
                    raise HTTPException(409, "Une référence historique interprojets doit être corrigée avant suppression.")
            if op["ref"] and (op["action"] != "create" or op["ref"] in aliases):
                raise HTTPException(422, "Référence de création dupliquée ou invalide.")
            if fn == "cascade":
                db.delete(row)
                db.flush()
            else:
                payload_name, schema = payload_parameter(fn)
                params = {"db": unit, "current_user": user}
                if schema:
                    if op["action"] == "create" and "id_projet" in schema.model_fields:
                        data["id_projet"] = project_id
                    if command.model is m.Projet or (command.model is m.SousTache and row is not None):
                        # Ces CRUD historiques attendent un contrat complet ; conserver les champs omis.
                        supplied = data
                        data = {key: getattr(row, key) for key in schema.model_fields if hasattr(row, key)} | supplied
                    allowed = set(schema.model_fields) | ({command.parent} if command.parent else set())
                    if data.keys() - allowed:
                        raise HTTPException(422, "Champ non autorisé dans la proposition.")
                    _validate_fields(db, project, command.model, data, row)
                    body = {k: v for k, v in data.items() if k in schema.model_fields}
                    payload = schema.model_validate(body)
                    _validate_fields(db, project, command.model, payload.model_dump(exclude_unset=True), row)
                    params[payload_name] = payload
                for name, param in inspect.signature(fn).parameters.items():
                    if param.annotation is int:
                        params[name] = data.get(command.parent) if op["action"] == "create" else pk
                        if params[name] is None:
                            raise HTTPException(422, f"Parent requis : {command.parent}.")
                # Les évaluations produites par IA restent des brouillons ; les transitions restent humaines.
                if command.model is m.Evaluation and data.get("statut", "Brouillon") != "Brouillon":
                    raise HTTPException(422, "Validez ou archivez l'évaluation depuis son écran dédié.")
                result = fn(**params)
                if op["action"] == "create":
                    pk = sa_inspect(result).identity[0]
                    if op["ref"]:
                        aliases[op["ref"]] = pk
            applied.append({"type": op["entity"], "id": pk, "action": op["action"]})
        except ValidationError:
            raise HTTPException(422, f"Opération {index + 1} : données invalides pour {op['entity']}.") from None
        except HTTPException as exc:
            raise HTTPException(exc.status_code, f"Opération {index + 1} : {exc.detail}") from None
        except (IntegrityError, DataError):
            raise HTTPException(409, f"Opération {index + 1} : contrainte de données ; aucune modification conservée.") from None
    return applied


def revision(context, output):
    return hashlib.sha256(json.dumps([context, output], sort_keys=True, ensure_ascii=False, default=str).encode()).hexdigest()


def diff(before, after):
    left, right = before["sources"], after["sources"]
    return [{"source": key, "action": "create" if key not in left else "delete" if key not in right else "update",
             "before": left.get(key), "after": right.get(key)}
            for key in sorted(left.keys() | right.keys()) if left.get(key) != right.get(key)]


def preview(db, user, job, output):
    get_accessible_project(db, user, job.id_projet, permission="planning")
    before = build_context(db, user, [job.id_projet])
    savepoint = db.begin_nested()
    try:
        entities = execute(db, user, job.id_projet, output)
        # Relire aussi les effets de FK exécutés par PostgreSQL (par ex. phase -> SET NULL).
        db.expire_all()
        after = build_context(db, user, [job.id_projet])
        return {"revision": revision(before, output), "changes": diff(before, after), "entities": entities,
                "warning": "Les suppressions incluent les enfants affichés. Les identifiants des créations sont provisoires."}
    finally:
        savepoint.rollback()
        # Les effets DB des FK ne sont pas marqués dirty par l'ORM : effacer aussi
        # leurs valeurs relues pendant l'aperçu pour restaurer la vue de la session.
        db.expire_all()
