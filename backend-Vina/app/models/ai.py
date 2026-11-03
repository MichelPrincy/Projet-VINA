"""Générations persistées : contexte autorisé, proposition et validation humaine."""
from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, JSON, Text, ForeignKey, DateTime
from app.core.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class AIGeneration(Base):
    __tablename__ = "ai_generations"

    id = Column(Integer, primary_key=True)
    id_projet = Column(Integer, ForeignKey("projet.id_projet"), nullable=False, index=True)
    id_utilisateur = Column(Integer, ForeignKey("utilisateur.id_utilisateur"), nullable=False)
    kind = Column(String(30), nullable=False)
    status = Column(String(20), nullable=False, default="pending")
    report_state = Column(String(20), nullable=False, default="Brouillon")
    request = Column(JSON, nullable=False)
    context = Column(JSON, nullable=False)
    output = Column(JSON, nullable=True)
    usage = Column(JSON, nullable=True)
    error = Column(Text, nullable=True)
    model = Column(String(200), nullable=True)
    prompt_version = Column(String(30), nullable=False, default="vina-v3-chat")
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    finished_at = Column(DateTime(timezone=True), nullable=True)
    applied_at = Column(DateTime(timezone=True), nullable=True)
    applied_by = Column(Integer, ForeignKey("utilisateur.id_utilisateur"), nullable=True)
    validation_history = Column(JSON, nullable=False, default=list)
    applied_entities = Column(JSON, nullable=True)
