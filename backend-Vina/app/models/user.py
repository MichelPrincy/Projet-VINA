# app/models/user.py
from __future__ import annotations
from typing import TYPE_CHECKING
from sqlalchemy import ForeignKey, String, Integer, JSON, DateTime, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship, validates
from datetime import datetime
from app.core.database import Base
from app.models.role import role_utilisateur

if TYPE_CHECKING:
    from app.models.role import Role


class Utilisateur(Base):
    __tablename__ = "utilisateur"
    __table_args__ = (UniqueConstraint("email_key", name="uq_utilisateur_email_key"),
                      UniqueConstraint("username_key", name="uq_utilisateur_username_key"))

    id_utilisateur: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    nom_utilisateur: Mapped[str] = mapped_column(String(150), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    motdepasse: Mapped[str] = mapped_column(String(255), nullable=False)
    niveau_acces: Mapped[str] = mapped_column(String(50), default="Lecteur") # "Administrateur" | "Éditeur" | "Lecteur"
    avatar: Mapped[str | None] = mapped_column(String(255), nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="offline") # "online" | "busy" | "offline"
    email_key: Mapped[str] = mapped_column(String(255), nullable=False)
    username_key: Mapped[str] = mapped_column(String(150), nullable=False)
    email_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    onboarding: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    onboarding_completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    @validates("email", "nom_utilisateur")
    def normalize_identity(self, key, value):
        if value is not None:
            value = value.strip()
            setattr(self, "email_key" if key == "email" else "username_key", value.casefold())
        return value

    @property
    def email_verified(self):
        return self.email_verified_at is not None

    roles: Mapped[list["Role"]] = relationship(
        "Role", secondary=role_utilisateur, back_populates="membres"
    )
