import {
  KPIStats,
  DomainOpportunity,
  FacturationStatut,
  ActiviteRecente,
  Session,
  OpportuniteCRM,
  Formateur,
  PresenceRecord,
  DevisFacture,
  VeilleMarche,
  ApiConfig,
  AuthUser,
  UserRole
} from '../types';
import { buildDashboard } from './dashboardMapping';
import type {
  DashboardData,
  BackendStats,
  BackendSession,
  BackendFacture,
  BackendDocument
} from './dashboardMapping';
import { opportunityToMarket, backendOpportuniteToMarket, marketToOpportuniteCreate } from './veilleMapping';
import type {
  OpportunityResult,
  BackendOpportunite,
  DetectionStatus,
  DetectionResult,
  DetectionQueryResult,
  DetectionStats,
  TavilyQuota
} from './veilleMapping';
import { API_BASE_URL, API_PREFIX } from '../config/env';

const TOKEN_KEY = 'forma_ia_token';
const REQUEST_TIMEOUT_MS = 15000;
const HEALTH_TIMEOUT_MS = 3000;

/* -------------------------------------------------------------------------- */
/* Erreurs                                                                     */
/* -------------------------------------------------------------------------- */

export class ApiError extends Error {
  /** Code HTTP, ou 0 si le serveur est injoignable. */
  status: number;
  detail: unknown;

  constructor(status: number, message: string, detail?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

/** Extrait un message lisible d'une réponse d'erreur FastAPI ({"detail": ...}). */
const extractDetail = (data: unknown): string | null => {
  if (!data || typeof data !== 'object') {
    return typeof data === 'string' && data ? data : null;
  }
  const detail = (data as { detail?: unknown }).detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    const parts = detail.map((item) => {
      if (item && typeof item === 'object') {
        const { loc, msg } = item as { loc?: unknown[]; msg?: string };
        const field = Array.isArray(loc) && loc.length > 0 ? String(loc[loc.length - 1]) : '';
        return field ? `${field} : ${msg ?? 'valeur invalide'}` : msg ?? 'valeur invalide';
      }
      return String(item);
    });
    return parts.join(' ; ');
  }
  return null;
};

/* -------------------------------------------------------------------------- */
/* Jeton d'accès (JWT)                                                         */
/* -------------------------------------------------------------------------- */

export const tokenStore = {
  get(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set(token: string): void {
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {
      /* stockage indisponible : la session ne survivra pas au rechargement */
    }
  },
  clear(): void {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* rien à faire */
    }
  }
};

/* -------------------------------------------------------------------------- */
/* Rôles : backend <-> interface                                               */
/* -------------------------------------------------------------------------- */

type BackendRole = 'DIRECTION' | 'ASSISTANT' | 'COMPTABLE' | 'FORMATEUR';

const ROLE_FROM_BACKEND: Record<BackendRole, UserRole> = {
  DIRECTION: 'Dir.',
  FORMATEUR: 'Form.',
  ASSISTANT: 'Assis.',
  COMPTABLE: 'Compt.'
};

const ROLE_TO_BACKEND: Record<UserRole, BackendRole> = {
  'Dir.': 'DIRECTION',
  'Form.': 'FORMATEUR',
  'Assis.': 'ASSISTANT',
  'Compt.': 'COMPTABLE'
};

interface BackendUser {
  id: string;
  nom: string;
  email: string;
  role: BackendRole;
}

interface TokenResponse {
  access_token: string;
  token_type: string;
}

const toAuthUser = (user: BackendUser): AuthUser => {
  const role = ROLE_FROM_BACKEND[user.role];
  if (!role) {
    throw new ApiError(500, `Rôle utilisateur inconnu : ${String(user.role)}`);
  }
  return { id: user.id, nom: user.nom, email: user.email, role };
};

/* -------------------------------------------------------------------------- */
/* Client API                                                                  */
/* -------------------------------------------------------------------------- */

interface RequestOptions extends RequestInit {
  /** Envoyer le jeton Bearer (défaut : true). */
  auth?: boolean;
  /** Notifier les écouteurs en cas de 401 (défaut : true). */
  notifyUnauthorized?: boolean;
  /** Délai maximal de la requête en ms (défaut : 15 s). */
  timeoutMs?: number;
}

class ApiService {
  private readonly baseUrl: string = API_BASE_URL;
  private isConnected: boolean = false;
  private errorCount: number = 0;
  private lastPing: string | undefined;
  private listeners: Array<(config: ApiConfig) => void> = [];
  private unauthorizedListeners: Array<() => void> = [];

  public getBaseUrl(): string {
    return this.baseUrl;
  }

  public subscribe(listener: (config: ApiConfig) => void) {
    this.listeners.push(listener);
    listener(this.getConfig());
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  /** Appelé quand une requête authentifiée reçoit un 401 (jeton expiré, révoqué ou invalide). */
  public onUnauthorized(listener: () => void) {
    this.unauthorizedListeners.push(listener);
    return () => {
      this.unauthorizedListeners = this.unauthorizedListeners.filter((l) => l !== listener);
    };
  }

  private notify() {
    const config = this.getConfig();
    this.listeners.forEach((listener) => listener(config));
  }

  private setConnected(connected: boolean) {
    const changed = this.isConnected !== connected;
    this.isConnected = connected;
    this.lastPing = new Date().toLocaleTimeString('fr-FR');
    if (!connected) this.errorCount++;
    else this.errorCount = 0;
    if (changed || !connected) this.notify();
  }

  public getConfig(): ApiConfig {
    return {
      baseUrl: this.baseUrl,
      isConnected: this.isConnected,
      errorCount: this.errorCount,
      lastPingTime: this.lastPing
    };
  }

  /** Vérifie que le backend répond (GET /health). */
  public async checkHealth(): Promise<boolean> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), HEALTH_TIMEOUT_MS);
    try {
      const res = await fetch(`${this.baseUrl}/health`, {
        method: 'GET',
        signal: controller.signal
      });
      this.setConnected(res.ok);
      return res.ok;
    } catch {
      this.setConnected(false);
      return false;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  private async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const {
      auth = true,
      notifyUnauthorized = true,
      timeoutMs = REQUEST_TIMEOUT_MS,
      headers,
      ...init
    } = options;
    const token = tokenStore.get();

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        headers: {
          Accept: 'application/json',
          ...(init.body ? { 'Content-Type': 'application/json' } : {}),
          ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
          ...((headers as Record<string, string> | undefined) ?? {})
        },
        signal: controller.signal
      });
    } catch (error) {
      this.setConnected(false);
      const timedOut = error instanceof DOMException && error.name === 'AbortError';
      throw new ApiError(
        0,
        timedOut
          ? 'Le serveur ne répond pas (délai dépassé).'
          : `Impossible de joindre le serveur ${this.baseUrl}. Vérifiez qu'il est démarré et que l'origine ${window.location.origin} figure bien dans CORS_ORIGINS du backend.`
      );
    } finally {
      clearTimeout(timeoutId);
    }

    this.setConnected(true);

    if (response.status === 204) {
      return undefined as T;
    }

    let data: unknown = null;
    const text = await response.text();
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }

    if (!response.ok) {
      const error = new ApiError(
        response.status,
        extractDetail(data) ?? `Erreur ${response.status}`,
        data
      );
      if (response.status === 401 && auth && token && notifyUnauthorized) {
        this.unauthorizedListeners.forEach((listener) => listener());
      }
      throw error;
    }

    return data as T;
  }

  /* ----------------------------- Authentification ----------------------------- */

  /** Crée un compte (POST /auth/register). Ne connecte pas l'utilisateur. */
  public async register(payload: {
    nom: string;
    email: string;
    password: string;
    role: UserRole;
  }): Promise<AuthUser> {
    const user = await this.request<BackendUser>(`${API_PREFIX}/auth/register`, {
      method: 'POST',
      auth: false,
      body: JSON.stringify({
        nom: payload.nom,
        email: payload.email,
        password: payload.password,
        role: ROLE_TO_BACKEND[payload.role]
      })
    });
    return toAuthUser(user);
  }

  /** Connecte l'utilisateur (POST /auth/login puis GET /auth/me) et mémorise le jeton. */
  public async login(email: string, password: string): Promise<AuthUser> {
    const token = await this.request<TokenResponse>(`${API_PREFIX}/auth/login`, {
      method: 'POST',
      auth: false,
      body: JSON.stringify({ email, password })
    });
    tokenStore.set(token.access_token);
    try {
      return await this.fetchCurrentUser();
    } catch (error) {
      tokenStore.clear();
      throw error;
    }
  }

  /** Profil de l'utilisateur connecté (GET /auth/me). */
  public async fetchCurrentUser(): Promise<AuthUser> {
    const user = await this.request<BackendUser>(`${API_PREFIX}/auth/me`);
    return toAuthUser(user);
  }

  /** Révoque le jeton côté serveur (POST /auth/logout) puis l'efface localement. */
  public async logout(): Promise<void> {
    const token = tokenStore.get();
    try {
      if (token) {
        await this.request<unknown>(`${API_PREFIX}/auth/logout`, {
          method: 'POST',
          notifyUnauthorized: false
        });
      }
    } catch {
      /* le jeton local est effacé quoi qu'il arrive */
    } finally {
      tokenStore.clear();
    }
  }

  /* ------------------------------- Données métier ------------------------------ */
  /* Ces routes seront rebranchées sur le backend à l'étape suivante.             */

  /* ---------------------------------- Tableau de bord ---------------------------------- */

  /**
   * Rassemble tout ce dont le tableau de bord a besoin :
   *  - GET /dashboard/statistiques  (Direction uniquement) : indicateurs globaux exacts ;
   *  - GET /opportunites, /sessions, /factures, /documents (tous les rôles) :
   *    répartition par domaine, facturation par statut, fil d'activité,
   *    et calcul de repli des indicateurs pour les rôles sans accès aux statistiques.
   * Une source en échec n'empêche pas l'affichage des autres (`partial: true`).
   */
  public async getDashboard(role: UserRole): Promise<DashboardData> {
    const wantsStats = role === 'Dir.';

    const [statsR, oppR, sessR, facR, docR] = await Promise.allSettled([
      wantsStats
        ? this.request<BackendStats>(`${API_PREFIX}/dashboard/statistiques`)
        : Promise.resolve(null),
      this.request<{ opportunites: BackendOpportunite[] }>(`${API_PREFIX}/opportunites?limit=500`),
      this.request<BackendSession[]>(`${API_PREFIX}/sessions?limit=500`),
      this.request<BackendFacture[]>(`${API_PREFIX}/factures?limit=500`),
      this.request<BackendDocument[]>(`${API_PREFIX}/documents?limit=200`)
    ]);

    const settled = [statsR, oppR, sessR, facR, docR];
    const failures = settled.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
    const attempted = wantsStats ? 5 : 4;
    if (failures.length >= attempted) {
      throw failures[0].reason;
    }

    return buildDashboard(
      {
        stats: statsR.status === 'fulfilled' ? statsR.value : null,
        opportunites: oppR.status === 'fulfilled' ? oppR.value.opportunites ?? [] : null,
        sessions: sessR.status === 'fulfilled' ? sessR.value : null,
        factures: facR.status === 'fulfilled' ? facR.value : null,
        documents: docR.status === 'fulfilled' ? docR.value : null
      },
      failures.length > 0
    );
  }

  public async getSessions(): Promise<Session[]> {
    return this.request<Session[]>('/api/sessions');
  }

  public async createSession(session: Partial<Session>): Promise<Session> {
    return this.request<Session>('/api/sessions', {
      method: 'POST',
      body: JSON.stringify(session)
    });
  }

  public async getOpportunites(): Promise<OpportuniteCRM[]> {
    return this.request<OpportuniteCRM[]>('/api/opportunities');
  }

  public async createOpportunite(opp: Partial<OpportuniteCRM>): Promise<OpportuniteCRM> {
    return this.request<OpportuniteCRM>('/api/opportunities', {
      method: 'POST',
      body: JSON.stringify(opp)
    });
  }

  public async getFormateurs(): Promise<Formateur[]> {
    return this.request<Formateur[]>('/api/trainers');
  }

  public async getPresences(): Promise<PresenceRecord[]> {
    return this.request<PresenceRecord[]>('/api/attendance');
  }

  public async getFactures(): Promise<DevisFacture[]> {
    return this.request<DevisFacture[]>('/api/invoices');
  }

  public async createFacture(fac: Partial<DevisFacture>): Promise<DevisFacture> {
    return this.request<DevisFacture>('/api/invoices', {
      method: 'POST',
      body: JSON.stringify(fac)
    });
  }

  /* ------------------------------- Veille marché (M1) ------------------------------ */

  /**
   * Marchés acceptés = opportunités enregistrées dans le backend
   * (GET /api/v1/opportunites, JWT).
   */
  public async getVeilles(): Promise<VeilleMarche[]> {
    const res = await this.request<{ opportunites: BackendOpportunite[]; total: number }>(
      `${API_PREFIX}/opportunites?limit=500`
    );
    return (res.opportunites ?? [])
      .filter((o) => o.statut !== 'ARCHIVEE')
      .map(backendOpportuniteToMarket);
  }

  /**
   * Recherche IA de marchés (POST /api/v1/ia/veille/rechercher).
   * Dure plusieurs secondes : recherche web puis analyse par le LLM.
   */
  public async searchMarkets(
    query: string,
    options: { minScore?: number; limit?: number } = {}
  ): Promise<{ markets: VeilleMarche[]; status: string; notes: string | null; total: number }> {
    const res = await this.request<{
      success: boolean;
      error?: string | null;
      data?: {
        opportunities?: OpportunityResult[];
        status?: string;
        notes?: string | null;
        total?: number;
      };
    }>(`${API_PREFIX}/ia/veille/rechercher`, {
      method: 'POST',
      timeoutMs: 120000,
      // Un 401 sur les routes IA ne signifie pas forcément une session expirée
      // (jeton interne requis si le correctif backend n'est pas appliqué).
      notifyUnauthorized: false,
      body: JSON.stringify({
        query,
        min_score: options.minScore ?? 10,
        limit: options.limit ?? 20
      })
    });

    if (!res.success) {
      throw new ApiError(502, res.error || 'La recherche IA a échoué.');
    }
    const data = res.data ?? {};
    const markets = (data.opportunities ?? []).map(opportunityToMarket);
    return {
      markets,
      status: data.status ?? 'success',
      notes: data.notes ?? null,
      total: data.total ?? markets.length
    };
  }

  /** État et configuration de la détection automatique (GET /ia/veille/detecter/statut). */
  public async getDetectionStatus(): Promise<DetectionStatus> {
    const res = await this.request<{ success: boolean; data?: DetectionStatus; error?: string | null }>(
      `${API_PREFIX}/ia/veille/detecter/statut`,
      { notifyUnauthorized: false }
    );
    if (!res.success || !res.data) {
      throw new ApiError(502, res.error || "L'état de la détection automatique est indisponible.");
    }
    return res.data;
  }

  /** Quota mensuel de recherches web (GET /ia/veille/quota). */
  public async getTavilyQuota(): Promise<TavilyQuota> {
    const res = await this.request<{ success: boolean; data?: TavilyQuota; error?: string | null }>(
      `${API_PREFIX}/ia/veille/quota`,
      { notifyUnauthorized: false }
    );
    if (!res.success || !res.data) {
      throw new ApiError(502, res.error || 'Le quota de recherche est indisponible.');
    }
    return res.data;
  }

  /**
   * Lance immédiatement un passage de détection automatique (POST /ia/veille/detecter).
   * Plusieurs recherches puis analyses IA s'enchaînent : compter plusieurs minutes.
   * syncBackend = false : aperçu, rien n'est enregistré dans la base.
   */
  public async runDetection(options: { syncBackend: boolean }): Promise<DetectionResult> {
    const res = await this.request<{
      success: boolean;
      error?: string | null;
      data?: {
        opportunities?: OpportunityResult[];
        status?: string;
        statut?: string;
        raison?: string | null;
        queries?: DetectionQueryResult[];
        statistics?: DetectionStats;
        notes?: string | null;
        total?: number;
      };
    }>(`${API_PREFIX}/ia/veille/detecter`, {
      method: 'POST',
      timeoutMs: 300000,
      notifyUnauthorized: false,
      body: JSON.stringify({ sync_backend: options.syncBackend })
    });

    if (!res.success) {
      throw new ApiError(502, res.error || 'La détection automatique a échoué.');
    }
    const data = res.data ?? {};
    const markets = (data.opportunities ?? []).map(opportunityToMarket);
    return {
      markets,
      status: data.status ?? 'success',
      quotaReached: data.statut === 'quota_atteint' || data.status === 'quota_atteint',
      reason: data.raison ?? null,
      queries: data.queries ?? [],
      statistics: data.statistics ?? {},
      notes: data.notes ?? null,
      total: data.total ?? markets.length
    };
  }

  /** Enregistre un marché retenu (POST /api/v1/opportunites, rôles Direction ou Assistant). */
  public async acceptMarket(market: VeilleMarche): Promise<VeilleMarche> {
    const created = await this.request<BackendOpportunite>(`${API_PREFIX}/opportunites`, {
      method: 'POST',
      body: JSON.stringify(marketToOpportuniteCreate(market))
    });
    return backendOpportuniteToMarket(created);
  }
}

export const apiService = new ApiService();
