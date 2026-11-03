import React, { useState } from 'react';
import { X, Loader2 } from 'lucide-react';
import { Phase, ProjectRole, Task } from '../../types';
import { EditTaskInput } from '../../services/tasks';

interface EditTaskModalProps {
  task: Task;
  roles: ProjectRole[];
  phases: Phase[];
  onClose: () => void;
  onSave: (input: EditTaskInput) => Promise<void>;
}

const PRIORITIES: Task['priority'][] = ['Basse', 'Moyenne', 'Haute', 'Urgente'];

const inputClass =
  'w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-raised text-slate-900 dark:text-vina-text text-xs focus:outline-none focus:border-blue-600';

/** Modification d'une tâche (rendue avec key={task.id} : l'état repart des valeurs de la tâche à chaque ouverture). */
export const EditTaskModal: React.FC<EditTaskModalProps> = ({ task, roles, phases, onClose, onSave }) => {
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description);
  const [priority, setPriority] = useState<Task['priority']>(task.priority);
  const [dueDate, setDueDate] = useState(task.dueDateValue);
  const [startDate, setStartDate] = useState(task.startDateValue || '');
  const [endDate, setEndDate] = useState(task.endDateValue || '');
  const [roleId, setRoleId] = useState(task.roleId ?? '');
  const [phaseId, setPhaseId] = useState(task.phaseId);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || isSaving) return;
    setErrorMessage(null);
    setIsSaving(true);
    try {
      await onSave({ title, description, priority, dueDate, roleId, phaseId, startDate, endDate });
      onClose();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'La modification a échoué.');
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4" onClick={isSaving ? undefined : onClose}>
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="vina-dialog-enter w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border shadow-xl p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-base text-slate-900 dark:text-vina-text">Modifier la tâche</h3>
          <button type="button" onClick={onClose} disabled={isSaving} className="text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer" aria-label="Fermer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-800 dark:text-vina-body mb-1">Titre *</label>
          <input required maxLength={255} value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-800 dark:text-vina-body mb-1">Description</label>
          <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className={inputClass} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-800 dark:text-vina-body mb-1">Priorité</label>
            <select value={priority} onChange={(e) => setPriority(e.target.value as Task['priority'])} className={inputClass}>
              {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-800 dark:text-vina-body mb-1">Échéance</label>
            <input type="text" maxLength={100} placeholder="Ex. 02/11/2026 ou fin novembre" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputClass} />
          </div>
          <label className="block text-xs font-semibold">Début de la tâche<input aria-label="Début de la tâche" type="text" maxLength={100} className={inputClass} value={startDate} onChange={e=>setStartDate(e.target.value)} placeholder="Date ou texte libre"/></label>
          <label className="block text-xs font-semibold">Fin de la tâche<input aria-label="Fin de la tâche" type="text" maxLength={100} className={inputClass} value={endDate} onChange={e=>setEndDate(e.target.value)} placeholder="Date ou texte libre"/></label>
          <div>
            <label className="block text-xs font-semibold text-slate-800 dark:text-vina-body mb-1">Rôle</label>
            <select value={roleId} onChange={(e) => setRoleId(e.target.value)} className={inputClass}>
              <option value="">Sans rôle</option>
              {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-800 dark:text-vina-body mb-1">Phase</label>
            <select value={phaseId} onChange={(e) => setPhaseId(e.target.value)} className={inputClass}>
              <option value="">Sans phase</option>
              {phases.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </select>
          </div>
        </div>

        {errorMessage && (
          <div role="alert" className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
            {errorMessage}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} disabled={isSaving} className="px-3 py-1.5 rounded-lg text-xs text-slate-600 dark:text-vina-body cursor-pointer">Annuler</button>
          <button type="submit" disabled={isSaving} className="px-4 py-1.5 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 cursor-pointer flex items-center gap-1.5">
            {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Enregistrer
          </button>
        </div>
      </form>
    </div>
  );
};
