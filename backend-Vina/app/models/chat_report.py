# app/models/chat_report.py
from datetime import datetime
from sqlalchemy import String, Integer, Text, Boolean, DateTime, ForeignKey, func, JSON, Column, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column
from app.core.database import Base

class Chat(Base):
    __tablename__ = "chat"

    id_chat: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    id_utilisateur: Mapped[int] = mapped_column(ForeignKey("utilisateur.id_utilisateur"), nullable=False)
    id_projet: Mapped[int] = mapped_column(ForeignKey("projet.id_projet"), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    channel: Mapped[str] = mapped_column(String(50), default="general") # "general" | "sprint" | "tech" | "direction"
    # Horodatage d'envoi (UTC)
    date_envoi: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, server_default=func.now(), nullable=False
    )


# NB : l'ancien modèle `Risque` (table "risque") faisait doublon avec `evaluation.Risque` (table "risques")
# et a été supprimé : le registre des risques est dans app/models/evaluation.py.


class Alerte(Base):
    __tablename__ = "alerte"
    __table_args__ = (UniqueConstraint("id_projet", "type_alerte", "entity_key", name="uq_alerte_event"),)

    id_alerte: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    id_projet: Mapped[int] = mapped_column(ForeignKey("projet.id_projet"), nullable=False)
    type_alerte: Mapped[str] = mapped_column(String(100), nullable=False)
    date_declenchement: Mapped[str | None] = mapped_column(String(50), nullable=True)
    regle_declenchante: Mapped[str | None] = mapped_column(String(200), nullable=True)
    statut: Mapped[str] = mapped_column(String(50), default="non_lue")
    entity_key = Column(String(100), nullable=True)
    severity = Column(String(20), nullable=False, default="orange", server_default="orange")
    active = Column(Boolean, nullable=False, default=True, server_default="true")
    details = Column(JSON, nullable=True)


class PortailToken(Base):
    __tablename__ = "portail_token"

    id_token: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    id_projet: Mapped[int] = mapped_column(ForeignKey("projet.id_projet"), nullable=False)
    token: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    date_expiration: Mapped[str | None] = mapped_column(String(50), nullable=True)
    revoque: Mapped[bool] = mapped_column(Boolean, default=False)
