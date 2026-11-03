import React from 'react';
import type {Generation, SourceContext} from '../../types/ai';
import {StructuredValue} from './AiStructuredValue';
import {AiResponse} from './AiResponse';

export function GenerationContent({job, sources, loadSources}: {job: Generation; sources: SourceContext | null; loadSources: () => void}) {
  return <div className="space-y-4">
    {job.output && <AiResponse output={job.output}/>}
    <details onToggle={e => {if (e.currentTarget.open && !sources) loadSources();}} className="rounded-lg border border-slate-200 dark:border-vina-border p-3">
      <summary className="cursor-pointer text-sm font-semibold">Données et références utilisées</summary>
      {sources ? <div className="space-y-3 mt-3">{Object.entries(sources.sources).map(([ref, data]) => <section key={ref} className="rounded bg-slate-50 dark:bg-vina-canvas p-3"><h4 className="font-mono text-xs text-blue-600 mb-2">{ref}</h4><StructuredValue value={data}/></section>)}{sources.notes && <section><h4>Notes de réunion</h4><p className="whitespace-pre-wrap text-sm">{sources.notes}</p></section>}</div> : <p className="text-sm mt-2">Chargement des sources…</p>}
    </details>
  </div>;
}

