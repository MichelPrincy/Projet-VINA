# Inventaire des API VINA

État du code au 2 novembre 2026. Extraction AST, routes montées dans `app/api/router.py` vérifiées manuellement.

Préfixe HTTP et WebSocket : `/api/v1`. Les barres obliques finales font partie des déclarations.

`GET /` : public, état simple de l'API. FastAPI expose aussi `/docs`, `/redoc`, `/openapi.json` par défaut.

102 opérations HTTP métier et 1 WebSocket.

## Catalogue

| Méthode | Chemin | Contrôle effectif | Source |
|---|---|---|---|
| GET | `/api/v1/ai/status` | JWT (routeur parent) | `app/api/endpoints/ai.py:19` |
| GET | `/api/v1/ai/usage` | JWT (routeur parent) | `app/api/endpoints/ai.py:29` |
| POST | `/api/v1/ai/projects/{project_id}/generations` | JWT + admin/éditeur pour planning/chat/question ; admin pour les autres types | `app/api/endpoints/ai.py:40` |
| POST | `/api/v1/ai/assistant` | JWT + admin/éditeur sur chacun des projets sélectionnés | `app/api/endpoints/ai.py:48` |
| GET | `/api/v1/ai/projects/{project_id}/generations` | JWT + appartenance projet(s), consultation | `app/api/endpoints/ai.py:57` |
| GET | `/api/v1/ai/generations/{job_id}` | JWT + appartenance projet(s), consultation | `app/api/endpoints/ai.py:71` |
| GET | `/api/v1/ai/generations/{job_id}/sources` | JWT + appartenance projet(s), consultation | `app/api/endpoints/ai.py:76` |
| POST | `/api/v1/ai/generations/{job_id}/apply` | JWT + admin ; éditeur limité à phase/tâche/sous-tâche (chaque opération vérifiée) | `app/api/endpoints/ai.py:84` |
| POST | `/api/v1/ai/generations/{job_id}/preview` | JWT + admin ; éditeur limité à phase/tâche/sous-tâche (chaque opération vérifiée) | `app/api/endpoints/ai.py:91` |
| PUT | `/api/v1/ai/reports/{job_id}` | JWT + administrateur du projet | `app/api/endpoints/ai.py:107` |
| POST | `/api/v1/ai/reports/{job_id}/transition` | JWT + administrateur du projet | `app/api/endpoints/ai.py:129` |
| GET | `/api/v1/ai/reports/{job_id}/export` | JWT + appartenance projet(s), consultation | `app/api/endpoints/ai.py:148` |
| GET | `/api/v1/alerts/projects/{project_id}/health` | JWT + appartenance projet(s), consultation | `app/api/endpoints/alerts.py:13` |
| POST | `/api/v1/alerts/projects/{project_id}/refresh` | JWT + administrateur du projet | `app/api/endpoints/alerts.py:19` |
| GET | `/api/v1/alerts/projects/{project_id}` | JWT + appartenance projet(s), consultation | `app/api/endpoints/alerts.py:25` |
| POST | `/api/v1/alerts/{alert_id}/acknowledge` | JWT + administrateur du projet | `app/api/endpoints/alerts.py:34` |
| GET | `/api/v1/chat/history/{project_id}` | JWT + appartenance projet(s), consultation | `app/api/endpoints/chat.py:70` |
| WEBSOCKET | `/api/v1/chat/ws/{project_id}` | JWT + membre ; émission admin/éditeur ; jeton/droits relus à chaque message et diffusion | `app/api/endpoints/chat.py:112` |
| GET | `/api/v1/evaluations/project/{project_id}` | JWT + appartenance projet(s), consultation | `app/api/endpoints/evaluations.py:78` |
| POST | `/api/v1/evaluations/` | JWT + administrateur du projet | `app/api/endpoints/evaluations.py:93` |
| PUT | `/api/v1/evaluations/{evaluation_id}` | JWT + administrateur du projet | `app/api/endpoints/evaluations.py:122` |
| DELETE | `/api/v1/evaluations/{evaluation_id}` | JWT + administrateur du projet | `app/api/endpoints/evaluations.py:179` |
| POST | `/api/v1/evaluations/{evaluation_id}/recommandations` | JWT + administrateur du projet | `app/api/endpoints/evaluations.py:205` |
| PUT | `/api/v1/evaluations/recommandations/{recommandation_id}` | JWT + administrateur du projet | `app/api/endpoints/evaluations.py:225` |
| DELETE | `/api/v1/evaluations/recommandations/{recommandation_id}` | JWT + administrateur du projet | `app/api/endpoints/evaluations.py:254` |
| GET | `/api/v1/evaluations/indicateurs/project/{project_id}` | JWT + appartenance projet(s), consultation | `app/api/endpoints/evaluations.py:276` |
| POST | `/api/v1/evaluations/indicateurs` | JWT + administrateur du projet | `app/api/endpoints/evaluations.py:286` |
| PUT | `/api/v1/evaluations/indicateurs/{indicateur_id}` | JWT + administrateur du projet | `app/api/endpoints/evaluations.py:300` |
| DELETE | `/api/v1/evaluations/indicateurs/{indicateur_id}` | JWT + administrateur du projet | `app/api/endpoints/evaluations.py:315` |
| POST | `/api/v1/evaluations/indicateurs/{indicateur_id}/valeurs` | JWT + administrateur du projet | `app/api/endpoints/evaluations.py:332` |
| GET | `/api/v1/evaluations/indicateurs/{indicateur_id}/valeurs` | JWT + appartenance projet(s), consultation | `app/api/endpoints/evaluations.py:355` |
| GET | `/api/v1/evaluations/risques/project/{project_id}` | JWT + appartenance projet(s), consultation | `app/api/endpoints/evaluations.py:375` |
| POST | `/api/v1/evaluations/risques` | JWT + administrateur du projet | `app/api/endpoints/evaluations.py:385` |
| PUT | `/api/v1/evaluations/risques/{risque_id}` | JWT + administrateur du projet | `app/api/endpoints/evaluations.py:400` |
| DELETE | `/api/v1/evaluations/risques/{risque_id}` | JWT + administrateur du projet | `app/api/endpoints/evaluations.py:419` |
| GET | `/api/v1/framework/cadre-logique/projet/{project_id}` | JWT + appartenance projet(s), consultation | `app/api/endpoints/framework.py:49` |
| POST | `/api/v1/framework/cadre-logique` | JWT + administrateur du projet | `app/api/endpoints/framework.py:62` |
| PUT | `/api/v1/framework/cadre-logique/{cadre_id}` | JWT + administrateur du projet | `app/api/endpoints/framework.py:80` |
| POST | `/api/v1/framework/objectifs-specifiques` | JWT + administrateur du projet | `app/api/endpoints/framework.py:97` |
| PUT | `/api/v1/framework/objectifs-specifiques/{objectif_id}` | JWT + administrateur du projet | `app/api/endpoints/framework.py:111` |
| DELETE | `/api/v1/framework/objectifs-specifiques/{objectif_id}` | JWT + administrateur du projet | `app/api/endpoints/framework.py:124` |
| POST | `/api/v1/framework/resultats` | JWT + administrateur du projet | `app/api/endpoints/framework.py:139` |
| PUT | `/api/v1/framework/resultats/{resultat_id}` | JWT + administrateur du projet | `app/api/endpoints/framework.py:153` |
| DELETE | `/api/v1/framework/resultats/{resultat_id}` | JWT + administrateur du projet | `app/api/endpoints/framework.py:166` |
| POST | `/api/v1/framework/activites` | JWT + administrateur du projet | `app/api/endpoints/framework.py:181` |
| PUT | `/api/v1/framework/activites/{activite_id}` | JWT + administrateur du projet | `app/api/endpoints/framework.py:195` |
| DELETE | `/api/v1/framework/activites/{activite_id}` | JWT + administrateur du projet | `app/api/endpoints/framework.py:208` |
| GET | `/api/v1/framework/jalons/projet/{project_id}` | JWT + appartenance projet(s), consultation | `app/api/endpoints/framework.py:223` |
| GET | `/api/v1/framework/jalons/phase/{phase_id}` | JWT + appartenance projet(s), consultation | `app/api/endpoints/framework.py:239` |
| POST | `/api/v1/framework/jalons` | JWT + administrateur du projet | `app/api/endpoints/framework.py:249` |
| PUT | `/api/v1/framework/jalons/{jalon_id}` | JWT + administrateur du projet | `app/api/endpoints/framework.py:263` |
| DELETE | `/api/v1/framework/jalons/{jalon_id}` | JWT + administrateur du projet | `app/api/endpoints/framework.py:281` |
| POST | `/api/v1/framework/jalons/{jalon_id}/livrables` | JWT + administrateur du projet | `app/api/endpoints/framework.py:296` |
| PUT | `/api/v1/framework/livrables/{livrable_id}` | JWT + administrateur du projet | `app/api/endpoints/framework.py:310` |
| DELETE | `/api/v1/framework/livrables/{livrable_id}` | JWT + administrateur du projet | `app/api/endpoints/framework.py:323` |
| POST | `/api/v1/users/registration/inspect` | Public | `app/api/endpoints/mail.py:16` |
| POST | `/api/v1/users/registration/complete` | Public | `app/api/endpoints/mail.py:23` |
| POST | `/api/v1/invitations/inspect` | Public | `app/api/endpoints/mail.py:29` |
| POST | `/api/v1/invitations/accept` | JWT du destinataire + invitation valide ; droit fixé par un admin du projet | `app/api/endpoints/mail.py:40` |
| GET | `/api/v1/projects/{project_id}/invitations` | JWT + administrateur du projet (créateur ou délégué) | `app/api/endpoints/mail.py:53` |
| POST | `/api/v1/projects/{project_id}/invitations` | JWT + administrateur du projet (créateur ou délégué) | `app/api/endpoints/mail.py:59` |
| POST | `/api/v1/invitations/{invitation_id}/resend` | JWT + administrateur du projet (créateur ou délégué) | `app/api/endpoints/mail.py:73` |
| DELETE | `/api/v1/invitations/{invitation_id}` | JWT + administrateur du projet (créateur ou délégué) | `app/api/endpoints/mail.py:79` |
| PATCH | `/api/v1/invitations/{invitation_id}/privilege` | JWT + administrateur du projet (créateur ou délégué) | `app/api/endpoints/mail.py:88` |
| GET | `/api/v1/users/me/mail-account` | JWT (routeur parent) | `app/api/endpoints/mail.py:99` |
| PUT | `/api/v1/users/me/mail-account` | JWT (routeur parent) | `app/api/endpoints/mail.py:104` |
| DELETE | `/api/v1/users/me/mail-account` | JWT (routeur parent) | `app/api/endpoints/mail.py:120` |
| PUT | `/api/v1/users/me/onboarding` | JWT (routeur parent) | `app/api/endpoints/mail.py:128` |
| DELETE | `/api/v1/projects/{project_id}/members/{member_id}` | JWT + administrateur du projet (créateur ou délégué) | `app/api/endpoints/mail.py:136` |
| PATCH | `/api/v1/projects/{project_id}/members/{member_id}/privilege` | JWT + administrateur du projet (créateur ou délégué) | `app/api/endpoints/mail.py:151` |
| GET | `/api/v1/phases/project/{project_id}` | JWT + appartenance projet(s), consultation | `app/api/endpoints/phases.py:16` |
| POST | `/api/v1/phases/` | JWT + administrateur ou éditeur du projet | `app/api/endpoints/phases.py:26` |
| GET | `/api/v1/phases/{phase_id}` | JWT + appartenance projet(s), consultation | `app/api/endpoints/phases.py:40` |
| PUT | `/api/v1/phases/{phase_id}` | JWT + administrateur ou éditeur du projet | `app/api/endpoints/phases.py:53` |
| DELETE | `/api/v1/phases/{phase_id}` | JWT + administrateur ou éditeur du projet | `app/api/endpoints/phases.py:73` |
| GET | `/api/v1/projects/` | JWT + filtre propriétaire/membre | `app/api/endpoints/projects.py:61` |
| POST | `/api/v1/projects/` | JWT ; propriétaire imposé au compte connecté | `app/api/endpoints/projects.py:84` |
| GET | `/api/v1/projects/{project_id}` | JWT + appartenance projet(s), consultation | `app/api/endpoints/projects.py:102` |
| DELETE | `/api/v1/projects/{project_id}` | JWT + administrateur du projet | `app/api/endpoints/projects.py:112` |
| PUT | `/api/v1/projects/{project_id}` | JWT + administrateur du projet | `app/api/endpoints/projects.py:124` |
| POST | `/api/v1/roles/` | JWT + administrateur du projet | `app/api/endpoints/role.py:16` |
| GET | `/api/v1/roles/projet/{id_projet}` | JWT + appartenance projet(s), consultation | `app/api/endpoints/role.py:40` |
| PUT | `/api/v1/roles/{id_role}` | JWT + administrateur du projet | `app/api/endpoints/role.py:49` |
| DELETE | `/api/v1/roles/{id_role}` | JWT + administrateur du projet | `app/api/endpoints/role.py:72` |
| GET | `/api/v1/tasks/` | JWT + appartenance projet(s), consultation | `app/api/endpoints/tasks.py:44` |
| POST | `/api/v1/tasks/` | JWT + administrateur ou éditeur du projet | `app/api/endpoints/tasks.py:61` |
| GET | `/api/v1/tasks/{task_id}` | JWT + appartenance projet(s), consultation | `app/api/endpoints/tasks.py:77` |
| PUT | `/api/v1/tasks/{task_id}` | JWT + administrateur ou éditeur du projet | `app/api/endpoints/tasks.py:90` |
| PATCH | `/api/v1/tasks/{task_id}/status` | JWT + administrateur ou éditeur du projet | `app/api/endpoints/tasks.py:114` |
| DELETE | `/api/v1/tasks/{task_id}` | JWT + administrateur ou éditeur du projet | `app/api/endpoints/tasks.py:131` |
| POST | `/api/v1/tasks/{task_id}/subtasks` | JWT + administrateur ou éditeur du projet | `app/api/endpoints/tasks.py:151` |
| GET | `/api/v1/tasks/{task_id}/subtasks` | JWT + appartenance projet(s), consultation | `app/api/endpoints/tasks.py:169` |
| PUT | `/api/v1/tasks/subtasks/{subtask_id}` | JWT + administrateur ou éditeur du projet | `app/api/endpoints/tasks.py:183` |
| DELETE | `/api/v1/tasks/subtasks/{subtask_id}` | JWT + administrateur ou éditeur du projet | `app/api/endpoints/tasks.py:203` |
| PATCH | `/api/v1/tasks/subtasks/{subtask_id}/toggle` | JWT + administrateur ou éditeur du projet | `app/api/endpoints/tasks.py:219` |
| POST | `/api/v1/users/` | Public | `app/api/endpoints/users.py:39` |
| POST | `/api/v1/users/login` | Public | `app/api/endpoints/users.py:45` |
| GET | `/api/v1/users/` | JWT (routeur parent) | `app/api/endpoints/users.py:71` |
| GET | `/api/v1/users/me` | JWT (routeur parent) | `app/api/endpoints/users.py:77` |
| GET | `/api/v1/users/email/{email}` | JWT (routeur parent) | `app/api/endpoints/users.py:83` |
| GET | `/api/v1/users/{user_id}` | JWT (routeur parent) | `app/api/endpoints/users.py:95` |
| PUT | `/api/v1/users/{user_id}` | JWT + soi-même ou administrateur | `app/api/endpoints/users.py:107` |
| DELETE | `/api/v1/users/{user_id}` | JWT + soi-même ou administrateur | `app/api/endpoints/users.py:182` |

## Paramètres et réponses

Signatures Python exactes : les `Depends` sont des dépendances serveur, pas des champs du corps JSON. Les schémas sont détaillés dans CONTRATS.md. La présence d'un JWT ne garantit pas l'autorisation sur la ressource.

### GET /api/v1/ai/status

ai_status

```python
ai_status(user: Utilisateur=Depends(get_current_user))
```

Réponse : `JSON ou document selon la route` ; succès : `200`.

### GET /api/v1/ai/usage

usage

```python
usage(db: Session=Depends(get_db), user: Utilisateur=Depends(get_current_user))
```

Réponse : `JSON ou document selon la route` ; succès : `200`.

### POST /api/v1/ai/projects/{project_id}/generations

generate

```python
generate(project_id: int, request: GenerationRequest, background: BackgroundTasks, db: Session=Depends(get_db), user: Utilisateur=Depends(get_current_user))
```

Réponse : `JSON ou document selon la route` ; succès : `202`.

### POST /api/v1/ai/assistant

portfolio_question

```python
portfolio_question(request: PortfolioQuestion, background: BackgroundTasks, db: Session=Depends(get_db), user: Utilisateur=Depends(get_current_user))
```

Réponse : `JSON ou document selon la route` ; succès : `202`.

### GET /api/v1/ai/projects/{project_id}/generations

history

```python
history(project_id: int, limit: int=20, before_id: int | None=None, db: Session=Depends(get_db), user: Utilisateur=Depends(get_current_user))
```

Réponse : `JSON ou document selon la route` ; succès : `200`.

### GET /api/v1/ai/generations/{job_id}

generation

```python
generation(job_id: int, db: Session=Depends(get_db), user: Utilisateur=Depends(get_current_user))
```

Réponse : `JSON ou document selon la route` ; succès : `200`.

### GET /api/v1/ai/generations/{job_id}/sources

sources

```python
sources(job_id: int, db: Session=Depends(get_db), user: Utilisateur=Depends(get_current_user))
```

Réponse : `JSON ou document selon la route` ; succès : `200`.

### POST /api/v1/ai/generations/{job_id}/apply

apply_suggestion

```python
apply_suggestion(job_id: int, approval: Approval, db: Session=Depends(get_db), user: Utilisateur=Depends(get_current_user))
```

Réponse : `JSON ou document selon la route` ; succès : `200`.

### POST /api/v1/ai/generations/{job_id}/preview

preview_changes

```python
preview_changes(job_id: int, approval: Approval, db: Session=Depends(get_db), user: Utilisateur=Depends(get_current_user))
```

Réponse : `JSON ou document selon la route` ; succès : `200`.

### PUT /api/v1/ai/reports/{job_id}

revise_report

```python
revise_report(job_id: int, approval: Approval, db: Session=Depends(get_db), user: Utilisateur=Depends(get_current_user))
```

Réponse : `JSON ou document selon la route` ; succès : `200`.

### POST /api/v1/ai/reports/{job_id}/transition

transition_report

```python
transition_report(job_id: int, request: ReportTransition, db: Session=Depends(get_db), user: Utilisateur=Depends(get_current_user))
```

Réponse : `JSON ou document selon la route` ; succès : `200`.

### GET /api/v1/ai/reports/{job_id}/export

export_report

```python
export_report(job_id: int, format: Literal['md', 'docx', 'pdf']='md', db: Session=Depends(get_db), user: Utilisateur=Depends(get_current_user))
```

Réponse : `JSON ou document selon la route` ; succès : `200`.

### GET /api/v1/alerts/projects/{project_id}/health

health

```python
health(project_id: int, db: Session=Depends(get_db), user: Utilisateur=Depends(get_current_user))
```

Réponse : `JSON ou document selon la route` ; succès : `200`.

### POST /api/v1/alerts/projects/{project_id}/refresh

refresh_alerts

```python
refresh_alerts(project_id: int, db: Session=Depends(get_db), user: Utilisateur=Depends(get_current_user))
```

Réponse : `JSON ou document selon la route` ; succès : `200`.

### GET /api/v1/alerts/projects/{project_id}

list_alerts

```python
list_alerts(project_id: int, active: bool=True, db: Session=Depends(get_db), user: Utilisateur=Depends(get_current_user))
```

Réponse : `JSON ou document selon la route` ; succès : `200`.

### POST /api/v1/alerts/{alert_id}/acknowledge

acknowledge

```python
acknowledge(alert_id: int, db: Session=Depends(get_db), user: Utilisateur=Depends(get_current_user))
```

Réponse : `JSON ou document selon la route` ; succès : `200`.

### GET /api/v1/chat/history/{project_id}

Charge l'historique des messages d'un projet (ordre chronologique), réservé aux membres du projet.

```python
get_chat_history(project_id: int, channel: Optional[ChatChannel]=Query(None, description='Filtrer par canal (general, sprint, tech, direction)'), limit: int=Query(200, ge=1, le=500, description='Nombre maximum de messages renvoyés (les plus récents)'), before_id: Optional[int]=Query(None, description='Ne renvoyer que les messages antérieurs à cet id (pagination)'), db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `List[ChatMessageResponse]` ; succès : `200`.

### WEBSOCKET /api/v1/chat/ws/{project_id}

Connexion WebSocket d'un utilisateur authentifié sur un projet.
URL : ws://127.0.0.1:8000/api/v1/chat/ws/{project_id}?token=<JWT>

L'identité vient du token (jamais de l'URL) et l'accès est réservé aux membres du projet.
Client -> serveur : {"message": "Bonjour", "channel": "general"}
Serveur -> clients : {"type": "message", "id_chat": ..., "message": ..., "channel": ..., "created_at": ...}
Erreurs : {"type": "error", "detail": "..."} ; refus d'accès : fermeture avec le code 1008.

```python
chat_websocket_endpoint(websocket: WebSocket, project_id: int, token: str=Query(default='', description="JWT de l'utilisateur"))
```

Réponse : `JSON WebSocket` ; succès : `upgrade WebSocket`.

### GET /api/v1/evaluations/project/{project_id}

Récupère toutes les évaluations d'un projet (la plus récente d'abord).

```python
get_evaluations_by_project(project_id: int, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `List[EvaluationResponse]` ; succès : `200`.

### POST /api/v1/evaluations/

Crée une évaluation ; l'évaluateur est l'utilisateur connecté, le score global est calculé.

```python
create_evaluation(eval_data: EvaluationCreate, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `EvaluationResponse` ; succès : `status.HTTP_201_CREATED`.

### PUT /api/v1/evaluations/{evaluation_id}

Modifie une évaluation en brouillon, ou fait avancer son statut (Brouillon -> Validé -> Archivé).

```python
update_evaluation(evaluation_id: int, eval_data: EvaluationUpdate, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `EvaluationResponse` ; succès : `200`.

### DELETE /api/v1/evaluations/{evaluation_id}

Supprime une évaluation en brouillon (une évaluation validée s'archive, elle ne se supprime pas).

```python
delete_evaluation(evaluation_id: int, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `aucun corps` ; succès : `status.HTTP_204_NO_CONTENT`.

### POST /api/v1/evaluations/{evaluation_id}/recommandations

Ajoute une recommandation (statut initial : Ouverte) à une évaluation non archivée.

```python
add_recommandation(evaluation_id: int, data: RecommandationCreate, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `RecommandationResponse` ; succès : `status.HTTP_201_CREATED`.

### PUT /api/v1/evaluations/recommandations/{recommandation_id}

Modifie une recommandation ou fait avancer son statut (Ouverte -> En cours -> Clôturée).

```python
update_recommandation(recommandation_id: int, data: RecommandationUpdate, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `RecommandationResponse` ; succès : `200`.

### DELETE /api/v1/evaluations/recommandations/{recommandation_id}

Supprime une recommandation non clôturée.

```python
delete_recommandation(recommandation_id: int, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `aucun corps` ; succès : `status.HTTP_204_NO_CONTENT`.

### GET /api/v1/evaluations/indicateurs/project/{project_id}

Récupère les indicateurs de performance (KPIs) d'un projet.

```python
get_indicateurs_by_project(project_id: int, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `List[IndicateurResponse]` ; succès : `200`.

### POST /api/v1/evaluations/indicateurs

Crée un indicateur : la valeur actuelle démarre à la valeur de référence.

```python
create_indicateur(ind_data: IndicateurCreate, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `IndicateurResponse` ; succès : `status.HTTP_201_CREATED`.

### PUT /api/v1/evaluations/indicateurs/{indicateur_id}

Modifie la définition d'un indicateur (nom, référence, cible, source...). Les valeurs se saisissent via /valeurs.

```python
update_indicateur(indicateur_id: int, ind_data: IndicateurUpdate, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `IndicateurResponse` ; succès : `200`.

### DELETE /api/v1/evaluations/indicateurs/{indicateur_id}

Supprime un indicateur et son journal de saisies.

```python
delete_indicateur(indicateur_id: int, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `aucun corps` ; succès : `status.HTTP_204_NO_CONTENT`.

### POST /api/v1/evaluations/indicateurs/{indicateur_id}/valeurs

Saisit une nouvelle valeur (append-only) : une correction crée une nouvelle ligne tracée, rien n'est écrasé.

```python
add_valeur(indicateur_id: int, data: ValeurCreate, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `ValeurResponse` ; succès : `status.HTTP_201_CREATED`.

### GET /api/v1/evaluations/indicateurs/{indicateur_id}/valeurs

Journal des saisies d'un indicateur (la plus récente d'abord).

```python
get_valeurs(indicateur_id: int, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `List[ValeurResponse]` ; succès : `200`.

### GET /api/v1/evaluations/risques/project/{project_id}

Récupère le registre des risques et problèmes d'un projet.

```python
get_risques_by_project(project_id: int, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `List[RisqueResponse]` ; succès : `200`.

### POST /api/v1/evaluations/risques

Enregistre un nouveau risque ou problème.

```python
create_risque(risque_data: RisqueCreate, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `RisqueResponse` ; succès : `status.HTTP_201_CREATED`.

### PUT /api/v1/evaluations/risques/{risque_id}

Met à jour un risque (impact, statut, plan de mitigation, propriétaire, escalade).

```python
update_risque(risque_id: int, risque_data: RisqueUpdate, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `RisqueResponse` ; succès : `200`.

### DELETE /api/v1/evaluations/risques/{risque_id}

Supprime un risque de la base.

```python
delete_risque(risque_id: int, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `aucun corps` ; succès : `status.HTTP_204_NO_CONTENT`.

### GET /api/v1/framework/cadre-logique/projet/{project_id}

Récupère le cadre logique complet d'un projet (objectifs, résultats et activités).

```python
get_cadre_logique_by_project(project_id: int, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `CadreLogiqueResponse` ; succès : `200`.

### POST /api/v1/framework/cadre-logique

Initialise le cadre logique d'un projet.

```python
create_cadre_logique(cadre_data: CadreLogiqueCreate, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `CadreLogiqueResponse` ; succès : `status.HTTP_201_CREATED`.

### PUT /api/v1/framework/cadre-logique/{cadre_id}

Met à jour l'objectif général et sa ligne de matrice.

```python
update_cadre_logique(cadre_id: int, cadre_data: CadreLogiqueUpdate, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `CadreLogiqueResponse` ; succès : `200`.

### POST /api/v1/framework/objectifs-specifiques

Ajoute un objectif spécifique au cadre logique.

```python
add_objectif_specifique(obj_data: ObjectifSpecifiqueCreate, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `ObjectifSpecifiqueResponse` ; succès : `status.HTTP_201_CREATED`.

### PUT /api/v1/framework/objectifs-specifiques/{objectif_id}

Modifie un objectif spécifique.

```python
update_objectif_specifique(objectif_id: int, obj_data: ObjectifSpecifiqueUpdate, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `ObjectifSpecifiqueResponse` ; succès : `200`.

### DELETE /api/v1/framework/objectifs-specifiques/{objectif_id}

Supprime un objectif spécifique avec ses résultats et activités.

```python
delete_objectif_specifique(objectif_id: int, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `aucun corps` ; succès : `status.HTTP_204_NO_CONTENT`.

### POST /api/v1/framework/resultats

Ajoute un résultat attendu à un objectif spécifique.

```python
add_resultat(res_data: ResultatCreate, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `ResultatResponse` ; succès : `status.HTTP_201_CREATED`.

### PUT /api/v1/framework/resultats/{resultat_id}

Modifie un résultat attendu.

```python
update_resultat(resultat_id: int, res_data: ResultatUpdate, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `ResultatResponse` ; succès : `200`.

### DELETE /api/v1/framework/resultats/{resultat_id}

Supprime un résultat et ses activités.

```python
delete_resultat(resultat_id: int, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `aucun corps` ; succès : `status.HTTP_204_NO_CONTENT`.

### POST /api/v1/framework/activites

Ajoute une activité clé à un résultat.

```python
add_activite(act_data: ActiviteCreate, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `ActiviteResponse` ; succès : `status.HTTP_201_CREATED`.

### PUT /api/v1/framework/activites/{activite_id}

Modifie une activité.

```python
update_activite(activite_id: int, act_data: ActiviteUpdate, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `ActiviteResponse` ; succès : `200`.

### DELETE /api/v1/framework/activites/{activite_id}

Supprime une activité.

```python
delete_activite(activite_id: int, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `aucun corps` ; succès : `status.HTTP_204_NO_CONTENT`.

### GET /api/v1/framework/jalons/projet/{project_id}

Récupère tous les jalons d'un projet (toutes phases confondues), avec leurs livrables.

```python
get_jalons_by_project(project_id: int, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `List[JalonResponse]` ; succès : `200`.

### GET /api/v1/framework/jalons/phase/{phase_id}

Récupère la liste des jalons d'une phase, avec leurs livrables.

```python
get_jalons_by_phase(phase_id: int, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `List[JalonResponse]` ; succès : `200`.

### POST /api/v1/framework/jalons

Crée un jalon pour une phase de projet.

```python
create_jalon(jalon_data: JalonCreate, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `JalonResponse` ; succès : `status.HTTP_201_CREATED`.

### PUT /api/v1/framework/jalons/{jalon_id}

Met à jour les détails d'un jalon (nom, date, statut, phase).

```python
update_jalon(jalon_id: int, jalon_data: JalonUpdate, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `JalonResponse` ; succès : `200`.

### DELETE /api/v1/framework/jalons/{jalon_id}

Supprime un jalon et ses livrables.

```python
delete_jalon(jalon_id: int, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `aucun corps` ; succès : `status.HTTP_204_NO_CONTENT`.

### POST /api/v1/framework/jalons/{jalon_id}/livrables

Ajoute un livrable lié à un jalon.

```python
add_livrable(jalon_id: int, livrable_data: LivrableCreate, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `LivrableResponse` ; succès : `status.HTTP_201_CREATED`.

### PUT /api/v1/framework/livrables/{livrable_id}

Modifie le nom ou le statut d'un livrable.

```python
update_livrable(livrable_id: int, livrable_data: LivrableUpdate, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `LivrableResponse` ; succès : `200`.

### DELETE /api/v1/framework/livrables/{livrable_id}

Supprime un livrable.

```python
delete_livrable(livrable_id: int, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `aucun corps` ; succès : `status.HTTP_204_NO_CONTENT`.

### POST /api/v1/users/registration/inspect

inspect_registration

```python
inspect_registration(payload: LinkToken, db: Session=Depends(get_db))
```

Réponse : `JSON ou document selon la route` ; succès : `200`.

### POST /api/v1/users/registration/complete

complete_registration

```python
complete_registration(payload: RegistrationComplete, db: Session=Depends(get_db))
```

Réponse : `JSON ou document selon la route` ; succès : `201`.

### POST /api/v1/invitations/inspect

inspect_invitation

```python
inspect_invitation(payload: LinkToken, db: Session=Depends(get_db))
```

Réponse : `JSON ou document selon la route` ; succès : `200`.

### POST /api/v1/invitations/accept

accept_invitation

```python
accept_invitation(payload: LinkToken, db: Session=Depends(get_db), user: Utilisateur=Depends(get_current_user))
```

Réponse : `JSON ou document selon la route` ; succès : `200`.

### GET /api/v1/projects/{project_id}/invitations

list_invitations

```python
list_invitations(project_id: int, db: Session=Depends(get_db), user: Utilisateur=Depends(get_current_user))
```

Réponse : `JSON ou document selon la route` ; succès : `200`.

### POST /api/v1/projects/{project_id}/invitations

create_invitation

```python
create_invitation(project_id: int, payload: InvitationCreate, db: Session=Depends(get_db), user: Utilisateur=Depends(get_current_user))
```

Réponse : `JSON ou document selon la route` ; succès : `201`.

### POST /api/v1/invitations/{invitation_id}/resend

resend_invitation

```python
resend_invitation(invitation_id: int, db: Session=Depends(get_db), user: Utilisateur=Depends(get_current_user))
```

Réponse : `JSON ou document selon la route` ; succès : `200`.

### DELETE /api/v1/invitations/{invitation_id}

cancel_invitation

```python
cancel_invitation(invitation_id: int, db: Session=Depends(get_db), user: Utilisateur=Depends(get_current_user))
```

Réponse : `aucun corps` ; succès : `204`.

### PATCH /api/v1/invitations/{invitation_id}/privilege

change_invitation_privilege

```python
change_invitation_privilege(invitation_id: int, payload: PrivilegeChange, db: Session=Depends(get_db), user: Utilisateur=Depends(get_current_user))
```

Réponse : `JSON ou document selon la route` ; succès : `200`.

### GET /api/v1/users/me/mail-account

mail_account

```python
mail_account(db: Session=Depends(get_db), user: Utilisateur=Depends(get_current_user))
```

Réponse : `JSON ou document selon la route` ; succès : `200`.

### PUT /api/v1/users/me/mail-account

authorize_gmail

```python
authorize_gmail(payload: MailAccountInput, db: Session=Depends(get_db), user: Utilisateur=Depends(get_current_user))
```

Réponse : `JSON ou document selon la route` ; succès : `200`.

### DELETE /api/v1/users/me/mail-account

disconnect_gmail

```python
disconnect_gmail(db: Session=Depends(get_db), user: Utilisateur=Depends(get_current_user))
```

Réponse : `aucun corps` ; succès : `204`.

### PUT /api/v1/users/me/onboarding

update_onboarding

```python
update_onboarding(payload: OnboardingAnswers, db: Session=Depends(get_db), user: Utilisateur=Depends(get_current_user))
```

Réponse : `UserPrivateResponse` ; succès : `200`.

### DELETE /api/v1/projects/{project_id}/members/{member_id}

remove_member

```python
remove_member(project_id: int, member_id: int, db: Session=Depends(get_db), user: Utilisateur=Depends(get_current_user))
```

Réponse : `aucun corps` ; succès : `204`.

### PATCH /api/v1/projects/{project_id}/members/{member_id}/privilege

change_member_privilege

```python
change_member_privilege(project_id: int, member_id: int, payload: PrivilegeChange, db: Session=Depends(get_db), user: Utilisateur=Depends(get_current_user))
```

Réponse : `JSON ou document selon la route` ; succès : `200`.

### GET /api/v1/phases/project/{project_id}

Récupère la liste de toutes les phases rattachées à un projet.

```python
get_phases_by_project(project_id: int, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `List[PhaseResponse]` ; succès : `200`.

### POST /api/v1/phases/

Crée une nouvelle phase dans un projet.

```python
create_phase(phase_data: PhaseCreate, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `PhaseResponse` ; succès : `status.HTTP_201_CREATED`.

### GET /api/v1/phases/{phase_id}

Récupère les détails d'une phase par son ID.

```python
get_phase_by_id(phase_id: int, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `PhaseResponse` ; succès : `200`.

### PUT /api/v1/phases/{phase_id}

Met à jour les détails d'une phase.

```python
update_phase(phase_id: int, phase_data: PhaseUpdate, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `PhaseResponse` ; succès : `200`.

### DELETE /api/v1/phases/{phase_id}

Supprime une phase.

```python
delete_phase(phase_id: int, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `aucun corps` ; succès : `status.HTTP_204_NO_CONTENT`.

### GET /api/v1/projects/

Retourne tous les projets liés à l'utilisateur :
- S'il en est le chef de projet (id_utilisateur)
- Ou s'il est listé dans la colonne membres_equipe

```python
get_user_projects(db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `List[ProjectResponse]` ; succès : `200`.

### POST /api/v1/projects/

create_project

```python
create_project(payload: ProjectCreate, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `ProjectResponse` ; succès : `status.HTTP_201_CREATED`.

### GET /api/v1/projects/{project_id}

Récupère un projet par son ID (chef de projet ou membre).

```python
get_project_by_id(project_id: int, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `ProjectResponse` ; succès : `200`.

### DELETE /api/v1/projects/{project_id}

Supprime le projet (administrateur du projet, créateur ou délégué).

```python
delete_project(project_id: int, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `aucun corps` ; succès : `status.HTTP_204_NO_CONTENT`.

### PUT /api/v1/projects/{project_id}

Met à jour les détails du projet (administrateur du projet).

```python
update_project(project_id: int, project_data: ProjectCreate, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `ProjectResponse` ; succès : `200`.

### POST /api/v1/roles/

create_role

```python
create_role(role_in: RoleCreate, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `RoleResponse` ; succès : `status.HTTP_201_CREATED`.

### GET /api/v1/roles/projet/{id_projet}

get_roles_by_projet

```python
get_roles_by_projet(id_projet: int, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `List[RoleResponse]` ; succès : `200`.

### PUT /api/v1/roles/{id_role}

update_role

```python
update_role(id_role: int, role_in: RoleUpdate, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `RoleResponse` ; succès : `200`.

### DELETE /api/v1/roles/{id_role}

delete_role

```python
delete_role(id_role: int, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `aucun corps` ; succès : `status.HTTP_204_NO_CONTENT`.

### GET /api/v1/tasks/

Récupère la liste des tâches avec filtres optionnels.

```python
get_tasks(project_id: Optional[int]=Query(None, description='Filtrer par ID projet'), statut: Optional[str]=Query(None, description='Filtrer par statut'), db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `List[TaskResponse]` ; succès : `200`.

### POST /api/v1/tasks/

Crée une nouvelle tâche.

```python
create_task(task_data: TaskCreate, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `TaskResponse` ; succès : `status.HTTP_201_CREATED`.

### GET /api/v1/tasks/{task_id}

Récupère les détails d'une tâche avec ses sous-tâches.

```python
get_task_by_id(task_id: int, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `TaskResponse` ; succès : `200`.

### PUT /api/v1/tasks/{task_id}

Met à jour l'ensemble des champs d'une tâche.

```python
update_task(task_id: int, task_data: TaskUpdate, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `TaskResponse` ; succès : `200`.

### PATCH /api/v1/tasks/{task_id}/status

Mise à jour rapide du statut (idéal pour le Drag & Drop Kanban).

```python
update_task_status(task_id: int, status_data: TaskStatusUpdate, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `TaskResponse` ; succès : `200`.

### DELETE /api/v1/tasks/{task_id}

Supprime une tâche et ses sous-tâches associées.

```python
delete_task(task_id: int, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `aucun corps` ; succès : `status.HTTP_204_NO_CONTENT`.

### POST /api/v1/tasks/{task_id}/subtasks

Ajoute une sous-tâche à une tâche existante.

```python
create_subtask(task_id: int, subtask_data: SubTaskCreate, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `SubTaskResponse` ; succès : `status.HTTP_201_CREATED`.

### GET /api/v1/tasks/{task_id}/subtasks

Récupère la liste des sous-tâches d'une tâche spécifique.

```python
get_subtasks(task_id: int, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `List[SubTaskResponse]` ; succès : `200`.

### PUT /api/v1/tasks/subtasks/{subtask_id}

Met à jour les détails d'une sous-tâche.

```python
update_subtask(subtask_id: int, subtask_data: SubTaskCreate, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `SubTaskResponse` ; succès : `200`.

### DELETE /api/v1/tasks/subtasks/{subtask_id}

Supprime une sous-tâche.

```python
delete_subtask(subtask_id: int, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `aucun corps` ; succès : `status.HTTP_204_NO_CONTENT`.

### PATCH /api/v1/tasks/subtasks/{subtask_id}/toggle

Bascule l'état d'une sous-tâche (Cochée / Décochée).

```python
toggle_subtask_status(subtask_id: int, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `SubTaskResponse` ; succès : `200`.

### POST /api/v1/users/

Envoie un lien : aucun compte avant vérification de l'e-mail et questionnaire.

```python
create_user(user_data: RegistrationStart, request: Request, db: Session=Depends(get_db))
```

Réponse : `JSON ou document selon la route` ; succès : `status.HTTP_202_ACCEPTED`.

### POST /api/v1/users/login

Authentifie l'utilisateur et génère un JWT token.

```python
login_user(credentials: UserLogin, db: Session=Depends(get_db))
```

Réponse : `Token` ; succès : `200`.

### GET /api/v1/users/

Récupère la liste des utilisateurs (utile pour constituer les équipes de projet).

```python
get_all_users(db: Session=Depends(get_db))
```

Réponse : `List[UserResponse]` ; succès : `200`.

### GET /api/v1/users/me

Récupère le profil de l'utilisateur connecté.

```python
read_user_me(current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `UserPrivateResponse` ; succès : `200`.

### GET /api/v1/users/email/{email}

Récupère les détails d'un utilisateur par son email.

```python
get_user_by_email(email: str, db: Session=Depends(get_db))
```

Réponse : `UserResponse` ; succès : `200`.

### GET /api/v1/users/{user_id}

Récupère les détails d'un utilisateur par son ID.

```python
get_user_by_id(user_id: int, db: Session=Depends(get_db))
```

Réponse : `UserResponse` ; succès : `200`.

### PUT /api/v1/users/{user_id}

Met à jour un compte (le sien, ou n'importe lequel pour un administrateur).

```python
update_user(user_id: int, user_data: UserUpdate, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `UserResponse` ; succès : `200`.

### DELETE /api/v1/users/{user_id}

Supprime un compte (le sien, ou n'importe lequel pour un administrateur).

```python
delete_user(user_id: int, db: Session=Depends(get_db), current_user: Utilisateur=Depends(get_current_user))
```

Réponse : `aucun corps` ; succès : `status.HTTP_204_NO_CONTENT`.
