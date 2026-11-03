import {apiFetch, apiBlob} from './vinaApi';
import type {Generation, GenerationRequest, JsonObject, SourceContext, ChangePreview} from '../types/ai';

export const getAiStatus = (signal?: AbortSignal) => apiFetch<{configured: boolean; message?: string; model?: string}>('/ai/status', {signal});
export const getAiUsage = () => apiFetch<{generations: number; tokens_reported: number; usage_unknown: number; hourly_request_limit: number; inflight_limit: number}>('/ai/usage');
export const listGenerations = (projectId: string, before?: number, signal?: AbortSignal) => apiFetch<Generation[]>(`/ai/projects/${projectId}/generations?limit=20${before ? `&before_id=${before}` : ''}`, {signal});
export const getGeneration = (id: number, signal?: AbortSignal) => apiFetch<Generation>(`/ai/generations/${id}`, {signal});
export const getGenerationSources = (id: number, signal?: AbortSignal) => apiFetch<SourceContext>(`/ai/generations/${id}/sources`, {signal});
export const generate = (id: string, input: GenerationRequest) => apiFetch<Generation>(`/ai/projects/${id}/generations`, {method: 'POST', body: JSON.stringify(input)});
export const askPortfolio = (projectIds: number[], question: string) => apiFetch<Generation>('/ai/assistant', {method: 'POST', body: JSON.stringify({project_ids: projectIds, question})});
export const applyGeneration = (id: number, output?: JsonObject, revision?: string) => apiFetch<Generation>(`/ai/generations/${id}/apply`, {method: 'POST', body: JSON.stringify({confirm: true, ...(output ? {output} : {}), ...(revision ? {revision} : {})})});
export const previewChanges = (id: number, output?: JsonObject) => apiFetch<ChangePreview>(`/ai/generations/${id}/preview`, {method: 'POST', body: JSON.stringify({confirm:true, ...(output ? {output} : {})})});
export const reviseReport = (id: number, output: JsonObject) => apiFetch<Generation>(`/ai/reports/${id}`, {method: 'PUT', body: JSON.stringify({confirm: true, output})});
export const transitionReport = (id: number, action: 'review' | 'validate' | 'publish') => apiFetch<Generation>(`/ai/reports/${id}/transition`, {method: 'POST', body: JSON.stringify({confirm: true, action})});

export async function downloadReport(id: number, format: 'md' | 'pdf' | 'docx') {
  const blob = await apiBlob(`/ai/reports/${id}/export?format=${format}`);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = `vina-rapport-${id}.${format}`;
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const delay = (ms: number, signal: AbortSignal) => new Promise<void>((resolve, reject) => {
  const stop = () => { clearTimeout(timer); reject(new DOMException('Annulé', 'AbortError')); };
  const timer = setTimeout(() => { signal.removeEventListener('abort', stop); resolve(); }, ms);
  if (signal.aborted) stop(); else signal.addEventListener('abort', stop, {once: true});
});

/** Consulter le même job, sans jamais relancer une génération payante. */
export async function waitForGeneration(id: number, signal: AbortSignal, onProgress?: (job: Generation) => void): Promise<Generation> {
  const deadline = Date.now() + 240000;
  while (!signal.aborted) {
    const job = await getGeneration(id, signal);
    onProgress?.(job);
    if (job.status === 'failed') throw new Error(job.error || 'La génération IA a échoué.');
    if (job.status === 'ready' || job.status === 'applied') return job;
    if (Date.now() >= deadline) throw new Error('Le traitement continue sur le serveur. Actualisez l’historique pour retrouver son résultat.');
    await delay(1500, signal);
  }
  throw new DOMException('Annulé', 'AbortError');
}
