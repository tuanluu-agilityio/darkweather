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
# --- ambient loops: CC0 sources (see public/sounds/SOURCES.txt) -> mp3 96k, each <= 1.1 MB
SRC=${SOUND_SRC:-sound-src}  # originals: git show 6127f54:public/proto-sounds/<file>
if [ -d "$SRC" ]; then
  mkdir -p public/sounds
  ffmpeg -loglevel error -y -i "$SRC/birds.ogg" -b:a 88k -ac 2 public/sounds/birds.mp3
  ffmpeg -loglevel error -y -i "$SRC/rain.ogg" -ac 2 -b:a 96k public/sounds/rain.mp3
  ffmpeg -loglevel error -y -i "$SRC/crickets.mp3" -ac 2 -b:a 96k public/sounds/crickets.mp3
  # storm: best 60 s (includes the thunder ~20 s in) with a 2 s fade at both ends so the loop seam is soft
  ffmpeg -loglevel error -y -i "$SRC/storm.ogg" -ss 5 -t 60 -af "afade=t=in:d=2,afade=t=out:st=58:d=2" -ac 2 -b:a 96k public/sounds/storm.mp3
fi
