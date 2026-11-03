import {projectAccess, privilegeLabels} from "../utils/projectAccess";
import React, {useState} from 'react';
import {X, Users, Trash2, RefreshCw} from 'lucide-react';
import type {Project, User, ProjectPrivilege} from '../types';
import {EmailInvitationsSection} from './settings/EmailInvitationsSection';
import {removeMember, changeMemberPrivilege} from '../services/mail';
import {fetchProjectDetails} from '../services/projectDetails';
import {useToast} from './ToastProvider';

export function TeamInviteModal({project,isOpen,onClose,onUpdateProject,currentUser}: {project:Project;isOpen:boolean;onClose:()=>void;onUpdateProject:(p:Project)=>void;currentUser:User}){
  const {notify,confirm}=useToast();
  const [busy,setBusy]=useState(false);
  if(!isOpen)return null;
  async function refresh(){setBusy(true);try{onUpdateProject(await fetchProjectDetails(project.id,currentUser));}catch(err){notify(err instanceof Error?err.message:'Équipe indisponible.','error');}finally{setBusy(false);}}
  async function remove(user:User){if(!await confirm({title:'Retirer ce membre ?',message:user.name+' n’aura plus accès à « '+project.title+' ».',confirmLabel:'Retirer',danger:true}))return;setBusy(true);try{await removeMember(project.id,user.id);await refresh();notify('Le membre a été retiré du projet.','success');}catch(err){notify(err instanceof Error?err.message:'Retrait impossible.','error');}finally{setBusy(false);}}
  async function change(user:User,privilege:ProjectPrivilege){
    if(privilege==='admin'&&!await confirm({title:'Accorder le droit administrateur ?',message:user.name+' pourra tout gérer, y compris les invitations et les droits des autres membres.',confirmLabel:'Accorder ce droit'}))return;
    setBusy(true);try{await changeMemberPrivilege(project.id,user.id,privilege);await refresh();notify('Droit mis à jour.','success');}catch(err){notify(err instanceof Error?err.message:'Modification impossible.','error');}finally{setBusy(false);}
  }
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4" onClick={onClose}><div role="dialog" aria-modal="true" aria-label="Gestion de l’équipe du projet" className="vina-dialog-enter w-full max-w-lg max-h-[90dvh] overflow-y-auto vina-scroll rounded-2xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border shadow-xl p-5 sm:p-6 space-y-5" onClick={e=>e.stopPropagation()}>
    <header className="flex items-start justify-between gap-3"><div className="flex items-center gap-3"><span className="p-2 bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-vina-link rounded-xl"><Users size={20}/></span><div><h3 className="font-semibold">Équipe du projet</h3><p className="text-xs text-slate-500 dark:text-vina-muted">{project.title}</p></div></div><button onClick={onClose} aria-label="Fermer la gestion d’équipe" className="p-1"><X size={19}/></button></header>
    {projectAccess(project).admin&&<EmailInvitationsSection project={project}/>}
    <section className="space-y-3 border-t border-slate-200 dark:border-vina-border pt-4"><div className="flex justify-between items-center"><h4 className="text-sm font-semibold">Membres ({project.collaborators.length})</h4><button type="button" disabled={busy} onClick={refresh} aria-label="Actualiser l’équipe" className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-vina-raised"><RefreshCw size={14}/></button></div>{project.collaborators.map(user=><div key={user.id} className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-vina-border p-3"><img src={user.avatar} alt="" className="w-8 h-8 rounded-full"/><div className="min-w-0 flex-1"><p className="text-xs font-semibold truncate">{user.name}{Number(user.id)===project.ownerId?' · Propriétaire':''}</p><p className="text-[11px] text-slate-500 dark:text-vina-muted truncate">{user.email}</p></div>{Number(user.id)===project.ownerId?<span className="text-[10px] font-semibold text-blue-600 dark:text-vina-link">Créateur · Admin</span>:projectAccess(project).admin?<label className="text-[10px] shrink-0">Droit<select aria-label={'Droit de '+user.name} disabled={busy} value={project.memberPrivileges?.[user.id]??'viewer'} onChange={e=>void change(user,e.target.value as ProjectPrivilege)} className="block mt-1 rounded-lg border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-input p-1.5 text-xs">{Object.entries(privilegeLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>:<span className="text-[10px]">{privilegeLabels[project.memberPrivileges?.[user.id]??'viewer']}</span>}{projectAccess(project).admin&&Number(user.id)!==project.ownerId&&<button disabled={busy} onClick={()=>void remove(user)} aria-label={'Retirer '+user.name} className="p-2 text-rose-600 dark:text-rose-300"><Trash2 size={14}/></button>}</div>)}</section>
  </div></div>;
}
