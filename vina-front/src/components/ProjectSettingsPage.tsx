import {projectAccess} from "../utils/projectAccess";
import {dateOrderInvalid} from '../utils/dates';
import React, { useState } from 'react';
import { ArrowLeft, Save, Loader2 } from 'lucide-react';
import { Project, ProjectRole, User, LogicalFrameworkTree } from '../types';
import { ThemeToggle } from './ThemeToggle';
import { RoleManagementSection } from './settings/RoleManagementSection';
import { LogicalFrameworkSection } from './settings/LogicalFrameworkSection';
import { GeneralSettingsSection, GeneralSettingsValues } from './settings/GeneralSettingsSection';
import { updateProject } from '../services/projects';
import { useToast } from './ToastProvider';

interface ProjectSettingsPageProps {
  project: Project;
  currentUser: User;
  isDark: boolean;
  onToggleTheme: () => void;
  onBackToWorkspace: () => void;
  onSaveProject: (updatedProject: Project) => void;
  /** Appelé après l'archivage : retour au portefeuille. */
  onProjectArchived: () => void;
  /** Suppression définitive (le confirmation par saisie du titre est faite dans la section). */
  onDeleteProject: () => Promise<void>;
}

const toValues = (project: Project): GeneralSettingsValues => ({
  title: project.title,
  description: project.description,
  category: project.category,
  client: project.client ?? '',
  key: project.key ?? '',
  budget: String(project.budgetValue),
  startDate: project.startDateValue,
  deadline: project.deadlineValue,
  status: project.status === 'Archivé' ? 'En cours' : project.status,
});

export const ProjectSettingsPage: React.FC<ProjectSettingsPageProps> = ({
  project,
  currentUser,
  isDark,
  onToggleTheme,
  onBackToWorkspace,
  onSaveProject,
  onProjectArchived,
  onDeleteProject,
}) => {
  const { notify, confirm } = useToast();
  const [values, setValues] = useState<GeneralSettingsValues>(() => toValues(project));
  const [isBusy, setIsBusy] = useState(false);
  const isArchived = project.status === 'Archivé';
  const readOnly = !projectAccess(project).admin;

  // Les rôles sont enregistrés par l'API dès leur création/suppression : on répercute aussitôt sur le projet
  const handleRolesChange = (nextRoles: ProjectRole[]) => {
    onSaveProject({ ...project, roles: nextRoles });
  };

  // Le cadre logique est enregistré par l'API à chaque modification : on répercute aussitôt sur le projet
  const handleCadreChange = (nextCadre: LogicalFrameworkTree | null) => {
    onSaveProject({ ...project, cadreLogique: nextCadre });
  };

  // Exécute une modification du projet côté serveur et répercute le résultat
  const saveToServer = async (patch: Parameters<typeof updateProject>[1], successMessage: string): Promise<boolean> => {
    setIsBusy(true);
    try {
      const updated = await updateProject(project, patch, currentUser);
      onSaveProject(updated);
      setValues(toValues(updated));
      notify(successMessage, 'success');
      return true;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'L’enregistrement a échoué.', 'error');
      return false;
    } finally {
      setIsBusy(false);
    }
  };

  const handleSaveAll = async () => {
    const budget = Number(values.budget.replace(',', '.'));
    if (!values.title.trim()) {
      notify('Le titre du projet est obligatoire.', 'error');
      return;
    }
    if (values.budget.trim() === '' || Number.isNaN(budget) || budget < 0) {
      notify('Le budget doit être un nombre positif.', 'error');
      return;
    }
    if (dateOrderInvalid(values.startDate, values.deadline)) {
      notify('L’échéance doit être postérieure à la date de début.', 'error');
      return;
    }
    await saveToServer(
      {
        title: values.title.trim(),
        description: values.description.trim(),
        category: values.category,
        client: values.client.trim(),
        key: values.key.trim(),
        budget,
        startDate: values.startDate,
        deadline: values.deadline,
        // Un projet archivé le reste : seule l'action « Restaurer » change ce statut
        status: isArchived ? 'Archivé' : values.status,
      },
      'Paramètres du projet enregistrés.'
    );
  };

  const handleArchive = async () => {
    const ok = await confirm({
      title: 'Archiver ce projet ?',
      message: 'Le projet quittera le portefeuille actif mais rien ne sera supprimé. Vous pourrez le restaurer depuis « Afficher les archives ».',
      confirmLabel: 'Archiver',
    });
    if (ok && (await saveToServer({ status: 'Archivé' }, 'Projet archivé.'))) {
      onProjectArchived();
    }
  };

  const handleRestore = () => {
    void saveToServer({ status: 'En cours' }, 'Projet restauré dans le portefeuille actif.');
  };

  const handleDelete = async () => {
    setIsBusy(true);
    try {
      await onDeleteProject();
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div
      className={`vina-screen min-h-screen transition-colors ${
        isDark ? 'bg-vina-canvas text-slate-100' : 'bg-slate-50 text-slate-900'
      }`}
    >
      {/* Top Navigation Bar */}
      <header className="vina-topbar sticky top-0 z-40 backdrop-blur-md border-b border-slate-200 dark:border-vina-border bg-white/95 dark:bg-vina-canvas/90 px-4 sm:px-8 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            aria-label="Retour au projet"
            onClick={onBackToWorkspace}
            className="shrink-0 p-1.5 rounded-lg text-slate-600 hover:text-slate-900 dark:text-vina-body dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center gap-1.5 text-xs font-semibold"
          >
            <ArrowLeft className="w-4 h-4 text-blue-600 dark:text-sky-400" />
            <span className="hidden sm:inline">Retour au projet</span>
          </button>

          <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 hidden sm:block" />

          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-vina-text">
              Paramétrage du Projet : {project.title}
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-vina-muted">
              Gouvernance, attribution des rôles colorés et paramètres clés
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
          <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />

          <button
            onClick={handleSaveAll}
            disabled={isBusy || readOnly}
            title={readOnly ? 'Réservé aux administrateurs du projet' : undefined}
            className="disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-xs transition-colors cursor-pointer active:scale-[0.98]"
          >
            {isBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>Enregistrer les paramètres</span>
          </button>
        </div>
      </header>

      {/* Main Page Body */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
        {/* SECTION 1: ATTRIBUTION DES RÔLES COLORÉS */}
        {!readOnly && <LogicalFrameworkSection
          projectId={project.id}
          cadre={project.cadreLogique}
          onCadreChange={handleCadreChange}
        />}

        {!readOnly && <RoleManagementSection
          projectId={project.id}
          roles={project.roles}
          onRolesChange={handleRolesChange}
          collaborators={project.collaborators}
        />}

        {/* PARAMÈTRES GÉNÉRAUX, ARCHIVAGE ET SUPPRESSION */}
        <GeneralSettingsSection
          projectTitle={project.title}
          values={values}
          onChange={(patch) => setValues((prev) => ({ ...prev, ...patch }))}
          readOnly={readOnly}
          isArchived={isArchived}
          isBusy={isBusy}
          onArchive={handleArchive}
          onRestore={handleRestore}
          onDelete={handleDelete}
        />
      </main>
    </div>
  );
};
