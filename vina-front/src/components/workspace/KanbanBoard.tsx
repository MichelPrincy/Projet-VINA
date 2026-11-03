import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { ColumnId, Task, ProjectRole, PhysicalDragSession } from '../../types';
import { TaskCard } from './TaskCard';

interface KanbanBoardProps {
  readOnly?: boolean;
  tasks: Task[];
  projectRoles?: ProjectRole[];
  getPhaseName: (phaseId: string) => string;
  dragSession: PhysicalDragSession | null;
  hoveredColumnId: ColumnId | null;
  onStartDrag: (e: React.PointerEvent<HTMLDivElement>, task: Task) => void;
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
  onAddSubtask: (taskId: string, title: string) => Promise<void>;
  onUpdateSubtask: (taskId: string, subtaskId: string, title: string) => Promise<void>;
  onDeleteSubtask: (taskId: string, subtaskId: string) => Promise<void>;
  onEditTask: (task: Task) => void;
  onDeleteTask: (task: Task) => void;
  onCreateTask: (
    columnId: ColumnId,
    title: string,
    description: string,
    roleId: string,
    priority: 'Basse' | 'Moyenne' | 'Haute' | 'Urgente',
    dueDate: string
  ) => Promise<void>;
}

const columns: { id: ColumnId; label: string; countColor: string }[] = [
  { id: 'todo', label: 'À faire', countColor: 'bg-blue-100 text-blue-800 dark:bg-blue-900/60 dark:text-sky-200' },
  { id: 'in_progress', label: 'En cours', countColor: 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200' },
  { id: 'review', label: 'À valider', countColor: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/60 dark:text-indigo-200' },
  { id: 'done', label: 'Terminé', countColor: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200' },
];

export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  readOnly = false,
  tasks,
  projectRoles,
  getPhaseName,
  dragSession,
  hoveredColumnId,
  onStartDrag,
  onToggleSubtask,
  onAddSubtask,
  onUpdateSubtask,
  onDeleteSubtask,
  onEditTask,
  onDeleteTask,
  onCreateTask,
}) => {
  const [activeAddColumn, setActiveAddColumn] = useState<ColumnId | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDesc, setNewTaskDesc] = useState('');
  const [newTaskRoleId, setNewTaskRoleId] = useState<string>(''); // '' = aucun rôle
  const [newTaskPriority, setNewTaskPriority] = useState<'Basse' | 'Moyenne' | 'Haute' | 'Urgente'>('Moyenne');
  const [newTaskDueDate, setNewTaskDueDate] = useState(''); // YYYY-MM-DD
  const [isCreatingTask, setIsCreatingTask] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const closeAddForm = () => {
    setActiveAddColumn(null);
    setCreateError(null);
  };

  const handleSubmitTask = async (e: React.FormEvent, colId: ColumnId) => {
    e.preventDefault();
    if (!newTaskTitle.trim() || isCreatingTask) return;

    setCreateError(null);
    setIsCreatingTask(true);
    try {
      await onCreateTask(colId, newTaskTitle.trim(), newTaskDesc.trim(), newTaskRoleId, newTaskPriority, newTaskDueDate);
      setNewTaskTitle('');
      setNewTaskDesc('');
      setNewTaskDueDate('');
      setActiveAddColumn(null);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'La création de la tâche a échoué.');
    } finally {
      setIsCreatingTask(false);
    }
  };

  return (
    <div data-kanban-scroll className="flex-1 p-4 sm:p-5 overflow-x-auto snap-x snap-proximity scroll-px-4 sm:scroll-px-5">
      <p className="md:hidden text-[11px] text-slate-500 dark:text-vina-muted mb-3">Faites défiler horizontalement pour parcourir les colonnes.</p>
      <div className="grid grid-flow-col auto-cols-[minmax(min(82vw,18rem),1fr)] lg:auto-cols-[minmax(14rem,1fr)] gap-4 min-w-full items-start pb-6">
        {columns.map((col) => {
          const colTasks = tasks.filter((t) => t.columnId === col.id);
          const isColHovered = hoveredColumnId === col.id && dragSession !== null;

          return (
            <div
              key={col.id}
              data-column-id={col.id}
              className={`snap-start rounded-xl p-3.5 flex flex-col justify-between transition-colors duration-150 ${
                isColHovered
                  ? 'bg-blue-50/90 dark:bg-blue-950/70 ring-2 ring-blue-500 shadow-md'
                  : 'bg-slate-100/80 dark:bg-vina-inset border border-slate-200 dark:border-vina-border'
              }`}
            >
              <div>
                {/* Column Header */}
                <div className="flex items-center justify-between pb-2.5 border-b border-slate-200 dark:border-vina-border mb-3">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-xs sm:text-sm text-slate-800 dark:text-vina-text uppercase tracking-wider">
                      {col.label}
                    </h3>
                    <span className={`px-2 py-0.5 rounded-md text-xs font-bold ${col.countColor}`}>
                      {colTasks.length}
                    </span>
                  </div>

                  <button
                    onClick={() => {
                      setCreateError(null);
                      setActiveAddColumn(col.id);
                    }}
                    className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-vina-body transition-colors cursor-pointer"
                    title={`Ajouter une tâche dans ${col.label}`} hidden={readOnly}
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                {/* Inline Add Task Form */}
                {activeAddColumn === col.id && (
                  <form
                    onSubmit={(e) => handleSubmitTask(e, col.id)}
                    className="mb-3.5 p-3 rounded-xl bg-white dark:bg-vina-surface border border-blue-500 shadow-md space-y-2.5 animate-in fade-in duration-150" hidden={readOnly}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-blue-600 dark:text-sky-400">
                        Nouvelle tâche ({col.label})
                      </span>
                      <button
                        type="button"
                        onClick={closeAddForm}
                        className="text-slate-400 hover:text-slate-600 dark:hover:text-white"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <input
                      type="text"
                      placeholder="Nom de la tâche *"
                      value={newTaskTitle}
                      onChange={(e) => setNewTaskTitle(e.target.value)}
                      autoFocus
                      required
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-canvas/80 text-xs text-slate-900 dark:text-vina-text focus:outline-none"
                    />

                    <textarea
                      placeholder="Détails de la tâche..."
                      value={newTaskDesc}
                      onChange={(e) => setNewTaskDesc(e.target.value)}
                      rows={2}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-canvas/80 text-xs text-slate-900 dark:text-vina-text focus:outline-none"
                    />

                    {/* ROLE SELECTOR WITH COLOR BADGE */}
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-vina-body mb-1">
                        Attribution du rôle projet (définit la couleur d'en-tête)
                      </label>
                      <div className="flex items-center gap-2">
                        {(() => {
                          const selectedRole = projectRoles?.find((r) => r.id === newTaskRoleId);
                          return (
                            <span
                              className="w-4 h-4 rounded-full shrink-0 ring-1 ring-white/50"
                              style={{ backgroundColor: selectedRole ? selectedRole.color : '#94a3b8' }}
                            />
                          );
                        })()}
                        <select
                          value={newTaskRoleId}
                          onChange={(e) => setNewTaskRoleId(e.target.value)}
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-canvas/80 text-xs text-slate-900 dark:text-vina-text focus:outline-none"
                        >
                          <option value="">Sans rôle</option>
                          {(projectRoles ?? []).map((role) => (
                            <option key={role.id} value={role.id}>
                              {role.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={newTaskPriority}
                        onChange={(e) => setNewTaskPriority(e.target.value as any)}
                        className="px-2 py-1 rounded-lg border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-canvas/80 text-[11px] text-slate-900 dark:text-vina-text"
                      >
                        <option value="Basse">Priorité Basse</option>
                        <option value="Moyenne">Priorité Moyenne</option>
                        <option value="Haute">Priorité Haute</option>
                        <option value="Urgente">Urgente</option>
                      </select>

                      <input
                        type="text" maxLength={100} placeholder="Ex. 02/11/2026 ou fin novembre"
                        value={newTaskDueDate}
                        onChange={(e) => setNewTaskDueDate(e.target.value)}
                        title="Échéance"
                        className="px-2 py-1 rounded-lg border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-canvas/80 text-[11px] text-slate-900 dark:text-vina-text"
                      />
                    </div>

                    {createError && (
                      <div
                        role="alert"
                        className="p-2 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-800 text-[11px] text-red-700 dark:text-red-300"
                      >
                        {createError}
                      </div>
                    )}

                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={closeAddForm}
                        disabled={isCreatingTask}
                        className="px-2.5 py-1 rounded text-xs text-slate-600 dark:text-vina-body hover:text-slate-900 cursor-pointer"
                      >
                        Annuler
                      </button>
                      <button
                        type="submit"
                        disabled={isCreatingTask}
                        className="px-3 py-1 rounded text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                      >
                        {isCreatingTask ? 'Création…' : 'Créer la tâche'}
                      </button>
                    </div>
                  </form>
                )}

                {/* Column Tasks List */}
                <div className="space-y-3 min-h-[160px]">
                  {colTasks.map((task) => (
                    <TaskCard readOnly={readOnly}
                      key={task.id}
                      task={task}
                      projectRoles={projectRoles}
                      getPhaseName={getPhaseName}
                      isBeingDragged={dragSession?.task.id === task.id}
                      onStartDrag={onStartDrag}
                      onToggleSubtask={onToggleSubtask}
                      onAddSubtask={onAddSubtask}
                      onUpdateSubtask={onUpdateSubtask}
                      onDeleteSubtask={onDeleteSubtask}
                      onEdit={onEditTask}
                      onDelete={onDeleteTask}
                    />
                  ))}

                  {colTasks.length === 0 && !activeAddColumn && (
                    <div className="h-28 rounded-xl border-2 border-dashed border-slate-200 dark:border-vina-border flex items-center justify-center text-xs text-slate-400">
                      {readOnly ? 'Aucune tâche dans cette colonne' : 'Glisser une tâche ici'}
                    </div>
                  )}
                </div>
              </div>

            </div>
          );
        })}
      </div>
    </div>
  );
};
