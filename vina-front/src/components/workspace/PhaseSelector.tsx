import React from 'react';
import { Layers, Plus, Pencil, Trash2 } from 'lucide-react';
import { Phase, Task } from '../../types';

interface PhaseSelectorProps {
  readOnly?: boolean;
  phases: Phase[];
  tasks: Task[];
  selectedPhaseId: string;
  onSelectPhaseId: (phaseId: string) => void;
  onOpenAddPhaseModal: () => void;
  onEditPhase: (phase: Phase) => void;
  onDeletePhase: (phase: Phase) => void;
}

export const PhaseSelector: React.FC<PhaseSelectorProps> = ({
  readOnly = false,
  phases,
  tasks,
  selectedPhaseId,
  onSelectPhaseId,
  onOpenAddPhaseModal,
  onEditPhase,
  onDeletePhase,
}) => {
  const selectedPhase = phases.find((p) => p.id === selectedPhaseId);
  return (
    <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-vina-border bg-white/70 dark:bg-vina-canvas/90">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
        <div>
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-blue-600 dark:text-sky-400" />
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-vina-text uppercase tracking-wider">
              Phases du Projet & Livrables CDC / TDR
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-vina-muted mt-0.5">
            Filtrez les colonnes Kanban par phase ou visualisez l'ensemble du projet.
          </p>
        </div>

        <button
          onClick={onOpenAddPhaseModal}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-xs flex items-center gap-1.5 cursor-pointer self-start sm:self-auto" hidden={readOnly}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Ajouter une phase</span>
        </button>
      </div>

      {/* Horizontal Phase Selectors */}
      <div className="vina-scroll flex items-center gap-2 overflow-x-auto pb-2 snap-x snap-proximity">
        <button
          aria-pressed={selectedPhaseId === 'all'}
          onClick={() => onSelectPhaseId('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
            selectedPhaseId === 'all'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-white dark:bg-vina-surface text-slate-700 dark:text-vina-body border border-slate-200 dark:border-vina-border hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          Toutes les phases ({phases.length})
        </button>

        {phases.map((phase) => {
          const isSelected = selectedPhaseId === phase.id;
          const phaseTasksCount = tasks.filter((t) => t.phaseId === phase.id).length;

          return (
            <button
              key={phase.id}
              aria-pressed={isSelected}
              onClick={() => onSelectPhaseId(phase.id)}
              className={`snap-start p-2 rounded-lg text-left whitespace-nowrap transition-colors cursor-pointer border ${
                isSelected
                  ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                  : 'bg-white dark:bg-vina-surface border-slate-200 dark:border-vina-border text-slate-800 dark:text-vina-body hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <div className="flex items-center justify-between gap-3 text-xs font-bold">
                <span>{phase.title}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded ${
                    isSelected
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 dark:bg-vina-raised text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {phase.status}
                </span>
              </div>
              <div className="text-[11px] opacity-80 mt-0.5 flex items-center gap-2">
                <span>{phaseTasksCount} tâches</span>
                <span>·</span>
                <span className="truncate max-w-[150px]">
                  {phase.deliverables.length > 0
                    ? `Livrables : ${phase.deliverables.join(', ')}`
                    : `${phase.startDate} → ${phase.endDate}`}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {selectedPhase && (
        <div className="mt-2 flex items-center gap-2 text-xs">
          <span className="text-slate-500 dark:text-vina-muted">Phase sélectionnée : {selectedPhase.title}</span>
          <button
            type="button"
            onClick={() => onEditPhase(selectedPhase)}
            className="flex items-center gap-1 px-2 py-1 rounded-lg font-semibold text-slate-700 dark:text-vina-body border border-slate-300 dark:border-vina-border hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer" hidden={readOnly}
          >
            <Pencil className="w-3 h-3" />
            Modifier
          </button>
          <button
            type="button"
            onClick={() => onDeletePhase(selectedPhase)}
            className="flex items-center gap-1 px-2 py-1 rounded-lg font-semibold text-red-600 border border-red-200 dark:border-red-900 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer" hidden={readOnly}
          >
            <Trash2 className="w-3 h-3" />
            Supprimer
          </button>
        </div>
      )}
    </div>
  );
};
