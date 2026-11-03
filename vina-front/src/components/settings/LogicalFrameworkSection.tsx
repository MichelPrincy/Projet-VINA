import React, { useState } from 'react';
import { Target, Plus, Pencil, Trash2, Loader2, Layers } from 'lucide-react';
import { LogicalFrameworkTree, LogframeFields } from '../../types';
import {
  NodeInput,
  fetchCadreLogique,
  createCadreLogique,
  updateCadreLogique,
  createObjective,
  updateObjective,
  deleteObjective,
  createResult,
  updateResult,
  deleteResult,
  createActivity,
  updateActivity,
  deleteActivity,
} from '../../services/framework';
import { useToast } from '../ToastProvider';

interface LogicalFrameworkSectionProps {
  projectId: string;
  cadre: LogicalFrameworkTree | null;
  onCadreChange: (cadre: LogicalFrameworkTree | null) => void;
}

/* ------------------------------------------------------------------ */
/* Formulaire d'un nœud (objectif, résultat, activité...)             */
/* ------------------------------------------------------------------ */

interface NodeFormProps {
  titleLabel: string;
  initial: NodeInput;
  submitLabel: string;
  onSubmit: (input: NodeInput) => Promise<void>;
  onCancel: () => void;
}

const inputClass =
  'w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-surface text-slate-900 dark:text-vina-text text-xs focus:outline-none focus:border-blue-600';

const NodeForm: React.FC<NodeFormProps> = ({ titleLabel, initial, submitLabel, onSubmit, onCancel }) => {
  const [title, setTitle] = useState(initial.title);
  const [indicators, setIndicators] = useState(initial.indicators);
  const [verification, setVerification] = useState(initial.verification);
  const [assumptions, setAssumptions] = useState(initial.assumptions);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || isSubmitting) return;
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await onSubmit({ title, indicators, verification, assumptions });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'L’enregistrement a échoué.');
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 space-y-3"
    >
      <div>
        <label className="block text-xs font-semibold text-slate-700 dark:text-vina-body mb-1">{titleLabel} *</label>
        <textarea
          required
          rows={2}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={inputClass}
        />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 dark:text-vina-body mb-1">
            Indicateurs (IOV)
          </label>
          <textarea rows={2} value={indicators} onChange={(e) => setIndicators(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 dark:text-vina-body mb-1">
            Sources de vérification
          </label>
          <textarea rows={2} value={verification} onChange={(e) => setVerification(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 dark:text-vina-body mb-1">
            Hypothèses / Risques
          </label>
          <textarea rows={2} value={assumptions} onChange={(e) => setAssumptions(e.target.value)} className={inputClass} />
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-800 text-xs text-red-700 dark:text-red-300"
        >
          {errorMessage}
        </div>
      )}

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          className="px-3 py-1.5 rounded-lg text-xs text-slate-600 dark:text-vina-body hover:text-slate-900 cursor-pointer"
        >
          Annuler
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="px-4 py-1.5 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer flex items-center gap-1.5"
        >
          {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          {submitLabel}
        </button>
      </div>
    </form>
  );
};

/* ------------------------------------------------------------------ */
/* Petits composants d'affichage                                      */
/* ------------------------------------------------------------------ */

const MatrixTags: React.FC<{ node: LogframeFields }> = ({ node }) => {
  const items: [string, string][] = [
    ['Indicateurs', node.indicators],
    ['Sources', node.verification],
    ['Hypothèses', node.assumptions],
  ];
  const filled = items.filter(([, value]) => value.trim());
  if (filled.length === 0) return null;
  return (
    <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-[11px] text-slate-500 dark:text-vina-muted">
      {filled.map(([label, value]) => (
        <span key={label}>
          <span className="font-semibold text-slate-600 dark:text-vina-body">{label} :</span> {value}
        </span>
      ))}
    </div>
  );
};

const NodeActions: React.FC<{ onEdit: () => void; onDelete?: () => void; disabled: boolean }> = ({
  onEdit,
  onDelete,
  disabled,
}) => (
  <div className="flex items-center gap-1 shrink-0">
    <button
      type="button"
      onClick={onEdit}
      disabled={disabled}
      title="Modifier"
      className="p-1 rounded text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 cursor-pointer"
    >
      <Pencil className="w-3.5 h-3.5" />
    </button>
    {onDelete && (
      <button
        type="button"
        onClick={onDelete}
        disabled={disabled}
        title="Supprimer"
        className="p-1 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-slate-800 cursor-pointer"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    )}
  </div>
);

const AddButton: React.FC<{ label: string; onClick: () => void; disabled: boolean }> = ({ label, onClick, disabled }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className="flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-sky-400 hover:underline cursor-pointer disabled:opacity-50"
  >
    <Plus className="w-3.5 h-3.5" />
    {label}
  </button>
);

const emptyInput = (): NodeInput => ({ title: '', indicators: '', verification: '', assumptions: '' });

const toInput = (title: string, node: LogframeFields): NodeInput => ({
  title,
  indicators: node.indicators,
  verification: node.verification,
  assumptions: node.assumptions,
});

/* ------------------------------------------------------------------ */
/* Section principale                                                 */
/* ------------------------------------------------------------------ */

export const LogicalFrameworkSection: React.FC<LogicalFrameworkSectionProps> = ({
  projectId,
  cadre,
  onCadreChange,
}) => {
  const { confirm } = useToast();
  // Une seule zone d'édition à la fois : 'general', 'new-obj', 'obj:ID', 'new-res:ID', 'res:ID', 'new-act:ID', 'act:ID'
  const [editorKey, setEditorKey] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const closeEditor = () => setEditorKey(null);

  // Après chaque écriture, on recharge l'arbre complet pour rester identique au backend
  const reload = async () => {
    onCadreChange(await fetchCadreLogique(projectId));
  };

  const runAndReload = async (action: () => Promise<void>) => {
    await action();
    await reload();
    setEditorKey(null);
  };

  const confirmAndDelete = async (message: string, action: () => Promise<void>) => {
    if (!(await confirm({ message, confirmLabel: 'Supprimer', danger: true }))) return;
    setErrorMessage(null);
    setIsBusy(true);
    try {
      await action();
      await reload();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'La suppression a échoué.');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <section className="p-6 sm:p-7 rounded-2xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border shadow-xs space-y-6">
      <div className="border-b border-slate-100 dark:border-vina-border pb-4">
        <div className="flex items-center gap-2">
          <Target className="w-5 h-5 text-blue-600 dark:text-sky-400" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-vina-text">Cadre Logique du Projet</h2>
        </div>
        <p className="text-xs text-slate-600 dark:text-vina-body mt-1">
          Objectif général, objectifs spécifiques, résultats attendus et activités clés, chacun assorti de
          ses indicateurs, sources de vérification et hypothèses. Chaque enregistrement est envoyé au serveur.
        </p>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-800 text-xs text-red-700 dark:text-red-300"
        >
          {errorMessage}
        </div>
      )}

      {/* ----- Niveau 1 : objectif général ----- */}
      {!cadre ? (
        editorKey === 'general' ? (
          <NodeForm
            titleLabel="Objectif général"
            initial={emptyInput()}
            submitLabel="Créer le cadre logique"
            onCancel={closeEditor}
            onSubmit={(input) => runAndReload(() => createCadreLogique(projectId, input))}
          />
        ) : (
          <div className="p-5 rounded-xl border border-dashed border-slate-300 dark:border-vina-border text-center space-y-2">
            <p className="text-xs text-slate-600 dark:text-vina-body">
              Aucun cadre logique n’est défini pour ce projet.
            </p>
            <button
              type="button"
              onClick={() => setEditorKey('general')}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 cursor-pointer"
            >
              Définir l’objectif général
            </button>
          </div>
        )
      ) : (
        <div className="space-y-4">
          {editorKey === 'general' ? (
            <NodeForm
              titleLabel="Objectif général"
              initial={toInput(cadre.generalObjective, cadre)}
              submitLabel="Enregistrer"
              onCancel={closeEditor}
              onSubmit={(input) => runAndReload(() => updateCadreLogique(cadre.id, input))}
            />
          ) : (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-vina-raised/70 border border-slate-200 dark:border-vina-border/60">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    Objectif général
                  </div>
                  <p className="text-sm text-slate-900 dark:text-vina-text mt-0.5">{cadre.generalObjective}</p>
                </div>
                <NodeActions onEdit={() => setEditorKey('general')} disabled={isBusy} />
              </div>
              <MatrixTags node={cadre} />
            </div>
          )}

          {/* ----- Niveau 2 : objectifs spécifiques ----- */}
          {cadre.objectives.map((objective, index) => (
            <div key={objective.id} className="pl-3 sm:pl-5 border-l-2 border-blue-200 dark:border-blue-900 space-y-3">
              {editorKey === `obj:${objective.id}` ? (
                <NodeForm
                  titleLabel={`Objectif spécifique ${index + 1}`}
                  initial={toInput(objective.title, objective)}
                  submitLabel="Enregistrer"
                  onCancel={closeEditor}
                  onSubmit={(input) => runAndReload(() => updateObjective(objective.id, input))}
                />
              ) : (
                <div className="p-3.5 rounded-xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border">
                  <div className="flex items-start justify-between gap-3">
                    <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-vina-text">
                      <span className="text-blue-600 dark:text-sky-400">OS{index + 1}.</span> {objective.title}
                    </div>
                    <NodeActions
                      onEdit={() => setEditorKey(`obj:${objective.id}`)}
                      onDelete={() =>
                        confirmAndDelete(
                          'Supprimer cet objectif spécifique avec ses résultats et activités ?',
                          () => deleteObjective(objective.id)
                        )
                      }
                      disabled={isBusy}
                    />
                  </div>
                  <MatrixTags node={objective} />
                </div>
              )}

              {/* ----- Niveau 3 : résultats ----- */}
              {objective.results.map((result, rIndex) => (
                <div key={result.id} className="ml-3 sm:ml-5 pl-3 border-l-2 border-emerald-200 dark:border-emerald-900 space-y-2">
                  {editorKey === `res:${result.id}` ? (
                    <NodeForm
                      titleLabel={`Résultat attendu ${index + 1}.${rIndex + 1}`}
                      initial={toInput(result.title, result)}
                      submitLabel="Enregistrer"
                      onCancel={closeEditor}
                      onSubmit={(input) => runAndReload(() => updateResult(result.id, input))}
                    />
                  ) : (
                    <div className="p-3 rounded-lg bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/60">
                      <div className="flex items-start justify-between gap-3">
                        <div className="text-xs text-slate-800 dark:text-vina-text">
                          <span className="font-bold text-emerald-700 dark:text-emerald-400">
                            R{index + 1}.{rIndex + 1}
                          </span>{' '}
                          {result.title}
                        </div>
                        <NodeActions
                          onEdit={() => setEditorKey(`res:${result.id}`)}
                          onDelete={() =>
                            confirmAndDelete('Supprimer ce résultat et ses activités ?', () => deleteResult(result.id))
                          }
                          disabled={isBusy}
                        />
                      </div>
                      <MatrixTags node={result} />
                    </div>
                  )}

                  {/* ----- Niveau 4 : activités ----- */}
                  {result.activities.map((activity, aIndex) => (
                    <div key={activity.id} className="ml-3 sm:ml-5">
                      {editorKey === `act:${activity.id}` ? (
                        <NodeForm
                          titleLabel="Activité clé"
                          initial={toInput(activity.title, activity)}
                          submitLabel="Enregistrer"
                          onCancel={closeEditor}
                          onSubmit={(input) => runAndReload(() => updateActivity(activity.id, input))}
                        />
                      ) : (
                        <div className="p-2.5 rounded-lg bg-amber-50/60 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/50">
                          <div className="flex items-start justify-between gap-3">
                            <div className="text-xs text-slate-800 dark:text-vina-text">
                              <span className="font-bold text-amber-700 dark:text-amber-400">
                                A{index + 1}.{rIndex + 1}.{aIndex + 1}
                              </span>{' '}
                              {activity.title}
                            </div>
                            <NodeActions
                              onEdit={() => setEditorKey(`act:${activity.id}`)}
                              onDelete={() => confirmAndDelete('Supprimer cette activité ?', () => deleteActivity(activity.id))}
                              disabled={isBusy}
                            />
                          </div>
                          <MatrixTags node={activity} />
                        </div>
                      )}
                    </div>
                  ))}

                  {editorKey === `new-act:${result.id}` ? (
                    <div className="ml-3 sm:ml-5">
                      <NodeForm
                        titleLabel="Nouvelle activité clé"
                        initial={emptyInput()}
                        submitLabel="Ajouter l’activité"
                        onCancel={closeEditor}
                        onSubmit={(input) => runAndReload(() => createActivity(result.id, input))}
                      />
                    </div>
                  ) : (
                    <div className="ml-3 sm:ml-5">
                      <AddButton label="Activité" onClick={() => setEditorKey(`new-act:${result.id}`)} disabled={isBusy} />
                    </div>
                  )}
                </div>
              ))}

              {editorKey === `new-res:${objective.id}` ? (
                <div className="ml-3 sm:ml-5">
                  <NodeForm
                    titleLabel="Nouveau résultat attendu"
                    initial={emptyInput()}
                    submitLabel="Ajouter le résultat"
                    onCancel={closeEditor}
                    onSubmit={(input) => runAndReload(() => createResult(objective.id, input))}
                  />
                </div>
              ) : (
                <div className="ml-3 sm:ml-5">
                  <AddButton label="Résultat attendu" onClick={() => setEditorKey(`new-res:${objective.id}`)} disabled={isBusy} />
                </div>
              )}
            </div>
          ))}

          {editorKey === 'new-obj' ? (
            <NodeForm
              titleLabel="Nouvel objectif spécifique"
              initial={emptyInput()}
              submitLabel="Ajouter l’objectif"
              onCancel={closeEditor}
              onSubmit={(input) => runAndReload(() => createObjective(cadre.id, input))}
            />
          ) : (
            <div className="flex items-center gap-2 pt-1">
              <Layers className="w-4 h-4 text-slate-400" />
              <AddButton label="Objectif spécifique" onClick={() => setEditorKey('new-obj')} disabled={isBusy} />
            </div>
          )}
        </div>
      )}
    </section>
  );
};
