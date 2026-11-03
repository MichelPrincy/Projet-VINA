import React from 'react';
import {
  FileCheck,
  Download,
  Banknote,
  Target,
  Bookmark,
  Table,
  Calendar,
  Clock,
} from 'lucide-react';
import { Project } from '../../types';
import { toLogframeRows } from '../../services/framework';

interface EvaluationReportViewProps {
  project: Project;
  getPhaseName: (phaseId: string) => string;
}

export const EvaluationReportView: React.FC<EvaluationReportViewProps> = ({
  project,
  getPhaseName,
}) => {
  const cadre = project.cadreLogique;
  const logframeRows = cadre ? toLogframeRows(cadre) : [];
  const emptyFrameworkMessage =
    'Aucun cadre logique défini pour ce projet. Renseignez-le dans les paramètres du projet.';

  return (
    <div className="p-6 sm:p-8 space-y-8 max-w-6xl mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-vina-border">
        <div>
          <div className="text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
            <FileCheck className="w-4 h-4" />
            <span>Dispositif de Suivi, Évaluation et Cadre Logique</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-vina-text mt-1">
            Rapport, Objectifs & Cadre Logique du Projet
          </h2>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 flex items-center gap-1.5 cursor-pointer shadow-xs self-start sm:self-auto"
        >
          <Download className="w-4 h-4" />
          <span>Imprimer cette synthèse</span>
        </button>
      </div>

      {/* 0. DEVIS ET EXÉCUTION BUDGÉTAIRE EN ARIARY (AR) */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-vina-border pb-3">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
              <Banknote className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-vina-text">
                Budget prévu et informations disponibles
              </h3>
              <p className="text-xs text-slate-500 dark:text-vina-muted">
                Cadrage des coûts, enveloppe budgétaire et engagements financiers
              </p>
            </div>
          </div>

          <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-bold">
            Devise officielle : Ariary (Ar)
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-vina-raised/80 border border-slate-200 dark:border-vina-border/60">
            <span className="text-[11px] text-slate-500 dark:text-vina-muted font-medium">
              Devis Total Contractuel
            </span>
            <div className="text-lg sm:text-xl font-bold text-slate-900 dark:text-vina-text mt-1">
              {project.budget}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-vina-raised/80 border border-slate-200 dark:border-vina-border/60">
            <span className="text-[11px] text-slate-500 dark:text-vina-muted font-medium">
              Budget consommé
            </span>
            <div className="text-lg sm:text-xl font-bold text-blue-600 dark:text-sky-400 mt-1">
              Non renseigné
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-vina-raised/80 border border-slate-200 dark:border-vina-border/60">
            <span className="text-[11px] text-slate-500 dark:text-vina-muted font-medium">
              Santé selon les règles
            </span>
            <div className="text-lg sm:text-xl font-bold text-amber-600 dark:text-amber-400 mt-1">
              {project.health?.sante || 'Non calculée'}
            </div>
          </div>
        </div>
      </div>

      {/* 1. OBJECTIF GÉNÉRAL DU PROJET */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border shadow-xs space-y-2">
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-sky-300">
            <Target className="w-5 h-5" />
          </span>
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-vina-text">
            Objectif Général du Projet
          </h3>
        </div>
        <p className="text-sm text-slate-700 dark:text-vina-body leading-relaxed pl-8">
          {cadre ? cadre.generalObjective : emptyFrameworkMessage}
        </p>
      </div>

      {/* 2. OBJECTIFS SPÉCIFIQUES ET RÉSULTATS ATTENDUS */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 dark:border-vina-border pb-3">
          <Bookmark className="w-5 h-5 text-amber-500" />
          <h3 className="text-base font-bold text-slate-900 dark:text-vina-text">
            Objectifs Spécifiques & Résultats Attendus
          </h3>
        </div>

        {(!cadre || cadre.objectives.length === 0) && (
          <p className="text-xs text-slate-500 dark:text-vina-muted">
            {cadre ? 'Aucun objectif spécifique défini.' : emptyFrameworkMessage}
          </p>
        )}

        <div className="space-y-4">
          {cadre?.objectives.map((objective, idx) => (
            <div
              key={objective.id}
              className="p-4 rounded-xl bg-slate-50 dark:bg-vina-raised/80 border border-slate-200 dark:border-vina-border/60 space-y-2.5"
            >
              <div className="font-bold text-xs sm:text-sm text-slate-900 dark:text-vina-text">
                Objectif Spécifique {idx + 1} : {objective.title}
              </div>

              {objective.results.length > 0 && (
                <div className="pt-1 space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-600 dark:text-vina-body">
                    Résultats attendus :
                  </div>
                  <ul className="space-y-1 pl-4 list-disc text-xs text-slate-700 dark:text-vina-body">
                    {objective.results.map((result) => (
                      <li key={result.id}>
                        {result.title}
                        {result.activities.length > 0 && (
                          <ul className="mt-0.5 pl-4 list-[circle] text-slate-500 dark:text-vina-muted">
                            {result.activities.map((activity) => (
                              <li key={activity.id}>{activity.title}</li>
                            ))}
                          </ul>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* 3. CADRE LOGIQUE DU PROJET (LOGFRAME) */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 dark:border-vina-border pb-3">
          <Table className="w-5 h-5 text-blue-600 dark:text-sky-400" />
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-vina-text">
              Cadre Logique (Logframe M&E)
            </h3>
            <p className="text-xs text-slate-500 dark:text-vina-muted">
              Matrice de planification et de mesure de la performance
            </p>
          </div>
        </div>

        {logframeRows.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-vina-muted">{emptyFrameworkMessage}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-vina-border text-slate-500 dark:text-vina-muted">
                  <th className="py-2.5 px-3 font-semibold">Niveau d'intervention</th>
                  <th className="py-2.5 px-3 font-semibold">Résumé narratif</th>
                  <th className="py-2.5 px-3 font-semibold">Indicateurs (IOV)</th>
                  <th className="py-2.5 px-3 font-semibold">Sources de vérification</th>
                  <th className="py-2.5 px-3 font-semibold">Hypothèses / Risques</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-vina-border text-slate-700 dark:text-vina-body">
                {logframeRows.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="py-3 px-3 font-bold text-blue-700 dark:text-sky-300 whitespace-nowrap">
                      {item.level}
                    </td>
                    <td className="py-3 px-3 leading-relaxed max-w-xs">{item.summary}</td>
                    <td className="py-3 px-3 leading-relaxed max-w-xs">{item.indicators || '—'}</td>
                    <td className="py-3 px-3 leading-relaxed text-slate-500 dark:text-vina-muted">
                      {item.verification || '—'}
                    </td>
                    <td className="py-3 px-3 leading-relaxed text-slate-500 dark:text-vina-muted">
                      {item.assumptions || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 4. JALONS CLÉS DU PROJET */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 dark:border-vina-border pb-3">
          <Calendar className="w-5 h-5 text-amber-500" />
          <h3 className="text-base font-bold text-slate-900 dark:text-vina-text">
            Jalons Clés du Projet & Délais
          </h3>
        </div>

        {project.milestones.length === 0 && (
          <p className="text-xs text-slate-500 dark:text-vina-muted">
            Aucun jalon défini. Ajoutez-en depuis l’onglet « Jalons & Échéances » de la barre latérale.
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3.5">
          {project.milestones.map((ms) => (
            <div
              key={ms.id}
              className="p-3.5 rounded-xl bg-slate-50 dark:bg-vina-raised/80 border border-slate-200 dark:border-vina-border/60 space-y-2"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-900 dark:text-vina-text">{ms.title}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded font-semibold shrink-0 ${
                    ms.status === 'Atteint'
                      ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                      : ms.status === 'En retard'
                        ? 'bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-300'
                        : 'bg-blue-100 dark:bg-blue-900/60 text-blue-800 dark:text-sky-200'
                  }`}
                >
                  {ms.status}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-vina-body flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-500" />
                <span>Date : {ms.date}</span>
              </div>
              <div className="text-[10px] text-slate-400">
                Phase : {getPhaseName(ms.phaseId).split(':')[0]}
              </div>
              {ms.deliverables.length > 0 && (
                <ul className="pt-1.5 border-t border-slate-200 dark:border-vina-border/60 space-y-0.5 text-[11px] text-slate-600 dark:text-vina-body">
                  {ms.deliverables.map((d) => (
                    <li key={d.id} className="flex items-center justify-between gap-2">
                      <span className={d.status === 'Livré' ? 'line-through text-slate-400' : ''}>{d.title}</span>
                      <span className="text-[10px] text-slate-400 shrink-0">{d.status}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
