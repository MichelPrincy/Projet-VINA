# app/schemas/chat_schema.py
from pydantic import BaseModel, ConfigDict
from typing import Optional, Literal

ChatChannel = Literal["general", "sprint", "tech", "direction"]

class ChatMessageCreate(BaseModel):
    id_utilisateur: int
    id_projet: int
    message: str
    channel: ChatChannel = "general"

class ChatMessageResponse(BaseModel):
    id_chat: int
    id_utilisateur: int
    id_projet: int
    message: str
    channel: ChatChannel
    sender_name: Optional[str] = None
    sender_avatar: Optional[str] = None
    created_at: Optional[str] = None  # ISO 8601 en UTC (suffixe Z)

    model_config = ConfigDict(from_attributes=True)
