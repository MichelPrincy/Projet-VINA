export type GenerationKind = 'chat' | 'changes' | 'plan' | 'phases' | 'tasks' | 'subtasks' | 'evaluation' | 'risks' | 'indicators' | 'framework' | 'recommendations' | 'report' | 'meeting' | 'question';
export type JsonObject = Record<string, unknown>;
export interface GenerationRequest {
  kind: GenerationKind;
  instructions: string;
  phase_id?: number;
  task_id?: number;
  evaluation_id?: number;
  reply_to_id?: number;
}
export interface Generation {
  id: number;
  id_projet: number;
  kind: GenerationKind;
  request_text?: string;
  reply_to_id?: number | null;
  conversation_eligible?: boolean;
  author_id?: number;
  status: 'pending' | 'running' | 'ready' | 'failed' | 'applying' | 'applied';
  report_state: 'Brouillon' | 'Relu' | 'Validé' | 'Diffusé';
  output: JsonObject | null;
  error: string | null;
  model: string | null;
  created_at: string;
  applied_at: string | null;
  applied_entities: {type: string; id: number; action?: 'create' | 'update' | 'delete'}[] | null;
  usage: {total_tokens?: number} | null;
  validation_history: {action: string; user_id: number; at: string; previous_output?: JsonObject}[];
}
export interface SourceContext { project_ids: number[]; sources: Record<string, JsonObject>; notes?: string; }
export interface ChangePreview {
  revision: string;
  changes: {source: string; action: 'create' | 'update' | 'delete'; before: JsonObject | null; after: JsonObject | null}[];
  warning: string;
}
export interface Narrative { titre: string; sections: {texte: string; sources: string[]}[]; limites: string[]; }
export interface HealthEvent {
  type_alerte: string; entity_key: string; severity: 'orange' | 'rouge';
  regle_declenchante: string; details: JsonObject;
}
export interface ProjectHealth {
  id_projet: number; sante: 'vert' | 'orange' | 'rouge'; rule_version: string;
  calculated_at: string; events: HealthEvent[]; limites: string[];
}
export interface ProjectAlert extends HealthEvent {
  id_alerte: number; id_projet: number; active: boolean;
  statut: 'non_lue' | 'traitee' | 'resolue'; date_declenchement: string | null;
}
