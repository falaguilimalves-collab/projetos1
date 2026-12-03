# ajusta inícios de frase (dos tempos de palavra) para o fim de silêncio mais próximo (silencedetect)
import sys,json,re,subprocess
mp3,starts,last_end=sys.argv[1],json.loads(sys.argv[2]),float(sys.argv[3])
log=subprocess.run(['ffmpeg','-i',mp3,'-af','silencedetect=noise=-34dB:d=0.12','-f','null','-'],capture_output=True,text=True).stderr
se=[float(x) for x in re.findall(r'silence_end: ([\d.]+)',log)]; ss=[float(x) for x in re.findall(r'silence_start: ([\d.]+)',log)]
S=[0]+[ (lambda c: c if abs(c-s)<0.45 else s)(min(se,key=lambda q:abs(q-s))) for s in starts[1:]]
B=[]
for i,s in enumerate(S):
    nxt=S[i+1] if i+1<len(S) else last_end+0.3
    e=max([q for q in ss if s<q<nxt-0.05] or [nxt-0.15]); B.append([round(s,3),round(e,3)])
print(json.dumps(B))
