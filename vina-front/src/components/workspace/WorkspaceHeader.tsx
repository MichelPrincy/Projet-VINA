import {projectAccess, privilegeLabels} from "../../utils/projectAccess";
import React, { useState, useRef, useEffect } from 'react';
import {
  ArrowLeft,
  Bot,
  Kanban,
  BarChart2,
  Mail,
  ChevronDown,
  User as UserIcon,
  Settings,
  LogOut,
  MessageSquare,
  Target,
  ShieldAlert,
  ClipboardCheck,
  Users,
} from 'lucide-react';
import { Project, User } from '../../types';
import { ThemeToggle } from '../ThemeToggle';
import { ProgressBar } from '../ProgressBar';
import { getProjectProgress } from '../../utils/progress';
import {WorkspaceViewMenu} from './WorkspaceViewMenu';

export type WorkspaceTab = 'kanban' | 'indicateurs' | 'risques' | 'evaluations' | 'evaluation' | 'assistant' | 'rapports' | 'alertes';

const WORKSPACE_TABS: { id: WorkspaceTab; label: string; icon: React.ReactNode }[] = [
  { id: 'kanban', label: 'Kanban', icon: <Kanban className="w-3.5 h-3.5" /> },
  { id: 'indicateurs', label: 'Indicateurs', icon: <Target className="w-3.5 h-3.5 text-sky-400" /> },
  { id: 'risques', label: 'Risques', icon: <ShieldAlert className="w-3.5 h-3.5 text-amber-400" /> },
  { id: 'evaluations', label: 'Évaluations', icon: <ClipboardCheck className="w-3.5 h-3.5 text-emerald-400" /> },
  { id: 'assistant', label: 'Chat VINA IA', icon: <Bot className="w-3.5 h-3.5" /> },
  { id: 'rapports', label: 'Rapports IA', icon: <ClipboardCheck className="w-3.5 h-3.5" /> },
  { id: 'alertes', label: 'Alertes', icon: <ShieldAlert className="w-3.5 h-3.5" /> },
  { id: 'evaluation', label: 'Synthèse', icon: <BarChart2 className="w-3.5 h-3.5 text-amber-400" /> },
];

interface WorkspaceHeaderProps {
  project: Project;
  currentUser: User;
  isDark: boolean;
  onToggleTheme: () => void;
  onBackToPortfolio: () => void;
  onOpenProfile: () => void;
  onOpenProjectSettings: () => void;
  onLogout: () => void;
  onOpenTeamInviteModal: () => void;
  activeWorkspaceTab: WorkspaceTab;
  setActiveWorkspaceTab: (tab: WorkspaceTab) => void;
  mobileLeftSidebarOpen: boolean;
  setMobileLeftSidebarOpen: (open: boolean) => void;
  aiPrompt: string;
  setAiPrompt: (val: string) => void;
  onAiPromptSubmit: (e: React.FormEvent) => void;
}

export const WorkspaceHeader: React.FC<WorkspaceHeaderProps> = ({
  project,
  currentUser,
  isDark,
  onToggleTheme,
  onBackToPortfolio,
  onOpenProfile,
  onOpenProjectSettings,
  onLogout,
  onOpenTeamInviteModal,
  activeWorkspaceTab,
  setActiveWorkspaceTab,
  mobileLeftSidebarOpen,
  setMobileLeftSidebarOpen,
  aiPrompt,
  setAiPrompt,
  onAiPromptSubmit,
}) => {
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const profileMenu = useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!showProfileMenu)return;
    const outside=(e:PointerEvent)=>{if(!profileMenu.current?.contains(e.target as Node))setShowProfileMenu(false);};
    const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){setShowProfileMenu(false);profileMenu.current?.querySelector('button')?.focus();}};
    document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);
    return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};
  },[showProfileMenu]);
  const progress = getProjectProgress(project);

  return (
    <header className="vina-topbar shrink-0 z-40 backdrop-blur-md border-b border-slate-200 dark:border-vina-border bg-white/95 dark:bg-vina-canvas/90 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
      {/* Left: Project title & Back to portfolio */}
      <div className="flex items-center gap-3 shrink-0 min-w-0 w-full sm:w-auto">
        <button
          onClick={onBackToPortfolio}
          className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 dark:text-vina-body dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center gap-1 text-xs font-semibold"
          title="Revenir au portefeuille"
        >
          <ArrowLeft className="w-4 h-4 text-blue-600 dark:text-sky-400" />
          <span className="hidden md:inline">Portefeuille</span>
        </button>

        {/* Toggle button to open left chat on narrow screens */}
        <button
          aria-label="Ouvrir le Chat et Planning"
          onClick={() => setMobileLeftSidebarOpen(!mobileLeftSidebarOpen)}
          className="md:hidden p-1.5 rounded-lg text-slate-600 hover:text-slate-900 dark:text-vina-body dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center gap-1 text-xs font-semibold"
          title="Ouvrir le Chat et Planning"
        >
          <MessageSquare className="w-4 h-4 text-blue-600 dark:text-sky-400" />
          <span className="text-[11px]">Chat</span>
        </button>

        <div className="h-4 w-px bg-slate-300 dark:bg-vina-raised hidden sm:block" />

        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-vina-text truncate max-w-[200px] sm:max-w-xs md:max-w-sm">
              {project.title}
            </h1>
            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-sky-300 hidden lg:inline">
              {project.category}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-vina-muted">
            <span className="text-amber-600 dark:text-amber-400 font-semibold">
              Santé : {project.health?.sante || 'Non calculée'}
            </span>
            <span>·</span>
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
              Budget prévu : {project.budget}
            </span>
            <span>·</span>
            <span>Échéance : {project.deadline}</span>
          </div>
          <div className="mt-1 w-60 max-w-full">
            <ProgressBar compact percent={progress.percent} summary={progress.summary} />
          </div>
          <p className="mt-1 text-[10px] font-semibold text-blue-700 dark:text-vina-link" aria-label="Votre droit sur ce projet">
            {privilegeLabels[projectAccess(project).privilege]}{!projectAccess(project).planning ? ' · Consultation seule' : ''}
          </p>
        </div>
      </div>

      {/* Center: Input text to discuss with AI */}
      <div className="hidden md:block flex-1 max-w-lg mx-2 min-w-0">
        <form onSubmit={onAiPromptSubmit} className="relative flex items-center" hidden={!projectAccess(project).ai}>
          <div className="absolute left-3 text-blue-600 dark:text-sky-400">
            <Bot className="w-4 h-4" />
          </div>
          <input
            type="text"
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder="Écrire à VINA IA…"
            className="w-full pl-9 pr-20 py-2 rounded-xl border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-surface text-slate-900 dark:text-vina-text placeholder-slate-400 dark:placeholder-slate-500 text-xs sm:text-sm focus:outline-none focus:border-blue-600 transition-colors shadow-xs"
          />
          <button
            type="submit"
            className="absolute right-1 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors cursor-pointer"
          >
            Ouvrir
          </button>
        </form>
      </div>

      {/* Right: View Switcher, Theme Toggle & Profile Dropdown */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <WorkspaceViewMenu tabs={WORKSPACE_TABS} value={activeWorkspaceTab} onChange={setActiveWorkspaceTab}/>
        <button
          disabled={!projectAccess(project).admin}
          onClick={onOpenTeamInviteModal}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-blue-700 dark:text-sky-300 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/60 shadow-xs transition-colors cursor-pointer active:scale-95"
          style={!projectAccess(project).admin ? {opacity:0.4,cursor:'not-allowed'} : undefined}
          title="Gérer l'équipe du projet"
        >
          <Users className="w-3.5 h-3.5 text-amber-500" />
          <span className="hidden sm:inline">Équipe</span>
        </button>

        <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />

        {/* Profile Dropdown */}
        <div className="relative" ref={profileMenu}>
          <button
            aria-label="Menu du profil"
            aria-expanded={showProfileMenu}
            onClick={() => setShowProfileMenu(!showProfileMenu)}
            className="flex items-center gap-1.5 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer focus-visible:outline-none"
          >
            <img
              src={currentUser.avatar}
              alt={currentUser.name}
              className="w-8 h-8 rounded-full object-cover ring-2 ring-blue-500"
            />
            <ChevronDown className="w-3.5 h-3.5 text-slate-500 dark:text-vina-body" />
          </button>

          {showProfileMenu && (
            <div className="vina-dialog-enter absolute right-0 mt-2 w-56 rounded-2xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border shadow-xl py-2 z-50">
              <div className="px-4 py-2 border-b border-slate-100 dark:border-vina-border">
                <div className="font-bold text-xs text-slate-900 dark:text-vina-text truncate">
                  {currentUser.name}
                </div>
                <div className="text-[11px] text-amber-600 dark:text-amber-400 truncate">
                  {currentUser.role}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowProfileMenu(false);
                  onOpenTeamInviteModal();
                }}
                className="w-full px-4 py-2 text-left text-xs text-slate-700 dark:text-vina-body hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer" hidden={!projectAccess(project).admin}
              >
                <Users className="w-4 h-4 text-emerald-500" />
                <span>Gérer l'équipe</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowProfileMenu(false);
                  onOpenProfile();
                }}
                className="w-full px-4 py-2 text-left text-xs text-slate-700 dark:text-vina-body hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
              >
                <UserIcon className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                <span>Paramètres du profil</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowProfileMenu(false);
                  onOpenProjectSettings();
                }}
                className="w-full px-4 py-2 text-left text-xs text-slate-700 dark:text-vina-body hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer" hidden={!projectAccess(project).admin}
              >
                <Settings className="w-4 h-4 text-amber-500" />
                <span>Paramétrage du projet</span>
              </button>

              <div className="my-1 border-t border-slate-100 dark:border-vina-border" />

              <button
                type="button"
                onClick={() => {
                  setShowProfileMenu(false);
                  onLogout();
                }}
                className="w-full px-4 py-2 text-left text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2.5 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Se déconnecter</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
