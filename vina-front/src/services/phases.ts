import { Phase } from '../types';
import { apiFetch } from './vinaApi';
import { formatDate } from './projects';

/* ------------------------------------------------------------------ */
/* Types backend                                                      */
/* ------------------------------------------------------------------ */

/** PhaseResponse renvoyé par le backend. */
export interface ApiPhase {
  id_phase: number;
  id_projet: number;
  nom_phase: string;
  date_debut: string | null;
  date_fin: string | null;
  statut: string | null; // 'À venir' | 'En cours' | 'Terminée'
}

type ApiPhaseStatus = 'À venir' | 'En cours' | 'Terminée';

/** Données saisies dans le formulaire « Ajouter une phase ». */
export interface NewPhaseInput {
  title: string; // -> nom_phase
  startDate: string; // YYYY-MM-DD ou '' -> date_debut
  endDate: string; // YYYY-MM-DD ou '' -> date_fin
  status: Phase['status']; // -> statut
}

/* ------------------------------------------------------------------ */
/* Conversions backend <-> front                                      */
/* ------------------------------------------------------------------ */

// Le front écrit « Terminé », le backend « Terminée ».
const toFrontStatus = (statut: string | null): Phase['status'] => {
  if (statut === 'Terminée') return 'Terminé';
  if (statut === 'En cours') return 'En cours';
  return 'À venir';
};

const toApiStatus = (status: Phase['status']): ApiPhaseStatus => (status === 'Terminé' ? 'Terminée' : status);

export const mapApiPhase = (p: ApiPhase, order: number): Phase => ({
  id: String(p.id_phase),
  title: p.nom_phase,
  order,
  status: toFrontStatus(p.statut),
  // Le backend n'a ni description ni livrables sur une phase (les livrables sont rattachés aux jalons).
  description: '',
  deliverables: [],
  startDate: formatDate(p.date_debut, '—'),
  endDate: formatDate(p.date_fin, 'À définir'),
  startDateValue: p.date_debut ?? '',
  endDateValue: p.date_fin ?? '',
});

/* ------------------------------------------------------------------ */
/* Endpoints                                                          */
/* ------------------------------------------------------------------ */

/** GET /phases/project/{project_id} : phases triées par ordre de création. */
export async function fetchPhases(projectId: string): Promise<Phase[]> {
  const data = await apiFetch<ApiPhase[]>(`/phases/project/${projectId}`);
  return [...data].sort((a, b) => a.id_phase - b.id_phase).map((p, index) => mapApiPhase(p, index + 1));
}

/** POST /phases/ (201) */
export async function createPhase(projectId: string, input: NewPhaseInput, order: number): Promise<Phase> {
  const created = await apiFetch<ApiPhase>('/phases/', {
    method: 'POST',
    body: JSON.stringify({
      id_projet: Number(projectId),
      nom_phase: input.title,
      date_debut: input.startDate || null,
      date_fin: input.endDate || null,
      statut: toApiStatus(input.status),
    }),
  });
  return mapApiPhase(created, order);
}

/** PUT /phases/{id} */
export async function updatePhase(phaseId: string, input: NewPhaseInput, order: number): Promise<Phase> {
  const updated = await apiFetch<ApiPhase>(`/phases/${phaseId}`, {
    method: 'PUT',
    body: JSON.stringify({
      nom_phase: input.title,
      date_debut: input.startDate || null,
      date_fin: input.endDate || null,
      statut: toApiStatus(input.status),
    }),
  });
  return mapApiPhase(updated, order);
}

/** DELETE /phases/{id} (204) : supprime aussi ses jalons ; ses tâches restent (sans phase). */
export async function deletePhase(phaseId: string): Promise<void> {
  await apiFetch<void>(`/phases/${phaseId}`, { method: 'DELETE' });
}
