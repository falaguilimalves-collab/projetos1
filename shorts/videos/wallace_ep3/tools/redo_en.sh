#!/bin/bash
# render do EN em pedaços de 400 quadros (retomável), depois junta com o áudio
cd "$(dirname "$0")/.."
N=2432; C=400; mkdir -p out/tmp/chunks
render_chunk() { a=$1; b=$((a+C)); [ $b -gt $N ] && b=$N; f=out/tmp/chunks/c$(printf %04d $a).mp4
  [ -f $f.ok ] || { node tools/render.js en $f $a $b > out/tmp/chunks/log_$a.txt 2>&1 && touch $f.ok; }; }
for grp in "0 800 1600 2400" "400 1200 2000"; do
  ( for a in $grp; do render_chunk $a; done ) &
done
wait
ls out/tmp/chunks/*.ok | wc -l | grep -q 7 || exit 1
for f in out/tmp/chunks/c*.mp4; do echo "file '$PWD/$f'"; done > out/tmp/chunks/list.txt
ffmpeg -y -v error -f concat -safe 0 -i out/tmp/chunks/list.txt -c copy out/tmp/video_en2.mp4
ffmpeg -y -v error -i out/tmp/video_en2.mp4 -i out/tmp/mix_en.wav -map 0:v -map 1:a -c:v copy -af loudnorm=I=-14:TP=-1.2:LRA=11 -c:a aac -b:a 192k -ar 48000 -ac 2 -shortest -movflags +faststart out/tmp/EN_v2.mp4 && echo REDO_OK > out/tmp/redo_en.txt
