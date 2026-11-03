# app/models/project.py
from sqlalchemy import String, Integer, Float, Text, ForeignKey, JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
from app.models.role import Role
from app.models.user import Utilisateur

class Projet(Base):
    __tablename__ = "projet"

    id_projet: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    id_utilisateur: Mapped[int] = mapped_column(ForeignKey("utilisateur.id_utilisateur"), nullable=False) # Chef de projet
    key: Mapped[str | None] = mapped_column(String(50), nullable=True) # Ex: "ALT-EPREST"
    nom_projet: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    client: Mapped[str | None] = mapped_column(String(150), nullable=True)
    datedebut: Mapped[str | None] = mapped_column(String(50), nullable=True)
    date_fin: Mapped[str | None] = mapped_column(String(50), nullable=True)
    budget_prevu: Mapped[float | None] = mapped_column(Float, nullable=True)
    status: Mapped[str] = mapped_column(String(50), default="En cours") # "En cours" | "En pause" | "Livré"
    typologie: Mapped[str | None] = mapped_column(String(100), nullable=True)
    sante: Mapped[str | None] = mapped_column(String(50), default="Excellente") # "Excellente" | "Bonne" | "Attention" | "Critique"
    progress: Mapped[float] = mapped_column(Float, default=0.0)
    
    # Stockage JSON de la liste des ID des membres invités (ex: [2, 5, 8])
    membres_equipe: Mapped[list | None] = mapped_column(JSON, default=list)
    # Clés utilisateur en texte (JSON), valeurs admin/editor/viewer. Créateur implicite admin.
    member_privileges: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    roles: Mapped[list["Role"]] = relationship("Role", back_populates="projet")

    # Relation avec l'utilisateur chef de projet
    chef_projet: Mapped["Utilisateur"] = relationship()


class Affectation(Base):
    __tablename__ = "affectation"

    id_affectation: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    id_utilisateur: Mapped[int] = mapped_column(ForeignKey("utilisateur.id_utilisateur"), nullable=False)
    id_projet: Mapped[int] = mapped_column(ForeignKey("projet.id_projet"), nullable=False)
    role_sur_projet: Mapped[str | None] = mapped_column(String(100), nullable=True)
    date_affectation: Mapped[str | None] = mapped_column(String(50), nullable=True)
