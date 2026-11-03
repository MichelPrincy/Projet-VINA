import {projectAccess} from "../../utils/projectAccess";
import React, { useState, useRef, useEffect } from 'react';
import {
  MessageSquare,
  Calendar,
  Send,
  Plus,
  Clock,
  X,
  Trash2,
  Bot,
  Sparkles,
} from 'lucide-react';
import {
  Project,
  User,
  PlanningMilestone,
  MilestoneStatus,
  DeliverableStatus,
  ChatMessage,
  ChatChannel,
} from '../../types';
import { NewMilestoneInput } from '../../services/milestones';
import { CHAT_CHANNELS } from '../../services/chat';
import { parseServerDate } from '../../services/vinaApi';
import { ChatStatus } from '../../hooks/useProjectChat';
import { useToast } from '../ToastProvider';

// Heure du message (avec la date s'il n'est pas d'aujourd'hui)
const formatChatTime = (iso: string): string => {
  const date = parseServerDate(iso);
  if (Number.isNaN(date.getTime())) return '';
  const time = date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  if (date.toDateString() === new Date().toDateString()) return time;
  return `${date.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })} ${time}`;
};

interface WorkspaceSidebarProps {
  assistantActive: boolean;
  onOpenAssistant: () => void;
  onLeaveAssistant: () => void;
  project: Project;
  currentUser: User;
  mobileLeftSidebarOpen: boolean;
  setMobileLeftSidebarOpen: (open: boolean) => void;
  chatMessages: ChatMessage[];
  chatStatus: ChatStatus;
  chatError: string | null;
  onSendChatMessage: (text: string, channel: ChatChannel) => boolean;
  onAddMilestone: (input: NewMilestoneInput) => Promise<void>;
  onSetMilestoneStatus: (milestoneId: string, status: MilestoneStatus) => void;
  onDeleteMilestone: (milestoneId: string) => Promise<void>;
  onAddDeliverable: (milestoneId: string, title: string) => Promise<void>;
  onSetDeliverableStatus: (milestoneId: string, deliverableId: string, status: DeliverableStatus) => void;
  onDeleteDeliverable: (milestoneId: string, deliverableId: string) => Promise<void>;
  getPhaseName: (phaseId: string) => string;
}

export const WorkspaceSidebar: React.FC<WorkspaceSidebarProps> = ({
  assistantActive,
  onOpenAssistant,
  onLeaveAssistant,
  project,
  currentUser,
  mobileLeftSidebarOpen,
  setMobileLeftSidebarOpen,
  chatMessages,
  chatStatus,
  chatError,
  onSendChatMessage,
  onAddMilestone,
  onSetMilestoneStatus,
  onDeleteMilestone,
  onAddDeliverable,
  onSetDeliverableStatus,
  onDeleteDeliverable,
  getPhaseName,
}) => {
  const { confirm } = useToast();
  const [leftSidebarTab, setLeftSidebarTab] = useState<'chat' | 'planning'>('chat');
  const [chatInput, setChatInput] = useState('');
  const [activeChannel, setActiveChannel] = useState<ChatChannel>('general');
  const [sendError, setSendError] = useState<string | null>(null);
  const chatMessagesEndRef = useRef<HTMLDivElement>(null);

  // New milestone state
  const [showAddMilestone, setShowAddMilestone] = useState(false);
  const [newMilestoneTitle, setNewMilestoneTitle] = useState('');
  const [newMilestoneDate, setNewMilestoneDate] = useState(''); // YYYY-MM-DD
  const [newMilestonePhaseId, setNewMilestonePhaseId] = useState('');
  const [isCreatingMilestone, setIsCreatingMilestone] = useState(false);
  const [milestoneError, setMilestoneError] = useState<string | null>(null);

  // Saisie d'un nouveau livrable, par jalon
  const [deliverableInputs, setDeliverableInputs] = useState<Record<string, string>>({});
  const [deliverableErrors, setDeliverableErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    chatMessagesEndRef.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
  }, [chatMessages, activeChannel, leftSidebarTab]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    if (onSendChatMessage(chatInput.trim(), activeChannel)) {
      setChatInput('');
      setSendError(null);
    } else {
      setSendError('Connexion au chat indisponible : le message n’a pas été envoyé.');
    }
  };

  const channelMessages = chatMessages.filter((msg) => msg.channel === activeChannel);
  const statusLabel: Record<ChatStatus, string> = {
    open: 'Connecté en temps réel',
    connecting: 'Connexion…',
    reconnecting: 'Connexion perdue, reconnexion…',
    denied: chatError ?? 'Accès au chat refusé',
  };
  const statusDot: Record<ChatStatus, string> = {
    open: 'bg-emerald-500',
    connecting: 'bg-amber-400',
    reconnecting: 'bg-amber-400',
    denied: 'bg-red-500',
  };

  const handleCreateMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    const phaseId = newMilestonePhaseId || project.phases[0]?.id || '';
    if (!newMilestoneTitle.trim() || !phaseId || isCreatingMilestone) return;

    setMilestoneError(null);
    setIsCreatingMilestone(true);
    try {
      await onAddMilestone({ title: newMilestoneTitle.trim(), date: newMilestoneDate, phaseId });
      setNewMilestoneTitle('');
      setNewMilestoneDate('');
      setShowAddMilestone(false);
    } catch (err) {
      setMilestoneError(err instanceof Error ? err.message : 'La création du jalon a échoué.');
    } finally {
      setIsCreatingMilestone(false);
    }
  };

  const handleAddDeliverable = async (e: React.FormEvent, milestoneId: string) => {
    e.preventDefault();
    const title = (deliverableInputs[milestoneId] || '').trim();
    if (!title) return;
    setDeliverableErrors((prev) => ({ ...prev, [milestoneId]: '' }));
    try {
      await onAddDeliverable(milestoneId, title);
      setDeliverableInputs((prev) => ({ ...prev, [milestoneId]: '' }));
    } catch (err) {
      setDeliverableErrors((prev) => ({
        ...prev,
        [milestoneId]: err instanceof Error ? err.message : 'L’ajout du livrable a échoué.',
      }));
    }
  };

  const confirmDeleteMilestone = async (ms: PlanningMilestone) => {
    const ok = await confirm({
      message: `Supprimer le jalon « ${ms.title} » et ses livrables ?`,
      confirmLabel: 'Supprimer',
      danger: true,
    });
    if (ok) onDeleteMilestone(ms.id);
  };

  return (
    <>
      {/* Mobile backdrop */}
      {mobileLeftSidebarOpen && (
        <div
          onClick={() => setMobileLeftSidebarOpen(false)}
          className="md:hidden fixed inset-0 bg-black/50 z-40 backdrop-blur-xs"
        />
      )}

      {/* Le chat se fixe sur le côté gauche (aucun scroll global) */}
      {/* Le chat se fixe sur le côté gauche (aucun scroll global) */}
      <aside
        className={`vina-sidebar w-80 sm:w-84 md:w-88 lg:w-92 shrink-0 border-r border-slate-200 dark:border-vina-border bg-white dark:bg-vina-canvas flex flex-col justify-between h-full max-h-full overflow-hidden select-none z-30 transition-all duration-150 ${
          mobileLeftSidebarOpen
            ? 'fixed inset-y-0 left-0 top-[52px] z-50 shadow-2xl flex bg-white dark:bg-vina-canvas'
            : 'hidden md:flex'
        }`}
      >
        {/* Top Tabs Switcher */}
        <div className="p-3 border-b border-slate-200 dark:border-vina-border flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-1">
            <button
              onClick={() => {setLeftSidebarTab('chat');if(assistantActive)onLeaveAssistant();}}
              className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                !assistantActive && leftSidebarTab === 'chat'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-vina-surface text-slate-700 dark:text-vina-body hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Équipe</span>
            </button>
            <button type="button" onClick={()=>{onOpenAssistant();setMobileLeftSidebarOpen(false);}} aria-pressed={assistantActive} className={`flex-1 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 ${assistantActive?'bg-blue-600 text-white shadow-xs':'bg-slate-100 dark:bg-vina-surface text-slate-700 dark:text-vina-body hover:bg-blue-50 dark:hover:bg-vina-raised'}`}><Bot size={14}/><span>VINA IA</span></button>
            <button
              onClick={() => {setLeftSidebarTab('planning');if(assistantActive)onLeaveAssistant();}}
              className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                !assistantActive && leftSidebarTab === 'planning'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-vina-surface text-slate-700 dark:text-vina-body hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 text-amber-500" />
              <span>Planning</span>
            </button>
          </div>
          {mobileLeftSidebarOpen && (
            <button
              onClick={() => setMobileLeftSidebarOpen(false)}
              className="md:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {assistantActive&&<div className="flex-1 overflow-y-auto p-4 space-y-5 select-text"><div className="rounded-2xl border border-blue-200 dark:border-blue-800/50 bg-blue-50 dark:bg-blue-950/25 p-4"><div className="flex gap-2 items-center text-blue-600 dark:text-vina-link"><Sparkles size={17}/><h3 className="font-semibold text-sm">Votre assistant projet</h3></div><p className="text-xs leading-6 text-slate-600 dark:text-vina-muted mt-3">Discutez avec VINA IA dans la conversation. Posez vos questions, affinez les propositions et appliquez les actions après vérification.</p></div><section className="space-y-3"><h4 className="text-[10px] uppercase tracking-wider font-semibold text-slate-500 dark:text-vina-muted">Contexte de la discussion</h4><p className="font-semibold text-sm">{project.title}</p><dl className="space-y-2 text-xs text-slate-500 dark:text-vina-muted"><div className="flex justify-between"><dt>Phases</dt><dd className="font-semibold text-slate-700 dark:text-vina-body">{project.phases.length}</dd></div><div className="flex justify-between"><dt>Tâches</dt><dd className="font-semibold text-slate-700 dark:text-vina-body">{project.tasks.length}</dd></div><div className="flex justify-between"><dt>Risques</dt><dd className="font-semibold text-slate-700 dark:text-vina-body">{project.risks.length}</dd></div></dl></section><p className="text-[11px] leading-5 text-slate-500 dark:text-vina-muted border-t border-slate-200 dark:border-vina-border pt-4">Les discussions IA sont conservées dans l’historique du projet. Le chat de l’équipe reste accessible dans l’onglet Équipe.</p><button className="text-xs font-semibold text-blue-600 dark:text-vina-link" onClick={onLeaveAssistant}>Revenir au Kanban →</button></div>}

        {/* TAB 1: TEAM CHAT CONTENT (temps réel) */}
        {!assistantActive && leftSidebarTab === 'chat' && (
          <div className="flex-1 flex flex-col justify-between overflow-hidden">
            {/* Canaux + état de la connexion */}
            <div className="px-3 pt-3 pb-2 border-b border-slate-200 dark:border-vina-border space-y-2">
              <div className="flex gap-1">
                {CHAT_CHANNELS.map((channel) => (
                  <button
                    key={channel.id}
                    type="button"
                    onClick={() => setActiveChannel(channel.id)}
                    className={`flex-1 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                      activeChannel === channel.id
                        ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-sky-300'
                        : 'text-slate-500 dark:text-vina-muted hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {channel.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-vina-muted">
                <span className={`w-2 h-2 rounded-full ${statusDot[chatStatus]}`} />
                <span>{statusLabel[chatStatus]}</span>
              </div>
            </div>

            <div className="flex-1 p-3.5 overflow-y-auto space-y-3">
              {channelMessages.length === 0 && (
                <p className="text-center text-[11px] text-slate-500 dark:text-vina-muted">
                  Aucun message dans ce canal.
                </p>
              )}

              {channelMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex gap-2 ${
                    msg.sender.id === currentUser.id ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {msg.sender.id !== currentUser.id && (
                    <div className="w-6 h-6 rounded-full bg-blue-700 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                      {msg.sender.initials || '?'}
                    </div>
                  )}

                  <div
                    className={`max-w-[85%] rounded-xl p-2.5 text-xs leading-relaxed shadow-xs ${
                      msg.sender.id === currentUser.id
                        ? 'bg-blue-600 text-white rounded-br-xs'
                        : 'bg-slate-100 dark:bg-vina-surface border border-slate-200 dark:border-vina-border text-slate-900 dark:text-vina-text rounded-bl-xs'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-0.5 text-[10px] opacity-80">
                      <span className="font-semibold">{msg.sender.name}</span>
                      <span>{formatChatTime(msg.timestamp)}</span>
                    </div>
                    <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                  </div>
                </div>
              ))}
              <div ref={chatMessagesEndRef} />
            </div>

            {/* Chat Input */}
            <div className="p-3 border-t border-slate-200 dark:border-vina-border bg-slate-50 dark:bg-vina-canvas">
              {(sendError || (chatError && chatStatus !== 'denied')) && (
                <div role="alert" className="mb-2 text-[11px] text-red-600 dark:text-red-400">
                  {sendError ?? chatError}
                </div>
              )}
              <form onSubmit={handleSend} className="flex items-center gap-2" hidden={!projectAccess(project).chat}>
                <input
                  type="text"
                  maxLength={2000}
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  disabled={chatStatus === 'denied'}
                  placeholder={
                    chatStatus === 'open' ? 'Écrire à l’équipe...' : 'En attente de connexion...'
                  }
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-surface text-slate-900 dark:text-vina-text text-xs focus:outline-none focus:border-blue-600 disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={chatStatus !== 'open'}
                  className="p-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          </div>
        )}

        {/* TAB 2: INSERTION DES PLANNINGS CONTENT */}
        {!assistantActive && leftSidebarTab === 'planning' && (
          <div className="flex-1 p-4 overflow-y-auto space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-vina-border">
              <div>
                <h4 className="font-bold text-xs text-slate-900 dark:text-vina-text uppercase tracking-wider">
                  Jalons & Échéances
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-vina-muted">
                  Insertion des dates prévisionnelles
                </p>
              </div>
              <button
                onClick={() => setShowAddMilestone(true)}
                className="p-1.5 rounded-lg bg-blue-600 text-white text-xs hover:bg-blue-700 cursor-pointer"
                title="Ajouter un jalon" hidden={!projectAccess(project).admin}
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {showAddMilestone && (
              <form
                onSubmit={handleCreateMilestone}
                className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 space-y-2" hidden={!projectAccess(project).admin}
              >
                <div className="text-xs font-bold text-slate-900 dark:text-vina-text">Nouveau Jalon</div>
                <input
                  type="text"
                  required
                  maxLength={150}
                  placeholder="Titre (ex: Validation TDR)"
                  value={newMilestoneTitle}
                  onChange={(e) => setNewMilestoneTitle(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-vina-border text-xs bg-white dark:bg-vina-surface text-slate-900 dark:text-vina-text"
                />
                <input
                  type="text" maxLength={50} placeholder="Ex. 02/11/2026 ou fin novembre"
                  title="Date d'échéance"
                  value={newMilestoneDate}
                  onChange={(e) => setNewMilestoneDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-vina-border text-xs bg-white dark:bg-vina-surface text-slate-900 dark:text-vina-text"
                />
                {project.phases.length > 0 ? (
                  <select
                    value={newMilestonePhaseId || project.phases[0].id}
                    onChange={(e) => setNewMilestonePhaseId(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-vina-border text-xs bg-white dark:bg-vina-surface text-slate-900 dark:text-vina-text"
                  >
                    {project.phases.map((phase) => (
                      <option key={phase.id} value={phase.id}>
                        {phase.title}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="text-[11px] text-amber-700 dark:text-amber-400">
                    Créez d’abord une phase : un jalon est toujours rattaché à une phase.
                  </p>
                )}
                {milestoneError && (
                  <div role="alert" className="text-[11px] text-red-600 dark:text-red-400">
                    {milestoneError}
                  </div>
                )}
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddMilestone(false);
                      setMilestoneError(null);
                    }}
                    className="px-2.5 py-1 rounded text-[11px] text-slate-600 dark:text-vina-body hover:text-slate-900 cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={isCreatingMilestone || project.phases.length === 0}
                    className="px-3 py-1 rounded text-[11px] font-bold text-white bg-blue-600 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {isCreatingMilestone ? 'Création…' : 'Insérer'}
                  </button>
                </div>
              </form>
            )}

            {project.milestones.length === 0 && !showAddMilestone && (
              <p className="text-[11px] text-slate-500 dark:text-vina-muted">
                Aucun jalon pour ce projet. Ajoutez-en un avec le bouton +.
              </p>
            )}

            <div className="space-y-2.5">
              {project.milestones.map((ms: PlanningMilestone) => (
                <div
                  key={ms.id}
                  className="p-3 rounded-xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border shadow-xs space-y-2"
                >
                  <div className="flex items-start justify-between gap-2 text-xs font-semibold text-slate-900 dark:text-vina-text">
                    <label className="flex items-start gap-2 cursor-pointer min-w-0">
                      <input
                        type="checkbox"
                        checked={ms.status === 'Atteint'}
                        onChange={() => onSetMilestoneStatus(ms.id, ms.status === 'Atteint' ? 'À venir' : 'Atteint')}
                        className="mt-0.5 shrink-0 cursor-pointer"
                        title="Marquer le jalon comme atteint" disabled={!projectAccess(project).admin}
                      />
                      <span className={ms.status === 'Atteint' ? 'line-through text-slate-400' : ''}>{ms.title}</span>
                    </label>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                          ms.status === 'Atteint'
                            ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                            : ms.status === 'En retard'
                              ? 'bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-300'
                              : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                        }`}
                      >
                        {ms.status}
                      </span>
                      <button
                        type="button"
                        onClick={() => confirmDeleteMilestone(ms)}
                        title="Supprimer le jalon"
                        className="p-0.5 rounded text-slate-400 hover:text-red-600 cursor-pointer" hidden={!projectAccess(project).admin}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-vina-muted">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-amber-500" />
                      {ms.date}
                    </span>
                    <span className="truncate max-w-[110px]">{getPhaseName(ms.phaseId).split(':')[0]}</span>
                  </div>

                  {/* Livrables du jalon */}
                  <div className="pt-1.5 border-t border-slate-100 dark:border-vina-border space-y-1">
                    {ms.deliverables.map((d) => (
                      <div key={d.id} className="flex items-center justify-between gap-2 text-[11px]">
                        <label className="flex items-center gap-1.5 cursor-pointer min-w-0">
                          <input
                            type="checkbox"
                            checked={d.status === 'Livré'}
                            onChange={() => onSetDeliverableStatus(ms.id, d.id, d.status === 'Livré' ? 'En cours' : 'Livré')}
                            className="shrink-0 cursor-pointer"
                            title="Marquer le livrable comme livré" disabled={!projectAccess(project).admin}
                          />
                          <span className={`truncate ${d.status === 'Livré' ? 'line-through text-slate-400' : 'text-slate-700 dark:text-vina-body'}`}>
                            {d.title}
                          </span>
                        </label>
                        <button
                          type="button"
                          onClick={() => onDeleteDeliverable(ms.id, d.id)}
                          title="Supprimer le livrable"
                          className="p-0.5 rounded text-slate-400 hover:text-red-600 cursor-pointer shrink-0" hidden={!projectAccess(project).admin}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                    <form onSubmit={(e) => handleAddDeliverable(e, ms.id)} className="flex items-center gap-1.5 pt-0.5" hidden={!projectAccess(project).admin}>
                      <input
                        type="text"
                        maxLength={200}
                        placeholder="Ajouter un livrable"
                        value={deliverableInputs[ms.id] || ''}
                        onChange={(e) => setDeliverableInputs((prev) => ({ ...prev, [ms.id]: e.target.value }))}
                        className="flex-1 min-w-0 px-2 py-1 rounded-lg border border-slate-300 dark:border-vina-border text-[11px] bg-white dark:bg-vina-surface text-slate-900 dark:text-vina-text"
                      />
                      <button
                        type="submit"
                        className="px-2 py-1 rounded-lg text-[11px] font-bold text-white bg-blue-600 hover:bg-blue-700 cursor-pointer"
                      >
                        +
                      </button>
                    </form>
                    {deliverableErrors[ms.id] && (
                      <div role="alert" className="text-[10px] text-red-600 dark:text-red-400">
                        {deliverableErrors[ms.id]}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </aside>
    </>
  );
};
