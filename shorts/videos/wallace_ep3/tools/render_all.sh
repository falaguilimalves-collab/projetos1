#!/bin/bash
# render PT+EN em pedaços de 400 quadros (retomável: rodar de novo só refaz o que falta), depois junta com o áudio
cd "$(dirname "$0")/.."; C=400
nf() { node -e "const t=require('./web/$1');console.log(Math.ceil(t.duration*30)+8)"; }
run_lang() { l=$1; N=$(nf $([ $l = en ] && echo timing_en.json || echo timing.json)); d=out/tmp/chunks_$l; mkdir -p $d
  for ((a=0; a<N; a+=C)); do b=$((a+C)); [ $b -gt $N ] && b=$N; f=$d/c$(printf %04d $a).mp4
    [ -f $f.ok ] || { node tools/render.js $l $f $a $b > $d/log_$a.txt 2>&1 && touch $f.ok; }; done
  for f in $d/c*.mp4; do echo "file '$PWD/$f'"; done > $d/list.txt
  ffmpeg -y -v error -f concat -safe 0 -i $d/list.txt -c copy out/tmp/video_$l.mp4
  name="Wallace QI 400 - Dia 3 ($(echo $l | tr a-z A-Z)).mp4"
  ffmpeg -y -v error -i out/tmp/video_$l.mp4 -i out/tmp/mix_$l.wav -map 0:v -map 1:a -c:v copy -af "loudnorm=I=-14:TP=-1.2:LRA=11,loudnorm=I=-14:TP=-1.2:LRA=11,volume=0.7dB" -c:a aac -b:a 192k -ar 48000 -ac 2 -shortest -movflags +faststart "out/$name" && echo "OK $l" >> out/tmp/render_done.txt; }
for l in ${LANGS:-pt en}; do run_lang $l & done; wait
