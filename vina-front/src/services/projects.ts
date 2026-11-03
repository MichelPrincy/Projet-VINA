import { Project, User, ProjectPrivilege } from '../types';
import { apiFetch, fetchUsers } from './vinaApi';
import {getProjectHealth} from './alerts';

/* ------------------------------------------------------------------ */
/* Types backend                                                      */
/* ------------------------------------------------------------------ */

/** ProjectResponse renvoyé par le backend. */
export interface ApiProject {
  my_privilege?: ProjectPrivilege;
  member_privileges?: Record<string, ProjectPrivilege>;
  id_projet: number;
  id_utilisateur: number; // chef de projet
  nom_projet: string;
  key: string | null;
  description: string | null;
  client: string | null;
  datedebut: string | null;
  date_fin: string | null;
  budget_prevu: number | null;
  status: string | null;
  typologie: string | null;
  sante: string | null;
  progress: number | null;
  membres_equipe: number[] | null;
  resume_taches?: { a_faire: number; en_cours: number; a_valider: number; termine: number; total: number } | null;
}

/** Données saisies dans le formulaire « Nouveau projet ». */
export interface NewProjectInput {
  title: string;
  description: string;
  category: string; // -> typologie
  client: string;
  key: string;
  startDate: string; // YYYY-MM-DD ou ''
  deadline: string; // YYYY-MM-DD ou ''
  budget: number; // -> budget_prevu
  collaborators: User[]; // -> membres_equipe (hors chef de projet)
}

/* ------------------------------------------------------------------ */
/* Conversions backend <-> front                                      */
/* ------------------------------------------------------------------ */

const PROJECT_STATUSES: Project['status'][] = ['En cours', 'En pause', 'Livré', 'Archivé'];

const formatBudget = (amount: number | null | undefined): string =>
  `${new Intl.NumberFormat('fr-FR').format(amount ?? 0).replace(/[\u202f\u00a0]/g, ' ')} Ar`;

export const formatDate = (value: string | null | undefined, emptyLabel: string): string => {
  if (!value) return emptyLabel;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const date = new Date(`${value}T00:00:00`);
    if (!Number.isNaN(date.getTime())) {
      return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
    }
  }
  return value;
};

/* ------------------------------------------------------------------ */
/* Données locales (le budget consommé n'a pas encore d'endpoint)      */
/* ------------------------------------------------------------------ */

const extrasKey = (projectId: string) => `vina_extras_${projectId}`;

/** Conservé pour compatibilité : plus rien à enregistrer localement tant que le budget consommé n'a pas d'API. */
export const saveProjectExtras = (_project: Project): void => {};

export const clearProjectExtras = (projectId: string): void => {
  try {
    localStorage.removeItem(extrasKey(projectId));
  } catch {
    /* ignore */
  }
};

/* ------------------------------------------------------------------ */
/* Mapping ApiProject -> Project                                       */
/* ------------------------------------------------------------------ */

export const mapApiProject = (p: ApiProject, usersById: Map<string, User>, currentUser: User): Project => {
  const id = String(p.id_projet);
  const isOwner = p.id_utilisateur === Number(currentUser.id);

  const memberIds = Array.from(new Set([p.id_utilisateur, ...(p.membres_equipe ?? [])]));
  const collaborators = memberIds
    .map((memberId) => usersById.get(String(memberId)))
    .filter((u): u is User => Boolean(u));

  return {
    id,
    title: p.nom_projet,
    description: p.description ?? '',
    category: p.typologie || 'Non catégorisé',
    status: PROJECT_STATUSES.includes(p.status as Project['status']) ? (p.status as Project['status']) : 'En cours',
    key: p.key ?? undefined,
    client: p.client ?? undefined,
    budget: formatBudget(p.budget_prevu),
    startDate: formatDate(p.datedebut, '—'),
    deadline: formatDate(p.date_fin, 'Non définie'),
    isOwner,
    myPrivilege: p.my_privilege ?? (isOwner ? "admin" : "viewer"),
    memberPrivileges: p.member_privileges ?? {},
    ownerId: p.id_utilisateur,
    budgetValue: p.budget_prevu ?? 0,
    startDateValue: p.datedebut ?? '',
    deadlineValue: p.date_fin ?? '',
    memberIds: (p.membres_equipe ?? []).filter((memberId) => memberId !== p.id_utilisateur),
    healthLabel: p.sante ?? 'Excellente',
    myRole: ({admin:'Administrateur',editor:'Éditeur',viewer:'Lecteur / client'} as const)[p.my_privilege ?? (isOwner ? 'admin' : 'viewer')],
    collaborators: collaborators.length > 0 ? collaborators : [currentUser],
    spent: 'Non renseigné',
    // Chargés depuis l'API à l'ouverture du projet (phases, rôles, tâches, jalons, cadre logique)
    phases: [],
    roles: [],
    tasks: [],
    milestones: [],
    cadreLogique: null,
    indicators: [],
    risks: [],
    evaluations: [],
    taskSummary: {
      todo: p.resume_taches?.a_faire ?? 0,
      in_progress: p.resume_taches?.en_cours ?? 0,
      review: p.resume_taches?.a_valider ?? 0,
      done: p.resume_taches?.termine ?? 0,
      total: p.resume_taches?.total ?? 0,
    },
  };
};

const buildUsersMap = (users: User[]): Map<string, User> => new Map(users.map((u) => [u.id, u]));

/* ------------------------------------------------------------------ */
/* Endpoints                                                          */
/* ------------------------------------------------------------------ */

/** GET /projects/ : projets dont l'utilisateur est chef ou membre. */
export async function fetchProjects(currentUser: User): Promise<Project[]> {
  const [apiProjects, users] = await Promise.all([
    apiFetch<ApiProject[]>('/projects/'),
    fetchUsers().catch(() => [] as User[]),
  ]);
  const usersById = buildUsersMap([currentUser, ...users]);
  return Promise.all(apiProjects.map(async (p) => ({...mapApiProject(p, usersById, currentUser), health: await getProjectHealth(String(p.id_projet)).catch(() => undefined)})));
}

/** POST /projects/ (201) */
export async function createProject(input: NewProjectInput, currentUser: User): Promise<Project> {
  const memberIds = input.collaborators
    .filter((u) => u.id !== currentUser.id)
    .map((u) => Number(u.id))
    .filter((id) => Number.isFinite(id));

  const payload = {
    id_utilisateur: Number(currentUser.id),
    nom_projet: input.title,
    key: input.key || null,
    description: input.description || null,
    client: input.client || null,
    datedebut: input.startDate || null,
    date_fin: input.deadline || null,
    budget_prevu: input.budget,
    status: 'En cours',
    typologie: input.category,
    sante: 'Excellente',
    progress: 0,
    membres_equipe: memberIds,
  };

  const created = await apiFetch<ApiProject>('/projects/', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  const usersById = buildUsersMap([currentUser, ...input.collaborators]);
  return mapApiProject(created, usersById, currentUser);
}

/** DELETE /projects/{id} (204) */
export async function deleteProject(projectId: string): Promise<void> {
  await apiFetch<void>(`/projects/${projectId}`, { method: 'DELETE' });
  clearProjectExtras(projectId);
}

/** Modifications possibles d'un projet (réservées au chef de projet côté backend). */
export interface ProjectPatch {
  title?: string;
  description?: string;
  category?: string;
  client?: string;
  key?: string;
  budget?: number;
  startDate?: string; // YYYY-MM-DD ou ''
  deadline?: string; // YYYY-MM-DD ou ''
  status?: Project['status'];
  memberIds?: number[]; // membres de l'équipe (hors chef de projet)
}

/**
 * PUT /projects/{id} : le backend attend tous les champs, on complète avec les valeurs actuelles.
 * Renvoie le projet mis à jour en conservant les données déjà chargées (phases, tâches, jalons...).
 */
export async function updateProject(
  project: Project,
  patch: ProjectPatch,
  currentUser: User,
  usersById?: Map<string, User>
): Promise<Project> {
  const payload = {
    id_utilisateur: project.ownerId,
    nom_projet: patch.title ?? project.title,
    key: (patch.key ?? project.key ?? '') || null,
    description: (patch.description ?? project.description) || null,
    client: (patch.client ?? project.client ?? '') || null,
    datedebut: (patch.startDate ?? project.startDateValue) || null,
    date_fin: (patch.deadline ?? project.deadlineValue) || null,
    budget_prevu: patch.budget ?? project.budgetValue,
    status: patch.status ?? project.status,
    typologie: patch.category ?? project.category,
    sante: project.healthLabel,
    progress: 0, // ignoré par le backend : la progression est calculée à partir des tâches
    ...(patch.memberIds!==undefined?{membres_equipe:patch.memberIds}:{}),
  };

  const saved = await apiFetch<ApiProject>(`/projects/${project.id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });

  const users = usersById ?? buildUsersMap([currentUser, ...project.collaborators]);
  const {
    phases, roles, tasks, milestones, cadreLogique, indicators, risks, evaluations, taskSummary, spent,
    ...serverFields
  } = mapApiProject(saved, users, currentUser);
  void phases; void roles; void tasks; void milestones; void cadreLogique;
  void indicators; void risks; void evaluations; void taskSummary; void spent;

  return { ...project, ...serverFields };
}

export { buildUsersMap };
