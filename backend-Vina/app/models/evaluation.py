# app/models/evaluation.py
from sqlalchemy import (
    Column, Integer, String, Text, Float, DateTime, Boolean, ForeignKey, UniqueConstraint
)
from sqlalchemy.orm import relationship
from datetime import datetime
from app.core.database import Base
from app.models.user import Utilisateur
from app.models.project import Projet


class Evaluation(Base):
    """Évaluation d'un projet selon les six critères OCDE-CAD (mi-parcours ou finale)."""
    __tablename__ = "evaluations"

    id_evaluation = Column(Integer, primary_key=True, index=True)
    id_projet = Column(Integer, ForeignKey("projet.id_projet", ondelete="CASCADE"), nullable=False)
    id_evaluateur = Column(Integer, ForeignKey("utilisateur.id_utilisateur", ondelete="SET NULL"), nullable=True)

    # Anciennes colonnes (avant la grille OCDE-CAD) : conservées pour l'historique, plus alimentées.
    score_respect_delais = Column(Float, nullable=True)
    score_respect_budget = Column(Float, nullable=True)
    score_qualite_livrables = Column(Float, nullable=True)

    # Moyenne des notes par critère, calculée par le serveur
    score_global = Column(Float, nullable=True)

    type_evaluation = Column(String(30), nullable=False, default="Mi-parcours", server_default="Mi-parcours")
    commentaires = Column(Text, nullable=True)
    statut = Column(String(50), default="Brouillon")  # Brouillon, Validé, Archivé
    date_evaluation = Column(DateTime, default=datetime.utcnow)

    # Relations
    projet = relationship("Projet", backref="evaluations")
    evaluateur = relationship("Utilisateur", backref="evaluations_effectuees")
    criteres = relationship(
        "EvaluationCritere", cascade="all, delete-orphan", order_by="EvaluationCritere.id_critere"
    )
    recommandations = relationship(
        "Recommandation", cascade="all, delete-orphan", order_by="Recommandation.id_recommandation"
    )

    @property
    def evaluateur_nom(self):
        return self.evaluateur.nom_utilisateur if self.evaluateur else None


class EvaluationCritere(Base):
    """Note argumentée d'un critère OCDE-CAD pour une évaluation."""
    __tablename__ = "evaluation_criteres"
    __table_args__ = (UniqueConstraint("id_evaluation", "critere", name="uq_evaluation_critere"),)

    id_critere = Column(Integer, primary_key=True, index=True)
    id_evaluation = Column(Integer, ForeignKey("evaluations.id_evaluation", ondelete="CASCADE"), nullable=False)
    critere = Column(String(30), nullable=False)  # Pertinence, Cohérence, Efficacité, Efficience, Impact, Durabilité
    score = Column(Integer, nullable=False)       # de 1 à 5
    argumentaire = Column(Text, nullable=False)


class Recommandation(Base):
    """Recommandation d'évaluation suivie jusqu'à clôture (responsable, échéance, statut)."""
    __tablename__ = "recommandations"

    id_recommandation = Column(Integer, primary_key=True, index=True)
    id_evaluation = Column(Integer, ForeignKey("evaluations.id_evaluation", ondelete="CASCADE"), nullable=False)
    libelle = Column(Text, nullable=False)
    id_responsable = Column(Integer, ForeignKey("utilisateur.id_utilisateur", ondelete="SET NULL"), nullable=True)
    echeance = Column(String(50), nullable=True)
    statut = Column(String(30), nullable=False, default="Ouverte")  # Ouverte -> En cours -> Clôturée

    responsable = relationship("Utilisateur")

    @property
    def responsable_nom(self):
        return self.responsable.nom_utilisateur if self.responsable else None


class Indicateur(Base):
    """Indicateurs clés de performance (KPIs) : référence, cible datée, valeur actuelle, source de vérification."""
    __tablename__ = "indicateurs"

    id_indicateur = Column(Integer, primary_key=True, index=True)
    id_projet = Column(Integer, ForeignKey("projet.id_projet", ondelete="CASCADE"), nullable=False)

    nom_indicateur = Column(String(255), nullable=False)
    valeur_reference = Column(Float, nullable=False, default=0.0, server_default="0")  # baseline
    valeur_cible = Column(Float, nullable=False)
    date_cible = Column(String(50), nullable=True)
    # Dernière valeur saisie (copie de la dernière ligne de `indicateur_valeurs`)
    valeur_actuelle = Column(Float, default=0.0)
    unite = Column(String(50), nullable=True)  # ex: "%", "Jours", "EUR"
    frequence = Column(String(50), default="Mensuel")  # Hebdomadaire, Mensuel, Trimestriel
    source_verification = Column(Text, nullable=True)

    # Relations
    projet = relationship("Projet", backref="indicateurs")
    valeurs = relationship(
        "IndicateurValeur", cascade="all, delete-orphan", order_by="IndicateurValeur.id_valeur"
    )


class IndicateurValeur(Base):
    """Journal des saisies d'un indicateur : append-only (une correction crée une nouvelle ligne)."""
    __tablename__ = "indicateur_valeurs"

    id_valeur = Column(Integer, primary_key=True, index=True)
    id_indicateur = Column(Integer, ForeignKey("indicateurs.id_indicateur", ondelete="CASCADE"), nullable=False)
    valeur = Column(Float, nullable=False)
    date_saisie = Column(DateTime, default=datetime.utcnow, nullable=False)
    id_utilisateur = Column(Integer, ForeignKey("utilisateur.id_utilisateur", ondelete="SET NULL"), nullable=True)
    commentaire = Column(Text, nullable=True)

    auteur = relationship("Utilisateur")

    @property
    def auteur_nom(self):
        return self.auteur.nom_utilisateur if self.auteur else None


class Risque(Base):
    """Registre des risques et problèmes d'un projet."""
    __tablename__ = "risques"

    id_risque = Column(Integer, primary_key=True, index=True)
    id_projet = Column(Integer, ForeignKey("projet.id_projet", ondelete="CASCADE"), nullable=False)

    type_item = Column(String(20), nullable=False, default="Risque", server_default="Risque")  # Risque | Problème
    intitule = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    impact = Column(String(50), default="Moyen")       # Bas, Moyen, Élevé, Critique
    probabilite = Column(String(50), default="Moyenne") # Faible, Moyenne, Forte
    plan_mitigation = Column(Text, nullable=True)
    statut = Column(String(50), default="Actif")       # Actif, Sous contrôle, Clôturé
    id_proprietaire = Column(Integer, ForeignKey("utilisateur.id_utilisateur", ondelete="SET NULL"), nullable=True)
    escalade = Column(Boolean, nullable=False, default=False, server_default="false")

    # Relations
    projet = relationship("Projet", backref="risques")
    proprietaire = relationship("Utilisateur")

    @property
    def proprietaire_nom(self):
        return self.proprietaire.nom_utilisateur if self.proprietaire else None
