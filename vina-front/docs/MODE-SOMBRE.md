# Mode sombre VINA — 2 novembre 2026

La structure et les couleurs de marque sont conservées. Les écrans actifs partagent
des variables `--vina-*` dans `src/index.css` : fond bleu nuit #0b1220, panneaux
#132034, surfaces surélevées #1b2c44, champs #101c2e et bordures #2c3e57.
Texte principal #e9eff8, texte secondaire #9bacc3, liens bleu pâle et or plus doux.

Les classes Tailwind `vina-canvas`, `vina-surface`, `vina-raised`, `vina-border`, etc.
remplacent les anciennes surfaces presque noires. Les variantes sombres et les
quelques classes slate historiques utilisent la même palette. La variante claire
garde ses valeurs. `color-scheme`, focus, placeholders, autofill, cases à cocher,
menus natifs et barres de défilement restent compatibles avec le thème.

Périmètre : accueil VINA, connexion/inscription, portefeuille, Kanban, chat/planning,
suivi-évaluation, risques, indicateurs, Atelier IA, rapports, alertes, paramètres,
profil/équipe, formulaires et confirmations. Les anciens écrans FORMA-IA conservés
hors du parcours actif ne sont pas réactivés. L'en-tête des paramètres se réorganise
sur mobile pour conserver un titre et des boutons lisibles.

Captures ordinateur et mobile examinées : portefeuille, Kanban, formulaire de tâche,
Atelier IA et paramètres. Le parcours navigateur vérifie le thème sombre, l'absence
de débordement global sur les onglets et les champs sombres. Le basculement vers le
thème clair reste couvert par la régression clavier/mouvements réduits. Aucun audit
WCAG complet n'est revendiqué.
