#!/usr/bin/env bash
# Rebuild static assets with ffmpeg. Run from the repo root: bash scripts/assets.sh
set -euo pipefail
mkdir -p public/scenes
# --- card art: the 4 quadrants (627x627) of the old scenes.png, cropped to 16:10 with the old framing (y=122 inside each cell)
if [ -f public/scenes.png ]; then
  i=0
  for name in danang daklak hcm world; do
    x=$(( (i % 2) * 627 )); y=$(( (i / 2) * 627 + 122 ))
    ffmpeg -loglevel error -y -i public/scenes.png -vf "crop=627:392:$x:$y" -c:v libwebp -quality 82 "public/scenes/$name.webp"
    i=$((i + 1))
  done
fi
