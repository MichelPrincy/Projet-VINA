# app/models/framework.py
from sqlalchemy import String, Integer, Text, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
from app.models.project import Projet
from app.models.phase import Phase


class MatriceMixin:
    """Colonnes de la matrice du cadre logique : indicateurs, sources de vérification, hypothèses."""
    indicateurs: Mapped[str | None] = mapped_column(Text, nullable=True)
    source_verification: Mapped[str | None] = mapped_column(Text, nullable=True)
    hypotheses: Mapped[str | None] = mapped_column(Text, nullable=True)


class CadreLogique(MatriceMixin, Base):
    """Niveau 1 : objectif général (finalité) du projet."""
    __tablename__ = "cadre_logique"

    id_cadre_logique: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    id_projet: Mapped[int] = mapped_column(ForeignKey("projet.id_projet"), nullable=False)
    objectif_general: Mapped[str] = mapped_column(Text, nullable=False)

    objectifs_specifiques: Mapped[list["ObjectifSpecifique"]] = relationship(cascade="all, delete-orphan")


class ObjectifSpecifique(MatriceMixin, Base):
    """Niveau 2 : objectifs spécifiques (effets)."""
    __tablename__ = "objectif_specifique"

    id_objectif_specifique: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    id_cadre_logique: Mapped[int] = mapped_column(ForeignKey("cadre_logique.id_cadre_logique"), nullable=False)
    libelle: Mapped[str] = mapped_column(Text, nullable=False)

    resultats: Mapped[list["Resultat"]] = relationship(cascade="all, delete-orphan")


class Resultat(MatriceMixin, Base):
    """Niveau 3 : résultats attendus (produits)."""
    __tablename__ = "resultat"

    id_resultat: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    id_objectif_specifique: Mapped[int] = mapped_column(ForeignKey("objectif_specifique.id_objectif_specifique"), nullable=False)
    libelle: Mapped[str] = mapped_column(Text, nullable=False)

    activites: Mapped[list["Activite"]] = relationship(cascade="all, delete-orphan")


class Activite(MatriceMixin, Base):
    """Niveau 4 : activités clés rattachées à un résultat."""
    __tablename__ = "activite"

    id_activite: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    id_resultat: Mapped[int] = mapped_column(ForeignKey("resultat.id_resultat", ondelete="CASCADE"), nullable=False)
    libelle: Mapped[str] = mapped_column(Text, nullable=False)


class Jalon(Base):
    __tablename__ = "jalon"

    id_jalon: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    id_phase: Mapped[int] = mapped_column(ForeignKey("phases.id_phase", ondelete="CASCADE"), nullable=False)
    nom_jalon: Mapped[str] = mapped_column(String(150), nullable=False)
    date_echeance: Mapped[str | None] = mapped_column(String(50), nullable=True)
    statut: Mapped[str | None] = mapped_column(String(50), nullable=True)

    livrables: Mapped[list["Livrable"]] = relationship(cascade="all, delete-orphan")


class Livrable(Base):
    __tablename__ = "livrable"

    id_livrable: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    id_jalon: Mapped[int] = mapped_column(ForeignKey("jalon.id_jalon", ondelete="CASCADE"), nullable=False)
    nom_livrable: Mapped[str] = mapped_column(String(200), nullable=False)
    statut: Mapped[str | None] = mapped_column(String(50), nullable=True)
