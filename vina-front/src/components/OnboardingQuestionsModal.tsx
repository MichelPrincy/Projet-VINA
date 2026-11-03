import React, { useState } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Briefcase,
  Target,
  Users,
  Compass,
  FileCheck
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { OnboardingAnswers } from '../types';

interface OnboardingQuestionsModalProps {
  userName: string;
  onComplete: (answers: OnboardingAnswers) => void | Promise<void>;
}

export const OnboardingQuestionsModal: React.FC<OnboardingQuestionsModalProps> = ({
  userName,
  onComplete,
}) => {
  const [currentStep, setCurrentStep] = useState(1);
  const totalSteps = 4;
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');

  const [answers, setAnswers] = useState<OnboardingAnswers>({
    role: 'Chef de projet / PMO',
    projectDomain: 'Innovation Numérique & IA',
    priorityGoal: 'Automatiser la rédaction des Cahiers des Charges (CDC) et TDR',
    teamSize: 'Petite équipe agile (2 à 5 collaborateurs)',
  });

  const triggerCelebration = () => {
    confetti({
        disableForReducedMotion: true,
      particleCount: 70,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#2563eb', '#d4af37', '#38bdf8'],
    });
  };

  const handleNext = async () => {
    if(busy)return;
    if(currentStep<totalSteps){setCurrentStep(step=>step+1);return;}
    setBusy(true);setError('');
    try{await onComplete(answers);triggerCelebration();}
    catch(err){setError(err instanceof Error?err.message:'La création du compte a échoué.');}
    finally{setBusy(false);}
  };

  const handlePrevious = () => {
    if (currentStep > 1) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
      <div role="dialog" aria-modal="true" aria-label="Questionnaire d’inscription" className="vina-dialog-enter w-full max-w-2xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Top Header */}
        <div className="px-6 py-5 bg-slate-900 text-white border-b border-slate-800">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-sky-300">
              Questionnaire d’inscription VINA
            </span>
            <span className="text-xs font-mono text-slate-400">
              Étape {currentStep} sur {totalSteps}
            </span>
          </div>
          <h2 className="text-xl font-bold text-white">
            Bienvenue {userName || 'sur Vina'}
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">
            Vos réponses seront enregistrées pour personnaliser votre assistant IA. Votre compte sera créé à la dernière étape.
          </p>

          <div className="w-full bg-slate-800 h-1.5 rounded-full mt-4 overflow-hidden">
            <div
              className="h-full bg-blue-500 transition-all duration-300"
              style={{ width: `${(currentStep / totalSteps) * 100}%` }}
            />
          </div>
        </div>

        {/* Question Body */}
        <div className="p-6 flex-1 overflow-y-auto">
          {/* STEP 1: Rôle */}
          {currentStep === 1 && (
            <div className="space-y-3.5">
              <div className="flex items-center gap-2 text-blue-600 dark:text-sky-300 font-bold text-sm">
                <Briefcase className="w-4 h-4" />
                <span>1. Quel est votre rôle principal dans vos projets ?</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-vina-body">
                Permet d’ajuster la granularité des tableaux et les synthèses automatiques.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {[
                  { id: 'Chef de projet / PMO', desc: 'Pilotage opérationnel, arbitrage et plannings' },
                  { id: 'Responsable Suivi & Évaluation (M&E)', desc: 'Indicateurs d’impact, reporting bailleurs et qualité' },
                  { id: 'Directeur des Opérations / Dirigeant', desc: 'Supervision macro, budgets et gouvernance' },
                  { id: 'Lead Technique / Architecte', desc: 'Gestion des CDC techniques et faisabilité' },
                  { id: 'Consultant & Expert Indépendant', desc: 'Missions d’appui méthodologique et audits' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAnswers({ ...answers, role: opt.id })}
                    className={`p-3.5 rounded-xl text-left border transition-all cursor-pointer ${
                      answers.role === opt.id
                        ? 'border-blue-600 dark:border-sky-400 bg-blue-50 dark:bg-blue-950/50 text-slate-900 dark:text-vina-text shadow-xs'
                        : 'border-slate-200 dark:border-vina-border hover:border-slate-300 dark:hover:border-slate-600 text-slate-800 dark:text-vina-body'
                    }`}
                  >
                    <div className="font-semibold text-xs sm:text-sm flex items-center justify-between">
                      <span>{opt.id}</span>
                      {answers.role === opt.id && <CheckCircle2 className="w-4 h-4 text-blue-600 dark:text-sky-400" />}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-vina-body mt-1">{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* STEP 2: Domaine */}
          {currentStep === 2 && (
            <div className="space-y-3.5">
              <div className="flex items-center gap-2 text-blue-600 dark:text-sky-300 font-bold text-sm">
                <Compass className="w-4 h-4" />
                <span>2. Dans quel secteur d’activité vos projets évoluent-ils ?</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-vina-body">
                Vina adaptera les modèles de Cahiers des Charges et Termes de Référence.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {[
                  { id: 'Innovation Numérique & IA', desc: 'Logiciels, plateformes SaaS, data et cloud' },
                  { id: 'Développement International & ONG', desc: 'Impact social, solidarité, environnement' },
                  { id: 'Ingénierie, Logistique & BTP', desc: 'Infrastructures physiques, chantiers' },
                  { id: 'Santé Publique & Médico-social', desc: 'Dispositifs de soins, conformité' },
                  { id: 'Stratégie & Conseil d’Entreprise', desc: 'Transformation organisationnelle' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAnswers({ ...answers, projectDomain: opt.id })}
                    className={`p-3.5 rounded-xl text-left border transition-all cursor-pointer ${
                      answers.projectDomain === opt.id
                        ? 'border-blue-600 dark:border-sky-400 bg-blue-50 dark:bg-blue-950/50 text-slate-900 dark:text-vina-text shadow-xs'
                        : 'border-slate-200 dark:border-vina-border hover:border-slate-300 dark:hover:border-slate-600 text-slate-800 dark:text-vina-body'
                    }`}
                  >
                    <div className="font-semibold text-xs sm:text-sm flex items-center justify-between">
                      <span>{opt.id}</span>
                      {answers.projectDomain === opt.id && <CheckCircle2 className="w-4 h-4 text-blue-600 dark:text-sky-400" />}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-vina-body mt-1">{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* STEP 3: Priorité IA */}
          {currentStep === 3 && (
            <div className="space-y-3.5">
              <div className="flex items-center gap-2 text-blue-600 dark:text-sky-300 font-bold text-sm">
                <Target className="w-4 h-4" />
                <span>3. Quel est votre objectif prioritaire avec Vina IA ?</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-vina-body">
                Activez les raccourcis prédictifs les plus utiles.
              </p>

              <div className="grid grid-cols-1 gap-2.5 pt-1">
                {[
                  {
                    id: 'Automatiser la rédaction des Cahiers des Charges (CDC) et TDR',
                    desc: 'Générer des spécifications rigoureuses, matrices de livrables et critères en 1 clic.',
                  },
                  {
                    id: 'Optimiser le suivi d’avancement et la vélocité Kanban',
                    desc: 'Suivi visuel ergonomique, découpage en sous-tâches et gestion des blocages.',
                  },
                  {
                    id: 'Évaluation d’impact continue & Rapports automatisés',
                    desc: 'Édition instantanée de synthèses de fin de phase pour les comités et bailleurs.',
                  },
                  {
                    id: 'Collaboration synchrone & fluidité de communication',
                    desc: 'Chat d’équipe interactif et intégration continue des jalons de planning.',
                  },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAnswers({ ...answers, priorityGoal: opt.id })}
                    className={`p-3.5 rounded-xl text-left border transition-all cursor-pointer flex items-start gap-3 ${
                      answers.priorityGoal === opt.id
                        ? 'border-blue-600 dark:border-sky-400 bg-blue-50 dark:bg-blue-950/50 text-slate-900 dark:text-vina-text shadow-xs'
                        : 'border-slate-200 dark:border-vina-border hover:border-slate-300 dark:hover:border-slate-600 text-slate-800 dark:text-vina-body'
                    }`}
                  >
                    <div className="flex-1">
                      <div className="font-semibold text-xs sm:text-sm flex items-center justify-between">
                        <span>{opt.id}</span>
                        {answers.priorityGoal === opt.id && <CheckCircle2 className="w-4 h-4 text-blue-600 dark:text-sky-400" />}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-vina-body mt-1">{opt.desc}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* STEP 4: Taille équipe */}
          {currentStep === 4 && (
            <div className="space-y-3.5">
              <div className="flex items-center gap-2 text-blue-600 dark:text-sky-300 font-bold text-sm">
                <Users className="w-4 h-4" />
                <span>4. Quelle est la taille de votre équipe de projet ?</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-vina-body">
                Pour calibrer la structure des notifications et du travail d'équipe.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {[
                  { id: 'Solo (1 personne)', desc: 'Pilotage direct et centralisé' },
                  { id: 'Petite équipe agile (2 à 5 collaborateurs)', desc: 'Coordination directe et forte réactivité' },
                  { id: 'Équipe intermédiaire (6 à 25 collaborateurs)', desc: 'Groupes de travail pluridisciplinaires' },
                  { id: 'Organisation étendue (Plus de 25 collaborateurs)', desc: 'Gouvernance multi-niveaux et comités formels' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAnswers({ ...answers, teamSize: opt.id })}
                    className={`p-3.5 rounded-xl text-left border transition-all cursor-pointer ${
                      answers.teamSize === opt.id
                        ? 'border-blue-600 dark:border-sky-400 bg-blue-50 dark:bg-blue-950/50 text-slate-900 dark:text-vina-text shadow-xs'
                        : 'border-slate-200 dark:border-vina-border hover:border-slate-300 dark:hover:border-slate-600 text-slate-800 dark:text-vina-body'
                    }`}
                  >
                    <div className="font-semibold text-xs sm:text-sm flex items-center justify-between">
                      <span>{opt.id}</span>
                      {answers.teamSize === opt.id && <CheckCircle2 className="w-4 h-4 text-blue-600 dark:text-sky-400" />}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-vina-body mt-1">{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {error&&<p role="alert" className="px-6 py-3 text-xs text-rose-600 dark:text-rose-300">{error}</p>}
        {/* Modal Footer Controls */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-vina-canvas border-t border-slate-200 dark:border-vina-border flex items-center justify-between">
          {currentStep > 1 ? (
            <button
              type="button"
              onClick={handlePrevious}
              disabled={busy}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-vina-body hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Précédent</span>
            </button>
          ) : (
            <div />
          )}

          <button
            type="button"
            onClick={handleNext}
            disabled={busy}
            className="px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-xs transition-colors flex items-center gap-2 cursor-pointer active:scale-[0.98]"
          >
            <span>{busy?'Création du compte…':currentStep === totalSteps ? 'Créer mon compte VINA' : 'Continuer'}</span>
            <ArrowRight className="w-4 h-4 text-amber-300" />
          </button>
        </div>
      </div>
    </div>
  );
};
