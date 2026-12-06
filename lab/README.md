# Laboratoire IN-SECT — première campagne

```sh
node --test tests/lab-runtime.test.mjs
node lab/simulate.mjs --seeds 24 --limit 140 --out lab/results.json
```

Pas de dépendance npm. Node exécute les scripts du jeu dans un environnement isolé sans DOM, audio, serveur ni temporisation. Les coups légaux, leur exécution, la succession des tours et la victoire viennent du jeu. Périmètre : duel hors ligne sans super-pouvoirs. Le siège qui commence est contrôlé à titre expérimental ; la configuration publique et le multijoueur ne sont pas modifiés. Les IA de base et tactique sont celles du jeu ; chasse et garde sont deux heuristiques de laboratoire, pas de nouveaux niveaux livrés au joueur.

Chaque règle est testée sur les mêmes 24 graines : 48 parties base/base, 96 tactique/base et 96 chasse/garde. Les couleurs de départ et les sièges des styles différents sont permutés. Un coup est une action exécutée, y compris les actions hors tour normal. Les percentiles incluent les parties plafonnées, à 140 coups. Le taux du premier joueur ne compte que les parties avec vainqueur. Les mêmes graines servent à la comparaison mais ne représentent pas des observations humaines indépendantes.

| Règle | Vainqueur | Premier joueur (sur les parties tranchées) | Coups, médiane / P90 | Plafond | Parties avec encerclement |
|---|---:|---:|---:|---:|---:|
| Classique | 223/240 | 101/223 | 23 / 67 | 16 | 28 |
| Sans le tour supplémentaire du Nid | 223/240 | 109/223 | 23 / 63 | 17 | 26 |
| Sans cadavres | 227/240 | 103/227 | 13 / 26 | 13 | 0 |

- **Le Nid n'explique pas à lui seul les parties longues.** Son tour supplémentaire apparaît dans 66 parties classiques. Le supprimer ne change pas la médiane et laisse 17 parties au plafond, contre 16 en classique. La variante préserve les autres règles du Nid.
- **Sans cadavres, le jeu devient nettement plus court, mais perd une partie de son identité.** La variante vide les cases des cadavres avant l'analyse des encerclements ; aucun encerclement ni coup de Scarabée n'a été observé. C'est un contrôle expérimental, pas une recommandation de changement.
- **La force des IA dépend de leur adversaire.** En classique, tactique bat base 54 fois sur 96 ; garde bat chasse 55 fois sur 79 tranchées. Les 16 plafonds classiques viennent tous de chasse/garde et présentent une position simplifiée revenue au moins trois fois. Cet indicateur compare plateau et tour observables, pas l'état intégral du jeu : ce n'est pas encore une règle de nulle. Un autre match classique s'est terminé sans survivant ; il n'est pas compté comme bloqué ni plafonné.
- **Prochain test :** reproduire les boucles avec des traces de coups, tester une fin de partie sur répétition d'un état complet (pas seulement le plateau) et comparer les styles contre l'IA Expert corrigée. Conserver le Nid et les cadavres comme référence ; demander à des joueurs ce qui crée de la tension ou de la lassitude, sans confondre vitesse et plaisir.

Le fichier `results.json` contient les agrégats par règle et profil. Aucun résultat n'établit une stratégie dominante chez des humains, ni l'équilibre des pouvoirs ou du jeu à trois ou quatre joueurs.
