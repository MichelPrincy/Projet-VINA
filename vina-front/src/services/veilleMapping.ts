import { VeilleMarche } from '../types';

/** Opportunité renvoyée par la veille IA (POST /api/v1/ia/veille/rechercher). */
export interface OpportunityResult {
  title: string;
  source?: string | null;
  source_site?: string | null;
  url?: string | null;
  budget?: string | null;
  deadline?: string | null;
  organizer?: string | null;
  domain?: string | null;
  opportunity_type?: string | null;
  summary?: string | null;
  is_actionable?: boolean;
  score?: number;
  confidence?: number;
  status?: string;
  country_scope?: string | null;
  reason?: string | null;
  flags?: string[];
  /** Renseigné par la détection automatique. */
  detected_by_query?: string | null;
}

/** Opportunité enregistrée dans le backend (/api/v1/opportunites). */
export interface BackendOpportunite {
  id: string;
  source: 'TEXTE' | 'PDF' | 'URL';
  contenu: string;
  objet: string | null;
  budget: number | null;
  echeance: string | null;
  domaine: string | null;
  score_pertinence: number | null;
  statut: 'EN_ATTENTE' | 'ANALYSEE' | 'ARCHIVEE';
  date_creation: string;
}

const DOMAIN_LABELS: Record<string, string> = {
  ia: 'Intelligence Artificielle',
  data: 'Data',
  devops: 'DevOps',
  developpement: 'Développement',
  bureautique: 'Bureautique',
  autre: 'Autre'
};

const DOMAIN_TO_BACKEND: Record<string, string> = {
  ia: 'IA',
  data: 'DATA',
  devops: 'DEVOPS',
  developpement: 'DEVELOPPEMENT',
  dev: 'DEVELOPPEMENT',
  bureautique: 'BUREAUTIQUE',
  autre: 'AUTRE'
};

const BACKEND_TO_DOMAIN: Record<string, string> = {
  IA: 'ia',
  DATA: 'data',
  DEVOPS: 'devops',
  DEVELOPPEMENT: 'developpement',
  BUREAUTIQUE: 'bureautique',
  AUTRE: 'autre'
};

const today = (): string => new Date().toLocaleDateString('fr-FR');

const formatDate = (iso: string | null | undefined): string => {
  if (!iso) return today();
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleDateString('fr-FR');
};

/**
 * Convertit un budget textuel (« 5 000 000 Ar », « 12 millions », « Non précisé »)
 * en nombre. Renvoie undefined si aucun montant n'est identifiable.
 */
export const parseBudget = (raw: string | null | undefined): number | undefined => {
  if (!raw) return undefined;
  const text = raw.toLowerCase();
  const match = text.match(/(\d[\d\s.,\u00a0]*)/);
  if (!match) return undefined;

  const digits = match[1].replace(/[\s\u00a0]/g, '');
  // « 1.500.000 » ou « 1,500,000 » : séparateurs de milliers ; « 2,5 » : décimale
  const normalized =
    /^\d{1,3}([.,]\d{3})+$/.test(digits) ? digits.replace(/[.,]/g, '') : digits.replace(',', '.');
  let value = parseFloat(normalized);
  if (!Number.isFinite(value) || value <= 0) return undefined;

  if (/milliard|\bmd\b/.test(text)) value *= 1_000_000_000;
  else if (/million|\bmio\b|\d\s?m\b/.test(text)) value *= 1_000_000;

  return Math.round(value);
};

const levelFromScore = (score: number): VeilleMarche['impactOrganisme'] =>
  score >= 80 ? 'Majeur' : score >= 60 ? 'Moyen' : 'Opportunité émergente';

/** Résultat de la recherche IA -> carte « Marché trouvé ». */
export const opportunityToMarket = (o: OpportunityResult, index: number): VeilleMarche => {
  const domain = (o.domain ?? 'autre').toLowerCase();
  const score = Math.round(o.score ?? 0);
  const description = (o.summary ?? '').trim() || o.reason?.trim() || 'Aucun résumé disponible.';

  return {
    id: o.url ? `url:${o.url}` : `res:${index}:${o.title}`,
    titre: o.title,
    categorie: DOMAIN_LABELS[domain] ?? DOMAIN_LABELS.autre,
    description,
    impactOrganisme: levelFromScore(score),
    demandeClient: description,
    dateAnalyse: today(),
    motsCles: o.flags ?? [],
    statut: 'Trouvé',
    clientCible: o.organizer ?? undefined,
    budgetEstimeAr: parseBudget(o.budget),
    url: o.url ?? undefined,
    score,
    confiance: o.confidence,
    validation: o.status === 'validated' ? 'validated' : 'to_review',
    echeance: o.deadline ?? undefined,
    sourceSite: o.source_site ?? o.source ?? undefined,
    portee: o.country_scope ?? undefined,
    raison: o.reason ?? undefined,
    requeteDetection: o.detected_by_query ?? undefined
  };
};

/** Opportunité enregistrée côté backend -> carte « Marché accepté ». */
export const backendOpportuniteToMarket = (o: BackendOpportunite): VeilleMarche => {
  const domain = BACKEND_TO_DOMAIN[o.domaine ?? 'AUTRE'] ?? 'autre';
  const description = o.contenu ?? '';
  return {
    id: o.id,
    titre: o.objet?.trim() || description.slice(0, 90) || 'Opportunité sans titre',
    categorie: DOMAIN_LABELS[domain],
    description,
    impactOrganisme: 'Moyen',
    demandeClient: description,
    dateAnalyse: formatDate(o.date_creation),
    motsCles: [],
    statut: 'Accepté',
    budgetEstimeAr: o.budget ?? undefined,
    echeance: o.echeance ?? undefined
  };
};

/** Carte « Marché trouvé » -> corps de POST /api/v1/opportunites. */
export const marketToOpportuniteCreate = (m: VeilleMarche) => {
  const contenu = [m.description, m.url ? `Source : ${m.url}` : ''].filter(Boolean).join('\n\n');
  const domainKey =
    Object.entries(DOMAIN_LABELS).find(([, label]) => label === m.categorie)?.[0] ?? 'autre';

  return {
    source: m.url ? 'URL' : 'TEXTE',
    contenu: contenu || m.titre,
    objet: m.titre.slice(0, 500),
    ...(m.budgetEstimeAr ? { budget: m.budgetEstimeAr } : {}),
    // Le backend attend une vraie date : on n'envoie l'échéance que si elle est au format AAAA-MM-JJ
    ...(m.echeance && /^\d{4}-\d{2}-\d{2}$/.test(m.echeance) ? { echeance: m.echeance } : {}),
    domaine: DOMAIN_TO_BACKEND[domainKey] ?? 'AUTRE'
  };
};

/**
 * Vrai si ce marché trouvé figure déjà parmi les marchés enregistrés
 * (même titre, ou même lien source mentionné dans le contenu enregistré).
 */
export const isAlreadyAccepted = (market: VeilleMarche, accepted: VeilleMarche[]): boolean => {
  const norm = (value: string): string => value.trim().toLowerCase();
  const title = norm(market.titre.slice(0, 500));
  return accepted.some(
    (a) =>
      norm(a.titre) === title || (market.url ? a.description.includes(market.url) : false)
  );
};

/* -------------------------------------------------------------------------- */
/* Détection automatique (GET/POST /api/v1/ia/veille/detecter, /quota)         */
/* -------------------------------------------------------------------------- */

export interface DetectionLastRun {
  derniere_execution?: string;
  /** « manuel » ou « planifie ». */
  declenchement?: string;
  statut?: string | null;
  erreur?: string | null;
  requetes?: number;
  total?: number;
  envoyees?: number;
  deja_presentes?: number;
  echecs_envoi?: number;
}

export interface DetectionStatus {
  en_cours: boolean;
  configuration: {
    planification_activee: boolean;
    intervalle_heures: number;
    requetes: string[];
    score_minimum: number;
    limite: number;
  };
  derniere_execution: DetectionLastRun | null;
}

export interface TavilyQuota {
  periode: string;
  appels_par_categorie: Record<string, number>;
  total_appels: number;
  restant: number;
  pourcentage_utilise: number;
  runs_auto_aujourd_hui: number;
  configuration: {
    quota_mensuel: number;
    budget_auto: number;
    plafond_dur: number;
    max_runs_par_jour: number;
    jour_reset: number;
  };
  avertissement: 'eleve' | 'critique' | null;
}

export interface DetectionQueryResult {
  query: string;
  status: string | null;
  found: number;
  error?: string;
}

export interface DetectionStats {
  queries_run?: number;
  collected?: number;
  after_dedup?: number;
  below_min_score?: number;
  final?: number;
  min_score?: number;
  backend_sync?: {
    enabled?: boolean;
    sent?: number;
    failed?: number;
    already_present?: number;
    deferred?: boolean;
  };
  processing_time_seconds?: number;
}

export interface DetectionResult {
  markets: VeilleMarche[];
  status: string;
  /** Vrai si le quota Tavily a bloqué le passage (aucune recherche lancée). */
  quotaReached: boolean;
  reason: string | null;
  queries: DetectionQueryResult[];
  statistics: DetectionStats;
  notes: string | null;
  total: number;
}
