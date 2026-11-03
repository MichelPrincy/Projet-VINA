export type ColumnId = 'todo' | 'in_progress' | 'review' | 'done';
export type ProjectPrivilege = 'admin' | 'editor' | 'viewer';

export interface User {
  id: string;
  name: string;
  email: string;
  avatar: string;
  role: string;
  initials: string;
  username?: string;
  onboarding?: OnboardingAnswers | null;
  emailVerified?: boolean;
}

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface ProjectRole {
  id: string;
  name: string;
  color: string; // e.g. '#2563eb', '#d97706', '#059669', '#7c3aed', '#db2777', '#0891b2', '#ea580c'
  memberIds: string[]; // IDs of assigned team members
  colorId?: number; // id_couleur côté backend
}

export interface Task {
  id: string;
  phaseId: string;
  columnId: ColumnId;
  title: string;
  description: string;
  priority: 'Basse' | 'Moyenne' | 'Haute' | 'Urgente';
  assignee?: User; // 1er membre du rôle de la tâche (le backend n'a pas de champ « assigné »)
  dueDate: string;
  dueDateValue: string; // Texte brut conservé (100 caractères maximum)
  startDateValue?: string;
  endDateValue?: string;
  subtasks: Subtask[];
  tags: string[];
  createdAt: string;
  roleId?: string; // Links to a custom ProjectRole
}

export interface PhysicalDragSession {
  task: Task;
  sourceColumnId: ColumnId;
  cardWidth: number;
  cardHeight: number;
  grabOffsetX: number;
  grabOffsetY: number;
  currentX: number;
  currentY: number;
  angle: number;
  angularVel: number;
}

export interface Phase {
  id: string;
  title: string;
  order: number;
  status: 'À venir' | 'En cours' | 'Terminé';
  description: string;
  deliverables: string[];
  startDate: string;
  endDate: string;
  startDateValue: string; // YYYY-MM-DD ou '' (pour l'édition)
  endDateValue: string;
}

export type DeliverableStatus = 'À faire' | 'En cours' | 'Livré';
export type MilestoneStatus = 'À venir' | 'Atteint' | 'En retard';

export interface Deliverable {
  id: string;
  title: string;
  status: DeliverableStatus;
}

export interface PlanningMilestone {
  id: string;
  title: string;
  date: string; // date d'échéance (affichage)
  phaseId: string;
  status: MilestoneStatus;
  deliverables: Deliverable[];
}

export type ChatChannel = 'general' | 'sprint' | 'tech' | 'direction';

export interface ChatMessage {
  id: string;
  sender: User;
  text: string;
  timestamp: string; // ISO 8601 (UTC)
  channel: ChatChannel;
}

/* ---------- Évaluations (grille OCDE-CAD) ---------- */
export type OecdCriterion = 'Pertinence' | 'Cohérence' | 'Efficacité' | 'Efficience' | 'Impact' | 'Durabilité';
export type EvaluationType = 'Mi-parcours' | 'Finale';
export type EvaluationStatus = 'Brouillon' | 'Validé' | 'Archivé';
export type RecommendationStatus = 'Ouverte' | 'En cours' | 'Clôturée';

export interface EvaluationCriterion {
  id: string;
  criterion: OecdCriterion;
  score: number; // 1 à 5
  argument: string;
}

export interface Recommendation {
  id: string;
  evaluationId: string;
  title: string;
  responsibleId: string | null;
  responsibleName: string;
  dueDate: string; // YYYY-MM-DD ou ''
  status: RecommendationStatus;
}

export interface ProjectEvaluation {
  id: string;
  type: EvaluationType;
  status: EvaluationStatus;
  globalScore: number | null; // moyenne des critères, calculée par le serveur
  comments: string;
  evaluatorName: string;
  date: string; // ISO 8601 (UTC)
  criteria: EvaluationCriterion[];
  recommendations: Recommendation[];
}

/* ---------- Indicateurs (KPIs) ---------- */
export type IndicatorFrequency = 'Hebdomadaire' | 'Mensuel' | 'Trimestriel';

export interface ProjectIndicator {
  id: string;
  name: string;
  baseline: number; // valeur de référence
  target: number; // valeur cible
  current: number; // dernière valeur saisie
  unit: string;
  frequency: string;
  targetDate: string; // YYYY-MM-DD ou ''
  verification: string; // source de vérification
  progress: number; // 0 - 100, calculé par le serveur
}

export interface IndicatorValue {
  id: string;
  value: number;
  date: string; // ISO 8601 (UTC)
  authorName: string;
  comment: string;
}

/* ---------- Risques & problèmes ---------- */
export type RiskKind = 'Risque' | 'Problème';
export type RiskImpact = 'Bas' | 'Moyen' | 'Élevé' | 'Critique';
export type RiskProbability = 'Faible' | 'Moyenne' | 'Forte';
export type RiskStatus = 'Actif' | 'Sous contrôle' | 'Clôturé';

export interface ProjectRisk {
  id: string;
  kind: RiskKind;
  title: string;
  description: string;
  impact: RiskImpact;
  probability: RiskProbability;
  mitigation: string;
  status: RiskStatus;
  ownerId: string | null;
  ownerName: string;
  escalated: boolean;
  criticalityScore: number; // probabilité (1-3) x impact (1-4)
  criticalityLevel: string; // Faible | Moyen | Élevé | Critique
}

/** Nombre de tâches par statut, fourni par le backend (progression du projet avant l'ouverture de ses tâches). */
export interface TaskSummary {
  todo: number;
  in_progress: number;
  review: number;
  done: number;
  total: number;
}

/** Colonnes de la matrice du cadre logique, communes aux 4 niveaux. */
export interface LogframeFields {
  indicators: string; // indicateurs objectivement vérifiables
  verification: string; // sources de vérification
  assumptions: string; // hypothèses / risques
}

export interface FrameworkActivity extends LogframeFields {
  id: string;
  title: string;
}

export interface FrameworkResult extends LogframeFields {
  id: string;
  title: string;
  activities: FrameworkActivity[];
}

export interface FrameworkObjective extends LogframeFields {
  id: string;
  title: string;
  results: FrameworkResult[];
}

/** Cadre logique d'un projet : objectif général -> objectifs spécifiques -> résultats -> activités. */
export interface LogicalFrameworkTree extends LogframeFields {
  id: string;
  generalObjective: string;
  objectives: FrameworkObjective[];
}

export interface LogframeItem {
  id: string;
  level: 'Impact / Finalité' | 'Effet / Objectif Spécifique' | 'Produits / Livrables' | 'Activités Clés';
  summary: string;
  indicators: string;
  verification: string;
  assumptions: string;
}

export interface Project {
  myPrivilege?: ProjectPrivilege;
  memberPrivileges?: Record<string, ProjectPrivilege>;
  id: string;
  title: string;
  description: string;
  category: string;
  status: 'En cours' | 'En pause' | 'Livré' | 'Archivé'; // 'Archivé' : projet retiré du portefeuille actif
  key?: string; // clé du projet (ex: ALT-EPREST)
  client?: string;
  health?: import('./ai').ProjectHealth;
  budget: string;
  spent: string;
  startDate: string;
  deadline: string;
  isOwner: boolean;
  ownerId: number; // id du chef de projet
  budgetValue: number; // budget_prevu (nombre)
  startDateValue: string; // datedebut brut (YYYY-MM-DD ou texte ancien)
  deadlineValue: string; // date_fin brut
  memberIds: number[]; // membres_equipe (hors chef de projet)
  healthLabel: string; // sante : Excellente | Bonne | Attention | Critique
  myRole: string;
  collaborators: User[];
  phases: Phase[];
  tasks: Task[];
  milestones: PlanningMilestone[];
  taskSummary: TaskSummary;
  indicators: ProjectIndicator[];
  risks: ProjectRisk[];
  evaluations: ProjectEvaluation[];
  roles: ProjectRole[];
  cadreLogique: LogicalFrameworkTree | null; // null tant que l'objectif général n'est pas défini
}

export interface OnboardingAnswers {
  role: string;
  projectDomain: string;
  priorityGoal: string;
  teamSize: string;
}

export interface TeamInvitation { id: string; email: string; role: string; invitedAt: string; status: 'En attente' | 'Acceptée' | 'Expirée'; inviterName: string; }
