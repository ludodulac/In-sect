# IN-SECT — trois essais solo à un toucher

Trois expériences comparatives, pas trois modes destinés au produit. Le jeu original, ses règles, ses fichiers et son stockage restent intacts. Pas de compte, de réseau, d'adversaire, de campagne ni de réglage de difficulté. Les sprites d'IN-SECT sont repris ; les pouvoirs sont volontairement adaptés plutôt que reproduits à l'identique.

## Sources et hypothèses

- [Suika Game, règles officielles d’Aladdin X](https://suikagame.jp/about/) : viser une position, lâcher et faire évoluer deux fruits identiques, avant débordement. Ici : décider d'une colonne, voir la prochaine pièce et observer la transformation. Pas de copie de la physique ou du graphisme.
- [2048, original de Gabriele Cirulli](https://gabrielecirulli.github.io/2048/) : fusion, choix du placement pour le coup d'après et redémarrage dans le même écran. Ici : un changement évident à chaque fusion et des enchaînements, même avec une entrée différente.
- [Tetris, règles officielles](https://play.tetris.com/about) : compléter une ligne libère la grille ; le débit croissant augmente la pression. Ici : libérer de l’espace et monter la pression par nombre de tours, sans minuteur ni gestes rapides.

Hypothèse à vérifier : une transformation visible et prévisible (place libérée, étincelles, gain de score), une erreur dont on comprend la cause et un bouton Rejouer immédiat encouragent une deuxième partie. Ces sources décrivent des règles, pas la réaction des joueurs à ces prototypes.

## Les trois mécaniques

| Essai | Un geste | Montée de pression | Ce que l’on cherche |
| --- | --- | --- | --- |
| Fusion d’insectes | Touche une colonne ; les voisins de même rang fusionnent, y compris en chaîne. | La grille se remplit et de nouveaux rangs arrivent. | Apprentissage très rapide et anticipation. Le plus proche de Suika. |
| Scarabée nettoyeur | Touche une case claire, à trois cases maximum en ligne : le scarabée retire les dépouilles traversées. | De 1 à 4 dépouilles arrivent par tour (le prochain nombre est affiché). Le débordement termine la partie. | Choisir entre ramasser maintenant ou se placer pour un meilleur passage. Retire 1, 2 ou 3 dépouilles pour 1, 4 ou 9 points. |
| Ferme le nid | Pose une fourmi. Entourer un insecte par les quatre côtés (bords inclus) capture et libère les cases. | Les cibles arrivent plus vite ; il faut garder de l’espace. Les cibles ne naissent pas côte à côte, pour éviter deux insectes impossibles à encercler. | Conserver le plaisir tactique d’IN-SECT sans déplacer plusieurs pièces ni affronter une IA. |

Un coup invalide ne change rien. Le score de chaque prototype est indépendant. Le record est local si le navigateur autorise le stockage sous `file:`. Changer de prototype relance une partie : pas de gestion de campagnes ni de reprise de parties dans ce labo.

## Mesures et changements

[`results.json`](results.json) : 576 parties déterministes, 96 graines × 2 politiques × 3 essais. La première politique choisit un coup valide au hasard, la seconde utilise une règle légère différente pour chaque prototype. Leurs scores ne sont pas comparables entre mécaniques et ce ne sont pas des joueurs humains.

| Essai | Nombre médian de coups : hasard / heuristique | Premier retour visuel médian au hasard | Parties plafonnées à 350 coups |
| --- | ---: | ---: | ---: |
| Fusion | 60 / 163 | 1 | 0 / 192 |
| Scarabée | 18 / 33 | 1 | 0 / 192 |
| Nid | 14 / 17 | 7, sur les parties où une capture a eu lieu | 0 / 192 |

Première version de Fusion : 128 / 343 coups médians, avec 44 parties heuristiques plafonnées. La distribution révisée introduit davantage de rangs sans ajouter de bouton. Dans Nid, interdire les cibles côte à côte sans changer la cadence rendait la défaite inatteignable dans les 192 simulations : on a gardé cette protection et fait monter la pression des arrivées. L’interface a aussi été revue après capture à 320 px : texte plus court, meilleur contraste des fourmis et file des insectes plus lisible.

**Priorité d’essai humain : Scarabée.** Il reprend le pouvoir lié aux dépouilles tout en le rendant immédiat ; un trajet et la place libérée se lisent sans calcul. Le score et la durée simulés ne prouvent pas que c’est le plus amusant. Fusion reste le témoin le plus familier. La défaite du Nid, quand il reste des cases mais qu’aucune cible ne peut y naître, peut paraître abrupte : demander spécifiquement si les joueurs comprennent pourquoi.

## Essayer et reproduire

- Depuis le dépôt : ouvrir `experiments/arcade/index.html` dans un navigateur. Sur la branche, aucun lien n’est ajouté au jeu original.
- Distribuer sans héberger : `python experiments/arcade/package.py /tmp/IN-SECT-trois-prototypes.html`, puis ouvrir le fichier généré dans un navigateur. Images et code sont inclus dans le fichier.
- `node --test experiments/arcade/engine.test.cjs` : 8 contrôles.
- `node --test tests/*.test.js` : 14 contrôles de non-régression du jeu original.
- `node experiments/arcade/benchmark.cjs` : simulations reproductibles.
- `python experiments/arcade/browser_check.py /tmp/IN-SECT-trois-prototypes.html /chemin/vers/chromium` : Chromium avec Playwright, tactile émulé 320 × 590, souris 1280 × 800, premiers coups des trois essais, défaite/rejeu, record après recharge, sprites visibles, aucun appel réseau ni exception JS. Pas d’appareil Android physique ni d’essai humain à ce stade.

Prochain test, sans expliquer les règles : sur un téléphone, alterner l’ordre des prototypes, mesurer le temps jusqu’au premier bon coup et demander au joueur de dire ce qu’il essaie de faire. Après la défaite, ne pas suggérer Rejouer et regarder s’il le fait. Garder une seule mécanique au cycle suivant.
