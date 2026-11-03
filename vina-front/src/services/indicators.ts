import { IndicatorFrequency, IndicatorValue, ProjectIndicator } from '../types';
import { apiFetch } from './vinaApi';

/** IndicateurResponse renvoyé par le backend. */
interface ApiIndicateur {
  id_indicateur: number;
  id_projet: number;
  nom_indicateur: string;
  valeur_reference: number;
  valeur_cible: number;
  valeur_actuelle: number | null;
  date_cible: string | null;
  unite: string | null;
  frequence: string | null;
  source_verification: string | null;
  progression: number;
}

interface ApiValeur {
  id_valeur: number;
  id_indicateur: number;
  valeur: number;
  date_saisie: string | null;
  auteur_nom: string | null;
  commentaire: string | null;
}

/** Données saisies dans le formulaire « Nouvel indicateur ». */
export interface NewIndicatorInput {
  name: string;
  baseline: number;
  target: number;
  targetDate: string; // YYYY-MM-DD ou ''
  unit: string;
  frequency: IndicatorFrequency;
  verification: string;
}

const mapIndicator = (i: ApiIndicateur): ProjectIndicator => ({
  id: String(i.id_indicateur),
  name: i.nom_indicateur,
  baseline: i.valeur_reference,
  target: i.valeur_cible,
  current: i.valeur_actuelle ?? i.valeur_reference,
  unit: i.unite ?? '',
  frequency: i.frequence ?? 'Mensuel',
  targetDate: i.date_cible ?? '',
  verification: i.source_verification ?? '',
  progress: i.progression,
});

const mapValue = (v: ApiValeur): IndicatorValue => ({
  id: String(v.id_valeur),
  value: v.valeur,
  date: v.date_saisie ?? '',
  authorName: v.auteur_nom ?? 'Inconnu',
  comment: v.commentaire ?? '',
});

/** GET /evaluations/indicateurs/project/{id} */
export async function fetchIndicators(projectId: string): Promise<ProjectIndicator[]> {
  return (await apiFetch<ApiIndicateur[]>(`/evaluations/indicateurs/project/${projectId}`)).map(mapIndicator);
}

/** POST /evaluations/indicateurs (201) */
export async function createIndicator(projectId: string, input: NewIndicatorInput): Promise<ProjectIndicator> {
  const created = await apiFetch<ApiIndicateur>('/evaluations/indicateurs', {
    method: 'POST',
    body: JSON.stringify({
      id_projet: Number(projectId),
      nom_indicateur: input.name.trim(),
      valeur_reference: input.baseline,
      valeur_cible: input.target,
      date_cible: input.targetDate || null,
      unite: input.unit.trim() || null,
      frequence: input.frequency,
      source_verification: input.verification.trim() || null,
    }),
  });
  return mapIndicator(created);
}

/** DELETE /evaluations/indicateurs/{id} */
export async function deleteIndicator(indicatorId: string): Promise<void> {
  await apiFetch<void>(`/evaluations/indicateurs/${indicatorId}`, { method: 'DELETE' });
}

/** POST /evaluations/indicateurs/{id}/valeurs (201) : saisie append-only ; la progression est recalculée par le serveur. */
export async function addIndicatorValue(indicatorId: string, value: number, comment: string): Promise<IndicatorValue> {
  return mapValue(
    await apiFetch<ApiValeur>(`/evaluations/indicateurs/${indicatorId}/valeurs`, {
      method: 'POST',
      body: JSON.stringify({ valeur: value, commentaire: comment.trim() || null }),
    })
  );
}

/** GET /evaluations/indicateurs/{id}/valeurs : journal des saisies, la plus récente d'abord. */
export async function fetchIndicatorValues(indicatorId: string): Promise<IndicatorValue[]> {
  return (await apiFetch<ApiValeur[]>(`/evaluations/indicateurs/${indicatorId}/valeurs`)).map(mapValue);
}
