import {projectAccess} from "../../utils/projectAccess";
import React, {useEffect, useRef, useState} from 'react';
import {Bot, RefreshCw, Loader2, Download, CheckCircle2, ShieldCheck} from 'lucide-react';
import type {Project} from '../../types';
import type {Generation, GenerationKind, JsonObject, SourceContext, ChangePreview} from '../../types/ai';
import * as ai from '../../services/ai';
import {useToast} from '../ToastProvider';
import {StructuredValue} from './AiStructuredValue';
import {GenerationContent} from './AiGenerationContent';
export {GenerationContent} from './AiGenerationContent';
export {StructuredValue} from './AiStructuredValue';

const KINDS: {id: GenerationKind; label: string}[] = [
  {id:'changes',label:'Modifier le projet avec l’IA (créer, modifier, supprimer)'},
  {id:'question',label:'Question sur le projet'}, {id:'plan',label:'Plan complet : phases, tâches et sous-tâches'},
  {id:'phases',label:'Phases'}, {id:'tasks',label:'Tâches'}, {id:'subtasks',label:'Sous-tâches'},
  {id:'evaluation',label:'Évaluation et six critères OCDE'}, {id:'risks',label:'Risques et mitigation'},
  {id:'indicators',label:'Indicateurs de suivi'}, {id:'framework',label:'Cadre logique'},
  {id:'recommendations',label:'Recommandations d’évaluation'}, {id:'report',label:'Rapport d’avancement'},
  {id:'meeting',label:'Compte rendu de réunion'},
];
const input = 'w-full rounded-lg border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-canvas p-2 text-sm text-slate-900 dark:text-vina-text';
const button = 'rounded-lg px-3 py-2 text-xs font-semibold border border-slate-300 dark:border-vina-border disabled:opacity-50 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-800';
const message = (err: unknown) => err instanceof Error ? err.message : 'Action impossible.';

export const AiStudio: React.FC<{project: Project; onApplied: () => Promise<void>; reportsOnly?: boolean; initialQuestion?: string}> = ({project, onApplied, reportsOnly=false, initialQuestion=''}) => {
  const {notify, confirm} = useToast();
  const [kind, setKind] = useState<GenerationKind>(reportsOnly ? 'report' : projectAccess(project).admin ? 'changes' : 'question');
  const [instructions, setInstructions] = useState(initialQuestion);
  const [scope, setScope] = useState('');
  const [configured, setConfigured] = useState<boolean|null>(null);
  const [model, setModel] = useState('');
  const [jobs, setJobs] = useState<Generation[]>([]);
  const [selected, setSelected] = useState<Generation|null>(null);
  const [sources, setSources] = useState<SourceContext|null>(null);
  const [edited, setEdited] = useState<JsonObject|null>(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<ChangePreview|null>(null);
  const [error, setError] = useState('');
  const [more, setMore] = useState(false);
  const [usage, setUsage] = useState<Awaited<ReturnType<typeof ai.getAiUsage>>|null>(null);
  const alive = useRef(true);
  const selectedId = useRef<number|null>(null);
  selectedId.current = selected?.id ?? null;

  function accept(job: Generation) {
    setSelected(job); setEdited(null); setEditing(false); setSources(null); setPreview(null);
    setJobs(prev => [job,...prev.filter(j=>j.id!==job.id)].sort((a,b)=>b.id-a.id));
  }
  async function refresh() {
    setError('');
    try {const rows=await ai.listGenerations(project.id); if(alive.current){setJobs(rows); setMore(rows.length===20);}}
    catch(err){if(alive.current)setError(message(err));}
  }
  useEffect(()=>{
    alive.current=true;
    const controller=new AbortController();
    void refresh();
    ai.getAiStatus(controller.signal).then(s=>{if(alive.current){setConfigured(s.configured);setModel(s.model||'');}}).catch(err=>{if(!controller.signal.aborted)setError(message(err));});
    ai.getAiUsage().then(s=>{if(alive.current)setUsage(s);}).catch(()=>{});
    return ()=>{alive.current=false;controller.abort();};
  },[project.id]);
  // Une seule boucle de consultation, annulée si on change de projet ou de génération.
  useEffect(()=>{
    if(!selected || !['pending','running'].includes(selected.status)) return;
    const controller=new AbortController();
    ai.waitForGeneration(selected.id,controller.signal,job=>{
      if(!controller.signal.aborted){setSelected(job);setJobs(prev=>prev.map(j=>j.id===job.id?job:j));}
    }).catch(err=>{if(!controller.signal.aborted)setError(message(err));});
    return ()=>controller.abort();
  },[selected?.id]);

  async function submit(e:React.FormEvent) {
    e.preventDefault(); if(busy || configured!==true) return;
    setBusy(true);setError('');
    try {
      const key=kind==='tasks' ? 'phase_id' : kind==='subtasks' ? 'task_id' : 'evaluation_id';
      const scoped=['tasks','subtasks','recommendations'].includes(kind) && scope;
      const job=await ai.generate(project.id,{kind,instructions,...(scoped?{[key]:Number(scope)}:{})});
      if(alive.current)accept(job);
    }catch(err){if(alive.current)setError(message(err));}finally{if(alive.current)setBusy(false);}
  }
  async function action(run:()=>Promise<Generation>, applied=false) {
    if(busy)return;
    setBusy(true);setError('');
    try {const job=await run();if(alive.current){accept(job);notify(applied?'Proposition appliquée au projet.':'Rapport mis à jour.','success');} if(applied)await onApplied();}
    catch(err){if(alive.current)setError(message(err));}
    finally{if(alive.current)setBusy(false);}
  }
  const pending=selected && ['pending','running','applying'].includes(selected.status);
  const report=selected && ['report','meeting'].includes(selected.kind);
  const readonly=selected?.kind==='question';
  const canEdit=!!selected?.output && selected.status==='ready' && (!report || ['Brouillon','Relu'].includes(selected.report_state)) && !readonly && projectAccess(project).admin;
  const choices=kind==='tasks'?project.phases.map(p=>({id:p.id,label:p.title})):kind==='subtasks'?project.tasks.map(t=>({id:t.id,label:t.title})):project.evaluations.map(v=>({id:v.id,label:`${v.type} · ${v.status}`}));
  const visibleJobs=jobs.filter(j=>!reportsOnly || ['report','meeting'].includes(j.kind));

  return <section className="p-4 sm:p-6 space-y-5 max-w-6xl mx-auto w-full" aria-label={reportsOnly?'Rapports assistés':'Atelier IA'}>
    <header className="flex flex-wrap justify-between gap-3"><div><h2 className="font-bold text-xl flex items-center gap-2"><Bot className="text-amber-500"/>{reportsOnly?'Rapports & comptes rendus':'Atelier VINA IA'}</h2><p className="text-xs text-slate-500 mt-1">L’IA prépare les actions. Un administrateur vérifie puis confirme leur application au projet.</p></div><button className={button} onClick={refresh}><RefreshCw size={14} className="inline mr-1"/>Actualiser l’historique</button></header>
    {configured===false && <div role="status" className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950 text-amber-800 dark:text-amber-200 text-sm">L’IA n’est pas encore configurée sur le serveur. L’administrateur doit renseigner sa clé et son modèle, puis redémarrer le backend. Les rapports déjà générés restent consultables.</div>}
    {model && <p className="text-xs text-slate-500">Modèle configuré : {model}{usage ? ` · ${usage.generations} demandes ce mois · ${usage.tokens_reported} tokens déclarés` : ''}</p>}
    <form hidden={!projectAccess(project).admin} onSubmit={submit} className="rounded-xl border border-slate-200 dark:border-vina-border p-4 space-y-3">
      <label className="block text-sm font-semibold">Que souhaitez-vous préparer ?<select className={`${input} mt-1`} value={kind} onChange={e=>{setKind(e.target.value as GenerationKind);setScope('');}}>{KINDS.filter(k=>!reportsOnly || ['report','meeting'].includes(k.id)).map(k=><option key={k.id} value={k.id}>{k.label}</option>)}</select></label>
      {['tasks','subtasks','recommendations'].includes(kind) && <label className="block text-sm">{kind==='tasks'?'Phase (facultatif)':kind==='subtasks'?'Tâche concernée':'Évaluation concernée'}<select className={`${input} mt-1`} required={kind!=='tasks'} value={scope} onChange={e=>setScope(e.target.value)}><option value="">{kind==='tasks'?'Sans phase imposée':'Choisir…'}</option>{choices.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label>}
      <label className="block text-sm">{kind==='meeting'?'Notes de la réunion':'Brief, question ou consignes'}<textarea className={`${input} mt-1`} maxLength={12000} rows={4} value={instructions} onChange={e=>setInstructions(e.target.value)} required={['question','meeting'].includes(kind)} placeholder="Décrivez le besoin et les contraintes du projet…"/></label>
      {kind==='changes' && <p className="text-xs text-slate-500">Exemple : « Ajoute une phase de recette avec trois tâches, passe la tâche Analyse en cours et supprime le risque en doublon ». Un aperçu affiche les valeurs avant/après et les suppressions liées. Les critères se modifient dans les évaluations en brouillon.</p>}
      <button className="rounded-lg bg-blue-600 text-white px-4 py-2 text-sm disabled:opacity-50" disabled={busy || configured!==true || !!pending || (kind==='changes'&&!projectAccess(project).admin)}>{busy||pending?<Loader2 size={15} className="animate-spin inline mr-2"/>:<Bot size={15} className="inline mr-2"/>}Préparer une proposition</button>
      {pending && <p role="status" className="text-sm text-blue-600">Traitement en cours. Fermer cette vue n’annule pas la génération ; vous pourrez la retrouver dans l’historique.</p>}
    </form>
    {error && <p role="alert" className="p-3 bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-200 rounded-xl text-sm">{error}</p>}
    <div className="grid lg:grid-cols-[15rem_1fr] gap-4">
      <aside className="space-y-2"><h3 className="font-semibold text-sm">Historique</h3>{!visibleJobs.length && <p className="text-sm text-slate-500">Aucune génération à afficher.</p>}{visibleJobs.map(job=><button key={job.id} className={`w-full text-left rounded-xl border p-3 text-xs ${selected?.id===job.id?'border-blue-500 bg-blue-50 dark:bg-blue-950':'border-slate-200 dark:border-vina-border'}`} onClick={()=>{setError('');accept(job);}}><strong className="block">{KINDS.find(k=>k.id===job.kind)?.label || job.kind}</strong><span>{new Date(job.created_at).toLocaleString('fr-FR')} · {job.status==='ready'?'Prête':job.status==='applied'?'Appliquée':job.status==='failed'?'Échec':'En cours'}{['report','meeting'].includes(job.kind)?` · ${job.report_state}`:''}</span></button>)}{more && <button className={button} onClick={async()=>{try{const rows=await ai.listGenerations(project.id,jobs.at(-1)?.id);setJobs(prev=>[...prev,...rows.filter(j=>!prev.some(p=>p.id===j.id))]);setMore(rows.length===20);}catch(err){setError(message(err));}}}>Voir les précédentes</button>}</aside>
      <article className="min-w-0 rounded-xl border border-slate-200 dark:border-vina-border p-4 space-y-4">
        {!selected ? <p className="text-slate-500 text-sm">Choisissez un résultat dans l’historique ou préparez une nouvelle proposition.</p> : <>
          <h3 className="font-bold">{KINDS.find(k=>k.id===selected.kind)?.label} {report?`· ${selected.report_state}`:''}</h3>
          {selected.status==='failed' && <p className="text-rose-600">{selected.error}</p>}
          {selected.status==='applied' && <p className="text-emerald-600 text-sm"><CheckCircle2 className="inline mr-1" size={16}/>Appliquée une seule fois · {selected.applied_entities?.length || 0} opérations effectuées.</p>}
          {selected.output && (editing ? <StructuredValue value={edited} onChange={value=>{setEdited(value as JsonObject);setPreview(null);}}/> : <GenerationContent job={selected} sources={sources} loadSources={()=>{const id=selected.id;ai.getGenerationSources(id).then(data=>{if(alive.current && selectedId.current===id)setSources(data);}).catch(err=>setError(message(err)));}}/>)}
          {readonly && projectAccess(project).admin && selected.output && <button className={button} disabled={busy} onClick={()=>{setKind('changes');setInstructions(`Prépare les modifications utiles proposées dans cette réponse, sans prétendre les avoir déjà appliquées :\n${JSON.stringify(selected.output)}`);setSelected(null);setPreview(null);}}>Transformer ces suggestions en actions sur le projet</button>}
          {canEdit && <button className={button} disabled={busy} onClick={()=>{setEditing(!editing);setEdited(structuredClone(selected.output));setPreview(null);}}>{editing?'Annuler la révision':'Relire et corriger la proposition'}</button>}
          {selected.kind==='changes' && selected.status==='ready' && projectAccess(project).admin && <div className="space-y-3">
            <button className={button} disabled={busy} onClick={async()=>{const id=selected.id;setBusy(true);setError('');setPreview(null);try{const result=await ai.previewChanges(id,editing?edited||undefined:undefined);if(alive.current&&selectedId.current===id)setPreview(result);}catch(err){if(alive.current)setError(message(err));}finally{if(alive.current)setBusy(false);}}}>Vérifier l’aperçu des modifications</button>
            {preview && <section aria-label="Aperçu des modifications" className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-vina-inset p-3 space-y-3">
              <h4 className="font-semibold text-sm">{preview.changes.length} éléments concernés</h4>
              <p className="text-xs text-slate-500">{preview.warning}</p>
              {preview.changes.map(change=><details key={change.source} className="rounded-lg border border-slate-200 dark:border-vina-border p-3">
                <summary className={`cursor-pointer text-sm font-semibold ${change.action==='delete'?'text-rose-600':''}`}>{change.action==='create'?'Créer':change.action==='update'?'Modifier':'Supprimer'} · {change.source}</summary>
                <div className="grid sm:grid-cols-2 gap-3 mt-3 min-w-0">{([['Avant',change.before],['Après',change.after]] as const).map(([label,value])=><div key={label} className="min-w-0"><h5 className="text-xs font-semibold mb-2">{label}</h5>{value?<StructuredValue value={value}/>:<p className="text-xs text-slate-500">{label==='Avant'?'Nouvel élément':'Élément supprimé'}</p>}</div>)}</div>
              </details>)}
              {!preview.changes.length && <p className="text-sm">Aucune différence détectée. Corrigez la proposition avant de l’appliquer.</p>}
            </section>}
          </div>}
          {selected.status==='ready' && !readonly && !report && <div className="border-t border-slate-200 dark:border-vina-border pt-3"><button disabled={!projectAccess(project).admin||busy||(selected.kind==='changes'&&(!preview||!preview.changes.length))} className="rounded-lg bg-emerald-600 text-white p-3 text-sm disabled:opacity-40" onClick={async()=>{const deletions=preview?.changes.filter(c=>c.action==='delete').length||0;if(await confirm({title:'Appliquer cette proposition ?',message:selected.kind==='changes'?`Les modifications affichées seront enregistrées dans le projet.${deletions?` Attention : ${deletions} éléments seront supprimés, y compris les enfants listés.`:''} Vérifiez l’aperçu avant de confirmer.`:'Les éléments proposés seront ajoutés au projet. Vérifiez les données, les estimations et les critères avant de confirmer.',confirmLabel:'Appliquer au projet'}))void action(()=>ai.applyGeneration(selected.id,editing?edited||undefined:undefined,preview?.revision),true);}}>Valider et appliquer au projet</button>{!projectAccess(project).admin && <p className="text-xs text-slate-500 mt-2">Application réservée aux administrateurs du projet.</p>}</div>}
          {report && selected.status==='ready' && <div className="flex flex-wrap gap-2 border-t border-slate-200 dark:border-vina-border pt-3">
            {editing && <button disabled={busy} className={button} onClick={()=>void action(()=>ai.reviseReport(selected.id,edited!))}>Enregistrer ma révision</button>}
            {projectAccess(project).admin && !editing && selected.report_state!=='Diffusé' && <button disabled={busy} className={button} onClick={async()=>{const step=selected.report_state==='Brouillon'?'review':selected.report_state==='Relu'?'validate':'publish';if(await confirm({title:'Confirmer cette étape ?',message:step==='publish'?'Le rapport sera marqué diffusé dans VINA. Aucun e-mail ne sera envoyé.':'Confirmez avoir relu le rapport et vérifié ses données sources.',confirmLabel:'Confirmer'}))void action(()=>ai.transitionReport(selected.id,step));}}><ShieldCheck size={14} className="inline mr-1"/>{selected.report_state==='Brouillon'?'Marquer relu':selected.report_state==='Relu'?'Valider le rapport':'Marquer diffusé'}</button>}
            {['Validé','Diffusé'].includes(selected.report_state) && (['pdf','docx','md'] as const).map(format=><button key={format} disabled={busy} className={button} onClick={async()=>{setBusy(true);try{await ai.downloadReport(selected.id,format);}catch(err){setError(message(err));}finally{setBusy(false);}}}><Download size={14} className="inline mr-1"/>{format.toUpperCase()}</button>)}
            {!['Validé','Diffusé'].includes(selected.report_state) && <p className="text-xs text-slate-500 w-full">Exports disponibles après validation humaine.</p>}
          </div>}
        </>}
      </article>
    </div>
  </section>;
};
