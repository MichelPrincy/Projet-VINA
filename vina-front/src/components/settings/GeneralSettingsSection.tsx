import React, { useState } from 'react';
import { Briefcase, Archive, ArchiveRestore, Trash2, Loader2, Lock } from 'lucide-react';
import { Project } from '../../types';

export interface GeneralSettingsValues {
  title: string;
  description: string;
  category: string;
  client: string;
  key: string;
  budget: string; // montant en Ar (texte numérique)
  startDate: string; // YYYY-MM-DD ou ''
  deadline: string; // YYYY-MM-DD ou ''
  status: Exclude<Project['status'], 'Archivé'>;
}

interface GeneralSettingsSectionProps {
  projectTitle: string;
  values: GeneralSettingsValues;
  onChange: (patch: Partial<GeneralSettingsValues>) => void;
  /** Seul le chef de projet peut modifier ces paramètres (règle du backend). */
  readOnly: boolean;
  isArchived: boolean;
  isBusy: boolean;
  onArchive: () => void;
  onRestore: () => void;
  onDelete: () => void;
}

const CATEGORIES = [
  'Innovation Numérique & IA',
  'Développement Durable & M&E',
  'Santé Publique',
  'Ingénierie & BTP',
];

const STATUSES: GeneralSettingsValues['status'][] = ['En cours', 'En pause', 'Livré'];

const inputClass =
  'w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-raised text-slate-900 dark:text-vina-text text-xs sm:text-sm focus:outline-none focus:border-blue-600 disabled:opacity-60 disabled:cursor-not-allowed';
const labelClass = 'block text-xs font-semibold text-slate-800 dark:text-vina-body mb-1';

export const GeneralSettingsSection: React.FC<GeneralSettingsSectionProps> = ({
  projectTitle,
  values,
  onChange,
  readOnly,
  isArchived,
  isBusy,
  onArchive,
  onRestore,
  onDelete,
}) => {
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  // Garde la catégorie actuelle dans la liste même si elle n'en fait pas partie
  const categories = CATEGORIES.includes(values.category) ? CATEGORIES : [values.category, ...CATEGORIES];

  return (
    <>
      <section className="p-6 sm:p-7 rounded-2xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border shadow-xs space-y-6">
        <div className="border-b border-slate-100 dark:border-vina-border pb-4">
          <div className="flex items-center gap-2">
            <Briefcase className="w-5 h-5 text-blue-600 dark:text-sky-400" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-vina-text">Paramètres Généraux du Projet</h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-vina-muted mt-0.5">
            Identité officielle et cadrage du cycle de vie — utilisez « Enregistrer les paramètres » en haut de page.
          </p>
          {readOnly && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-400">
              <Lock className="w-3.5 h-3.5" />
              Seul le chef de projet peut modifier ces paramètres.
            </p>
          )}
        </div>

        <div className="space-y-4">
          <div>
            <label className={labelClass}>Titre officiel du projet *</label>
            <input
              type="text"
              required
              maxLength={200}
              disabled={readOnly}
              value={values.title}
              onChange={(e) => onChange({ title: e.target.value })}
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Description et cadre d'intervention</label>
            <textarea
              rows={2}
              disabled={readOnly}
              value={values.description}
              onChange={(e) => onChange({ description: e.target.value })}
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={labelClass}>Client</label>
              <input
                type="text"
                maxLength={150}
                disabled={readOnly}
                value={values.client}
                onChange={(e) => onChange({ client: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Clé du projet</label>
              <input
                type="text"
                maxLength={50}
                disabled={readOnly}
                value={values.key}
                onChange={(e) => onChange({ key: e.target.value })}
                placeholder="ex: ALT-EPREST"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Statut</label>
              <select
                disabled={readOnly || isArchived}
                value={values.status}
                onChange={(e) => onChange({ status: e.target.value as GeneralSettingsValues['status'] })}
                className={inputClass}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className={labelClass}>Catégorie</label>
              <select
                disabled={readOnly}
                value={values.category}
                onChange={(e) => onChange({ category: e.target.value })}
                className={inputClass}
              >
                {categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Budget alloué (Ar)</label>
              <input
                type="number"
                min={0}
                step="any"
                inputMode="decimal"
                disabled={readOnly}
                value={values.budget}
                onChange={(e) => onChange({ budget: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Date de début</label>
              <input
                type="text" maxLength={50} placeholder="Ex. 02/11/2026 ou fin novembre"
                disabled={readOnly}
                value={values.startDate}
                onChange={(e) => onChange({ startDate: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Échéance finale</label>
              <input
                type="text" maxLength={50} placeholder="Ex. 02/11/2026 ou fin novembre"
                disabled={readOnly}
                min={values.startDate || undefined}
                value={values.deadline}
                onChange={(e) => onChange({ deadline: e.target.value })}
                className={inputClass}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Archivage & zone de danger (chef de projet uniquement) */}
      {!readOnly && (
        <section className="rounded-2xl border border-slate-200 dark:border-vina-border divide-y divide-slate-200 dark:divide-vina-border overflow-hidden">
          <div className="p-6 bg-amber-50/60 dark:bg-amber-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-amber-900 dark:text-amber-300">
                {isArchived ? 'Ce projet est archivé' : 'Archiver ce projet'}
              </h3>
              <p className="text-xs text-amber-800 dark:text-amber-400 mt-0.5">
                {isArchived
                  ? 'Il n’apparaît plus dans le portefeuille actif. Vous pouvez le restaurer à tout moment.'
                  : 'Retire le projet du portefeuille actif sans rien supprimer : il reste consultable via « Afficher les archives » et peut être restauré.'}
              </p>
            </div>
            <button
              type="button"
              onClick={isArchived ? onRestore : onArchive}
              disabled={isBusy}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 disabled:opacity-60 cursor-pointer self-start sm:self-auto"
            >
              {isBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : isArchived ? <ArchiveRestore className="w-4 h-4" /> : <Archive className="w-4 h-4" />}
              {isArchived ? 'Restaurer le projet' : 'Archiver le projet'}
            </button>
          </div>

          <div className="p-6 bg-rose-50/60 dark:bg-rose-950/20 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-rose-800 dark:text-rose-300">Supprimer définitivement</h3>
              <p className="text-xs text-rose-700 dark:text-rose-400 mt-0.5">
                Efface le projet et toutes ses données (phases, tâches, jalons, cadre logique, indicateurs, risques,
                évaluations, messages). Cette action est <b>irréversible</b>.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder={`Tapez « ${projectTitle} » pour confirmer`}
                className={inputClass}
              />
              <button
                type="button"
                onClick={onDelete}
                disabled={isBusy || deleteConfirmText.trim() !== projectTitle}
                className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
              >
                <Trash2 className="w-4 h-4" />
                Supprimer
              </button>
            </div>
          </div>
        </section>
      )}
    </>
  );
};
