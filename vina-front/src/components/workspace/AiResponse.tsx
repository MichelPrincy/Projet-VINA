import React from 'react';
import {ArrowRight, Layers3, ListChecks, Plus, Pencil, Trash2, AlertTriangle} from 'lucide-react';
import type {JsonObject} from '../../types/ai';
import {StructuredValue} from './AiStructuredValue';

const ENTITY: Record<string,string> = {projet:'Projet',phase:'Phase',tache:'Tâche',soustache:'Sous-tâche',role:'Rôle',
  cadre:'Cadre logique',objectif:'Objectif',resultat:'Résultat',activite:'Activité',jalon:'Jalon',livrable:'Livrable',
  evaluation:'Évaluation',recommandation:'Recommandation',indicateur:'Indicateur',valeur:'Mesure',risque:'Risque'};

function Inline({text}: {text:string}) {
  return <>{text.split(/(\*\*[^*]+\*\*)/g).map((part,i)=>part.startsWith('**')&&part.endsWith('**')?<strong key={i}>{part.slice(2,-2)}</strong>:<React.Fragment key={i}>{part}</React.Fragment>)}</>;
}

/** Mise en forme limitée et sûre : texte React uniquement, jamais du HTML du fournisseur. */
export function AnswerText({text}: {text:string}) {
  return <div className="space-y-2 text-sm leading-7 break-words">{text.split(/\n\s*\n/).filter(Boolean).map((block,i)=>{
    const lines=block.split('\n');
    if(lines.every(line=>/^\s*(?:[-*•]|\d+[.)])\s+/.test(line)))return <ul key={i} className="list-disc space-y-1 pl-5 marker:text-blue-500">{lines.map((line,j)=><li key={j}><Inline text={line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '')}/></li>)}</ul>;
    if(/^#{1,4}\s/.test(block))return <h4 key={i} className="font-semibold"><Inline text={block.replace(/^#{1,4}\s+/, '')}/></h4>;
    return <p key={i} className="whitespace-pre-wrap"><Inline text={block}/></p>;
  })}</div>;
}

export function AiResponse({output}: {output:JsonObject}) {
  const sections=Array.isArray(output.sections)?output.sections as {titre?:string;texte:string;sources?:string[]}[]:[];
  const operations=Array.isArray(output.operations)?output.operations as {action:string;entity:string;id?:number;data:JsonObject;reason:string}[]:[];
  const narrative=typeof output.reponse==='string'||typeof output.titre==='string';
  const limits=Array.isArray(output.limites)?output.limites as string[]:[];
  const sources=[...new Set([...(Array.isArray(output.sources)?output.sources as string[]:[]),...sections.flatMap(s=>s.sources||[])])];
  return <div className="space-y-5">
    {typeof output.titre==='string'&&<h3 className="font-semibold text-base sm:text-lg leading-snug text-slate-900 dark:text-vina-text">{output.titre}</h3>}
    {typeof output.reponse==='string'&&<AnswerText text={output.reponse}/>}
    {typeof output.resume==='string'&&<AnswerText text={output.resume}/>}
    {sections.map((section,i)=><section key={i} className="space-y-1.5">{section.titre&&<h4 className="font-semibold text-sm text-slate-900 dark:text-vina-text">{section.titre}</h4>}<AnswerText text={section.texte}/></section>)}
    {operations.length>0&&<section aria-label="Actions proposées" className="space-y-2.5">
      <h4 className="flex items-center gap-2 text-xs uppercase tracking-wider font-semibold text-slate-500 dark:text-vina-muted"><ListChecks size={15}/>{operations.length} actions proposées</h4>
      {operations.map((op,i)=>{const Icon=op.action==='delete'?Trash2:op.action==='update'?Pencil:Plus;const title=op.data.title||op.data.nom_phase||op.data.nom_projet||op.data.nom_soustache||op.data.intitule||op.data.libelle||op.data.nom_indicateur||op.data.nom_jalon||op.data.nom_livrable||op.data.nom_role;
        return <div key={i} className="rounded-xl border border-slate-200 dark:border-vina-border bg-slate-50 dark:bg-vina-inset p-3.5">
          <div className="flex items-start gap-3"><span className={`mt-0.5 rounded-lg p-1.5 ${op.action==='delete'?'bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-300':'bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-sky-300'}`}><Icon size={14}/></span><div className="min-w-0 flex-1"><div className="flex flex-wrap gap-x-2 items-center"><span className="text-[10px] uppercase tracking-wide font-semibold text-slate-500 dark:text-vina-muted">{op.action==='delete'?'Supprimer':op.action==='update'?'Modifier':'Créer'} · {ENTITY[op.entity]||op.entity}</span></div><p className="font-semibold text-sm break-words mt-0.5">{typeof title==='string'?title:`${ENTITY[op.entity]||op.entity}${op.id?` · ${op.id}`:''}`}</p><p className="text-xs leading-5 mt-1 text-slate-500 dark:text-vina-muted">{op.reason}</p></div></div>
          {Object.keys(op.data).length>0&&<details className="mt-2 pl-10"><summary className="cursor-pointer text-xs text-blue-600 dark:text-vina-link">Voir les champs proposés</summary><div className="mt-3"><StructuredValue value={op.data}/></div></details>}
        </div>;
      })}
    </section>}
    {Array.isArray(output.phases)&&<div className="space-y-3">{(output.phases as JsonObject[]).map((phase,i)=><section key={i} className="rounded-xl border border-slate-200 dark:border-vina-border p-4"><h4 className="flex gap-2 items-center font-semibold"><Layers3 size={16} className="text-blue-500"/>{String(phase.nom_phase)}</h4>{Array.isArray(phase.tasks)&&<ul className="mt-3 space-y-2 text-sm">{(phase.tasks as JsonObject[]).map((task,j)=><li key={j} className="flex gap-2"><ArrowRight size={14} className="shrink-0 mt-1 text-slate-400"/><div>{String(task.title)}{Array.isArray(task.subtasks)&&<ul className="pl-4 mt-1 list-disc text-xs text-slate-500 dark:text-vina-muted">{task.subtasks.map((s,k)=><li key={k}>{String(s)}</li>)}</ul>}</div></li>)}</ul>}</section>)}</div>}
    {!narrative&&!operations.length&&!Array.isArray(output.phases)&&<StructuredValue value={output}/>}
    {limits.length>0&&<aside className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/25 p-3.5 text-xs text-amber-900 dark:text-amber-200"><h4 className="flex gap-2 items-center font-semibold mb-1.5"><AlertTriangle size={14}/>Points à vérifier</h4><ul className="list-disc pl-4 space-y-1.5">{limits.map((limit,i)=><li key={i}>{limit}</li>)}</ul></aside>}
    {sources.length>0&&<div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500 dark:text-vina-muted"><span className="mr-1">Sources</span>{sources.map(source=><span key={source} className="rounded-md border border-slate-200 dark:border-vina-border px-1.5 py-0.5">{source}</span>)}</div>}
  </div>;
}
