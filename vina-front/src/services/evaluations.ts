import {
  EvaluationCriterion,
  EvaluationStatus,
  EvaluationType,
  OecdCriterion,
  ProjectEvaluation,
  Recommendation,
  RecommendationStatus,
} from '../types';
import { apiFetch } from './vinaApi';

/** Les six critères OCDE-CAD (une évaluation ne se valide que si tous sont notés et argumentés). */
export const OECD_CRITERIA: { id: OecdCriterion; hint: string }[] = [
  { id: 'Pertinence', hint: 'Le projet répond-il aux besoins et priorités ?' },
  { id: 'Cohérence', hint: 'Est-il compatible avec les autres interventions ?' },
  { id: 'Efficacité', hint: 'Atteint-il ses objectifs et résultats ?' },
  { id: 'Efficience', hint: 'Les ressources sont-elles bien utilisées ?' },
  { id: 'Impact', hint: 'Quels effets significatifs produit-il ?' },
  { id: 'Durabilité', hint: 'Les bénéfices perdureront-ils ?' },
];

/* ------------------------------------------------------------------ */
/* Types backend                                                      */
/* ------------------------------------------------------------------ */

interface ApiCritere {
  id_critere: number;
  critere: string;
  score: number;
  argumentaire: string;
}

interface ApiRecommandation {
  id_recommandation: number;
  id_evaluation: number;
  libelle: string;
  id_responsable: number | null;
  responsable_nom: string | null;
  echeance: string | null;
  statut: string;
}

/** EvaluationResponse renvoyé par le backend. */
interface ApiEvaluation {
  id_evaluation: number;
  id_projet: number;
  evaluateur_nom: string | null;
  type_evaluation: string;
  statut: string | null;
  commentaires: string | null;
  score_global: number | null;
  date_evaluation: string | null;
  criteres: ApiCritere[];
  recommandations: ApiRecommandation[];
}

/** Données saisies dans le formulaire « Nouvelle évaluation ». */
export interface NewEvaluationInput {
  type: EvaluationType;
  comments: string;
  status: Extract<EvaluationStatus, 'Brouillon' | 'Validé'>;
  criteria: { criterion: OecdCriterion; score: number; argument: string }[];
}

export interface NewRecommendationInput {
  title: string;
  responsibleId: string; // '' = aucun
  dueDate: string; // YYYY-MM-DD ou ''
}

/* ------------------------------------------------------------------ */
/* Conversions                                                        */
/* ------------------------------------------------------------------ */

const mapCriterion = (c: ApiCritere): EvaluationCriterion => ({
  id: String(c.id_critere),
  criterion: c.critere as OecdCriterion,
  score: c.score,
  argument: c.argumentaire,
});

const mapRecommendation = (r: ApiRecommandation): Recommendation => ({
  id: String(r.id_recommandation),
  evaluationId: String(r.id_evaluation),
  title: r.libelle,
  responsibleId: r.id_responsable !== null ? String(r.id_responsable) : null,
  responsibleName: r.responsable_nom ?? '',
  dueDate: r.echeance ?? '',
  status: (['Ouverte', 'En cours', 'Clôturée'].includes(r.statut) ? r.statut : 'Ouverte') as RecommendationStatus,
});

const mapEvaluation = (e: ApiEvaluation): ProjectEvaluation => ({
  id: String(e.id_evaluation),
  type: e.type_evaluation === 'Finale' ? 'Finale' : 'Mi-parcours',
  status: (['Brouillon', 'Validé', 'Archivé'].includes(e.statut ?? '') ? e.statut : 'Brouillon') as EvaluationStatus,
  globalScore: e.score_global,
  comments: e.commentaires ?? '',
  evaluatorName: e.evaluateur_nom ?? 'Inconnu',
  date: e.date_evaluation ?? '',
  criteria: e.criteres.map(mapCriterion),
  recommendations: e.recommandations.map(mapRecommendation),
});

/* ------------------------------------------------------------------ */
/* Endpoints                                                          */
/* ------------------------------------------------------------------ */

/** GET /evaluations/project/{id} (la plus récente d'abord) */
export async function fetchEvaluations(projectId: string): Promise<ProjectEvaluation[]> {
  return (await apiFetch<ApiEvaluation[]>(`/evaluations/project/${projectId}`)).map(mapEvaluation);
}

/** POST /evaluations/ (201) : l'évaluateur est l'utilisateur connecté, le score global est calculé par le serveur. */
export async function createEvaluation(projectId: string, input: NewEvaluationInput): Promise<ProjectEvaluation> {
  const created = await apiFetch<ApiEvaluation>('/evaluations/', {
    method: 'POST',
    body: JSON.stringify({
      id_projet: Number(projectId),
      type_evaluation: input.type,
      commentaires: input.comments.trim() || null,
      statut: input.status,
      criteres: input.criteria.map((c) => ({ critere: c.criterion, score: c.score, argumentaire: c.argument.trim() })),
    }),
  });
  return mapEvaluation(created);
}

/** PUT /evaluations/{id} : modifie une évaluation en brouillon (type, commentaires, notes) et peut la valider. */
export async function updateEvaluation(evaluationId: string, input: NewEvaluationInput): Promise<ProjectEvaluation> {
  return mapEvaluation(
    await apiFetch<ApiEvaluation>(`/evaluations/${evaluationId}`, {
      method: 'PUT',
      body: JSON.stringify({
        type_evaluation: input.type,
        commentaires: input.comments.trim() || null,
        statut: input.status,
        criteres: input.criteria.map((c) => ({ critere: c.criterion, score: c.score, argumentaire: c.argument.trim() })),
      }),
    })
  );
}

/** PUT /evaluations/{id} : fait avancer le statut (Brouillon -> Validé -> Archivé). */
export async function updateEvaluationStatus(evaluationId: string, status: EvaluationStatus): Promise<ProjectEvaluation> {
  return mapEvaluation(
    await apiFetch<ApiEvaluation>(`/evaluations/${evaluationId}`, {
      method: 'PUT',
      body: JSON.stringify({ statut: status }),
    })
  );
}

/** DELETE /evaluations/{id} (brouillon uniquement) */
export async function deleteEvaluation(evaluationId: string): Promise<void> {
  await apiFetch<void>(`/evaluations/${evaluationId}`, { method: 'DELETE' });
}

/** POST /evaluations/{id}/recommandations (201) */
export async function addRecommendation(evaluationId: string, input: NewRecommendationInput): Promise<Recommendation> {
  const created = await apiFetch<ApiRecommandation>(`/evaluations/${evaluationId}/recommandations`, {
    method: 'POST',
    body: JSON.stringify({
      libelle: input.title.trim(),
      id_responsable: input.responsibleId ? Number(input.responsibleId) : null,
      echeance: input.dueDate || null,
    }),
  });
  return mapRecommendation(created);
}

/** PUT /evaluations/recommandations/{id} : Ouverte -> En cours -> Clôturée */
export async function updateRecommendationStatus(
  recommendationId: string,
  status: RecommendationStatus
): Promise<Recommendation> {
  return mapRecommendation(
    await apiFetch<ApiRecommandation>(`/evaluations/recommandations/${recommendationId}`, {
      method: 'PUT',
      body: JSON.stringify({ statut: status }),
    })
  );
}

/** DELETE /evaluations/recommandations/{id} (non clôturée) */
export async function deleteRecommendation(recommendationId: string): Promise<void> {
  await apiFetch<void>(`/evaluations/recommandations/${recommendationId}`, { method: 'DELETE' });
}
