import React, { useState } from 'react';
import { X, Check, ShieldCheck, Loader2 } from 'lucide-react';
import { User as UserType } from '../types';
import { isDefaultAvatar } from '../services/vinaApi';

interface ProfileModalProps {
  user: UserType;
  isOpen: boolean;
  onClose: () => void;
  /** Enregistre le profil côté serveur (nom, email, avatar) ; le rôle professionnel reste local. */
  onSave: (profile: { name: string; role: string; email: string; avatar: string }) => Promise<void>;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({ user, isOpen, onClose, onSave }) => {
  const [name, setName] = useState(user.name);
  const [role, setRole] = useState(user.role);
  const [email, setEmail] = useState(user.email);
  // L'avatar généré par défaut (initiales) n'est pas une URL : on laisse le champ vide
  const [avatar, setAvatar] = useState(isDefaultAvatar(user.avatar) ? '' : user.avatar);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setErrorMessage(null);
    setIsSaving(true);
    try {
      await onSave({ name, role, email, avatar });
      setSavedSuccess(true);
      setTimeout(() => {
        setSavedSuccess(false);
        onClose();
      }, 1200);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'L’enregistrement du profil a échoué.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
      <div className="vina-dialog-enter w-full max-w-md rounded-2xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border shadow-xl p-6">
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-100 dark:border-vina-border">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-sky-300">
              <ShieldCheck className="w-5 h-5 text-amber-500" />
            </div>
            <div>
              <h3 className="font-bold text-base text-slate-900 dark:text-vina-text">
                Paramètres du profil
              </h3>
              <p className="text-xs text-slate-500 dark:text-vina-muted">Informations du compte</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {savedSuccess ? (
          <div className="my-5 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700/80 text-xs text-emerald-800 dark:text-emerald-200 font-semibold text-center flex items-center justify-center gap-2">
            <Check className="w-4 h-4" />
            <span>Profil mis à jour avec succès !</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div className="flex items-center gap-3.5">
              <img
                src={avatar.trim() || user.avatar}
                alt={name}
                className="w-14 h-14 rounded-full object-cover ring-2 ring-blue-500"
              />
              <div className="flex-1">
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-vina-body mb-1">
                  URL de l'avatar (facultatif)
                </label>
                <input
                  type="text"
                  value={avatar}
                  onChange={(e) => setAvatar(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-raised text-slate-900 dark:text-vina-text text-xs focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 dark:text-vina-body mb-1">
                Nom complet
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-raised text-slate-900 dark:text-vina-text text-xs focus:outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 dark:text-vina-body mb-1">
                Rôle professionnel <span className="font-normal text-slate-500">(enregistré dans votre profil IA)</span>
              </label>
              <input
                type="text"
                aria-label="Rôle professionnel"
                required
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-raised text-slate-900 dark:text-vina-text text-xs focus:outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 dark:text-vina-body mb-1">
                Adresse email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-raised text-slate-900 dark:text-vina-text text-xs focus:outline-none focus:border-blue-600"
              />
            </div>

            {errorMessage && (
              <div role="alert" className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
                {errorMessage}
              </div>
            )}

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-xl text-xs text-slate-600 dark:text-vina-body hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                Fermer
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 shadow-xs cursor-pointer flex items-center gap-1.5"
              >
                {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Enregistrer
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
