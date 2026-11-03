# Droits d’accès par projet

Implémentation du 2 novembre 2026, à la demande explicite de l’utilisateur.

## Spécification reformulée

> Mettre en place exactement trois privilèges indépendants pour chaque projet VINA :
> Administrateur, Éditeur et Lecteur/client. Le créateur est administrateur permanent.
> Un administrateur peut gérer tout le projet, inviter des personnes par e-mail,
> attribuer et modifier leurs droits ou retirer leur accès. L’éditeur peut créer,
> consulter, modifier et supprimer les phases, tâches et sous-tâches, et déplacer les
> tâches entre les colonnes du Kanban. Le lecteur/client peut consulter les données
> du projet, ses phases, tâches, sous-tâches et sa progression, sans création,
> modification ni suppression. Les contrôles doivent être appliqués côté serveur,
> reflétés dans l’interface et respectés par les actions de l’IA. Une modification
> de droit doit être effective dès la requête suivante, sans nouvelle connexion.

Le chat d’équipe et l’assistance IA sont aussi disponibles aux éditeurs pour leur
travail quotidien. Leurs propositions IA peuvent uniquement modifier le planning.
Les lecteurs consultent les échanges et rapports enregistrés, sans lancer de
génération ni envoyer de messages. Aucun filtrage de confidentialité supplémentaire
entre les données lisibles d’un même projet n’est introduit ici.

## Matrice

| Action sur le projet | Administrateur | Éditeur | Lecteur / client |
|---|---|---|---|
| Consulter les données et la progression | Oui | Oui | Oui |
| CRUD phases, tâches et sous-tâches | Oui | Oui | Non |
| Déplacer les tâches et cocher les sous-tâches | Oui | Oui | Non |
| Envoyer un message d’équipe | Oui | Oui | Non |
| Discuter avec VINA IA, préparer un plan | Oui | Oui | Non |
| Appliquer une proposition IA au planning, après vérification | Oui | Oui | Non |
| Modifier risques, indicateurs, évaluations, cadre logique, jalons, livrables ou rôles d’affectation | Oui | Non | Non |
| Générer, réviser, valider ou diffuser un rapport IA | Oui | Non | Non |
| Acquitter ou recalculer explicitement les alertes | Oui | Non | Non |
| Modifier les paramètres, archiver ou supprimer le projet | Oui | Non | Non |
| Inviter, choisir un droit, gérer une invitation ou retirer un membre | Oui | Non | Non |
| Rétrograder ou retirer le créateur | Non | Non | Non |

Un administrateur délégué peut lui-même attribuer les trois droits, y compris
administrateur, et gérer les autres membres. La propriété du projet reste fixe.
Une suppression de phase ou de tâche conserve les effets de cascade existants ;
les confirmations et aperçus IA doivent être vérifiés avant application.

## Persistance et API

- `projet.membres_equipe` reste la liste des membres ayant accepté leur invitation.
- `projet.member_privileges` associe leur identifiant, sous forme de chaîne JSON,
  à l’une des trois valeurs `admin`, `editor`, `viewer`.
- Le créateur est toujours `admin`, indépendamment de ce dictionnaire.
- Une entrée manquante ou inconnue donne seulement `viewer` à un membre existant.
  Une entrée du dictionnaire seule ne donne aucun accès à un non-membre.
- Les réponses projet exposent `my_privilege`, `member_privileges` et `permissions`.
  Ces champs ne sont pas acceptés dans `ProjectCreate`/la modification générique.
- `PATCH /api/v1/projects/{project_id}/members/{member_id}/privilege`, corps
  `{"privilege":"editor"}` : administrateur uniquement ; membre accepté requis.
- `POST /api/v1/projects/{project_id}/invitations` accepte `email` et `privilege` ;
  le privilège par défaut est `viewer`, sans adhésion avant acceptation.
- `PATCH /api/v1/invitations/{invitation_id}/privilege`, même corps : administrateur
  uniquement, invitation encore en attente et non expirée.
- `DELETE /api/v1/projects/{project_id}/members/{member_id}` supprime l’appartenance,
  le droit et les affectations aux rôles de travail.
- L’acceptation ne prend aucun droit fourni par le destinataire. Rejouer une
  invitation acceptée ne restaure jamais un ancien droit après rétrogradation.

Les rôles de travail colorés (`Role`) servent à affecter les tâches. Le métier du
questionnaire et `Utilisateur.niveau_acces` ne donnent aucun privilège sur un projet.
Les préférences du compte restent modifiables par leur titulaire : la consultation
seule concerne le projet, pas son propre profil ou la création d’un projet distinct.

## Contrôles

Les écritures verrouillent et relisent le projet avant autorisation sur PostgreSQL.
La liste de membres et le droit sont relus depuis la base, sans droit inscrit dans
le JWT. Retirer ou rétrograder un administrateur annule ses invitations en attente ;
leur acceptation exige aussi que l’expéditeur soit toujours administrateur.
Un administrateur délégué envoie depuis son propre Gmail autorisé.

Les commandes IA vérifient tous les éléments d’un lot avant la première écriture.
Le catalogue transmis au modèle ne présente aux éditeurs que phase, tâche et
sous-tâche ; le serveur vérifie tout de même chaque opération. Les anciennes
générations sont soumises aux droits actuels au moment de leur application.
Les rapports conservent leur circuit de validation réservé aux administrateurs.

Le WebSocket vérifie à nouveau le jeton et le droit avant chaque enregistrement.
Chaque destinataire est revalidé avant diffusion ; une connexion révoquée est fermée
avec le code 1008 et ne reçoit pas le message. Les lecteurs ne peuvent pas émettre.
`GET /alerts/projects/{id}` n’écrit plus d’alertes : leur actualisation appartient
au planificateur du serveur et au recalcul explicite réservé aux administrateurs.

## Migration

`b8e620d4f731`, après `a7d419c2e630`, ajoute les deux colonnes JSON/droit d’invitation.
Les membres existants sont migrés en **éditeurs**, sans délégation automatique
d’administration. Les invitations déjà en attente deviennent **lecteur** par défaut.
Les administrateurs peuvent ensuite ajuster ces droits dans la gestion d’équipe.
La migration a été vérifiée avec retour arrière transactionnel, puis appliquée à
PostgreSQL local. Sur un autre environnement : `venv/Scripts/python.exe -m alembic upgrade head`.

Redémarrer le backend et recharger le frontend après mise à jour. Une interface déjà
ouverte peut afficher un ancien bouton après un changement effectué ailleurs ;
l’API applique immédiatement le nouveau droit. Les données déjà reçues ne peuvent
pas être effacées du navigateur d’un ancien membre.

Voir [les résultats de vérification](memoire/VERIFICATION-DROITS.txt).
