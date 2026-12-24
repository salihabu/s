#!/usr/bin/env bash
# Build, capture and tile: bash tests/look.sh "times" [columns] [size]
set -e
rm -f screenshots/raw/t*.png
npx vite build --logLevel error
node tests/capture.mjs screenshots/raw "$1" "${3:-390x844@3}" "${4:-high}" | cut -c1-900
cd screenshots/raw; n=0; in=(); f=""
for p in t*.png; do in+=(-i "$p"); f+="[$n]scale=${5:-460}:-1,pad=iw+6:ih+6[a$n];"; n=$((n+1)); done
c=${2:-4}; r=$(( (n+c-1)/c )); l=""
for i in $(seq 0 $((n-1))); do l+="[a$i]"; done
f+="${l}concat=n=$n:v=1,tile=${c}x$r"
ffmpeg -v error -y "${in[@]}" -filter_complex "$f" -frames:v 1 sheet.png
