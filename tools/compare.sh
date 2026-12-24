#!/usr/bin/env bash
# Side-by-side board: reference (top) and this project (bottom) at 1,3,5,7,9,11,13,15 s. Local use only (git-ignored output).
set -e
npx vite build --logLevel error
O=screenshots/comparison; rm -rf $O; mkdir -p $O
T=(1 3 5 7 9 11 13 15); R=(1 3 5 7 9 11 13 14.9)
for i in "${!T[@]}"; do ffmpeg -v error -y -ss "${R[$i]}" -i reference/reference.mp4 -frames:v 1 "$O/ref_$(printf %02d "${T[$i]}").png" & done; wait
PORT=4310 node tests/capture.mjs $O 1,3,5,7,9,11,13,15 390x844@3 high | tail -1
in=(); f=""; a=""; b=""
for i in "${!T[@]}"; do
  in+=(-i "$O/ref_$(printf %02d "${T[$i]}").png" -i "$O/t$(printf %04d "${T[$i]}").png")
  f+="[$((i*2))]scale=-1:830,crop=390:830,pad=396:836[r$i];[$((i*2+1))]scale=-1:830,crop=383:830,pad=396:836[o$i];"; a+="[r$i]"; b+="[o$i]"
done
ffmpeg -v error -y "${in[@]}" -filter_complex "$f${a}hstack=8[x];${b}hstack=8[y];[x][y]vstack" $O/board.png
ffmpeg -v error -y -i $O/board.png -vf "scale=2000:-1" $O/board_small.png
