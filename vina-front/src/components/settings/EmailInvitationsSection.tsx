import {privilegeLabels} from "../../utils/projectAccess";
import React, {useEffect, useState} from 'react';
import {Mail, Send, RefreshCw, X, CheckCircle2, ShieldCheck, Loader2} from 'lucide-react';
import type {Project, ProjectPrivilege} from '../../types';
import * as mail from '../../services/mail';
import {useToast} from '../ToastProvider';

const field='w-full rounded-xl border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-input px-3 py-2.5 text-sm';
const labels={pending:'En attente',accepted:'Acceptée',revoked:'Annulée',expired:'Expirée'};
export function EmailInvitationsSection({project}: {project:Project}){
  const {notify,confirm}=useToast();
  const [gmail,setGmail]=useState<mail.GmailStatus|null>(null);
  const [invitations,setInvitations]=useState<mail.ProjectInvitation[]>([]);
  const [email,setEmail]=useState(''),[appPassword,setAppPassword]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [privilege,setPrivilege]=useState<ProjectPrivilege>("viewer");
  const [loading,setLoading]=useState(true);
  async function refresh(){
    setError('');setLoading(true);
    const results=await Promise.allSettled([mail.getMailAccount(),mail.listInvitations(project.id)]);
    if(results[0].status==='fulfilled')setGmail(results[0].value);else setError(results[0].reason instanceof Error?results[0].reason.message:'Configuration Gmail indisponible.');
    if(results[1].status==='fulfilled')setInvitations(results[1].value);else setError(results[1].reason instanceof Error?results[1].reason.message:'Invitations indisponibles.');
    setLoading(false);
  }
  useEffect(()=>{void refresh();},[project.id]);
  async function action(run:()=>Promise<unknown>,success:string){
    setBusy(true);setError('');try{await run();notify(success,'success');await refresh();}catch(err){setError(err instanceof Error?err.message:'Action impossible.');}finally{setBusy(false);}
  }
  return <section className="space-y-4" aria-label="Invitations par e-mail">
    <header className="flex justify-between items-center gap-2"><h4 className="text-sm font-semibold flex items-center gap-2"><Mail size={16} className="text-blue-500"/>Inviter par e-mail</h4><button type="button" aria-label="Actualiser les invitations" className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-vina-raised disabled:opacity-40" disabled={busy||loading} onClick={refresh}><RefreshCw size={14}/></button></header>
    <p className="text-xs text-slate-500 dark:text-vina-muted leading-5">La personne rejoint le projet après avoir ouvert le lien et s’être connectée. Sans compte, elle vérifie son adresse et répond au questionnaire avant sa création.</p>
    {loading?<p className="text-xs text-slate-500">Chargement des invitations…</p>:<details open={gmail?!gmail.configured:undefined} className="rounded-xl border border-slate-200 dark:border-vina-border p-3.5">
      <summary className="cursor-pointer text-xs font-semibold"><ShieldCheck size={15} className="inline mr-2 text-blue-500"/>{gmail?.configured?'Envoi depuis '+gmail.email:'Autoriser votre Gmail pour inviter'}</summary>
      <p className="text-xs leading-5 text-slate-500 dark:text-vina-muted mt-3">Les invitations partent de votre adresse VINA : <strong>{gmail?.email}</strong>. Utilisez un mot de passe d’application Google. Votre mot de passe Gmail habituel n’est pas demandé.</p>
      <form className="space-y-2 mt-3" onSubmit={e=>{e.preventDefault();const password=appPassword;setAppPassword('');void action(async()=>{setGmail(await mail.authorizeGmail(password));},'Autorisation Gmail enregistrée.');}}>
        <label className="block text-xs font-semibold">Mot de passe d’application Gmail<input className={field+' mt-1'} type="password" autoComplete="new-password" value={appPassword} onChange={e=>setAppPassword(e.target.value)} required disabled={busy} placeholder="Autorisation fournie par Google"/></label>
        <div className="flex flex-wrap justify-between gap-2 items-center"><a href="https://support.google.com/mail/answer/185833?hl=fr" target="_blank" rel="noreferrer" className="text-xs text-blue-600 dark:text-vina-link underline">Obtenir cette autorisation Google</a><button type="submit" disabled={busy||!appPassword.trim()} className="rounded-lg bg-blue-600 text-white text-xs font-semibold px-3 py-2 disabled:opacity-40">{busy?'Vérification…':'Autoriser mon Gmail'}</button></div>
      </form><p className="mt-2 text-[10px] leading-5 text-slate-500 dark:text-vina-muted">L’autorisation est chiffrée sur le serveur et n’est jamais transmise à l’IA.</p>
      {gmail?.source==='personal'&&<button className="text-xs mt-2 text-rose-600 dark:text-rose-300" disabled={busy} onClick={()=>void action(mail.disconnectGmail,'Autorisation personnelle Gmail retirée.')}>Retirer cette autorisation</button>}
    </details>}
    <form onSubmit={e=>{e.preventDefault();void action(async()=>{await mail.inviteByEmail(project.id,email.trim(),privilege);setEmail('');},'Invitation envoyée. En attente d’acceptation.');}} className="space-y-2">
      <label className="block text-xs font-semibold">Adresse e-mail à inviter<input className={field+' mt-1'} type="email" autoComplete="off" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="collaborateur@exemple.com" disabled={busy}/></label>
      <label className="block text-xs font-semibold">Droit sur ce projet<select className={field+' mt-1'} value={privilege} onChange={e=>setPrivilege(e.target.value as ProjectPrivilege)} disabled={busy}>{Object.entries(privilegeLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
      <p className="text-[11px] text-slate-500 dark:text-vina-muted">Administrateur : tout gérer et attribuer les droits. Éditeur : gérer le planning. Lecteur / client : consulter sans modifier.</p>
      <button type="submit" disabled={busy||loading||!gmail?.configured||!email.trim()} className="w-full inline-flex justify-center items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl text-xs font-semibold disabled:opacity-40">{busy?<Loader2 size={15} className="animate-spin"/>:<Send size={15}/>}Envoyer l’invitation</button>
    </form>
    {error&&<p role="alert" className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/30 rounded-lg p-3 leading-5">{error}</p>}
    <div className="space-y-2"><h5 className="text-xs font-semibold">Invitations du projet ({invitations.length})</h5>{!invitations.length&&!loading&&<p className="text-xs text-slate-500 dark:text-vina-muted">Aucune invitation envoyée.</p>}{invitations.map(invitation=><div key={invitation.id} className="rounded-xl border border-slate-200 dark:border-vina-border p-3 flex items-center gap-2"><div className="flex-1 min-w-0"><p className="text-xs font-semibold truncate">{invitation.email}</p><p className="text-[11px] mt-1 text-slate-500 dark:text-vina-muted">{labels[invitation.status]} · {privilegeLabels[invitation.privilege??'viewer']} · {new Date(invitation.sent_at).toLocaleDateString('fr-FR')}</p></div>{invitation.status==='pending'&&<select aria-label={'Droit pour l’invitation à '+invitation.email} value={invitation.privilege??'viewer'} disabled={busy} className="max-w-28 text-xs rounded-lg border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-input p-1" onChange={async e=>{const role=e.target.value as ProjectPrivilege;if(role==='admin'&&!await confirm({title:'Déléguer les droits administrateur ?',message:'Cette personne pourra gérer tout le projet et les droits des autres membres après acceptation.',confirmLabel:'Accorder ce droit'}))return;void action(()=>mail.changeInvitationPrivilege(invitation.id,role),'Droit de l’invitation mis à jour.');}}>{Object.entries(privilegeLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select>}{invitation.status==='accepted'?<CheckCircle2 size={16} className="text-emerald-500"/>:<><button aria-label={'Renvoyer l’invitation à '+invitation.email} disabled={busy} title="Renvoyer un nouveau lien" className="p-2 text-blue-600 dark:text-vina-link disabled:opacity-40" onClick={()=>void action(()=>mail.resendInvitation(invitation.id),'Nouveau lien envoyé. L’ancien lien est invalidé.')}><RefreshCw size={14}/></button>{invitation.status==='pending'&&<button aria-label={'Annuler l’invitation à '+invitation.email} disabled={busy} className="p-2 text-rose-600 dark:text-rose-300" onClick={async()=>{if(await confirm({message:'Annuler l’invitation de '+invitation.email+' ?',confirmLabel:'Annuler l’invitation',danger:true}))void action(()=>mail.revokeInvitation(invitation.id),'Invitation annulée.');}}><X size={14}/></button>}</>}</div>)}</div>
  </section>;
}
