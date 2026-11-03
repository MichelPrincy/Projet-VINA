# app/api/endpoints/chat.py
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends, Query, HTTPException
from sqlalchemy.orm import Session
from typing import Dict, List, Optional

from app.core.database import SessionLocal, get_db
from app.api.deps import get_current_user, get_user_from_token
from app.api.access import get_accessible_project
from app.models.chat_report import Chat
from app.models.user import Utilisateur
from app.schemas.chat_schema import ChatMessageResponse, ChatChannel

# REST (historique) : protégé par le routeur parent (JWT) ; WebSocket : routeur public, JWT vérifié ici.
router = APIRouter(prefix="/chat", tags=["Chat En Temps Réel"])
ws_router = APIRouter(prefix="/chat", tags=["Chat En Temps Réel"])

ALLOWED_CHANNELS = ("general", "sprint", "tech", "direction")
MAX_MESSAGE_LENGTH = 2000


def _utc_iso(value) -> Optional[str]:
    """Date stockée en UTC sans fuseau -> ISO 8601 avec suffixe Z."""
    return value.isoformat() + "Z" if value else None


# ------------------------------------------------------------------
# GESTIONNAIRE DE CONNEXIONS WEBSOCKET (ROOMS PAR PROJET)
# ------------------------------------------------------------------
class ConnectionManager:
    def __init__(self):
        # Dictionnaire : { id_projet: [list de WebSockets actifs] }
        self.active_connections: Dict[int, List[WebSocket]] = {}
        self.tokens: Dict[WebSocket, str] = {}

    def register(self, websocket: WebSocket, project_id: int, token: str):
        """Enregistre une connexion déjà acceptée dans la room du projet."""
        self.active_connections.setdefault(project_id, []).append(websocket)
        self.tokens[websocket] = token

    def disconnect(self, websocket: WebSocket, project_id: int):
        self.tokens.pop(websocket, None)
        connections = self.active_connections.get(project_id)
        if not connections:
            return
        if websocket in connections:
            connections.remove(websocket)
        if not connections:
            del self.active_connections[project_id]

    async def broadcast_to_project(self, message: dict, project_id: int):
        """Envoie le message à toutes les personnes connectées au projet (les connexions mortes sont retirées)."""
        for connection in list(self.active_connections.get(project_id, [])):
            try:
                with SessionLocal() as db:
                    recipient = get_user_from_token(self.tokens.get(connection, ""), db)
                    get_accessible_project(db, recipient, project_id)
                await connection.send_json(message)
            except HTTPException:
                await connection.close(code=1008)
                self.disconnect(connection, project_id)
            except Exception:
                self.disconnect(connection, project_id)

manager = ConnectionManager()

# ------------------------------------------------------------------
# ENDPOINT REST : HISTORIQUE DU CHAT
# ------------------------------------------------------------------
@router.get("/history/{project_id}", response_model=List[ChatMessageResponse])
def get_chat_history(
    project_id: int,
    channel: Optional[ChatChannel] = Query(None, description="Filtrer par canal (general, sprint, tech, direction)"),
    limit: int = Query(200, ge=1, le=500, description="Nombre maximum de messages renvoyés (les plus récents)"),
    before_id: Optional[int] = Query(None, description="Ne renvoyer que les messages antérieurs à cet id (pagination)"),
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user),
):
    """Charge l'historique des messages d'un projet (ordre chronologique), réservé aux membres du projet."""
    get_accessible_project(db, current_user, project_id)

    query = (
        db.query(Chat, Utilisateur.nom_utilisateur, Utilisateur.avatar)
        .outerjoin(Utilisateur, Utilisateur.id_utilisateur == Chat.id_utilisateur)
        .filter(Chat.id_projet == project_id)
    )
    if channel:
        query = query.filter(Chat.channel == channel)
    if before_id is not None:
        query = query.filter(Chat.id_chat < before_id)

    rows = query.order_by(Chat.id_chat.desc()).limit(limit).all()
    rows.reverse()

    return [
        ChatMessageResponse(
            id_chat=msg.id_chat,
            id_utilisateur=msg.id_utilisateur,
            id_projet=msg.id_projet,
            message=msg.message,
            channel=msg.channel,  # type: ignore
            sender_name=name or "Inconnu",
            sender_avatar=avatar,
            created_at=_utc_iso(msg.date_envoi),
        )
        for msg, name, avatar in rows
    ]

# ------------------------------------------------------------------
# ENDPOINT WEBSOCKET : COMMUNICATION TEMPS RÉEL
# ------------------------------------------------------------------
@ws_router.websocket("/ws/{project_id}")
async def chat_websocket_endpoint(
    websocket: WebSocket,
    project_id: int,
    token: str = Query(default="", description="JWT de l'utilisateur"),
):
    """
    Connexion WebSocket d'un utilisateur authentifié sur un projet.
    URL : ws://127.0.0.1:8000/api/v1/chat/ws/{project_id}?token=<JWT>

    L'identité vient du token (jamais de l'URL) et l'accès est réservé aux membres du projet.
    Client -> serveur : {"message": "Bonjour", "channel": "general"}
    Serveur -> clients : {"type": "message", "id_chat": ..., "message": ..., "channel": ..., "created_at": ...}
    Erreurs : {"type": "error", "detail": "..."} ; refus d'accès : fermeture avec le code 1008.
    """
    await websocket.accept()

    # 1. Authentification + contrôle d'accès au projet
    with SessionLocal() as db:
        try:
            user = get_user_from_token(token, db)
            get_accessible_project(db, user, project_id)
        except HTTPException as exc:
            await websocket.send_json({"type": "error", "detail": exc.detail})
            await websocket.close(code=1008)
            return
        user_id = user.id_utilisateur
        sender_name = user.nom_utilisateur
        sender_avatar = user.avatar

    manager.register(websocket, project_id, token)

    # 2. Boucle de réception des messages
    try:
        while True:
            try:
                data = await websocket.receive_json()
            except ValueError:
                await websocket.send_json({"type": "error", "detail": "Message illisible (JSON attendu)."})
                continue

            if not isinstance(data, dict):
                continue

            message_text = str(data.get("message", "")).strip()
            channel_name = data.get("channel", "general")

            if not message_text:
                continue
            if channel_name not in ALLOWED_CHANNELS:
                await websocket.send_json({"type": "error", "detail": "Canal inconnu."})
                continue
            if len(message_text) > MAX_MESSAGE_LENGTH:
                await websocket.send_json(
                    {"type": "error", "detail": f"Message trop long ({MAX_MESSAGE_LENGTH} caractères maximum)."}
                )
                continue

            # Enregistrement en base de données avec une session éphémère
            with SessionLocal() as db:
                try:
                    user = get_user_from_token(token, db)
                    get_accessible_project(db, user, project_id, permission="chat")
                except HTTPException as exc:
                    await websocket.send_json({"type": "error", "detail": exc.detail})
                    await websocket.close(code=1008)
                    break
                new_chat = Chat(
                    id_utilisateur=user_id,
                    id_projet=project_id,
                    message=message_text,
                    channel=channel_name,
                )
                db.add(new_chat)
                db.commit()
                db.refresh(new_chat)

                payload = {
                    "type": "message",
                    "id_chat": new_chat.id_chat,
                    "id_utilisateur": new_chat.id_utilisateur,
                    "id_projet": new_chat.id_projet,
                    "message": new_chat.message,
                    "channel": new_chat.channel,
                    "sender_name": sender_name,
                    "sender_avatar": sender_avatar,
                    "created_at": _utc_iso(new_chat.date_envoi),
                }

            # Diffusion instantanée à tous les membres connectés du salon
            await manager.broadcast_to_project(payload, project_id)

    except WebSocketDisconnect:
        pass
    finally:
        manager.disconnect(websocket, project_id)
