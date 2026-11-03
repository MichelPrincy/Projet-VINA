# app/models/phase.py
from sqlalchemy import Column, Integer, String, ForeignKey
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.project import Projet


class Phase(Base):
    """Représente une phase chronologique d'un projet."""
    __tablename__ = "phases"

    id_phase = Column(Integer, primary_key=True, index=True)
    id_projet = Column(Integer, ForeignKey("projet.id_projet", ondelete="CASCADE"), nullable=False)
    nom_phase = Column(String(255), nullable=False)
    date_debut = Column(String(50), nullable=True)
    date_fin = Column(String(50), nullable=True)
    statut = Column(String(50), default="À venir")

    # Relations
    projet = relationship("Projet", backref="phases")
    jalons = relationship("Jalon", backref="phase", cascade="all, delete-orphan")