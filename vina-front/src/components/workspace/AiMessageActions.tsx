import React, {useEffect, useRef, useState} from 'react';
import {CheckCheck, Eye, Pencil, ShieldCheck} from 'lucide-react';
import type {Generation, JsonObject, ChangePreview} from '../../types/ai';
import * as ai from '../../services/ai';
import {StructuredValue} from './AiStructuredValue';
import {useToast} from '../ToastProvider';

const button='inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-vina-border px-3 py-2 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-vina-raised disabled:opacity-40';

export function AiMessageActions({job,canApply,onUpdate,onApplied}: {job:Generation;canApply:boolean;onUpdate:(job:Generation)=>void;onApplied:()=>Promise<void>}) {
  const {confirm,notify}=useToast();
  const [edited,setEdited]=useState<JsonObject|null>(null);
  const [preview,setPreview]=useState<ChangePreview|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const alive=useRef(true);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  const transactional=['changes','chat'].includes(job.kind);
  const hasActions=transactional?Array.isArray(job.output?.operations)&&job.output.operations.length>0:!['question','report','meeting'].includes(job.kind);
  if(!hasActions)return null;
  if(job.status==='applied')return <div role="status" className="flex gap-2 items-start rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/25 p-3 text-xs text-emerald-800 dark:text-emerald-200"><CheckCheck size={17} className="shrink-0"/><p><strong className="block">Modifications appliquées au projet</strong>{job.applied_entities?.length||0} opérations enregistrées. Le projet a été actualisé.</p></div>;
  if(job.status!=='ready')return null;
  async function inspectChanges(){
    setBusy(true);setError('');setPreview(null);
    try{const result=await ai.previewChanges(job.id,edited||undefined);if(alive.current)setPreview(result);}
    catch(err){if(alive.current)setError(err instanceof Error?err.message:'Aperçu indisponible.');}
    finally{if(alive.current)setBusy(false);}
  }
  async function apply(){
    const deletions=preview?.changes.filter(c=>c.action==='delete').length||0;
    if(!await confirm({title:'Appliquer ces actions au projet ?',message:`Vérifiez les modifications proposées.${deletions?` ${deletions} éléments seront supprimés, y compris les enfants listés dans l’aperçu.`:''} Elles seront enregistrées en une seule opération.`,confirmLabel:'Appliquer au projet',danger:deletions>0}))return;
    setBusy(true);setError('');
    try{
      const result=await ai.applyGeneration(job.id,edited||undefined,preview?.revision);
      if(alive.current){onUpdate(result);setEdited(null);setPreview(null);}
      await onApplied();
      if(alive.current)notify('Modifications appliquées au projet.','success');
    }catch(err){if(alive.current){setError(err instanceof Error?err.message:'Application impossible.');setPreview(null);}}
    finally{if(alive.current)setBusy(false);}
  }
  return <div className="space-y-3 border-t border-slate-200 dark:border-vina-border pt-4 mt-4">
    {canApply&&<div className="flex flex-wrap gap-2">
      {transactional&&<button className={button} disabled={busy} onClick={inspectChanges}><Eye size={14}/>{busy?'Vérification…':'Vérifier l’aperçu des modifications'}</button>}
      <button className={button} disabled={busy} onClick={()=>{setEdited(edited?null:structuredClone(job.output));setPreview(null);}}><Pencil size={13}/>{edited?'Annuler la révision':'Corriger la proposition'}</button>
    </div>}
    {edited&&<section aria-label="Révision de la proposition" className="rounded-xl border border-slate-200 dark:border-vina-border p-4 max-h-96 overflow-y-auto vina-scroll"><StructuredValue value={edited} onChange={value=>{setEdited(value as JsonObject);setPreview(null);}}/></section>}
    {preview&&<section aria-label="Aperçu des modifications" className="rounded-xl border border-blue-200 dark:border-blue-800/60 bg-blue-50/50 dark:bg-vina-inset p-3.5 space-y-3">
      <h4 className="font-semibold text-sm">{preview.changes.length} éléments concernés</h4>
      <p className="text-xs leading-5 text-slate-500 dark:text-vina-muted">{preview.warning}</p>
      {preview.changes.map(change=><details key={change.source} className="rounded-lg bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border p-3">
        <summary className={`cursor-pointer text-xs font-semibold ${change.action==='delete'?'text-rose-600 dark:text-rose-300':''}`}>{change.action==='create'?'Créer':change.action==='update'?'Modifier':'Supprimer'} · {change.source}</summary>
        <div className="grid sm:grid-cols-2 gap-4 mt-4">{([['Avant',change.before],['Après',change.after]] as const).map(([label,value])=><div key={label} className="min-w-0"><h5 className="text-xs font-semibold mb-3">{label}</h5>{value?<StructuredValue value={change.action==='update'?Object.fromEntries(Object.entries(value).filter(([key,v])=>JSON.stringify(v)!==JSON.stringify((label==='Avant'?change.after:change.before)?.[key]))):value}/>:<p className="text-xs text-slate-500 dark:text-vina-muted">{label==='Avant'?'Nouvel élément':'Élément supprimé'}</p>}</div>)}</div>
      </details>)}
      {!preview.changes.length&&<p className="text-xs">Aucune différence détectée. Vous pouvez préciser votre demande dans le chat.</p>}
    </section>}
    {error&&<p role="alert" className="rounded-lg bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-200">{error}</p>}
    <div className="flex flex-wrap gap-2 items-center justify-between"><p className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-vina-muted"><ShieldCheck size={13}/>{canApply?'Votre confirmation est nécessaire avant toute écriture.':'Votre droit ne permet pas d’appliquer ces actions.'}</p><button disabled={!canApply||busy||(transactional&&(!preview||!preview.changes.length))} onClick={apply} className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-2.5 text-xs font-semibold disabled:opacity-40"><CheckCheck size={14}/>Valider et appliquer au projet</button></div>
  </div>;
}
