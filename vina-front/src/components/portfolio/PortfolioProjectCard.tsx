import React from 'react';
import { Layers, Kanban, Calendar, ArrowRight } from 'lucide-react';
import { Project } from '../../types';
import { ProgressBar } from '../ProgressBar';
import { getProjectProgress } from '../../utils/progress';

interface PortfolioProjectCardProps {
  project: Project;
  onSelectProject: (project: Project) => void;
  isCollaborative?: boolean;
}

const STATUS_STYLES: Record<Project['status'], string> = {
  'En cours': 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300',
  'En pause': 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300',
  Livré: 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-sky-300',
  Archivé: 'bg-slate-200 dark:bg-vina-raised text-slate-600 dark:text-vina-body',
};

export const PortfolioProjectCard: React.FC<PortfolioProjectCardProps> = ({
  project,
  onSelectProject,
  isCollaborative = false,
}) => {
  const { percent, summary } = getProjectProgress(project);
  return (
    <div
      role="button"
      tabIndex={0}
      onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelectProject(project);}}}
      onClick={() => onSelectProject(project)}
      className="vina-project-card group rounded-2xl p-5 bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border hover:border-blue-500 dark:hover:border-blue-500/80 shadow-xs hover:shadow-md flex flex-col justify-between cursor-pointer"
    >
      <div>
        <div className="flex items-center justify-between mb-2.5 text-xs">
          <span className="font-semibold text-blue-600 dark:text-sky-300">
            {project.category}
          </span>
          <span className={`px-2 py-0.5 rounded-md font-bold text-[11px] ${STATUS_STYLES[project.status]}`}>
            {project.status}
          </span>
        </div>

        <h3 className="text-base font-bold text-slate-900 dark:text-vina-text group-hover:text-blue-600 dark:group-hover:text-sky-300 transition-colors">
          {project.title}
        </h3>

        <p className="mt-2 text-xs text-slate-600 dark:text-vina-muted line-clamp-2 leading-relaxed">
          {project.description}
        </p>
      </div>

      <div className="mt-5 pt-3.5 border-t border-slate-100 dark:border-vina-border space-y-2.5">
        <ProgressBar percent={percent} summary={summary} showDetails />
        {!isCollaborative ? (
          <>
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-vina-muted">
              <div className="flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-amber-500" />
                <span>{project.phases.length} Phases</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Kanban className="w-3.5 h-3.5 text-blue-500" />
                <span>{summary.total} Tâches</span>
              </div>
              <span className="font-bold text-amber-600 dark:text-amber-400">
                Santé : {project.health?.sante || 'Non calculée'}
              </span>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-vina-muted">
              <div className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                <span>{project.deadline}</span>
              </div>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                {project.budget}
              </span>
            </div>
          </>
        ) : (
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-vina-muted">Attribution :</span>
            <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-semibold text-[11px]">
              {project.myRole}
            </span>
          </div>
        )}

        <div className="pt-2 flex items-center justify-between">
          <div className="flex -space-x-1.5 overflow-hidden">
            {project.collaborators.map((c) => (
              <img
                key={c.id}
                src={c.avatar}
                alt={c.name}
                className="inline-block h-6 w-6 rounded-full ring-2 ring-white dark:ring-slate-900 object-cover"
                title={c.name}
              />
            ))}
          </div>

          <div className="flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-sky-300 group-hover:translate-x-1 transition-transform">
            <span>Accéder</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </div>
        </div>
      </div>
    </div>
  );
};
