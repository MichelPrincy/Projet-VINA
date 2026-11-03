import {dateOrderInvalid} from '../../utils/dates';
import React, { useEffect, useState } from 'react';
import { X, Layers } from 'lucide-react';
import { Phase } from '../../types';
import { NewPhaseInput } from '../../services/phases';

interface AddPhaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddPhase: (input: NewPhaseInput) => Promise<void>;
  /** Phase à modifier : le formulaire est prérempli et l'action devient « Enregistrer ». */
  initialPhase?: Phase | null;
}

const PHASE_STATUSES: Phase['status'][] = ['À venir', 'En cours', 'Terminé'];

export const AddPhaseModal: React.FC<AddPhaseModalProps> = ({
  isOpen,
  onClose,
  onAddPhase,
  initialPhase = null,
}) => {
  const [title, setTitle] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [status, setStatus] = useState<Phase['status']>('À venir');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Préremplit le formulaire à l'ouverture (création : vide ; modification : valeurs de la phase)
  useEffect(() => {
    if (!isOpen) return;
    setTitle(initialPhase?.title ?? '');
    setStartDate(initialPhase?.startDateValue ?? '');
    setEndDate(initialPhase?.endDateValue ?? '');
    setStatus(initialPhase?.status ?? 'À venir');
    setErrorMessage(null);
  }, [isOpen, initialPhase?.id]);

  if (!isOpen) return null;

  const resetForm = () => {
    setTitle('');
    setStartDate('');
    setEndDate('');
    setStatus('À venir');
    setErrorMessage(null);
  };

  const handleClose = () => {
    if (isSubmitting) return;
    resetForm();
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || isSubmitting) return;

    if (dateOrderInvalid(startDate, endDate)) {
      setErrorMessage('La date de fin doit être postérieure à la date de début.');
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await onAddPhase({ title: title.trim(), startDate, endDate, status });
      resetForm();
      onClose();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'La création de la phase a échoué.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
      <div className="vina-dialog-enter w-full max-w-md rounded-2xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border shadow-xl p-6">
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-100 dark:border-vina-border">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-sky-300">
              <Layers className="w-5 h-5 text-amber-500" />
            </div>
            <div>
              <h3 className="font-bold text-base text-slate-900 dark:text-vina-text">
                {initialPhase ? 'Modifier la phase' : 'Ajouter une phase'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-vina-muted">
                Organisation du cycle de projet
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-800 dark:text-vina-body mb-1">
              Nom de la phase *
            </label>
            <input
              type="text"
              required
              placeholder="ex: Phase 3 : Recette & Déploiement"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-vina-border/80 bg-white dark:bg-vina-raised text-slate-900 dark:text-vina-text text-xs focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-800 dark:text-vina-body mb-1">
                Date de début
              </label>
              <input
                type="text" maxLength={50} placeholder="Ex. 02/11/2026 ou fin novembre"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-vina-border/80 bg-white dark:bg-vina-raised text-slate-900 dark:text-vina-text text-xs focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-800 dark:text-vina-body mb-1">
                Date de fin
              </label>
              <input
                type="text" maxLength={50} placeholder="Ex. 02/11/2026 ou fin novembre"
                value={endDate}
                min={startDate || undefined}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-vina-border/80 bg-white dark:bg-vina-raised text-slate-900 dark:text-vina-text text-xs focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-800 dark:text-vina-body mb-1">
              Statut
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as Phase['status'])}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-vina-border/80 bg-white dark:bg-vina-raised text-slate-900 dark:text-vina-text text-xs focus:outline-none focus:border-blue-600"
            >
              {PHASE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-800 text-xs text-red-700 dark:text-red-300"
            >
              {errorMessage}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              className="px-3.5 py-2 rounded-xl text-xs text-slate-600 dark:text-vina-body hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed shadow-xs cursor-pointer"
            >
              {isSubmitting ? 'Enregistrement…' : initialPhase ? 'Enregistrer' : 'Créer la phase'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
