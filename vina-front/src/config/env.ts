/**
 * Configuration d'environnement du frontend.
 * Toutes les valeurs viennent du fichier `.env` (préfixe VITE_ obligatoire).
 */

const rawApiUrl = (import.meta.env.VITE_API_URL ?? '').trim();

/** URL de base du backend, sans slash final. Vide si VITE_API_URL n'est pas défini. */
export const API_BASE_URL: string = rawApiUrl.replace(/\/+$/, '');

/** Préfixe des routes REST du backend. */
export const API_PREFIX = '/api/v1';

/** Vrai si VITE_API_URL est renseigné. */
export const IS_API_CONFIGURED: boolean = API_BASE_URL.length > 0;

/** Libellé court (hôte:port) pour l'affichage dans l'interface. */
export const API_HOST_LABEL: string = (() => {
  if (!IS_API_CONFIGURED) return 'non configuré';
  try {
    return new URL(API_BASE_URL).host;
  } catch {
    return API_BASE_URL;
  }
})();
