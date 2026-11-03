import { ProjectRole } from '../types';
import { apiFetch, ApiUser } from './vinaApi';

/**
 * Palette des rôles : id = id_couleur dans la table `couleur` du backend.
 * (Mêmes ids que l'ancien front : la table doit contenir les lignes 1 à 8.)
 */
export const ROLE_PRESET_COLORS = [
  { id: 1, hex: '#eab308', name: 'Jaune' },
  { id: 2, hex: '#3b82f6', name: 'Bleu' },
  { id: 3, hex: '#10b981', name: 'Vert' },
  { id: 4, hex: '#8b5cf6', name: 'Violet' },
  { id: 5, hex: '#f97316', name: 'Orange' },
  { id: 6, hex: '#ec4899', name: 'Rose' },
  { id: 7, hex: '#06b6d4', name: 'Cyan' },
  { id: 8, hex: '#ef4444', name: 'Rouge' },
];

const DEFAULT_COLOR = '#3b82f6';

/** RoleResponse renvoyé par le backend. */
export interface ApiRole {
  id_role: number;
  id_projet: number;
  nom_role: string;
  id_couleur: number | null;
  couleur: { id_couleur: number; valeur: string } | null;
  membres: ApiUser[];
}

/** Données saisies dans le formulaire « Créer un nouveau rôle ». */
export interface NewRoleInput {
  name: string; // -> nom_role
  colorId: number; // -> id_couleur
  memberIds: string[]; // -> id_utilisateurs
}

export const mapApiRole = (r: ApiRole): ProjectRole => {
  const preset = ROLE_PRESET_COLORS.find((c) => c.id === r.id_couleur);
  let color = preset?.hex ?? DEFAULT_COLOR;

  // `couleur.valeur` peut contenir un hex (#...) ou le nom de la couleur
  const value = r.couleur?.valeur?.trim();
  if (value) {
    if (value.startsWith('#') || value.startsWith('rgb')) {
      color = value;
    } else {
      const byName = ROLE_PRESET_COLORS.find((c) => c.name.toLowerCase() === value.toLowerCase());
      if (byName) color = byName.hex;
    }
  }

  return {
    id: String(r.id_role),
    name: r.nom_role,
    color,
    colorId: r.id_couleur ?? undefined,
    memberIds: (r.membres ?? []).map((m) => String(m.id_utilisateur)),
  };
};

/** GET /roles/projet/{id_projet} */
export async function fetchRoles(projectId: string): Promise<ProjectRole[]> {
  const data = await apiFetch<ApiRole[]>(`/roles/projet/${projectId}`);
  return [...data].sort((a, b) => a.id_role - b.id_role).map(mapApiRole);
}

/** POST /roles/ (201) */
export async function createRole(projectId: string, input: NewRoleInput): Promise<ProjectRole> {
  const created = await apiFetch<ApiRole>('/roles/', {
    method: 'POST',
    body: JSON.stringify({
      nom_role: input.name,
      id_couleur: input.colorId,
      id_projet: Number(projectId),
      id_utilisateurs: input.memberIds.map(Number).filter((id) => Number.isFinite(id)),
    }),
  });
  return mapApiRole(created);
}

/** DELETE /roles/{id_role} (204) */
export async function deleteRole(roleId: string): Promise<void> {
  await apiFetch<void>(`/roles/${roleId}`, { method: 'DELETE' });
}
