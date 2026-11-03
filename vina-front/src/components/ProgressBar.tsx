import React from 'react';
import { TaskSummary } from '../types';

interface ProgressBarProps {
  percent: number;
  summary: TaskSummary;
  /** Affiche le détail des tâches sous la barre. */
  showDetails?: boolean;
  compact?: boolean;
}

/** Barre de progression segmentée : terminées, à valider, en cours (les « à faire » restent vides). */
export const ProgressBar: React.FC<ProgressBarProps> = ({ percent, summary, showDetails = false, compact = false }) => {
  const total = summary.total;
  const segment = (count: number) => (total > 0 ? (count / total) * 100 : 0);
  const tooltip =
    total === 0
      ? 'Aucune tâche : progression 0 %'
      : `${summary.done} terminée(s), ${summary.review} à valider, ${summary.in_progress} en cours, ${summary.todo} à faire`;

  return (
    <div className="w-full" title={tooltip}>
      <div className="flex items-center justify-between mb-1 text-[11px]">
        <span className="font-semibold text-slate-600 dark:text-vina-body">Progression</span>
        <span className="font-bold text-slate-900 dark:text-vina-text">{percent} %</span>
      </div>
      <div
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className={`w-full flex overflow-hidden rounded-full bg-slate-200 dark:bg-vina-raised ${compact ? 'h-1.5' : 'h-2'}`}
      >
        <div className="bg-emerald-500 transition-[width] duration-300 ease-out" style={{ width: `${segment(summary.done)}%` }} />
        <div className="bg-sky-500 transition-[width] duration-300 ease-out" style={{ width: `${segment(summary.review)}%` }} />
        <div className="bg-amber-400 transition-[width] duration-300 ease-out" style={{ width: `${segment(summary.in_progress)}%` }} />
      </div>
      {showDetails && (
        <div className="mt-1 flex flex-wrap gap-x-3 text-[10px] text-slate-500 dark:text-vina-muted">
          <span>{summary.done} terminée(s)</span>
          <span>{summary.review} à valider</span>
          <span>{summary.in_progress} en cours</span>
          <span>{summary.todo} à faire</span>
        </div>
      )}
    </div>
  );
};
