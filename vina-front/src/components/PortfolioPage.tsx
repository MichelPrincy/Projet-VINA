import React, { useState } from 'react';
import {
  Plus,
  Search,
  FolderGit2,
  Users2,
  LogOut,
  Sparkles,
} from 'lucide-react';
import { Project, User } from '../types';
import { ThemeToggle } from './ThemeToggle';
import { PortfolioProjectCard } from './portfolio/PortfolioProjectCard';
import { NewProjectModal } from './portfolio/NewProjectModal';
import { NewProjectInput } from '../services/projects';
import { getProjectProgress } from '../utils/progress';
import { PortfolioAssistant } from './portfolio/PortfolioAssistant';

interface PortfolioPageProps {
  currentUser: User;
  projects: Project[];
  collaborativeProjects: Project[];
  isDark: boolean;
  onToggleTheme: () => void;
  onSelectProject: (project: Project) => void;
  onCreateNewProject: (input: NewProjectInput) => Promise<void>;
  isLoadingProjects?: boolean;
  projectsError?: string | null;
  onUpdateProject: (updatedProject: Project) => void;
  onLogout: () => void;
  onOpenProfile: () => void;
}

export const PortfolioPage: React.FC<PortfolioPageProps> = ({
  currentUser,
  projects,
  collaborativeProjects,
  isDark,
  onToggleTheme,
  onSelectProject,
  onCreateNewProject,
  isLoadingProjects = false,
  projectsError = null,
  onUpdateProject,
  onLogout,
  onOpenProfile,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [showNewProjectModal, setShowNewProjectModal] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [showAssistant, setShowAssistant] = useState(false);

  // Filter projects by search query and category
  const filterFn = (p: Project) => {
    const matchesSearch =
      p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.category.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = filterCategory === 'all' || p.category === filterCategory;
    return matchesSearch && matchesCategory;
  };

  const allUserProjects = [...projects, ...collaborativeProjects];
  const activeProjects = allUserProjects.filter((p) => p.status !== 'Archivé');
  const archivedCount = allUserProjects.length - activeProjects.length;
  const calculated = activeProjects.filter(p=>p.health);
  const averageHealth = calculated.length ? `${calculated.filter(p=>p.health?.sante==='vert').length} / ${calculated.length}` : 'Non disponible';
  const averageProgress =
    activeProjects.length > 0
      ? `${Math.round(activeProjects.reduce((sum, p) => sum + getProjectProgress(p).percent, 0) / activeProjects.length)} %`
      : '—';

  // Les projets archivés sont masqués tant que « Afficher les archives » n'est pas activé
  const isVisible = (p: Project) => showArchived || p.status !== 'Archivé';
  const filteredMyProjects = projects.filter(isVisible).filter(filterFn);
  const filteredCollabProjects = collaborativeProjects.filter(isVisible).filter(filterFn);

  // Filtres de catégorie construits à partir des projets réellement présents
  const categories = ['all', ...Array.from(new Set(allUserProjects.map((p) => p.category)))];

  return (
    <div
      className={`vina-screen min-h-screen transition-colors ${
        isDark ? 'bg-vina-canvas text-slate-100' : 'bg-slate-50 text-slate-900'
      }`}
    >
      {/* Portfolio Top Bar */}
      <header className="vina-topbar sticky top-0 z-40 backdrop-blur-md border-b border-slate-200 dark:border-vina-border bg-white/95 dark:bg-vina-canvas/90 px-4 sm:px-8 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="w-9 h-9 shrink-0 rounded-lg bg-blue-600 flex items-center justify-center font-bold text-white text-lg shadow-xs">
            V
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-xl tracking-tight text-slate-900 dark:text-vina-text">
                vina
              </span>
              <span className="hidden sm:inline text-xs px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-sky-300 font-semibold">
                Portefeuille Global
              </span>
            </div>
            <p className="hidden sm:block text-[11px] text-slate-500 dark:text-vina-muted">
              Supervision des programmes et projets actifs
            </p>
          </div>
        </div>

        {/* Right controls */}
        <div className="flex items-center gap-3 shrink-0">
          <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />

          <button
            onClick={() => setShowNewProjectModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-xs transition-colors cursor-pointer active:scale-[0.98]"
          >
            <Plus className="w-4 h-4 text-amber-300" />
            <span className="hidden sm:inline">Nouveau Projet</span>
          </button>

          {/* User profile dropdown button */}
          <div className="flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-vina-border">
            <button
              aria-label="Paramètres du profil"
              onClick={onOpenProfile}
              className="shrink-0 flex items-center gap-2 hover:opacity-85 transition-opacity cursor-pointer focus-visible:outline-none"
              title="Paramètres du profil"
            >
              <img
                src={currentUser.avatar}
                alt={currentUser.name}
                className="w-8 h-8 rounded-full object-cover ring-2 ring-blue-500 dark:ring-sky-400"
              />
              <div className="text-left hidden md:block">
                <div className="text-xs font-bold leading-tight text-slate-900 dark:text-vina-text">
                  {currentUser.name}
                </div>
                <div className="text-[11px] text-amber-600 dark:text-amber-400 font-medium leading-tight">
                  {currentUser.role}
                </div>
              </div>
            </button>

            <button
              onClick={onLogout}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Se déconnecter"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-8">
        <button type="button" onClick={()=>setShowAssistant(true)} disabled={!allUserProjects.length} className="px-4 py-2 rounded-xl border border-blue-300 dark:border-blue-800 text-blue-700 dark:text-sky-300 text-sm font-semibold disabled:opacity-40">Assistant IA du portefeuille</button>
        {/* Welcome and Global Metrics Bar */}
        <div className="rounded-2xl p-6 sm:p-7 bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-sky-300 uppercase tracking-wider mb-2">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>Tableau de Bord Exécutif</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-vina-text">
              Bonjour, {currentUser.name}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-vina-muted mt-1 max-w-xl">
              Vous supervisez {projects.length} projets créés et collaborez sur{' '}
              {collaborativeProjects.length} initiatives inter-équipes.
            </p>
          </div>

          {/* Quick KPI stats */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-vina-raised/60 border border-slate-200 dark:border-vina-border">
              <div className="text-[11px] text-slate-500 dark:text-vina-muted">Projets Actifs</div>
              <div className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-vina-text mt-0.5">
                {activeProjects.length}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-vina-raised/60 border border-slate-200 dark:border-vina-border">
              <div className="text-[11px] text-slate-500 dark:text-vina-muted">Projets sans alerte / calculés</div>
              <div className="text-xl sm:text-2xl font-bold text-amber-600 dark:text-amber-400 mt-0.5">
                {averageHealth}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-vina-raised/60 border border-slate-200 dark:border-vina-border col-span-2 sm:col-span-1">
              <div className="text-[11px] text-slate-500 dark:text-vina-muted">Progression moyenne</div>
              <div className="text-xl sm:text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                {averageProgress}
              </div>
            </div>
          </div>
        </div>

        {isLoadingProjects && (
          <div className="text-xs text-slate-500 dark:text-vina-muted">Chargement des projets…</div>
        )}
        {projectsError && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-800 text-xs text-red-700 dark:text-red-300"
          >
            {projectsError}
          </div>
        )}

        {/* Filter & Search Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="relative w-full sm:w-96">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Rechercher un projet, un mot-clé ou un CDC..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-vina-border bg-white dark:bg-vina-surface text-slate-900 dark:text-vina-text text-xs sm:text-sm focus:outline-none focus:border-blue-600 transition-colors shadow-xs"
            />
          </div>

          {/* Category Filter */}
          <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setFilterCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  filterCategory === cat
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-white dark:bg-vina-surface text-slate-700 dark:text-vina-body border border-slate-200 dark:border-vina-border hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {cat === 'all' ? 'Toutes catégories' : cat}
              </button>
            ))}
            {archivedCount > 0 && (
              <button
                onClick={() => setShowArchived((v) => !v)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer border ${
                  showArchived
                    ? 'bg-slate-700 text-white border-slate-700'
                    : 'bg-white dark:bg-vina-surface text-slate-700 dark:text-vina-body border-slate-200 dark:border-vina-border hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {showArchived ? 'Masquer les archives' : `Afficher les archives (${archivedCount})`}
              </button>
            )}
          </div>
        </div>

        {/* SECTION 1: PROJETS CRÉÉS */}
        <section className="space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-vina-border pb-2.5">
            <div className="flex items-center gap-2">
              <FolderGit2 className="w-5 h-5 text-blue-600 dark:text-sky-400" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-vina-text">
                Mes Projets Créés ({filteredMyProjects.length})
              </h2>
            </div>
            <span className="text-xs text-slate-500 dark:text-vina-body">
              Projets sous votre responsabilité
            </span>
          </div>

          {filteredMyProjects.length === 0 && !isLoadingProjects && !projectsError && (
            <p className="text-xs text-slate-500 dark:text-vina-muted">
              {projects.length === 0
                ? 'Vous n’avez encore créé aucun projet. Utilisez « Nouveau Projet » pour démarrer.'
                : 'Aucun projet ne correspond à votre recherche.'}
            </p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredMyProjects.map((project) => (
              <PortfolioProjectCard
                key={project.id}
                project={project}
                onSelectProject={onSelectProject}
              />
            ))}
          </div>
        </section>

        {/* SECTION 2: PROJETS COLLABORATIFS */}
        {filteredCollabProjects.length > 0 && (
          <section className="space-y-4 pt-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-vina-border pb-2.5">
              <div className="flex items-center gap-2">
                <Users2 className="w-5 h-5 text-amber-500" />
                <h2 className="text-lg font-bold text-slate-900 dark:text-vina-text">
                  Projets Partagés & Collaborations ({filteredCollabProjects.length})
                </h2>
              </div>
              <span className="text-xs text-slate-500 dark:text-vina-body">
                Vous intervenez en tant que collaborateur ou expert M&E
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredCollabProjects.map((project) => (
                <PortfolioProjectCard
                  key={project.id}
                  project={project}
                  onSelectProject={onSelectProject}
                  isCollaborative={true}
                />
              ))}
            </div>
          </section>
        )}
      </main>

      {/* NEW PROJECT MODAL */}
      {showAssistant && <PortfolioAssistant projects={allUserProjects} onClose={()=>setShowAssistant(false)}/>}
      <NewProjectModal
        isOpen={showNewProjectModal}
        onClose={() => setShowNewProjectModal(false)}
        currentUser={currentUser}
        onCreateProject={onCreateNewProject}
      />

    </div>
  );
};
