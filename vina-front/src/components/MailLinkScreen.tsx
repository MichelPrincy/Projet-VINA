import React, {useEffect, useRef, useState} from 'react';
import {Mail, Loader2, AlertCircle, CheckCircle2} from 'lucide-react';
import type {User, OnboardingAnswers} from '../types';
import * as mail from '../services/mail';
import {AuthPage} from './AuthPage';
import {OnboardingQuestionsModal} from './OnboardingQuestionsModal';

interface Props {link:mail.MailLink;user:User|null;isDark:boolean;onToggleTheme:()=>void;onAuthenticated:(user:User)=>void;onDone:(projectId?:number|null)=>void;onClose:()=>void;onSwitchAccount:()=>void;}
export function MailLinkScreen({link,user,isDark,onToggleTheme,onAuthenticated,onDone,onClose,onSwitchAccount}:Props){
  const [registration,setRegistration]=useState<Awaited<ReturnType<typeof mail.inspectRegistration>>|null>(null);
  const [invitation,setInvitation]=useState<Awaited<ReturnType<typeof mail.inspectInvitation>>|null>(null);
  const [loading,setLoading]=useState(true),[error,setError]=useState(''),[joining,setJoining]=useState(false);
  const [warning,setWarning]=useState('');
  const accepting=useRef(false);
  useEffect(()=>{
    const controller=new AbortController();setLoading(true);setError('');
    const load=link.kind==='registration'?mail.inspectRegistration(link.token,controller.signal).then(setRegistration):mail.inspectInvitation(link.token,controller.signal).then(setInvitation);
    load.catch(err=>{if(!controller.signal.aborted)setError(err instanceof Error?err.message:'Lien indisponible.');}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return()=>controller.abort();
  },[link.kind,link.token]);
  useEffect(()=>{
    if(!invitation||!user||user.email.trim().toLowerCase()!==invitation.email.toLowerCase()||accepting.current)return;
    accepting.current=true;setJoining(true);setError('');
    mail.acceptInvitation(link.token).then(result=>onDone(result.project_id)).catch(err=>{setError(err instanceof Error?err.message:'Acceptation impossible.');accepting.current=false;}).finally(()=>setJoining(false));
  },[invitation?.email,user?.id]);
  async function complete(answers:OnboardingAnswers){
    const result=await mail.completeRegistration(link.token,answers);
    onAuthenticated(result.user);
    if(result.warning)setWarning(result.warning);else onDone(result.projectId);
  }
  const card=(content:React.ReactNode)=><section className="min-h-dvh px-4 py-12 grid place-items-center"><div className="vina-dialog-enter w-full max-w-md rounded-2xl border border-slate-200 dark:border-vina-border bg-white dark:bg-vina-surface p-6 space-y-4 shadow-xl">{content}</div></section>;
  if(loading)return card(<><Loader2 className="animate-spin text-blue-600"/><h1 className="font-semibold">Vérification de votre lien…</h1></>);
  if(warning)return card(<><CheckCircle2 className="text-emerald-500"/><h1 className="font-semibold">Votre compte VINA est créé</h1><p className="text-sm leading-6">{warning}</p><button className="rounded-xl bg-blue-600 text-white px-4 py-2 text-sm" onClick={()=>onDone()}>Ouvrir mon portefeuille</button></>);
  if(error)return card(<><AlertCircle className="text-amber-500"/><h1 className="text-lg font-semibold">Ce lien ne peut pas être utilisé</h1><p role="alert" className="text-sm leading-6 text-slate-500 dark:text-vina-muted">{error}</p><button className="rounded-xl bg-blue-600 text-white px-4 py-2 text-sm" onClick={onClose}>Revenir à VINA</button></>);
  if(link.kind==='registration'&&registration)return <><div className="min-h-dvh"/><OnboardingQuestionsModal userName={registration.nom_utilisateur} onComplete={complete}/></>;
  if(invitation){
    if(user&&user.email.toLowerCase()!==invitation.email.toLowerCase())return card(<><Mail className="text-blue-500"/><h1 className="font-semibold">Une invitation vous attend</h1><p className="text-sm leading-6">{invitation.inviter_name} invite <strong>{invitation.email}</strong> à rejoindre <strong>{invitation.project_name}</strong>.</p><p className="text-xs text-slate-500 dark:text-vina-muted">Vous êtes connecté avec {user.email}. Utilisez l’adresse invitée pour rejoindre ce projet.</p><button className="rounded-xl bg-blue-600 text-white px-4 py-2 text-sm" onClick={onSwitchAccount}>Changer de compte</button></>);
    if(user||joining)return card(<><Loader2 className="animate-spin text-blue-500"/><h1 className="font-semibold">Ajout à l’équipe du projet…</h1><p className="text-sm">{invitation.project_name}</p></>);
    return <div><div role="status" className="bg-blue-50 dark:bg-blue-950/50 border-b border-blue-200 dark:border-blue-800 px-5 py-3 text-sm"><strong>{invitation.inviter_name}</strong> vous invite dans <strong>{invitation.project_name}</strong>. {invitation.account_exists?'Connectez-vous pour rejoindre automatiquement l’équipe.':'Créez votre compte avec l’adresse invitée pour rejoindre cette équipe.'}</div><AuthPage key={invitation.email} isDark={isDark} onToggleTheme={onToggleTheme} initialMode={invitation.account_exists?'login':'register'} prefilledEmail={invitation.email} invitationToken={link.token} onLoginSuccess={onAuthenticated} onBackToLanding={onClose}/></div>;
  }
  return null;
}
