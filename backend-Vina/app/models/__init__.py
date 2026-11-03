# app/models/__init__.py
from app.core.database import Base
from app.models.user import Utilisateur
from app.models.project import Projet, Affectation
from app.models.task import Tache, SousTache, TacheDependance, AffectationTache
from app.models.framework import CadreLogique, ObjectifSpecifique, Resultat, Activite, Jalon, Livrable
from app.models.chat_report import Chat, Alerte, PortailToken
from app.models.evaluation import (
    Evaluation, EvaluationCritere, Recommandation, Indicateur, IndicateurValeur, Risque
)
from app.models.phase import Phase
from app.models.role import Role, Couleur, role_utilisateur
from app.models.ai import AIGeneration
from app.models.mail import RegistrationRequest, ProjectInvitation, UserMailAccount, MailEvent
