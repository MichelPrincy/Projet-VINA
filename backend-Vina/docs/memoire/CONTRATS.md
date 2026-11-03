# Contrats Pydantic

Extraction statique exhaustive des schémas. Les classes dupliquées dans project_schema.py ne remplacent pas celles importées par les routes des tâches et utilisateurs. Les héritages portent les champs communs.

## ai_schema.py

```python
"""Contrats communs à tous les fournisseurs ; sorties validées avant stockage."""
from typing import Annotated, Literal
from pydantic import BaseModel, ConfigDict, Field, model_validator
from app.schemas.evaluation_schema import CritereIn, RisqueBase
Text = Annotated[str, Field(min_length=1, max_length=4000)]
Name = Annotated[str, Field(min_length=1, max_length=150)]
DateText = Annotated[str, Field(max_length=100)]
Kind = Literal['plan', 'phases', 'tasks', 'subtasks', 'evaluation', 'risks', 'indicators', 'framework', 'recommendations', 'report', 'meeting', 'question', 'changes', 'chat']

class StrictModel(BaseModel):
    model_config = ConfigDict(extra='forbid', str_strip_whitespace=True)

class GenerationRequest(StrictModel):
    kind: Kind
    instructions: str = Field(default='', max_length=12000)
    phase_id: int | None = None
    task_id: int | None = None
    evaluation_id: int | None = None
    reply_to_id: int | None = Field(default=None, gt=0)

    @model_validator(mode='after')
    def scope(self):
        if self.reply_to_id is not None and self.kind != 'chat':
            raise ValueError('reply_to_id est réservé aux conversations')
        if self.kind == 'chat' and (not self.instructions):
            raise ValueError('Un message est obligatoire')
        if self.kind == 'subtasks' and self.task_id is None:
            raise ValueError('task_id est obligatoire pour suggérer des sous-tâches')
        if self.kind == 'recommendations' and self.evaluation_id is None:
            raise ValueError('evaluation_id est obligatoire pour les recommandations')
        return self

class TaskSuggestion(StrictModel):
    title: Name
    detail: str = Field(default='', max_length=4000)
    charge_estimee: float | None = Field(default=None, ge=0, le=100000, allow_inf_nan=False)
    priorite: Literal['Basse', 'Moyenne', 'Elevée', 'Urgent'] = 'Moyenne'
    date_debut: DateText | None = None
    date_fin: DateText | None = None
    due_date: DateText | None = None
    subtasks: list[Name] = Field(default_factory=list, max_length=30)

class PhaseSuggestion(StrictModel):
    nom_phase: Name
    date_debut: Annotated[str, Field(max_length=50)] | None = None
    date_fin: Annotated[str, Field(max_length=50)] | None = None
    tasks: list[TaskSuggestion] = Field(default_factory=list, max_length=30)

class PlanOutput(StrictModel):
    phases: list[PhaseSuggestion] = Field(min_length=1, max_length=20)

class TasksOutput(StrictModel):
    tasks: list[TaskSuggestion] = Field(min_length=1, max_length=50)

class SubtasksOutput(StrictModel):
    subtasks: list[Name] = Field(min_length=1, max_length=50)

class EvaluationOutput(StrictModel):
    commentaires: Text
    criteres: list[CritereIn] = Field(min_length=6, max_length=6)

    @model_validator(mode='after')
    def complete(self):
        if len({c.critere for c in self.criteres}) != 6:
            raise ValueError('Les six critères OCDE doivent être distincts')
        return self

class RisksOutput(StrictModel):
    risks: list[RisqueBase] = Field(min_length=1, max_length=30)

class IndicatorSuggestion(StrictModel):
    nom_indicateur: Name
    valeur_reference: float = Field(allow_inf_nan=False)
    valeur_cible: float = Field(allow_inf_nan=False)
    date_cible: Annotated[str, Field(max_length=50)] | None = None
    unite: Annotated[str, Field(max_length=50)] | None = None
    frequence: Literal['Hebdomadaire', 'Mensuel', 'Trimestriel'] = 'Mensuel'
    source_verification: Text

class IndicatorsOutput(StrictModel):
    indicators: list[IndicatorSuggestion] = Field(min_length=1, max_length=30)

class ResultSuggestion(StrictModel):
    libelle: Text
    activites: list[Text] = Field(default_factory=list, max_length=30)

class ObjectiveSuggestion(StrictModel):
    libelle: Text
    resultats: list[ResultSuggestion] = Field(default_factory=list, max_length=20)

class FrameworkOutput(StrictModel):
    objectif_general: Text
    objectifs_specifiques: list[ObjectiveSuggestion] = Field(min_length=1, max_length=20)

class RecommendationsOutput(StrictModel):
    recommendations: list[Text] = Field(min_length=1, max_length=30)

class Paragraph(StrictModel):
    texte: Text
    sources: list[str] = Field(min_length=1, max_length=30)

class NarrativeOutput(StrictModel):
    titre: Name
    sections: list[Paragraph] = Field(min_length=1, max_length=20)
    limites: list[Text] = Field(default_factory=list, max_length=20)

class ProjectOperation(StrictModel):
    action: Literal['create', 'update', 'delete']
    entity: Literal['projet', 'phase', 'tache', 'soustache', 'role', 'cadre', 'objectif', 'resultat', 'activite', 'jalon', 'livrable', 'evaluation', 'recommandation', 'indicateur', 'valeur', 'risque']
    id: int | str | None = None
    ref: Annotated[str, Field(pattern='^[a-zA-Z][a-zA-Z0-9_]{0,39}$')] | None = None
    data: dict = Field(default_factory=dict)
    reason: Text

    @model_validator(mode='after')
    def valid_operation(self):
        if self.action != 'create' and self.id is None:
            raise ValueError('Identifiant requis pour modifier ou supprimer')
        if self.action == 'create' and self.id is not None:
            raise ValueError('La base attribue les identifiants de création')
        if self.action == 'delete' and self.data:
            raise ValueError('Une suppression ne reçoit pas de données')
        if self.action != 'delete' and (not self.data):
            raise ValueError('Données de modification requises')
        return self

class ChangesOutput(StrictModel):
    resume: Text
    operations: list[ProjectOperation] = Field(min_length=1, max_length=60)

class ChatSection(Paragraph):
    titre: Name

class ChatOutput(StrictModel):
    titre: Name
    reponse: Text
    sources: list[str] = Field(min_length=1, max_length=30)
    sections: list[ChatSection] = Field(default_factory=list, max_length=12)
    operations: list[ProjectOperation] = Field(default_factory=list, max_length=60)
    suggestions: list[Annotated[str, Field(min_length=1, max_length=300)]] = Field(default_factory=list, max_length=4)
    limites: list[Text] = Field(default_factory=list, max_length=12)
OUTPUTS = {'chat': ChatOutput, 'changes': ChangesOutput, 'plan': PlanOutput, 'phases': PlanOutput, 'tasks': TasksOutput, 'subtasks': SubtasksOutput, 'evaluation': EvaluationOutput, 'risks': RisksOutput, 'indicators': IndicatorsOutput, 'framework': FrameworkOutput, 'recommendations': RecommendationsOutput, 'report': NarrativeOutput, 'meeting': NarrativeOutput, 'question': NarrativeOutput}

class Approval(StrictModel):
    confirm: Literal[True]
    output: dict | None = None
    revision: str | None = None

class ReportTransition(StrictModel):
    action: Literal['review', 'validate', 'publish']
    confirm: Literal[True]

class PortfolioQuestion(StrictModel):
    question: Text
    project_ids: list[int] = Field(min_length=1, max_length=10)
```

## chat_schema.py

```python
from pydantic import BaseModel, ConfigDict
from typing import Optional, Literal
ChatChannel = Literal['general', 'sprint', 'tech', 'direction']

class ChatMessageCreate(BaseModel):
    id_utilisateur: int
    id_projet: int
    message: str
    channel: ChatChannel = 'general'

class ChatMessageResponse(BaseModel):
    id_chat: int
    id_utilisateur: int
    id_projet: int
    message: str
    channel: ChatChannel
    sender_name: Optional[str] = None
    sender_avatar: Optional[str] = None
    created_at: Optional[str] = None
    model_config = ConfigDict(from_attributes=True)
```

## evaluation_schema.py

```python
from pydantic import BaseModel, ConfigDict, Field, computed_field, field_serializer
from typing import Optional, List, Literal
from datetime import datetime
StatutEvaluation = Literal['Brouillon', 'Validé', 'Archivé']
TypeEvaluation = Literal['Mi-parcours', 'Finale']
CritereOCDE = Literal['Pertinence', 'Cohérence', 'Efficacité', 'Efficience', 'Impact', 'Durabilité']
StatutRecommandation = Literal['Ouverte', 'En cours', 'Clôturée']
FrequenceIndicateur = Literal['Hebdomadaire', 'Mensuel', 'Trimestriel']
TypeRisque = Literal['Risque', 'Problème']
ImpactRisque = Literal['Bas', 'Moyen', 'Élevé', 'Critique']
ProbabiliteRisque = Literal['Faible', 'Moyenne', 'Forte']
StatutRisque = Literal['Actif', 'Sous contrôle', 'Clôturé']

def _utc_iso(value: Optional[datetime]) -> Optional[str]:
    """Les dates sont stockées en UTC sans fuseau : on ajoute Z pour que les clients les lisent correctement."""
    return value.isoformat() + 'Z' if value else None

class CritereIn(BaseModel):
    critere: CritereOCDE
    score: int = Field(ge=1, le=5)
    argumentaire: str = Field(min_length=1)

class CritereOut(BaseModel):
    id_critere: int
    critere: str
    score: int
    argumentaire: str
    model_config = ConfigDict(from_attributes=True)

class RecommandationCreate(BaseModel):
    libelle: str = Field(min_length=1)
    id_responsable: Optional[int] = None
    echeance: Optional[str] = None

class RecommandationUpdate(BaseModel):
    libelle: Optional[str] = Field(default=None, min_length=1)
    id_responsable: Optional[int] = None
    echeance: Optional[str] = None
    statut: Optional[StatutRecommandation] = None

class RecommandationResponse(BaseModel):
    id_recommandation: int
    id_evaluation: int
    libelle: str
    id_responsable: Optional[int] = None
    responsable_nom: Optional[str] = None
    echeance: Optional[str] = None
    statut: str
    model_config = ConfigDict(from_attributes=True)

class EvaluationBase(BaseModel):
    commentaires: Optional[str] = None
    statut: StatutEvaluation = 'Brouillon'
    type_evaluation: TypeEvaluation = 'Mi-parcours'

class EvaluationCreate(EvaluationBase):
    id_projet: int
    criteres: List[CritereIn] = []

class EvaluationUpdate(BaseModel):
    commentaires: Optional[str] = None
    statut: Optional[StatutEvaluation] = None
    type_evaluation: Optional[TypeEvaluation] = None
    criteres: Optional[List[CritereIn]] = None

class EvaluationResponse(BaseModel):
    id_evaluation: int
    id_projet: int
    id_evaluateur: Optional[int] = None
    evaluateur_nom: Optional[str] = None
    type_evaluation: str
    statut: Optional[str] = None
    commentaires: Optional[str] = None
    score_global: Optional[float] = None
    date_evaluation: Optional[datetime] = None
    criteres: List[CritereOut] = []
    recommandations: List[RecommandationResponse] = []
    model_config = ConfigDict(from_attributes=True)

    @field_serializer('date_evaluation')
    def _serialize_date(self, value: Optional[datetime]) -> Optional[str]:
        return _utc_iso(value)

class IndicateurCreate(BaseModel):
    id_projet: int
    nom_indicateur: str = Field(min_length=1)
    valeur_reference: float = 0.0
    valeur_cible: float
    date_cible: Optional[str] = None
    unite: Optional[str] = None
    frequence: FrequenceIndicateur = 'Mensuel'
    source_verification: Optional[str] = None

class IndicateurUpdate(BaseModel):
    """La valeur actuelle n'est pas modifiable ici : elle vient du journal des saisies (POST .../valeurs)."""
    nom_indicateur: Optional[str] = Field(default=None, min_length=1)
    valeur_reference: Optional[float] = None
    valeur_cible: Optional[float] = None
    date_cible: Optional[str] = None
    unite: Optional[str] = None
    frequence: Optional[FrequenceIndicateur] = None
    source_verification: Optional[str] = None

class IndicateurResponse(BaseModel):
    id_indicateur: int
    id_projet: int
    nom_indicateur: str
    valeur_reference: float
    valeur_cible: float
    valeur_actuelle: Optional[float] = 0.0
    date_cible: Optional[str] = None
    unite: Optional[str] = None
    frequence: Optional[str] = None
    source_verification: Optional[str] = None
    model_config = ConfigDict(from_attributes=True)

    @computed_field
    @property
    def progression(self) -> float:
        """Atteinte de la cible en % : (actuelle - référence) / (cible - référence), bornée à 0-100."""
        reference, cible = (self.valeur_reference, self.valeur_cible)
        actuelle = self.valeur_actuelle if self.valeur_actuelle is not None else reference
        if cible == reference:
            return 100.0 if actuelle >= cible else 0.0
        pourcentage = (actuelle - reference) / (cible - reference) * 100
        return round(max(0.0, min(100.0, pourcentage)), 1)

class ValeurCreate(BaseModel):
    valeur: float
    commentaire: Optional[str] = None

class ValeurResponse(BaseModel):
    id_valeur: int
    id_indicateur: int
    valeur: float
    date_saisie: Optional[datetime] = None
    id_utilisateur: Optional[int] = None
    auteur_nom: Optional[str] = None
    commentaire: Optional[str] = None
    model_config = ConfigDict(from_attributes=True)

    @field_serializer('date_saisie')
    def _serialize_date(self, value: Optional[datetime]) -> Optional[str]:
        return _utc_iso(value)
_PROBABILITE_POINTS = {'Faible': 1, 'Moyenne': 2, 'Forte': 3}
_IMPACT_POINTS = {'Bas': 1, 'Moyen': 2, 'Élevé': 3, 'Critique': 4}

class RisqueBase(BaseModel):
    type_item: TypeRisque = 'Risque'
    intitule: str = Field(min_length=1)
    description: Optional[str] = None
    impact: ImpactRisque = 'Moyen'
    probabilite: ProbabiliteRisque = 'Moyenne'
    plan_mitigation: Optional[str] = None
    statut: StatutRisque = 'Actif'
    id_proprietaire: Optional[int] = None
    escalade: bool = False

class RisqueCreate(RisqueBase):
    id_projet: int

class RisqueUpdate(BaseModel):
    type_item: Optional[TypeRisque] = None
    intitule: Optional[str] = Field(default=None, min_length=1)
    description: Optional[str] = None
    impact: Optional[ImpactRisque] = None
    probabilite: Optional[ProbabiliteRisque] = None
    plan_mitigation: Optional[str] = None
    statut: Optional[StatutRisque] = None
    id_proprietaire: Optional[int] = None
    escalade: Optional[bool] = None

class RisqueResponse(BaseModel):
    id_risque: int
    id_projet: int
    type_item: str
    intitule: str
    description: Optional[str] = None
    impact: Optional[str] = None
    probabilite: Optional[str] = None
    plan_mitigation: Optional[str] = None
    statut: Optional[str] = None
    id_proprietaire: Optional[int] = None
    proprietaire_nom: Optional[str] = None
    escalade: bool = False
    model_config = ConfigDict(from_attributes=True)

    @computed_field
    @property
    def criticite_score(self) -> int:
        """Criticité = probabilité (1-3) x impact (1-4)."""
        return _PROBABILITE_POINTS.get(self.probabilite or '', 2) * _IMPACT_POINTS.get(self.impact or '', 2)

    @computed_field
    @property
    def criticite_niveau(self) -> str:
        score = self.criticite_score
        if score >= 9:
            return 'Critique'
        if score >= 6:
            return 'Élevé'
        if score >= 3:
            return 'Moyen'
        return 'Faible'
```

## framework_schema.py

```python
from pydantic import BaseModel, ConfigDict
from typing import Optional, List, Literal

class MatriceFields(BaseModel):
    indicateurs: Optional[str] = None
    source_verification: Optional[str] = None
    hypotheses: Optional[str] = None

class ActiviteBase(MatriceFields):
    libelle: str

class ActiviteCreate(ActiviteBase):
    id_resultat: int

class ActiviteUpdate(MatriceFields):
    libelle: Optional[str] = None

class ActiviteResponse(ActiviteBase):
    id_activite: int
    id_resultat: int
    model_config = ConfigDict(from_attributes=True)

class ResultatBase(MatriceFields):
    libelle: str

class ResultatCreate(ResultatBase):
    id_objectif_specifique: int

class ResultatUpdate(MatriceFields):
    libelle: Optional[str] = None

class ResultatResponse(ResultatBase):
    id_resultat: int
    id_objectif_specifique: int
    activites: List[ActiviteResponse] = []
    model_config = ConfigDict(from_attributes=True)

class ObjectifSpecifiqueBase(MatriceFields):
    libelle: str

class ObjectifSpecifiqueCreate(ObjectifSpecifiqueBase):
    id_cadre_logique: int

class ObjectifSpecifiqueUpdate(MatriceFields):
    libelle: Optional[str] = None

class ObjectifSpecifiqueResponse(ObjectifSpecifiqueBase):
    id_objectif_specifique: int
    id_cadre_logique: int
    resultats: List[ResultatResponse] = []
    model_config = ConfigDict(from_attributes=True)

class CadreLogiqueBase(MatriceFields):
    objectif_general: str

class CadreLogiqueCreate(CadreLogiqueBase):
    id_projet: int

class CadreLogiqueUpdate(MatriceFields):
    objectif_general: Optional[str] = None

class CadreLogiqueResponse(CadreLogiqueBase):
    id_cadre_logique: int
    id_projet: int
    objectifs_specifiques: List[ObjectifSpecifiqueResponse] = []
    model_config = ConfigDict(from_attributes=True)
LivrableStatut = Literal['À faire', 'En cours', 'Livré']

class LivrableCreate(BaseModel):
    nom_livrable: str
    statut: LivrableStatut = 'En cours'
    id_jalon: Optional[int] = None

class LivrableUpdate(BaseModel):
    nom_livrable: Optional[str] = None
    statut: Optional[LivrableStatut] = None

class LivrableResponse(BaseModel):
    id_livrable: int
    id_jalon: int
    nom_livrable: str
    statut: Optional[str] = None
    model_config = ConfigDict(from_attributes=True)
JalonStatut = Literal['À venir', 'Atteint', 'En retard']

class JalonCreate(BaseModel):
    id_phase: int
    nom_jalon: str
    date_echeance: Optional[str] = None
    statut: JalonStatut = 'À venir'

class JalonUpdate(BaseModel):
    id_phase: Optional[int] = None
    nom_jalon: Optional[str] = None
    date_echeance: Optional[str] = None
    statut: Optional[JalonStatut] = None

class JalonResponse(BaseModel):
    id_jalon: int
    id_phase: int
    nom_jalon: str
    date_echeance: Optional[str] = None
    statut: Optional[str] = None
    livrables: List[LivrableResponse] = []
    model_config = ConfigDict(from_attributes=True)
```

## mail_schema.py

```python
from typing import Annotated, Literal
from pydantic import BaseModel, ConfigDict, EmailStr, Field, SecretStr, field_validator, ValidationInfo

class Strict(BaseModel):
    model_config = ConfigDict(extra='forbid', str_strip_whitespace=True)

class OnboardingAnswers(Strict):
    role: str = Field(min_length=1, max_length=200)
    projectDomain: str = Field(min_length=1, max_length=300)
    priorityGoal: str = Field(min_length=1, max_length=500)
    teamSize: str = Field(min_length=1, max_length=200)

class RegistrationStart(Strict):
    nom_utilisateur: str = Field(min_length=2, max_length=150)
    email: EmailStr = Field(max_length=255)
    motdepasse: SecretStr
    invitation_token: str | None = Field(default=None, min_length=30, max_length=200)

    @field_validator('motdepasse')
    @classmethod
    def password_size(cls, value):
        if len(value.get_secret_value()) < 8 or len(value.get_secret_value().encode()) > 72:
            raise ValueError('Le mot de passe doit contenir au moins 8 caractères et au plus 72 octets UTF-8.')
        return value

    @field_validator('nom_utilisateur', 'email')
    @classmethod
    def normalized_length(cls, value, info: ValidationInfo):
        if info.field_name == 'nom_utilisateur' and '@' in str(value):
            raise ValueError("Le nom d'utilisateur ne doit pas être une adresse e-mail.")
        if len(str(value).casefold()) > (255 if info.field_name == 'email' else 150):
            raise ValueError('Identifiant trop long après normalisation.')
        return value

class LinkToken(Strict):
    token: str = Field(min_length=30, max_length=200)

class RegistrationComplete(LinkToken):
    answers: OnboardingAnswers

class InvitationCreate(Strict):
    email: EmailStr = Field(max_length=255)
    privilege: Literal['admin', 'editor', 'viewer'] = 'viewer'

class PrivilegeChange(Strict):
    privilege: Literal['admin', 'editor', 'viewer']

class MailAccountInput(Strict):
    app_password: SecretStr

    @field_validator('app_password')
    @classmethod
    def app_password_not_empty(cls, value):
        if not 8 <= len(value.get_secret_value().replace(' ', '')) <= 200:
            raise ValueError("Renseignez un mot de passe d'application Gmail valide.")
        return value
```

## phase_schema.py

```python
from pydantic import BaseModel, ConfigDict
from typing import Optional, Literal
StatutPhase = Literal['À venir', 'En cours', 'Terminée']

class PhaseBase(BaseModel):
    nom_phase: str
    date_debut: Optional[str] = None
    date_fin: Optional[str] = None
    statut: StatutPhase = 'À venir'

class PhaseCreate(PhaseBase):
    id_projet: int

class PhaseUpdate(BaseModel):
    nom_phase: Optional[str] = None
    date_debut: Optional[str] = None
    date_fin: Optional[str] = None
    statut: Optional[StatutPhase] = None

class PhaseResponse(PhaseBase):
    id_phase: int
    id_projet: int
    model_config = ConfigDict(from_attributes=True)
```

## project_schema.py

```python
from pydantic import BaseModel, ConfigDict, EmailStr, Field
from typing import Literal, Optional, List
ThemeMode = Literal['dark', 'light']
UserPrivilege = Literal['Administrateur', 'Éditeur', 'Lecteur']
TaskStatus = Literal['a_faire', 'en_cours', 'a_valider', 'termine']
PriorityLevel = Literal['Basse', 'Moyenne', 'Elevée', 'Urgent']
ProjectHealth = Literal['Excellente', 'Bonne', 'Attention', 'Critique']

class UserBase(BaseModel):
    nom_utilisateur: str
    email: EmailStr
    niveau_acces: UserPrivilege = 'Lecteur'
    avatar: Optional[str] = None
    status: Literal['online', 'busy', 'offline'] = 'offline'

class UserCreate(UserBase):
    motdepasse: str

class UserResponse(UserBase):
    id_utilisateur: int
    model_config = ConfigDict(from_attributes=True)

class SubTaskBase(BaseModel):
    nom_soustache: str
    status_s: bool = False

class SubTaskCreate(SubTaskBase):
    pass

class SubTaskResponse(SubTaskBase):
    id_soustache: int
    model_config = ConfigDict(from_attributes=True)

class TaskBase(BaseModel):
    title: str
    detail: Optional[str] = None
    statut: TaskStatus = 'a_faire'
    priorite: PriorityLevel = 'Moyenne'
    date_debut: Optional[str] = None
    date_fin: Optional[str] = None
    due_date: Optional[str] = None
    charge_estimee: Optional[float] = None

class TaskCreate(TaskBase):
    id_projet: int
    id_assigned_to: Optional[int] = None

class TaskResponse(TaskBase):
    id_tache: int
    id_projet: int
    subtasks: List[SubTaskResponse] = []
    model_config = ConfigDict(from_attributes=True)

class ProjectBase(BaseModel):
    nom_projet: str
    key: Optional[str] = None
    description: Optional[str] = None
    client: Optional[str] = None
    datedebut: Optional[str] = None
    date_fin: Optional[str] = None
    budget_prevu: Optional[float] = 0.0
    status: Optional[str] = 'En cours'
    typologie: Optional[str] = None
    sante: Optional[str] = 'Excellente'
    progress: Optional[float] = 0.0
    membres_equipe: Optional[List[int]] = []

class ProjectCreate(ProjectBase):
    id_utilisateur: int
    model_config = ConfigDict(extra='forbid')

class TaskSummary(BaseModel):
    """Nombre de tâches du projet par statut (sert au calcul de la progression)."""
    a_faire: int = 0
    en_cours: int = 0
    a_valider: int = 0
    termine: int = 0
    total: int = 0

class ProjectResponse(ProjectBase):
    id_projet: int
    id_utilisateur: int
    my_privilege: Literal['admin', 'editor', 'viewer'] = 'viewer'
    member_privileges: dict[str, Literal['admin', 'editor', 'viewer']] = Field(default_factory=dict)
    permissions: dict[str, bool] = Field(default_factory=dict)
    resume_taches: TaskSummary = Field(default_factory=TaskSummary)
    model_config = ConfigDict(from_attributes=True)
```

## role_schema.py

```python
from pydantic import BaseModel, ConfigDict
from typing import Optional, List
from app.schemas.user_schema import UserResponse

class CouleurBase(BaseModel):
    valeur: str

class CouleurResponse(CouleurBase):
    id_couleur: int
    model_config = ConfigDict(from_attributes=True)

class RoleBase(BaseModel):
    nom_role: str
    id_couleur: Optional[int] = None

class RoleCreate(RoleBase):
    id_projet: int
    id_utilisateurs: List[int] = []

class RoleUpdate(BaseModel):
    nom_role: Optional[str] = None
    id_couleur: Optional[int] = None
    id_utilisateurs: Optional[List[int]] = None

class RoleResponse(RoleBase):
    id_role: int
    id_projet: int
    couleur: Optional[CouleurResponse] = None
    membres: List[UserResponse] = []
    model_config = ConfigDict(from_attributes=True)
```

## task_schema.py

```python
from pydantic import BaseModel, ConfigDict, Field
from typing import Optional, List, Literal
from app.schemas.role_schema import RoleResponse
TaskStatus = Literal['a_faire', 'en_cours', 'a_valider', 'termine']
PriorityLevel = Literal['Basse', 'Moyenne', 'Elevée', 'Urgent']

class SubTaskBase(BaseModel):
    nom_soustache: str
    status_s: bool = False

class SubTaskCreate(SubTaskBase):
    pass

class SubTaskUpdate(BaseModel):
    nom_soustache: Optional[str] = None
    status_s: Optional[bool] = None

class SubTaskResponse(SubTaskBase):
    id_soustache: int
    id_tache: int
    model_config = ConfigDict(from_attributes=True)

class TaskBase(BaseModel):
    title: str
    detail: Optional[str] = None
    statut: TaskStatus = 'a_faire'
    priorite: PriorityLevel = 'Moyenne'
    date_debut: Optional[str] = Field(default=None, max_length=100)
    date_fin: Optional[str] = Field(default=None, max_length=100)
    due_date: Optional[str] = Field(default=None, max_length=100)
    charge_estimee: Optional[float] = None
    id_role: Optional[int] = None
    id_phase: Optional[int] = None

class TaskCreate(TaskBase):
    id_projet: int

class TaskUpdate(BaseModel):
    title: Optional[str] = None
    detail: Optional[str] = None
    statut: Optional[TaskStatus] = None
    priorite: Optional[PriorityLevel] = None
    date_debut: Optional[str] = Field(default=None, max_length=100)
    date_fin: Optional[str] = Field(default=None, max_length=100)
    due_date: Optional[str] = Field(default=None, max_length=100)
    charge_estimee: Optional[float] = None
    id_role: Optional[int] = None
    id_phase: Optional[int] = None

class TaskStatusUpdate(BaseModel):
    statut: TaskStatus

class TaskResponse(TaskBase):
    id_tache: int
    id_projet: int
    role: Optional[RoleResponse] = None
    subtasks: List[SubTaskResponse] = []
    model_config = ConfigDict(from_attributes=True)
```

## user_schema.py

```python
from pydantic import BaseModel, EmailStr, ConfigDict
from typing import Optional, Literal
from app.schemas.mail_schema import OnboardingAnswers
CompanyType = Literal['ALTIORA CONNECT', 'E PREST']
UserPrivilege = Literal['Administrateur', 'Éditeur', 'Lecteur']
UserStatus = Literal['online', 'busy', 'offline']

class UserBase(BaseModel):
    nom_utilisateur: str
    email: EmailStr
    niveau_acces: UserPrivilege = 'Lecteur'
    avatar: Optional[str] = None
    status: UserStatus = 'offline'

class UserCreate(UserBase):
    motdepasse: str

class UserLogin(BaseModel):
    """Schéma pour la connexion (authentification)"""
    login: str
    motdepasse: str

class UserUpdate(BaseModel):
    nom_utilisateur: Optional[str] = None
    email: Optional[EmailStr] = None
    motdepasse: Optional[str] = None
    niveau_acces: Optional[UserPrivilege] = None
    avatar: Optional[str] = None
    status: Optional[UserStatus] = None
    onboarding: Optional[OnboardingAnswers] = None

class UserResponse(UserBase):
    id_utilisateur: int
    model_config = ConfigDict(from_attributes=True)

class UserPrivateResponse(UserResponse):
    onboarding: dict | None = None
    email_verified: bool = False

class Token(BaseModel):
    access_token: str
    token_type: str = 'bearer'

class TokenData(BaseModel):
    user_id: Optional[int] = None
```
