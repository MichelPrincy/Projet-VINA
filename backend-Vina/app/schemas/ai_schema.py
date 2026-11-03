"""Contrats communs à tous les fournisseurs ; sorties validées avant stockage."""
from typing import Annotated, Literal
from pydantic import BaseModel, ConfigDict, Field, model_validator
from app.schemas.evaluation_schema import CritereIn, RisqueBase

Text = Annotated[str, Field(min_length=1, max_length=4000)]
Name = Annotated[str, Field(min_length=1, max_length=150)]
DateText = Annotated[str, Field(max_length=100)]
Kind = Literal["plan", "phases", "tasks", "subtasks", "evaluation", "risks",
               "indicators", "framework", "recommendations", "report", "meeting", "question", "changes", "chat"]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class GenerationRequest(StrictModel):
    kind: Kind
    instructions: str = Field(default="", max_length=12000)
    phase_id: int | None = None
    task_id: int | None = None
    evaluation_id: int | None = None
    reply_to_id: int | None = Field(default=None, gt=0)

    @model_validator(mode="after")
    def scope(self):
        if self.reply_to_id is not None and self.kind != "chat":
            raise ValueError("reply_to_id est réservé aux conversations")
        if self.kind == "chat" and not self.instructions:
            raise ValueError("Un message est obligatoire")
        if self.kind == "subtasks" and self.task_id is None:
            raise ValueError("task_id est obligatoire pour suggérer des sous-tâches")
        if self.kind == "recommendations" and self.evaluation_id is None:
            raise ValueError("evaluation_id est obligatoire pour les recommandations")
        return self


class TaskSuggestion(StrictModel):
    title: Name
    detail: str = Field(default="", max_length=4000)
    charge_estimee: float | None = Field(default=None, ge=0, le=100000, allow_inf_nan=False)
    priorite: Literal["Basse", "Moyenne", "Elevée", "Urgent"] = "Moyenne"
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

    @model_validator(mode="after")
    def complete(self):
        if len({c.critere for c in self.criteres}) != 6:
            raise ValueError("Les six critères OCDE doivent être distincts")
        return self


class RisksOutput(StrictModel):
    risks: list[RisqueBase] = Field(min_length=1, max_length=30)


class IndicatorSuggestion(StrictModel):
    nom_indicateur: Name
    valeur_reference: float = Field(allow_inf_nan=False)
    valeur_cible: float = Field(allow_inf_nan=False)
    date_cible: Annotated[str, Field(max_length=50)] | None = None
    unite: Annotated[str, Field(max_length=50)] | None = None
    frequence: Literal["Hebdomadaire", "Mensuel", "Trimestriel"] = "Mensuel"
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
    action: Literal["create", "update", "delete"]
    entity: Literal["projet", "phase", "tache", "soustache", "role", "cadre", "objectif",
                    "resultat", "activite", "jalon", "livrable", "evaluation", "recommandation",
                    "indicateur", "valeur", "risque"]
    id: int | str | None = None
    ref: Annotated[str, Field(pattern=r"^[a-zA-Z][a-zA-Z0-9_]{0,39}$")] | None = None
    data: dict = Field(default_factory=dict)
    reason: Text

    @model_validator(mode="after")
    def valid_operation(self):
        if self.action != "create" and self.id is None:
            raise ValueError("Identifiant requis pour modifier ou supprimer")
        if self.action == "create" and self.id is not None:
            raise ValueError("La base attribue les identifiants de création")
        if self.action == "delete" and self.data:
            raise ValueError("Une suppression ne reçoit pas de données")
        if self.action != "delete" and not self.data:
            raise ValueError("Données de modification requises")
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


OUTPUTS = {
    "chat": ChatOutput,
    "changes": ChangesOutput,
    "plan": PlanOutput, "phases": PlanOutput, "tasks": TasksOutput,
    "subtasks": SubtasksOutput, "evaluation": EvaluationOutput,
    "risks": RisksOutput, "indicators": IndicatorsOutput, "framework": FrameworkOutput,
    "recommendations": RecommendationsOutput,
    "report": NarrativeOutput, "meeting": NarrativeOutput, "question": NarrativeOutput,
}


class Approval(StrictModel):
    confirm: Literal[True]
    # Révision humaine complète de la proposition, facultative.
    output: dict | None = None
    revision: str | None = None


class ReportTransition(StrictModel):
    action: Literal["review", "validate", "publish"]
    confirm: Literal[True]


class PortfolioQuestion(StrictModel):
    question: Text
    project_ids: list[int] = Field(min_length=1, max_length=10)
