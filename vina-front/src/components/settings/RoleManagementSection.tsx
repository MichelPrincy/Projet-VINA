import React, { useState } from 'react';
import { Shield, Plus, Trash2, Users, Palette, Check, Loader2 } from 'lucide-react';
import { ProjectRole, User } from '../../types';
import { ROLE_PRESET_COLORS, createRole, deleteRole } from '../../services/roles';

interface RoleManagementSectionProps {
  projectId: string;
  roles: ProjectRole[];
  onRolesChange: (roles: ProjectRole[]) => void;
  collaborators: User[];
}

export const RoleManagementSection: React.FC<RoleManagementSectionProps> = ({
  projectId,
  roles,
  onRolesChange,
  collaborators,
}) => {
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleColorId, setNewRoleColorId] = useState<number>(ROLE_PRESET_COLORS[0].id);
  const [newRoleMembers, setNewRoleMembers] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingRoleId, setDeletingRoleId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const toggleMemberSelection = (memberId: string) => {
    setNewRoleMembers((prev) =>
      prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId]
    );
  };

  // POST /roles/ puis ajout à la liste
  const handleAddRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoleName.trim() || isSubmitting) return;

    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      const createdRole = await createRole(projectId, {
        name: newRoleName.trim(),
        colorId: newRoleColorId,
        memberIds: newRoleMembers,
      });
      onRolesChange([...roles, createdRole]);
      setNewRoleName('');
      setNewRoleMembers([]);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'La création du rôle a échoué.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // DELETE /roles/{id}
  const handleDeleteRole = async (roleId: string) => {
    setErrorMessage(null);
    setDeletingRoleId(roleId);
    try {
      await deleteRole(roleId);
      onRolesChange(roles.filter((r) => r.id !== roleId));
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'La suppression du rôle a échoué.');
    } finally {
      setDeletingRoleId(null);
    }
  };

  return (
    <section className="p-6 sm:p-7 rounded-2xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border shadow-xs space-y-6">
      <div className="border-b border-slate-100 dark:border-vina-border pb-4">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-blue-600 dark:text-sky-400" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-vina-text">
            Attribution des Rôles & Couleurs du Projet
          </h2>
        </div>
        <p className="text-xs text-slate-600 dark:text-vina-body mt-1">
          Créez des rôles sur mesure (ex : <em>Responsable FrontEnd</em>, <em>Expert M&E</em>, etc.),
          associez-y les membres invités et choisissez une couleur qui habillera directement
          l’en-tête des tâches du Kanban.
        </p>
      </div>

      {/* Form to create a new role */}
      <form
        onSubmit={handleAddRole}
        className="p-5 rounded-xl bg-slate-50 dark:bg-vina-raised/80 border border-slate-200 dark:border-vina-border/60 space-y-4"
      >
        <h3 className="text-xs font-bold text-slate-800 dark:text-vina-body uppercase tracking-wider">
          Créer un nouveau rôle
        </h3>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-vina-body mb-1">
            Nom du rôle * (ex: Responsable FrontEnd, Designer UI/UX, Expert M&E)
          </label>
          <input
            type="text"
            required
            maxLength={100}
            placeholder="ex: Responsable FrontEnd"
            value={newRoleName}
            onChange={(e) => setNewRoleName(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-surface text-slate-900 dark:text-vina-text text-xs sm:text-sm focus:outline-none focus:border-blue-600"
          />
        </div>

        {/* Color Picker Palette */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-vina-body mb-1.5 flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5 text-amber-500" />
            <span>Couleur d'identification du rôle (habille l'en-tête de tâche)</span>
          </label>
          <div className="flex flex-wrap items-center gap-2.5">
            {ROLE_PRESET_COLORS.map((col) => {
              const isSelected = newRoleColorId === col.id;
              return (
                <button
                  type="button"
                  key={col.id}
                  onClick={() => setNewRoleColorId(col.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-all cursor-pointer ${
                    isSelected
                      ? 'border-slate-900 dark:border-white ring-2 ring-blue-500/30 font-bold scale-105'
                      : 'border-slate-200 dark:border-vina-border/80 opacity-80 hover:opacity-100'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0 shadow-xs"
                    style={{ backgroundColor: col.hex }}
                  />
                  <span className="text-slate-800 dark:text-vina-body text-[11px]">{col.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Member selector for the role */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-vina-body mb-1.5 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-blue-500" />
            <span>Sélectionner les personnes invitées associées à ce rôle :</span>
          </label>
          <div className="flex flex-wrap gap-2">
            {collaborators.map((user) => {
              const isSelected = newRoleMembers.includes(user.id);
              return (
                <button
                  type="button"
                  key={user.id}
                  onClick={() => toggleMemberSelection(user.id)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-blue-600 text-white border-blue-600 font-semibold shadow-xs'
                      : 'bg-white dark:bg-vina-surface border-slate-200 dark:border-vina-border/80 text-slate-700 dark:text-vina-body hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <img
                    src={user.avatar}
                    alt={user.name}
                    className="w-4 h-4 rounded-full object-cover"
                  />
                  <span>{user.name}</span>
                  {isSelected && <Check className="w-3.5 h-3.5" />}
                </button>
              );
            })}
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-800 text-xs text-red-700 dark:text-red-300"
          >
            {errorMessage}
          </div>
        )}

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed shadow-xs cursor-pointer active:scale-95"
          >
            {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            <span>{isSubmitting ? 'Création…' : 'Ajouter ce rôle au projet'}</span>
          </button>
        </div>
      </form>

      {/* List of existing roles */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold text-slate-800 dark:text-vina-body uppercase tracking-wider">
          Rôles actifs dans ce projet ({roles.length})
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {roles.map((r) => {
            const assignedUsers = collaborators.filter((u) => r.memberIds.includes(u.id));

            return (
              <div
                key={r.id}
                className="rounded-xl border border-slate-200 dark:border-vina-border overflow-hidden bg-white dark:bg-vina-surface shadow-xs flex flex-col justify-between"
              >
                {/* Header with role color */}
                <div
                  className="px-3.5 py-2.5 text-white flex items-center justify-between"
                  style={{ backgroundColor: r.color }}
                >
                  <span className="font-bold text-xs uppercase tracking-wider truncate">
                    {r.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeleteRole(r.id)}
                    disabled={deletingRoleId === r.id}
                    className="p-1 rounded hover:bg-black/20 disabled:opacity-50 text-white/90 hover:text-white cursor-pointer"
                    title="Supprimer ce rôle"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="p-3.5 space-y-2 flex-1 flex flex-col justify-between">
                  <div className="pt-2 border-t border-slate-100 dark:border-vina-border">
                    <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
                      Membres assignés ({assignedUsers.length})
                    </div>
                    {assignedUsers.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {assignedUsers.map((u) => (
                          <span
                            key={u.id}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-vina-raised text-[11px] text-slate-700 dark:text-vina-body"
                          >
                            <img
                              src={u.avatar}
                              alt={u.name}
                              className="w-3.5 h-3.5 rounded-full object-cover"
                            />
                            <span>{u.name}</span>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400 italic">
                        Aucun membre explicitement assigné
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
