import {projectAccess} from "../../utils/projectAccess";
import React, { useState } from 'react';
import { Target, Plus, Trash2, History, Loader2 } from 'lucide-react';
import { IndicatorFrequency, IndicatorValue, Project, ProjectIndicator } from '../../types';
import {
  NewIndicatorInput,
  addIndicatorValue,
  createIndicator,
  deleteIndicator,
  fetchIndicatorValues,
  fetchIndicators,
} from '../../services/indicators';
import { formatDate } from '../../services/projects';
import { parseServerDate } from '../../services/vinaApi';
import { useToast } from '../ToastProvider';

interface IndicatorsPanelProps {
  project: Project;
  onUpdateProject: (project: Project) => void;
}

const FREQUENCIES: IndicatorFrequency[] = ['Hebdomadaire', 'Mensuel', 'Trimestriel'];

const inputClass =
  'w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-surface text-slate-900 dark:text-vina-text text-xs focus:outline-none focus:border-blue-600';

const formatNumber = (value: number): string =>
  new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(value);

const formatDateTime = (iso: string): string => {
  const date = parseServerDate(iso);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
};

// "12,5" ou "12.5" -> 12.5 ; NaN si invalide
const parseDecimal = (raw: string): number => Number(raw.trim().replace(',', '.'));

export const IndicatorsPanel: React.FC<IndicatorsPanelProps> = ({ project, onUpdateProject }) => {
  const { confirm } = useToast();
  // Formulaire « Nouvel indicateur »
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [baseline, setBaseline] = useState('0');
  const [target, setTarget] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [unit, setUnit] = useState('');
  const [frequency, setFrequency] = useState<IndicatorFrequency>('Mensuel');
  const [verification, setVerification] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Saisie de valeurs et historique, par indicateur
  const [valueInputs, setValueInputs] = useState<Record<string, string>>({});
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [history, setHistory] = useState<Record<string, IndicatorValue[] | undefined>>({});
  const [openHistory, setOpenHistory] = useState<Record<string, boolean>>({});

  const setIndicators = (indicators: ProjectIndicator[]) => onUpdateProject({ ...project, indicators });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const baselineNumber = parseDecimal(baseline);
    const targetNumber = parseDecimal(target);
    if (!name.trim() || Number.isNaN(baselineNumber) || Number.isNaN(targetNumber)) {
      setFormError('Renseignez un nom, une valeur de référence et une cible numériques.');
      return;
    }
    setFormError(null);
    setIsCreating(true);
    try {
      const input: NewIndicatorInput = {
        name,
        baseline: baselineNumber,
        target: targetNumber,
        targetDate,
        unit,
        frequency,
        verification,
      };
      const created = await createIndicator(project.id, input);
      setIndicators([...project.indicators, created]);
      setName('');
      setBaseline('0');
      setTarget('');
      setTargetDate('');
      setUnit('');
      setVerification('');
      setShowForm(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'La création de l’indicateur a échoué.');
    } finally {
      setIsCreating(false);
    }
  };

  const setError = (id: string, message: string) => setErrors((prev) => ({ ...prev, [id]: message }));
  const setBusy = (id: string, busy: boolean) => setBusyIds((prev) => ({ ...prev, [id]: busy }));

  // Saisie append-only : le serveur recalcule la progression, on recharge la liste
  const handleAddValue = async (e: React.FormEvent, indicator: ProjectIndicator) => {
    e.preventDefault();
    const number = parseDecimal(valueInputs[indicator.id] ?? '');
    if (Number.isNaN(number)) {
      setError(indicator.id, 'Saisissez une valeur numérique.');
      return;
    }
    setError(indicator.id, '');
    setBusy(indicator.id, true);
    try {
      const saved = await addIndicatorValue(indicator.id, number, commentInputs[indicator.id] ?? '');
      setIndicators(await fetchIndicators(project.id));
      setHistory((prev) => (prev[indicator.id] ? { ...prev, [indicator.id]: [saved, ...prev[indicator.id]!] } : prev));
      setValueInputs((prev) => ({ ...prev, [indicator.id]: '' }));
      setCommentInputs((prev) => ({ ...prev, [indicator.id]: '' }));
    } catch (err) {
      setError(indicator.id, err instanceof Error ? err.message : 'La saisie a échoué.');
    } finally {
      setBusy(indicator.id, false);
    }
  };

  const toggleHistory = async (indicator: ProjectIndicator) => {
    const isOpen = !openHistory[indicator.id];
    setOpenHistory((prev) => ({ ...prev, [indicator.id]: isOpen }));
    if (isOpen && !history[indicator.id]) {
      try {
        const values = await fetchIndicatorValues(indicator.id);
        setHistory((prev) => ({ ...prev, [indicator.id]: values }));
      } catch (err) {
        setError(indicator.id, err instanceof Error ? err.message : 'Historique indisponible.');
      }
    }
  };

  const handleDelete = async (indicator: ProjectIndicator) => {
    if (!(await confirm({ message: `Supprimer l’indicateur « ${indicator.name} » et son historique de saisies ?`, confirmLabel: 'Supprimer', danger: true }))) return;
    setBusy(indicator.id, true);
    try {
      await deleteIndicator(indicator.id);
      setIndicators(project.indicators.filter((i) => i.id !== indicator.id));
    } catch (err) {
      setError(indicator.id, err instanceof Error ? err.message : 'La suppression a échoué.');
      setBusy(indicator.id, false);
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-5xl w-full mx-auto">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Target className="w-5 h-5 text-blue-600 dark:text-sky-400" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-vina-text">Indicateurs de performance (KPIs)</h2>
          </div>
          <p className="text-xs text-slate-600 dark:text-vina-body mt-1">
            Référence, cible datée et valeurs saisies périodiquement. Les saisies ne sont jamais écrasées : une
            correction ajoute une nouvelle valeur, tracée dans l’historique.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 cursor-pointer" hidden={!projectAccess(project).admin}
        >
          <Plus className="w-4 h-4" />
          Nouvel indicateur
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="p-4 rounded-2xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border space-y-3" hidden={!projectAccess(project).admin}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-vina-body mb-1">Nom de l’indicateur *</label>
              <input required maxLength={255} value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-vina-body mb-1">Valeur de référence *</label>
              <input required inputMode="decimal" value={baseline} onChange={(e) => setBaseline(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-vina-body mb-1">Cible *</label>
              <input required inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-vina-body mb-1">Échéance de la cible</label>
              <input type="text" maxLength={50} placeholder="Ex. 02/11/2026 ou fin novembre" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} className={inputClass} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-vina-body mb-1">Unité</label>
                <input maxLength={50} placeholder="%, jours, Ar..." value={unit} onChange={(e) => setUnit(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-vina-body mb-1">Fréquence</label>
                <select value={frequency} onChange={(e) => setFrequency(e.target.value as IndicatorFrequency)} className={inputClass}>
                  {FREQUENCIES.map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-vina-body mb-1">Source de vérification</label>
              <input value={verification} onChange={(e) => setVerification(e.target.value)} className={inputClass} />
            </div>
          </div>
          {formError && (
            <div role="alert" className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
              {formError}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-3 py-1.5 rounded-lg text-xs text-slate-600 dark:text-vina-body cursor-pointer" hidden={!projectAccess(project).admin}>
              Annuler
            </button>
            <button type="submit" disabled={isCreating} className="px-4 py-1.5 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 cursor-pointer flex items-center gap-1.5">
              {isCreating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Créer l’indicateur
            </button>
          </div>
        </form>
      )}

      {project.indicators.length === 0 && !showForm && (
        <p className="text-xs text-slate-500 dark:text-vina-muted">
          Aucun indicateur défini pour ce projet. Créez-en un pour suivre l’atteinte de vos cibles.
        </p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {project.indicators.map((indicator) => {
          const unitSuffix = indicator.unit ? ` ${indicator.unit}` : '';
          const isBusy = busyIds[indicator.id];
          return (
            <div key={indicator.id} className="p-4 rounded-2xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border shadow-xs space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-vina-text">{indicator.name}</h3>
                  <p className="text-[11px] text-slate-500 dark:text-vina-muted">
                    Référence {formatNumber(indicator.baseline)}{unitSuffix} → cible {formatNumber(indicator.target)}{unitSuffix}
                    {indicator.targetDate && ` · avant le ${formatDate(indicator.targetDate, '')}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(indicator)}
                  disabled={isBusy}
                  title="Supprimer l’indicateur"
                  className="p-1 rounded text-slate-400 hover:text-red-600 cursor-pointer" hidden={!projectAccess(project).admin}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div>
                <div className="flex items-end justify-between mb-1">
                  <span className="text-2xl font-bold text-slate-900 dark:text-vina-text">
                    {formatNumber(indicator.current)}
                    <span className="text-xs font-semibold text-slate-500 dark:text-vina-muted">{unitSuffix}</span>
                  </span>
                  <span className="text-xs font-bold text-blue-700 dark:text-sky-300">{indicator.progress} % de la cible</span>
                </div>
                <div role="progressbar" aria-valuenow={indicator.progress} aria-valuemin={0} aria-valuemax={100} className="w-full h-2 rounded-full bg-slate-200 dark:bg-vina-raised overflow-hidden">
                  <div className="h-full bg-blue-600 transition-all" style={{ width: `${indicator.progress}%` }} />
                </div>
              </div>

              <div className="text-[11px] text-slate-500 dark:text-vina-muted space-y-0.5">
                <div>Fréquence de saisie : {indicator.frequency}</div>
                {indicator.verification && <div>Source de vérification : {indicator.verification}</div>}
              </div>

              <form onSubmit={(e) => handleAddValue(e, indicator)} className="flex flex-col sm:flex-row gap-2" hidden={!projectAccess(project).admin}>
                <input
                  inputMode="decimal"
                  placeholder="Nouvelle valeur"
                  value={valueInputs[indicator.id] ?? ''}
                  onChange={(e) => setValueInputs((prev) => ({ ...prev, [indicator.id]: e.target.value }))}
                  className={`${inputClass} sm:w-32`}
                />
                <input
                  placeholder="Commentaire (ex : correction du relevé)"
                  value={commentInputs[indicator.id] ?? ''}
                  onChange={(e) => setCommentInputs((prev) => ({ ...prev, [indicator.id]: e.target.value }))}
                  className={inputClass}
                />
                <button type="submit" disabled={isBusy} className="shrink-0 px-3 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 cursor-pointer">
                  Enregistrer
                </button>
              </form>

              {errors[indicator.id] && (
                <div role="alert" className="text-[11px] text-red-600 dark:text-red-400">{errors[indicator.id]}</div>
              )}

              <button
                type="button"
                onClick={() => toggleHistory(indicator)}
                className="flex items-center gap-1.5 text-[11px] font-semibold text-blue-600 dark:text-sky-400 hover:underline cursor-pointer"
              >
                <History className="w-3.5 h-3.5" />
                {openHistory[indicator.id] ? 'Masquer l’historique des saisies' : 'Historique des saisies'}
              </button>

              {openHistory[indicator.id] && (
                <div className="border-t border-slate-100 dark:border-vina-border pt-2 space-y-1">
                  {!history[indicator.id] && <p className="text-[11px] text-slate-500">Chargement…</p>}
                  {history[indicator.id]?.length === 0 && (
                    <p className="text-[11px] text-slate-500 dark:text-vina-muted">Aucune valeur saisie pour le moment.</p>
                  )}
                  {history[indicator.id]?.map((entry) => (
                    <div key={entry.id} className="flex items-start justify-between gap-2 text-[11px] text-slate-600 dark:text-vina-body">
                      <span>
                        <span className="font-bold text-slate-900 dark:text-vina-text">{formatNumber(entry.value)}{unitSuffix}</span>
                        {entry.comment && <span className="text-slate-500 dark:text-vina-muted"> · {entry.comment}</span>}
                      </span>
                      <span className="shrink-0 text-slate-400">{entry.authorName} · {formatDateTime(entry.date)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
