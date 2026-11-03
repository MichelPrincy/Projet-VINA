import { Project, Task, TaskSummary } from '../types';

/**
 * Règle de progression (la même que côté backend, explicite et justifiable) :
 * chaque tâche compte selon son statut — à faire 0 %, en cours 50 %, à valider 75 %, terminée 100 %.
 * Progression du projet = moyenne de ces valeurs sur l'ensemble des tâches.
 */
export const TASK_PROGRESS_WEIGHTS = {
  todo: 0,
  in_progress: 0.5,
  review: 0.75,
  done: 1,
} as const;

export const summarizeTasks = (tasks: Task[]): TaskSummary => {
  const summary: TaskSummary = { todo: 0, in_progress: 0, review: 0, done: 0, total: tasks.length };
  tasks.forEach((task) => {
    summary[task.columnId] += 1;
  });
  return summary;
};

export const progressFromSummary = (summary: TaskSummary): number => {
  if (summary.total === 0) return 0;
  const points =
    summary.todo * TASK_PROGRESS_WEIGHTS.todo +
    summary.in_progress * TASK_PROGRESS_WEIGHTS.in_progress +
    summary.review * TASK_PROGRESS_WEIGHTS.review +
    summary.done * TASK_PROGRESS_WEIGHTS.done;
  return Math.round((points / summary.total) * 1000) / 10;
};

/**
 * Détail et pourcentage de progression d'un projet.
 * Les tâches chargées (projet ouvert, à jour en direct) priment ; sinon on utilise le résumé du backend
 * (portefeuille : les tâches ne sont chargées qu'à l'ouverture du projet).
 */
export const getProjectProgress = (project: Project): { percent: number; summary: TaskSummary } => {
  const summary = project.tasks.length > 0 ? summarizeTasks(project.tasks) : project.taskSummary;
  return { percent: progressFromSummary(summary), summary };
};
