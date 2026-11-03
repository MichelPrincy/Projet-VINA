import React, { useState } from 'react';
import { AtSign, Check, X } from 'lucide-react';
import { User } from '../../types';
import { NewProjectInput } from '../../services/projects';

interface NewProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User;
  onCreateProject: (input: NewProjectInput) => Promise<void>;
}

export const NewProjectModal: React.FC<NewProjectModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onCreateProject,
}) => {
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCategory, setNewCategory] = useState('Innovation Numérique & IA');
  const [newKey, setNewKey] = useState('');
  const [newClient, setNewClient] = useState('');
  const [newBudget, setNewBudget] = useState('');
  const [newStartDate, setNewStartDate] = useState('');
  const [newDeadline, setNewDeadline] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const resetForm = () => {
    setNewTitle('');
    setNewDesc('');
    setNewCategory('Innovation Numérique & IA');
    setNewKey('');
    setNewClient('');
    setNewBudget('');
    setNewStartDate('');
    setNewDeadline('');
    setErrorMessage(null);
  };

  const handleClose = () => {
    if (isSubmitting) return;
    setErrorMessage(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || isSubmitting) return;

    if (newStartDate && newDeadline && newDeadline < newStartDate) {
      setErrorMessage('L’échéance finale doit être postérieure à la date de début.');
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await onCreateProject({
        title: newTitle.trim(),
        description: newDesc.trim(),
        category: newCategory,
        client: newClient.trim(),
        key: newKey.trim(),
        startDate: newStartDate,
        deadline: newDeadline,
        budget: Number(newBudget) || 0,
        collaborators: [],
      });
      resetForm();
      onClose();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'La création du projet a échoué.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
      <div className="w-full max-w-lg p-6 sm:p-7 rounded-2xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-200 dark:border-vina-border">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-vina-text">
              Créer un nouveau projet
            </h3>
            <p className="text-xs text-slate-500 dark:text-vina-muted">
              Initialisation du cadre, des devis et des équipes
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-800 dark:text-vina-body mb-1">
              Nom du projet *
            </label>
            <input
              type="text"
              required
              placeholder="ex: Modernisation du Réseau Hospitalier Sud"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-canvas/80 text-slate-900 dark:text-vina-text text-xs sm:text-sm focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-800 dark:text-vina-body mb-1">
                Clé du projet
              </label>
              <input
                type="text"
                maxLength={50}
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                placeholder="ex: ALT-EPREST"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-canvas/80 text-slate-900 dark:text-vina-text text-xs focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-800 dark:text-vina-body mb-1">
                Client / Bénéficiaire
              </label>
              <input
                type="text"
                maxLength={150}
                value={newClient}
                onChange={(e) => setNewClient(e.target.value)}
                placeholder="ex: Ministère de la Santé"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-canvas/80 text-slate-900 dark:text-vina-text text-xs focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-800 dark:text-vina-body mb-1">
              Description
            </label>
            <textarea
              rows={2}
              placeholder="Description des finalités et impacts attendus..."
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-canvas/80 text-slate-900 dark:text-vina-text text-xs sm:text-sm focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-800 dark:text-vina-body mb-1">
                Catégorie
              </label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-canvas/80 text-slate-900 dark:text-vina-text text-xs focus:outline-none"
              >
                <option>Innovation Numérique & IA</option>
                <option>Développement Durable & M&E</option>
                <option>Santé Publique</option>
                <option>Ingénierie & BTP</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 dark:text-vina-body mb-1">
                Devis & Budget prévisionnel (Ar)
              </label>
              <input
                type="number"
                min={0}
                step="any"
                value={newBudget}
                onChange={(e) => setNewBudget(e.target.value)}
                placeholder="ex: 120000000"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-canvas/80 text-slate-900 dark:text-vina-text text-xs focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-800 dark:text-vina-body mb-1">
                Date de début
              </label>
              <input
                type="text" maxLength={50} placeholder="Ex. 02/11/2026 ou fin novembre"
                value={newStartDate}
                onChange={(e) => setNewStartDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-canvas/80 text-slate-900 dark:text-vina-text text-xs focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-800 dark:text-vina-body mb-1">
                Échéance finale
              </label>
              <input
                type="text" maxLength={50} placeholder="Ex. 02/11/2026 ou fin novembre"
                value={newDeadline}
                min={newStartDate || undefined}
                onChange={(e) => setNewDeadline(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-canvas/80 text-slate-900 dark:text-vina-text text-xs focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div className="rounded-xl border border-blue-200 dark:border-blue-800/60 bg-blue-50 dark:bg-blue-950/25 p-3 text-xs leading-5 text-slate-600 dark:text-vina-muted">Vous serez propriétaire du projet. Une fois créé, invitez vos collaborateurs par e-mail depuis la gestion d’équipe ; ils rejoindront le projet après acceptation.</div>

          {errorMessage && (
            <div
              role="alert"
              className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-800 text-xs text-red-700 dark:text-red-300"
            >
              {errorMessage}
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-vina-border">
            <button
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-vina-muted hover:text-slate-900 dark:hover:text-white cursor-pointer disabled:opacity-60"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-xs cursor-pointer active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSubmitting ? 'Création…' : 'Créer le projet'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
