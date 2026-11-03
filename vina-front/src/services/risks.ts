import { ProjectRisk, RiskImpact, RiskKind, RiskProbability, RiskStatus } from '../types';
import { apiFetch } from './vinaApi';

/** RisqueResponse renvoyé par le backend. */
interface ApiRisque {
  id_risque: number;
  id_projet: number;
  type_item: string;
  intitule: string;
  description: string | null;
  impact: string | null;
  probabilite: string | null;
  plan_mitigation: string | null;
  statut: string | null;
  id_proprietaire: number | null;
  proprietaire_nom: string | null;
  escalade: boolean;
  criticite_score: number;
  criticite_niveau: string;
}

/** Données saisies dans le formulaire « Nouveau risque / problème ». */
export interface NewRiskInput {
  kind: RiskKind;
  title: string;
  description: string;
  impact: RiskImpact;
  probability: RiskProbability;
  mitigation: string;
  ownerId: string; // '' = aucun
  escalated: boolean;
}

const mapRisk = (r: ApiRisque): ProjectRisk => ({
  id: String(r.id_risque),
  kind: r.type_item === 'Problème' ? 'Problème' : 'Risque',
  title: r.intitule,
  description: r.description ?? '',
  impact: (r.impact ?? 'Moyen') as RiskImpact,
  probability: (r.probabilite ?? 'Moyenne') as RiskProbability,
  mitigation: r.plan_mitigation ?? '',
  status: (r.statut ?? 'Actif') as RiskStatus,
  ownerId: r.id_proprietaire !== null ? String(r.id_proprietaire) : null,
  ownerName: r.proprietaire_nom ?? '',
  escalated: r.escalade,
  criticalityScore: r.criticite_score,
  criticalityLevel: r.criticite_niveau,
});

/** GET /evaluations/risques/project/{id} */
export async function fetchRisks(projectId: string): Promise<ProjectRisk[]> {
  return (await apiFetch<ApiRisque[]>(`/evaluations/risques/project/${projectId}`)).map(mapRisk);
}

/** POST /evaluations/risques (201) */
export async function createRisk(projectId: string, input: NewRiskInput): Promise<ProjectRisk> {
  const created = await apiFetch<ApiRisque>('/evaluations/risques', {
    method: 'POST',
    body: JSON.stringify({
      id_projet: Number(projectId),
      type_item: input.kind,
      intitule: input.title.trim(),
      description: input.description.trim() || null,
      impact: input.impact,
      probabilite: input.probability,
      plan_mitigation: input.mitigation.trim() || null,
      id_proprietaire: input.ownerId ? Number(input.ownerId) : null,
      escalade: input.escalated,
    }),
  });
  return mapRisk(created);
}

/** PUT /evaluations/risques/{id} : statut et escalade (les autres champs restent inchangés). */
export async function updateRisk(
  riskId: string,
  patch: { status?: RiskStatus; escalated?: boolean }
): Promise<ProjectRisk> {
  return mapRisk(
    await apiFetch<ApiRisque>(`/evaluations/risques/${riskId}`, {
      method: 'PUT',
      body: JSON.stringify({
        ...(patch.status !== undefined ? { statut: patch.status } : {}),
        ...(patch.escalated !== undefined ? { escalade: patch.escalated } : {}),
      }),
    })
  );
}

/** DELETE /evaluations/risques/{id} */
export async function deleteRisk(riskId: string): Promise<void> {
  await apiFetch<void>(`/evaluations/risques/${riskId}`, { method: 'DELETE' });
}
