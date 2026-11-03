# Privilèges du projet — 2 novembre 2026

Le frontend utilise `Project.myPrivilege` fourni par `my_privilege` de l’API.
`utils/projectAccess.ts` définit les capacités et leurs libellés ; le métier du
profil et le rôle global ne déterminent pas les droits du projet.

- **Administrateur** : tous les outils du projet, invitation par e-mail avec choix
  du droit, changement du droit des membres et des invitations encore en attente.
- **Éditeur** : CRUD phases/tâches/sous-tâches, déplacement Kanban, discussion avec
  l’équipe et VINA IA, application des propositions IA limitées au planning.
- **Lecteur / client** : consultation de la progression et des données ; contrôles
  d’écriture masqués, sous-tâches consultables sans changement d’état, aucun glissement.

La gestion d’équipe reconnaît aussi les administrateurs délégués. Le créateur
porte une mention permanente sans sélecteur de droit ni bouton de retrait.
Les nouvelles invitations sélectionnent Lecteur/client par défaut. Le droit affiché
sur une ancienne invitation est celui proposé à l’invitation ; la fiche du membre
présente son droit actuel. Attribuer le droit administrateur à un membre accepté ou
à une invitation en attente demande confirmation de la délégation.

Les cartes de sous-tâches permettent maintenant le renommage et la suppression,
en plus de leur création et de leur case d’avancement. Les opérations passent par
l’API et les erreurs restent visibles sur la carte.

Le sélecteur des vues reste accessible en consultation, y compris les échanges IA
et rapports enregistrés. Les éditeurs ne peuvent pas écrire dans les risques,
indicateurs, évaluations, jalons, livrables, paramètres, droits ou rapports IA.
Les sources IA, réponses structurées et contrôles d’aperçu existants sont conservés.

Le serveur assure l’autorisation effective. Une interface ouverte avec un ancien
droit peut conserver ses boutons jusqu’au rechargement du projet ; la requête est
néanmoins refusée avec 403, sans déconnecter l’utilisateur.

Voir la spécification reformulée, la matrice et les contrats dans
`backend-Vina/docs/DROITS-PROJETS.md`, et les résultats dans
`backend-Vina/docs/memoire/VERIFICATION-DROITS.txt`.
