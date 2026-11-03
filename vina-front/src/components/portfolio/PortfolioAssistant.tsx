import {projectAccess} from "../../utils/projectAccess";
import React, {useEffect, useRef, useState} from 'react';
import {Bot, X, Loader2} from 'lucide-react';
import type {Project} from '../../types';
import type {Generation, SourceContext} from '../../types/ai';
import * as ai from '../../services/ai';
import {GenerationContent} from '../workspace/AiGenerationContent';

export function PortfolioAssistant({projects,onClose}: {projects: Project[]; onClose:()=>void}) {
  const [ids,setIds]=useState<number[]>([]);
  const [question,setQuestion]=useState('');
  const [job,setJob]=useState<Generation|null>(null);
  const [sources,setSources]=useState<SourceContext|null>(null);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [configured,setConfigured]=useState<boolean|null>(null);
  const controller=useRef(new AbortController());
  useEffect(()=>{
    controller.current=new AbortController();
    ai.getAiStatus(controller.current.signal).then(s=>setConfigured(s.configured)).catch(err=>{if(!controller.current.signal.aborted)setError(err.message);});
    const close=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose();};
    window.addEventListener('keydown',close);
    return()=>{controller.current.abort();window.removeEventListener('keydown',close);};
  },[]);
  async function submit(e:React.FormEvent){
    e.preventDefault();if(busy)return;setBusy(true);setError('');setSources(null);
    const signal=controller.current.signal;
    try{const pending=await ai.askPortfolio(ids,question);if(signal.aborted)return;setJob(pending);await ai.waitForGeneration(pending.id,signal,next=>{if(!signal.aborted)setJob(next);});}
    catch(err){if(!signal.aborted)setError(err instanceof Error?err.message:'Assistant indisponible.');}
    finally{if(!signal.aborted)setBusy(false);}
  }
  return <div className="fixed inset-0 z-50 bg-black/60 p-3 sm:p-6 flex justify-center items-center" role="dialog" aria-modal="true" aria-label="Assistant de portefeuille">
    <section className="vina-dialog-enter w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-vina-surface text-slate-900 dark:text-vina-text p-5 space-y-4">
      <header className="flex justify-between"><h2 className="font-bold flex gap-2"><Bot className="text-amber-500"/>Assistant de portefeuille</h2><button onClick={onClose} aria-label="Fermer l’assistant"><X/></button></header>
      <p className="text-sm text-slate-500">Choisissez au maximum dix projets accessibles. Les réponses sont sourcées et ne modifient aucune donnée.</p>
      {configured===false && <p className="text-sm text-amber-600">La clé IA doit être configurée côté serveur avant de lancer une demande.</p>}
      <form className="space-y-3" onSubmit={submit}><fieldset className="grid sm:grid-cols-2 gap-2 border rounded-lg p-3"><legend className="text-sm px-1">Projets à analyser ({ids.length}/10)</legend>{projects.filter(p=>p.status!=='Archivé' && projectAccess(p).ai).map(p=><label key={p.id} className="flex gap-2 text-sm"><input type="checkbox" checked={ids.includes(Number(p.id))} disabled={busy||(!ids.includes(Number(p.id))&&ids.length>=10)} onChange={e=>setIds(old=>e.target.checked?[...old,Number(p.id)]:old.filter(id=>id!==Number(p.id)))}/>{p.title}</label>)}</fieldset>
        <label className="text-sm block">Question<textarea className="block w-full p-3 mt-1 border rounded-lg bg-white dark:bg-vina-canvas" rows={3} required maxLength={4000} value={question} onChange={e=>setQuestion(e.target.value)}/></label>
        <button className="bg-blue-600 text-white rounded-lg p-3 text-sm disabled:opacity-50" disabled={configured!==true||busy||ids.length===0}>{busy?<Loader2 className="inline animate-spin mr-1" size={16}/>:null}Interroger le portefeuille</button>
      </form>
      {error && <p role="alert" className="text-rose-600">{error}</p>}
      {job?.output && <GenerationContent job={job} sources={sources} loadSources={()=>ai.getGenerationSources(job.id,controller.current.signal).then(setSources).catch(err=>{if(!controller.current.signal.aborted)setError(err.message);})}/>}
      {job && <p className="text-xs text-slate-500">Demande n°{job.id} · {job.status}. Elle reste enregistrée dans l’historique IA du premier projet sélectionné.</p>}
    </section>
  </div>;
}
