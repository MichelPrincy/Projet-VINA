# Dates des tâches et correction des évaluations

Correctifs du 2 novembre 2026.

## Dates textuelles

Les champs `date_debut`, `date_fin` et `due_date` des tâches utilisent désormais
le même contrat dans SQLAlchemy et l'API : texte facultatif, 100 caractères maximum,
stocké dans `VARCHAR(100)`. La migration existante `17c7631528ea` définit déjà
ce type ; aucune nouvelle migration ni conversion des données n'est nécessaire
pour une base à jour de cette chaîne de migrations.

Les formats sont conservés exactement comme reçus, par exemple `2026-11-02`,
`02/11/2026`, `02-11-2026`, `2 novembre 2026` ou un horodatage ISO.
La création, la modification et la lecture acceptent ces chaînes. `null` efface la
valeur ; omettre le champ dans une modification conserve sa valeur existante.
Une chaîne vide reste acceptée ; un nombre, un objet ou une chaîne dépassant
100 caractères est refusé avec HTTP 422.

Ce choix permet la saisie souple demandée. Il ne détermine pas l'interprétation
des dates ambiguës comme `03/04/2026`. Les futurs tris chronologiques, alertes
et calculs de durée devront interpréter ces textes avec une règle de format
explicite ; un tri alphabétique ne représente pas leur ordre chronologique.
Les horodatages techniques des messages, évaluations et saisies KPI conservent
leurs types et leur fonctionnement actuels.

## Critères d'évaluation

La mise à jour d'une grille réutilise chaque critère existant identifié par son nom :
seuls sa note et son argumentaire sont modifiés. Son identifiant reste stable.
Les nouveaux critères sont ajoutés et les critères omis sont supprimés selon
le contrat de remplacement de la liste existant. Une liste vide vide la grille.

La contrainte unique `(id_evaluation, critere)` reste active. La correction évite
de recréer une ligne de même nom avant la suppression de l'ancienne, cause du
conflit d'unicité reproduit dans l'audit. La moyenne est recalculée.
Les doublons restent refusés, les six critères restent requis pour valider et
une évaluation déjà validée ou archivée reste non modifiable.

## Vérification

La suite `tests/test_security.py` couvre désormais aussi les aller-retours des dates,
les types et longueurs refusés, l'alignement ORM/migration, les corrections répétées,
l'ajout/retrait/réintroduction de critères et les règles de validation.

```powershell
venv/Scripts/python.exe -m unittest discover -s tests
```

Exécution uniquement sur SQLite en mémoire avec contraintes de clés étrangères.
La base PostgreSQL réelle n'a pas été modifiée ni migrée.
