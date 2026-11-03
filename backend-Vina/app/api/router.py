# app/api/router.py
from fastapi import APIRouter, Depends
from app.api.endpoints import projects, users, tasks, framework, chat, evaluations, phases, role, ai, alerts, mail
from app.api.deps import get_current_user

api_router = APIRouter(prefix="/api/v1")

# Routes publiques : connexion et création de compte uniquement
api_router.include_router(users.public_router)
api_router.include_router(mail.public_router)
# WebSocket du chat : hors du routeur protégé, car un navigateur ne peut pas envoyer d'en-tête
# Authorization sur une WebSocket. Le token est vérifié dans l'endpoint (paramètre ?token=).
api_router.include_router(chat.ws_router)

# Toutes les autres routes exigent un JWT valide
protected_router = APIRouter(dependencies=[Depends(get_current_user)])
protected_router.include_router(projects.router)
protected_router.include_router(role.router)
protected_router.include_router(users.router)
protected_router.include_router(tasks.router)
protected_router.include_router(framework.router)
protected_router.include_router(chat.router)
protected_router.include_router(evaluations.router)
protected_router.include_router(phases.router)
protected_router.include_router(ai.router)
protected_router.include_router(alerts.router)
protected_router.include_router(mail.router)

api_router.include_router(protected_router)
