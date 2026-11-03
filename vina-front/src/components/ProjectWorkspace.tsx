import {projectAccess} from "../utils/projectAccess";
import React, { useState, lazy, Suspense } from 'react';
import confetti from 'canvas-confetti';
import { Project, ColumnId, User, Phase, Task, MilestoneStatus, DeliverableStatus, ChatChannel } from '../types';
import { usePhysicalDrag } from '../hooks/usePhysicalDrag';
import { WorkspaceHeader } from './workspace/WorkspaceHeader';
import { WorkspaceSidebar } from './workspace/WorkspaceSidebar';
import { PhaseSelector } from './workspace/PhaseSelector';
import { KanbanBoard } from './workspace/KanbanBoard';
import { FloatingDraggedCard } from './workspace/FloatingDraggedCard';
import { EvaluationReportView } from './workspace/EvaluationReportView';
import { IndicatorsPanel } from './workspace/IndicatorsPanel';
import { RisksPanel } from './workspace/RisksPanel';
import { EvaluationsPanel } from './workspace/EvaluationsPanel';
import { WorkspaceTab } from './workspace/WorkspaceHeader';
import { useProjectChat } from '../hooks/useProjectChat';
import { AlertsPanel } from './workspace/AlertsPanel';
import { fetchProjectDetails } from '../services/projectDetails';
import { AddPhaseModal } from './workspace/AddPhaseModal';
import { createPhase, updatePhase, deletePhase, NewPhaseInput } from '../services/phases';
import { createTask, createSubtask, toggleSubtask, updateSubtask, deleteSubtask, updateTaskStatus, updateTask, deleteTask, EditTaskInput } from '../services/tasks';
import { EditTaskModal } from './workspace/EditTaskModal';
import { useToast } from './ToastProvider';
import { TeamInviteModal } from './TeamInviteModal';
const AiChat=lazy(()=>import('./workspace/AiChat').then(module=>({default:module.AiChat})));
const AiStudio=lazy(()=>import('./workspace/AiStudio').then(module=>({default:module.AiStudio})));
import {
  NewMilestoneInput,
  createMilestone,
  updateMilestoneStatus,
  deleteMilestone,
  createDeliverable,
  updateDeliverableStatus,
  deleteDeliverable,
} from '../services/milestones';

interface ProjectWorkspaceProps {
  project: Project;
  currentUser: User;
  isDark: boolean;
  onToggleTheme: () => void;
  onBackToPortfolio: () => void;
  onUpdateProject: (updated: Project) => void;
  onLogout: () => void;
  onOpenProfile: () => void;
  onOpenProjectSettings: () => void;
}

export const ProjectWorkspace: React.FC<ProjectWorkspaceProps> = ({
  project,
  currentUser,
  isDark,
  onToggleTheme,
  onBackToPortfolio,
  onUpdateProject,
  onLogout,
  onOpenProfile,
  onOpenProjectSettings,
}) => {
  const access = projectAccess(project);
  // Tabs & Views
  const { notify, confirm } = useToast();

  // Chat temps réel du projet (historique + WebSocket)
  const chat = useProjectChat(project.id);

  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState<WorkspaceTab>('kanban');
  const [selectedPhaseId, setSelectedPhaseId] = useState<string>('all');
  const [mobileLeftSidebarOpen, setMobileLeftSidebarOpen] = useState(false);

  // Modals
  const [showTeamInviteModal, setShowTeamInviteModal] = useState(false);
  const [showAddPhaseModal, setShowAddPhaseModal] = useState(false);
  const [editingPhase, setEditingPhase] = useState<Phase | null>(null);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  // Vina IA Copilot State
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiQuestion, setAiQuestion] = useState('');
  const [questionVersion, setQuestionVersion] = useState(0);
  const refreshFromServer = async () => onUpdateProject(await fetchProjectDetails(project.id, currentUser));

  // Physical Drag & Drop Hook with Pendulum Swing
  const handleDropTask = (taskId: string, targetColId: ColumnId) => {
    if (!access.planning) return;
    const previousTasks = project.tasks;
    const droppedTask = previousTasks.find((t) => t.id === taskId);
    if (!droppedTask || droppedTask.columnId === targetColId) return;

    // Mise à jour immédiate de l'interface, annulée si le backend refuse
    onUpdateProject({
      ...project,
      tasks: previousTasks.map((t) => (t.id === taskId ? { ...t, columnId: targetColId } : t)),
    });

    if (targetColId === 'done') {
      confetti({
        disableForReducedMotion: true,
        particleCount: 50,
        spread: 60,
        origin: { y: 0.7 },
        colors: ['#2563eb', '#d4af37', '#10b981'],
      });
    }

    updateTaskStatus(taskId, targetColId).catch((err) => {
      onUpdateProject({ ...project, tasks: previousTasks });
      notify(err instanceof Error ? err.message : 'Le changement de statut a échoué.', 'error');
    });
  };

  const { dragSession, hoveredColumnId, handleStartTaskDrag } = usePhysicalDrag({
    onDropTask: handleDropTask,
  });

  // Helper to find Phase Name
  const getPhaseName = (phaseId: string) => {
    const phase = project.phases.find((p) => p.id === phaseId);
    return phase ? phase.title : 'Phase';
  };

  // Filter tasks by selected phase
  const visibleTasks = project.tasks.filter((task) => {
    if (selectedPhaseId === 'all') return true;
    return task.phaseId === selectedPhaseId;
  });

  // Chat : envoi via la WebSocket (le serveur diffuse le message à tous les membres connectés)
  const handleSendChatMessage = (text: string, channel: ChatChannel): boolean => access.chat && chat.send(text, channel);

  const handleUpdateSubtask = async (taskId: string, subtaskId: string, title: string) => {
    if (!access.planning) return;
    const sub = project.tasks.find(t => t.id === taskId)?.subtasks.find(s => s.id === subtaskId);
    if (!sub) return;
    const updated = await updateSubtask(subtaskId, title, sub.completed);
    onUpdateProject({...project, tasks: project.tasks.map(t => t.id === taskId
      ? {...t, subtasks: t.subtasks.map(s => s.id === subtaskId ? updated : s)} : t)});
  };
  const handleDeleteSubtask = async (taskId: string, subtaskId: string) => {
    if (!access.planning || !await confirm({title:'Supprimer cette sous-tâche ?',message:'La sous-tâche sera supprimée du projet.',confirmLabel:'Supprimer',danger:true})) return;
    await deleteSubtask(subtaskId);
    onUpdateProject({...project, tasks: project.tasks.map(t => t.id === taskId
      ? {...t, subtasks: t.subtasks.filter(s => s.id !== subtaskId)} : t)});
  };

  // Milestone creation handler : POST /framework/jalons (les erreurs remontent au formulaire)
  const handleAddMilestone = async (input: NewMilestoneInput) => {
    const created = await createMilestone(input);
    onUpdateProject({ ...project, milestones: [...project.milestones, created] });
  };

  // Statut d'un jalon : PUT /framework/jalons/{id} (appliqué tout de suite, annulé si le backend refuse)
  const handleSetMilestoneStatus = (milestoneId: string, status: MilestoneStatus) => {
    const previous = project.milestones;
    onUpdateProject({
      ...project,
      milestones: previous.map((m) => (m.id === milestoneId ? { ...m, status } : m)),
    });
    updateMilestoneStatus(milestoneId, status).catch((err) => {
      onUpdateProject({ ...project, milestones: previous });
      notify(err instanceof Error ? err.message : 'Le changement de statut du jalon a échoué.', 'error');
    });
  };

  // DELETE /framework/jalons/{id}
  const handleDeleteMilestone = async (milestoneId: string) => {
    try {
      await deleteMilestone(milestoneId);
      onUpdateProject({ ...project, milestones: project.milestones.filter((m) => m.id !== milestoneId) });
    } catch (err) {
      notify(err instanceof Error ? err.message : 'La suppression du jalon a échoué.', 'error');
    }
  };

  // POST /framework/jalons/{id}/livrables (les erreurs remontent au formulaire)
  const handleAddDeliverable = async (milestoneId: string, title: string) => {
    const created = await createDeliverable(milestoneId, title);
    onUpdateProject({
      ...project,
      milestones: project.milestones.map((m) =>
        m.id === milestoneId ? { ...m, deliverables: [...m.deliverables, created] } : m
      ),
    });
  };

  // PUT /framework/livrables/{id} (appliqué tout de suite, annulé si le backend refuse)
  const handleSetDeliverableStatus = (milestoneId: string, deliverableId: string, status: DeliverableStatus) => {
    const previous = project.milestones;
    onUpdateProject({
      ...project,
      milestones: previous.map((m) =>
        m.id === milestoneId
          ? { ...m, deliverables: m.deliverables.map((d) => (d.id === deliverableId ? { ...d, status } : d)) }
          : m
      ),
    });
    updateDeliverableStatus(deliverableId, status).catch((err) => {
      onUpdateProject({ ...project, milestones: previous });
      notify(err instanceof Error ? err.message : 'Le changement de statut du livrable a échoué.', 'error');
    });
  };

  // DELETE /framework/livrables/{id}
  const handleDeleteDeliverable = async (milestoneId: string, deliverableId: string) => {
    try {
      await deleteDeliverable(deliverableId);
      onUpdateProject({
        ...project,
        milestones: project.milestones.map((m) =>
          m.id === milestoneId ? { ...m, deliverables: m.deliverables.filter((d) => d.id !== deliverableId) } : m
        ),
      });
    } catch (err) {
      notify(err instanceof Error ? err.message : 'La suppression du livrable a échoué.', 'error');
    }
  };

  // Task creation handler : POST /tasks/ (les erreurs remontent au formulaire)
  const handleCreateTask = async (
    columnId: ColumnId,
    title: string,
    description: string,
    roleId: string,
    priority: 'Basse' | 'Moyenne' | 'Haute' | 'Urgente',
    dueDate: string
  ) => {
    const assignedPhaseId =
      selectedPhaseId !== 'all' ? selectedPhaseId : project.phases[0]?.id || '';

    const newTask = await createTask(project.id, {
      columnId,
      title,
      description,
      roleId,
      priority,
      dueDate,
      phaseId: assignedPhaseId,
    });

    onUpdateProject({
      ...project,
      tasks: [...project.tasks, newTask],
    });
  };

  // Subtask toggle handler : PATCH /tasks/subtasks/{id}/toggle
  const handleToggleSubtask = (taskId: string, subtaskId: string) => {
    if (!access.planning) return;
    const previousTasks = project.tasks;
    const flip = (tasks: Task[]) =>
      tasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              subtasks: t.subtasks.map((sub) =>
                sub.id === subtaskId ? { ...sub, completed: !sub.completed } : sub
              ),
            }
          : t
      );

    onUpdateProject({ ...project, tasks: flip(previousTasks) });

    toggleSubtask(subtaskId).catch((err) => {
      onUpdateProject({ ...project, tasks: previousTasks });
      notify(err instanceof Error ? err.message : 'Le changement de la sous-tâche a échoué.', 'error');
    });
  };

  // Add subtask handler : POST /tasks/{id}/subtasks (les erreurs remontent à la carte)
  const handleAddSubtask = async (taskId: string, title: string) => {
    const newSubtask = await createSubtask(taskId, title);
    onUpdateProject({
      ...project,
      tasks: project.tasks.map((t) =>
        t.id === taskId ? { ...t, subtasks: [...t.subtasks, newSubtask] } : t
      ),
    });
  };

  // Phase creation handler : POST /phases/ puis ajout à la liste locale
  const handleAddPhase = async (input: NewPhaseInput) => {
    const newPhase = await createPhase(project.id, input, project.phases.length + 1);
    onUpdateProject({
      ...project,
      phases: [...project.phases, newPhase],
    });
  };

  // Modification d'une phase : PUT /phases/{id}
  const handleUpdatePhase = async (input: NewPhaseInput) => {
    if (!editingPhase) return;
    const updated = await updatePhase(editingPhase.id, input, editingPhase.order);
    onUpdateProject({
      ...project,
      phases: project.phases.map((p) => (p.id === updated.id ? updated : p)),
    });
    notify('Phase mise à jour.', 'success');
  };

  // Suppression d'une phase : DELETE /phases/{id} (ses jalons sont supprimés, ses tâches restent sans phase)
  const handleDeletePhase = async (phase: Phase) => {
    const phaseMilestones = project.milestones.filter((m) => m.phaseId === phase.id).length;
    const phaseTasks = project.tasks.filter((t) => t.phaseId === phase.id).length;
    const ok = await confirm({
      title: `Supprimer la phase « ${phase.title} » ?`,
      message:
        `${phaseMilestones} jalon(s) et leurs livrables seront supprimés.\n` +
        `${phaseTasks} tâche(s) seront conservées mais n'auront plus de phase.`,
      confirmLabel: 'Supprimer la phase',
      danger: true,
    });
    if (!ok) return;
    try {
      await deletePhase(phase.id);
      setSelectedPhaseId('all');
      onUpdateProject({
        ...project,
        phases: project.phases.filter((p) => p.id !== phase.id),
        tasks: project.tasks.map((t) => (t.phaseId === phase.id ? { ...t, phaseId: '' } : t)),
        milestones: project.milestones.filter((m) => m.phaseId !== phase.id),
      });
      notify('Phase supprimée.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'La suppression de la phase a échoué.', 'error');
    }
  };

  // Modification d'une tâche : PUT /tasks/{id}
  const handleUpdateTask = async (input: EditTaskInput) => {
    if (!editingTask) return;
    const updated = await updateTask(project.id, editingTask.id, input);
    onUpdateProject({
      ...project,
      tasks: project.tasks.map((t) => (t.id === updated.id ? updated : t)),
    });
    notify('Tâche mise à jour.', 'success');
  };

  // Suppression d'une tâche : DELETE /tasks/{id}
  const handleDeleteTask = async (task: Task) => {
    const ok = await confirm({
      title: 'Supprimer cette tâche ?',
      message: `« ${task.title} » et ses ${task.subtasks.length} sous-tâche(s) seront supprimées.`,
      confirmLabel: 'Supprimer',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteTask(task.id);
      onUpdateProject({ ...project, tasks: project.tasks.filter((t) => t.id !== task.id) });
      notify('Tâche supprimée.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'La suppression de la tâche a échoué.', 'error');
    }
  };

  // Ouvre l'atelier avec la question, sans requête payante implicite.
  const handleAiPromptSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAiQuestion(aiPrompt.trim());
    setAiPrompt('');
    setQuestionVersion(v => v+1);
    setActiveWorkspaceTab('assistant');
  };

  return (
    <div
      className={`vina-screen h-dvh max-h-dvh flex flex-col overflow-hidden transition-colors ${
        isDark ? 'bg-vina-canvas text-slate-100' : 'bg-slate-50 text-slate-900'
      }`}
    >
      {/* 1. EN-TÊTE SUPÉRIEUR DU PROJET (FIXE) */}
      <WorkspaceHeader
        project={project}
        currentUser={currentUser}
        isDark={isDark}
        onToggleTheme={onToggleTheme}
        onBackToPortfolio={onBackToPortfolio}
        onOpenProfile={onOpenProfile}
        onOpenProjectSettings={onOpenProjectSettings}
        onLogout={onLogout}
        onOpenTeamInviteModal={() => setShowTeamInviteModal(true)}
        activeWorkspaceTab={activeWorkspaceTab}
        setActiveWorkspaceTab={setActiveWorkspaceTab}
        mobileLeftSidebarOpen={mobileLeftSidebarOpen}
        setMobileLeftSidebarOpen={setMobileLeftSidebarOpen}
        aiPrompt={aiPrompt}
        setAiPrompt={setAiPrompt}
        onAiPromptSubmit={handleAiPromptSubmit}
      />

      {/* CORPS PRINCIPAL DIVISÉ EN DEUX (GAUCHE FIXE & MILIEU QUI DÉFILE) */}
      <div className="flex-1 flex overflow-hidden min-h-0 h-full relative">
        {/* 2. ESPACE DE GAUCHE : CHAT & PLANNINGS FIXÉ SUR LE CÔTÉ GAUCHE */}
        <WorkspaceSidebar
          assistantActive={activeWorkspaceTab==='assistant'}
          onOpenAssistant={()=>setActiveWorkspaceTab('assistant')}
          onLeaveAssistant={()=>setActiveWorkspaceTab('kanban')}
          project={project}
          currentUser={currentUser}
          mobileLeftSidebarOpen={mobileLeftSidebarOpen}
          setMobileLeftSidebarOpen={setMobileLeftSidebarOpen}
          chatMessages={chat.messages}
          chatStatus={chat.status}
          chatError={chat.error}
          onSendChatMessage={handleSendChatMessage}
          onAddMilestone={handleAddMilestone}
          onSetMilestoneStatus={handleSetMilestoneStatus}
          onDeleteMilestone={handleDeleteMilestone}
          onAddDeliverable={handleAddDeliverable}
          onSetDeliverableStatus={handleSetDeliverableStatus}
          onDeleteDeliverable={handleDeleteDeliverable}
          getPhaseName={getPhaseName}
        />

        {/* 3. LE GRAND MILIEU : SEUL À DÉFILER VERTICALEMENT DE BAS EN HAUT */}
        <main className={`vina-scroll flex-1 flex flex-col ${activeWorkspaceTab==='assistant'?'overflow-hidden':'overflow-y-auto'} overflow-x-hidden min-h-0 h-full`} key={activeWorkspaceTab}>
          <div className={`vina-page-enter flex flex-col ${activeWorkspaceTab==='assistant'?'flex-1 min-h-0 h-full':'min-h-full'}`}>
          {activeWorkspaceTab === 'kanban' ? (
            <>
              {/* Entête du milieu : Phases et livrables CDC / TDR */}
              <PhaseSelector readOnly={!access.planning}
                phases={project.phases}
                tasks={project.tasks}
                selectedPhaseId={selectedPhaseId}
                onSelectPhaseId={setSelectedPhaseId}
                onOpenAddPhaseModal={() => {
                  setEditingPhase(null);
                  setShowAddPhaseModal(true);
                }}
                onEditPhase={(phase) => {
                  setEditingPhase(phase);
                  setShowAddPhaseModal(true);
                }}
                onDeletePhase={handleDeletePhase}
              />

              {/* Les 4 colonnes Kanban avec rôles et drag balançant */}
              <KanbanBoard readOnly={!access.planning}
                tasks={visibleTasks}
                projectRoles={project.roles}
                getPhaseName={getPhaseName}
                dragSession={dragSession}
                hoveredColumnId={hoveredColumnId}
                onStartDrag={handleStartTaskDrag}
                onToggleSubtask={handleToggleSubtask}
                onAddSubtask={handleAddSubtask}
                onUpdateSubtask={handleUpdateSubtask}
                onDeleteSubtask={handleDeleteSubtask}
                onEditTask={setEditingTask}
                onDeleteTask={handleDeleteTask}
                onCreateTask={handleCreateTask}
              />
            </>
          ) : activeWorkspaceTab === 'assistant' ? (
            <Suspense fallback={<p role="status" className="p-6 text-sm text-slate-500 dark:text-vina-muted">Ouverture de la conversation…</p>}><AiChat key={`${project.id}-${questionVersion}`} project={project} initialMessage={aiQuestion} currentUserId={currentUser.id} onApplied={refreshFromServer}/></Suspense>
          ) : activeWorkspaceTab === 'rapports' ? (
            <Suspense fallback={<p role="status" className="p-6 text-sm text-slate-500 dark:text-vina-muted">Ouverture des rapports…</p>}><AiStudio key={`reports-${project.id}`} project={project} reportsOnly onApplied={refreshFromServer}/></Suspense>
          ) : activeWorkspaceTab === 'alertes' ? (
            <AlertsPanel project={project}/>
          ) : activeWorkspaceTab === 'indicateurs' ? (
            <IndicatorsPanel project={project} onUpdateProject={onUpdateProject} />
          ) : activeWorkspaceTab === 'risques' ? (
            <RisksPanel project={project} onUpdateProject={onUpdateProject} />
          ) : activeWorkspaceTab === 'evaluations' ? (
            <EvaluationsPanel project={project} onUpdateProject={onUpdateProject} />
          ) : (
            /* Vue Rapport : cadre logique, jalons et synthèse du projet */
            <EvaluationReportView project={project} getPhaseName={getPhaseName} />
          )}
          </div>
        </main>
      </div>

      {/* CARTE UNIQUE FLOTTANTE RELIÉE À LA SOURIS (BALANCEMENT PHYSIQUE SELON VITESSE) */}
      {dragSession && (
        <FloatingDraggedCard
          dragSession={dragSession}
          projectRoles={project.roles}
          getPhaseName={getPhaseName}
        />
      )}

      {/* MODAL AJOUT DE PHASE */}
      {editingTask && (
        <EditTaskModal
          key={editingTask.id}
          task={editingTask}
          roles={project.roles}
          phases={project.phases}
          onClose={() => setEditingTask(null)}
          onSave={handleUpdateTask}
        />
      )}

      <AddPhaseModal
        isOpen={showAddPhaseModal}
        onClose={() => {
          setShowAddPhaseModal(false);
          setEditingPhase(null);
        }}
        initialPhase={editingPhase}
        onAddPhase={editingPhase ? handleUpdatePhase : handleAddPhase}
      />

      {/* MODAL D'INVITATION D'ÉQUIPE PAR EMAIL */}
      {showTeamInviteModal && (
        <TeamInviteModal
          project={project}
          currentUser={currentUser}
          isOpen={showTeamInviteModal}
          onClose={() => setShowTeamInviteModal(false)}
          onUpdateProject={onUpdateProject}
        />
      )}
    </div>
  );
};
