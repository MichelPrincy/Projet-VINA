# Actions IA sur le projet — 2 novembre 2026

> Mise à jour des droits : les contrôles historiques « propriétaire » sont remplacés
> par les trois privilèges par projet. Administrateurs : gestion complète et droits ;
> éditeurs : planning et collaboration ; lecteurs : consultation. Voir
> `backend-Vina/docs/DROITS-PROJETS.md` pour la politique et les contrats actuels.


À la demande explicite de l'utilisateur, l'IA peut désormais préparer des créations,
modifications et suppressions. Le cadrage PDF initial prévoyait des outils en lecture
seule ; cette extension vient de la demande utilisateur, pas d'une instruction du PDF.
La confirmation du propriétaire dans l'application reste nécessaire.

## Utilisation

Dans l'Atelier IA, choisir **Modifier le projet avec l'IA (créer, modifier, supprimer)**,
décrire les changements puis préparer la proposition. Vérifier l'aperçu avant/après,
relire les suppressions et leurs enfants, puis confirmer **Appliquer au projet**.
Le frontend recharge le projet depuis le backend après application.

Les réponses de type `question` restent consultatives. Un bouton permet de reprendre
leurs suggestions comme brief d'une nouvelle proposition d'actions. Les anciens
messages disant que l'IA ne peut pas écrire sont conservés dans l'historique ; générer
une nouvelle proposition avec le nouveau mode. Le prompt courant est identifié par
`vina-v2-actions`. Redémarrer le backend s'il ne fonctionne pas avec le rechargement.

## Périmètre

| Élément | Opérations |
|---|---|
| Projet courant | modifier titre, clé, description, client, dates, budget, statut, typologie, santé manuelle, équipe |
| Phases, tâches et sous-tâches | créer, modifier, supprimer ; phase/rôle, statut Kanban, dates libres, charge et priorité |
| Rôles | créer, modifier, supprimer ; membres de l'équipe et couleur existante |
| Cadre, objectifs, résultats, activités | créer, modifier, supprimer ; champs de matrice inclus |
| Jalons, livrables | créer, modifier, supprimer |
| Évaluations | créer/modifier/supprimer les brouillons ; critères OCDE et argumentaires via la liste `criteres` |
| Recommandations | créer, modifier, supprimer selon la machine à états existante |
| Indicateurs | créer, modifier la définition, supprimer avec aperçu du journal concerné |
| Valeurs d'indicateur | ajouter une saisie tracée ; historique non réécrit |
| Risques/problèmes | créer, modifier, supprimer ; mitigation, statut, responsable, escalade |

La suppression du projet entier et les transitions de validation/archivage d'une
évaluation restent sur leurs écrans dédiés. Les comptes utilisateurs, secrets,
droits globaux et messages du chat ne sont pas des propriétés modifiables par l'IA.
La progression et le score global sont calculés côté serveur ; la valeur actuelle
d'un indicateur passe par son journal. Les évaluations validées ne sont pas réécrites.

## Contrat HTTP

1. `POST /api/v1/ai/projects/{project_id}/generations` avec
   `{"kind":"changes","instructions":"Créer une phase de recette et déplacer la tâche existante dedans"}`.
2. Consulter le job par `GET /api/v1/ai/generations/{id}` jusqu'à `ready`.
3. `POST /api/v1/ai/generations/{id}/preview` avec `{"confirm":true}` et éventuellement
   `output` corrigé. Retour : `revision`, `changes` (source/action/before/after),
   `entities` et avertissement sur les suppressions et identifiants provisoires.
4. `POST /api/v1/ai/generations/{id}/apply` avec
   `{"confirm":true,"revision":"empreinte retournée par l'aperçu"}` ; transmettre le
   même `output` si l'aperçu portait sur une correction humaine.

Exemple de sortie `changes` :

```json
{
  "resume": "Préparer la recette",
  "operations": [
    {"action":"create","entity":"phase","ref":"recette","data":{"nom_phase":"Recette"},"reason":"Regrouper les vérifications"},
    {"action":"update","entity":"tache","id":12,"data":{"id_phase":"$recette","statut":"en_cours"},"reason":"Démarrer la vérification demandée"}
  ]
}
```

L'identifiant 12 doit réellement appartenir au projet courant. Les références `$ref`
permettent de créer parents et enfants dans un même lot, sans inventer des identifiants.
Le serveur injecte l'identifiant du projet ; les champs inconnus sont rejetés.
Maximum 60 opérations par proposition. Le catalogue de schémas des commandes est
construit depuis les contrats CRUD existants puis transmis au fournisseur.

## Exécution et intégrité

`app/services/ai_actions.py` possède un registre fermé de handlers métier. Aucun SQL,
URL d'outil ou nom de fonction arbitraire ne vient du modèle. Une façade de session
transforme les `commit` des CRUD historiques en `flush` ; l'appelant conserve une
seule transaction. Les droits et règles métier des handlers restent actifs.

L'aperçu exécute ce même code dans un SAVEPOINT annulé. Il inclut les modifications
indirectes visibles dans le contexte, notamment les suppressions en cascade. Sur
PostgreSQL, les séquences peuvent avancer pendant un aperçu : les nouveaux IDs sont
explicitement provisoires. Aucune ligne métier proposée n'est conservée par l'aperçu.

À l'application : propriétaire requis, cloisonnement de toutes les références,
vérification des membres/couleurs, tailles des colonnes, champs obligatoires, nombres
finis, charge/budget positifs, règles de brouillon et machines à états existantes.
Une ancienne référence interprojets sur une phase ou un rôle bloque sa suppression
pour éviter de modifier indirectement les tâches d'un autre projet.
L'empreinte de l'aperçu lie l'état courant du projet à la proposition exacte : changement
du projet ou du contenu → 409 et nouvel aperçu requis. Les lignes connues sont
verrouillées sur PostgreSQL ; l'application unique conserve son compare-and-set.
Toute erreur annule le lot, y compris le statut `applying` du job.

`applied_entities` indique `type`, `id`, `action`. `validation_history` conserve les
valeurs avant/après avec l'auteur et l'horodatage. Aucun nouvel appel fournisseur
n'est nécessaire pour prévisualiser ou appliquer. Pas de migration supplémentaire :
les colonnes JSON et le type de génération existants conviennent.

Le contexte inclut désormais les liens parents, rôles, IDs de membres/responsables,
couleurs et journal KPI nécessaires au CRUD. Il exclut mots de passe, JWT, clés,
e-mails et annuaire global. Les règles d'accès sont revérifiées à chaque consultation.

## Vérifications

`tests/test_ai_actions.py` couvre aperçu annulé, création avec références, modifications
des domaines, suppressions/cascades, critères à IDs stables, refus interprojets,
membre non propriétaire, données invalides, aperçu périmé, application unique et
retour arrière après une première écriture réussie.

`venv/Scripts/python.exe -m tests.verify_ai_actions_postgres` a également vérifié sur
PostgreSQL local un aperçu sans écriture persistante puis création/modification/
suppression et audit, le tout dans une transaction externe annulée. Aucun appel
fournisseur ni modification métier conservée. Les tests navigateur simulent l'API ;
la qualité des propositions d'un fournisseur réel n'est pas évaluée par ces tests.
