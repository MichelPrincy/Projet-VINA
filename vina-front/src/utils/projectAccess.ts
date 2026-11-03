import type {Project, ProjectPrivilege} from '../types';
import type {Generation} from '../types/ai';

export const privilegeLabels: Record<ProjectPrivilege, string> = {
  admin: 'Administrateur', editor: 'Éditeur', viewer: 'Lecteur / client',
};

/** Droits du projet courant, sans utiliser le rôle global ni le métier du compte. */
export function projectAccess(project: Project) {
  const privilege = project.myPrivilege ?? (project.isOwner ? 'admin' : 'viewer');
  return {privilege, admin: privilege === 'admin', planning: privilege !== 'viewer',
    ai: privilege !== 'viewer', chat: privilege !== 'viewer'};
}

export function canApplyGeneration(project: Project, job: Generation) {
  const access = projectAccess(project);
  if (access.admin) return true;
  if (!access.planning) return false;
  if (['plan', 'phases', 'tasks', 'subtasks'].includes(job.kind)) return true;
  if (job.kind === 'chat' || job.kind === 'changes') {
    const operations = job.output?.operations;
    return Array.isArray(operations) && operations.every(op =>
      op && typeof op === 'object' && 'entity' in op && ['phase', 'tache', 'soustache'].includes(String(op.entity)));
  }
  return false;
}
