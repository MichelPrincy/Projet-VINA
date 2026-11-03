import {projectAccess} from "../../utils/projectAccess";
import React, { useState } from 'react';
import { ShieldAlert, Plus, Trash2, Loader2, ArrowUpRight } from 'lucide-react';
import { Project, ProjectRisk, RiskImpact, RiskKind, RiskProbability, RiskStatus } from '../../types';
import { NewRiskInput, createRisk, deleteRisk, updateRisk } from '../../services/risks';
import { useToast } from '../ToastProvider';

interface RisksPanelProps {
  project: Project;
  onUpdateProject: (project: Project) => void;
}

const IMPACTS: RiskImpact[] = ['Bas', 'Moyen', 'Élevé', 'Critique'];
const PROBABILITIES: RiskProbability[] = ['Faible', 'Moyenne', 'Forte'];
const STATUSES: RiskStatus[] = ['Actif', 'Sous contrôle', 'Clôturé'];
const KINDS: RiskKind[] = ['Risque', 'Problème'];

const LEVELS = ['Critique', 'Élevé', 'Moyen', 'Faible'] as const;
const LEVEL_STYLES: Record<string, string> = {
  Critique: 'bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-300',
  Élevé: 'bg-orange-100 dark:bg-orange-950/60 text-orange-800 dark:text-orange-300',
  Moyen: 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300',
  Faible: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300',
};

const inputClass =
  'w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-surface text-slate-900 dark:text-vina-text text-xs focus:outline-none focus:border-blue-600';

export const RisksPanel: React.FC<RisksPanelProps> = ({ project, onUpdateProject }) => {
  const { confirm } = useToast();
  const [showForm, setShowForm] = useState(false);
  const [kind, setKind] = useState<RiskKind>('Risque');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [impact, setImpact] = useState<RiskImpact>('Moyen');
  const [probability, setProbability] = useState<RiskProbability>('Moyenne');
  const [mitigation, setMitigation] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const [escalated, setEscalated] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  const setRisks = (risks: ProjectRisk[]) => onUpdateProject({ ...project, risks });
  const replaceRisk = (updated: ProjectRisk) =>
    setRisks(project.risks.map((r) => (r.id === updated.id ? updated : r)));

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setFormError(null);
    setIsCreating(true);
    try {
      const input: NewRiskInput = { kind, title, description, impact, probability, mitigation, ownerId, escalated };
      const created = await createRisk(project.id, input);
      setRisks([...project.risks, created]);
      setTitle('');
      setDescription('');
      setMitigation('');
      setOwnerId('');
      setEscalated(false);
      setShowForm(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'L’enregistrement a échoué.');
    } finally {
      setIsCreating(false);
    }
  };

  const runOnRisk = async (risk: ProjectRisk, action: () => Promise<void>) => {
    setErrors((prev) => ({ ...prev, [risk.id]: '' }));
    setBusyIds((prev) => ({ ...prev, [risk.id]: true }));
    try {
      await action();
    } catch (err) {
      setErrors((prev) => ({ ...prev, [risk.id]: err instanceof Error ? err.message : 'L’opération a échoué.' }));
    } finally {
      setBusyIds((prev) => ({ ...prev, [risk.id]: false }));
    }
  };

  const handleStatus = (risk: ProjectRisk, status: RiskStatus) =>
    runOnRisk(risk, async () => replaceRisk(await updateRisk(risk.id, { status })));

  const handleEscalate = (risk: ProjectRisk) =>
    runOnRisk(risk, async () => replaceRisk(await updateRisk(risk.id, { escalated: !risk.escalated })));

  const handleDelete = async (risk: ProjectRisk) => {
    if (!(await confirm({ message: `Supprimer « ${risk.title} » du registre ?`, confirmLabel: 'Supprimer', danger: true }))) return;
    return runOnRisk(risk, async () => {
      await deleteRisk(risk.id);
      setRisks(project.risks.filter((r) => r.id !== risk.id));
    });
  };

  // Les plus critiques d'abord ; les éléments clôturés en dernier
  const sortedRisks = [...project.risks].sort((a, b) => {
    const closedDiff = Number(a.status === 'Clôturé') - Number(b.status === 'Clôturé');
    return closedDiff !== 0 ? closedDiff : b.criticalityScore - a.criticalityScore;
  });
  const openRisks = project.risks.filter((r) => r.status !== 'Clôturé');

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-5xl w-full mx-auto">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-amber-500" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-vina-text">Registre des risques & problèmes</h2>
          </div>
          <p className="text-xs text-slate-600 dark:text-vina-body mt-1">
            Criticité = probabilité (1 à 3) × impact (1 à 4) : Critique à partir de 9, Élevé à partir de 6, Moyen à partir de 3.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 cursor-pointer" hidden={!projectAccess(project).admin}
        >
          <Plus className="w-4 h-4" />
          Nouveau
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {LEVELS.map((level) => (
          <div key={level} className={`p-3 rounded-xl text-center ${LEVEL_STYLES[level]}`}>
            <div className="text-xl font-bold">{openRisks.filter((r) => r.criticalityLevel === level).length}</div>
            <div className="text-[11px] font-semibold">{level} (ouverts)</div>
          </div>
        ))}
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="p-4 rounded-2xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border space-y-3" hidden={!projectAccess(project).admin}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-vina-body mb-1">Type</label>
              <select value={kind} onChange={(e) => setKind(e.target.value as RiskKind)} className={inputClass}>
                {KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-vina-body mb-1">Propriétaire</label>
              <select value={ownerId} onChange={(e) => setOwnerId(e.target.value)} className={inputClass}>
                <option value="">Non assigné</option>
                {project.collaborators.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-vina-body mb-1">Intitulé *</label>
              <input required maxLength={255} value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-vina-body mb-1">Description</label>
              <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-vina-body mb-1">Probabilité</label>
              <select value={probability} onChange={(e) => setProbability(e.target.value as RiskProbability)} className={inputClass}>
                {PROBABILITIES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-vina-body mb-1">Impact</label>
              <select value={impact} onChange={(e) => setImpact(e.target.value as RiskImpact)} className={inputClass}>
                {IMPACTS.map((i) => <option key={i} value={i}>{i}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-vina-body mb-1">Plan de mitigation</label>
              <textarea rows={2} value={mitigation} onChange={(e) => setMitigation(e.target.value)} className={inputClass} />
            </div>
            <label className="sm:col-span-2 flex items-center gap-2 text-xs text-slate-700 dark:text-vina-body cursor-pointer">
              <input type="checkbox" checked={escalated} onChange={(e) => setEscalated(e.target.checked)} />
              Escalader à la direction
            </label>
          </div>
          {formError && (
            <div role="alert" className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-800 text-xs text-red-700 dark:text-red-300">{formError}</div>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-3 py-1.5 rounded-lg text-xs text-slate-600 dark:text-vina-body cursor-pointer" hidden={!projectAccess(project).admin}>Annuler</button>
            <button type="submit" disabled={isCreating} className="px-4 py-1.5 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 cursor-pointer flex items-center gap-1.5">
              {isCreating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Enregistrer
            </button>
          </div>
        </form>
      )}

      {project.risks.length === 0 && !showForm && (
        <p className="text-xs text-slate-500 dark:text-vina-muted">Aucun risque ni problème enregistré pour ce projet.</p>
      )}

      <div className="space-y-3">
        {sortedRisks.map((risk) => (
          <div key={risk.id} className={`p-4 rounded-2xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border shadow-xs space-y-2 ${risk.status === 'Clôturé' ? 'opacity-60' : ''}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-slate-100 dark:bg-vina-raised text-slate-600 dark:text-vina-body">{risk.kind}</span>
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${LEVEL_STYLES[risk.criticalityLevel] ?? ''}`}>
                    {risk.criticalityLevel} ({risk.criticalityScore})
                  </span>
                  {risk.escalated && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-600 text-white flex items-center gap-1"><ArrowUpRight className="w-3 h-3" />Escaladé</span>
                  )}
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-vina-text">{risk.title}</h3>
                {risk.description && <p className="text-xs text-slate-600 dark:text-vina-body mt-0.5">{risk.description}</p>}
              </div>
              <button type="button" onClick={() => handleDelete(risk)} disabled={busyIds[risk.id]} title="Supprimer" className="p-1 rounded text-slate-400 hover:text-red-600 cursor-pointer shrink-0" hidden={!projectAccess(project).admin}>
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-vina-muted">
              <span>Probabilité : <b className="text-slate-700 dark:text-vina-body">{risk.probability}</b></span>
              <span>Impact : <b className="text-slate-700 dark:text-vina-body">{risk.impact}</b></span>
              <span>Propriétaire : <b className="text-slate-700 dark:text-vina-body">{risk.ownerName || 'Non assigné'}</b></span>
            </div>
            {risk.mitigation && (
              <p className="text-[11px] text-slate-600 dark:text-vina-body"><span className="font-semibold">Mitigation :</span> {risk.mitigation}</p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <select
                value={risk.status}
                disabled={!projectAccess(project).admin || (busyIds[risk.id])}
                onChange={(e) => handleStatus(risk, e.target.value as RiskStatus)}
                className="px-2 py-1 rounded-lg border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-surface text-[11px] text-slate-900 dark:text-vina-text"
              >
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <button type="button" onClick={() => handleEscalate(risk)} disabled={busyIds[risk.id]} className="px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-700 dark:text-vina-body border border-slate-300 dark:border-vina-border hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer" hidden={!projectAccess(project).admin}>
                {risk.escalated ? 'Annuler l’escalade' : 'Escalader'}
              </button>
            </div>
            {errors[risk.id] && <div role="alert" className="text-[11px] text-red-600 dark:text-red-400">{errors[risk.id]}</div>}
          </div>
        ))}
      </div>
    </div>
  );
};
