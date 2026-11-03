import {projectAccess, canApplyGeneration} from "../../utils/projectAccess";
import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {Bot, Send, Plus, History, RefreshCw, Sparkles, ArrowUpRight, Loader2} from 'lucide-react';
import type {Project} from '../../types';
import type {Generation, SourceContext} from '../../types/ai';
import * as ai from '../../services/ai';
import {AiResponse} from './AiResponse';
import {StructuredValue} from './AiStructuredValue';
import {AiMessageActions} from './AiMessageActions';

const quickStarts=[
  {title:'Faire le point',text:'Fais le point sur l’avancement du projet et les prochaines priorités.'},
  {title:'Planifier mon projet',text:'Propose un plan de projet avec des phases, des tâches et des sous-tâches adaptées.'},
  {title:'Anticiper les risques',text:'Quels sont les risques du projet et comment les anticiper ?'},
  {title:'Améliorer les tâches',text:'Quelles tâches faudrait-il ajouter ou préciser pour mieux organiser ce projet ?'},
];
const failed=(err:unknown)=>err instanceof Error?err.message:'L’assistant est momentanément indisponible.';
const isPending=(job?:Generation)=>!!job&&['pending','running','applying'].includes(job.status);
const inChat=(job:Generation)=>!['report','meeting'].includes(job.kind)&&job.conversation_eligible!==false;
const time=(date:string)=>new Date(date.endsWith('Z')||/[+-]\d\d:\d\d$/.test(date)?date:date+'Z').toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});

function MessageSources({job}: {job:Generation}){
  const [sources,setSources]=useState<SourceContext|null>(null);
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(false);
  const controller=useRef(new AbortController());
  useEffect(()=>{controller.current=new AbortController();return()=>controller.current.abort();},[]);
  async function load(){if(sources||loading)return;setLoading(true);setError('');try{const result=await ai.getGenerationSources(job.id,controller.current.signal);if(!controller.current.signal.aborted)setSources(result);}catch(err){if(!controller.current.signal.aborted)setError(failed(err));}finally{if(!controller.current.signal.aborted)setLoading(false);}}
  return <details className="mt-4 border-t border-slate-200 dark:border-vina-border pt-3" onToggle={e=>{if(e.currentTarget.open)void load();}}><summary className="cursor-pointer text-[11px] text-slate-500 dark:text-vina-muted">Données et références utilisées</summary>{error?<p role="alert" className="text-xs mt-3 text-rose-600 dark:text-rose-300">{error}<button className="underline ml-2" onClick={load}>Réessayer la lecture</button></p>:sources?<div className="mt-3 space-y-2 max-h-80 overflow-y-auto vina-scroll">{Object.entries(sources.sources).map(([ref,record])=><details key={ref} className="rounded-lg bg-slate-50 dark:bg-vina-inset p-3"><summary className="text-xs cursor-pointer font-semibold">{ref}</summary><div className="mt-3"><StructuredValue value={record}/></div></details>)}</div>:<p className="text-xs mt-3">Chargement des références…</p>}</details>;
}

export function AiChat({project,currentUserId,onApplied,initialMessage=''}: {project:Project;currentUserId:string;onApplied:()=>Promise<void>;initialMessage?:string}){
  const [jobs,setJobs]=useState<Generation[]>([]);
  const [anchor,setAnchor]=useState<number|null>(null);
  const [draft,setDraft]=useState(initialMessage);
  const [sendingText,setSendingText]=useState('');
  const [loading,setLoading]=useState(true);
  const [configured,setConfigured]=useState<boolean|null>(null);
  const [model,setModel]=useState('');
  const [error,setError]=useState('');
  const [more,setMore]=useState(false);
  const [cursor,setCursor]=useState<number|undefined>();
  const [historyOpen,setHistoryOpen]=useState(false);
  const scroll=useRef<HTMLDivElement>(null);
  const composer=useRef<HTMLTextAreaElement>(null);
  const alive=useRef(true);
  const stick=useRef(true);
  const autoScrolling=useRef(false);
  const sending=useRef(false);
  const historyRef=useRef<HTMLDivElement>(null);
  const controller=useRef(new AbortController());
  const current=jobs.find(job=>job.id===anchor);
  const waiting=isPending(current);
  const byId=useMemo(()=>new Map(jobs.map(job=>[job.id,job])),[jobs]);
  const thread=useMemo(()=>{
    const turns:Generation[]=[],seen=new Set<number>();let id=anchor;
    while(id!==null&&!seen.has(id)){seen.add(id);const job=byId.get(id);if(!job)break;turns.unshift(job);id=job.reply_to_id??null;}
    return turns;
  },[anchor,byId]);
  function merge(job:Generation){setJobs(old=>[job,...old.filter(j=>j.id!==job.id)].sort((a,b)=>b.id-a.id));}
  useEffect(()=>{
    alive.current=true;controller.current=new AbortController();const signal=controller.current.signal;
    ai.getAiStatus(signal).then(status=>{if(!signal.aborted){setConfigured(status.configured);setModel(status.model||'');}}).catch(err=>{if(!signal.aborted)setError(failed(err));});
    ai.listGenerations(project.id,undefined,signal).then(rows=>{if(!signal.aborted){const conversational=rows.filter(inChat);setJobs(conversational);setAnchor(initialMessage?null:conversational[0]?.id??null);setMore(rows.length===20);setCursor(rows.at(-1)?.id);}}).catch(err=>{if(!signal.aborted)setError(failed(err));}).finally(()=>{if(!signal.aborted)setLoading(false);});
    return()=>{alive.current=false;controller.current.abort();};
  },[project.id]);
  // Retrouver les parents au-delà de la première page, sans charger d'autres projets.
  useEffect(()=>{
    const missing=thread[0]?.reply_to_id;if(!missing||byId.has(missing)||thread.length>=30)return;
    const cancel=new AbortController();
    ai.getGeneration(missing,cancel.signal).then(job=>{if(!cancel.signal.aborted){if(String(job.id_projet)!==project.id)throw new Error('Historique de conversation hors projet.');merge(job);}}).catch(err=>{if(!cancel.signal.aborted)setError(failed(err));});
    return()=>cancel.abort();
  },[thread[0]?.id,thread[0]?.reply_to_id]);
  useEffect(()=>{
    if(!current||!isPending(current)||current.status==='applying')return;
    const cancel=new AbortController();
    ai.waitForGeneration(current.id,cancel.signal,job=>{if(!cancel.signal.aborted)merge(job);}).catch(err=>{if(!cancel.signal.aborted)setError(failed(err));});
    return()=>cancel.abort();
  },[anchor,current?.status==='pending'||current?.status==='running']);
  useLayoutEffect(()=>{
    if(!stick.current||!scroll.current)return;
    const viewport=scroll.current;
    const response=viewport.querySelector<HTMLElement>(`[data-ai-message="${anchor}"]`);
    const longAnswer=current&&!isPending(current)&&response&&response.offsetHeight>viewport.clientHeight-60;
    const top=longAnswer?viewport.scrollTop+response.getBoundingClientRect().top-viewport.getBoundingClientRect().top-16:viewport.scrollHeight;
    // Ajuster avant peinture : deux réponses rapides ne doivent pas interrompre
    // mutuellement leur défilement ni être prises pour un scroll de l'utilisateur.
    autoScrolling.current=true;
    viewport.scrollTo({top,behavior:'auto'});
    const frame=requestAnimationFrame(()=>{autoScrolling.current=false;});
    return()=>{cancelAnimationFrame(frame);autoScrolling.current=false;};
  },[anchor,thread.map(j=>`${j.id}:${j.status}`).join('|'),sendingText]);
  useEffect(()=>{
    if(!historyOpen)return;
    const outside=(e:PointerEvent)=>{if(!historyRef.current?.contains(e.target as Node))setHistoryOpen(false);};
    const escape=(e:KeyboardEvent)=>{if(e.key==='Escape')setHistoryOpen(false);};
    document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);
    return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};
  },[historyOpen]);
  async function send(text=draft,replyTo=anchor){
    text=text.trim();if(!projectAccess(project).ai||!text||sending.current||waiting||configured!==true||loading)return;
    sending.current=true;setSendingText(text);setError('');stick.current=true;
    try{const job=await ai.generate(project.id,{kind:'chat',instructions:text,...(replyTo?{reply_to_id:replyTo}:{})});if(alive.current){merge(job);setAnchor(job.id);setDraft('');}}
    catch(err){if(alive.current){setError(failed(err));setDraft(text);}}
    finally{sending.current=false;if(alive.current){setSendingText('');composer.current?.focus();}}
  }
  async function refresh(){
    setError('');try{const rows=await ai.listGenerations(project.id,undefined,controller.current.signal);if(alive.current){setJobs(old=>[...rows.filter(inChat),...old.filter(j=>!rows.some(row=>row.id===j.id))].sort((a,b)=>b.id-a.id));setMore(rows.length===20);setCursor(rows.at(-1)?.id);}}
    catch(err){if(alive.current)setError(failed(err));}
  }
  const disabled=!projectAccess(project).ai||loading||configured!==true||waiting||!!sendingText;
  return <section aria-label="Chat VINA IA" className="vina-ai-chat flex flex-col flex-1 min-h-0 h-full bg-slate-50/60 dark:bg-vina-canvas">
    <header className="shrink-0 border-b border-slate-200 dark:border-vina-border px-4 sm:px-6 py-3 flex items-center justify-between gap-3 bg-white/80 dark:bg-vina-surface/70">
      <div className="flex items-center gap-3 min-w-0"><div className="w-9 h-9 rounded-xl bg-blue-100 dark:bg-blue-950 flex items-center justify-center text-blue-600 dark:text-vina-link"><Bot size={20}/></div><div className="min-w-0"><h2 className="font-bold text-sm">VINA IA <span className="font-normal text-slate-400 dark:text-vina-muted hidden sm:inline">· votre assistant projet</span></h2><p className="text-[11px] text-slate-500 dark:text-vina-muted truncate" title={model}>{loading?'Chargement de la discussion…':configured?'À votre écoute · contexte du projet':'Configuration du serveur nécessaire'}</p></div></div>
      <div className="flex items-center gap-1 shrink-0"><button type="button" disabled={loading||!!sendingText||waiting} aria-label="Nouvelle discussion IA" title="Nouvelle discussion" className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-vina-raised disabled:opacity-40" onClick={()=>{setAnchor(null);setDraft('');setError('');stick.current=true;composer.current?.focus();}}><Plus size={17}/></button><div className="relative" ref={historyRef}><button aria-label="Historique des discussions IA" aria-expanded={historyOpen} onClick={()=>setHistoryOpen(!historyOpen)} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-vina-raised" title="Historique"><History size={17}/></button>{historyOpen&&<div className="vina-dialog-enter absolute right-0 top-full mt-2 w-[min(20rem,calc(100vw-2rem))] max-h-96 overflow-y-auto rounded-xl border border-slate-200 dark:border-vina-border bg-white dark:bg-vina-surface p-2 z-30 shadow-xl"><div className="flex items-center justify-between p-2"><h3 className="text-xs font-semibold">Discussions du projet</h3><button aria-label="Actualiser l’historique" onClick={refresh} className="p-1"><RefreshCw size={13}/></button></div>{!jobs.length&&<p className="text-xs text-slate-500 dark:text-vina-muted p-2">Aucune discussion pour le moment.</p>}{jobs.map(job=><button key={job.id} className={`w-full text-left p-3 rounded-lg text-xs ${anchor===job.id?'bg-blue-50 dark:bg-blue-950':'hover:bg-slate-50 dark:hover:bg-vina-raised'}`} onClick={()=>{setAnchor(job.id);setHistoryOpen(false);setError('');stick.current=true;}}><span className="block font-semibold truncate">{job.request_text||String(job.output?.titre||job.output?.resume||'Proposition enregistrée')}</span><span className="text-[10px] text-slate-500 dark:text-vina-muted">{new Date(job.created_at).toLocaleDateString('fr-FR')} · {job.status==='applied'?'Appliquée':job.status==='failed'?'Échec':isPending(job)?'En cours':'Réponse disponible'}</span></button>)}{more&&<button className="p-2 text-xs text-blue-600 dark:text-vina-link" onClick={async()=>{try{const rows=await ai.listGenerations(project.id,cursor,controller.current.signal);if(alive.current){setJobs(old=>[...old,...rows.filter(j=>inChat(j)&&!old.some(r=>r.id===j.id))]);setMore(rows.length===20);setCursor(rows.at(-1)?.id);}}catch(err){if(alive.current)setError(failed(err));}}}>Voir les échanges précédents</button>}</div>}</div></div>
    </header>
    <div ref={scroll} onScroll={()=>{const el=scroll.current;if(el&&!autoScrolling.current)stick.current=el.scrollHeight-el.scrollTop-el.clientHeight<120;}} className="vina-scroll flex-1 min-h-0 overflow-y-auto px-4 sm:px-6" role="log" aria-label="Conversation avec VINA IA" aria-live="polite" aria-relevant="additions text">
      <div className="max-w-3xl mx-auto py-6 sm:py-8 space-y-7">
        {!thread.length&&!sendingText&&!loading&&<div className="py-5 sm:py-10"><div className="w-14 h-14 mb-5 rounded-2xl border border-blue-200 dark:border-blue-800/60 bg-blue-50 dark:bg-blue-950/50 flex items-center justify-center"><Sparkles className="text-blue-600 dark:text-vina-link" size={25}/></div><p className="text-xs text-blue-600 dark:text-vina-link font-semibold mb-2">VOTRE COPILOTE VINA</p><h3 className="text-xl sm:text-2xl font-bold leading-snug max-w-lg">Avançons ensemble sur<br className="hidden sm:block"/> {project.title}.</h3><p className="text-sm leading-6 text-slate-500 dark:text-vina-muted mt-3 max-w-xl">Posez une question, préparez votre plan ou demandez une modification. Je vous présente mes propositions ici, avec les actions à vérifier avant de les appliquer.</p><div className="grid sm:grid-cols-2 gap-2.5 mt-6">{quickStarts.map(item=><button key={item.title} disabled={disabled} onClick={()=>{setDraft(item.text);composer.current?.focus();}} className="text-left rounded-xl border border-slate-200 dark:border-vina-border bg-white dark:bg-vina-surface px-4 py-3.5 hover:border-blue-400 dark:hover:border-blue-500 disabled:opacity-40 flex justify-between items-center gap-3"><span className="text-xs font-semibold">{item.title}</span><ArrowUpRight size={14} className="text-slate-400"/></button>)}</div></div>}
        {loading&&<p role="status" className="flex gap-2 text-xs text-slate-500 dark:text-vina-muted"><Loader2 size={15} className="animate-spin"/>Chargement des échanges…</p>}
        {thread.map(job=><React.Fragment key={job.id}>
          <article aria-label={job.author_id!==undefined&&job.author_id!==Number(currentUserId)?"Message d’un membre du projet":"Votre message"} className="flex justify-end"><div className="max-w-[92%] sm:max-w-[85%]"><div className="rounded-2xl rounded-br-md bg-blue-600 text-white px-4 py-3 text-sm leading-6 whitespace-pre-wrap break-words">{job.request_text||'Proposition enregistrée dans le projet'}</div><p className="text-[10px] text-right text-slate-400 dark:text-vina-muted mt-1.5">{job.author_id!==undefined&&job.author_id!==Number(currentUserId)?"Membre du projet":"Vous"} · {time(job.created_at)}</p></div></article>
          <article data-ai-message={job.id} aria-label="Réponse de VINA IA" className="flex items-start gap-2.5 sm:gap-3"><div className="shrink-0 mt-0.5 rounded-xl w-8 h-8 flex items-center justify-center bg-blue-100 dark:bg-blue-950 border border-blue-200 dark:border-blue-800/60"><Bot size={17} className="text-blue-600 dark:text-vina-link"/></div><div className="min-w-0 flex-1"><p className="text-xs font-semibold mb-2 flex gap-2 items-center">VINA IA <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-vina-raised text-slate-500 dark:text-vina-muted font-normal">ASSISTANT</span></p>
            <div className="rounded-2xl rounded-tl-md bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border p-4 sm:p-5 shadow-sm text-slate-700 dark:text-vina-body">
              {isPending(job)?<div role="status" className="flex gap-3 items-center text-sm py-2"><span className="inline-flex gap-1 items-center text-blue-500"><span className="vina-thinking-dot"/><span className="vina-thinking-dot"/><span className="vina-thinking-dot"/></span>Je prépare ma réponse…</div>:job.status==='failed'?<div><p className="text-sm text-rose-600 dark:text-rose-300">{job.error||'Je n’ai pas pu terminer cette réponse.'}</p><p className="text-xs text-slate-500 dark:text-vina-muted mt-2">Votre projet n’a pas été modifié. Vous pouvez reformuler votre message ci-dessous.</p></div>:job.output?<><AiResponse output={job.output}/><AiMessageActions job={job} canApply={canApplyGeneration(project,job)} onUpdate={merge} onApplied={onApplied}/><MessageSources job={job}/></>:<p className="text-sm">Réponse en attente. Retrouvez-la dans l’historique.</p>}
            </div>
            {Array.isArray(job.output?.suggestions)&&job.id===anchor&&<div className="flex flex-wrap gap-2 mt-3">{(job.output.suggestions as string[]).map((text,i)=><button key={i} disabled={disabled} className="text-left text-[11px] leading-5 rounded-xl border border-slate-200 dark:border-vina-border px-3 py-1.5 hover:bg-white dark:hover:bg-vina-surface disabled:opacity-40" onClick={()=>{setDraft(text);composer.current?.focus();}}>{text}</button>)}</div>}
            {job.kind==='question'&&projectAccess(project).ai&&<button className="text-xs text-blue-600 dark:text-vina-link mt-3 inline-flex gap-1 items-center" disabled={disabled} onClick={()=>void send('Prépare les actions concrètes proposées dans ta réponse précédente pour que je puisse les vérifier et les appliquer.',job.id)}><ArrowUpRight size={13}/>Préparer les actions proposées</button>}
          </div></article>
        </React.Fragment>)}
        {sendingText&&<article aria-label="Votre message en cours d’envoi" className="flex justify-end"><div className="max-w-[90%] rounded-2xl rounded-br-md bg-blue-600 text-white px-4 py-3 text-sm whitespace-pre-wrap break-words">{sendingText}</div></article>}
      </div>
    </div>
    <footer className="shrink-0 px-3 sm:px-6 pb-3 pt-2 bg-slate-50 dark:bg-vina-canvas border-t border-slate-200 dark:border-vina-border">
      <div className="max-w-3xl mx-auto">
        {configured===false&&<p role="status" className="text-xs leading-5 text-amber-700 dark:text-amber-200 mb-2">L’IA n’est pas encore configurée sur le serveur. Les échanges enregistrés restent consultables.</p>}
        {error&&<p role="alert" className="text-xs leading-5 text-rose-600 dark:text-rose-300 mb-2">{error}</p>}
        {!projectAccess(project).ai && <p role="status" className="text-xs text-slate-500 dark:text-vina-muted">Votre accès Lecteur permet de consulter les échanges enregistrés. La création et l’application de propositions sont réservées aux droits autorisés.</p>}
        <form hidden={!projectAccess(project).ai} aria-label="Écrire à VINA IA" onSubmit={e=>{e.preventDefault();void send();}} className="rounded-2xl border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-surface p-2.5 shadow-sm focus-within:border-blue-400 dark:focus-within:border-blue-500">
          <textarea ref={composer} aria-label="Message à VINA IA" rows={2} maxLength={12000} value={draft} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();void send();}}} placeholder="Discutez avec VINA IA…" className="vina-ai-composer w-full resize-none bg-transparent! border-0! shadow-none! outline-none! focus-visible:outline-none! text-sm leading-6 px-1 py-0.5 max-h-36" disabled={configured===false}/>
          <div className="flex items-center justify-between gap-2"><span className="text-[10px] text-slate-400 dark:text-vina-muted pl-1">{waiting?'VINA IA vous répond…':<><span className="hidden sm:inline">Entrée pour envoyer · Maj + Entrée pour une ligne</span><span className="sm:hidden">Écrivez votre demande</span></>}</span><button aria-label="Envoyer à VINA IA" title="Envoyer le message" type="submit" disabled={disabled||!draft.trim()} className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white p-2.5 disabled:opacity-40">{sendingText||waiting?<Loader2 size={17} className="animate-spin"/>:<Send size={17}/>}</button></div>
        </form>
        <p className="text-center text-[10px] text-slate-400 dark:text-vina-muted mt-2">Les réponses IA nécessitent votre vérification. Toute application respecte vos droits sur ce projet.</p>
      </div>
    </footer>
  </section>;
}
