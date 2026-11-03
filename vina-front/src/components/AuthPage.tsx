import React, { useState } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Play,
  Pause,
  CheckCircle2,
  TrendingUp,
  FileCheck,
  Loader2,
  AlertCircle
} from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { login, register, fetchCurrentUser } from '../services/vinaApi';
import { User } from '../types';

interface AuthPageProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onLoginSuccess: (user: User) => void;
  invitationToken?: string;
  prefilledEmail?: string;
  onBackToLanding: () => void;
  initialMode?: 'login' | 'register';
}

export const AuthPage: React.FC<AuthPageProps> = ({
  isDark,
  onToggleTheme,
  onLoginSuccess,
  invitationToken,
  prefilledEmail='',
  onBackToLanding,
  initialMode = 'login',
}) => {
  const [isRegisterMode, setIsRegisterMode] = useState<boolean>(initialMode === 'register');
  // Connexion : identifiant = email OU nom d'utilisateur ; Inscription : nom d'utilisateur + email séparés
  const [identifier, setIdentifier] = useState(prefilledEmail);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState(prefilledEmail);
  const [sentEmail,setSentEmail]=useState<string|null>(null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isPlayingVideo, setIsPlayingVideo] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const switchMode = (toRegister: boolean) => {
    setIsRegisterMode(toRegister);
    setSentEmail(null);
    setErrorMessage(null);
    setPassword('');
    setConfirmPassword('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (isRegisterMode && password !== confirmPassword) {
      setErrorMessage('Les deux mots de passe ne correspondent pas.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (isRegisterMode) {
        // Le serveur conserve une demande en attente, sans créer le compte.
        await register({
          nom_utilisateur: username.trim(),
          email: email.trim(),
          motdepasse: password,
          ...(invitationToken?{invitation_token:invitationToken}:{}),
        });
        setSentEmail(email.trim());setPassword('');setConfirmPassword('');
      } else {
        // 1. POST /users/login  2. GET /users/me
        await login(identifier.trim(), password);
        onLoginSuccess(await fetchCurrentUser());
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Une erreur est survenue.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={`vina-screen min-h-screen flex flex-col justify-between transition-colors ${
      isDark ? 'bg-vina-canvas text-slate-100' : 'bg-slate-50 text-slate-900'
    }`}>
      {/* Top micro nav */}
      <header className="vina-topbar px-6 py-4 flex items-center justify-between border-b border-slate-200 dark:border-vina-border">
        <button
          onClick={onBackToLanding}
          className="flex items-center gap-2.5 cursor-pointer group focus-visible:outline-none"
        >
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center font-bold text-white shadow-xs">
            V
          </div>
          <span className="font-bold text-xl tracking-tight text-slate-900 dark:text-vina-text">
            vina
          </span>
          <span className="text-xs text-slate-500 hover:text-slate-800 dark:text-vina-muted dark:hover:text-slate-200 ml-2 hidden sm:inline">
            ← Retour à l’accueil
          </span>
        </button>

        <div className="flex items-center gap-3">
          <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />
        </div>
      </header>

      {/* Main split screen layout */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-8 lg:p-10">
        <div className="w-full max-w-5xl rounded-2xl overflow-hidden border border-slate-200 dark:border-vina-border bg-white dark:bg-vina-surface shadow-xl grid grid-cols-1 lg:grid-cols-12 min-h-[620px]">
          
          {/* LEFT COLUMN: Presentation & Visual Preview */}
          <div className="lg:col-span-7 bg-slate-900 text-white p-6 sm:p-8 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-800">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-blue-900/60 text-sky-300 text-xs font-semibold mb-3">
                <span>Simulation de Projet Vina</span>
              </div>

              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white leading-tight">
                Gestion, Suivi et Évaluation de Projet
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm text-slate-300 leading-relaxed max-w-lg">
                Supervision directe des Termes de Référence (TDR), du Cahier des Charges (CDC) et du flux Kanban.
              </p>
            </div>

            {/* Video / Interactive Visual Mockup */}
            <div className="my-5 rounded-xl overflow-hidden border border-slate-700 bg-[#091428] shadow-md">
              {/* Header */}
              <div className="px-3.5 py-2 bg-[#060e1d] border-b border-slate-800 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  <span className="font-mono text-slate-300 text-[11px]">DÉMO EN DIRECT // VINA ENGINE</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPlayingVideo(!isPlayingVideo)}
                  className="p-1 rounded hover:bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
                  title={isPlayingVideo ? 'Pause' : 'Lecture'}
                >
                  {isPlayingVideo ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                </button>
              </div>

              {/* Inside Content */}
              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-blue-950/70 border border-blue-800 text-xs">
                  <div className="flex items-center gap-2.5">
                    <FileCheck className="w-4 h-4 text-sky-400" />
                    <div>
                      <div className="font-bold text-white">Phase 1 : Documentation & Cadrage</div>
                      <div className="text-[10px] text-slate-300">CDC & TDR validés à 75%</div>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-amber-400">75%</span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                    <div className="font-semibold text-slate-300 mb-1 flex justify-between">
                      <span>À faire</span>
                      <span className="text-[10px] text-slate-400">1</span>
                    </div>
                    <div className="p-2 rounded bg-slate-800 text-[10px]">
                      <div className="font-semibold text-white">Création du CDC</div>
                      <div className="text-slate-300 mt-1">2 sous-tâches</div>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-lg bg-slate-900 border border-amber-900/40">
                    <div className="font-semibold text-amber-400 mb-1 flex justify-between">
                      <span>En cours</span>
                      <span className="text-[10px] text-amber-400">1</span>
                    </div>
                    <div className="p-2 rounded bg-slate-800 border border-amber-500/30 text-[10px]">
                      <div className="font-semibold text-amber-300">Création des TDR</div>
                      <div className="text-slate-300 mt-1">Enquête active</div>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-lg bg-slate-900 border border-emerald-900/40">
                    <div className="font-semibold text-emerald-400 mb-1 flex justify-between">
                      <span>Terminé</span>
                      <span className="text-[10px] text-emerald-400">2</span>
                    </div>
                    <div className="p-2 rounded bg-slate-800 text-[10px]">
                      <div className="font-semibold text-slate-300 line-through">Audit initial</div>
                      <div className="text-emerald-400 mt-1">Archivé</div>
                    </div>
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-amber-400" />
                    <span>Santé du projet : <strong>92% (Excellente)</strong></span>
                  </div>
                  <span className="text-[10px] text-slate-400">IA active</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-4 text-xs text-slate-300">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-amber-400" />
                <span>Balancement physique fluide</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-amber-400" />
                <span>Questionnaire de cadrage</span>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Classic, Ergonomic Form */}
          <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-center">
            <div className="mb-5">
              <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-vina-text">
                {isRegisterMode ? 'Créer un compte Vina' : 'Connexion à votre espace'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-vina-body mt-1">
                {isRegisterMode
                  ? 'Rejoignez la plateforme et configurez vos premiers projets.'
                  : 'Saisissez vos identifiants pour continuer.'}
              </p>
            </div>

            {/* Email & Password Form */}
            {sentEmail?<div role="status" className="rounded-2xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/30 p-5 space-y-4"><CheckCircle2 className="text-blue-600 dark:text-vina-link" size={28}/><h3 className="text-lg font-semibold">Vérifiez votre boîte mail</h3><p className="text-sm leading-6">Un lien d’inscription a été envoyé à <strong>{sentEmail}</strong>. Vous pouvez fermer VINA et l’ouvrir depuis cet e-mail.</p><p className="text-xs leading-5 text-slate-500 dark:text-vina-muted">Votre compte sera créé après vérification du lien et validation du questionnaire. Consultez aussi vos courriers indésirables.</p><div className="flex flex-wrap gap-3 text-xs"><button type="button" className="text-blue-600 dark:text-vina-link font-semibold" onClick={()=>setSentEmail(null)}>Demander un autre lien</button><button type="button" className="text-slate-500 dark:text-vina-muted" onClick={()=>switchMode(false)}>Revenir à la connexion</button></div></div>:<form onSubmit={handleSubmit} className="space-y-3.5">
              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-2.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-800 text-xs text-red-700 dark:text-red-300"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-px" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {isRegisterMode ? (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-800 dark:text-vina-body mb-1">Nom d’utilisateur</label>
                    <input
                      type="text"
                      required
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="votre_nom_utilisateur"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-canvas/80 text-slate-900 dark:text-vina-text text-xs sm:text-sm focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-800 dark:text-vina-body mb-1">Adresse email</label>
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      readOnly={!!prefilledEmail}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nom@organisation.fr"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-canvas/80 text-slate-900 dark:text-vina-text text-xs sm:text-sm focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-800 dark:text-vina-body mb-1">Nom d’utilisateur ou adresse email</label>
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={identifier}
                    readOnly={!!prefilledEmail}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="nom@organisation.fr"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-canvas/80 text-slate-900 dark:text-vina-text text-xs sm:text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-800 dark:text-vina-body mb-1">Mot de passe</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={isRegisterMode ? 6 : undefined}
                    autoComplete={isRegisterMode ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full px-3 py-2 pr-10 rounded-xl border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-canvas/80 text-slate-900 dark:text-vina-text text-xs sm:text-sm focus:border-blue-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {isRegisterMode && (
                <div>
                  <label className="block text-xs font-semibold text-slate-800 dark:text-vina-body mb-1">Confirmer le mot de passe</label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-canvas/80 text-slate-900 dark:text-vina-text text-xs sm:text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full mt-2 py-2.5 px-4 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
              >
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <span>{isRegisterMode ? 'Recevoir le lien d’inscription' : 'Se connecter à Vina'}</span>
                    <ArrowRight className="w-4 h-4 text-amber-300" />
                  </>
                )}
              </button>
            </form>}

            {/* Bottom Switcher */}
            <div className="mt-5 pt-3 border-t border-slate-200 dark:border-vina-border text-center">
              {isRegisterMode ? (
                <p className="text-xs text-slate-600 dark:text-vina-muted">
                  Vous possédez déjà un compte ?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode(false)}
                    className="font-bold text-blue-600 dark:text-sky-400 hover:underline cursor-pointer"
                  >
                    Se connecter
                  </button>
                </p>
              ) : (
                <p className="text-xs text-slate-600 dark:text-vina-muted">
                  Nouveau sur la plateforme ?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode(true)}
                    className="font-bold text-blue-600 dark:text-sky-400 hover:underline cursor-pointer"
                  >
                    Créer un nouveau compte
                  </button>
                </p>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="px-6 py-3.5 text-center text-xs text-slate-500 dark:text-vina-muted border-t border-slate-200 dark:border-vina-border">
        © 2026 Vina — Système de Gestion, Suivi & Évaluation de Projet.
      </footer>
    </div>
  );
};
