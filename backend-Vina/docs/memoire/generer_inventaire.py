"""Reconstruit les inventaires statiques sans importer l'application ni ouvrir de base."""
import ast
from pathlib import Path

OUT = Path(__file__).resolve().parent
ROOT = OUT.parents[1]


def source(node):
    return ast.unparse(node) if node is not None else ""


def generate():
    routes = []
    for path in sorted((ROOT / "app/api/endpoints").glob("*.py")):
        tree = ast.parse(path.read_text(encoding="utf-8-sig"))
        prefixes = {}
        for node in tree.body:
            if isinstance(node, ast.Assign) and isinstance(node.value, ast.Call):
                if isinstance(node.value.func, ast.Name) and node.value.func.id == "APIRouter":
                    prefixes[source(node.targets[0])] = ""
                for kw in node.value.keywords:
                    if kw.arg == "prefix":
                        prefixes[source(node.targets[0])] = ast.literal_eval(kw.value)
        for node in tree.body:
            if not isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                continue
            for decorator in node.decorator_list:
                if not isinstance(decorator, ast.Call) or not isinstance(decorator.func, ast.Attribute):
                    continue
                method = decorator.func.attr
                if method not in {"get", "post", "put", "patch", "delete", "websocket"}:
                    continue
                router = source(decorator.func.value)
                url = "/api/v1" + prefixes[router] + ast.literal_eval(decorator.args[0])
                meta = {kw.arg: source(kw.value) for kw in decorator.keywords}
                body = source(node)
                if method == "websocket":
                    access = "JWT + membre ; émission admin/éditeur ; jeton/droits relus à chaque message et diffusion"
                elif router == "public_router":
                    access = "Public"
                elif path.name == "projects.py" and node.name == "get_user_projects":
                    access = "JWT + filtre propriétaire/membre"
                elif path.name == "projects.py" and node.name == "create_project":
                    access = "JWT ; propriétaire imposé au compte connecté"
                elif path.name == "ai.py" and node.name == "generate":
                    access = "JWT + admin/éditeur pour planning/chat/question ; admin pour les autres types"
                elif path.name == "ai.py" and node.name == "portfolio_question":
                    access = "JWT + admin/éditeur sur chacun des projets sélectionnés"
                elif path.name == "ai.py" and node.name in {"apply_suggestion", "preview_changes"}:
                    access = "JWT + admin ; éditeur limité à phase/tâche/sous-tâche (chaque opération vérifiée)"
                elif path.name == "mail.py" and node.name == "accept_invitation":
                    access = "JWT du destinataire + invitation valide ; droit fixé par un admin du projet"
                elif path.name == "mail.py" and ("invitations.owner_project(" in body or "owned_invitation(" in body or node.name == "create_invitation"):
                    access = "JWT + administrateur du projet (créateur ou délégué)"
                elif "permission='planning'" in body:
                    access = "JWT + administrateur ou éditeur du projet"
                elif "permission='admin'" in body:
                    access = "JWT + administrateur du projet"
                elif ("get_accessible_project(" in body
                      or "get_accessible_resource(" in body
                      or "service.accessible_job(" in body or "service.enqueue(" in body
                      or "_get_or_404(db," in body):
                    access = "JWT + administrateur du projet" if "owner_only=True" in body or "owner=True" in body else "JWT + appartenance projet(s), consultation"
                elif "_ensure_self_or_admin(" in body:
                    access = "JWT + soi-même ou administrateur"
                else:
                    access = "JWT (routeur parent)"
                routes.append((method.upper(), url, access, path, node, meta))
    lines = ["# Inventaire des API VINA", "", "État du code au 2 novembre 2026. Extraction AST, routes montées dans `app/api/router.py` vérifiées manuellement.", "", "Préfixe HTTP et WebSocket : `/api/v1`. Les barres obliques finales font partie des déclarations.", "", "`GET /` : public, état simple de l'API. FastAPI expose aussi `/docs`, `/redoc`, `/openapi.json` par défaut.", "", f"{sum(r[0] != 'WEBSOCKET' for r in routes)} opérations HTTP métier et {sum(r[0] == 'WEBSOCKET' for r in routes)} WebSocket.", "", "## Catalogue", "", "| Méthode | Chemin | Contrôle effectif | Source |", "|---|---|---|---|"]
    for method, url, access, path, node, meta in routes:
        rel = path.relative_to(ROOT).as_posix()
        lines.append(f"| {method} | `{url}` | {access} | `{rel}:{node.lineno}` |")
    lines += ["", "## Paramètres et réponses", "", "Signatures Python exactes : les `Depends` sont des dépendances serveur, pas des champs du corps JSON. Les schémas sont détaillés dans CONTRATS.md. La présence d'un JWT ne garantit pas l'autorisation sur la ressource.", ""]
    for method, url, access, path, node, meta in routes:
        default_response = "JSON WebSocket" if method == "WEBSOCKET" else "aucun corps" if "204" in meta.get("status_code", "") else "JSON ou document selon la route"
        lines += [f"### {method} {url}", "", f"{ast.get_docstring(node) or node.name}", "", "```python", f"{node.name}({source(node.args)})", "```", "", f"Réponse : `{meta.get('response_model', default_response)}` ; succès : `{meta.get('status_code', '200' if method != 'WEBSOCKET' else 'upgrade WebSocket')}`.", ""]
    (OUT / "API.md").write_text("\n".join(lines), encoding="utf-8")
    contracts = ["# Contrats Pydantic", "", "Extraction statique exhaustive des schémas. Les classes dupliquées dans project_schema.py ne remplacent pas celles importées par les routes des tâches et utilisateurs. Les héritages portent les champs communs.", ""]
    for path in sorted((ROOT / "app/schemas").glob("*.py")):
        tree = ast.parse(path.read_text(encoding="utf-8-sig"))
        contracts += [f"## {path.name}", "", "```python", source(tree), "```", ""]
    (OUT / "CONTRATS.md").write_text("\n".join(contracts), encoding="utf-8")
    model_lines = ["# Modèle de données", "", "Colonnes, relations, contraintes et propriétés calculées extraites du code ORM. Ce document ne prouve pas que les migrations ont été appliquées à la base réelle.", ""]
    for path in sorted((ROOT / "app/models").glob("*.py")):
        if path.name == "__init__.py":
            continue
        tree = ast.parse(path.read_text(encoding="utf-8-sig"))
        model_lines += [f"## {path.name}", "", "```python", source(tree), "```", ""]
    (OUT / "DONNEES.md").write_text("\n".join(model_lines), encoding="utf-8")
    print(f"Inventaires générés : {len(routes)} routes, contrats, modèles")


if __name__ == "__main__":
    generate()
