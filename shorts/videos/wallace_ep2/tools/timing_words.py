# timing por frase a partir de limites (início,fim) vindos dos tempos de palavra do ElevenLabs
import sys,re,json,subprocess
audio,script,out=sys.argv[1:4]; B=json.loads(sys.argv[4])
dur=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',audio]))
def syl(s,en): s=s.lower(); s=re.sub(r'e\b','',s) if en else s; return max(1,len(re.findall(r'[aeiouyáéíóúâêôãõàü]+',s)))
ph=[p.strip() for p in re.findall(r'[^.?!:]+[.?!:]',open(script).read())]; assert len(ph)==len(B),(len(ph),len(B))
P=[]
for i,(p,(t0,t1)) in enumerate(zip(ph,B)):
    ws=p.split(); s=[syl(w,'en' in script) for w in ws]; acc=0; wl=[]
    for w,k in zip(ws,s): wl.append({'w':re.sub(r'[^\wÀ-ÿ-]','',w).lower(),'t':round(t0+(t1-t0)*acc/sum(s),3)}); acc+=k
    P.append({'i':i,'text':p,'start':t0,'end':t1,'words':wl})
json.dump({'duration':dur,'frames':round(dur*30),'phrases':P},open(out,'w'),ensure_ascii=False); print(out,dur,len(P))
