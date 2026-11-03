# Menu, inscription et équipe — 2 novembre 2026

Le bouton de la vue courante ouvre et replie la liste Kanban, Indicateurs, Risques,
Évaluations, Chat VINA IA, Rapports IA, Alertes et Synthèse. Sélection, clic extérieur,
Échap, flèches, Home/End et retour du focus sont gérés ; le panneau reste dans la
largeur de l'écran sur mobile. L'ancien ruban et le select natif sont remplacés par
ce même composant accessible sur toutes les tailles d'écran.

La gestion d'équipe propose un envoi réel via le backend, une autorisation Gmail
personnelle si nécessaire, la liste des invitations, le renvoi et l'annulation.
Un envoi n'ajoute jamais immédiatement un membre. Les erreurs SMTP sont affichées.
Le retrait d'un membre utilise une route ciblée, sans réécrire une ancienne liste
complète de collaborateurs. La création de projet invite désormais à constituer
l'équipe après sa création.

Le formulaire d'inscription demande nom, e-mail et mot de passe, puis affiche la
consigne de consulter le mail. Il ne connecte plus l'utilisateur à cette étape.
Les liens en fragment sont interprétés au démarrage et à chaque changement de hash :
`#registration=…` ouvre le questionnaire après inspection serveur ; `#invitation=…`
propose connexion ou inscription avec l'adresse du destinataire. Un compte déjà
connecté avec une autre adresse doit changer de session. L'acceptation est automatique
après connexion avec la bonne adresse, conformément à la demande utilisateur.

Le questionnaire précède la création du compte et sauvegarde les quatre réponses
dans la même transaction que celle-ci. Un échec laisse les réponses visibles et
réaffiche l'erreur ; aucune célébration n'est déclenchée avant réussite. Les préférences
retrouvées par GET /users/me remplacent le stockage local du rôle professionnel.
Les mots de passe et jetons de mail ne sont pas enregistrés dans localStorage.
Le JWT normal de connexion y reste géré par le client existant.

Le composant des liens e-mail est chargé à l'ouverture. Les variantes sombre et claire
et les formulaires existants sont conservés. Le profil reste accessible sur mobile,
avec une barre de portefeuille qui évite d'écraser l'avatar en l'absence de libellés.

Configuration, schémas, durées, règles et limites :
[backend : INSCRIPTION-INVITATIONS.md](../../backend-Vina/docs/INSCRIPTION-INVITATIONS.md).
`FRONTEND_URL` est déjà renseignée pour localhost dans le .env du backend et peut
être remplacée lors du déploiement. Le compte Gmail central doit être configuré avant
les envois d'inscription ; chaque créateur autorise ensuite son propre Gmail si différent.

Les tests du navigateur simulent l'API et les e-mails : ils n'envoient aucun message
externe. Les polices distantes y sont neutralisées pour rendre les captures déterministes.
