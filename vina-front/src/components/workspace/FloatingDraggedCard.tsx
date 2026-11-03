import React from 'react';
import { GripHorizontal } from 'lucide-react';
import { PhysicalDragSession, ProjectRole } from '../../types';

interface FloatingDraggedCardProps {
  dragSession: PhysicalDragSession;
  projectRoles?: ProjectRole[];
  getPhaseName: (phaseId: string) => string;
}

export const FloatingDraggedCard: React.FC<FloatingDraggedCardProps> = ({
  dragSession,
  projectRoles,
  getPhaseName,
}) => {
  const taskRole = projectRoles?.find((r) => r.id === dragSession.task.roleId);
  const headerColor = taskRole ? taskRole.color : '#2563eb';

  return (
    <div
      aria-hidden="true"
      className="fixed pointer-events-none z-50 select-none"
      style={{
        left: 0,
        top: 0,
        width: dragSession.cardWidth,
        transform: `translate3d(${dragSession.currentX - dragSession.grabOffsetX}px, ${
          dragSession.currentY - dragSession.grabOffsetY
        }px, 0) rotate(${dragSession.angle}deg)`,
        transformOrigin: '50% 16px',
        willChange: 'transform',
      }}
    >
      {/* Top carrier hook / cable */}
      <div className="flex flex-col items-center -mt-3 mb-0.5">
        <div className="w-2.5 h-3.5 bg-amber-500 rounded-xs shadow-md" />
        <div className="w-10 h-1 bg-amber-500 rounded-full shadow-xs" />
      </div>

      {/* Floating task card with role's header color */}
      <div className="rounded-xl overflow-hidden bg-white dark:bg-vina-surface border-2 border-blue-500 dark:border-blue-500 shadow-2xl ring-4 ring-blue-500/20">
        <div
          className="px-3 py-2 flex items-center justify-between text-white shadow-xs"
          style={{ backgroundColor: headerColor }}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <GripHorizontal className="w-3.5 h-3.5 opacity-90 shrink-0" />
            <span className="font-bold text-[11px] uppercase tracking-wider truncate max-w-[140px]">
              {taskRole ? taskRole.name : getPhaseName(dragSession.task.phaseId).split(':')[0]}
            </span>
          </div>
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-black/25 shrink-0">
            {dragSession.task.priority}
          </span>
        </div>

        <div className="p-3">
          <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-vina-text leading-snug">
            {dragSession.task.title}
          </h4>

          {dragSession.task.description && (
            <p className="mt-1 text-[11px] text-slate-600 dark:text-vina-body line-clamp-2">
              {dragSession.task.description}
            </p>
          )}

          <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-vina-border flex items-center justify-between text-[11px] text-slate-500 dark:text-vina-body">
            <div className="flex items-center gap-1.5">
              {dragSession.task.assignee && (
                <img
                  src={dragSession.task.assignee.avatar}
                  alt={dragSession.task.assignee.name}
                  className="w-4 h-4 rounded-full object-cover ring-1 ring-blue-500"
                />
              )}
              <span className="text-[10px]">{dragSession.task.dueDate}</span>
            </div>
            <span className="text-[10px] font-bold text-blue-600 dark:text-sky-300">
              {dragSession.task.subtasks.filter((s) => s.completed).length}/
              {dragSession.task.subtasks.length} sous-tâches
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
