import {
  FrameworkActivity,
  FrameworkObjective,
  FrameworkResult,
  LogframeFields,
  LogframeItem,
  LogicalFrameworkTree,
} from '../types';
import { ApiError, apiFetch } from './vinaApi';

/* ------------------------------------------------------------------ */
/* Types backend                                                      */
/* ------------------------------------------------------------------ */

interface ApiMatrice {
  indicateurs: string | null;
  source_verification: string | null;
  hypotheses: string | null;
}

interface ApiActivite extends ApiMatrice {
  id_activite: number;
  id_resultat: number;
  libelle: string;
}

interface ApiResultat extends ApiMatrice {
  id_resultat: number;
  id_objectif_specifique: number;
  libelle: string;
  activites: ApiActivite[];
}

interface ApiObjectif extends ApiMatrice {
  id_objectif_specifique: number;
  id_cadre_logique: number;
  libelle: string;
  resultats: ApiResultat[];
}

/** CadreLogiqueResponse renvoyé par le backend (arbre complet). */
interface ApiCadre extends ApiMatrice {
  id_cadre_logique: number;
  id_projet: number;
  objectif_general: string;
  objectifs_specifiques: ApiObjectif[];
}

/** Données saisies dans le formulaire d'un nœud du cadre logique. */
export interface NodeInput extends LogframeFields {
  title: string;
}

/* ------------------------------------------------------------------ */
/* Conversions backend <-> front                                      */
/* ------------------------------------------------------------------ */

const fields = (m: ApiMatrice): LogframeFields => ({
  indicators: m.indicateurs ?? '',
  verification: m.source_verification ?? '',
  assumptions: m.hypotheses ?? '',
});

const matrixPayload = (input: LogframeFields) => ({
  indicateurs: input.indicators.trim() || null,
  source_verification: input.verification.trim() || null,
  hypotheses: input.assumptions.trim() || null,
});

const mapActivity = (a: ApiActivite): FrameworkActivity => ({
  id: String(a.id_activite),
  title: a.libelle,
  ...fields(a),
});

const mapResult = (r: ApiResultat): FrameworkResult => ({
  id: String(r.id_resultat),
  title: r.libelle,
  ...fields(r),
  activities: [...(r.activites ?? [])].sort((a, b) => a.id_activite - b.id_activite).map(mapActivity),
});

const mapObjective = (o: ApiObjectif): FrameworkObjective => ({
  id: String(o.id_objectif_specifique),
  title: o.libelle,
  ...fields(o),
  results: [...(o.resultats ?? [])].sort((a, b) => a.id_resultat - b.id_resultat).map(mapResult),
});

const mapCadre = (c: ApiCadre): LogicalFrameworkTree => ({
  id: String(c.id_cadre_logique),
  generalObjective: c.objectif_general,
  ...fields(c),
  objectives: [...(c.objectifs_specifiques ?? [])]
    .sort((a, b) => a.id_objectif_specifique - b.id_objectif_specifique)
    .map(mapObjective),
});

/** Aplatit l'arbre en lignes de matrice (affichage du rapport d'évaluation). */
export const toLogframeRows = (tree: LogicalFrameworkTree): LogframeItem[] => {
  const rows: LogframeItem[] = [
    { id: `g_${tree.id}`, level: 'Impact / Finalité', summary: tree.generalObjective, indicators: tree.indicators, verification: tree.verification, assumptions: tree.assumptions },
  ];
  tree.objectives.forEach((o) => {
    rows.push({ id: `o_${o.id}`, level: 'Effet / Objectif Spécifique', summary: o.title, indicators: o.indicators, verification: o.verification, assumptions: o.assumptions });
    o.results.forEach((r) => {
      rows.push({ id: `r_${r.id}`, level: 'Produits / Livrables', summary: r.title, indicators: r.indicators, verification: r.verification, assumptions: r.assumptions });
      r.activities.forEach((a) => {
        rows.push({ id: `a_${a.id}`, level: 'Activités Clés', summary: a.title, indicators: a.indicators, verification: a.verification, assumptions: a.assumptions });
      });
    });
  });
  return rows;
};

/* ------------------------------------------------------------------ */
/* Endpoints                                                          */
/* ------------------------------------------------------------------ */

/** GET /framework/cadre-logique/projet/{id} : null si le projet n'a pas encore de cadre logique (404). */
export async function fetchCadreLogique(projectId: string): Promise<LogicalFrameworkTree | null> {
  try {
    return mapCadre(await apiFetch<ApiCadre>(`/framework/cadre-logique/projet/${projectId}`));
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}

/** POST /framework/cadre-logique (201) */
export async function createCadreLogique(projectId: string, input: NodeInput): Promise<void> {
  await apiFetch<ApiCadre>('/framework/cadre-logique', {
    method: 'POST',
    body: JSON.stringify({ id_projet: Number(projectId), objectif_general: input.title.trim(), ...matrixPayload(input) }),
  });
}

/** PUT /framework/cadre-logique/{id} */
export async function updateCadreLogique(cadreId: string, input: NodeInput): Promise<void> {
  await apiFetch<ApiCadre>(`/framework/cadre-logique/${cadreId}`, {
    method: 'PUT',
    body: JSON.stringify({ objectif_general: input.title.trim(), ...matrixPayload(input) }),
  });
}

/** POST /framework/objectifs-specifiques (201) */
export async function createObjective(cadreId: string, input: NodeInput): Promise<void> {
  await apiFetch('/framework/objectifs-specifiques', {
    method: 'POST',
    body: JSON.stringify({ id_cadre_logique: Number(cadreId), libelle: input.title.trim(), ...matrixPayload(input) }),
  });
}

/** PUT /framework/objectifs-specifiques/{id} */
export async function updateObjective(objectiveId: string, input: NodeInput): Promise<void> {
  await apiFetch(`/framework/objectifs-specifiques/${objectiveId}`, {
    method: 'PUT',
    body: JSON.stringify({ libelle: input.title.trim(), ...matrixPayload(input) }),
  });
}

/** DELETE /framework/objectifs-specifiques/{id} (204) */
export async function deleteObjective(objectiveId: string): Promise<void> {
  await apiFetch<void>(`/framework/objectifs-specifiques/${objectiveId}`, { method: 'DELETE' });
}

/** POST /framework/resultats (201) */
export async function createResult(objectiveId: string, input: NodeInput): Promise<void> {
  await apiFetch('/framework/resultats', {
    method: 'POST',
    body: JSON.stringify({ id_objectif_specifique: Number(objectiveId), libelle: input.title.trim(), ...matrixPayload(input) }),
  });
}

/** PUT /framework/resultats/{id} */
export async function updateResult(resultId: string, input: NodeInput): Promise<void> {
  await apiFetch(`/framework/resultats/${resultId}`, {
    method: 'PUT',
    body: JSON.stringify({ libelle: input.title.trim(), ...matrixPayload(input) }),
  });
}

/** DELETE /framework/resultats/{id} (204) */
export async function deleteResult(resultId: string): Promise<void> {
  await apiFetch<void>(`/framework/resultats/${resultId}`, { method: 'DELETE' });
}

/** POST /framework/activites (201) */
export async function createActivity(resultId: string, input: NodeInput): Promise<void> {
  await apiFetch('/framework/activites', {
    method: 'POST',
    body: JSON.stringify({ id_resultat: Number(resultId), libelle: input.title.trim(), ...matrixPayload(input) }),
  });
}

/** PUT /framework/activites/{id} */
export async function updateActivity(activityId: string, input: NodeInput): Promise<void> {
  await apiFetch(`/framework/activites/${activityId}`, {
    method: 'PUT',
    body: JSON.stringify({ libelle: input.title.trim(), ...matrixPayload(input) }),
  });
}

/** DELETE /framework/activites/{id} (204) */
export async function deleteActivity(activityId: string): Promise<void> {
  await apiFetch<void>(`/framework/activites/${activityId}`, { method: 'DELETE' });
}
