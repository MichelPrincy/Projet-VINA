import {projectAccess} from "../../utils/projectAccess";
import React, { useState } from 'react';
import { ClipboardCheck, Plus, Trash2, Loader2, Pencil } from 'lucide-react';
import {
  EvaluationType,
  OecdCriterion,
  Project,
  ProjectEvaluation,
  Recommendation,
  RecommendationStatus,
} from '../../types';
import {
  OECD_CRITERIA,
  NewEvaluationInput,
  addRecommendation,
  createEvaluation,
  deleteEvaluation,
  deleteRecommendation,
  updateEvaluation,
  updateEvaluationStatus,
  updateRecommendationStatus,
} from '../../services/evaluations';
import { formatDate } from '../../services/projects';
import { parseServerDate } from '../../services/vinaApi';
import { useToast } from '../ToastProvider';

interface EvaluationsPanelProps {
  project: Project;
  onUpdateProject: (project: Project) => void;
}

interface CriterionDraft {
  score: string; // '' ou '1'..'5'
  argument: string;
}

type Drafts = Record<OecdCriterion, CriterionDraft>;

const EVALUATION_TYPES: EvaluationType[] = ['Mi-parcours', 'Finale'];

const STATUS_STYLES: Record<string, string> = {
  Brouillon: 'bg-slate-100 dark:bg-vina-raised text-slate-700 dark:text-vina-body',
  Validé: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300',
  Archivé: 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300',
};

const RECO_NEXT: Partial<Record<RecommendationStatus, { next: RecommendationStatus; label: string }>> = {
  Ouverte: { next: 'En cours', label: 'Démarrer' },
  'En cours': { next: 'Clôturée', label: 'Clôturer' },
};

const inputClass =
  'w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-surface text-slate-900 dark:text-vina-text text-xs focus:outline-none focus:border-blue-600';

const emptyDrafts = (): Drafts =>
  Object.fromEntries(OECD_CRITERIA.map((c) => [c.id, { score: '', argument: '' }])) as Drafts;

const draftsFromEvaluation = (evaluation: ProjectEvaluation): Drafts => {
  const drafts = emptyDrafts();
  evaluation.criteria.forEach((c) => {
    drafts[c.criterion] = { score: String(c.score), argument: c.argument };
  });
  return drafts;
};

const formatDateTime = (iso: string): string => {
  const date = parseServerDate(iso);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
};

export const EvaluationsPanel: React.FC<EvaluationsPanelProps> = ({ project, onUpdateProject }) => {
  const { confirm } = useToast();
  // Formulaire de création / modification d'un brouillon
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [type, setType] = useState<EvaluationType>('Mi-parcours');
  const [comments, setComments] = useState('');
  const [drafts, setDrafts] = useState<Drafts>(emptyDrafts());
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Actions sur les évaluations existantes
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [recoForms, setRecoForms] = useState<Record<string, { title: string; responsibleId: string; dueDate: string }>>({});

  const setEvaluations = (evaluations: ProjectEvaluation[]) => onUpdateProject({ ...project, evaluations });
  const replaceEvaluation = (updated: ProjectEvaluation) =>
    setEvaluations(project.evaluations.map((e) => (e.id === updated.id ? updated : e)));

  const openCreateForm = () => {
    setEditingId(null);
    setType('Mi-parcours');
    setComments('');
    setDrafts(emptyDrafts());
    setFormError(null);
    setShowForm(true);
  };

  const openEditForm = (evaluation: ProjectEvaluation) => {
    setEditingId(evaluation.id);
    setType(evaluation.type);
    setComments(evaluation.comments);
    setDrafts(draftsFromEvaluation(evaluation));
    setFormError(null);
    setShowForm(true);
  };

  const updateDraft = (criterion: OecdCriterion, patch: Partial<CriterionDraft>) =>
    setDrafts((prev) => ({ ...prev, [criterion]: { ...prev[criterion], ...patch } }));

  // Construit la liste des critères : une note sans argumentaire (ou l'inverse) est refusée
  const buildCriteria = (): NewEvaluationInput['criteria'] | null => {
    const criteria: NewEvaluationInput['criteria'] = [];
    for (const { id } of OECD_CRITERIA) {
      const { score, argument } = drafts[id];
      const hasScore = score !== '';
      const hasArgument = argument.trim() !== '';
      if (hasScore !== hasArgument) {
        setFormError(`Critère « ${id} » : la note et l’argumentaire vont ensemble.`);
        return null;
      }
      if (hasScore) criteria.push({ criterion: id, score: Number(score), argument });
    }
    return criteria;
  };

  const handleSave = async (status: 'Brouillon' | 'Validé') => {
    const criteria = buildCriteria();
    if (!criteria) return;
    if (status === 'Validé' && criteria.length < OECD_CRITERIA.length) {
      setFormError('Pour valider, les six critères doivent être notés et argumentés.');
      return;
    }
    setFormError(null);
    setIsSaving(true);
    try {
      const input: NewEvaluationInput = { type, comments, status, criteria };
      if (editingId) {
        replaceEvaluation(await updateEvaluation(editingId, input));
      } else {
        setEvaluations([await createEvaluation(project.id, input), ...project.evaluations]);
      }
      setShowForm(false);
      setEditingId(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'L’enregistrement a échoué.');
    } finally {
      setIsSaving(false);
    }
  };

  const runOn = async (id: string, action: () => Promise<void>) => {
    setErrors((prev) => ({ ...prev, [id]: '' }));
    setBusyIds((prev) => ({ ...prev, [id]: true }));
    try {
      await action();
    } catch (err) {
      setErrors((prev) => ({ ...prev, [id]: err instanceof Error ? err.message : 'L’opération a échoué.' }));
    } finally {
      setBusyIds((prev) => ({ ...prev, [id]: false }));
    }
  };

  const handleValidate = (evaluation: ProjectEvaluation) =>
    runOn(evaluation.id, async () => replaceEvaluation(await updateEvaluationStatus(evaluation.id, 'Validé')));

  const handleArchive = async (evaluation: ProjectEvaluation) => {
    if (!(await confirm({ title: 'Archiver cette évaluation ?', message: 'Elle ne sera plus modifiable.', confirmLabel: 'Archiver' }))) return;
    return runOn(evaluation.id, async () => replaceEvaluation(await updateEvaluationStatus(evaluation.id, 'Archivé')));
  };

  const handleDelete = async (evaluation: ProjectEvaluation) => {
    if (!(await confirm({ message: 'Supprimer ce brouillon d’évaluation ?', confirmLabel: 'Supprimer', danger: true }))) return;
    return runOn(evaluation.id, async () => {
      await deleteEvaluation(evaluation.id);
      setEvaluations(project.evaluations.filter((e) => e.id !== evaluation.id));
    });
  };

  const patchRecommendations = (evaluation: ProjectEvaluation, recommendations: Recommendation[]) =>
    replaceEvaluation({ ...evaluation, recommendations });

  const handleAddReco = (e: React.FormEvent, evaluation: ProjectEvaluation) => {
    e.preventDefault();
    const form = recoForms[evaluation.id];
    if (!form?.title.trim()) return;
    return runOn(evaluation.id, async () => {
      const created = await addRecommendation(evaluation.id, form);
      patchRecommendations(evaluation, [...evaluation.recommendations, created]);
      setRecoForms((prev) => ({ ...prev, [evaluation.id]: { title: '', responsibleId: form.responsibleId, dueDate: '' } }));
    });
  };

  const handleRecoStatus = (evaluation: ProjectEvaluation, reco: Recommendation, status: RecommendationStatus) =>
    runOn(evaluation.id, async () => {
      const updated = await updateRecommendationStatus(reco.id, status);
      patchRecommendations(evaluation, evaluation.recommendations.map((r) => (r.id === reco.id ? updated : r)));
    });

  const handleRecoDelete = (evaluation: ProjectEvaluation, reco: Recommendation) =>
    runOn(evaluation.id, async () => {
      await deleteRecommendation(reco.id);
      patchRecommendations(evaluation, evaluation.recommendations.filter((r) => r.id !== reco.id));
    });

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-5xl w-full mx-auto">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 text-blue-600 dark:text-sky-400" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-vina-text">Évaluations (critères OCDE-CAD)</h2>
          </div>
          <p className="text-xs text-slate-600 dark:text-vina-body mt-1">
            Chaque critère est noté de 1 à 5 avec un argumentaire. Une évaluation ne se valide que si les six critères
            sont renseignés ; une fois validée, elle n’est plus modifiable. Le score global est calculé par le serveur.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateForm}
          className="shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 cursor-pointer" hidden={!projectAccess(project).admin}
        >
          <Plus className="w-4 h-4" />
          Nouvelle évaluation
        </button>
      </div>

      {showForm && (
        <div className="p-4 rounded-2xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-vina-text">
            {editingId ? 'Modifier le brouillon' : 'Nouvelle évaluation'}
          </h3>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-vina-body mb-1">Type</label>
            <select value={type} onChange={(e) => setType(e.target.value as EvaluationType)} className={`${inputClass} sm:w-56`}>
              {EVALUATION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>

          <div className="space-y-3">
            {OECD_CRITERIA.map(({ id, hint }) => (
              <div key={id} className="p-3 rounded-xl bg-slate-50 dark:bg-vina-raised/60 border border-slate-200 dark:border-vina-border/60">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-vina-text">{id}</div>
                    <div className="text-[11px] text-slate-500 dark:text-vina-muted">{hint}</div>
                  </div>
                  <select
                    value={drafts[id].score}
                    onChange={(e) => updateDraft(id, { score: e.target.value })}
                    className="px-2 py-1.5 rounded-lg border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-surface text-xs text-slate-900 dark:text-vina-text sm:w-32"
                  >
                    <option value="">Note…</option>
                    {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} / 5</option>)}
                  </select>
                </div>
                <textarea
                  rows={2}
                  placeholder="Argumentaire de la note"
                  value={drafts[id].argument}
                  onChange={(e) => updateDraft(id, { argument: e.target.value })}
                  className={inputClass}
                />
              </div>
            ))}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-vina-body mb-1">Commentaires généraux</label>
            <textarea rows={3} value={comments} onChange={(e) => setComments(e.target.value)} className={inputClass} />
          </div>

          {formError && (
            <div role="alert" className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-800 text-xs text-red-700 dark:text-red-300">{formError}</div>
          )}

          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} disabled={isSaving} className="px-3 py-1.5 rounded-lg text-xs text-slate-600 dark:text-vina-body cursor-pointer" hidden={!projectAccess(project).admin}>Annuler</button>
            <button type="button" onClick={() => handleSave('Brouillon')} disabled={isSaving} className="px-4 py-1.5 rounded-lg text-xs font-bold text-slate-800 dark:text-vina-text border border-slate-300 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-60" hidden={!projectAccess(project).admin}>
              Enregistrer en brouillon
            </button>
            <button type="button" onClick={() => handleSave('Validé')} disabled={isSaving} className="px-4 py-1.5 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 cursor-pointer flex items-center gap-1.5" hidden={!projectAccess(project).admin}>
              {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Enregistrer et valider
            </button>
          </div>
        </div>
      )}

      {project.evaluations.length === 0 && !showForm && (
        <p className="text-xs text-slate-500 dark:text-vina-muted">Aucune évaluation pour ce projet. Lancez une évaluation à mi-parcours ou finale.</p>
      )}

      <div className="space-y-4">
        {project.evaluations.map((evaluation) => {
          const reco = recoForms[evaluation.id] ?? { title: '', responsibleId: '', dueDate: '' };
          const isBusy = busyIds[evaluation.id];
          return (
            <div key={evaluation.id} className="p-4 rounded-2xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border shadow-xs space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-vina-text">Évaluation {evaluation.type.toLowerCase()}</h3>
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${STATUS_STYLES[evaluation.status]}`}>{evaluation.status}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-vina-muted">
                    {formatDateTime(evaluation.date)} · par {evaluation.evaluatorName}
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-bold text-slate-900 dark:text-vina-text">
                    {evaluation.globalScore !== null ? evaluation.globalScore.toFixed(1) : '—'}
                    <span className="text-xs font-semibold text-slate-500"> / 5</span>
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-vina-muted">Score global ({evaluation.criteria.length}/6 critères)</div>
                </div>
              </div>

              {evaluation.criteria.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {evaluation.criteria.map((c) => (
                    <div key={c.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-vina-raised/60 text-xs">
                      <div className="flex items-center justify-between font-semibold text-slate-900 dark:text-vina-text">
                        <span>{c.criterion}</span>
                        <span className="text-blue-700 dark:text-sky-300">{c.score} / 5</span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-600 dark:text-vina-body">{c.argument}</p>
                    </div>
                  ))}
                </div>
              )}

              {evaluation.comments && (
                <p className="text-xs text-slate-600 dark:text-vina-body"><span className="font-semibold">Commentaires :</span> {evaluation.comments}</p>
              )}

              {/* Recommandations suivies */}
              <div className="pt-2 border-t border-slate-100 dark:border-vina-border space-y-2">
                <h4 className="text-xs font-bold text-slate-900 dark:text-vina-text uppercase tracking-wider">Recommandations suivies</h4>
                {evaluation.recommendations.length === 0 && (
                  <p className="text-[11px] text-slate-500 dark:text-vina-muted">Aucune recommandation.</p>
                )}
                {evaluation.recommendations.map((r) => {
                  const step = RECO_NEXT[r.status];
                  return (
                    <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-vina-raised/60 text-xs">
                      <div className="min-w-0">
                        <div className={`font-semibold ${r.status === 'Clôturée' ? 'line-through text-slate-400' : 'text-slate-900 dark:text-vina-text'}`}>{r.title}</div>
                        <div className="text-[11px] text-slate-500 dark:text-vina-muted">
                          {r.responsibleName || 'Sans responsable'} · {r.dueDate ? `échéance ${formatDate(r.dueDate, '')}` : 'sans échéance'} · <b>{r.status}</b>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {step && (
                          <button type="button" disabled={isBusy} onClick={() => handleRecoStatus(evaluation, r, step.next)} className="px-2 py-1 rounded-lg text-[11px] font-semibold text-blue-700 dark:text-sky-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-50 dark:hover:bg-blue-950/50 cursor-pointer" hidden={!projectAccess(project).admin}>
                            {step.label}
                          </button>
                        )}
                        {r.status !== 'Clôturée' && (
                          <button type="button" disabled={isBusy} onClick={() => handleRecoDelete(evaluation, r)} title="Supprimer" className="p-1 rounded text-slate-400 hover:text-red-600 cursor-pointer" hidden={!projectAccess(project).admin}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

                {evaluation.status !== 'Archivé' && (
                  <form onSubmit={(e) => handleAddReco(e, evaluation)} className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto_auto] gap-2" hidden={!projectAccess(project).admin}>
                    <input
                      placeholder="Nouvelle recommandation"
                      value={reco.title}
                      onChange={(e) => setRecoForms((prev) => ({ ...prev, [evaluation.id]: { ...reco, title: e.target.value } }))}
                      className={inputClass}
                    />
                    <select
                      value={reco.responsibleId}
                      onChange={(e) => setRecoForms((prev) => ({ ...prev, [evaluation.id]: { ...reco, responsibleId: e.target.value } }))}
                      className={inputClass}
                    >
                      <option value="">Responsable…</option>
                      {project.collaborators.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                    <input
                      type="text" maxLength={50} placeholder="Ex. 02/11/2026 ou fin novembre"
                      value={reco.dueDate}
                      onChange={(e) => setRecoForms((prev) => ({ ...prev, [evaluation.id]: { ...reco, dueDate: e.target.value } }))}
                      className={inputClass}
                    />
                    <button type="submit" disabled={isBusy} className="px-3 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 cursor-pointer">Ajouter</button>
                  </form>
                )}
              </div>

              {/* Actions sur l'évaluation */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {evaluation.status === 'Brouillon' && (
                  <>
                    <button type="button" disabled={isBusy} onClick={() => openEditForm(evaluation)} className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-vina-body border border-slate-300 dark:border-vina-border hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer" hidden={!projectAccess(project).admin}>
                      <Pencil className="w-3.5 h-3.5" />Modifier
                    </button>
                    <button type="button" disabled={isBusy} onClick={() => handleValidate(evaluation)} className="px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 cursor-pointer" hidden={!projectAccess(project).admin}>Valider</button>
                    <button type="button" disabled={isBusy} onClick={() => handleDelete(evaluation)} className="px-3 py-1.5 rounded-lg text-xs font-semibold text-red-600 border border-red-200 dark:border-red-900 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer" hidden={!projectAccess(project).admin}>Supprimer</button>
                  </>
                )}
                {evaluation.status === 'Validé' && (
                  <button type="button" disabled={isBusy} onClick={() => handleArchive(evaluation)} className="px-3 py-1.5 rounded-lg text-xs font-semibold text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-800 hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer" hidden={!projectAccess(project).admin}>Archiver</button>
                )}
              </div>
              {errors[evaluation.id] && <div role="alert" className="text-[11px] text-red-600 dark:text-red-400">{errors[evaluation.id]}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
};
