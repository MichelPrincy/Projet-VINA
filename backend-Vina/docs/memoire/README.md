# Mémoire technique VINA

Initialisée le **2 novembre 2026**, sur demande de l'utilisateur. Périmètre initial : backend et deux PDF fournis. À la demande suivante de l'utilisateur, le frontend a été examiné et raccordé aux mises à jour backend. Les correctifs SEC-01, SEC-02, DATA-01 et DATA-02 ont ensuite été appliqués le même jour ; voir SECURITY.md à la racine du backend et ../DATES-EVALUATIONS.md.

Cette mémoire enregistrée dans le dépôt sert à reprendre le travail lors des sessions suivantes. Elle ne constitue pas une promesse de mémorisation automatique de chaque détail hors de ce dépôt. Les faits ci-dessous sont datés ; le code reste la source de vérité.

## Accès rapide

- [Droits par projet : administrateur, éditeur, lecteur/client](../DROITS-PROJETS.md) :
  attribution et invitations réservées aux admins, créateur protégé, planning éditable,
  lecteurs sans écriture, restrictions IA et révocation WebSocket. Migration
  `b8e620d4f731` appliquée sur PostgreSQL local ; anciens membres migrés éditeurs.
- [Vérification des droits](VERIFICATION-DROITS.txt) : 327 tests backend, 55 parcours
  navigateur réussis sur 56 cas distincts (un test souris ignoré sur mobile), build
  frontend et parcours PostgreSQL annulés vérifiés.

- [Inscription vérifiée et invitations Gmail](../INSCRIPTION-INVITATIONS.md) : compte
  créé après lien + questionnaire, réponses persistées pour l'IA, invitations acceptées
  avant adhésion et Gmail personnel chiffré ; migration a7d419c2e630 appliquée localement.
- [Vérification de l'inscription et des invitations](VERIFICATION-MAIL.txt) : 238 tests
  backend, 45 tests navigateur réussis et une exception souris mobile ; migration et
  parcours PostgreSQL vérifiés, envoi Gmail réel à configurer.

- [Chat VINA IA](../IA-CHAT.md) : atelier intégré à une conversation, contexte des
  douze échanges précédents, messages persistés, réponses structurées et commandes
  validables dans le fil ; frontend détaillé dans vina-front/docs/CHAT-IA.md.
- [Vérification du chat](VERIFICATION-CHAT.txt) : 221 tests backend, scénario
  PostgreSQL annulé, 29 tests navigateur réussis et un cas souris ignoré sur mobile.

- [Actions CRUD IA](../IA-ACTIONS.md) : extension explicitement demandée par l'utilisateur,
  mode `changes`, aperçu annulé, créations/modifications/suppressions transactionnelles,
  contrôle selon le privilège du projet, protection contre aperçu périmé et audit avant/après.
- [Vérification finale des actions IA](VERIFICATION-ACTIONS.txt) : 213 tests backend,
  scénario PostgreSQL annulé, 27 tests navigateur réussis et 1 cas souris ignoré sur mobile.

- [Validation des modules IA](VERIFICATION-IA.txt) : 200 tests réussis et migration PostgreSQL locale vérifiée.
- [Modules IA, rapports et alertes](../IA.md) : activation multi-fournisseur, suggestions validables, exports et règles de santé ; migration f2b9a74d6801 appliquée sur PostgreSQL local.

- [Dates textuelles et évaluations corrigées](../DATES-EVALUATIONS.md) : dates des tâches en VARCHAR(100), formats conservés et critères existants mis à jour sans réinsertion.
- [Validation actuelle](VERIFICATION-DATES-EVALUATIONS.txt) : 175 tests réussis, sécurité incluse.

- [Correctifs sécurité vérifiés](VERIFICATION-SECURITE.txt) : 166 tests HTTP/ASGI réussis après correction de SEC-01 et SEC-02 ; [configuration et redémarrage](../../SECURITY.md).
- [Audit et priorités](AUDIT.md) : anomalies, écarts au cadrage, ordre de traitement.
- [API](API.md) : **102 opérations HTTP métier + 1 WebSocket**, signatures, réponses et contrôles d'accès. Ajouter `GET /` public, soit 103 opérations HTTP applicatives au total.
- [Contrats](CONTRATS.md) : tous les schémas Pydantic, champs, héritages, valeurs autorisées et calculs.
- [Données](DONNEES.md) : tous les modèles ORM, relations, contraintes et propriétés.
- [OpenAPI généré](openapi-audit.json) : schéma produit en important l'application avec une URL SQLite de substitution ; aucune connexion à la base du projet.
- [Vérifications locales](VERIFICATION.txt) : résultats exacts, limites précisées dans l'audit.
- [CDC extrait](cdc-extrait.txt) et [offre extraite](offre-extrait.txt) : texte des 15 et 30 pages, avec repères de pages. Les tableaux PDF peuvent perdre leur disposition à l'extraction ; consulter les originaux pour les arbitrages de mise en page.
- [Générateur](generer_inventaire.py) : `python backend-Vina/docs/memoire/generer_inventaire.py` depuis la racine reconstruit API, contrats et données par analyse AST. Il ne reconstruit ni OpenAPI, ni l'audit, ni les vérifications.

## Produit et référence documentaire

VINA vise la gestion, le suivi et l'évaluation de projets pour ALTIORA / E PREST : missions clients, projets internes, projets de stagiaires. Le CDC V1.0 de juillet 2026 constitue le cadrage métier ; l'offre technique V1.1 détaille sa mise en œuvre en seize semaines. Ses engagements sont des objectifs à comparer au code, pas des preuves de fonctionnalités livrées.

Sources originales :

- `C:/Users/miche/Desktop/PROJET 2026/Porte feuille E PREST/Doc/CDC_ALTIORA_ENI_GestionProjet_2026.pdf`
- `C:/Users/miche/Desktop/PROJET 2026/Porte feuille E PREST/Doc/Offre technique projet VINA.pdf`

P1 à P6 sont obligatoires : portefeuille ; planification ; suivi ; rapports/CR assistés ; évaluation ; assistant IA et alertes. P7 risques, P8 ANDRY Finance, P9 portail sont SHOULD. Gantt, collecte terrain, export bailleur et bilinguisme sont COULD. La messagerie interne figure parmi les exclusions V1 dans les deux documents, alors qu'un chat est implémenté : écart à arbitrer, sans supprimer de fonctionnalité sur la seule base de cet audit.

Principes métier structurants : santé projet justifiée par des règles déclaratives versionnées ; IA limitée à des outils en lecture seule et aux données autorisées ; chiffres sourcés ; validation humaine avant diffusion ; aucune évaluation automatique des personnes ; corrections d'indicateurs tracées. Stack attendue : FastAPI/PostgreSQL, Claude/LangChain, React, Docker. Le frontend React n'a pas été vérifié.

## Architecture existante

`app/main.py` crée FastAPI 1.0.0 (version de l'application), configure CORS avec quatre origines de développement et inclut `app/api/router.py` sous `/api/v1`. Les dépendances sont épinglées dans `requirements.txt`. `app/core/config.py` charge `PROJECT_NAME` et `DATABASE_URL` depuis l'environnement/dotenv, sans validation de configuration. Le pilote PostgreSQL déclaré est psycopg2. SQLAlchemy utilise un moteur synchrone, `pool_pre_ping`, des sessions par requête et une base déclarative. Alembic importe tous les modèles via `app/models/__init__.py`.

Les anciens CRUD accèdent directement aux sessions SQLAlchemy. Les nouveaux modules IA/rapports/alertes disposent de services dédiés dans app/services : contexte autorisé, adaptateur multi-fournisseur, générations persistées, application transactionnelle, exports Word/PDF/Markdown et règles déclaratives avec scan périodique. L'intégration Finance et le portail client restent à développer ; PortailToken demeure un modèle préparatoire.

## Authentification et autorisations

Le parcours d'inscription a ensuite changé à la demande de l'utilisateur : POST /users/
renvoie 202 et crée une demande temporaire, pas un utilisateur. Le compte, le JWT et
les préférences IA sont créés seulement après lien reçu et questionnaire complet.
Les identifiants canoniques sont uniques en base ; les ajouts de membres passent par
des invitations à accepter. Les paragraphes d'audit ci-dessous décrivent le parcours
antérieur ; le contrat courant est dans ../INSCRIPTION-INVITATIONS.md et API.md.

`POST /api/v1/users/` reçoit un JSON UserCreate ; l'inscription impose `Lecteur` malgré le niveau demandé. `POST /api/v1/users/login` reçoit `{"login": "email ou nom", "motdepasse": "..."}` et retourne access_token/token_type. Le JWT HS256 porte l'identifiant utilisateur sous `sub` et expire après 24 h ; les mots de passe passent par bcrypt/passlib. Le secret de signature provient désormais de JWT_SECRET_KEY (environnement, .env.local puis .env), sans valeur par défaut ; il est validé au démarrage et la clé de démonstration est refusée.

Toutes les autres routes métier HTTP héritent de `get_current_user` par le routeur protégé. Le helper `get_accessible_project` vérifie appartenance et privilège admin/editor/viewer. `owner_only` est un alias historique du droit admin, incluant les administrateurs délégués. Aucun passe-droit Administrateur n'y est prévu. Les projets, les évaluations/KPI/risques et le chat utilisent ces règles, et les tâches/sous-tâches, phases, rôles et cadre logique/jalons/livrables appliquent désormais également le cloisonnement projet via les helpers centralisés. La liste générale des tâches est filtrée sur les projets accessibles. Les droits globaux du compte n’accordent aucun accès projet. La matrice demandée est désormais à trois privilèges par projet : admin, éditeur, lecteur/client ; voir ../DROITS-PROJETS.md.

Un compte peut modifier/supprimer son propre profil ; un Administrateur peut agir sur les autres comptes et modifier les niveaux d'accès. La lecture de l'annuaire et des profils est ouverte à tous les utilisateurs connectés. UserResponse ne contient pas le hachage du mot de passe.

## Parcours et règles actuelles

### Projets et planification

La liste des projets charge tous les projets puis filtre en Python sur le propriétaire et `membres_equipe`. La création force le propriétaire à l'utilisateur connecté ; le JSON exige pourtant encore `id_utilisateur`. Modification et suppression sont réservées aux administrateurs du projet. La modification utilise ProjectCreate, donc exige notamment `nom_projet` et `id_utilisateur`, même si ce dernier est ignoré. `sante` est un texte fourni par le client, sans calcul de règles ni justification.

La progression retournée est calculée par agrégation des tâches : a_faire=0 ; en_cours=0,5 ; a_valider=0,75 ; termine=1. Le pourcentage est la moyenne pondérée par le nombre de tâches, arrondie à une décimale ; zéro tâche donne zéro. Les sous-tâches, charges, jalons et activités ne contribuent pas à ce calcul. La colonne persistée `progress` n'est pas synchronisée avec la valeur calculée ; éviter de la réutiliser comme résultat fiable dans un futur service IA.

Les phases portent des dates texte et un statut. Une tâche appartient à un projet, peut référencer une phase et un rôle, porte des dates textuelles VARCHAR(100) côté ORM et chaînes de 100 caractères maximum côté API, un statut Kanban, une priorité et une charge estimée. `_check_phase` garantit seulement que la phase indiquée appartient au projet de la tâche. L'assignation active est par rôle, lié à plusieurs utilisateurs ; aucun endpoint d'affectation individuelle ni de dépendances n'est exposé, malgré les tables AffectationTache et TacheDependance. Les sous-tâches peuvent être ajoutées, listées, modifiées, supprimées et cochées/décochées.

### Suivi et cadre logique

Hiérarchie : CadreLogique → ObjectifSpecifique → Resultat → Activite. Chaque niveau porte indicateurs textuels, source de vérification et hypothèses. La lecture du cadre retourne l'arbre imbriqué. Une seule création de cadre par projet est vérifiée au niveau applicatif, sans contrainte UNIQUE de base. Phases → Jalons → Livrables ; leurs statuts sont déclaratifs, pas recalculés selon les dates ou livraisons. Aucun stockage de fichier de livrable n'est fourni.

Les KPI numériques sont indépendants de cette matrice textuelle : Indicateur lié au projet, baseline, cible, date cible optionnelle, unité, fréquence, source et dernière valeur. À la création, la valeur actuelle reprend la baseline. `POST .../indicateurs/{id}/valeurs` ajoute une ligne auteur/date/commentaire et met à jour le cache valeur_actuelle dans la même transaction. Aucun endpoint de modification d'une ligne historique. Le journal se lit du plus récent au plus ancien. La suppression d'un indicateur supprime aussi tout son journal : l'append-only est une convention API locale, pas une conservation immuable globale.

Progression KPI = `(actuelle - référence)/(cible - référence)*100`, bornée à [0,100], à une décimale. Si référence=cible : 100 si actuelle>=cible, sinon 0. La formule permet les cibles décroissantes quand le dénominateur est non nul ; elle ne mesure pas la trajectoire temporelle. Aucun taux financier n'est calculé et seul le budget prévu existe sur Projet.

### Évaluations et risques

Évaluations Mi-parcours ou Finale, auteur fixé au compte connecté. Six critères OCDE-CAD : Pertinence, Cohérence, Efficacité, Efficience, Impact, Durabilité ; notes entières 1–5, argumentaire non vide au sens min_length. Les doublons sont refusés. Le score global est la moyenne à deux décimales. La validation exige les six critères, pas un rôle de validateur distinct. Une évaluation peut être créée directement Validé si complète. Brouillon peut rester Brouillon, devenir Validé ou Archivé ; Validé peut rester Validé ou devenir Archivé ; Archivé reste Archivé. La mise à jour réutilise les lignes de critères existantes par leur nom (identifiants stables), ajoute les nouveaux critères et retire ceux omis, sans conflit de réinsertion. Le contenu est modifiable uniquement en Brouillon ; seule une évaluation Brouillon est supprimable.

Les recommandations commencent Ouverte puis avancent En cours puis Clôturée, sans retour arrière ; les statuts identiques restent autorisés. Responsable et échéance sont optionnels. La création est interdite sur évaluation archivée ; les mises à jour et suppressions de recommandations ne réappliquent pas cette interdiction. Une recommandation clôturée ne peut être supprimée mais ses autres champs restent modifiables. L'existence d'un responsable est vérifiée, son appartenance au projet ne l'est pas.

Les risques/problèmes ont impact, probabilité, mitigation, propriétaire, statut et escalade booléenne. Criticité = probabilité (1/2/3) × impact (1/2/3/4), avec niveaux Faible <3, Moyen ≥3, Élevé ≥6, Critique ≥9. L'escalade n'entraîne aucune notification ; le risque n'alimente pas de calcul de santé. Le propriétaire, facultatif, est vérifié comme utilisateur existant seulement.

### Chat humain temps réel

Historique REST avec channel optionnel, limit=200 (1–500), before_id optionnel ; sélection des derniers messages puis renversement pour les retourner chronologiquement. Réponse enrichie du nom/avatar et date UTC suffixée Z.

WebSocket `/api/v1/chat/ws/{project_id}?token=JWT` : accepte la connexion, authentifie, contrôle l'appartenance puis enregistre la connexion en mémoire. Refus : message d'erreur et fermeture 1008. Entrée JSON `{"message":"Bonjour","channel":"general"}`. Canaux general/sprint/tech/direction ; 2 000 caractères maximum après trim ; message vide ignoré. Persistance avant diffusion à toutes les connexions du projet, quel que soit le canal. Les canaux sont des catégories, sans permissions spécifiques. L'identité provient du token. Les accès et l'expiration du token ne sont pas revérifiés durant la connexion. Le gestionnaire en mémoire ne partage pas les messages entre processus/workers. Ce chat n'est pas un assistant IA.

## Migrations et démarrage

Chaîne linéaire : `84412d1645de` (initiale) → `17c7631528ea` (dates tâches vers VARCHAR) → `a3f1c9d27b64` (phase tâche) → `c5e8b21a9f03` (matrice/activités) → `e1a7d3c94b20` (chat horodaté, OCDE, recommandations, valeurs KPI, risques). La révision suivante f2b9a74d6801 ajoute ai_generations et les événements d’alertes ; elle a été appliquée et vérifiée sur PostgreSQL local le 2 novembre 2026. Un scénario IA/applications/dates/évaluation a été vérifié dans une transaction annulée, sans appel fournisseur.

La dernière migration conserve l'ancienne table risque si elle contient des données ; sinon elle la supprime. Elle attribue aux anciens messages la date de migration et ne reconstitue pas automatiquement les séries historiques à partir des KPI préexistants. Le downgrade ne recrée pas risque : retour arrière à tester séparément.

Le backend contient un venv Windows. Commande de lancement attendue depuis backend-Vina : `venv/Scripts/python.exe -m uvicorn app.main:app --reload`. Variables utilisées actuellement : PROJECT_NAME, DATABASE_URL et JWT_SECRET_KEY (obligatoire pour l’API). L'audit initial n'avait pas exécuté les migrations ; la migration IA a depuis été appliquée sur PostgreSQL local. Les clés des fournisseurs restent à renseigner. Ne pas lancer automatiquement `alembic upgrade head` sur une base existante avant d'avoir résolu et testé les divergences de schéma.

## Suite recommandée

Les autorisations projet, le secret JWT, les types des dates de tâches et la correction des critères d’évaluation ont été corrigés. Poursuivre par les autres points d’intégrité et la matrice des rôles métier. Consolider P1–P3 et les tests avant de réaliser moteur de santé/alertes et modules IA/rapports. Voir les critères précis dans AUDIT.md. Toute future analyse du frontend nécessite l'extension du périmètre par l'utilisateur.

## État des modules IA après implémentation

Le fournisseur est configurable via AI_API_KEY, AI_PROVIDER, AI_BASE_URL et AI_MODEL. Auto-détection des préfixes xai-/nvapi-, adaptateur Chat Completions et validation des sorties. Les jobs pending/running/ready/failed sont consultables sous /api/v1/ai ; une confirmation selon le privilège courant applique une seule fois les suggestions de phases, tâches, sous-tâches, évaluations en brouillon, risques, KPI, cadre logique et recommandations. Les rapports/CR suivent un circuit de relecture/validation/publication ; aucun envoi e-mail automatique. Le moteur de santé/alertes utilise des règles versionnées et fonctionne sans IA. Le champ historique Projet.sante reste manuel ; utiliser la nouvelle route de santé pour le calcul. Voir ../IA.md pour les limites et exemples. Le frontend est branché ; les fournisseurs réels restent non testés sans clé.

## Intégration frontend du 2 novembre 2026

Le parcours actif de vina-front a été rétabli pour VINA, avec conservation des anciennes sources FORMA-IA sous src/legacy. Les nouvelles vues atelier IA, rapports, alertes et assistant de portefeuille utilisent les API ci-dessus. Le client gère les 401/403, les exports authentifiés, les jobs consultables et les dates textuelles sans troncature. Consulter vina-front/docs/INTEGRATION-BACKEND.md pour les changements, vérifications et suites proposées. Les mentions historiques de frontend non analysé dans les audits précédents ne décrivent plus cet état courant.

## Finitions frontend

Des retouches de fluidité ont ensuite été appliquées sans refonte visuelle : transitions mesurées, respect des mouvements réduits, chargement non destructif, Kanban horizontal adapté au mobile et correction du cycle requestAnimationFrame du glisser-déposer. Voir vina-front/docs/FLUIDITE.md pour le périmètre et les vérifications.

Le mode sombre a ensuite été harmonisé : surfaces bleu nuit graduées, contrastes de
texte et champs unifiés, accents bleu/or, dialogues et navigation cohérents. Voir
vina-front/docs/MODE-SOMBRE.md. L'Atelier IA démarre désormais sur le mode de commandes
pour les utilisateurs autorisés selon leur privilège ; la réponse consultative reste un choix distinct et peut être
transformée en brief d'actions. Le périmètre IA en lecture seule mentionné dans les
documents initiaux décrit l'état et le cadrage antérieurs à cette demande utilisateur.
