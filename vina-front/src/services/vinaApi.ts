import { User } from '../types';

export const API_URL = (import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000').replace(/\/+$/, '');
export const API_BASE = import.meta.env.DEV ? '/api/v1' : `${API_URL}/api/v1`;
export const WS_BASE = import.meta.env.DEV
  ? `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/api/v1`
  : `${API_URL.replace(/^http/, 'ws')}/api/v1`;
const TOKEN_KEY = 'vina_token';
let memoryToken: string | null = null;
export const getToken = (): string | null => { try { return memoryToken ?? localStorage.getItem(TOKEN_KEY); } catch { return memoryToken; } };
export const setToken = (token: string) => { memoryToken = token; try { localStorage.setItem(TOKEN_KEY, token); } catch { /* session en mémoire */ } };
export const clearToken = () => { memoryToken = null; try { localStorage.removeItem(TOKEN_KEY); } catch { /* stockage indisponible */ } };
export const SESSION_EXPIRED_EVENT = 'vina:session-expired';

/** Vrai pour l'avatar généré par défaut (SVG embarqué) : il ne doit jamais être envoyé au serveur. */
export const isDefaultAvatar = (value: string): boolean => value.startsWith('data:image/svg+xml');

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Extrait un message lisible du JSON d'erreur FastAPI ({detail: string | [{msg}]}). */
const extractErrorMessage = (data: unknown, fallback: string): string => {
  if (data && typeof data === 'object' && 'detail' in data) {
    const detail = (data as { detail: unknown }).detail;
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail) && detail.length > 0) {
      const first = detail[0] as { msg?: string; loc?: (string | number)[] };
      const field = first.loc ? String(first.loc[first.loc.length - 1]) : '';
      return field ? `${field} : ${first.msg ?? fallback}` : first.msg ?? fallback;
    }
  }
  return fallback;
};

/** Requête unique : aucune relance automatique d'une mutation après une erreur réseau. */
async function request(path: string, options: RequestInit = {}): Promise<Response> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const token = getToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (options.signal?.aborted) controller.abort();
  options.signal?.addEventListener('abort', abort, {once: true});
  const timer = setTimeout(abort, 30000);
  try {
    const response = await fetch(`${API_BASE}${path}`, {...options, headers, signal: controller.signal});
    if (response.status === 401 && path !== '/users/login' && path !== '/users/') {
      clearToken();
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
      throw new ApiError(401, 'Votre session a expiré : reconnectez-vous.');
    }
    if (!response.ok) {
      const data = await response.json().catch(() => null);
      throw new ApiError(response.status, extractErrorMessage(data, `Erreur serveur (${response.status})`));
    }
    // Consommer le corps avant de libérer le délai et le signal parent.
    await response.clone().arrayBuffer();
    return response;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (options.signal?.aborted) throw new DOMException('Requête annulée', 'AbortError');
    throw new ApiError(0, controller.signal.aborted ? 'Délai de réponse dépassé. Vérifiez l’état avant de réessayer.' : 'Impossible de joindre le backend VINA. Vérifiez sa disponibilité.');
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', abort);
  }
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await request(path, options);
  if (response.status === 204) return undefined as T;
  try { return await response.json() as T; }
  catch { throw new ApiError(response.status, 'Réponse JSON invalide du backend.'); }
}

export async function apiBlob(path: string, options: RequestInit = {}): Promise<Blob> {
  return (await request(path, options)).blob();
}

/* ------------------------------------------------------------------ */
/* Utilisateurs : mapping backend -> type User du front               */
/* ------------------------------------------------------------------ */

/** UserResponse renvoyé par le backend. */
export interface ApiUser {
  id_utilisateur: number;
  nom_utilisateur: string;
  email: string;
  niveau_acces: 'Administrateur' | 'Éditeur' | 'Lecteur';
  avatar: string | null;
  status: 'online' | 'busy' | 'offline';
  onboarding?: import('../types').OnboardingAnswers | null;
  email_verified?: boolean;
}

const computeInitials = (name: string): string =>
  name
    .split(/[\s._-]+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || '?';

/** Avatar par défaut (SVG embarqué, sans service externe) quand le backend renvoie avatar = null. */
const buildDefaultAvatar = (initials: string): string => {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128">` +
    `<rect width="128" height="128" fill="#2563eb"/>` +
    `<text x="50%" y="50%" dy=".35em" text-anchor="middle" fill="#ffffff" ` +
    `font-family="Arial, sans-serif" font-size="52" font-weight="700">${initials.replace(/[<>&\"']/g, '')}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

/** Construit un User à partir des seules infos présentes dans un message (chat, auteur d'une saisie...). */
export const makeUser = (id: number | string, name: string, avatar: string | null | undefined): User => {
  const initials = computeInitials(name);
  return {
    id: String(id),
    name,
    username: name,
    email: '',
    avatar: avatar || buildDefaultAvatar(initials),
    role: '',
    initials,
  };
};

/** Le backend renvoie des dates UTC ; sans suffixe de fuseau on ajoute Z pour éviter un décalage horaire. */
export const parseServerDate = (value: string): Date =>
  /[zZ]$|[+-]\d{2}:?\d{2}$/.test(value) ? new Date(value) : new Date(`${value}Z`);

export const mapApiUser = (u: ApiUser): User => {
  const initials = computeInitials(u.nom_utilisateur);
  return {
    id: String(u.id_utilisateur),
    name: u.nom_utilisateur,
    username: u.nom_utilisateur,
    email: u.email,
    avatar: u.avatar || buildDefaultAvatar(initials),
    // Le backend n'a pas de "poste" : on affiche le niveau d'accès tant que l'onboarding n'a pas défini un rôle.
    role: u.onboarding?.role || u.niveau_acces,
    onboarding: u.onboarding,
    emailVerified: u.email_verified,
    initials,
  };
};

/* ------------------------------------------------------------------ */
/* Endpoints                                                          */
/* ------------------------------------------------------------------ */

/** POST /users/login -> stocke le token JWT. */
export async function login(identifier: string, password: string): Promise<void> {
  const data = await apiFetch<{ access_token: string; token_type: string }>('/users/login', {
    method: 'POST',
    body: JSON.stringify({ login: identifier, motdepasse: password }),
  });
  setToken(data.access_token);
}

/** POST /users/ (création de compte). */
export async function register(payload: {
  nom_utilisateur: string;
  email: string;
  motdepasse: string;
  invitation_token?: string;
}): Promise<{email:string;message:string}> {
  return apiFetch<{email:string;message:string}>('/users/', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/** GET /users/me */
export async function fetchCurrentUser(): Promise<User> {
  return mapApiUser(await apiFetch<ApiUser>('/users/me'));
}

/** GET /users/ */
export async function fetchUsers(): Promise<User[]> {
  const users = await apiFetch<ApiUser[]>('/users/');
  return users.map(mapApiUser);
}
