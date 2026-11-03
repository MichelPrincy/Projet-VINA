# Chat VINA IA — 2 novembre 2026

> Mise à jour des droits : les contrôles historiques « propriétaire » sont remplacés
> par les trois privilèges par projet. Administrateurs : gestion complète et droits ;
> éditeurs : planning et collaboration ; lecteurs : consultation. Voir
> `backend-Vina/docs/DROITS-PROJETS.md` pour la politique et les contrats actuels.


L'ancien Atelier IA est remplacé dans le parcours actif par une conversation.
Depuis le panneau Chat : **Équipe / VINA IA / Planning**, choisir **VINA IA**.
Le sélecteur des vues donne également accès au **Chat VINA IA**. Sur mobile, le
bouton Chat ouvre les mêmes entrées puis la conversation occupe l'espace principal.

L'utilisateur écrit naturellement, sans choisir un type de génération. L'assistant
peut répondre à une question, proposer une organisation ou préparer des commandes
CRUD dans le même fil. Les bulles distinguent les messages de l'utilisateur et les
réponses IA ; titres, sections, listes, limites et sources organisent les réponses.
Les champs techniques restent dans les détails des cartes d'actions et des sources.
Le rendu utilise des éléments React ; aucun HTML du fournisseur n'est interprété.

Les actions sont présentées dans la réponse concernée : aperçu avant/après,
correction facultative, confirmation propriétaire, puis état appliqué et rechargement
du projet. Les discussions d'équipe continuent à utiliser le chat WebSocket humain ;
les messages IA passent par l'API des générations et ne sont pas envoyés à un canal d'équipe.

La saisie reste en bas, le fil défile indépendamment. Entrée envoie, Maj+Entrée ajoute
une ligne ; la composition IME n'envoie pas prématurément. Les amorces et suggestions
remplissent le brouillon sans appel payant implicite. Les longues réponses s'ouvrent
à leur début ; remonter dans le fil suspend le suivi automatique. Les animations
respectent les préférences de mouvements réduits.

L'historique permet de rouvrir un échange et ses parents. Nouvelle discussion démarre
un autre fil sans effacer les précédents. L'historique est celui du projet, accessible
aux personnes autorisées ; il ne s'agit pas d'une messagerie privée. Les rapports et
comparaisons multi-projets gardent leurs vues dédiées. Les modules du chat et des
rapports sont chargés à l'ouverture pour limiter le chargement initial du Kanban.

## Contrat et mémoire de conversation

Voir [backend : IA-CHAT.md](../../backend-Vina/docs/IA-CHAT.md).
`kind=chat`, `instructions` et `reply_to_id` facultatif remplacent le choix technique
de type côté utilisateur. `request_text`, `reply_to_id` et `conversation_eligible`
sont renvoyés dans les jobs. Le serveur reconstruit le contexte à partir des jobs
autorisés ; le navigateur ne fabrique pas un historique système pour le fournisseur.

Les générations pending/running sont consultées sans relancer leur création.
Changer de vue annule la consultation locale, pas le job serveur. Aucun renvoi
automatique d'une requête payante. La saisie est préservée en cas d'erreur d'envoi.
Le projet conserve ses règles d'accès, d'aperçu, de validation et de transaction.

## Vérifications

TypeScript et build de production vérifiés. Les scénarios navigateur couvrent le
chat sur ordinateur et mobile : entrée depuis le panneau Chat, deux messages avec
`reply_to_id`, réponses organisées, historique après changement de vue, nouveau fil,
retour à un échange antérieur, thèmes et saisie visible. Les parcours de création et
de modification depuis une réponse vérifient aussi annulation, aperçu et application.
API et fournisseur simulés pendant ces tests ; capturer et examiner les deux thèmes
ne constitue pas un audit complet d'accessibilité.
