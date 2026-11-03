# Modèle de données

Colonnes, relations, contraintes et propriétés calculées extraites du code ORM. Ce document ne prouve pas que les migrations ont été appliquées à la base réelle.

## ai.py

```python
"""Générations persistées : contexte autorisé, proposition et validation humaine."""
from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, JSON, Text, ForeignKey, DateTime
from app.core.database import Base

def utcnow():
    return datetime.now(timezone.utc)

class AIGeneration(Base):
    __tablename__ = 'ai_generations'
    id = Column(Integer, primary_key=True)
    id_projet = Column(Integer, ForeignKey('projet.id_projet'), nullable=False, index=True)
    id_utilisateur = Column(Integer, ForeignKey('utilisateur.id_utilisateur'), nullable=False)
    kind = Column(String(30), nullable=False)
    status = Column(String(20), nullable=False, default='pending')
    report_state = Column(String(20), nullable=False, default='Brouillon')
    request = Column(JSON, nullable=False)
    context = Column(JSON, nullable=False)
    output = Column(JSON, nullable=True)
    usage = Column(JSON, nullable=True)
    error = Column(Text, nullable=True)
    model = Column(String(200), nullable=True)
    prompt_version = Column(String(30), nullable=False, default='vina-v3-chat')
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    finished_at = Column(DateTime(timezone=True), nullable=True)
    applied_at = Column(DateTime(timezone=True), nullable=True)
    applied_by = Column(Integer, ForeignKey('utilisateur.id_utilisateur'), nullable=True)
    validation_history = Column(JSON, nullable=False, default=list)
    applied_entities = Column(JSON, nullable=True)
```

## chat_report.py

```python
from datetime import datetime
from sqlalchemy import String, Integer, Text, Boolean, DateTime, ForeignKey, func, JSON, Column, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column
from app.core.database import Base

class Chat(Base):
    __tablename__ = 'chat'
    id_chat: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    id_utilisateur: Mapped[int] = mapped_column(ForeignKey('utilisateur.id_utilisateur'), nullable=False)
    id_projet: Mapped[int] = mapped_column(ForeignKey('projet.id_projet'), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    channel: Mapped[str] = mapped_column(String(50), default='general')
    date_envoi: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, server_default=func.now(), nullable=False)

class Alerte(Base):
    __tablename__ = 'alerte'
    __table_args__ = (UniqueConstraint('id_projet', 'type_alerte', 'entity_key', name='uq_alerte_event'),)
    id_alerte: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    id_projet: Mapped[int] = mapped_column(ForeignKey('projet.id_projet'), nullable=False)
    type_alerte: Mapped[str] = mapped_column(String(100), nullable=False)
    date_declenchement: Mapped[str | None] = mapped_column(String(50), nullable=True)
    regle_declenchante: Mapped[str | None] = mapped_column(String(200), nullable=True)
    statut: Mapped[str] = mapped_column(String(50), default='non_lue')
    entity_key = Column(String(100), nullable=True)
    severity = Column(String(20), nullable=False, default='orange', server_default='orange')
    active = Column(Boolean, nullable=False, default=True, server_default='true')
    details = Column(JSON, nullable=True)

class PortailToken(Base):
    __tablename__ = 'portail_token'
    id_token: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    id_projet: Mapped[int] = mapped_column(ForeignKey('projet.id_projet'), nullable=False)
    token: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    date_expiration: Mapped[str | None] = mapped_column(String(50), nullable=True)
    revoque: Mapped[bool] = mapped_column(Boolean, default=False)
```

## evaluation.py

```python
from sqlalchemy import Column, Integer, String, Text, Float, DateTime, Boolean, ForeignKey, UniqueConstraint
from sqlalchemy.orm import relationship
from datetime import datetime
from app.core.database import Base
from app.models.user import Utilisateur
from app.models.project import Projet

class Evaluation(Base):
    """Évaluation d'un projet selon les six critères OCDE-CAD (mi-parcours ou finale)."""
    __tablename__ = 'evaluations'
    id_evaluation = Column(Integer, primary_key=True, index=True)
    id_projet = Column(Integer, ForeignKey('projet.id_projet', ondelete='CASCADE'), nullable=False)
    id_evaluateur = Column(Integer, ForeignKey('utilisateur.id_utilisateur', ondelete='SET NULL'), nullable=True)
    score_respect_delais = Column(Float, nullable=True)
    score_respect_budget = Column(Float, nullable=True)
    score_qualite_livrables = Column(Float, nullable=True)
    score_global = Column(Float, nullable=True)
    type_evaluation = Column(String(30), nullable=False, default='Mi-parcours', server_default='Mi-parcours')
    commentaires = Column(Text, nullable=True)
    statut = Column(String(50), default='Brouillon')
    date_evaluation = Column(DateTime, default=datetime.utcnow)
    projet = relationship('Projet', backref='evaluations')
    evaluateur = relationship('Utilisateur', backref='evaluations_effectuees')
    criteres = relationship('EvaluationCritere', cascade='all, delete-orphan', order_by='EvaluationCritere.id_critere')
    recommandations = relationship('Recommandation', cascade='all, delete-orphan', order_by='Recommandation.id_recommandation')

    @property
    def evaluateur_nom(self):
        return self.evaluateur.nom_utilisateur if self.evaluateur else None

class EvaluationCritere(Base):
    """Note argumentée d'un critère OCDE-CAD pour une évaluation."""
    __tablename__ = 'evaluation_criteres'
    __table_args__ = (UniqueConstraint('id_evaluation', 'critere', name='uq_evaluation_critere'),)
    id_critere = Column(Integer, primary_key=True, index=True)
    id_evaluation = Column(Integer, ForeignKey('evaluations.id_evaluation', ondelete='CASCADE'), nullable=False)
    critere = Column(String(30), nullable=False)
    score = Column(Integer, nullable=False)
    argumentaire = Column(Text, nullable=False)

class Recommandation(Base):
    """Recommandation d'évaluation suivie jusqu'à clôture (responsable, échéance, statut)."""
    __tablename__ = 'recommandations'
    id_recommandation = Column(Integer, primary_key=True, index=True)
    id_evaluation = Column(Integer, ForeignKey('evaluations.id_evaluation', ondelete='CASCADE'), nullable=False)
    libelle = Column(Text, nullable=False)
    id_responsable = Column(Integer, ForeignKey('utilisateur.id_utilisateur', ondelete='SET NULL'), nullable=True)
    echeance = Column(String(50), nullable=True)
    statut = Column(String(30), nullable=False, default='Ouverte')
    responsable = relationship('Utilisateur')

    @property
    def responsable_nom(self):
        return self.responsable.nom_utilisateur if self.responsable else None

class Indicateur(Base):
    """Indicateurs clés de performance (KPIs) : référence, cible datée, valeur actuelle, source de vérification."""
    __tablename__ = 'indicateurs'
    id_indicateur = Column(Integer, primary_key=True, index=True)
    id_projet = Column(Integer, ForeignKey('projet.id_projet', ondelete='CASCADE'), nullable=False)
    nom_indicateur = Column(String(255), nullable=False)
    valeur_reference = Column(Float, nullable=False, default=0.0, server_default='0')
    valeur_cible = Column(Float, nullable=False)
    date_cible = Column(String(50), nullable=True)
    valeur_actuelle = Column(Float, default=0.0)
    unite = Column(String(50), nullable=True)
    frequence = Column(String(50), default='Mensuel')
    source_verification = Column(Text, nullable=True)
    projet = relationship('Projet', backref='indicateurs')
    valeurs = relationship('IndicateurValeur', cascade='all, delete-orphan', order_by='IndicateurValeur.id_valeur')

class IndicateurValeur(Base):
    """Journal des saisies d'un indicateur : append-only (une correction crée une nouvelle ligne)."""
    __tablename__ = 'indicateur_valeurs'
    id_valeur = Column(Integer, primary_key=True, index=True)
    id_indicateur = Column(Integer, ForeignKey('indicateurs.id_indicateur', ondelete='CASCADE'), nullable=False)
    valeur = Column(Float, nullable=False)
    date_saisie = Column(DateTime, default=datetime.utcnow, nullable=False)
    id_utilisateur = Column(Integer, ForeignKey('utilisateur.id_utilisateur', ondelete='SET NULL'), nullable=True)
    commentaire = Column(Text, nullable=True)
    auteur = relationship('Utilisateur')

    @property
    def auteur_nom(self):
        return self.auteur.nom_utilisateur if self.auteur else None

class Risque(Base):
    """Registre des risques et problèmes d'un projet."""
    __tablename__ = 'risques'
    id_risque = Column(Integer, primary_key=True, index=True)
    id_projet = Column(Integer, ForeignKey('projet.id_projet', ondelete='CASCADE'), nullable=False)
    type_item = Column(String(20), nullable=False, default='Risque', server_default='Risque')
    intitule = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    impact = Column(String(50), default='Moyen')
    probabilite = Column(String(50), default='Moyenne')
    plan_mitigation = Column(Text, nullable=True)
    statut = Column(String(50), default='Actif')
    id_proprietaire = Column(Integer, ForeignKey('utilisateur.id_utilisateur', ondelete='SET NULL'), nullable=True)
    escalade = Column(Boolean, nullable=False, default=False, server_default='false')
    projet = relationship('Projet', backref='risques')
    proprietaire = relationship('Utilisateur')

    @property
    def proprietaire_nom(self):
        return self.proprietaire.nom_utilisateur if self.proprietaire else None
```

## framework.py

```python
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
    __tablename__ = 'cadre_logique'
    id_cadre_logique: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    id_projet: Mapped[int] = mapped_column(ForeignKey('projet.id_projet'), nullable=False)
    objectif_general: Mapped[str] = mapped_column(Text, nullable=False)
    objectifs_specifiques: Mapped[list['ObjectifSpecifique']] = relationship(cascade='all, delete-orphan')

class ObjectifSpecifique(MatriceMixin, Base):
    """Niveau 2 : objectifs spécifiques (effets)."""
    __tablename__ = 'objectif_specifique'
    id_objectif_specifique: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    id_cadre_logique: Mapped[int] = mapped_column(ForeignKey('cadre_logique.id_cadre_logique'), nullable=False)
    libelle: Mapped[str] = mapped_column(Text, nullable=False)
    resultats: Mapped[list['Resultat']] = relationship(cascade='all, delete-orphan')

class Resultat(MatriceMixin, Base):
    """Niveau 3 : résultats attendus (produits)."""
    __tablename__ = 'resultat'
    id_resultat: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    id_objectif_specifique: Mapped[int] = mapped_column(ForeignKey('objectif_specifique.id_objectif_specifique'), nullable=False)
    libelle: Mapped[str] = mapped_column(Text, nullable=False)
    activites: Mapped[list['Activite']] = relationship(cascade='all, delete-orphan')

class Activite(MatriceMixin, Base):
    """Niveau 4 : activités clés rattachées à un résultat."""
    __tablename__ = 'activite'
    id_activite: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    id_resultat: Mapped[int] = mapped_column(ForeignKey('resultat.id_resultat', ondelete='CASCADE'), nullable=False)
    libelle: Mapped[str] = mapped_column(Text, nullable=False)

class Jalon(Base):
    __tablename__ = 'jalon'
    id_jalon: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    id_phase: Mapped[int] = mapped_column(ForeignKey('phases.id_phase', ondelete='CASCADE'), nullable=False)
    nom_jalon: Mapped[str] = mapped_column(String(150), nullable=False)
    date_echeance: Mapped[str | None] = mapped_column(String(50), nullable=True)
    statut: Mapped[str | None] = mapped_column(String(50), nullable=True)
    livrables: Mapped[list['Livrable']] = relationship(cascade='all, delete-orphan')

class Livrable(Base):
    __tablename__ = 'livrable'
    id_livrable: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    id_jalon: Mapped[int] = mapped_column(ForeignKey('jalon.id_jalon', ondelete='CASCADE'), nullable=False)
    nom_livrable: Mapped[str] = mapped_column(String(200), nullable=False)
    statut: Mapped[str | None] = mapped_column(String(50), nullable=True)
```

## mail.py

```python
"""Inscriptions différées, invitations consenties et autorisations d'envoi chiffrées."""
from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text
from app.core.database import Base

def now():
    return datetime.now(timezone.utc)

class ProjectInvitation(Base):
    __tablename__ = 'project_invitations'
    id = Column(Integer, primary_key=True)
    id_projet = Column(Integer, ForeignKey('projet.id_projet', ondelete='CASCADE'), nullable=False, index=True)
    email = Column(String(255), nullable=False)
    token_hash = Column(String(64), unique=True, nullable=False)
    status = Column(String(20), nullable=False, default='pending')
    privilege = Column(String(10), nullable=False, default='viewer')
    invited_by = Column(Integer, ForeignKey('utilisateur.id_utilisateur', ondelete='CASCADE'), nullable=False)
    accepted_by = Column(Integer, ForeignKey('utilisateur.id_utilisateur', ondelete='SET NULL'), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=now)
    sent_at = Column(DateTime(timezone=True), nullable=False, default=now)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    accepted_at = Column(DateTime(timezone=True), nullable=True)

class RegistrationRequest(Base):
    __tablename__ = 'registration_requests'
    id = Column(Integer, primary_key=True)
    email = Column(String(255), unique=True, nullable=False)
    username = Column(String(150), nullable=False)
    username_key = Column(String(150), nullable=False)
    password_hash = Column(String(255), nullable=True)
    token_hash = Column(String(64), unique=True, nullable=False)
    invitation_id = Column(Integer, ForeignKey('project_invitations.id', ondelete='SET NULL'), nullable=True)
    invitation_hash = Column(String(64), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=now)
    sent_at = Column(DateTime(timezone=True), nullable=False, default=now)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    consumed_at = Column(DateTime(timezone=True), nullable=True)

class UserMailAccount(Base):
    __tablename__ = 'user_mail_accounts'
    user_id = Column(Integer, ForeignKey('utilisateur.id_utilisateur', ondelete='CASCADE'), primary_key=True)
    email = Column(String(255), nullable=False)
    encrypted_password = Column(Text, nullable=False)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=now)

class MailEvent(Base):
    __tablename__ = 'mail_events'
    id = Column(Integer, primary_key=True)
    purpose = Column(String(30), nullable=False)
    recipient_hash = Column(String(64), nullable=False, index=True)
    actor_hash = Column(String(64), nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=now)
```

## phase.py

```python
from sqlalchemy import Column, Integer, String, ForeignKey
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.project import Projet

class Phase(Base):
    """Représente une phase chronologique d'un projet."""
    __tablename__ = 'phases'
    id_phase = Column(Integer, primary_key=True, index=True)
    id_projet = Column(Integer, ForeignKey('projet.id_projet', ondelete='CASCADE'), nullable=False)
    nom_phase = Column(String(255), nullable=False)
    date_debut = Column(String(50), nullable=True)
    date_fin = Column(String(50), nullable=True)
    statut = Column(String(50), default='À venir')
    projet = relationship('Projet', backref='phases')
    jalons = relationship('Jalon', backref='phase', cascade='all, delete-orphan')
```

## project.py

```python
from sqlalchemy import String, Integer, Float, Text, ForeignKey, JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
from app.models.role import Role
from app.models.user import Utilisateur

class Projet(Base):
    __tablename__ = 'projet'
    id_projet: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    id_utilisateur: Mapped[int] = mapped_column(ForeignKey('utilisateur.id_utilisateur'), nullable=False)
    key: Mapped[str | None] = mapped_column(String(50), nullable=True)
    nom_projet: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    client: Mapped[str | None] = mapped_column(String(150), nullable=True)
    datedebut: Mapped[str | None] = mapped_column(String(50), nullable=True)
    date_fin: Mapped[str | None] = mapped_column(String(50), nullable=True)
    budget_prevu: Mapped[float | None] = mapped_column(Float, nullable=True)
    status: Mapped[str] = mapped_column(String(50), default='En cours')
    typologie: Mapped[str | None] = mapped_column(String(100), nullable=True)
    sante: Mapped[str | None] = mapped_column(String(50), default='Excellente')
    progress: Mapped[float] = mapped_column(Float, default=0.0)
    membres_equipe: Mapped[list | None] = mapped_column(JSON, default=list)
    member_privileges: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    roles: Mapped[list['Role']] = relationship('Role', back_populates='projet')
    chef_projet: Mapped['Utilisateur'] = relationship()

class Affectation(Base):
    __tablename__ = 'affectation'
    id_affectation: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    id_utilisateur: Mapped[int] = mapped_column(ForeignKey('utilisateur.id_utilisateur'), nullable=False)
    id_projet: Mapped[int] = mapped_column(ForeignKey('projet.id_projet'), nullable=False)
    role_sur_projet: Mapped[str | None] = mapped_column(String(100), nullable=True)
    date_affectation: Mapped[str | None] = mapped_column(String(50), nullable=True)
```

## role.py

```python
from __future__ import annotations
from typing import TYPE_CHECKING
from sqlalchemy import String, Integer, ForeignKey, Table, Column
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
if TYPE_CHECKING:
    from app.models.project import Projet
    from app.models.user import Utilisateur
    from app.models.task import Tache
role_utilisateur = Table('role_utilisateur', Base.metadata, Column('id_role', Integer, ForeignKey('role.id_role', ondelete='CASCADE'), primary_key=True), Column('id_utilisateur', Integer, ForeignKey('utilisateur.id_utilisateur', ondelete='CASCADE'), primary_key=True))

class Couleur(Base):
    __tablename__ = 'couleur'
    id_couleur: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    valeur: Mapped[str] = mapped_column(String, nullable=False)

class Role(Base):
    __tablename__ = 'role'
    id_role: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    id_projet: Mapped[int] = mapped_column(ForeignKey('projet.id_projet', ondelete='CASCADE'), nullable=False)
    id_couleur: Mapped[int | None] = mapped_column(ForeignKey('couleur.id_couleur'), nullable=True)
    nom_role: Mapped[str] = mapped_column(String(100), nullable=False)
    couleur: Mapped[Couleur | None] = relationship('Couleur')
    projet: Mapped[Projet] = relationship('Projet', back_populates='roles')
    membres: Mapped[list[Utilisateur]] = relationship('Utilisateur', secondary=role_utilisateur, back_populates='roles')
    taches: Mapped[list[Tache]] = relationship('Tache', back_populates='role')
```

## task.py

```python
from sqlalchemy import String, Integer, Float, Text, Boolean, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
from app.models.role import Role

class Tache(Base):
    __tablename__ = 'tache'
    id_tache: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    id_projet: Mapped[int] = mapped_column(ForeignKey('projet.id_projet'), nullable=False)
    id_role: Mapped[int | None] = mapped_column(ForeignKey('role.id_role'), nullable=True)
    id_phase: Mapped[int | None] = mapped_column(ForeignKey('phases.id_phase', ondelete='SET NULL'), nullable=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    detail: Mapped[str | None] = mapped_column(Text, nullable=True)
    date_debut: Mapped[str | None] = mapped_column(String(100), nullable=True)
    date_fin: Mapped[str | None] = mapped_column(String(100), nullable=True)
    due_date: Mapped[str | None] = mapped_column(String(100), nullable=True)
    statut: Mapped[str] = mapped_column(String(50), default='a_faire')
    priorite: Mapped[str] = mapped_column(String(50), default='Moyenne')
    charge_estimee: Mapped[float | None] = mapped_column(Float, nullable=True)
    role: Mapped['Role | None'] = relationship(back_populates='taches')
    subtasks: Mapped[list['SousTache']] = relationship(back_populates='tache', cascade='all, delete-orphan')

class SousTache(Base):
    __tablename__ = 'sous_tache'
    id_soustache: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    id_tache: Mapped[int] = mapped_column(ForeignKey('tache.id_tache'), nullable=False)
    nom_soustache: Mapped[str] = mapped_column(String(200), nullable=False)
    status_s: Mapped[bool] = mapped_column(Boolean, default=False)
    tache: Mapped['Tache'] = relationship(back_populates='subtasks')

class TacheDependance(Base):
    __tablename__ = 'tache_dependance'
    id_dependance: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    id_tache_predecesseur: Mapped[int] = mapped_column(ForeignKey('tache.id_tache'), nullable=False)
    id_tache_successeur: Mapped[int] = mapped_column(ForeignKey('tache.id_tache'), nullable=False)
    type_dependance: Mapped[str | None] = mapped_column(String(50), nullable=True)

class AffectationTache(Base):
    __tablename__ = 'affectation_tache'
    id_affectation_tache: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    id_utilisateur: Mapped[int] = mapped_column(ForeignKey('utilisateur.id_utilisateur'), nullable=False)
    id_tache: Mapped[int] = mapped_column(ForeignKey('tache.id_tache'), nullable=False)
    charge_affectee: Mapped[float | None] = mapped_column(Float, nullable=True)
```

## user.py

```python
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
    __tablename__ = 'utilisateur'
    __table_args__ = (UniqueConstraint('email_key', name='uq_utilisateur_email_key'), UniqueConstraint('username_key', name='uq_utilisateur_username_key'))
    id_utilisateur: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    nom_utilisateur: Mapped[str] = mapped_column(String(150), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    motdepasse: Mapped[str] = mapped_column(String(255), nullable=False)
    niveau_acces: Mapped[str] = mapped_column(String(50), default='Lecteur')
    avatar: Mapped[str | None] = mapped_column(String(255), nullable=True)
    status: Mapped[str] = mapped_column(String(20), default='offline')
    email_key: Mapped[str] = mapped_column(String(255), nullable=False)
    username_key: Mapped[str] = mapped_column(String(150), nullable=False)
    email_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    onboarding: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    onboarding_completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    @validates('email', 'nom_utilisateur')
    def normalize_identity(self, key, value):
        if value is not None:
            value = value.strip()
            setattr(self, 'email_key' if key == 'email' else 'username_key', value.casefold())
        return value

    @property
    def email_verified(self):
        return self.email_verified_at is not None
    roles: Mapped[list['Role']] = relationship('Role', secondary=role_utilisateur, back_populates='membres')
```
