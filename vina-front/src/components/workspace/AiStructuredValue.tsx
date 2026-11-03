import React from 'react';

const LABELS: Record<string,string> = {nom_phase:'Phase', tasks:'Tâches', subtasks:'Sous-tâches', title:'Titre',
  detail:'Description', charge_estimee:'Charge estimée à vérifier', priorite:'Priorité', date_debut:'Début', date_fin:'Fin',
  due_date:'Échéance', commentaires:'Commentaires', criteres:'Critères', critere:'Critère', score:'Note proposée',
  argumentaire:'Argumentaire', risks:'Risques', intitule:'Intitulé', impact:'Impact', probabilite:'Probabilité',
  plan_mitigation:'Plan de mitigation', indicators:'Indicateurs', nom_indicateur:'Indicateur', valeur_reference:'Référence',
  valeur_cible:'Cible proposée', date_cible:'Date cible', source_verification:'Source de vérification',
  objectif_general:'Objectif général', objectifs_specifiques:'Objectifs spécifiques', resultats:'Résultats',
  activites:'Activités', libelle:'Libellé', recommendations:'Recommandations', titre:'Titre', sections:'Sections',
  texte:'Texte', sources:'Références sources', limites:'Limites', phases:'Phases', resume:'Résumé',
  operations:'Modifications proposées', action:'Action', entity:'Élément', id:'Identifiant', ref:'Référence locale',
  data:'Champs concernés', reason:'Justification', statut:'Statut', nom_projet:'Nom du projet', id_phase:'Phase',
  id_role:'Rôle', id_tache:'Tâche parente', status_s:'Terminée', nom_soustache:'Sous-tâche'};
const input = 'w-full rounded-lg border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-canvas p-2 text-sm text-slate-900 dark:text-vina-text';

/** Affichage et révision des structures proposées, sans HTML issu du modèle. */
export function StructuredValue({value, onChange, path=''}: {value: unknown; onChange?: (v: unknown) => void; path?: string}) {
  if (Array.isArray(value)) return <div className="space-y-3">{value.map((item, i) => <div key={i} className="border-l-2 border-blue-300 dark:border-blue-800 pl-3">
    <StructuredValue value={item} path={path} onChange={onChange ? next => onChange(value.map((old,j) => i===j ? next : old)) : undefined}/>
    {onChange && <div className="mt-1 flex gap-3 text-xs"><button type="button" className="text-rose-600" onClick={() => onChange(value.filter((_,j) => i!==j))}>Retirer</button><button type="button" className="text-blue-600" onClick={() => onChange([...value, structuredClone(item)])}>Dupliquer</button></div>}
  </div>)}{value.length===0 && <p className="text-xs text-slate-500">Aucun élément.</p>}</div>;
  if (value && typeof value==='object') return <div className="space-y-3">{Object.entries(value).map(([key, val]) => <div key={key}>
    <div className="text-xs font-semibold text-slate-500 mb-1">{LABELS[key] || key.replace(/_/g,' ')}</div>
    <StructuredValue path={key} value={val} onChange={onChange ? next => onChange({...value, [key]:next}) : undefined}/>
  </div>)}</div>;
  if (!onChange) return <div className="text-sm whitespace-pre-wrap break-words">{value === null ? 'Non renseigné' : path==='action' ? ({create:'Créer',update:'Modifier',delete:'Supprimer'}[String(value)] || String(value)) : String(value)}</div>;
  if (typeof value==='boolean') return <input aria-label={LABELS[path] || path} type="checkbox" checked={value} onChange={e=>onChange(e.target.checked)}/>;
  if (typeof value==='number') return <input aria-label={LABELS[path] || path} className={input} type="number" step="any" value={value} onChange={e=>onChange(e.target.value==='' ? null : Number(e.target.value))}/>;
  return <textarea aria-label={LABELS[path] || path} className={input} rows={path==='texte'||path==='argumentaire' ? 3 : 2} value={String(value ?? '')} onChange={e=>onChange(e.target.value)}/>;
}

