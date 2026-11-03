import React, { useState } from 'react';
import {
  GripHorizontal,
  CheckCircle2,
  Circle,
  ChevronDown,
  ChevronRight,
  Plus,
  Pencil,
  Trash2,
} from 'lucide-react';
import { Task, ProjectRole } from '../../types';

interface TaskCardProps {
  readOnly?: boolean;
  task: Task;
  projectRoles?: ProjectRole[];
  getPhaseName: (phaseId: string) => string;
  isBeingDragged: boolean;
  onStartDrag: (e: React.PointerEvent<HTMLDivElement>, task: Task) => void;
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
  onAddSubtask: (taskId: string, title: string) => Promise<void>;
  onUpdateSubtask: (taskId: string, subtaskId: string, title: string) => Promise<void>;
  onDeleteSubtask: (taskId: string, subtaskId: string) => Promise<void>;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
}

export const TaskCard: React.FC<TaskCardProps> = ({
  readOnly = false,
  task,
  projectRoles,
  getPhaseName,
  isBeingDragged,
  onStartDrag,
  onToggleSubtask,
  onAddSubtask,
  onUpdateSubtask,
  onDeleteSubtask,
  onEdit,
  onDelete,
}) => {
  const [subtasksOpen, setSubtasksOpen] = useState(false);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [showSubtaskInput, setShowSubtaskInput] = useState(false);
  const [isAddingSubtask, setIsAddingSubtask] = useState(false);
  const [subtaskError, setSubtaskError] = useState<string | null>(null);
  const [editingSubtask, setEditingSubtask] = useState<string | null>(null);
  const [subtaskTitle, setSubtaskTitle] = useState('');
  const [subtaskBusy, setSubtaskBusy] = useState(false);

  async function subtaskAction(run: () => Promise<void>) {
    setSubtaskBusy(true); setSubtaskError(null);
    try { await run(); setEditingSubtask(null); }
    catch (err) { setSubtaskError(err instanceof Error ? err.message : 'Modification impossible.'); }
    finally { setSubtaskBusy(false); }
  }

  const taskRole = projectRoles?.find((r) => r.id === task.roleId);
  const headerColor = taskRole ? taskRole.color : '#2563eb';
  const completedCount = task.subtasks.filter((s) => s.completed).length;

  const handleSubtaskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubtaskTitle.trim() || isAddingSubtask) return;

    setSubtaskError(null);
    setIsAddingSubtask(true);
    try {
      await onAddSubtask(task.id, newSubtaskTitle.trim());
      setNewSubtaskTitle('');
      setShowSubtaskInput(false);
      setSubtasksOpen(true);
    } catch (err) {
      setSubtaskError(err instanceof Error ? err.message : 'L’ajout de la sous-tâche a échoué.');
    } finally {
      setIsAddingSubtask(false);
    }
  };

  return (
    <div
      data-task-card-id={task.id}
      className={`rounded-xl overflow-hidden bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border shadow-xs hover:shadow-md transition-all ${
        isBeingDragged ? 'opacity-30 border-dashed border-blue-400 scale-[0.98]' : 'opacity-100'
      }`}
    >
      {/* EN-TÊTE COLORÉ DU RÔLE (POIGNÉE DE DRAG EXCLUSIVE) */}
      <div
        onPointerDown={readOnly ? undefined : (e) => onStartDrag(e, task)}
        className={`px-3 py-2 flex items-center justify-between text-white select-none transition-opacity hover:opacity-95 ${readOnly ? "cursor-default" : "cursor-grab active:cursor-grabbing"}`}
        style={{ backgroundColor: headerColor }}
        title={readOnly ? "Consultation seule" : "Cliquez et déplacez pour glisser cette tâche"}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          {!readOnly && <GripHorizontal className="w-3.5 h-3.5 opacity-90 shrink-0" />}
          <span className="font-bold text-[11px] uppercase tracking-wider truncate max-w-[150px]">
            {taskRole ? taskRole.name : getPhaseName(task.phaseId).split(':')[0]}
          </span>
        </div>

        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-black/25 shrink-0">
          {task.priority}
        </span>
      </div>

      {/* CORPS DE LA CARTE DE TÂCHE */}
      <div className="p-3 space-y-2.5">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-vina-text leading-snug">
              {task.title}
            </h4>
            <div className="flex items-center gap-0.5 shrink-0 -mt-0.5">
              <button
                type="button"
                onClick={() => onEdit(task)}
                title="Modifier la tâche"
                aria-label="Modifier la tâche"
                className="p-1 rounded text-slate-400 hover:text-blue-600 dark:hover:text-sky-300 cursor-pointer" hidden={readOnly}
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDelete(task)}
                title="Supprimer la tâche"
                aria-label="Supprimer la tâche"
                className="p-1 rounded text-slate-400 hover:text-red-600 cursor-pointer" hidden={readOnly}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {task.description && (
            <p className="mt-1 text-[11px] text-slate-600 dark:text-vina-body line-clamp-2 leading-relaxed">
              {task.description}
            </p>
          )}
        </div>

        {/* Assignee & Due Date */}
        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-vina-body pt-1 border-t border-slate-100 dark:border-vina-border">
          <div className="flex items-center gap-1.5">
            {task.assignee ? (
              <>
                <img
                  src={task.assignee.avatar}
                  alt={task.assignee.name}
                  className="w-4 h-4 rounded-full object-cover ring-1 ring-blue-500"
                />
                <span className="text-[10px] truncate max-w-[90px]">{task.assignee.name}</span>
              </>
            ) : (
              <span className="text-[10px] italic text-slate-400">Non assignée</span>
            )}
          </div>

          <span className="text-[10px] font-medium">{task.dueDate}</span>
        </div>

        {/* Subtasks Accordion & Progress */}
        <div className="pt-1">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setSubtasksOpen(!subtasksOpen)}
              className="text-[11px] font-semibold text-blue-600 dark:text-sky-300 hover:underline flex items-center gap-1 cursor-pointer"
            >
              {subtasksOpen ? (
                <ChevronDown className="w-3 h-3" />
              ) : (
                <ChevronRight className="w-3 h-3" />
              )}
              <span>
                Sous-tâches ({completedCount}/{task.subtasks.length})
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowSubtaskInput(!showSubtaskInput)}
              className="p-1 rounded text-slate-400 hover:text-blue-600 dark:hover:text-sky-300 cursor-pointer"
              title="Ajouter une sous-tâche" hidden={readOnly}
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>

          {/* Subtasks List */}
          {subtasksOpen && (
            <div className="mt-2 space-y-1.5 pl-1 animate-in fade-in duration-100">
              {task.subtasks.map((sub) => (
                <div
                  key={sub.id}
                  className="flex items-center gap-2 text-[11px] text-slate-700 dark:text-vina-body hover:bg-slate-50 dark:hover:bg-slate-800/50 p-1 rounded"
                >
                  <button type="button" disabled={readOnly || subtaskBusy} aria-label={'Terminer la sous-tâche '+sub.title} aria-pressed={sub.completed} onClick={() => onToggleSubtask(task.id, sub.id)}>
                  {sub.completed ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  ) : (
                    <Circle className="w-3.5 h-3.5 text-slate-300 dark:text-slate-500 shrink-0" />
                  )}
                  </button>
                  {editingSubtask === sub.id && !readOnly ? <form className="flex min-w-0 flex-1 gap-1" onSubmit={e => {e.preventDefault(); if(subtaskTitle.trim())void subtaskAction(() => onUpdateSubtask(task.id, sub.id, subtaskTitle.trim()));}}>
                    <input autoFocus aria-label="Titre de la sous-tâche" maxLength={200} required value={subtaskTitle} onChange={e => setSubtaskTitle(e.target.value)} className="min-w-0 w-full rounded border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-input px-1 py-1"/>
                    <button type="submit" disabled={subtaskBusy} className="text-blue-600 dark:text-vina-link">Enregistrer</button><button type="button" onClick={() => setEditingSubtask(null)}>Annuler</button>
                  </form> : <>
                  <span className={sub.completed ? 'line-through text-slate-400 dark:text-slate-500' : ''}>
                    {sub.title}
                  </span>
                  {!readOnly && <div className="ml-auto flex shrink-0 gap-1">
                    <button type="button" disabled={subtaskBusy} aria-label={'Modifier la sous-tâche '+sub.title} onClick={() => {setEditingSubtask(sub.id); setSubtaskTitle(sub.title);}} className="p-1 text-blue-600 dark:text-vina-link"><Pencil size={12}/></button>
                    <button type="button" disabled={subtaskBusy} aria-label={'Supprimer la sous-tâche '+sub.title} onClick={() => void subtaskAction(() => onDeleteSubtask(task.id, sub.id))} className="p-1 text-rose-600 dark:text-rose-300"><Trash2 size={12}/></button>
                  </div>}
                  </>}
                </div>
              ))}
            </div>
          )}

          {/* Add Subtask Input Form */}
          {showSubtaskInput && (
            <form onSubmit={handleSubtaskSubmit} className="mt-2 flex items-center gap-1.5" hidden={readOnly}>
              <input
                type="text"
                placeholder="Nouvelle sous-tâche..."
                value={newSubtaskTitle}
                onChange={(e) => setNewSubtaskTitle(e.target.value)}
                autoFocus
                className="flex-1 px-2 py-1 text-xs rounded-lg border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-canvas/80 text-slate-900 dark:text-vina-text focus:outline-none"
              />
              <button
                type="submit"
                disabled={isAddingSubtask}
                className="px-2 py-1 text-[11px] font-bold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
              >
                {isAddingSubtask ? '…' : '+'}
              </button>
            </form>
          )}

          {subtaskError && (
            <div role="alert" className="mt-1.5 text-[11px] text-red-600 dark:text-red-400">
              {subtaskError}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
