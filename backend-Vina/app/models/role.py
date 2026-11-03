from __future__ import annotations
from typing import TYPE_CHECKING
from sqlalchemy import String, Integer, ForeignKey, Table, Column
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base

if TYPE_CHECKING:
    from app.models.project import Projet
    from app.models.user import Utilisateur
    from app.models.task import Tache

# Table d'association N-N entre Role et Utilisateur
role_utilisateur = Table(
    "role_utilisateur",
    Base.metadata,
    Column("id_role", Integer, ForeignKey("role.id_role", ondelete="CASCADE"), primary_key=True),
    Column("id_utilisateur", Integer, ForeignKey("utilisateur.id_utilisateur", ondelete="CASCADE"), primary_key=True),
)


class Couleur(Base):
    __tablename__ = "couleur"

    id_couleur: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    valeur: Mapped[str] = mapped_column(String, nullable=False)


class Role(Base):
    __tablename__ = "role"

    id_role: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    id_projet: Mapped[int] = mapped_column(ForeignKey("projet.id_projet", ondelete="CASCADE"), nullable=False)
    id_couleur: Mapped[int | None] = mapped_column(ForeignKey("couleur.id_couleur"), nullable=True)
    nom_role: Mapped[str] = mapped_column(String(100), nullable=False)

    # Relations utilisant des noms de classes sous forme de chaînes
    couleur: Mapped[Couleur | None] = relationship("Couleur")
    projet: Mapped[Projet] = relationship("Projet", back_populates="roles")
    membres: Mapped[list[Utilisateur]] = relationship(
        "Utilisateur", secondary=role_utilisateur, back_populates="roles"
    )
    taches: Mapped[list[Tache]] = relationship("Tache", back_populates="role")