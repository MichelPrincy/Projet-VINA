/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import {Loader2} from 'lucide-react';
import { Project, User } from './types';
import { Navbar } from './components/Navbar';
import { LandingPage } from './components/LandingPage';
import { AuthPage } from './components/AuthPage';

import {readMailLink,clearMailLink} from './services/mail';
import { PortfolioPage } from './components/PortfolioPage';
import { ProjectWorkspace } from './components/ProjectWorkspace';
import { ProjectSettingsPage } from './components/ProjectSettingsPage';
import { ProfileModal } from './components/ProfileModal';
import { fetchCurrentUser, getToken, clearToken, SESSION_EXPIRED_EVENT, ApiError } from './services/vinaApi';
import {fetchProjectDetails} from './services/projectDetails';
import { updateProfile } from './services/users';
import { useToast } from './components/ToastProvider';
import { fetchProjects, createProject, deleteProject, saveProjectExtras, NewProjectInput } from './services/projects';
import { fetchPhases } from './services/phases';
import { fetchRoles } from './services/roles';
import { fetchTasks } from './services/tasks';
import { fetchMilestones } from './services/milestones';
import { fetchCadreLogique } from './services/framework';
import { fetchIndicators } from './services/indicators';
import { fetchRisks } from './services/risks';
import { fetchEvaluations } from './services/evaluations';

const MailLinkScreen=lazy(()=>import('./components/MailLinkScreen').then(module=>({default:module.MailLinkScreen})));

type AppView = 'landing' | 'auth_login' | 'auth_register' | 'portfolio' | 'workspace' | 'project_settings';

// Anciennes clés qui contenaient les données de démonstration : on les purge.
const LEGACY_DEMO_KEYS = ['vina_user', 'vina_projects', 'vina_collab_projects'];

export default function App() {
  const { notify } = useToast();

  // Theme state: dark / light
  const [isDark, setIsDark] = useState<boolean>(() => {
    const saved = localStorage.getItem('vina_theme');
    return saved !== null ? saved === 'dark' : true;
  });

  // Current view state
  const [currentView, setCurrentView] = useState<AppView>('landing');
  const [mailLink,setMailLink]=useState(readMailLink);
  useEffect(()=>{const update=()=>setMailLink(readMailLink());window.addEventListener('hashchange',update);return()=>window.removeEventListener('hashchange',update);},[]);

  // Utilisateur connecté (null = non connecté) + restauration de session au chargement
  const [user, setUser] = useState<User | null>(null);
  const [isRestoringSession, setIsRestoringSession] = useState<boolean>(() => getToken() !== null);

  // Projets de l'utilisateur (GET /projects/) : ceux qu'il dirige (isOwner) et ceux où il est membre
  const [allProjects, setAllProjects] = useState<Project[]>([]);
  const [isLoadingProjects, setIsLoadingProjects] = useState<boolean>(false);
  const [projectsError, setProjectsError] = useState<string | null>(null);
  const myProjects = allProjects.filter((p) => p.isOwner);
  const collabProjects = allProjects.filter((p) => !p.isOwner);

  // Active Project for Workspace and Settings views
  const [activeProject, setActiveProject] = useState<Project | null>(null);
  const [loadingProject, setLoadingProject] = useState(false);
  const selectionEpoch = useRef(0);


  // Modals for User Profile
  const [isProfileModalOpen, setIsProfileModalOpen] = useState<boolean>(false);

  // Session expirée (le serveur a refusé le token) : retour à la connexion avec un message clair
  useEffect(() => {
    const onSessionExpired = () => {
      selectionEpoch.current++;
      setLoadingProject(false);
      setAllProjects([]);
      setUser(null);
      setActiveProject(null);
      setIsProfileModalOpen(false);
      setCurrentView('auth_login');
      notify('Votre session a expiré : reconnectez-vous.', 'error');
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);
  }, [notify]);

  // Purge des données démo / projets locaux de l'étape 1 restés dans le navigateur
  useEffect(() => {
    LEGACY_DEMO_KEYS.forEach((key) => localStorage.removeItem(key));
    Object.keys(localStorage)
      .filter((key) => key.startsWith('vina_projects_'))
      .forEach((key) => localStorage.removeItem(key));
  }, []);

  // Restauration de session : token présent -> GET /users/me
  useEffect(() => {
    if (!getToken()) {
      setIsRestoringSession(false);
      return;
    }
    let cancelled = false;
    fetchCurrentUser()
      .then((u) => {
        if (cancelled) return;
        setUser(u);
        setCurrentView('portfolio');
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) clearToken();
        else if (!cancelled) notify(err instanceof Error ? err.message : 'Session momentanément indisponible.', 'error');
      })
      .finally(() => {
        if (!cancelled) setIsRestoringSession(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Sync theme class on <html>
  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('vina_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('vina_theme', 'light');
    }
  }, [isDark]);

  // Chargement des projets de l'utilisateur connecté depuis l'API
  useEffect(() => {
    if (!user) {
      setAllProjects([]);
      setProjectsError(null);
      return;
    }
    let cancelled = false;
    setIsLoadingProjects(true);
    setProjectsError(null);
    fetchProjects(user)
      .then((projects) => {
        if (!cancelled) setAllProjects(projects);
      })
      .catch((err) => {
        if (!cancelled) {
          setAllProjects([]);
          setProjectsError(err instanceof Error ? err.message : 'Impossible de charger les projets.');
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingProjects(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const handleToggleTheme = () => {
    setIsDark((prev) => !prev);
  };

  // Login handler (l'appel API est fait dans AuthPage)
  const handleLoginSuccess = (loggedUser: User) => {
    selectionEpoch.current++;setActiveProject(null);setAllProjects([]);
    setUser(loggedUser);
    setCurrentView('portfolio');
  };

  const handleSelectProject = async (project: Project) => {
    if (!user) return;
    const epoch = ++selectionEpoch.current;
    setLoadingProject(true);
    try {
      const loaded = await fetchProjectDetails(project.id, user);
      if (epoch !== selectionEpoch.current) return;
      setActiveProject(loaded);
      setAllProjects(prev=>prev.map(p=>p.id===loaded.id?loaded:p));
      setCurrentView('workspace');
    } catch (err) {
      if (epoch===selectionEpoch.current) notify(err instanceof Error?err.message:'Projet indisponible.', 'error');
    } finally {
      if(epoch===selectionEpoch.current)setLoadingProject(false);
    }
  };

  // Mise à jour des données déjà enregistrées sur le serveur.
  const handleUpdateProject = (updatedProject: Project) => {
    setActiveProject(current => current?.id === updatedProject.id ? updatedProject : current);
    setAllProjects((prev) => prev.map((p) => (p.id === updatedProject.id ? updatedProject : p)));
    saveProjectExtras(updatedProject);
  };

  // Create new project : POST /projects/ (les erreurs remontent au formulaire)
  const handleCreateNewProject = async (input: NewProjectInput) => {
    if (!user) return;
    const created = await createProject(input, user);
    setAllProjects((prev) => [created, ...prev]);
    await handleSelectProject(created);
  };

  // Delete project : DELETE /projects/{id} (la confirmation par saisie du titre est faite dans les paramètres)
  const handleDeleteProject = async () => {
    if (!activeProject) return;
    try {
      await deleteProject(activeProject.id);
      setAllProjects((prev) => prev.filter((p) => p.id !== activeProject.id));
      setActiveProject(null);
      setCurrentView('portfolio');
      notify('Projet supprimé définitivement.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'La suppression du projet a échoué.', 'error');
    }
  };

  // Profil et préférences IA enregistrés sur le backend.
  const handleSaveProfile = async (profile: { name: string; role: string; email: string; avatar: string }) => {
    if (!user) return;
    const updated = await updateProfile(user.id, {...profile,onboarding:user.onboarding});
    setUser(updated);
  };

  // Logout : on efface le token et toute trace de la session
  const handleLogout = () => {
    selectionEpoch.current++;
    clearToken();
    setAllProjects([]);
    setLoadingProject(false);
    setUser(null);
    setActiveProject(null);
    setIsProfileModalOpen(false);
    setCurrentView('landing');
  };

  if (isRestoringSession) {
    return (
      <div className={`vina-app min-h-dvh flex items-center justify-center ${isDark ? 'dark bg-vina-canvas text-slate-300' : 'bg-slate-50 text-slate-600'}`}>
        <div role="status" className="vina-dialog-enter rounded-2xl border border-slate-200 dark:border-vina-border bg-white dark:bg-vina-surface p-6 shadow-lg text-center space-y-3"><span className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 font-bold text-white">V</span><Loader2 className="mx-auto animate-spin text-blue-500" size={20}/><p className="text-sm">Restauration de votre espace VINA…</p></div>
      </div>
    );
  }

  if(mailLink)return <div className="vina-app min-h-dvh bg-slate-50 dark:bg-vina-canvas text-slate-900 dark:text-vina-text"><Suspense fallback={<p role="status" className="p-8 text-sm text-center">Ouverture de votre lien…</p>}><MailLinkScreen key={mailLink.kind+mailLink.token} link={mailLink} user={user} isDark={isDark} onToggleTheme={handleToggleTheme} onAuthenticated={handleLoginSuccess} onSwitchAccount={handleLogout} onClose={()=>{clearMailLink();setMailLink(null);setCurrentView(user?'portfolio':'landing');}} onDone={()=>{
    clearMailLink();setMailLink(null);setCurrentView('portfolio');
    const epoch=++selectionEpoch.current;
    if(user)fetchProjects(user).then(rows=>{if(epoch===selectionEpoch.current)setAllProjects(rows);}).catch(err=>notify(err instanceof Error?err.message:'Portefeuille indisponible.','error'));
  }}/></Suspense></div>;

  return (
    <div className={`vina-app ${currentView === 'workspace' ? 'h-dvh overflow-hidden' : 'min-h-dvh'} transition-colors ${isDark ? 'dark bg-vina-canvas text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
      {loadingProject && <div className="fixed inset-0 z-[90] bg-slate-950/30 backdrop-blur-[2px] grid place-items-center p-4" role="dialog" aria-modal="true" aria-label="Ouverture du projet">
        <div className="vina-dialog-enter w-full max-w-xs p-6 rounded-2xl border border-slate-200 dark:border-vina-border bg-white dark:bg-vina-surface shadow-xl space-y-3 text-center">
          <Loader2 size={24} className="mx-auto animate-spin text-blue-600"/>
          <h2 className="font-semibold">Ouverture du projet</h2><p className="text-xs text-slate-500">Nous préparons les tâches et les données de suivi.</p>
          <button className="text-sm text-blue-600 rounded-lg px-3 py-2" onClick={()=>{selectionEpoch.current++;setLoadingProject(false);}}>Annuler l’ouverture</button>
        </div>
      </div>}
      {/* 1. LANDING PAGE VIEW */}
      {currentView === 'landing' && (
        <>
          <Navbar
            isDark={isDark}
            onToggleTheme={handleToggleTheme}
            onNavigateLogin={() => setCurrentView('auth_login')}
            onNavigateRegister={() => setCurrentView('auth_register')}
            onNavigateLanding={() => setCurrentView('landing')}
          />
          <LandingPage
            onStartRegistration={() => setCurrentView('auth_register')}
            onStartLogin={() => setCurrentView('auth_login')}
          />
        </>
      )}

      {/* 2. AUTHENTICATION VIEW (Split screen with video on left & form on right) */}
      {(currentView === 'auth_login' || currentView === 'auth_register') && (
        <AuthPage
          isDark={isDark}
          onToggleTheme={handleToggleTheme}
          onLoginSuccess={handleLoginSuccess}
          onBackToLanding={() => setCurrentView('landing')}
          initialMode={currentView === 'auth_register' ? 'register' : 'login'}
        />
      )}

      {/* 3. PORTFOLIO PAGE VIEW */}
      {currentView === 'portfolio' && user && (
        <PortfolioPage
          currentUser={user}
          projects={myProjects}
          collaborativeProjects={collabProjects}
          isLoadingProjects={isLoadingProjects}
          projectsError={projectsError}
          isDark={isDark}
          onToggleTheme={handleToggleTheme}
          onSelectProject={handleSelectProject}
          onCreateNewProject={handleCreateNewProject}
          onUpdateProject={handleUpdateProject}
          onLogout={handleLogout}
          onOpenProfile={() => setIsProfileModalOpen(true)}
        />
      )}

      {/* 4. PROJECT WORKSPACE VIEW */}
      {currentView === 'workspace' && user && activeProject && (
        <ProjectWorkspace
          key={activeProject.id}
          project={activeProject}
          currentUser={user}
          isDark={isDark}
          onToggleTheme={handleToggleTheme}
          onBackToPortfolio={() => {const epoch=++selectionEpoch.current;setCurrentView('portfolio');fetchProjects(user).then(rows=>{if(epoch===selectionEpoch.current)setAllProjects(rows);}).catch(err=>{if(epoch===selectionEpoch.current)notify(err instanceof Error?err.message:'Portefeuille indisponible.', 'error');});}}
          onUpdateProject={handleUpdateProject}
          onLogout={handleLogout}
          onOpenProfile={() => setIsProfileModalOpen(true)}
          onOpenProjectSettings={() => setCurrentView('project_settings')}
        />
      )}

      {/* 5. INDEPENDENT FULL-PAGE PROJECT SETTINGS */}
      {currentView === 'project_settings' && user && activeProject && (
        <ProjectSettingsPage
          project={activeProject}
          currentUser={user}
          isDark={isDark}
          onToggleTheme={handleToggleTheme}
          onBackToWorkspace={() => setCurrentView('workspace')}
          onSaveProject={handleUpdateProject}
          onProjectArchived={() => {
            setActiveProject(null);
            setCurrentView('portfolio');
          }}
          onDeleteProject={handleDeleteProject}
        />
      )}

      {/* PROFILE SETTINGS MODAL */}
      {isProfileModalOpen && user && (
        <ProfileModal
          user={user}
          isOpen={isProfileModalOpen}
          onClose={() => setIsProfileModalOpen(false)}
          onSave={handleSaveProfile}
        />
      )}
    </div>
  );
}
