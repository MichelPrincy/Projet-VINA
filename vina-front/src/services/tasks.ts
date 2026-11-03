import { ColumnId, Subtask, Task } from '../types';
import { apiFetch, ApiUser, mapApiUser } from './vinaApi';
import { formatDate } from './projects';

/* ------------------------------------------------------------------ */
/* Types backend                                                      */
/* ------------------------------------------------------------------ */

interface ApiSubtask {
  id_soustache: number;
  id_tache: number;
  nom_soustache: string;
  status_s: boolean;
}

/** TaskResponse renvoyé par le backend. */
interface ApiTask {
  id_tache: number;
  id_projet: number;
  id_role: number | null;
  id_phase?: number | null; // absent si le backend n'a pas encore la colonne id_phase
  title: string;
  detail: string | null;
  statut: string;
  priorite: string;
  date_debut: string | null;
  date_fin: string | null;
  due_date: string | null;
  charge_estimee: number | null;
  role: { id_role: number; membres: ApiUser[] } | null;
  subtasks: ApiSubtask[];
}

/** Données saisies dans le formulaire « Nouvelle tâche ». */
export interface NewTaskInput {
  columnId: ColumnId;
  title: string; // -> title
  description: string; // -> detail
  roleId: string; // -> id_role ('' = aucun rôle)
  priority: Task['priority']; // -> priorite
  dueDate: string; // Texte brut ou '' -> due_date
  phaseId: string; // -> id_phase ('' = aucune phase)
}

/* ------------------------------------------------------------------ */
/* Conversions backend <-> front                                      */
/* ------------------------------------------------------------------ */

const COLUMN_TO_STATUT: Record<ColumnId, string> = {
  todo: 'a_faire',
  in_progress: 'en_cours',
  review: 'a_valider',
  done: 'termine',
};

const STATUT_TO_COLUMN: Record<string, ColumnId> = {
  a_faire: 'todo',
  en_cours: 'in_progress',
  a_valider: 'review',
  termine: 'done',
};

// Le front dit « Haute / Urgente », le backend « Elevée / Urgent ».
const PRIORITY_TO_API: Record<Task['priority'], string> = {
  Basse: 'Basse',
  Moyenne: 'Moyenne',
  Haute: 'Elevée',
  Urgente: 'Urgent',
};

const API_TO_PRIORITY: Record<string, Task['priority']> = {
  Basse: 'Basse',
  Moyenne: 'Moyenne',
  Elevée: 'Haute',
  Urgent: 'Urgente',
};

/*
 * Compatibilité : avant l'ajout de la colonne `tache.id_phase`, le lien tâche -> phase était gardé
 * localement par projet. On le relit seulement quand le backend ne fournit pas d'id_phase.
 */
const phasesKey = (projectId: string) => `vina_task_phases_${projectId}`;

const loadTaskPhases = (projectId: string): Record<string, string> => {
  try {
    const raw = localStorage.getItem(phasesKey(projectId));
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
};

const saveTaskPhase = (projectId: string, taskId: string, phaseId: string): void => {
  if (!phaseId) return;
  try {
    const map = loadTaskPhases(projectId);
    map[taskId] = phaseId;
    localStorage.setItem(phasesKey(projectId), JSON.stringify(map));
  } catch {
    /* stockage indisponible */
  }
};

const mapApiSubtask = (s: ApiSubtask): Subtask => ({
  id: String(s.id_soustache),
  title: s.nom_soustache,
  completed: s.status_s,
});

// Afficher le texte enregistré sans le convertir ni le tronquer.
const displayDueDate = (value: string | null): string =>
  value || 'Sans échéance';

export const mapApiTask = (t: ApiTask, phaseMap: Record<string, string>): Task => {
  const id = String(t.id_tache);
  const firstMember = t.role?.membres?.[0];
  return {
    id,
    phaseId: t.id_phase != null ? String(t.id_phase) : phaseMap[id] ?? '',
    columnId: STATUT_TO_COLUMN[t.statut] ?? 'todo',
    title: t.title,
    description: t.detail ?? '',
    priority: API_TO_PRIORITY[t.priorite] ?? 'Moyenne',
    assignee: firstMember ? mapApiUser(firstMember) : undefined,
    dueDate: displayDueDate(t.due_date),
    dueDateValue: t.due_date ?? '',
    startDateValue: t.date_debut ?? '',
    endDateValue: t.date_fin ?? '',
    subtasks: (t.subtasks ?? []).sort((a, b) => a.id_soustache - b.id_soustache).map(mapApiSubtask),
    tags: [],
    createdAt: '',
    roleId: t.id_role !== null ? String(t.id_role) : undefined,
  };
};

/* ------------------------------------------------------------------ */
/* Endpoints                                                          */
/* ------------------------------------------------------------------ */

/** GET /tasks/?project_id={id} */
export async function fetchTasks(projectId: string): Promise<Task[]> {
  const data = await apiFetch<ApiTask[]>(`/tasks/?project_id=${encodeURIComponent(projectId)}`);
  const phaseMap = loadTaskPhases(projectId);
  return [...data].sort((a, b) => a.id_tache - b.id_tache).map((t) => mapApiTask(t, phaseMap));
}

/** POST /tasks/ (201) */
export async function createTask(projectId: string, input: NewTaskInput): Promise<Task> {
  const payload = {
    id_projet: Number(projectId),
    title: input.title,
    detail: input.description || null,
    statut: COLUMN_TO_STATUT[input.columnId],
    priorite: PRIORITY_TO_API[input.priority],
    due_date: input.dueDate || null,
    id_role: input.roleId ? Number(input.roleId) : null,
    id_phase: input.phaseId ? Number(input.phaseId) : null,
  };

  const created = await apiFetch<ApiTask>('/tasks/', { method: 'POST', body: JSON.stringify(payload) });

  const taskId = String(created.id_tache);
  if (created.id_phase === undefined) {
    // Backend pas encore migré : le lien tâche -> phase reste local en attendant
    saveTaskPhase(projectId, taskId, input.phaseId);
    return mapApiTask(created, { [taskId]: input.phaseId });
  }
  return mapApiTask(created, {});
}

/** PATCH /tasks/{id}/status (glisser-déposer Kanban) */
export async function updateTaskStatus(taskId: string, columnId: ColumnId): Promise<void> {
  await apiFetch<ApiTask>(`/tasks/${taskId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ statut: COLUMN_TO_STATUT[columnId] }),
  });
}

/** POST /tasks/{id}/subtasks (201) */
export async function createSubtask(taskId: string, title: string): Promise<Subtask> {
  const created = await apiFetch<ApiSubtask>(`/tasks/${taskId}/subtasks`, {
    method: 'POST',
    body: JSON.stringify({ nom_soustache: title, status_s: false }),
  });
  return mapApiSubtask(created);
}

/** PATCH /tasks/subtasks/{id}/toggle */
export async function toggleSubtask(subtaskId: string): Promise<Subtask> {
  return mapApiSubtask(await apiFetch<ApiSubtask>(`/tasks/subtasks/${subtaskId}/toggle`, { method: 'PATCH' }));
}

export async function updateSubtask(subtaskId: string, title: string, completed: boolean): Promise<Subtask> {
  return mapApiSubtask(await apiFetch<ApiSubtask>(`/tasks/subtasks/${subtaskId}`, {
    method: 'PUT', body: JSON.stringify({nom_soustache: title, status_s: completed}),
  }));
}

export async function deleteSubtask(subtaskId: string): Promise<void> {
  await apiFetch<void>(`/tasks/subtasks/${subtaskId}`, {method: 'DELETE'});
}

/** Données du formulaire « Modifier la tâche ». */
export interface EditTaskInput {
  startDate?: string;
  endDate?: string;
  title: string;
  description: string;
  priority: Task['priority'];
  dueDate: string; // Texte brut ou ''
  roleId: string; // '' = aucun rôle
  phaseId: string; // '' = aucune phase
}

/** PUT /tasks/{id} : modifie les champs de la tâche (le statut Kanban se change par glisser-déposer). */
export async function updateTask(projectId: string, taskId: string, input: EditTaskInput): Promise<Task> {
  const updated = await apiFetch<ApiTask>(`/tasks/${taskId}`, {
      method: 'PUT',
      body: JSON.stringify({
        title: input.title.trim(),
        detail: input.description.trim() || null,
        priorite: PRIORITY_TO_API[input.priority],
        due_date: input.dueDate || null,
        ...(input.startDate !== undefined ? {date_debut: input.startDate || null} : {}),
        ...(input.endDate !== undefined ? {date_fin: input.endDate || null} : {}),
        id_role: input.roleId ? Number(input.roleId) : null,
        id_phase: input.phaseId ? Number(input.phaseId) : null,
      }),
    });

  if (updated.id_phase === undefined) {
    // Backend sans colonne id_phase : le lien tâche -> phase reste local
    saveTaskPhase(projectId, taskId, input.phaseId);
  }
  return mapApiTask(updated, loadTaskPhases(projectId));
}

/** DELETE /tasks/{id} (204) : supprime aussi ses sous-tâches. */
export async function deleteTask(taskId: string): Promise<void> {
  await apiFetch<void>(`/tasks/${taskId}`, { method: 'DELETE' });
}
