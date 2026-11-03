import React, { useState } from 'react';
import {
  ArrowRight,
  Kanban,
  FileText,
  BarChart3,
  CheckCircle2,
  Layers,
  TrendingUp,
  Clock,
  Bot
} from 'lucide-react';

interface LandingPageProps {
  onStartRegistration: () => void;
  onStartLogin: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onStartRegistration,
  onStartLogin,
}) => {
  const [activeSimulationTab, setActiveSimulationTab] = useState<'kanban' | 'phases' | 'evaluation'>('kanban');

  return (
    <div className="vina-screen relative overflow-hidden bg-slate-50 dark:bg-vina-canvas text-slate-900 dark:text-vina-text">
      {/* Hero Section */}
      <section className="pt-14 pb-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto text-center" id="presentation">
        {/* Prestige badge */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-100 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900/60 text-blue-800 dark:text-sky-300 text-xs font-semibold mb-6">
          <span className="w-2 h-2 rounded-full bg-blue-600 dark:text-sky-400" />
          <span>Plateforme Francophone de Gestion, Suivi & Évaluation IA</span>
        </div>

        {/* Main headline */}
        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-slate-900 dark:text-vina-text max-w-4xl mx-auto leading-tight">
          Pilotez l’excellence de vos projets avec la rigueur de{' '}
          <span className="text-blue-600 dark:text-sky-400">Vina IA</span>
        </h1>

        {/* Subtitle */}
        <p className="mt-5 text-base sm:text-lg text-slate-600 dark:text-vina-muted max-w-3xl mx-auto leading-relaxed">
          De vos briefs et TDR aux <strong>plans de projet assistés</strong>, suivez votre avancement en <strong>Kanban</strong> et préparez des <strong>rapports et évaluations soumis à validation humaine</strong>.
        </p>

        {/* Classic ergonomic action buttons (NO gradients) */}
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5">
          <button
            onClick={onStartRegistration}
            className="w-full sm:w-auto px-6 py-3 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
          >
            <span>Commencer avec Vina</span>
            <ArrowRight className="w-4 h-4 text-amber-300" />
          </button>

          <button
            onClick={onStartLogin}
            className="w-full sm:w-auto px-5 py-3 rounded-xl text-sm font-semibold text-slate-800 dark:text-vina-text bg-white dark:bg-vina-surface hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-vina-border shadow-xs transition-colors cursor-pointer"
          >
            <span>Se connecter</span>
          </button>
        </div>

        {/* Trust metrics */}
        <div className="mt-14 pt-8 border-t border-slate-200 dark:border-vina-border grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto text-left">
          <div className="p-4 rounded-xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border">
            <div className="text-2xl font-bold text-blue-600 dark:text-sky-400">4 Phases</div>
            <div className="text-xs text-slate-500 dark:text-vina-muted mt-1">Cadrage, CDC/TDR, Exécution, Évaluation</div>
          </div>
          <div className="p-4 rounded-xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border">
            <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">4 Colonnes</div>
            <div className="text-xs text-slate-500 dark:text-vina-muted mt-1">Kanban physique à balancement réel</div>
          </div>
          <div className="p-4 rounded-xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border">
            <div className="text-2xl font-bold text-blue-600 dark:text-sky-400">100% IA</div>
            <div className="text-xs text-slate-500 dark:text-vina-muted mt-1">Génération de rapports & aide à la décision</div>
          </div>
          <div className="p-4 rounded-xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border">
            <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">Français</div>
            <div className="text-xs text-slate-500 dark:text-vina-muted mt-1">Adapté aux standards de gouvernance</div>
          </div>
        </div>
      </section>

      <p className="text-center text-xs text-slate-500">Aperçu illustratif : les données de démonstration ci-dessous ne proviennent pas de votre portefeuille.</p>
      {/* Interactive Simulation Preview Showcase */}
      <section className="py-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto" id="phases">
        <div className="text-center mb-6">
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-vina-text">
            Aperçu ergonomique de l’environnement
          </h2>
          <p className="text-slate-600 dark:text-vina-body text-sm mt-1.5">
            Architecture pensée pour les comités de pilotage et les équipes opérationnelles.
          </p>

          {/* Segmented controls (classic buttons) */}
          <div className="inline-flex p-1 mt-6 rounded-xl bg-slate-200 dark:bg-vina-surface border border-slate-300 dark:border-vina-border">
            <button
              onClick={() => setActiveSimulationTab('kanban')}
              className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer flex items-center gap-2 ${
                activeSimulationTab === 'kanban'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-vina-muted hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Kanban className="w-4 h-4 text-amber-300" />
              <span>1. Kanban & Balancement</span>
            </button>
            <button
              onClick={() => setActiveSimulationTab('phases')}
              className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer flex items-center gap-2 ${
                activeSimulationTab === 'phases'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-vina-muted hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Layers className="w-4 h-4 text-amber-300" />
              <span>2. Phases CDC & TDR</span>
            </button>
            <button
              onClick={() => setActiveSimulationTab('evaluation')}
              className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer flex items-center gap-2 ${
                activeSimulationTab === 'evaluation'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-vina-muted hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <BarChart3 className="w-4 h-4 text-amber-300" />
              <span>3. Évaluation & Tableaux</span>
            </button>
          </div>
        </div>

        {/* Simulation Window Frame */}
        <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-vina-border bg-white dark:bg-vina-surface shadow-lg">
          {/* Top simulated bar */}
          <div className="px-4 py-3 bg-slate-100 dark:bg-vina-canvas border-b border-slate-200 dark:border-vina-border flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-slate-300 dark:bg-slate-700" />
              <div className="w-3 h-3 rounded-full bg-slate-300 dark:bg-slate-700" />
              <div className="w-3 h-3 rounded-full bg-slate-300 dark:bg-slate-700" />
              <span className="ml-2 text-xs font-mono text-slate-500 dark:text-vina-muted">
                vina.app/projets/vina-core/workspace
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400 font-semibold">
              <Bot className="w-4 h-4" />
              <span>Copilote IA Actif</span>
            </div>
          </div>

          {/* Screen Content */}
          <div className="p-6">
            {activeSimulationTab === 'kanban' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-vina-border">
                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-vina-text text-base">
                      Tableau Kanban à 4 colonnes fixes
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-vina-muted">
                      Saisissez une tâche au clic gauche : elle suit précisément la souris et s’incline de façon réaliste selon votre geste.
                    </p>
                  </div>
                  <span className="text-xs px-2.5 py-1 rounded bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-sky-300 font-semibold">
                    Phase : Documentation & Cadrage
                  </span>
                </div>

                {/* 4 mini columns */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <div className="bg-slate-100 dark:bg-vina-canvas/70 p-3 rounded-xl border border-slate-200 dark:border-vina-border">
                    <div className="flex items-center justify-between mb-2.5 text-xs font-bold text-slate-800 dark:text-vina-text">
                      <span>À FAIRE (2)</span>
                      <span className="w-2 h-2 rounded-full bg-blue-600" />
                    </div>
                    <div className="p-3 bg-white dark:bg-vina-surface rounded-lg border border-slate-200 dark:border-vina-border shadow-xs">
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className="text-amber-600 dark:text-amber-400 font-bold">CDC-01</span>
                        <span className="text-rose-600 dark:text-rose-400 font-semibold">Haute</span>
                      </div>
                      <div className="font-semibold text-xs text-slate-900 dark:text-vina-text">
                        Création du Cahier des Charges (CDC)
                      </div>
                      <div className="mt-2 text-[11px] text-slate-600 dark:text-vina-muted space-y-1">
                        <div className="flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                          <span>Enquête de terrain</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <div className="w-3 h-3 rounded border border-slate-400 dark:border-slate-600" />
                          <span>Compilation des données</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="bg-slate-100 dark:bg-vina-canvas/70 p-3 rounded-xl border border-slate-200 dark:border-vina-border">
                    <div className="flex items-center justify-between mb-2.5 text-xs font-bold text-amber-700 dark:text-amber-400">
                      <span>EN COURS (1)</span>
                      <span className="w-2 h-2 rounded-full bg-amber-500" />
                    </div>
                    <div className="p-3 bg-white dark:bg-vina-surface rounded-lg border border-slate-200 dark:border-vina-border shadow-xs">
                      <div className="text-[11px] text-amber-600 dark:text-amber-400 font-bold mb-1">TDR-02</div>
                      <div className="font-semibold text-xs text-slate-900 dark:text-vina-text">
                        Création des Termes de Référence (TDR)
                      </div>
                      <div className="mt-2 text-[11px] text-slate-600 dark:text-vina-muted">
                        2 / 3 sous-tâches validées
                      </div>
                    </div>
                  </div>

                  <div className="bg-slate-100 dark:bg-vina-canvas/70 p-3 rounded-xl border border-slate-200 dark:border-vina-border">
                    <div className="flex items-center justify-between mb-2.5 text-xs font-bold text-blue-700 dark:text-sky-400">
                      <span>À VALIDER (1)</span>
                      <span className="w-2 h-2 rounded-full bg-blue-500" />
                    </div>
                    <div className="p-3 bg-white dark:bg-vina-surface rounded-lg border border-slate-200 dark:border-vina-border shadow-xs">
                      <div className="text-[11px] text-amber-600 dark:text-amber-400 font-bold mb-1">M&E-03</div>
                      <div className="font-semibold text-xs text-slate-900 dark:text-vina-text">
                        Cartographie des risques & Plan M&E
                      </div>
                      <div className="mt-2 text-[10px] text-blue-700 dark:text-sky-300 font-medium">
                        Revue par le comité en attente
                      </div>
                    </div>
                  </div>

                  <div className="bg-slate-100 dark:bg-vina-canvas/70 p-3 rounded-xl border border-slate-200 dark:border-vina-border">
                    <div className="flex items-center justify-between mb-2.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                      <span>TERMINÉ (1)</span>
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    </div>
                    <div className="p-3 bg-white dark:bg-vina-surface rounded-lg border border-slate-200 dark:border-vina-border shadow-xs">
                      <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold mb-1">BENCH-00</div>
                      <div className="font-semibold text-xs text-slate-900 dark:text-vina-text line-through">
                        Benchmark méthodologique
                      </div>
                      <div className="mt-2 text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Validé et archivé</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeSimulationTab === 'phases' && (
              <div className="space-y-4">
                <h3 className="font-bold text-slate-900 dark:text-vina-text text-base">
                  Découpage en Phases Successives & Livrables CDC/TDR
                </h3>
                <p className="text-xs text-slate-600 dark:text-vina-muted">
                  Chaque phase possède des critères d’acceptation précis avant la bascule vers la phase suivante.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5 mt-4">
                  <div className="p-4 rounded-xl border-2 border-blue-600 dark:border-sky-400 bg-blue-50/70 dark:bg-blue-950/40">
                    <div className="text-xs font-bold text-blue-700 dark:text-sky-300">PHASE 1</div>
                    <div className="font-bold text-sm text-slate-900 dark:text-vina-text mt-1">Documentation & Cadrage</div>
                    <div className="text-xs text-slate-600 dark:text-vina-muted mt-2">Livrables : CDC, TDR, Grille M&E</div>
                    <div className="mt-3 inline-block text-[11px] px-2 py-0.5 rounded bg-blue-600 text-white font-semibold">
                      En cours (65%)
                    </div>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 dark:border-vina-border bg-white dark:bg-vina-surface">
                    <div className="text-xs font-bold text-slate-500 dark:text-vina-muted">PHASE 2</div>
                    <div className="font-bold text-sm text-slate-900 dark:text-vina-text mt-1">Gestion Utilisateurs & RBAC</div>
                    <div className="text-xs text-slate-600 dark:text-vina-muted mt-2">Livrables : Authentification, Rôles</div>
                    <div className="mt-3 inline-block text-[11px] px-2 py-0.5 rounded bg-slate-200 dark:bg-vina-raised text-slate-700 dark:text-vina-body font-semibold">
                      À venir
                    </div>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 dark:border-vina-border bg-white dark:bg-vina-surface">
                    <div className="text-xs font-bold text-slate-500 dark:text-vina-muted">PHASE 3</div>
                    <div className="font-bold text-sm text-slate-900 dark:text-vina-text mt-1">Moteur Kanban & IA</div>
                    <div className="text-xs text-slate-600 dark:text-vina-muted mt-2">Livrables : Algorithmes prédictifs</div>
                    <div className="mt-3 inline-block text-[11px] px-2 py-0.5 rounded bg-slate-200 dark:bg-vina-raised text-slate-700 dark:text-vina-body font-semibold">
                      À venir
                    </div>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 dark:border-vina-border bg-white dark:bg-vina-surface">
                    <div className="text-xs font-bold text-slate-500 dark:text-vina-muted">PHASE 4</div>
                    <div className="font-bold text-sm text-slate-900 dark:text-vina-text mt-1">Évaluation & Clôture</div>
                    <div className="text-xs text-slate-600 dark:text-vina-muted mt-2">Livrables : Rapport d’impact final</div>
                    <div className="mt-3 inline-block text-[11px] px-2 py-0.5 rounded bg-slate-200 dark:bg-vina-raised text-slate-700 dark:text-vina-body font-semibold">
                      À venir
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeSimulationTab === 'evaluation' && (
              <div className="space-y-4">
                <h3 className="font-bold text-slate-900 dark:text-vina-text text-base">
                  Tableaux de Bord Dynamiques & Synthèse IA
                </h3>
                <p className="text-xs text-slate-600 dark:text-vina-muted">
                  Génération continue d'analyses de performance et contrôle du respect des délais.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-3">
                  <div className="p-4 rounded-xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border">
                    <div className="text-xs text-blue-700 dark:text-sky-300 font-bold">Indice de Santé IA</div>
                    <div className="text-3xl font-extrabold text-slate-900 dark:text-vina-text mt-1">92 / 100</div>
                    <div className="text-xs text-emerald-600 dark:text-emerald-400 mt-2 font-medium flex items-center gap-1">
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>Conformité CDC optimale</span>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border">
                    <div className="text-xs text-amber-700 dark:text-amber-400 font-bold">Respect des Échéances TDR</div>
                    <div className="text-3xl font-extrabold text-slate-900 dark:text-vina-text mt-1">96.4 %</div>
                    <div className="text-xs text-amber-700 dark:text-amber-400 mt-2 font-medium flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Aucun retard critique</span>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border">
                    <div className="text-xs text-emerald-700 dark:text-emerald-400 font-bold">Rapport Automatisé</div>
                    <div className="text-base font-bold text-slate-900 dark:text-vina-text mt-2">Bilan Phase 1 Prêt</div>
                    <div className="text-xs text-slate-600 dark:text-vina-muted mt-1">
                      Disponible à l'export pour le comité
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Feature Pillars */}
      <section className="py-14 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-slate-200 dark:border-vina-border" id="tableaux">
        <div className="text-center max-w-3xl mx-auto mb-10">
          <span className="text-xs uppercase font-bold tracking-wider text-amber-600 dark:text-amber-400">Architecture Vina</span>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-vina-text mt-1.5">
            Conçu pour la précision méthodologique et l'ergonomie
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 rounded-2xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border shadow-xs">
            <div className="w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-950/60 flex items-center justify-center text-blue-700 dark:text-sky-300 mb-4">
              <FileText className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-vina-text">
              Plans de projet assistés par IA
            </h3>
            <p className="text-slate-600 dark:text-vina-muted text-sm mt-2 leading-relaxed">
              Structurez vos exigences avec l'assistance de l'IA. Génération d'enquêtes terrain et décomposition en sous-tâches vérifiables.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border shadow-xs">
            <div className="w-10 h-10 rounded-lg bg-amber-100 dark:bg-amber-950/60 flex items-center justify-center text-amber-700 dark:text-amber-300 mb-4">
              <Kanban className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-vina-text">
              Kanban Physique Réaliste
            </h3>
            <p className="text-slate-600 dark:text-vina-muted text-sm mt-2 leading-relaxed">
              Une seule carte suit votre curseur en direct avec une dynamique de balancement naturelle et se dépose exactement à destination.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border shadow-xs">
            <div className="w-10 h-10 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 flex items-center justify-center text-emerald-700 dark:text-emerald-300 mb-4">
              <BarChart3 className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-vina-text">
              Suivi & Évaluation (M&E)
            </h3>
            <p className="text-slate-600 dark:text-vina-muted text-sm mt-2 leading-relaxed">
              Tableaux de bord clairs, indicateurs clés et génération de rapports téléchargeables pour les bailleurs et décideurs.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
