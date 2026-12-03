# usage: timing_manual.py audio script out "s0-e0,s1-e1,..." (phrase boundaries as segment index ranges)
import sys,re,json,subprocess
audio,script,out,spec=sys.argv[1:5]
dur=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',audio]))
log=subprocess.run(['ffmpeg','-i',audio,'-af','silencedetect=noise=-34dB:d=0.16','-f','null','-'],capture_output=True,text=True).stderr
ss=[float(x) for x in re.findall(r'silence_start: ([\d.]+)',log)]; se=[float(x) for x in re.findall(r'silence_end: ([\d.]+)',log)]
prev=0;segs=[]
for a,b in zip(ss,se):
    if a-prev>0.05: segs.append((prev,a))
    prev=b
if dur-prev>0.05: segs.append((prev,dur))
def syl(s):
    s=re.sub(r'e\b','',s.lower()) if 'en' in script else s.lower()
    return max(1,len(re.findall(r'[aeiouyáéíóúâêôãõàü]+',s)))
ph=[p.strip() for p in re.findall(r'[^.?!:]+[.?!:]',open(script).read())]
groups=[tuple(map(int,g.split('-'))) for g in spec.split(',')]
assert len(groups)==len(ph),(len(groups),len(ph))
P=[]
for i,(p,(a,b)) in enumerate(zip(ph,groups)):
    t0,t1=segs[a][0],segs[b][1]
    words=p.split(); ws=[syl(w) for w in words]; acc=0; wl=[]
    for w,s in zip(words,ws):
        wl.append({'w':re.sub(r'[^\wÀ-ÿ-]','',w).lower(),'t':round(t0+(t1-t0)*acc/sum(ws),3)}); acc+=s
    P.append({'i':i,'text':p,'start':round(t0,3),'end':round(t1,3),'words':wl})
    print(f'{i:2d} {t0:6.2f}-{t1:6.2f} {p[:55]}')
json.dump({'duration':dur,'frames':round(dur*30),'phrases':P},open(out,'w'),ensure_ascii=False)
