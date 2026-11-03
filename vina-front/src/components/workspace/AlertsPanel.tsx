import {projectAccess} from "../../utils/projectAccess";
import React, {useEffect, useState} from 'react';
import {Bell, RefreshCw, CheckCircle2} from 'lucide-react';
import type {Project} from '../../types';
import type {ProjectAlert, ProjectHealth} from '../../types/ai';
import {getProjectHealth, getAlerts, acknowledgeAlert} from '../../services/alerts';
import {StructuredValue} from './AiStructuredValue';

export function AlertsPanel({project}: {project: Project}) {
  const [health, setHealth]=useState<ProjectHealth|null>(project.health || null);
  const [rows,setRows]=useState<ProjectAlert[]>([]);
  const [resolved,setResolved]=useState(false);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [version,setVersion]=useState(0);
  useEffect(()=>{
    const controller=new AbortController(); let loading=false;
    async function load(){
      if(loading)return;loading=true;setBusy(true);setError('');
      try{const [next, alerts]=await Promise.all([getProjectHealth(project.id,controller.signal),getAlerts(project.id,!resolved,controller.signal)]);if(!controller.signal.aborted){setHealth(next);setRows(alerts);}}
      catch(err){if(!controller.signal.aborted)setError(err instanceof Error?err.message:'Alertes indisponibles.');}
      finally{loading=false;if(!controller.signal.aborted)setBusy(false);}
    }
    void load();const timer=setInterval(()=>{if(document.visibilityState==='visible')void load();},60000);
    return ()=>{controller.abort();clearInterval(timer);};
  },[project.id,resolved,version]);
  const title=(a:ProjectAlert)=>a.type_alerte==='echeance_depassee'?'Échéance dépassée':a.type_alerte==='indicateur_sous_cible'?'Indicateur sous sa cible':a.type_alerte==='risque_critique'?'Risque critique':'Date à préciser';
  return <section className="p-4 sm:p-6 space-y-5 max-w-5xl mx-auto w-full">
    <header className="flex flex-wrap justify-between gap-3"><div><h2 className="text-xl font-bold flex items-center gap-2"><Bell className="text-amber-500"/>Alertes & santé du projet</h2><p className="text-sm text-slate-500">Règles calculées sur le serveur, indépendantes de la disponibilité de l’IA.</p></div><button disabled={busy} className="border rounded-lg p-2 text-sm" onClick={()=>setVersion(v=>v+1)}><RefreshCw size={15} className={`inline mr-1 ${busy?'animate-spin':''}`}/>Actualiser</button></header>
    {health && <div className={`rounded-xl border p-4 ${health.sante==='rouge'?'border-rose-400':health.sante==='orange'?'border-amber-400':'border-emerald-400'}`}><h3 className="font-bold">Santé : {health.sante}</h3><p className="text-xs text-slate-500">{health.events.length} signalement(s) · calcul du {health.calculated_at} · {health.rule_version}</p>{health.limites.map(t=><p key={t} className="text-xs mt-2">{t}</p>)}</div>}
    <label className="text-sm flex gap-2"><input type="checkbox" checked={resolved} onChange={e=>setResolved(e.target.checked)}/>Afficher les alertes résolues</label>
    {error && <p role="alert" className="text-rose-600">{error}</p>}
    {!busy && !error && !rows.length && <p className="rounded-xl bg-slate-100 dark:bg-vina-surface p-5 text-sm">{resolved?'Aucune alerte résolue.':'Aucune alerte active.'}</p>}
    {rows.map(alert=><article key={alert.id_alerte} className="rounded-xl border border-slate-200 dark:border-vina-border p-4 space-y-3"><div className="flex justify-between gap-2"><h3 className="font-semibold">{title(alert)}</h3><span className="text-xs font-semibold">{alert.severity} · {alert.statut==='traitee'?'Acquittée':alert.statut==='resolue'?'Résolue':'À consulter'}</span></div><p className="text-xs text-slate-500">Source : {alert.entity_key} · règle {alert.regle_declenchante}</p><StructuredValue value={alert.details}/>{alert.active && alert.statut==='non_lue' && <button className="text-sm text-blue-600" disabled={busy} onClick={async()=>{setBusy(true);try{await acknowledgeAlert(alert.id_alerte);setVersion(v=>v+1);}catch(err){setError(err instanceof Error?err.message:'Action impossible.');}finally{setBusy(false);}}} hidden={!projectAccess(project).admin}><CheckCircle2 size={15} className="inline mr-1"/>Marquer prise en compte</button>}{alert.statut==='traitee' && alert.active && <p className="text-xs text-slate-500">La cause reste active. L’alerte sera résolue lorsque les données du projet seront corrigées.</p>}</article>)}
  </section>;
}
