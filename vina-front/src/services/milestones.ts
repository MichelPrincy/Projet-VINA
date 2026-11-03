import { Deliverable, DeliverableStatus, MilestoneStatus, PlanningMilestone } from '../types';
import { apiFetch } from './vinaApi';
import { formatDate } from './projects';

/* ------------------------------------------------------------------ */
/* Types backend                                                      */
/* ------------------------------------------------------------------ */

interface ApiLivrable {
  id_livrable: number;
  id_jalon: number;
  nom_livrable: string;
  statut: string | null; // 'À faire' | 'En cours' | 'Livré'
}

/** JalonResponse renvoyé par le backend (livrables imbriqués). */
interface ApiJalon {
  id_jalon: number;
  id_phase: number;
  nom_jalon: string;
  date_echeance: string | null;
  statut: string | null; // 'À venir' | 'Atteint' | 'En retard'
  livrables: ApiLivrable[];
}

/** Données saisies dans le formulaire « Nouveau jalon ». */
export interface NewMilestoneInput {
  title: string; // -> nom_jalon
  date: string; // YYYY-MM-DD ou '' -> date_echeance
  phaseId: string; // -> id_phase
}

/* ------------------------------------------------------------------ */
/* Conversions                                                        */
/* ------------------------------------------------------------------ */

const MILESTONE_STATUSES: MilestoneStatus[] = ['À venir', 'Atteint', 'En retard'];
const DELIVERABLE_STATUSES: DeliverableStatus[] = ['À faire', 'En cours', 'Livré'];

const toMilestoneStatus = (value: string | null): MilestoneStatus =>
  MILESTONE_STATUSES.find((s) => s === value) ?? 'À venir';

const toDeliverableStatus = (value: string | null): DeliverableStatus =>
  DELIVERABLE_STATUSES.find((s) => s === value) ?? 'En cours';

const mapApiDeliverable = (l: ApiLivrable): Deliverable => ({
  id: String(l.id_livrable),
  title: l.nom_livrable,
  status: toDeliverableStatus(l.statut),
});

export const mapApiMilestone = (j: ApiJalon): PlanningMilestone => ({
  id: String(j.id_jalon),
  title: j.nom_jalon,
  date: formatDate(j.date_echeance, 'Sans date'),
  phaseId: String(j.id_phase),
  status: toMilestoneStatus(j.statut),
  deliverables: [...(j.livrables ?? [])]
    .sort((a, b) => a.id_livrable - b.id_livrable)
    .map(mapApiDeliverable),
});

/* ------------------------------------------------------------------ */
/* Endpoints                                                          */
/* ------------------------------------------------------------------ */

/** GET /framework/jalons/projet/{project_id} */
export async function fetchMilestones(projectId: string): Promise<PlanningMilestone[]> {
  const data = await apiFetch<ApiJalon[]>(`/framework/jalons/projet/${projectId}`);
  return [...data].sort((a, b) => a.id_jalon - b.id_jalon).map(mapApiMilestone);
}

/** POST /framework/jalons (201) */
export async function createMilestone(input: NewMilestoneInput): Promise<PlanningMilestone> {
  const created = await apiFetch<ApiJalon>('/framework/jalons', {
    method: 'POST',
    body: JSON.stringify({
      id_phase: Number(input.phaseId),
      nom_jalon: input.title,
      date_echeance: input.date || null,
      statut: 'À venir',
    }),
  });
  return mapApiMilestone(created);
}

/** PUT /framework/jalons/{id} */
export async function updateMilestoneStatus(milestoneId: string, status: MilestoneStatus): Promise<void> {
  await apiFetch<ApiJalon>(`/framework/jalons/${milestoneId}`, {
    method: 'PUT',
    body: JSON.stringify({ statut: status }),
  });
}

/** DELETE /framework/jalons/{id} (204) */
export async function deleteMilestone(milestoneId: string): Promise<void> {
  await apiFetch<void>(`/framework/jalons/${milestoneId}`, { method: 'DELETE' });
}

/** POST /framework/jalons/{id}/livrables (201) */
export async function createDeliverable(milestoneId: string, title: string): Promise<Deliverable> {
  const created = await apiFetch<ApiLivrable>(`/framework/jalons/${milestoneId}/livrables`, {
    method: 'POST',
    body: JSON.stringify({ nom_livrable: title, statut: 'En cours' }),
  });
  return mapApiDeliverable(created);
}

/** PUT /framework/livrables/{id} */
export async function updateDeliverableStatus(deliverableId: string, status: DeliverableStatus): Promise<void> {
  await apiFetch<ApiLivrable>(`/framework/livrables/${deliverableId}`, {
    method: 'PUT',
    body: JSON.stringify({ statut: status }),
  });
}

/** DELETE /framework/livrables/{id} (204) */
export async function deleteDeliverable(deliverableId: string): Promise<void> {
  await apiFetch<void>(`/framework/livrables/${deliverableId}`, { method: 'DELETE' });
}
