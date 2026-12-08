# IN-SECT — Banc d'essai des super-pouvoirs

Le laboratoire joue au véritable échiquier des colonies, avec les super-pouvoirs activés, sans créer de mode dans le jeu. Il réutilise le plateau initial, les trois politiques IA, les mouvements, les captures, les pouvoirs, le Nid Sacré, les éliminations et les conditions de victoire du navigateur.

## Reproduire

Depuis la racine du dépôt, avec Node.js 22 ou plus récent :

```sh
node --test tests/powers-benchmark.test.mjs
node lab/powers-benchmark.mjs /tmp/powers-results.json 1 4 corrected
```

Le dernier argument étiquette la provenance. Pour reproduire la référence, exécuter les mêmes scripts dans une copie du commit `6b1df9ca838bcd546550868404c4e26df0f7a63d`. Les fichiers JSON publiés sont des agrégats issus de 2 688 parties pour chaque version. Les mêmes graines sont utilisées avant et après correction. Pour chaque taille : 512 Basique contre Basique, 512 Tactique contre Tactique, 256 une Tactique contre les autres Basiques, 64 une Experte contre les autres Tactiques. Les places de départ et les places des politiques tournent séparément. La limite de 96 actions sert uniquement à plafonner l'expérience, pas à arrêter les parties du jeu.

Le rendu est neutralisé ; le laboratoire joue et acquitte automatiquement les dialogues, sans dépendre de la durée réelle du son ou des animations. L'horloge de recherche Expert, bornée normalement par le temps, est déterministe (**48 ms virtuelles par lecture**) : cela démontre une différence de politique, pas la force ou le temps de calcul sur un téléphone. La rotation du premier joueur est un contrôle de laboratoire. L'absence de répétition triple concerne les états métier instrumentés, pas l'état intégral du générateur aléatoire. Les comptages par espèce décrivent des occasions effectives (au moins une action légale de cette espèce), des choix, captures, pertes, pouvoirs attribués, actions sous pouvoir et actions uniquement rendues possibles par un pouvoir selon le comparateur de coups. Ils ne mesurent pas l'effet causal de chaque pouvoir. Aucun test de plaisir humain ne peut être remplacé par ces résultats.

## Résultats avant/après

Sur les mêmes 2 688 scénarios, **613 blocages d'animation → 0** (167 en duel, 446 à quatre). Les 613 blocages étaient imputables à l'action de résurrection d'une dépouille par une coccinelle IA : le verrou d'animation n'était pas libéré. Sept signaux d'avancement de tour suspect lors de la prise d'une case chargée disparaissent eux aussi. Il s'agit de corrections d'exécution, pas de rééquilibrage.

| Épreuve corrigée | Victoires par IA | Pas de vainqueur avant le plafond |
| --- | --- | ---: |
| Duel, Tactique contre Basique | 167 Tactique, 85 Basique | 4 |
| Duel, Expert contre Tactique | 48 Expert, 12 Tactique | 4 |
| Quatre colonies, une Tactique et trois Basiques | 66 Tactique, 148 Basiques cumulées | 42 |
| Quatre colonies, une Expert et trois Tactiques | 24 Expert, 24 Tactiques cumulées | 16 |

Les essais démontrent trois niveaux distincts dans ces conditions. Ils ne suffisent pas à dire que Basique est accessible à un débutant humain ou qu'Expert propose un défi agréable. Les parties à quatre sont nettement plus longues : mises en parallèle avec les cohortes homogènes en duel, les médianes passent de 24 à 75 actions pour Basique, de 29 à 56 pour Tactique. Les 329 observations arrivées au plafond (54 en duel, 275 à quatre) ne sont pas des parties nulles. Il reste neuf fins sans survivant déclaré et un état sans action légale en quatre colonies. Aucune répétition triple détectée. Le meilleur suivi est d'analyser les parties longues et ce cas sans action avant de modifier le rythme.

### Places et insectes

En duel homogène, le premier remporte 254/493 parties décidées chez Basique et 234/484 chez Tactique. À quatre, il remporte 87/382 chez Basique et 86/416 chez Tactique. La colonie bleue obtient 106 des 382 victoires en Basique ; en Tactique, la jaune prend la tête avec 117 des 416 victoires. Pas de domination de place robuste observée entre niveaux, ni de motif suffisant pour changer le plateau.

| Insecte (tous scénarios corrigés) | Décisions en duel | Décisions à 4 | Attributions de pouvoir en duel / à 4 | Actions seulement permises par le pouvoir en duel / à 4 |
| --- | ---: | ---: | ---: | ---: |
| Fourmi | 16 694 | 41 516 | 1 088 / 3 578 | 716 / 1 731 |
| Scarabée | 6 219 | 13 081 | 219 / 839 | 157 / 685 |
| Coccinelle | 4 900 | 9 928 | 399 / 985 | 899 / 2 284 |
| Araignée | 4 158 | 8 882 | 320 / 812 | — |
| Mouche | 3 810 | 7 702 | 359 / 830 | — |
| Reine Guêpe | 5 020 | 8 836 | 379 / 719 | — |

La fourmi domine les comptages bruts, mais possède plusieurs exemplaires par colonie et est davantage présente et jouable. La coccinelle montre des possibilités tactiques supplémentaires et mérite des tests humains de lisibilité ; les fréquences ne prouvent pas qu'une stratégie soit dominante. Le comparateur de destinations ne quantifie ni l'invincibilité ni les effets automatiques sur les victimes voisines ; les tirets ne signifient pas « pouvoir inutile ».

**Limite importante de parité :** le code exécutant les actions de l'IA et celui exécutant les actions du joueur humain ne partagent pas tous les effets au niveau de la commande (par exemple, le chemin de l'IA n'appelle pas `tickSPTurns`, présent dans le chemin humain). Ce banc d'essai caractérise le jeu des IA ; il ne rend pas les pouvoirs humains interchangeables et ne justifie aucun changement de règle.
