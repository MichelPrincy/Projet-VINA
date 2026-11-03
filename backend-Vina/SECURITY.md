# Sécurité et configuration JWT

Le backend exige `JWT_SECRET_KEY` : secret aléatoire d'au moins 32 octets,
sans valeur par défaut. Une configuration absente, trop courte ou utilisant l'ancien
préfixe de démonstration empêche l'import de la sécurité et le démarrage de l'API.

Ordre de priorité : environnement du processus, `backend-Vina/.env.local`,
`backend-Vina/.env`. Ces fichiers sont résolus depuis le répertoire du backend,
indépendamment du répertoire courant. Un fichier `.env.example` sans secret réel
est fourni. Pour générer une clé :

```powershell
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

La clé locale a été générée dans `.env.local`, ignoré par Git. En déploiement,
fournir une clé stable et commune aux instances via le gestionnaire de secrets ou
l'environnement. Ne pas commiter de clé. Le `.env` déjà suivi par Git n'a pas été
modifié ; les règles d'exclusion ne retirent pas les fichiers déjà versionnés.

Redémarrer le backend après un changement de clé. Les anciens tokens ne sont plus
valides : les utilisateurs doivent se reconnecter. Les mots de passe restent valides.

## Politique d'accès projet

Chaque ressource projet est réservée au propriétaire et aux membres indiqués dans
`membres_equipe`. Les sous-tâches, objectifs, résultats, activités, jalons et livrables
remontent jusqu'au projet parent avant lecture ou mutation. Sans appartenance :
403 ; ressource inexistante : 404 ; sans authentification : 401.

La liste des tâches sans filtre retourne uniquement celles des projets accessibles.
Un rôle ou une phase associé à une tâche doit appartenir à son projet. Un jalon ne
peut pas être déplacé dans un autre projet, même si l'utilisateur y a accès.

Les privilèges par projet sont désormais `admin`, `editor` et `viewer` :
administrateur complet, éditeur du planning, lecteur/client sans écriture.
Le créateur reste administrateur permanent ; un administrateur peut déléguer les
trois droits aux invités. Le rôle global du compte ne donne aucun passe-droit.
L’API, les commandes IA et le WebSocket vérifient les droits courants en base.
Voir [la matrice, les contrats et la migration](docs/DROITS-PROJETS.md).

## Vérification

Depuis le dossier backend :

```powershell
venv/Scripts/python.exe -m unittest discover -s tests -v
```

Les tests exécutent les requêtes HTTP via ASGI, avec de vrais JWT et la dépendance
DB substituée par SQLite en mémoire (clés étrangères activées). Aucun accès à la
base du projet ni migration. Ils couvrent les opérations corrigées avec propriétaire,
membre, non-membre et sans token, la liste filtrée, les références interprojets,
le rejet des anciens tokens et l'échec sur une configuration JWT invalide.
