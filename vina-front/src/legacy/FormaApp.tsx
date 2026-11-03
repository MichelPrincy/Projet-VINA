/**
 * FORMA-IA Frontend Application
 * Communique avec le backend REST défini par VITE_API_URL (voir .env).
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Sidebar } from '../components/Sidebar';
import { Header } from '../components/Header';
import { AuthPage } from './FormaAuthPage';
import { LandingPage } from '../components/landing/LandingPage';
import { ViewRouter } from '../components/views/ViewRouter';
import { ModalManager } from '../components/modals/ModalManager';

import {
  MenuSection,
  UserRole,
  ROLE_LABELS,
  ApiConfig,
  AuthUser,
  KPIStats,
  DomainOpportunity,
  FacturationStatut,
  ActiviteRecente,
  Session,
  OpportuniteCRM,
  Formateur,
  PresenceRecord,
  DevisFacture,
  VeilleMarche,
  EvaluationFormateur
} from '../types';

import { apiService, tokenStore, ApiError } from '../services/api';
import { veilleCache } from '../services/veilleCache';
import { IS_API_CONFIGURED } from '../config/env';

const EMPTY_KPIS: KPIStats = {
  sessionsRealisees: 0,
  participantsFormes: 0,
  tauxPresenceMoyen: 0,
  opportunitesDetectees: 0
};

const errorMessage = (err: unknown): string =>
  err instanceof ApiError || err instanceof Error ? err.message : 'Une erreur est survenue.';

export default function App() {
  // Auth : l'utilisateur est toujours relu depuis le backend (GET /auth/me), jamais stocké en local.
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [isCheckingSession, setIsCheckingSession] = useState<boolean>(() => tokenStore.get() !== null);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');

  // Page d'accueil publique : visible tant que l'utilisateur n'a pas demandé l'écran de connexion
  const [showAuthPage, setShowAuthPage] = useState<boolean>(false);

  // Navigation
  const [currentSection, setCurrentSection] = useState<MenuSection>('tableau_de_bord');
  const currentRole: UserRole = authUser?.role ?? 'Dir.';

  // API Config State
  const [apiConfig, setApiConfig] = useState<ApiConfig>(apiService.getConfig());
  const [isApiModalOpen, setIsApiModalOpen] = useState<boolean>(false);

  // Data States
  const [kpis, setKpis] = useState<KPIStats>(EMPTY_KPIS);
  const [domainOpportunities, setDomainOpportunities] = useState<DomainOpportunity[]>([]);
  const [facturationStatuts, setFacturationStatuts] = useState<FacturationStatut[]>([]);
  const [activites, setActivites] = useState<ActiviteRecente[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [opportunites, setOpportunites] = useState<OpportuniteCRM[]>([]);
  const [formateurs, setFormateurs] = useState<Formateur[]>([]);
  const [presences, setPresences] = useState<PresenceRecord[]>([]);
  const [factures, setFactures] = useState<DevisFacture[]>([]);
  const [veilles, setVeilles] = useState<VeilleMarche[]>([]);
  const [dashboardLoading, setDashboardLoading] = useState<boolean>(false);
  const [dashboardNotice, setDashboardNotice] = useState<string | null>(null);

  // Modals state
  const [isNewOppModalOpen, setIsNewOppModalOpen] = useState<boolean>(false);
  const [isNewSessionModalOpen, setIsNewSessionModalOpen] = useState<boolean>(false);
  const [isNewInvoiceModalOpen, setIsNewInvoiceModalOpen] = useState<boolean>(false);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  }, []);

  const resetData = useCallback(() => {
    setKpis(EMPTY_KPIS);
    setDomainOpportunities([]);
    setFacturationStatuts([]);
    setActivites([]);
    setSessions([]);
    setOpportunites([]);
    setFormateurs([]);
    setPresences([]);
    setFactures([]);
    setVeilles([]);
    setDashboardNotice(null);
  }, []);

  // Fin de session locale (déconnexion, jeton expiré...)
  const endSession = useCallback(() => {
    veilleCache.clear();
    setAuthUser(null);
    setShowAuthPage(false);
    setCurrentSection('tableau_de_bord');
    resetData();
  }, [resetData]);

  const handleOpenAuthModal = async (mode: 'login' | 'register' = 'login') => {
    setAuthModalMode(mode);
    if (authUser) {
      // « Changer de compte » : on révoque d'abord la session en cours
      await apiService.logout();
      endSession();
    }
    setShowAuthPage(true);
  };

  const handleLoginSuccess = (user: AuthUser) => {
    setAuthUser(user);
    setShowAuthPage(false);
    setCurrentSection('tableau_de_bord');
    showToast(`Bienvenue ${user.nom} (${ROLE_LABELS[user.role]}) !`);
  };

  const handleLogout = async () => {
    await apiService.logout();
    endSession();
    showToast('Déconnexion effectuée avec succès.');
  };

  // Suivi de l'état de connexion à l'API + vérification initiale
  useEffect(() => {
    const unsubscribe = apiService.subscribe((cfg) => {
      setApiConfig(cfg);
    });
    if (IS_API_CONFIGURED) {
      apiService.checkHealth();
    }
    return () => unsubscribe();
  }, []);

  // Jeton rejeté par le backend (expiré, révoqué, invalide) -> retour à l'accueil
  useEffect(() => {
    const unsubscribe = apiService.onUnauthorized(() => {
      tokenStore.clear();
      endSession();
      showToast('Votre session a expiré. Veuillez vous reconnecter.');
    });
    return () => unsubscribe();
  }, [endSession, showToast]);

  // Restauration de la session au chargement : on interroge GET /auth/me
  useEffect(() => {
    // Nettoyage des anciennes clés de la version « démo »
    try {
      localStorage.removeItem('forma_ia_auth_user');
      localStorage.removeItem('forma_ia_api_url');
    } catch {
      /* stockage indisponible */
    }

    if (!IS_API_CONFIGURED || !tokenStore.get()) {
      setIsCheckingSession(false);
      return;
    }

    let cancelled = false;
    apiService
      .fetchCurrentUser()
      .then((user) => {
        if (!cancelled) setAuthUser(user);
      })
      .catch((err) => {
        // 401 : déjà géré par onUnauthorized. Autre erreur (serveur injoignable...) : on informe.
        if (!cancelled && !(err instanceof ApiError && err.status === 401)) {
          showToast(errorMessage(err));
        }
      })
      .finally(() => {
        if (!cancelled) setIsCheckingSession(false);
      });

    return () => {
      cancelled = true;
    };
  }, [showToast]);

  // Chargement des données depuis l'API (uniquement une fois connecté).
  // Un échec sur une ressource laisse simplement son état vide.
  const userRole = authUser?.role;

  const loadDashboard = useCallback(async (role: UserRole) => {
    setDashboardLoading(true);
    try {
      const data = await apiService.getDashboard(role);
      setKpis(data.kpis);
      setDomainOpportunities(data.domainOpportunities);
      setFacturationStatuts(data.facturationStatuts);
      setActivites(data.activites);
      setDashboardNotice(
        data.partial
          ? "Certaines données n'ont pas pu être chargées : les indicateurs affichés peuvent être incomplets."
          : null
      );
    } catch (err) {
      setDashboardNotice(`Impossible de charger le tableau de bord : ${errorMessage(err)}`);
    } finally {
      setDashboardLoading(false);
    }
  }, []);

  const loadAllData = useCallback(async () => {
    // Le tableau de bord se charge en parallèle des autres ressources
    const dashboardPromise = userRole ? loadDashboard(userRole) : Promise.resolve();

    const [sessR, oppR, trainR, presR, facR, veilleR] =
      await Promise.allSettled([
        apiService.getSessions(),
        apiService.getOpportunites(),
        apiService.getFormateurs(),
        apiService.getPresences(),
        apiService.getFactures(),
        apiService.getVeilles()
      ]);

    if (sessR.status === 'fulfilled') setSessions(sessR.value);
    if (oppR.status === 'fulfilled') setOpportunites(oppR.value);
    if (trainR.status === 'fulfilled') setFormateurs(trainR.value);
    if (presR.status === 'fulfilled') setPresences(presR.value);
    if (facR.status === 'fulfilled') setFactures(facR.value);
    if (veilleR.status === 'fulfilled') setVeilles(veilleR.value);

    await dashboardPromise;
  }, [userRole, loadDashboard]);

  useEffect(() => {
    if (authUser) {
      loadAllData();
    }
  }, [authUser, loadAllData]);

  const actor = authUser?.nom ?? 'Utilisateur';

  // Form submission handlers via REST API
  const handleCreateOpportunity = async (oppData: Partial<OpportuniteCRM>) => {
    try {
      const newOpp = await apiService.createOpportunite(oppData);
      setOpportunites((prev) => [newOpp, ...prev]);
      setKpis((prev) => ({
        ...prev,
        opportunitesDetectees: prev.opportunitesDetectees + 1
      }));

      const newAct: ActiviteRecente = {
        id: `act-${Date.now()}`,
        titre: `Nouvelle opportunité : ${newOpp.entreprise}`,
        description: `Créée pour le domaine ${newOpp.domaineIA} - Budget estimé : ${newOpp.montantEstime.toLocaleString()} Ar`,
        horodateur: "À l'instant",
        type: 'opportunite',
        statutTag: 'Nouveau',
        utilisateur: actor
      };
      setActivites((prev) => [newAct, ...prev]);
      showToast(`Opportunité pour ${newOpp.entreprise} enregistrée !`);
    } catch (err) {
      showToast(`Échec de l'enregistrement de l'opportunité : ${errorMessage(err)}`);
    }
  };

  const handleCreateSession = async (sessData: Partial<Session>) => {
    try {
      const newSess = await apiService.createSession(sessData);
      setSessions((prev) => [newSess, ...prev]);
      setKpis((prev) => ({
        ...prev,
        sessionsRealisees: prev.sessionsRealisees + 1
      }));

      const newAct: ActiviteRecente = {
        id: `act-${Date.now()}`,
        titre: `Nouvelle session créée : ${newSess.intitule}`,
        description: `Format ${newSess.lieu} - Formateur : ${newSess.formateur}`,
        horodateur: "À l'instant",
        type: 'session',
        statutTag: 'Planifiée',
        utilisateur: actor
      };
      setActivites((prev) => [newAct, ...prev]);
      showToast(`Session "${newSess.intitule}" créée avec succès !`);
    } catch (err) {
      showToast(`Échec de la création de la session : ${errorMessage(err)}`);
    }
  };

  const handleCreateInvoice = async (facData: Partial<DevisFacture>) => {
    try {
      const newFac = await apiService.createFacture(facData);
      setFactures((prev) => [newFac, ...prev]);

      const newAct: ActiviteRecente = {
        id: `act-${Date.now()}`,
        titre: `${newFac.type} ${newFac.numero} émis`,
        description: `Client : ${newFac.client} - Montant : ${newFac.montantTTC.toLocaleString()} Ar TTC`,
        horodateur: "À l'instant",
        type: 'facture',
        statutTag: newFac.statut,
        utilisateur: actor
      };
      setActivites((prev) => [newAct, ...prev]);
      showToast(`${newFac.type} ${newFac.numero} généré (${newFac.montantTTC.toLocaleString()} Ar TTC) !`);
    } catch (err) {
      showToast(`Échec de l'émission du document : ${errorMessage(err)}`);
    }
  };

  const handleAddFormateur = (newFormateur: Formateur) => {
    setFormateurs((prev) => [newFormateur, ...prev]);
    const newAct: ActiviteRecente = {
      id: `act-${Date.now()}`,
      titre: `Nouveau formateur ajouté`,
      description: `${newFormateur.nom} - ${newFormateur.specialites.join(', ')}`,
      horodateur: "À l'instant",
      type: 'session',
      statutTag: newFormateur.statut,
      utilisateur: actor
    };
    setActivites((prev) => [newAct, ...prev]);
    showToast(`Formateur "${newFormateur.nom}" ajouté avec succès !`);
  };

  const handleAddEvaluation = (newEval: EvaluationFormateur) => {
    setFormateurs((prev) =>
      prev.map((f) => {
        if (f.id === newEval.formateurId) {
          const currentEvals = f.evaluations || [];
          const updatedEvals = [newEval, ...currentEvals];
          const newAvgSatisfaction = Number(
            (updatedEvals.reduce((acc, e) => acc + e.noteMoyenne, 0) / updatedEvals.length).toFixed(2)
          );
          return {
            ...f,
            tauxSatisfaction: newAvgSatisfaction,
            evaluations: updatedEvals
          };
        }
        return f;
      })
    );
    showToast(`Évaluation ajoutée avec succès (${newEval.noteMoyenne}/5) !`);
  };

  // Variable VITE_API_URL absente : on ne devine pas l'adresse du backend
  if (!IS_API_CONFIGURED) {
    return (
      <div className="min-h-screen bg-[#11162A] flex items-center justify-center p-6 font-sans">
        <div className="bg-white rounded-2xl max-w-lg w-full p-8 shadow-2xl border border-slate-100">
          <h1 className="text-xl font-extrabold text-[#11162A] mb-2">Configuration manquante</h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            L'adresse du backend n'est pas définie. Créez un fichier <code className="bg-slate-100 px-1.5 py-0.5 rounded font-mono text-xs">.env</code> à la
            racine du projet (modèle : <code className="bg-slate-100 px-1.5 py-0.5 rounded font-mono text-xs">.env.example</code>) avec :
          </p>
          <pre className="mt-3 p-3 bg-slate-900 text-emerald-300 rounded-xl text-xs font-mono overflow-x-auto">VITE_API_URL=http://127.0.0.1:8000</pre>
          <p className="text-xs text-slate-500 mt-3">Puis redémarrez le serveur de développement.</p>
        </div>
      </div>
    );
  }

  // Vérification de la session en cours (évite un flash de la page d'accueil)
  if (isCheckingSession) {
    return (
      <div className="min-h-screen bg-[#11162A] flex items-center justify-center font-sans">
        <div className="flex items-center gap-3 text-slate-200 text-sm font-semibold">
          <span className="w-3 h-3 rounded-full bg-[#1B8F6E] animate-ping"></span>
          Vérification de la session…
        </div>
      </div>
    );
  }

  if (!authUser) {
    if (!showAuthPage) {
      return <LandingPage onLogin={() => handleOpenAuthModal('login')} />;
    }
    return (
      <AuthPage
        onLoginSuccess={handleLoginSuccess}
        initialMode={authModalMode}
        onBackToHome={() => setShowAuthPage(false)}
      />
    );
  }

  return (
    <div className="flex min-h-screen bg-[#F4F5F3] font-sans text-slate-800 antialiased selection:bg-[#1B8F6E] selection:text-white">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-4 right-4 z-50 bg-[#11162A] text-white px-4 py-3 rounded-xl shadow-2xl border border-[#1B8F6E] flex items-center gap-3 animate-in fade-in slide-in-from-top-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#1B8F6E] animate-ping"></span>
          <span className="text-xs font-semibold">{toastMessage}</span>
        </div>
      )}

      {/* Sidebar Menu Lateral */}
      <Sidebar
        currentSection={currentSection}
        onSelectSection={setCurrentSection}
        currentRole={currentRole}
        apiConfig={apiConfig}
        onOpenApiModal={() => setIsApiModalOpen(true)}
        authUser={authUser}
        onOpenAuthModal={handleOpenAuthModal}
        onLogout={handleLogout}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <Header
          currentRole={currentRole}
          apiConfig={apiConfig}
          authUser={authUser}
          onOpenAuthModal={handleOpenAuthModal}
          onLogout={handleLogout}
          onOpenApiModal={() => setIsApiModalOpen(true)}
          onQuickNewOpportunity={() => setIsNewOppModalOpen(true)}
          onQuickNewSession={() => setIsNewSessionModalOpen(true)}
          onQuickNewInvoice={() => setIsNewInvoiceModalOpen(true)}
        />

        <main className="flex-1 p-6 lg:p-8 max-w-7xl w-full mx-auto overflow-y-auto">
          <ViewRouter
            currentSection={currentSection}
            currentRole={currentRole}
            kpis={kpis}
            domainOpportunities={domainOpportunities}
            facturationStatuts={facturationStatuts}
            activites={activites}
            veilles={veilles}
            opportunites={opportunites}
            formateurs={formateurs}
            sessions={sessions}
            presences={presences}
            factures={factures}
            onRefreshData={loadAllData}
            dashboardLoading={dashboardLoading}
            dashboardNotice={dashboardNotice}
            onNavigateTo={setCurrentSection}
            onOpenNewOpportunity={() => setIsNewOppModalOpen(true)}
            onOpenNewSession={() => setIsNewSessionModalOpen(true)}
            onOpenNewInvoice={() => setIsNewInvoiceModalOpen(true)}
            onAddFormateur={handleAddFormateur}
            onAddEvaluation={handleAddEvaluation}
          />
        </main>
      </div>

      {/* Global Modals Manager */}
      <ModalManager
        apiConfig={apiConfig}
        isApiModalOpen={isApiModalOpen}
        onCloseApiModal={() => setIsApiModalOpen(false)}
        isNewOppModalOpen={isNewOppModalOpen}
        onCloseNewOppModal={() => setIsNewOppModalOpen(false)}
        onCreateOpportunity={handleCreateOpportunity}
        isNewSessionModalOpen={isNewSessionModalOpen}
        onCloseNewSessionModal={() => setIsNewSessionModalOpen(false)}
        onCreateSession={handleCreateSession}
        isNewInvoiceModalOpen={isNewInvoiceModalOpen}
        onCloseNewInvoiceModal={() => setIsNewInvoiceModalOpen(false)}
        onCreateInvoice={handleCreateInvoice}
      />
    </div>
  );
}
