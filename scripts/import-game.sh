#!/bin/sh
# Copies the game into public/ and points it at this site's own server: ./scripts/import-game.sh <game folder>
set -e
src="$1"; out="$(dirname "$0")/../public"
[ -f "$src/index.html" ] || { echo "no game in $src" >&2; exit 1; }
rm -rf "$out"; mkdir -p "$out/vendor"
cp "$src"/*.js "$src/style.css" "$out/"; cp -r "$src/assets" "$out/assets"; cp "$src/CREDITS.md" "$out/../CREDITS.md"
curl -sSf https://registry.npmjs.org/three/-/three-0.128.0.tgz | tar -xzO package/build/three.min.js > "$out/vendor/three.min.js"
sed -e 's#<title>#<meta name="driftup-server" content="1"><title>#' -e 's#https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js#vendor/three.min.js#' -e 's#<div id="share"><claude-share></claude-share></div>##' -e 's#</head>#<script src="offline.js" defer></script></head>#' "$src/index.html" > "$out/index.html"
cp -r "$(dirname "$0")/../site/." "$out/"
