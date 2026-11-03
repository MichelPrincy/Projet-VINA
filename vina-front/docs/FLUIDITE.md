# Finitions de l'interface VINA

2 novembre 2026. Ajustements ciblés ; palette bleu/marine/or, cartes et organisation
des écrans conservées.

- Transitions courtes sur les contrôles et les changements de vue, apparition discrète
  des modales/notifications et progression animée uniquement sur la largeur des segments.
- Typographie et focus clavier harmonisés ; survol léger des cartes sur périphérique
  à pointeur fin. Les préférences de réduction des mouvements sont respectées, y compris
  pour le balancement des cartes, le chat et les confettis.
- Kanban en colonnes horizontales adaptées à l'espace disponible. Sur mobile, les cartes
  tiennent dans la largeur utile ; les colonnes et phases défilent avec repères d'alignement,
  marges de défilement et barres fines. Plus de colonne unique imposée à 960 pixels.
- Hauteur de l'espace projet fondée sur la hauteur dynamique du navigateur mobile.
  Les métadonnées de l'en-tête reviennent à la ligne au lieu de forcer un débordement.
- Ouverture d'un projet au-dessus de l'écran existant, avec état de chargement explicite
  et possibilité d'annuler l'ouverture ; fin des remplacements par un écran blanc de chargement.
- Menu du profil refermé au clic extérieur ou avec Échap ; le focus revient au bouton
  lorsqu'il est fermé au clavier.
- Glisser-déposer : écouteurs attachés pendant toute la session, pointeur mémorisé hors
  état React et publication au rythme de requestAnimationFrame. Balancement plus contenu,
  défilement horizontal aux bords, annulation avec Échap/pointercancel/perte de focus.
  Une annulation n'envoie aucune mutation de statut.

Vérifications : TypeScript et build réussis ; suite navigateur 23 tests passants,
un scénario souris volontairement non exécuté sur la configuration mobile. Les parcours
existants restent couverts. Les captures sont examinées sur ordinateur et mobile.
API simulée ; aucune modification backend ou appel IA payant dans cette intervention.

Les tests complémentaires du glisser-déposer vérifient un changement de colonne persistant
et une annulation sans nouvelle mutation. La navigation clavier vérifie le menu de profil,
le changement de thème, les mouvements réduits et l'absence de débordement global.
