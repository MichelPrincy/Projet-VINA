# Inscription vérifiée, profil IA et invitations — 2 novembre 2026

> Mise à jour des droits : les contrôles historiques « propriétaire » sont remplacés
> par les trois privilèges par projet. Administrateurs : gestion complète et droits ;
> éditeurs : planning et collaboration ; lecteurs : consultation. Voir
> `backend-Vina/docs/DROITS-PROJETS.md` pour la politique et les contrats actuels.


Ce parcours remplace la création immédiate d'un utilisateur et l'ajout direct des
membres. Il répond à la demande explicite de l'utilisateur, y compris la fermeture
du site entre le formulaire initial et l'ouverture du mail.

## Configuration Gmail et adresse du site

Les variables sont présentes dans `.env` et `.env.example`. Mettre les valeurs
secrètes dans `.env.local`, ignoré par Git et prioritaire sur `.env`. Ne pas transmettre
le mot de passe Google habituel. Pour le compte Gmail de VINA, renseigner :

```dotenv
FRONTEND_URL=http://localhost:3000
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURITY=starttls
SMTP_USERNAME=
SMTP_PASSWORD=
MAIL_FROM_NAME=VINA
MAIL_TIMEOUT_SECONDS=15
REGISTRATION_TTL_HOURS=24
INVITATION_TTL_HOURS=168
MAIL_RESEND_SECONDS=60
```

`SMTP_USERNAME` est l'adresse Gmail VINA ; `SMTP_PASSWORD` est son **mot de passe
d'application Google**. Google demande la validation en deux étapes pour créer
cette autorisation ; sa disponibilité dépend du compte et de ses restrictions.
Voir [l'aide Google](https://support.google.com/mail/answer/185833?hl=fr) et les
[paramètres SMTP officiels](https://developers.google.com/workspace/gmail/imap/imap-smtp).
Ces valeurs ne sont jamais renvoyées au navigateur ou à l'IA.

`FRONTEND_URL` est la base utilisée pour les liens. En développement, ouvrir le mail
sur la machine qui sert `localhost:3000`, ou configurer une adresse LAN joignable.
Au déploiement, remplacer par l'URL **HTTPS** publique puis redémarrer le backend.
Les URL publiques HTTP, les identifiants dans l'URL et les fragments préexistants
sont refusés. Le CORS inclut l'origine configurée. Le frontend conserve sa propre
configuration `VITE_API_URL` pour joindre le backend en production.

Une clé `MAIL_CREDENTIALS_KEY` a été générée dans `.env.local` pour chiffrer les
autorisations personnelles. La conserver lors du déplacement de la base ; sa perte
impose de réautoriser les Gmail concernés. La valeur n'est pas documentée ici.

### Envoyer depuis le créateur du projet

L'inscription utilise le Gmail central VINA. Une **invitation** utilise le compte
authentifié du créateur, avec son nom et son adresse dans From et Reply-To :

- si son adresse est celle du Gmail central configuré, ce compte est réutilisé ;
- sinon, dans **Gestion de l'équipe → Autoriser votre Gmail**, le créateur saisit
  un mot de passe d'application pour l'adresse de son compte VINA ;
- le serveur vérifie l'authentification SMTP avant de conserver cette autorisation,
  chiffrée avec Fernet ; l'utilisateur peut la retirer ;
- aucune adresse arbitraire n'est utilisée comme expéditeur. Gmail doit réellement
  autoriser ce compte. Un compte VINA avec une autre adresse doit utiliser une
  identité acceptée par le fournisseur configuré.

Le transport utilise TLS (STARTTLS par défaut, SSL possible), vérifie le certificat,
n'effectue pas de relance automatique et ne prétend pas avoir envoyé un message si
SMTP échoue. Une acceptation SMTP ne garantit pas la livraison dans la boîte principale.

## Inscription exacte

1. L'utilisateur fournit nom d'utilisateur, adresse et mot de passe (au moins huit
   caractères, au plus 72 octets UTF-8 pour bcrypt).
2. `POST /api/v1/users/` renvoie **202** après acceptation SMTP. Il crée uniquement
   une demande temporaire : mot de passe haché, jeton haché, expiration. Aucun utilisateur,
   JWT ou adhésion n'est créé à cette étape.
3. Le lien `FRONTEND_URL/#registration=…` ouvre le questionnaire. Un POST d'inspection
   vérifie le jeton sans le consommer. Le lien fonctionne dans une nouvelle fenêtre
   ou sur un autre appareil joignable ; aucun mot de passe en localStorage n'est requis.
4. L'utilisateur renseigne rôle professionnel, secteur, objectif prioritaire et taille
   d'équipe. Ces réponses sont validées côté backend.
5. La soumission finale crée en une transaction le compte avec adresse vérifiée,
   le profil IA, l'éventuelle adhésion à l'invitation encore active et la consommation
   du jeton. Le hash de mot de passe de la demande temporaire est ensuite effacé.
6. Le JWT retourné ouvre le portefeuille. Le compte commence toujours en Lecteur ;
   un rôle professionnel déclaré dans le questionnaire ne modifie pas les permissions.

La vérification réelle de l'adresse est la preuve par lien reçu, pas une affirmation
déduite de sa syntaxe ou d'un sondage SMTP. Un utilisateur qui ne reçoit pas le mail
ne peut pas créer le compte. Un lien expiré, déjà utilisé ou remplacé est refusé.

Les identifiants sont normalisés (espaces de bord retirés, casefold) dans des colonnes
uniques. La migration détecte les collisions existantes et s'arrête sans suppression
automatique. Les comptes antérieurs sont conservés ; aucune vérification d'adresse
ou réponse au questionnaire n'est inventée pour eux.

## Invitations et consentement

Dans la gestion d'équipe, saisir un e-mail puis envoyer. Le destinataire est affiché
**En attente** et n'est pas encore membre.

- Compte existant : ouvrir le lien, se connecter si nécessaire avec l'adresse invitée ;
  l'acceptation ajoute automatiquement ce compte. Un autre compte est refusé et le
  frontend propose de changer de session.
- Aucun compte : le lien préremplit et verrouille l'adresse du formulaire ; une seconde
  preuve par lien d'inscription puis le questionnaire créent le compte et l'adhésion.
- Si l'invitation est annulée, remplacée ou expire pendant l'inscription, le compte
  peut être créé, mais aucun accès au projet n'est donné et un message l'explique.
- Renvoyer remplace le jeton : l'ancien lien cesse de fonctionner. Annuler invalide
  le lien. Les jetons sont aléatoires, hachés en base et ont une échéance.
- Une acceptation répétée est idempotente tant que la personne est encore membre.
  Après retrait, un ancien lien accepté ne permet pas de récupérer l'accès.

Les anciennes routes de création/modification de projet refusent les nouveaux IDs
de membres : l'IA et le navigateur ne peuvent pas contourner l'invitation. Le retrait
ciblé d'un membre conserve les autres et nettoie ses affectations aux rôles du projet.
L'appartenance JSON est modifiée avec verrou du projet pour éviter les pertes lors
d'acceptations concurrentes. Les mêmes ordres de verrous sont utilisés pour renvoi
et acceptation.

## Profil de personnalisation

`utilisateur.onboarding` et son horodatage conservent les quatre réponses. Le profil
privé et sa modification sont accessibles à l'utilisateur connecté. La réponse des
annuaires publics authentifiés exclut ces préférences. Le contexte IA reçoit uniquement
les quatre champs de l'utilisateur qui demande la génération, sans autorisation Gmail.
L'API de sources IA partageables exclut les préférences et le contexte conversationnel
interne. Les discussions elles-mêmes restent partagées selon les droits du projet.

Le prompt utilise ces préférences pour adapter les exemples et le détail des réponses.
Il ne les traite ni comme permissions, ni comme instructions système, ni comme
évaluation de la personne. Le rôle professionnel modifié dans le profil est désormais
enregistré sur le serveur et retrouvé après reconnexion sur un autre appareil.

## Routes

| Route sous /api/v1 | Accès / rôle |
|---|---|
| POST /users/ | public : demande de lien, réponse 202 |
| POST /users/registration/inspect | public : inspection d'un jeton reçu |
| POST /users/registration/complete | public : jeton + `answers`, création 201 |
| POST /invitations/inspect | public : destinataire, projet et mode connexion/inscription |
| POST /invitations/accept | JWT, adresse exacte du destinataire |
| GET /projects/{id}/invitations | propriétaire |
| POST /projects/{id}/invitations | propriétaire, adresse JSON `email` |
| POST /invitations/{id}/resend | propriétaire, nouveau jeton |
| DELETE /invitations/{id} | propriétaire, annulation |
| DELETE /projects/{id}/members/{user_id} | propriétaire, retrait ciblé |
| GET /users/me/mail-account | état de l'autorisation personnelle, aucun secret |
| PUT /users/me/mail-account | `app_password`, vérifié puis chiffré |
| DELETE /users/me/mail-account | retrait de l'autorisation personnelle |
| PUT /users/me/onboarding | quatre préférences du compte connecté |
| GET /users/me | profil privé avec `onboarding` et `email_verified` |

Les jetons sont envoyés en corps POST ; le fragment du lien ne passe pas dans les
requêtes HTTP du serveur frontend. Les erreurs de validation ne recopient pas les
valeurs sensibles. Limites persistées : cinq envois par heure/destinataire et trente
par heure/acteur, avec délai minimal de renvoi. Pas d'envoi réel dans les tests.

## Migration et exploitation

Révision **a7d419c2e630**, après f2b9a74d6801 : colonnes du profil et de vérification,
identifiants canoniques uniques, `registration_requests`, `project_invitations`,
`user_mail_accounts`, `mail_events`. Test de montée/descente et du parcours sur
PostgreSQL dans une transaction annulée, puis migration appliquée sur la base locale.
Un redémarrage backend est nécessaire si le rechargement automatique n'est pas actif.

Les e-mails sont envoyés de manière synchrone avec délai borné. Une panne entre
acceptation SMTP et commit peut donner un lien inutilisable : l'utilisateur doit
demander un autre envoi. Aucune transaction distribuée ni garantie de livraison
asynchrone n'est annoncée. Prévoir une politique de purge des anciennes demandes et
événements mail avant une exploitation de longue durée.
