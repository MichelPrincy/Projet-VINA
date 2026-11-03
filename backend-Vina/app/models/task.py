# app/models/task.py
from sqlalchemy import String, Integer, Float, Text, Boolean, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
from app.models.role import Role

class Tache(Base):
    __tablename__ = "tache"

    id_tache: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    id_projet: Mapped[int] = mapped_column(ForeignKey("projet.id_projet"), nullable=False)
    id_role: Mapped[int | None] = mapped_column(ForeignKey("role.id_role"), nullable=True)
    id_phase: Mapped[int | None] = mapped_column(ForeignKey("phases.id_phase", ondelete="SET NULL"), nullable=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    detail: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Formats textuels conservés tels quels, alignés sur la migration 17c7631528ea.
    date_debut: Mapped[str | None] = mapped_column(String(100), nullable=True)
    date_fin: Mapped[str | None] = mapped_column(String(100), nullable=True)
    due_date: Mapped[str | None] = mapped_column(String(100), nullable=True)
    statut: Mapped[str] = mapped_column(String(50), default="a_faire") # "a_faire" | "en_cours" | "a_valider" | "termine"
    priorite: Mapped[str] = mapped_column(String(50), default="Moyenne") # "Basse" | "Moyenne" | "Elevée" | "Urgent"
    charge_estimee: Mapped[float | None] = mapped_column(Float, nullable=True)

    role: Mapped["Role | None"] = relationship(back_populates="taches")
    subtasks: Mapped[list["SousTache"]] = relationship(back_populates="tache", cascade="all, delete-orphan")


class SousTache(Base):
    __tablename__ = "sous_tache"

    id_soustache: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    id_tache: Mapped[int] = mapped_column(ForeignKey("tache.id_tache"), nullable=False)
    nom_soustache: Mapped[str] = mapped_column(String(200), nullable=False)
    status_s: Mapped[bool] = mapped_column(Boolean, default=False)

    tache: Mapped["Tache"] = relationship(back_populates="subtasks")


class TacheDependance(Base):
    __tablename__ = "tache_dependance"

    id_dependance: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    id_tache_predecesseur: Mapped[int] = mapped_column(ForeignKey("tache.id_tache"), nullable=False)
    id_tache_successeur: Mapped[int] = mapped_column(ForeignKey("tache.id_tache"), nullable=False)
    type_dependance: Mapped[str | None] = mapped_column(String(50), nullable=True)


class AffectationTache(Base):
    __tablename__ = "affectation_tache"

    id_affectation_tache: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    id_utilisateur: Mapped[int] = mapped_column(ForeignKey("utilisateur.id_utilisateur"), nullable=False)
    id_tache: Mapped[int] = mapped_column(ForeignKey("tache.id_tache"), nullable=False)
    charge_affectee: Mapped[float | None] = mapped_column(Float, nullable=True)
