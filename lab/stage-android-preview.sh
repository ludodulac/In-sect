#!/bin/sh
# Build the existing game in its isolated browser-local preview profile.
set -eu
dest=${1:?Usage: stage-android-preview.sh /absolute/path/to/Site/dist}
case "$dest" in /*/dist) ;; *) echo "Use a separate Site dist directory" >&2; exit 2;; esac
cd "$(dirname "$0")/.."
mkdir -p "$dest/js"
cp style.css tuto.css tuto.js ./*.webp insect.mp3 manifest.json "$dest/"
cp js/0[1-8]-*.js js/match-guide.js js/rules-engine.js js/solo-drill.js "$dest/js/"
sed -e "s/new URLSearchParams(location.search).get('mode') === 'solo-preview'/true/" \
    -e 's#<title>.*</title>#<title>IN-SECT · aperçu privé</title>#' \
    -e '/<meta property="og:url" /d' \
    index.html > "$dest/index.html"
sed -i '/<meta name="theme-color" /a\  <meta name="robots" content="noindex,nofollow">' "$dest/index.html"
