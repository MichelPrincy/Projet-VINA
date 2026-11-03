# Assistant conversationnel — 2 novembre 2026

> Mise à jour des droits : les contrôles historiques « propriétaire » sont remplacés
> par les trois privilèges par projet. Administrateurs : gestion complète et droits ;
> éditeurs : planning et collaboration ; lecteurs : consultation. Voir
> `backend-Vina/docs/DROITS-PROJETS.md` pour la politique et les contrats actuels.


Extension demandée par l'utilisateur : intégrer l'Atelier VINA IA dans le chat avec
des réponses lisibles et organisées. Le frontend actif utilise désormais `kind=chat`.
Les types de génération précédents restent compatibles, notamment les rapports.

## Échange HTTP

```http
POST /api/v1/ai/projects/1/generations
Content-Type: application/json

{"kind":"chat","instructions":"Ajoute aussi une tâche de recette à cette phase","reply_to_id":42}
```

Le premier message omet `reply_to_id`. Le job est consulté comme avant jusqu'à
`ready` ou `failed`. La réponse `ChatOutput` contient :

- `titre`, `reponse`, `sources` : réponse directe et références vérifiées ;
- `sections` : sections titrées avec texte et sources ;
- `operations` : commandes facultatives du registre fermé existant ;
- `suggestions` : au plus quatre courtes amorces de messages suivants ;
- `limites` : réserves explicites sur les données et propositions.

Une question peut produire `operations=[]`. Une demande de modification peut
produire des opérations ; aperçu, confirmation propriétaire, révision et transaction
restent identiques au mode `changes` décrit dans [IA-ACTIONS.md](IA-ACTIONS.md).
Une réponse sans action ne peut pas être appliquée. Les membres peuvent discuter
et proposer ; l'aperçu et l'application restent réservés au propriétaire.

## Contexte et contrôles

Le serveur reconstruit au plus **douze échanges précédents** en suivant les parents
persistés. Le contexte inclut le texte utilisateur, la réponse structurée, son statut
réel et les entités effectivement appliquées. Il charge aussi l'état courant du projet
pour distinguer une proposition de données déjà enregistrées. Les références locales
d'une proposition non appliquée ne deviennent pas des identifiants réels.

Chaque parent est recontrôlé : même projet, projet accessible, génération terminée,
pas de comparaison multi-projets. Parent inconnu → 404 ; hors périmètre → 403 ;
réponse encore en cours → 409. Les historiques client arbitraires sont rejetés par
le schéma strict. La taille du contexte avec conversation est bornée par
AI_MAX_CONTEXT_CHARS ; un dépassement donne 413 avant appel fournisseur.

Les sources du texte et des sections doivent appartenir à l'instantané courant du
job. Les nombres doivent être justifiés ou présentés comme estimations dans le
prompt ; cette règle sémantique ne remplace pas une relecture humaine. Les schémas
historiques de rapports/questions gardent leur règle de narration qualitative.

Les jobs exposent désormais `request_text`, `reply_to_id`, `conversation_eligible`
et `author_id` pour distinguer les demandes de l'utilisateur courant de celles des
autres membres dans cet historique partagé.
Ce dernier vaut faux pour les comparaisons multi-projets, exclues du fil d'un projet.
Les textes et fils persistent dans les colonnes JSON déjà présentes : aucune nouvelle
migration. Les discussions sont des données du projet, visibles selon ses droits ;
aucune confidentialité individuelle supplémentaire n'est introduite.

Prompt courant : `vina-v3-chat`. Redémarrer le backend sans rechargement automatique
pour charger le nouveau prompt. Les anciens jobs sont conservés.

## Vérification

`tests/test_ai_chat.py` : réponse sans écriture, suivi d'une action réellement appliquée,
proposition non appliquée identifiée comme telle, membre sans droit d'application,
cloisonnement y compris propriétaire commun et comparaison multi-projets, parent en
cours/inconnu, historique falsifié, message vide, source inconnue et contexte trop long.

La suite globale a passé **221 tests** ; les huit tests conversationnels ont été
relancés après ajout de `conversation_eligible`. Fournisseur simulé. Le script
`tests/verify_ai_actions_postgres.py` vérifie également les commandes d'une réponse
`chat`, leur audit et leur état appliqué dans la conversation, puis annule sa
transaction externe. Aucune donnée de test conservée, aucun appel IA payant.
