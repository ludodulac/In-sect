# Perfectionnement de l’Échiquier des Colonies

Cycle à partir de `6b1df9ca`. Aucun nouveau jeu ni nouveau mode. Les règles, les conditions de victoire, l’échiquier, le Nid Sacré et les illustrations restent en place.

## Blocages et rythme

- La résurrection IA rend de nouveau la main. Le passage sur une aura reprend l’action interrompue (pose d’une dépouille, pièce déplacée, capture ou déplacement) et ne valide pas deux fois le tour. Les trois niveaux d’IA ne sont pas redéfinis pour compenser une erreur d’exécution.
- Fin de partie : score et suppression de l’ancienne sauvegarde sont enregistrés avant l’animation. Un ancien rappel ne peut pas afficher sa victoire/défaite sur un nouveau plateau. Une ancienne animation de déplacement ou de pouvoir ne doit pas non plus modifier une autre partie.
- Confirmation du déplacement à l’arrivée, accords courts et distincts pour capture, élimination, encerclement et victoire, son toujours facultatif. Halo autour du plateau à la place du flash général et du tremblement. La spirale montre la même case tirée, avec moins de 710 ms d’annonce (115 ms en mode mouvement réduit). Le bouton Rejouer conserve le format et la difficulté.
- L’aperçu Android réutilise le profil solo de la branche, sans multijoueur distant ni analytique. Les sauvegardes y restent dans le navigateur, séparées du site normal. Aucune inscription et aucun paiement dans le jeu. Voir `lab/stage-android-preview.sh` pour reconstruire les fichiers du Site privé sans toucher au site d’origine.

## Mesures et décisions

[5 376 parties à pouvoirs actifs](../lab/POWERS-BALANCE.md) : 2 688 scénarios de référence et les mêmes 2 688 après correction. **613 blocages d’animation avant, aucun après.** L’évaluation en duel distingue bien les trois politiques (Tactique 167 contre 85 Basique ; Expert 48 contre 12 Tactique ; les cas non résolus sont indiqués séparément). La force mesurée n’est pas une mesure d’accessibilité ou de plaisir humain.

Les durées en nombre d’actions sont plus longues à quatre. Le plafond de laboratoire à 96 actions a été atteint 329 fois après correction et ne provoque aucune règle de nulle en jeu. Un état sans action légale et neuf fins sans survivant déclaré restent à examiner. Aucun motif robuste de déséquilibre de départ n’a été trouvé entre les niveaux. Aucun pouvoir n’a été rééquilibré. Les différences de mise en œuvre restante entre choix IA et joueur (par exemple durée de l’invincibilité), la sélection d’acteur après élimination et les fins longues doivent être vérifiées avant de tirer des conséquences sur les règles.

[Comparaison commerciale](IN-SECT-comparatif-commercial.md) : distinguer avis/visibilité, ventes et rétention. À vérifier sur de vrais joueurs : temps du premier coup, explication de la défaite et revanche spontanée. Les tests navigateur automatisés valident les contrôles, pas l’envie de rejouer.
