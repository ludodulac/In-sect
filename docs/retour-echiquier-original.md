# IN-SECT : retour à l’échiquier des colonies

**Direction retenue :** développer le jeu de stratégie d’origine. Les expériences d’arcade ne font pas partie de cette branche et ne sont pas poursuivies. L’inspiration Suika concerne le temps avant le premier geste, la lisibilité et le retour d’action, pas les règles. Aucun nouveau mode. Les 1 ou 3 IA, le réseau existant, le tutoriel, le plateau, le Nid Sacré et les conditions de victoire sont conservés.

## Cette passe

- Jouer ou reprendre est proposé avant les réglages. La couleur, le nombre de colonies et la difficulté sont dans une section repliable. Le tutoriel reste disponible, sans ouverture forcée : en partie, les conseils s’appuient sur les coups déjà légaux et indiquent les choix au bon moment. L’aide peut être désactivée.
- Point de destination, croix de capture, losange de pouvoir ou de placement. L’origine et l’arrivée du dernier déplacement animé sont marquées en or. Lorsqu’une dépouille doit être placée, le Nid n’est plus présenté comme une destination permise. Son et musique sont mémorisés séparément. Si le système demande moins de mouvement, les animations essentielles sont raccourcies sans modifier la règle.
- « Rejouer » relance la configuration existante. Pas de mode, de score artificiel ni de gamification ajoutés.
- L’IA Expert anticipe mieux les menaces réelles sur sa Reine, y compris les attaques de la Mouche. Le moteur de règles et les pouvoirs joués sont inchangés. [Méthode et limites](../lab/ORIGINAL-AI.md) : dans 24 scénarios appariés par version, en duel sans super-pouvoirs, Expert passe de 13 à 23 victoires contre Tactique ; les parties sont aussi plus longues en moyenne. Ne pas extrapoler à quatre colonies ou à la puissance individuelle des insectes.

## Vérification

38 tests exécutés, dont parcours Chromium à 320 × 590 (tactile émulé) et sur ordinateur : démarrage sans ouverture des options, premier déplacement, capture réelle et placement de dépouille sur une position de test, son persistant, reprise d’une sauvegarde et revanche. Contrôles de règles, sauvegardes et infrastructure réseau en tests locaux, sans partie réseau réelle. Pas de mesure humaine de la compréhension ou de l’envie de rejouer.

Pour décider d’un rééquilibrage, commencer par enregistrer les utilisations et effets des pouvoirs à graine fixée, avec quatre colonies et des joueurs humains. Ne pas modifier chaque pouvoir pour compenser une faiblesse de décision de l’IA. Voir également le [comparatif ciblé](prise-en-main-comparatif.md).
