# troca "reais" por "dollars" no EN: substitui só as frases 3 e 20, ajustadas à mesma duração
import subprocess, json
tim = json.load(open('web/timing_en.json'))['phrases']
subs = [(tim[3]['start'], tim[3]['end'], 'audio/dollars_zero.mp3'), (tim[20]['start'], tim[20]['end'], 'audio/dollars_63.mp3')]
def dur(f): return float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f]))
parts=[]; inputs=['-i','audio/voz_en.mp3']; flt=[]; prev=0.0; n=0
for i,(s,e,f) in enumerate(subs):
    trimmed=f'out/tmp/trim{i}.wav'
    subprocess.run(['ffmpeg','-y','-v','error','-i',f,'-af','silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02,areverse','-ar','44100','-ac','1',trimmed],check=True)
    d=dur(trimmed); target=e-s; r=d/target; print(f, 'fala', round(d,3), 'janela', round(target,3), 'atempo', round(r,3))
    r=max(0.85,min(1.18,r)); fitted=f'out/tmp/fit{i}.wav'
    subprocess.run(['ffmpeg','-y','-v','error','-i',trimmed,'-af',f'atempo={r:.4f},apad=whole_dur={target:.4f},atrim=0:{target:.4f}',fitted],check=True)
    inputs+=['-i',fitted]
    flt.append(f'[0:a]atrim={prev:.4f}:{s:.4f},asetpts=PTS-STARTPTS,aresample=44100,aformat=channel_layouts=mono[a{n}]'); n+=1
    flt.append(f'[{i+1}:a]afade=t=in:d=0.01,afade=t=out:st={target-0.02:.4f}:d=0.02,aformat=channel_layouts=mono[a{n}]'); n+=1
    prev=e
flt.append(f'[0:a]atrim={prev:.4f},asetpts=PTS-STARTPTS,aresample=44100,aformat=channel_layouts=mono[a{n}]'); n+=1
flt.append(''.join(f'[a{k}]' for k in range(n))+f'concat=n={n}:v=0:a=1[o]')
subprocess.run(['ffmpeg','-y','-v','error']+inputs+['-filter_complex',';'.join(flt),'-map','[o]','-c:a','libmp3lame','-q:a','2','audio/voz_en_us.mp3'],check=True)
print('orig',dur('audio/voz_en.mp3'),'novo',dur('audio/voz_en_us.mp3'))
