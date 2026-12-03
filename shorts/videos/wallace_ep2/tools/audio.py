# Trilha + SFX sintetizados e mixagem com a voz. uso: audio.py lang  -> out/tmp/mix_<lang>.wav
import sys, json, subprocess, numpy as np
lang = sys.argv[1]; SR = 48000
tim = json.load(open('web/timing_en.json' if lang == 'en' else 'web/timing.json')); PH = tim['phrases']
import os
voz = 'audio/voz_en_us.mp3' if lang == 'en' and os.path.exists('audio/voz_en_us.mp3') else f'audio/voz_{lang}.wav'
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', voz, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True).stdout
V = np.frombuffer(raw, np.float32).copy()
N = int((tim['duration'] + 0.6) * SR); V = np.pad(V, (0, max(0, N - len(V))))[:N]
rng = np.random.default_rng(3)
def st(i): return 0.0 if i == 0 else PH[i]['start'] - 0.12
def en(i): return PH[i + 1]['start'] - 0.12 if i < len(PH) - 1 else tim['duration']
def wt(i, ws, frac=0.5):
    p = PH[i]
    for w in ws:
        for q in p['words']:
            if w in q['w']: return st(i) + q['t'] - p['start']
    return st(i) + (p['end'] - p['start']) * frac
def tt(n): return np.arange(n) / SR
def env(n, a=0.005, r=0.2):
    e = np.ones(n); na = max(1, int(a * SR)); e[:na] = np.linspace(0, 1, na)
    t = tt(n); return e * np.exp(-t / max(r, 1e-3))
def lp(x, k):  # passa-baixa simples (média móvel exponencial)
    y = np.empty_like(x); s = 0.0
    a = k
    for i in range(len(x)): s += a * (x[i] - s); y[i] = s
    return y
def lpf(x, a):
    from itertools import accumulate
    return lp(x, a)
def noise(n): return rng.standard_normal(n)
M = np.zeros(N); FX = np.zeros(N)
def add(buf, t0, sig):
    i = int(t0 * SR)
    if i >= N or i + len(sig) <= 0: return
    a = max(0, -i); sig = sig[a:]; i = max(0, i); m = min(len(sig), N - i); buf[i:i + m] += sig[:m]
def tone(f, d, wave='sine', a=0.005, r=None, vib=0):
    n = int(d * SR); t = tt(n); ph = 2 * np.pi * f * t + vib * np.sin(2 * np.pi * 5 * t)
    s = np.sin(ph) if wave == 'sine' else (2 * (t * f % 1) - 1) if wave == 'saw' else np.sign(np.sin(ph)) * 0.6
    return s * env(n, a, r if r else d / 3)
nf = lambda n: 440 * 2 ** ((n - 69) / 12)
# ---------------- música ----------------
bpm = 92; beat = 60 / bpm; bar = 4 * beat

chords = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]  # Am F C G
chords_b = [[48, 52, 55], [55, 59, 62], [57, 60, 64], [53, 57, 60]]  # C G Am F (mais claro)
T = tim['duration'] + 0.5
k = 0; t = 0.0
while t < T:
    bright = t < st(20) - 0.01
    ch = (chords_b if bright else chords)[k % 4]
    # pad
    for n in ch:
        s = (tone(nf(n), bar * 1.05, 'saw', a=0.25, r=bar) * 0.05 + tone(nf(n + 12), bar * 1.05, 'sine', a=0.3, r=bar) * 0.05)
        add(M, t, s * (0.7 if bright else 1.0))
    add(M, t, tone(nf(ch[0] - 24), bar, 'sine', a=0.01, r=bar * 0.6) * 0.22)  # baixo
    if bright:
        for b in range(8):  # arpejo
            n = ch[[0, 1, 2, 1][b % 4]] + 12 + (12 if b in (3, 7) else 0)
            add(M, t + b * beat / 2, tone(nf(n), 0.35, 'sine', a=0.003, r=0.12) * 0.12)
        for b in range(4):  # kick + chimbal
            kk = int(0.25 * SR); tk = tt(kk); kick = np.sin(2 * np.pi * (50 + 90 * np.exp(-tk * 30)) * tk) * np.exp(-tk * 12)
            if b in (0, 2): add(M, t + b * beat, kick * 0.35)
            h = np.diff(noise(int(0.06 * SR)), prepend=0) * env(int(0.06 * SR), 0.001, 0.015) * 0.06
            add(M, t + b * beat + beat / 2, h)
    else:
        for b in range(4):  # relógio tic-tac suave (noite)
            c = np.diff(noise(int(0.02 * SR)), prepend=0) * env(int(0.02 * SR), 0.0005, 0.004) * 0.05
            add(M, t + b * beat, c)
    t += bar; k += 1
# sting no R$ 63 e final
ts = st(20)
for n in [60, 64, 67, 72, 76]: add(M, ts, tone(nf(n), 1.6, 'saw', a=0.01, r=0.6) * 0.06 + tone(nf(n + 12), 1.6, 'sine', a=0.01, r=0.8) * 0.05)
fade = np.ones(N); i0 = int((T - 2.0) * SR); fade[i0:] = np.linspace(1, 0, N - i0); M *= fade
# abaixa a música no sting pra ele aparecer
# ---------------- SFX ----------------
def whoosh(d=0.6, up=True):
    n = int(d * SR); x = noise(n); e = np.sin(np.pi * tt(n) / d) ** 2
    # filtro varrendo
    a = np.linspace(0.02, 0.3, n) if up else np.linspace(0.3, 0.02, n); y = np.empty(n); s = 0
    for i in range(n): s += a[i] * (x[i] - s); y[i] = s
    return y * e * 0.6
def thud(): n = int(0.3 * SR); t = tt(n); return np.sin(2 * np.pi * (70 + 60 * np.exp(-t * 25)) * t) * np.exp(-t * 14) * 0.8
def clink(f=2400):
    n = int(0.35 * SR); t = tt(n); return (np.sin(2 * np.pi * f * t) + 0.6 * np.sin(2 * np.pi * f * 1.51 * t) + 0.4 * np.sin(2 * np.pi * f * 2.3 * t)) * np.exp(-t * 14) * 0.25
def ding(f=1320, d=0.9): n = int(d * SR); t = tt(n); return (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * f * 2 * t)) * np.exp(-t * 4) * 0.4
def pop(): n = int(0.12 * SR); t = tt(n); return np.sin(2 * np.pi * (900 * np.exp(-t * 30) + 200) * t) * np.exp(-t * 35) * 0.6
def buzz(d=0.5): n = int(d * SR); t = tt(n); return np.sign(np.sin(2 * np.pi * 150 * t)) * 0.18 * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 12 * t))) * np.sin(np.pi * t / d)
def ring(d=0.6): n = int(d * SR); t = tt(n); return (np.sin(2 * np.pi * 1100 * t) + np.sin(2 * np.pi * 1350 * t)) * 0.18 * (np.sin(2 * np.pi * 20 * t) > 0) * np.sin(np.pi * t / d)
def riser(d): n = int(d * SR); t = tt(n); f = 200 * (4 ** (t / d)); return (np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.2 + whoosh(d) * 0.4) * (t / d) ** 2
def chime():
    o = np.zeros(int(1.1 * SR))
    for i, n in enumerate([84, 88, 91, 96]): d = ding(nf(n), 0.8) * 0.4; a = int(i * 0.07 * SR); o[a:a + len(d)] += d
    return o
def tick(): n = int(0.03 * SR); return np.diff(noise(n), prepend=0) * env(n, 0.0005, 0.006) * 0.5
def squeak(d): n = int(d * SR); t = tt(n); return np.sin(2 * np.pi * (1800 + 300 * np.sin(2 * np.pi * 7 * t)) * t) * 0.05 * np.sin(np.pi * t / d) + whoosh(d) * 0.15
def tap(): n = int(0.04 * SR); return np.diff(noise(n), prepend=0) * env(n, 0.0005, 0.008) * 0.35
# ---------------- SFX ep2 (22 frases) ----------------
add(FX, 0.0, whoosh(0.5) * 0.7); add(FX, 0.05, chime() * 0.6)
for i in range(3): add(FX, st(1) + 0.5 + i * 0.5, pop())
tq = wt(2, ['qi', 'iq'], 0.3); add(FX, tq - 0.12, whoosh(0.3)); add(FX, tq, ding(1760, 1.5)); add(FX, tq + 0.05, chime() * 0.7)
tp = wt(3, ['outro', 'another'], 0.55); add(FX, tp - 0.15, thud()); add(FX, tp + 0.1, clink(2400)); add(FX, tp + 0.2, ding(2093, 0.5) * 0.6)
add(FX, st(4), thud() * 0.5); add(FX, st(4) + 0.05, whoosh(0.5) * 0.5); add(FX, st(5) + 0.2, pop())
for j in range(int((en(6) - st(6) - 0.4) * 8)): add(FX, st(6) + 0.4 + j / 8 + rng.random() * 0.03, tap())
D7 = en(7) - st(7); add(FX, st(7) + 0.05, whoosh(0.3) * 0.6)
for j in range(3): add(FX, st(7) + D7 * 0.45 + j * D7 * 0.17, pop() * 0.7)
for w in (['bicicleta', 'bike'], ['ventilador', 'fan'], ['cadeiras', 'chairs']): add(FX, wt(8, w) , thud())
add(FX, st(9) + 0.25, buzz(0.3) * 0.6); add(FX, st(10) + 0.1, whoosh(0.3) * 0.5); add(FX, wt(10, ['estoque', 'inventory'], 0.6), chime())
add(FX, wt(11, ['cola', 'glue'], 0.4), pop()); add(FX, wt(11, ['câmara', 'camara', 'inner'], 0.7), pop())
for j in range(3): add(FX, PH[11]['start'] + wt(11, ['cola', 'glue'], 0.4) - st(11) + st(11) + 0.1 + j * 0.08, clink(1500) * 0.5)
D12 = en(12) - st(12)
for j in range(3): add(FX, st(12) + j * D12 * 0.28 + 0.05, ding(1568 + j * 260, 0.5))
for j in range(40): add(FX, st(13) + 0.1 + rng.random() * (en(13) - st(13)), clink(1800 + rng.random() * 1500) * 0.5)
add(FX, st(14) + 0.2, pop()); add(FX, wt(14, ['sobraram', 'cleared'], 0.5), ding(2093, 0.8))
add(FX, st(15) + 0.05, thud()); add(FX, st(16) + 0.3, whoosh(0.8) * 0.6)
D17 = en(17) - st(17); add(FX, st(17) + 0.2, whoosh(D17 * 0.3)); add(FX, st(17) + D17 * 0.5, ding(2093, 1.2)); add(FX, st(17) + D17 * 0.5, ding(2637, 1.2) * 0.6)
add(FX, st(18) + 0.3, whoosh(en(18) - st(18) - 0.4, True) * 0.7); add(FX, st(18) + 0.4, pop())
for j in range(int((en(19) - st(19)) * 2) + 1): add(FX, st(19) + j * 0.5, tick())
add(FX, st(20) + 0.1, whoosh(0.6) * 0.5); add(FX, st(21), pop())
for n in [57, 60, 64]: add(FX, en(21) - 1.2, tone(nf(n), 1.6, 'saw', a=0.02, r=0.8) * 0.06)
# ---------------- mixagem: música e SFX a 50% do nível da voz ----------------
def rms(x):
    x = x[np.abs(x) > 1e-4]; return np.sqrt(np.mean(x ** 2)) if len(x) else 1
def pk(x): return np.percentile(np.abs(x[np.abs(x) > 1e-4]), 99.9)
M *= 0.5 * rms(V) / rms(M)
FX *= 0.5 * pk(V) / pk(FX)
out = V + M + FX
out *= 0.97 / max(1e-6, np.max(np.abs(out)))
pcm = (np.clip(out, -1, 1) * 32767).astype('<i2')
import wave
with wave.open(f'out/tmp/mix_{lang}.wav', 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print(lang, 'voz rms', rms(V), 'ok')
