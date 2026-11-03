# VINA — Frontend

Interface React, TypeScript, Vite et Tailwind raccordée à backend-Vina.
Le parcours actif est VINA : portefeuille, projets, suivi-évaluation, IA et rapports.
Les anciennes entrées FORMA-IA sont conservées sous src/legacy et ne sont pas montées.

## Démarrage

```powershell
npm install
npm run dev
```

Backend par défaut : http://127.0.0.1:8000 ; frontend : http://localhost:3000.
Adapter VITE_API_URL dans .env si nécessaire (sans /api/v1), puis redémarrer Vite.
En développement, le proxy Vite transmet REST et WebSocket sous /api/v1.
En production, autoriser l’origine du site côté backend ou utiliser un reverse proxy commun.
Les clés IA restent exclusivement dans le backend : aucune clé dans une variable VITE_.

## Parcours raccordés

- Authentification /users, session JWT, portefeuille et projets partagés.
- Phases, rôles, tâches, sous-tâches, cadre logique, jalons et livrables.
- Indicateurs, séries, risques et évaluations OCDE-CAD.
- Chat VINA IA : discussion suivie, réponses organisées, historique, sources, commandes CRUD avec aperçu
  avant/après et confirmation propriétaire ; rechargement du Kanban après application.
- Assistant de portefeuille en lecture seule avec sélection des projets.
- Rapports/CR : Brouillon → Relu → Validé → Diffusé ; exports PDF, DOCX et Markdown authentifiés.
- Alertes et santé calculées sur le serveur, acquittement et résolutions.

Le JWT utilise vina_token. Un 401 protégé termine la session ; un 403 conserve
la session et affiche le refus. Se reconnecter après une rotation de la clé JWT.
Les dates de tâches sont conservées comme texte sans conversion (100 caractères),
les autres dates métier acceptent le texte libre dans la limite des formulaires (50 caractères).

## Vérifications

```powershell
npm run check
npm run test:e2e
```

Playwright utilise Edge sans fenêtre et un serveur Vite sur le port 3100.
Pour un autre navigateur Chromium installé, définir PLAYWRIGHT_CHANNEL.
L’API est simulée : aucun compte réel ni génération payante. Captures/traces dans test-results/.

[État de l’intégration et améliorations proposées](docs/INTEGRATION-BACKEND.md).
[Finitions de fluidité et ergonomie](docs/FLUIDITE.md).
[Palette et vérification du mode sombre](docs/MODE-SOMBRE.md).
[Conversation avec VINA IA](docs/CHAT-IA.md).
[Inscription vérifiée, invitations et menu repliable](docs/INSCRIPTION-EQUIPE.md).
[Commandes IA et périmètre métier](../backend-Vina/docs/IA-ACTIONS.md).
L’ancien README FORMA-IA est conservé dans docs/README-FORMA-IA.md.
