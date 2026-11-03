# Vérification du frontend — 2 novembre 2026

- `npm run check` : contrôle TypeScript réussi et build Vite 6.4.5 réussi.
- `npm run test:e2e` : **45 tests passants et 1 ignoré**, vingt-trois scénarios exécutés dans Edge
  sans fenêtre sur ordinateur (1280 × 900) et mobile (390 × 844).
- Installation/audit npm final : **0 vulnérabilité signalée** après correctifs
  compatibles et remplacement de qs par une version corrigée dans la même majeure.
- Captures ordinateur/mobile examinées ; aucun débordement horizontal global dans
  le scénario Kanban testé. Les colonnes et phases conservent leur défilement interne.

Les tests vérifient connexion VINA, champs de dates libres, Bearer, proposition IA,
confirmation/application unique et rechargement, restriction membre, validation du
rapport et téléchargement, alertes, clé absente, 403, expiration du JWT et assistant
de portefeuille avec consultation des sources.

Ils couvrent aussi glisser-déposer et annulation (souris sur ordinateur, cas ignoré
sur mobile), navigation clavier et mouvements réduits, thèmes, aperçu des commandes
IA sans application, annulation puis confirmation avec révision et rechargement du
Kanban. Captures sombres examinées sur les deux formats.
Le chat IA remplace le formulaire de génération : les tests vérifient aussi l'accès
depuis le panneau Chat, les messages successifs avec contexte, le retour au fil après
changement de vue, un nouveau fil et la reprise depuis l'historique. Les actions et
les rapports conservent leurs vérifications de confirmation.

L'extension inscription/invitations vérifie menu repliable au clavier et dans le
viewport, invitation sans ajout direct, erreur Gmail sans faux succès, inscription
reprise depuis le lien après navigation hors site, questionnaire avant création,
rôle retrouvé après rechargement, nouvelle personne invitée, acceptation d'un compte
existant et refus d'une autre adresse. Les e-mails restent simulés.

L'API et les générations sont simulées dans le navigateur. Aucun compte réel,
aucun envoi d'e-mail, aucune génération IA payante, aucune modification de la base
du projet. La qualité des réponses du fournisseur réel reste à vérifier une fois
la clé et le modèle configurés côté backend.

Les traces et captures de test se trouvent dans test-results/ et sont ignorées par
Git. Commande sur une machine sans Edge : installer un navigateur Playwright ou
définir PLAYWRIGHT_CHANNEL pour un autre navigateur Chromium installé.
