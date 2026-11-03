# IA, suggestions, rapports et alertes VINA

> Mise à jour des droits : les contrôles historiques « propriétaire » sont remplacés
> par les trois privilèges par projet. Administrateurs : gestion complète et droits ;
> éditeurs : planning et collaboration ; lecteurs : consultation. Voir
> `backend-Vina/docs/DROITS-PROJETS.md` pour la politique et les contrats actuels.


Implémentation backend du 2 novembre 2026. Le frontend a ensuite été raccordé à la demande explicite de l'utilisateur ; voir ../../vina-front/docs/INTEGRATION-BACKEND.md.

## Activation

Les variables sont ajoutées à `backend-Vina/.env` et `.env.example`. Insérer la clé
dans `AI_API_KEY`, puis redémarrer le backend. Ne pas envoyer la clé dans une requête
du navigateur. Le fichier `.env` existant est déjà versionné : conserver la vraie clé
hors des commits, de préférence dans `.env.local` (prioritaire et ignoré par Git).

```dotenv
AI_API_KEY=
AI_PROVIDER=auto
AI_BASE_URL=
AI_MODEL=
AI_TIMEOUT_SECONDS=60
AI_MAX_TOKENS=4096
AI_MAX_CONTEXT_CHARS=60000
AI_JSON_MODE=false
AI_ALERT_SCAN_SECONDS=3600
```

Avec `auto`, une clé préfixée `xai-` sélectionne Grok, une clé préfixée `nvapi-`
sélectionne NVIDIA. Autrement, renseigner l'URL de base et le modèle ; la clé seule
ne contient pas ces informations. Réglages explicites disponibles :

| Fournisseur | AI_PROVIDER | URL par défaut | Modèle par défaut |
|---|---|---|---|
| Grok / xAI | grok (ou xai) | https://api.x.ai/v1 | grok-4 |
| NVIDIA NIM | nvidia | https://integrate.api.nvidia.com/v1 | meta/llama-3.1-70b-instruct |
| Autre API compatible | custom | renseigner AI_BASE_URL | renseigner AI_MODEL |

`AI_BASE_URL` et `AI_MODEL` permettent de remplacer les préréglages. L'URL doit
être la base, par exemple `https://mon-fournisseur.example/v1` ; le backend ajoute
`/chat/completions`. HTTPS est requis, sauf pour un serveur local sur localhost.
Les redirections HTTP ne sont pas suivies avec la clé. Le fournisseur doit accepter
le protocole Chat Completions avec authentification Bearer et les sorties textuelles
JSON demandées par les prompts. Les API natives qui utilisent un autre protocole
nécessitent un adaptateur supplémentaire. L'accès réel au modèle dépend du compte,
de ses quotas et du catalogue du fournisseur.

Contrats vérifiés dans les documentations officielles :
[Grok Chat Completions](https://docs.x.ai/developers/model-capabilities/text/comparison),
[NVIDIA Llama](https://docs.api.nvidia.com/nim/reference/meta-llama-3_1-70b-infer).
Les préréglages ne constituent pas une garantie de disponibilité future du modèle.

Les dépendances Word/PDF sont installées dans le venv et ajoutées à requirements.txt.
La migration `f2b9a74d6801` a été appliquée et vérifiée sur PostgreSQL local.
Pour une autre installation, depuis backend-Vina :

```powershell
venv/Scripts/python.exe -m pip install -r requirements.txt
venv/Scripts/python.exe -m alembic upgrade head
venv/Scripts/python.exe -m uvicorn app.main:app --reload
```

Tester `GET /api/v1/ai/status` avec le JWT utilisateur : `configured` indique si les
paramètres sont présents et cohérents, sans contacter le fournisseur ni exposer la clé.
Les API existantes restent utilisables sans clé IA ; une génération sans clé répond 503.

## Génération et application des suggestions

Le frontend actif utilise maintenant le [chat conversationnel](IA-CHAT.md) :
`kind=chat` et `reply_to_id` pour poursuivre un échange avec ses actions validables.

Le mode CRUD ajouté ensuite est décrit dans [IA-ACTIONS.md](IA-ACTIONS.md) :
`kind=changes`, aperçu avant/après et confirmation avec révision de l'état courant.

Toutes les routes exigent le JWT VINA et les permissions du projet. Exemple :

```http
POST /api/v1/ai/projects/1/generations
Authorization: Bearer <JWT>
Content-Type: application/json

{"kind":"plan","instructions":"Préparer un projet de formation avec conception, réalisation et recette."}
```

La réponse 202 fournit `id` et `status=pending`. Consulter ensuite
`GET /api/v1/ai/generations/{id}` jusqu'à `ready` ou `failed`. Le traitement s'exécute
en arrière-plan avec une session DB distincte. Les propositions sont persistées ;
aucune donnée du projet n'est modifiée par la génération.

| kind | Proposition | Périmètre facultatif / requis |
|---|---|---|
| chat | réponse organisée, sections, sources et commandes facultatives | instructions : message ; reply_to_id : parent facultatif |
| changes | créations, modifications et suppressions métier | propriétaire ; aperçu avant application |
| plan | phases, tâches et sous-tâches imbriquées | instructions : brief ou TDR texte |
| phases | phases et tâches éventuelles | instructions |
| tasks | tâches et sous-tâches | phase_id facultatif |
| subtasks | sous-tâches d'une tâche | task_id requis |
| evaluation | grille des six critères OCDE et argumentaires | projet ; application en Brouillon |
| risks | risques/problèmes, impact, probabilité, mitigation | aucun responsable attribué par l'IA |
| indicators | référence, cible, unité, fréquence, source | valeurs proposées à vérifier humainement |
| framework | objectif général, objectifs, résultats, activités | création seulement si aucun cadre n'existe |
| recommendations | recommandations | evaluation_id requis, évaluation non archivée |
| report | rapport d'avancement qualitatif et sources | circuit de validation ci-dessous |
| meeting | synthèse des notes de réunion | notes dans instructions |
| question | réponse sourcée sur le projet | question dans instructions |

Les schémas de sortie détaillés sont dans `app/schemas/ai_schema.py`. Les dates
des tâches restent en texte (100 caractères maximum). Les estimations ou objectifs
proposés par le modèle sont des suggestions, pas des données constatées.

Pour appliquer une proposition prête, le **propriétaire** du projet confirme :

```http
POST /api/v1/ai/generations/{id}/apply
Content-Type: application/json

{"confirm":true}
```

Un champ `output` peut contenir une version complète corrigée par l'humain, selon
le même schéma. L'application recontrôle les permissions, les ressources parentes
et le schéma. Elle s'exécute dans une transaction et retourne `applied_entities`.
Une seconde application est refusée avec 409 : pas de doublon de plan.
Les membres peuvent générer/lire les suggestions consultatives, mais les commandes
`changes`, leur aperçu et toute application sont réservés au propriétaire.

## Assistant de portefeuille et traçabilité

```http
POST /api/v1/ai/assistant
Content-Type: application/json

{"question":"Quels projets ont des tâches ouvertes ?","project_ids":[1,2]}
```

Chaque projet demandé doit être accessible. Maximum dix projets par demande.
Cette route crée également un job 202, uniquement en lecture. Les accès à tous les
projets sont revérifiés lors de la consultation, y compris si un membre a été retiré.
`GET /ai/generations/{id}/sources` expose l'instantané des enregistrements transmis.
La liste `/ai/projects/{id}/generations?limit=20&before_id=...` est paginée.

Le contexte contient uniquement des champs métier sélectionnés : aucun mot de passe,
JWT, secret, annuaire ou identité d'évaluateur. Les IDs de membres/responsables et
les liens parents nécessaires au CRUD sont inclus. Le modèle prépare des commandes
d'un registre fermé, exécutées par le serveur après confirmation ; aucun SQL libre.
Les briefs et notes sont traités comme données non fiables par le
prompt versionné `app/prompts/vina-v1.txt`. Les réponses sont validées par schéma,
et les références inconnues sont refusées. Une évaluation proposée concerne le
projet et demeure un brouillon ; aucune note automatique des personnes.

Les narrations sont qualitatives : les chiffres restent dans l'annexe générée par
le serveur à partir de l'instantané. Les chiffres dans le texte narratif sont refusés.
Ce contrôle ne remplace pas une relecture de l'exactitude du raisonnement et des
affirmations qualitatives du modèle.

## Rapports, comptes rendus et exports

Les jobs `report` et `meeting` utilisent ce circuit propriétaire :

1. `PUT /ai/reports/{id}` avec `{"confirm":true,"output":{...}}` : révision d'un brouillon ou rapport relu ; retour à Brouillon, version précédente conservée dans l'historique.
2. `POST /ai/reports/{id}/transition` avec `{"action":"review","confirm":true}` : Brouillon → Relu.
3. Même route avec `action=validate` : Relu → Validé.
4. Même route avec `action=publish` : Validé → Diffusé.

L'export `/ai/reports/{id}/export?format=pdf` accepte `pdf`, `docx`, `md`.
Il est interdit avant validation. Il inclut la synthèse, les limites et les données
sources figées ; aucun nouvel appel IA à l'export. Une version validée n'est plus
éditable : générer un nouveau rapport pour la réviser. `Diffusé` indique un état
consultable dans VINA ; aucun envoi e-mail ou publication externe n'est effectué.

## Moteur d'alertes et santé

Indépendant de la clé IA. Règles déclaratives dans `app/core/alert_rules.json` :

- tâche non terminée ou jalon non atteint dont l'échéance est passée ; orange, puis rouge après sept jours ;
- indicateur sous sa cible après la date cible, y compris cible décroissante ;
- risque non clôturé avec criticité ≥9 ou escalade demandée ; rouge ;
- date textuelle non interprétable : demande de clarification, sans inventer de retard.

Les dates ISO, JJ/MM/AAAA, JJ-MM-AAAA et AAAA/MM/JJ sont interprétées ; les textes
libres restent conservés. Le calendrier des règles est UTC. Une date à l'échéance du
jour n'est pas encore considérée en retard. Santé : rouge si un événement rouge,
sinon orange si événements, sinon vert. Chaque événement expose règle, source et
valeurs déclenchantes. La santé calculée est fournie par la nouvelle API ; le champ
manuel historique `Projet.sante` n'est pas écrasé.

| Route sous /api/v1 | Rôle |
|---|---|
| GET /alerts/projects/{id}/health | calcul courant justifié |
| POST /alerts/projects/{id}/refresh | recalcul et synchronisation persistée |
| GET /alerts/projects/{id}?active=true | notifications internes du projet, synchronisées |
| POST /alerts/{id}/acknowledge | marquer traitée ; la cause reste active tant qu'elle existe |

Le scan de tous les projets démarre avec FastAPI et se répète selon
`AI_ALERT_SCAN_SECONDS`. Une même règle/source n'est pas dupliquée. Une cause
disparue résout l'événement ; une réapparition le réactive. La liste est également
synchronisée à la lecture. Pas d'envoi d'e-mail dans ce lot. Le budget consommé,
absent du modèle, ne donne lieu à aucun calcul financier fictif ; la trajectoire
périodique des indicateurs reste à développer.

## Limites d'exploitation et vérification

Deux générations simultanées et vingt demandes par heure/utilisateur. Les demandes
trop volumineuses sont refusées avant l'appel IA ; pas de troncature silencieuse.
Timeout et taille de sortie sont bornés ; aucun nouvel essai payant automatique.
`GET /ai/usage` retourne le nombre de demandes et les tokens rapportés ce mois pour
l'utilisateur connecté. Une consommation non renvoyée par le fournisseur reste inconnue.
Il n'existe pas encore de facturation ou plafond monétaire mensuel garanti.

Les BackgroundTasks restent dans le processus API : un redémarrage peut interrompre
une génération. Une prochaine demande marque les jobs vieux de dix minutes comme
échoués ; pas de reprise payante automatique. Pour une file durable multi-machines,
prévoir un worker dédié. Les contraintes DB évitent les applications de suggestions
et événements dupliqués ; le scan périodique peut tourner dans chaque worker.

Tests : `venv/Scripts/python.exe -m unittest discover -s tests`.
Les appels IA sont simulés : aucun accès à un fournisseur payant pendant les tests.
La migration et un scénario génération/application ont aussi été vérifiés sur le
PostgreSQL local dans une transaction de test annulée. Le test réel du fournisseur
reste à faire après insertion de votre clé et sélection d'un modèle autorisé.
