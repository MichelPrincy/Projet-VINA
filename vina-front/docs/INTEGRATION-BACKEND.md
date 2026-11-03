# Intégration frontend/backend VINA

Les finitions visuelles ajoutées ensuite sont décrites dans [FLUIDITE.md](FLUIDITE.md).
L'ancien atelier est maintenant intégré au [Chat VINA IA](CHAT-IA.md), accessible
depuis le panneau Chat ; le mode de demande est déterminé par l'assistant.
Le nouveau parcours [inscription et équipe](INSCRIPTION-EQUIPE.md) ajoute lien de
vérification, questionnaire avant création du compte, profil IA persistant et invitations
Gmail à accepter ; le sélecteur des vues est désormais un menu repliable.
Le thème sombre est décrit dans [MODE-SOMBRE.md](MODE-SOMBRE.md). L'Atelier IA propose
maintenant le CRUD du projet avec aperçu et confirmation propriétaire : voir
[IA-ACTIONS.md](../../backend-Vina/docs/IA-ACTIONS.md). Le projet est rechargé après
application ; une réponse consultative peut être reprise comme brief d'actions.

Mise à jour du 2 novembre 2026, après autorisation explicite d'examiner le frontend.

## Problème initial résolu

L'entrée App, l'authentification, le client API et les types actifs provenaient de
FORMA-IA ; les composants VINA présents dans le même dossier ne pouvaient pas
compiler et n'étaient pas accessibles. Le contrôle TypeScript échouait notamment
sur Project, User, apiFetch, fetchUsers et les types de suivi-évaluation.

Le parcours VINA est rétabli à partir des composants déjà présents. Les sources
FORMA-IA n'ont pas été supprimées : entrée/authentification dans src/legacy,
autres composants conservés, client et types distincts. L'ancien README est conservé
dans README-FORMA-IA.md. Le client VINA est src/services/vinaApi.ts ;
ses types métier sont dans src/types/vina.ts et src/types/ai.ts.

## Mises à jour appliquées

### Authentification et accès

Utilisation du JSON de connexion `{login, motdepasse}` et des routes `/users`.
Envoi du Bearer à chaque requête métier et téléchargement. Un 401 protégé efface
le token et ramène à la connexion, y compris pendant l'ouverture d'un projet.
Un 403 affiche le refus sans déconnecter. Les erreurs FastAPI sont rendues lisibles.
Pas de relance automatique d'une mutation après une erreur réseau, pour éviter de
créer deux fois un élément dont la première réponse a été perdue.

Le client utilise un délai de requête borné. Les générations longues sont consultées
par identifiant, sans relancer d'appel payant. La consultation est annulée au changement
de projet ou à la fermeture de la vue ; la génération continue côté serveur.
Une réponse tardive d'un ancien projet ne remplace plus le projet courant.

L'équipe, l'application d'une suggestion et la validation des rapports sont réservées
au propriétaire dans l'interface, en complément des contrôles serveur. Les membres
conservent les opérations métier autorisées dans leur projet. Aucun niveau d'accès
supplémentaire n'est accordé par un rôle professionnel conservé localement.

### Dates et évaluations

Suppression de l'ajout automatique de T00:00:00, des troncatures à dix caractères
et des messages conseillant un retour du backend à datetime. Les dates début/fin/
échéance des tâches sont conservées telles quelles. Les champs de saisie acceptent
le texte, limité à 100 caractères pour les tâches et 50 pour les autres dates métier.
Une modification de tâche permet de corriger ses trois dates.

Les comparaisons de chronologie des phases/projets portent uniquement sur les
formats interprétables. Un texte libre n'est pas rejeté par comparaison alphabétique.
Les évaluations existantes restent raccordées aux routes de correction des critères,
avec notes/argumentaires et statut ; l'identifiant des critères est géré par le serveur.

### IA, rapports et sources

Dans l'espace projet, le sélecteur de vue donne accès à Atelier IA, Rapports IA et
Alertes sur ordinateur comme sur mobile. L'atelier expose les douze types du backend,
les sélecteurs de tâche/phase/évaluation requis et un brief ou des notes de réunion.

Les propositions et les données sources sont affichées en composants React, sans
exécution d'HTML fourni par le modèle. Les valeurs peuvent être relues et corrigées
avant confirmation. L'application est une action explicite du propriétaire ; son
résultat déclenche une relecture complète du projet, y compris phases, tâches,
sous-tâches, évaluations, KPI et risques. Les éléments appliqués ne sont pas recréés
en local. L'historique paginé conserve l'état et permet de reprendre la consultation.

Les rapports exposent la relecture, la validation et l'état de diffusion. Les exports
Word/PDF/Markdown passent par une requête authentifiée puis un téléchargement Blob ;
ils ne sont proposés qu'après validation. Le libellé de diffusion précise qu'aucun
e-mail n'est envoyé. Les rapports validés ne peuvent plus être édités.

Dans le portefeuille, l'assistant permet de sélectionner jusqu'à dix projets
accessibles, poser une question et consulter ses sources, sans appliquer de modification.
Si le serveur n'a pas de clé IA, un message explique la configuration manquante et
la génération est désactivée ; les anciens résultats restent consultables.

### Santé et alertes

Suppression des scores artificiels dérivés du champ manuel de santé. La couleur
affichée provient de /alerts/projects/{id}/health. Le portefeuille indique combien
de projets calculés sont sans alerte ; une valeur inconnue reste indisponible.
Le budget consommé absent n'est plus présenté comme zéro dépensé.

Le panneau des alertes consulte les causes et règles, permet l'acquittement et
l'affichage des événements résolus. Un événement acquitté garde sa cause visible.
La vue s'actualise périodiquement lorsqu'elle est visible et sur demande.

## Vérification

npm run check : typage TypeScript et build Vite.
npm run test:e2e : dix scénarios sur ordinateur et mobile, soit vingt tests.
Scénarios : connexion VINA, dates libres et envoi du Bearer, proposition/application
unique/rechargement, restrictions membre, validation et téléchargement d'un rapport,
alertes, clé IA absente, 403 sans déconnexion, JWT expiré et assistant de portefeuille.

Le navigateur utilise une API simulée pour ces tests. Aucun utilisateur réel ni
fournisseur payant n'est appelé. Les captures ordinateur/mobile sont examinées pour
la lisibilité et l'absence de débordement global. Les anciens tests backend ne sont
pas remplacés par ces vérifications frontend.

Les dépendances nécessaires manquantes ont été installées et le lock npm actualisé.
Les alertes de sécurité découvertes ont été corrigées : mise à jour compatible de
Vite/transitives et override qs dans la même version majeure. L'installation finale
ne signalait aucune vulnérabilité au 2 novembre 2026. package-lock.json est le
lock utilisé ; le vieux bun.lock n'a pas été utilisé pour ces validations.

## Améliorations utiles après cette intégration

1. **Recette réelle avec la clé IA et plusieurs comptes** : vérifier les réponses du
   modèle choisi, les propositions volumineuses et les droits sur un vrai portefeuille.
   Les tests simulés vérifient le raccordement, pas la qualité d'un fournisseur réel.
2. **Formulaires de révision IA plus guidés** : l'éditeur structuré fonctionne pour
   tous les schémas ; des formulaires dédiés par type avec listes de statuts/priorités,
   erreurs associées au champ et ajout d'éléments vides amélioreraient l'ergonomie.
3. **Accessibilité complète** : compléter les associations label/champ des anciens
   formulaires, la gestion du focus de toutes les modales et un parcours Kanban clavier
   équivalent au glisser-déposer. La carte projet et la navigation mobile sont déjà utilisables.
4. **Performance et données partagées** : regrouper la santé du portefeuille dans une
   API backend consolidée et ajouter un cache de requêtes avec invalidation. Aujourd'hui
   la santé est chargée par projet, et les panneaux métier relisent leurs données après IA.
5. **Nettoyage du périmètre historique** : séparer définitivement FORMA-IA en un autre
   projet/package, retirer les composants et dépendances inutilisés après décision
   produit et choisir un seul gestionnaire de dépendances (npm ou bun).
6. **Notifications globales et préférences** : compteur persistant dans le portefeuille,
   filtrage des alertes et abonnements. Les notifications e-mail, le budget consommé,
   les cinq rôles métier et les liens de portail exigent d'abord les fonctions backend
   correspondantes ; l'interface ne doit pas les simuler.

Ces points sont des améliorations de confort, de qualité ou des extensions métier.
Les parcours raccordés ci-dessus sont utilisables avec les API backend déjà mises en place.
