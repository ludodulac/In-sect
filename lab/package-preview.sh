#!/bin/sh
# Local test package, independent of production and any site account.
set -eu
dest=${1:?Usage: lab/package-preview.sh /tmp/IN-SECT-apercu-solo.zip}
case "$dest" in /*) ;; *) echo "Pass an absolute destination" >&2; exit 2;; esac
[ ! -e "$dest" ] || { echo "Destination already exists" >&2; exit 2; }
base=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT HUP INT TERM
mkdir -p "$tmp/IN-SECT-solo/js"
cd "$base"
destdir=$tmp/IN-SECT-solo
cp style.css tuto.css tuto.js manifest.json ./*.webp insect.mp3 "$destdir/"
cp js/0[1-8]-*.js js/solo-drill.js js/match-guide.js js/rules-engine.js "$destdir/js/"
# Make the packaged standalone file open the tested profile immediately.
# The repository's default index and multiplayer files are unchanged by this export.
sed "s/new URLSearchParams(location.search).get('mode') === 'solo-preview'/true/" index.html > "$destdir/index.html"
cat > "$destdir/LIRE.txt" <<'TXT'
IN-SECT : aperçu expérimental solo
1. Décompresser l’archive entière dans un dossier.
2. Sur ordinateur, ouvrir index.html dans Chrome ou Edge.
3. « Nouvelle partie » lance le vrai duel immédiatement. Le tutoriel, la couleur,
   les difficultés et le jeu à quatre colonies restent dans les options.

Pas de compte ni d’envoi de données par cet aperçu. Un navigateur peut limiter
les sauvegardes quand un fichier est ouvert directement. Pour tester la reprise
avec le même comportement que sur le Web, servir le dossier localement :
    python3 -m http.server 8000 --bind 127.0.0.1
puis ouvrir http://127.0.0.1:8000/.
Version de travail. Ne pas redistribuer ou vendre avant vérification des médias.
TXT
cd "$tmp"
zip -q -r "$dest" IN-SECT-solo
