# Échiquier des colonies : contrôle tactique de l’IA Expert

Périmètre : IA locale de la version originale du plateau. Les mouvements, dégâts, pouvoirs, dépouilles, effets du Nid Sacré et conditions de victoire restent déterminés par le jeu existant. Aucun mode ni déploiement.

## Correctifs et contrôles

- Le calcul Expert considère une capture immédiate de sa Reine comme une réponse prioritaire, y compris si la Mouche doit d’abord se déplacer. Pour les autres réponses, le nombre de candidats reste borné.
- Quand la Mouche reçoit un déplacement sans direction explicitement choisie, calcul et exécution utilisent le même choix de nuée. Cela rétablit la cohérence du modèle sans modifier le choix en partie.
- En duel, le calcul identifie le premier coup qui donne une réponse à la colonie occupant le Nid : il ne suppose pas de réponse adverse immédiate. Il ne simule pas toute la séquence suivante.
- L’heuristique rapide ordonne les candidats mais n’est pas comparée à une évaluation de position, même en fin de budget. Repli heuristique seulement si aucun candidat n’a pu être analysé.
- Une exception lors de la génération d’une réponse restaure le plateau et les joueurs d’origine. Un échec ne fait plus passer le joueur pour bloqué dans le calcul.

Les cinq régressions ciblées se trouvent dans `tests/solo-engine.test.js`. Les coups de simulation de dépouille/diplomatie, les déclenchements de super-pouvoirs, ainsi que l’ordre des réponses à quatre restent approximatifs. Ces tests ne certifient pas le moteur réseau ni le temps de calcul sur un téléphone physique.

## Mesure avant/après

Sur 24 scénarios appariés par version, en duel sur le plateau normal, super-pouvoirs désactivés et horloge simulée : Expert gagne **13 → 23** ; Tactique gagne **11 → 0**. Une nouvelle partie n’a plus de survivant, et aucune partie n’atteint la limite de 96 actions. Les moyennes évoluent de **27,46 → 33,00 actions** et **6,83 → 10,04 captures**. Cette série interne compare deux versions de l’IA, pas l’équilibre individuel des pouvoirs, ni la préférence de joueurs humains.

```sh
node --test tests/*.test.js tests/*.test.mjs
node lab/original-ai.mjs
```

Le script compare au commit `c5ee2ac` et publie le détail des répétitions dans [le relevé](original-ai-results.json). Pour l’équilibrage, ne pas modifier les pouvoirs sur ce seul résultat : faire une nouvelle série avec tirages de super-pouvoirs contrôlés, quatre colonies et décisions humaines avant de conclure.
