# Audit du backend VINA

État du 2 novembre 2026. Analyse du code Python, schémas, modèles, cinq migrations, dépendances et des deux documents de cadrage. Aucun frontend analysé. Les priorités ci-dessous sont des propositions d'amélioration ; elles n'ont pas été appliquées au code applicatif.

## Correctifs du 2 novembre 2026

**SEC-03 corrigé selon le périmètre demandé par l’utilisateur : trois privilèges
par projet (admin, éditeur, lecteur/client).** Les cinq rôles du cadrage initial ne
sont pas réintroduits. Seuls les admins attribuent les droits et invitent ; les
éditeurs écrivent sur le planning ; les lecteurs consultent sans écrire. Les actions
IA et le WebSocket appliquent ces contrôles. Voir [DROITS-PROJETS.md](../DROITS-PROJETS.md)
et [VERIFICATION-DROITS.txt](VERIFICATION-DROITS.txt), qui remplacent les constats
historiques d’absence de matrice ci-dessous.

Validation après correction : **166 tests réussis**, dont 160 cas couvrant les 40 opérations modifiées avec quatre profils d'accès. Détail dans [VERIFICATION-SECURITE.txt](VERIFICATION-SECURITE.txt). Les limites et résultats de l'audit initial en bas de ce document restent historiques.

SEC-01 et SEC-02 sont corrigés : contrôle du projet sur les quatre routeurs concernés et leurs enfants, filtrage de la liste des tâches, vérification du projet des rôles/phases assignés, clé JWT aléatoire locale hors Git et configuration obligatoire en environnement. Les constats dans le tableau ci-dessous décrivent l’état initial. Voir `../../SECURITY.md` et `tests/test_security.py` pour la politique et les régressions. SEC-03 a ensuite été corrigé selon la matrice à trois privilèges ci-dessus.

DATA-01 et DATA-02 sont également corrigés : dates des tâches alignées sur le VARCHAR(100) de la migration existante conformément au choix utilisateur, schémas API en chaînes facultatives bornées à 100 caractères ; mise à jour des critères en place avec conservation de leur identifiant. Voir [DATES-EVALUATIONS.md](../DATES-EVALUATIONS.md). Les lignes du tableau conservent les constats historiques.

Validation cumulée : **175 tests réussis** ; voir [VERIFICATION-DATES-EVALUATIONS.txt](VERIFICATION-DATES-EVALUATIONS.txt).

## Mise en place IA / rapports / alertes

Les constats d’absence ci-dessous décrivent l’audit initial. Une couche de services IA multi-fournisseur, les suggestions validables, l’assistant projet/portefeuille, les rapports/CR avec exports Word/PDF et un moteur déterministe d’alertes ont depuis été implémentés. Migration f2b9a74d6801 appliquée sur PostgreSQL local. Voir [IA.md](../IA.md) pour le périmètre exact et ses limites : frontend non branché, fournisseur réel non testé sans clé, pas d’e-mail, pas de moteur financier ni de file de jobs externe durable.

## Synthèse

Le backend constitue un socle CRUD de gestion et de suivi-évaluation. Les contrôles existants sur les projets, les évaluations, KPI, risques et chat sont utiles, mais ils ne couvrent pas toutes les ressources. Les modules IA et rapports obligatoires ne sont pas présents dans les sources inspectées. Une table ou un champ préparatoire ne vaut pas un module livré. Aucune conformité globale au CDC ne peut être déclarée à ce stade.

## Anomalies et améliorations prioritaires

L'inscription par lien, le questionnaire persisté et les invitations Gmail ont ensuite
été implémentés : voir [INSCRIPTION-INVITATIONS.md](../INSCRIPTION-INVITATIONS.md).
L'unicité des identifiants utilisateurs est désormais protégée par des clés normalisées
uniques (partie utilisateur de DATA-07) ; l'unicité cadre/projet et les autres points
de cette ligne ne sont pas clos. Les nouveaux membres ne sont plus ajoutés directement.

Extension ultérieure demandée par l'utilisateur : les outils IA permettent désormais
le CRUD métier avec aperçu et confirmation propriétaire, voir [IA-ACTIONS.md](../IA-ACTIONS.md).
Ce changement de périmètre ne vient pas du CDC. Le registre de commandes ajoute des
contrôles de données et d'appartenance ; cela ne clôt pas globalement DATA-03/05/06
sur les anciens endpoints manuels ni SEC-03 sur la matrice des rôles métier.

| ID / priorité | Constat et preuve | Conséquence | Correction proposée / vérification attendue |
|---|---|---|---|
| SEC-01 / P0 | `tasks.py`, `phases.py`, `role.py`, `framework.py` héritent du JWT mais ne contrôlent ni membre ni propriétaire du projet. `GET tasks/` sans filtre lit toutes les tâches. | Un utilisateur connecté peut lire ou modifier des ressources de projets auxquels il n'appartient pas, selon les routes. | Résoudre le projet de chaque ressource, y compris enfants, appliquer une politique centrale par action ; tests croisés de deux projets pour chaque méthode. |
| SEC-02 / P0 | `core/security.py:8` contient une clé JWT constante de démonstration ; `deps.py` l'utilise pour vérifier les tokens. | La connaissance du code permet de signer des identités arbitraires pour des comptes existants. | Secret fort en variable d'environnement, échec au démarrage s'il manque, rotation et invalidation des anciens tokens ; vérifier qu'un JWT signé avec l'ancienne clé est refusé. |
| DATA-01 / P1 | Migration `17c7631528ea` transforme les trois dates de tache en VARCHAR(100), alors que `models/task.py` et TaskBase les déclarent DateTime/datetime. Aucune migration suivante ne rétablit les types. | Modèle ORM et schéma issu des migrations divergent ; comportement des tris, comparaisons, écritures dépend du moteur/pilote. | Choisir le type métier, nettoyer les données et écrire une migration PostgreSQL avec conversions explicites ; valider montée depuis zéro et depuis un jeu historique. Ne pas affirmer qu'une erreur runtime a déjà été observée sur PostgreSQL. |
| DATA-02 / P1 | `update_evaluation` remplace les objets critères par de nouveaux objets ; contrainte UNIQUE(id_evaluation,critere). | Le flush ORM peut insérer un nouveau critère avant de supprimer l'ancien et lever IntegrityError lors d'une correction ordinaire. | Mettre à jour les critères existants par nom, ou supprimer puis flush avant insertion dans une transaction ; régression avec la même grille modifiée. Voir VERIFICATION.txt pour la reproduction locale. |
| SEC-03 / P1 | Trois niveaux globaux existent mais Lecteur/Éditeur ne sont pas vérifiés pour les écritures ; un membre peut créer/valider une évaluation. | La lecture seule métier et la séparation validation/contribution ne sont pas assurées. | Définir les cinq rôles du cadrage et une matrice par projet/opération, sans confondre Role d'affectation et droits d'accès. Tester explicitement les refus d'écriture de Lecture et Client. |
| DATA-03 / P1 | Une phase est contrôlée à l'affectation d'une tâche, mais pas le rôle ; création de rôles et membres sans contrôle d'appartenance ; responsables risque/recommandation seulement vérifiés comme utilisateurs existants. | Références interprojets et assignations incohérentes possibles. | Valider projet, phase, rôle, équipe, responsable dans un même périmètre ; contraintes adaptées et erreurs métier 400/404. |
| DATA-04 / P1 | `Projet.roles` et les backrefs phases/évaluations/KPI/risques n'ont pas de politique de suppression ORM homogène ; plusieurs FKs projet n'ont pas de ON DELETE CASCADE (tâches, chat, cadre, affectations, alertes, portail). | Supprimer un projet alimenté peut échouer ou perdre des données selon les relations ; des cascades DB seules ne garantissent pas le comportement ORM. | Préférer l'archivage pour l'historique métier ; définir explicitement conservation, cascade et passive_deletes ; tester projet rempli, tâche dépendante et rôle utilisé. Pas de suppression réelle exécutée pendant l'audit. |
| DATA-05 / P1 | Les `Optional` des schémas Update autorisent null pour des colonnes parfois NOT NULL ; tailles de chaînes ORM souvent absentes des schémas ; noms/argumentaires acceptent des espaces ; dates texte libres, charges et budget négatifs possibles. | Erreurs SQL non traitées, données incohérentes, argumentation vide en pratique. | Distinguer champ absent/null, contraindre texte trim, longueurs, nombres finis/non négatifs et chronologie ; tests de données limites. |
| DATA-06 / P1 | Journal KPI ajouté par POST, mais DELETE indicateur efface ses valeurs ; baseline modifiable sans audit ; cache valeur_actuelle sans gestion explicite de concurrence. | La traçabilité durable demandée n'est pas garantie ; les écritures simultanées peuvent désynchroniser le cache du dernier événement. | Archivage indicateurs, audit séparé, convention de période/horodatage métier, liens de correction, verrouillage ou calcul fiable du dernier événement. |
| API-01 / P2 | ProjectCreate sert aussi au PUT et exige id_utilisateur alors que le serveur ignore ce champ ; classes User/Task dupliquées dans project_schema.py ; SubTaskUpdate défini mais PUT utilise SubTaskCreate. | Contrats inutilement contraignants, confusion et maintenance fragile. | Schémas Create/Update cohérents, propriétaire côté serveur uniquement, suppression des doublons après vérification de leurs imports ; générer et tester OpenAPI. |
| DATA-07 / P2 | Unicité username contrôlée par requête mais pas par contrainte DB ; unicité cadre/projet uniquement applicative. | Courses possibles entre requêtes concurrentes ; login ambigu si doublons. | Contraintes UNIQUE et gestion IntegrityError avec rollback ; définir normalisation et casse des identifiants et collisions email/username. |
| PERF-01 / P2 | Liste projets charge tout puis filtre en Python ; absence de pagination générale ; relations imbriquées chargées à la demande (rôles/membres/cadre/critères). | Coût et nombre de requêtes augmentent avec le portefeuille. | Filtrage SQL des projets autorisés, appartenance normalisée, pagination, eager loading adapté et index selon requêtes ; mesurer sur 50 projets/5 000 tâches. |
| WS-01 / P2 | Sessions DB synchrones dans la boucle WebSocket async ; manager local au processus ; accès vérifiés seulement à l'ouverture ; token dans URL. | Blocage potentiel de la boucle, diffusion incomplète avec plusieurs workers, accès conservé après révocation/expiration ; exposition potentielle du token dans les logs d'URL. | Définir durée/revalidation, validation d'origine et masquage des logs ; stockage/pubsub partagé si plusieurs workers ; exécution DB adaptée à la boucle async. |
| WS-02 / P2 | Diffusion à tout le projet pour tous les canaux, y compris direction. | Le nom direction peut laisser supposer une confidentialité qui n'existe pas côté serveur. | Documenter les canaux comme catégories ou ajouter les permissions si c'est le besoin métier ; aucune présomption de canal réservé dans l'intégration. |
| OPS-01 / P2 | Paramètres non validés, CORS codé en dur ; erreurs DB non normalisées sauf suppression utilisateur ; absence de limite de tentatives de connexion et politique de mot de passe dans les sources. | Exploitation et diagnostic fragiles. | Configuration typée, origines par environnement, journalisation structurée sans secrets, erreurs cohérentes et protections d'authentification adaptées. |
| OPS-02 / P2 | Pas de suite de tests, Docker/compose, CI ou procédures de sauvegarde repérés dans backend-Vina hors venv. | Qualité, déploiement reproductible et objectifs de disponibilité non démontrés. | Tests API/permissions et migrations PostgreSQL ; CI, Docker, santé/liveness et readiness DB séparées, sauvegarde et restauration testées. Leur absence ici ne prouve pas l'absence d'infrastructure externe. |

P0 = sécurité à traiter avant exposition partagée ; P1 = intégrité et fonctionnement métier ; P2 = contrats, robustesse, exploitation et performance. L'ordre peut être ajusté avec l'utilisateur selon le contexte de déploiement.

## Couverture fonctionnelle face au CDC et à l'offre

Références : CDC pp.7–11 pour exigences et architecture, pp.12–14 pour recette ; offre pp.7–8, 12–15 et 21–24 pour engagements correspondants. Les chemins d'API français donnés dans les documents sont **indicatifs** : utiliser des URL anglaises ne constitue pas en soi une non-conformité.

| Module | Présent dans le code | Manque ou limite observée | État |
|---|---|---|---|
| P1 Portefeuille | CRUD projets, propriétaire/membres, typologie libre, budget prévu, progression calculée | Santé RAG justifiée, règles versionnées, archivage explicite et historique de changements, vue consolidée dédiée | Partiel |
| P2 Planification | Phases, tâches, sous-tâches, rôle collectif, charge, jalons et livrables | API dépendances/affectations individuelles, WBS lots explicites, plan IA éditable et validation ; vues kanban/liste non évaluées car frontend exclu | Partiel |
| P3 Suivi | Cadre logique 4 niveaux, matrice textuelle, KPI numériques, baseline/cible/réalisé, séries auteur/date/commentaire | Lien structuré KPI ↔ ligne de cadre logique, cibles datées obligatoires selon besoin, périodisation, exécution physique activités/jalons et financière, conservation du journal | Partiel |
| P4 Rapports/CR | Aucun module de génération ou API de rapport repéré | Modèles rapports/versions/sources, gabarits, génération asynchrone, revue/validation/diffusion, export Word/PDF, synthèse de notes | Absent dans ce backend |
| P5 Évaluation | Six critères fixes, notes argumentées, moyenne, Mi-parcours/Finale, statuts, recommandations suivies | Paramétrage des grilles, bibliothèque d'enseignements, responsable/échéance requis à définir, permissions de validation, correction de grille fiable | Partiel |
| P6 Assistant/alertes | Modèle Alerte préparatoire | Claude/LangChain et outils lecture seule, réponses sourcées, règles santé/alertes, déclencheurs et traitement quotidien, notifications et API | Absent comme service fonctionnel |
| P7 Risques | CRUD risques/problèmes, probabilité/impact, mitigation, propriétaire, escalade et criticité | Notifications/escalade effective, alimentation santé et rapports | Partiel |
| P8 ANDRY | Aucun connecteur repéré | Contrat API Finance, synchronisation, rapprochement projets et calcul financier | Non implémenté ici |
| P9 Portail | Table PortailToken | Création/révocation/utilisation des liens et vue lecture seule filtrée aux rapports validés | Modèle seul |

Le chat humain est un développement supplémentaire alors que le CDC p.8 et l'offre p.8 excluent la messagerie interne. Conserver ce constat pour arbitrage produit ; aucune suppression ni approbation externe n'est déclenchée par la lecture des documents.

## Architecture cible à construire progressivement

1. Centraliser la politique d'accès aux projets et ressources enfants ; ajouter les tests de cloisonnement.
2. Introduire les services métier puis repositories autour des parcours concernés, en gardant les contrats actuels tant qu'une migration n'est pas décidée. Le code actuel fait des requêtes ORM directement dans les routes, contrairement au Repository annoncé.
3. Unifier membres/affectations/rôles : aujourd'hui `membres_equipe` JSON décide de l'accès, `Affectation` existe séparément et `role_utilisateur` porte une troisième représentation. Définir une source d'autorité cohérente.
4. Stabiliser schéma, conservation/audit, dates, finances et calculs P1–P3. Ajouter les dépendances de tâches avec contrôle de cycle et même projet.
5. Ajouter un moteur déclaratif de santé/alertes : règle versionnée, données déclenchantes, justification, événement dédupliqué, traitement périodique et notifications.
6. Construire les rapports sur un instantané autorisé et sourcé. Stocker états, auteur/validateur, versions et sources. L'export et la diffusion doivent respecter le circuit de validation. Ajouter jobs asynchrones et suivi d'état.
7. Isoler Claude/LangChain derrière une couche IA : outils paramétrés en lecture seule, journalisés, contexte filtré côté serveur, schémas de sortie, prompts RTFCE versionnés, contrôle des références numériques, mesure tokens/coûts et délais. Le chat humain existant ne fournit aucune de ces garanties.
8. Achever les fonctions SHOULD après le socle MUST ; intégrer le contrat ANDRY lorsqu'il est disponible. Aucun contrat externe n'a été fourni ou vérifié ici.

## Recette à préparer

Les valeurs ci-dessous sont des cibles du cadrage, pas des résultats mesurés :

- Chaque valeur chiffrée d'un rapport doit renvoyer à sa source ; aucun écart rapport/données ; génération <60 s et finalisation humaine <30 min.
- Assistant : précision >85 % sur 100 questions annotées dont 20 pièges ; refus corrects hors permissions >95 % ; réponses sourcées et latence <3 s.
- Alertes : détection des 15 scénarios de dérive à 100 % ; fausses alertes <10 % ; justification de chaque déclenchement.
- Performance : vues <1 s avec 50 projets/5 000 tâches ; disponibilité cible 99 %, sauvegardes quotidiennes et restauration réussie.
- Couverture de tests ≥70 %, cycle intégré projet → plan → saisies → rapport → évaluation ; deux cycles réels de rapports avant recette.

Pour le prochain travail technique, le premier lot utile est SEC-01 + SEC-02 avec une matrice de tests propriétaire/membre/non-membre/lecture. Ensuite, valider les migrations et corriger l'intégrité avant d'appuyer l'IA sur ces données.

## Portée et limites des vérifications

Les fichiers de configuration secrets `.env` n'ont pas été lus et aucune valeur de connexion n'a été copiée. Le Python global ne possédait pas email-validator ; le venv du backend a permis d'importer l'application, configurer les relations ORM et produire OpenAPI. Le schéma est généré avec DATABASE_URL remplacée par une SQLite en mémoire : la base réelle n'a pas été contactée.

Les vérifications détaillées sont enregistrées dans VERIFICATION.txt. Les appels directs sur des données synthétiques peuvent démontrer des comportements ORM ou l'absence de garde dans une fonction ; ils ne remplacent pas un parcours HTTP authentifié. TestClient n'a pas pu être utilisé, faute de httpx2 dans le venv. Une tentative ASGI artisanale a été interrompue sans assertion HTTP exploitable. Aucun paquet n'a été installé pour cet audit.

Résultats observés sur SQLite éphémère : le helper projet refuse un non-membre avec HTTPException 403 ; la fonction de lecture d'une tâche retourne la même ressource sans recevoir d'identité utilisateur ; le remplacement d'un critère Pertinence par un nouveau critère Pertinence déclenche effectivement IntegrityError sur la contrainte unique. Ce dernier cas reproduit DATA-02 au niveau ORM, sans prétendre avoir testé PostgreSQL.

L'état réel PostgreSQL, les migrations déjà appliquées, les données présentes, TLS, les sauvegardes, le déploiement, la couverture de tests et la performance n'ont pas été vérifiés. Les constats d'absence concernent les sources backend inspectées ; les PDF et artefacts compilés ne sont pas assimilés à des modules exécutables livrés.
