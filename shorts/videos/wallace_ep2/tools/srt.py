# legenda .srt com o texto exato do roteiro, cortada em blocos curtos pelos tempos das palavras
import json, sys
lang = sys.argv[1]; tim = json.load(open('web/timing_en.json' if lang == 'en' else 'web/timing.json'))
def ts(t): h = int(t // 3600); m = int(t % 3600 // 60); s = t % 60; return f"{h:02d}:{m:02d}:{int(s):02d},{int(round((s % 1) * 1000)) % 1000:03d}"
out = []; n = 1
for p in tim['phrases']:
    words = p['text'].split(); times = [w['t'] for w in p['words']]
    chunks = []; cur = []
    for i, w in enumerate(words):
        cur.append(i)
        if len(' '.join(words[j] for j in cur)) > 32 or w.endswith(',') and len(cur) > 2: chunks.append(cur); cur = []
    if cur: chunks.append(cur)
    for k, c in enumerate(chunks):
        a = times[c[0]]; b = times[chunks[k + 1][0]] if k + 1 < len(chunks) else p['end']
        out.append(f"{n}\n{ts(a)} --> {ts(b)}\n{' '.join(words[j] for j in c)}\n"); n += 1
name = f"out/Wallace QI 400 - Dia 2 ({lang.upper()}).srt"; open(name, 'w', encoding='utf-8').write('\n'.join(out)); print(name, n - 1)
