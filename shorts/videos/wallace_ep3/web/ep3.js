// Wallace QI 400 — Episódio 3 (Dia 3). Cenas guiadas pelo timing de cada idioma.
import * as THREE from "./three.module.js";
import * as E from "./engine.js";
import { Pen, bodyFront, bodySide, INK, mix } from "./toonbase.js";
import { WAL, drawWal, iqHead } from "./wallace.js";
const { scene, camera, toon, glow, box, cyl, sph, plane, ctex, rng, look, render, cardGet, cardsBegin, cardsEnd, g2d, W, H, S } = E;

const Q = new URLSearchParams(location.search);
export const LANG = Q.get("lang") || "pt";
const SUBS = Q.get("subs") === "1";
const TIM = await (await fetch(LANG === "en" ? "timing_en.json" : "timing.json")).json();
await document.fonts.load("900 80px Inter"); await document.fonts.load("700 80px Inter"); await document.fonts.load("800 80px Inter");
export const FPS = 30, NF = Math.ceil(TIM.duration * FPS) + 8;
const PH = TIM.phrases;

// ---------------- textos ----------------
const T = {
  pt: { day: "DIA", cur: "R$ ", money: (v) => "R$ " + v.toLocaleString("pt-BR"), goal: "R$ 2.500", poster: "BRASIL", rule: "REGRA Nº 3", rule2: "PAGA PELO\nVÍDEO PRONTO",
    hook1: "NÃO SABE EDITAR", hook2: "+R$ 180", dayBig: "DIA 3", dogPrice: "R$ 10", feedUser: "@editor.com.ia", feedCap: ["Ganhei R$ 3 mil", "editando com IA"], likes: ["98 mil", "2.341", "Salvar"],
    service: "EDITAR = DINHEIRO", payTitle: "Assinatura", plan: "Plano Pro", planPrice: "R$ 120 / mês", pay: "Assinar", paid: "Pago ✓",
    ai: "Claude", ask: "Edita esse vídeo pra mim?", answer: "Claro! Manda o vídeo bruto.", typing: "digitando...",
    story: "Edito seu vídeo", storyPrice: "R$ 60", dms: "Mensagens", dmNames: ["Bia", "Rafa", "Lu", "Téo", "Duda"], dmMsgs: ["Quero! 🙋", "Fecha comigo", "Topo!", "Tenho 2 vídeos", "Bora!"],
    done: "Pronto! Seu vídeo:", checks: ["Cortes", "Legendas", "Música"], amount: "R$ 300,00", minusAi: "−R$ 120", left: "FALTAM", left2: "R$ 2.024", days: "7 DIAS", tomorrow: "AMANHÃ", drop: "DROPSHIPPING", shop: "Loja do Wallace", buy: "Comprar" },
  en: { day: "DAY", cur: "$", money: (v) => "$" + v.toLocaleString("en-US"), goal: "$2,500", poster: "USA", rule: "RULE #3", rule2: "PAY FOR THE\nFINISHED VIDEO",
    hook1: "CAN'T EDIT", hook2: "+$180", dayBig: "DAY 3", dogPrice: "$10", feedUser: "@ai.editor", feedCap: ["Made $3K this month", "editing with AI"], likes: ["98K", "2,341", "Save"],
    service: "EDITING = MONEY", payTitle: "Subscription", plan: "Pro plan", planPrice: "$20 / month", pay: "Subscribe", paid: "Paid ✓",
    ai: "Claude", ask: "Can you edit this video for me?", answer: "Sure! Send me the raw footage.", typing: "typing...",
    story: "I'll edit your video", storyPrice: "$40", dms: "Messages", dmNames: ["Ashley", "Jake", "Mia", "Tyler", "Emma"], dmMsgs: ["I'm in! 🙋", "Book me", "Deal!", "I've got 2 videos", "Let's go!"],
    done: "Done! Here's your video:", checks: ["Cuts", "Captions", "Music"], amount: "$200.00", minusAi: "−$20", left: "TO GO", left2: "$2,024", days: "7 DAYS", tomorrow: "TOMORROW", drop: "DROPSHIPPING", shop: "Wallace's Store", buy: "Buy now" },
}[LANG];

// ---------------- util ----------------
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const eob = (t) => { t = clamp(t); const c = 1.70158; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; }; // ease out back
const eo = (t) => 1 - (1 - clamp(t)) ** 3;
const R = rng(7);
// tempo (s, relativo ao início da frase) da palavra que contém `w` na frase i
const wt = (i, ws, frac = 0.5) => {
  const p = PH[i]; for (const w of [].concat(ws)) { const x = p.words.find((q) => q.w.includes(w)); if (x) return x.t - p.start; }
  return (p.end - p.start) * frac;
};
const font = (g, size, wgt = 900) => { g.font = `${wgt} ${size}px Inter`; };
const txt = (g, s, x, y, size, fill = "#fff", stroke = INK, sw = 0.16, align = "center", wgt = 900) => {
  font(g, size, wgt); g.textAlign = align; g.textBaseline = "middle"; g.lineJoin = "round";
  if (stroke) { g.lineWidth = size * sw; g.strokeStyle = stroke; g.strokeText(s, x, y); }
  g.fillStyle = fill; g.fillText(s, x, y);
};
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };

class Dyn { // textura de canvas redesenhada só quando a chave muda
  constructor(w, h) { this.c = document.createElement("canvas"); this.c.width = w; this.c.height = h; this.g = this.c.getContext("2d");
    this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8; this.key = null; }
  draw(key, fn) { if (key === this.key) return; this.key = key; this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.clearRect(0, 0, this.c.width, this.c.height); fn(this.g, this.c.width, this.c.height); this.tex.needsUpdate = true; }
}
// junta várias geometrias (já transformadas) numa só, com cor por vértice
const merge = (parts) => {
  const pos = [], nor = [], col = [];
  for (const [geo, m, c] of parts) {
    const g = geo.clone().applyMatrix4(m).toNonIndexed(); const P = g.attributes.position.array, N = g.attributes.normal.array, cc = new THREE.Color(c);
    for (let i = 0; i < P.length; i++) { pos.push(P[i]); nor.push(N[i]); }
    for (let i = 0; i < P.length / 3; i++) col.push(cc.r, cc.g, cc.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return g;
};
const M4 = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s));

// cartão (personagem / objeto 2D) — billboard só no eixo Y por padrão
const card = (id, key, fn, o = {}) => {
  const { x = 0, y = 0, z = 0, su = 0.0018, k = 1.6, rx = 0, rz = 0, anchor = "sole", cw = 600, ch = 1000, op = 1, tint = null, shadow = true, sx = 1 } = o;
  let { ry = null } = o;
  const c = cardGet(id, cw, ch, k, su, anchor); c.draw(key, fn);
  c.mesh.position.set(x, y, z);
  if (ry === null) ry = Math.atan2(camera.position.x - x, camera.position.z - z);
  c.mesh.rotation.set(rx, ry, rz, "YXZ"); c.mesh.scale.set(sx, sx, sx);
  c.mat.uniforms.op.value = op; c.mat.uniforms.tint.value.set(...(tint || look.cardTint));
  c.mesh.castShadow = shadow; c.autoRy = o.ry == null; return c;
};
const flipX = (g, fn) => { g.save(); g.translate(600, 0); g.scale(-1, 1); fn(); g.restore(); };
const cam = (px, py, pz, tx, ty, tz, fov = 40) => { camera.position.set(px, py, pz); camera.lookAt(tx, ty, tz); if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); } };

// ---------------- materiais comuns ----------------
const GOLD = "#f2c14e", NOTE = "#5fae6e";
const matGold = toon(GOLD), matNote = toon(NOTE), matVC = toon("#ffffff", { vertexColors: true });
const coinGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.028, 28);
scene.add(camera);
const sets = {};
const mk = (name) => { const g = new THREE.Group(); g.visible = false; scene.add(g); sets[name] = g; return g; };
const sun = (g, col, inten, pos, tgt = [0, 0, 0], sz = 6) => {
  const d = new THREE.DirectionalLight(col, inten); d.position.set(...pos); d.target.position.set(...tgt); d.castShadow = true;
  d.shadow.mapSize.set(2048, 2048); d.shadow.bias = -0.0004; d.shadow.normalBias = 0.02; d.shadow.radius = 3;
  Object.assign(d.shadow.camera, { left: -sz, right: sz, top: sz, bottom: -sz, near: 0.5, far: 40 });
  g.add(d, d.target); return d;
};
const hemi = (g, sky, gr, i) => { const h = new THREE.HemisphereLight(sky, gr, i); g.add(h); return h; };

// =============== QUARTO ===============
const room = mk("room");
const roomL = { hemi: hemi(room, 0x5a78c8, 0x1a2238, 1.0), key: sun(room, 0x8fb0ff, 1.2, [-2.6, 5, -7], [0.5, 0, -0.5], 5) };
const lamp = new THREE.PointLight(0x9fc8ff, 0, 3, 1.6); lamp.position.set(0.8, 1.2, -0.2); room.add(lamp);
{
  const wood = ctex(512, 512, (g, w, h) => { g.fillStyle = "#a4744c"; g.fillRect(0, 0, w, h); const r = rng(3);
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "#9a6b45" : "#ab7b52"; g.fillRect(0, (i * h) / 8, w, h / 8 - 3); g.fillStyle = "#6e4a2e"; g.fillRect(0, ((i + 1) * h) / 8 - 3, w, 3); }
    for (let i = 0; i < 60; i++) { g.strokeStyle = "rgba(90,55,30,0.25)"; g.lineWidth = 2; g.beginPath(); const y = r() * h; g.moveTo(r() * w, y); g.lineTo(r() * w, y + r() * 4); g.stroke(); } }, [3, 3]);
  const paper = ctex(512, 512, (g, w, h) => { g.fillStyle = "#8fb5b0"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) { g.fillStyle = "#86aca7"; g.fillRect((i * w) / 8, 0, w / 16, h); }
    g.fillStyle = "rgba(70,60,50,0.12)"; for (let i = 0; i < 12; i++) { g.beginPath(); g.ellipse(80 + i * 37 % 400, 300 + (i * 53) % 200, 30, 50, 0, 0, 7); g.fill(); } }, [2, 1]);
  const fl = plane(9, 9, toon("#ffffff", { map: wood }), room); fl.rotation.x = -Math.PI / 2;
  const wm = toon("#ffffff", { map: paper });
  box(1.7, 3.4, 0.12, wm, -2.65, 1.7, -2.5, room); box(4.1, 3.4, 0.12, wm, 1.45, 1.7, -2.5, room);
  box(1.2, 1.3, 0.12, wm, -1.2, 0.65, -2.5, room); box(1.2, 0.9, 0.12, wm, -1.2, 2.95, -2.5, room);
  box(0.12, 3.4, 6, wm, -3.5, 1.7, 0.5, room); box(0.12, 3.4, 6, wm, 3.5, 1.7, 0.5, room);
  box(7, 0.12, 6, toon("#d9d2c4"), 0, 3.4, 0.5, room); // teto
  const fr = toon("#e9e4da");
  box(1.32, 0.08, 0.2, fr, -1.2, 1.3, -2.45, room); box(1.32, 0.08, 0.2, fr, -1.2, 2.5, -2.45, room); box(0.08, 1.25, 0.2, fr, -1.86, 1.9, -2.45, room); box(0.08, 1.25, 0.2, fr, -0.54, 1.9, -2.45, room); box(0.05, 1.2, 0.08, fr, -1.2, 1.9, -2.47, room);
  box(0.4, 1.9, 0.08, toon("#c4553f"), -2.05, 1.75, -2.35, room); box(0.4, 1.9, 0.08, toon("#c4553f"), -0.35, 1.75, -2.35, room); // cortinas
  box(2.2, 0.06, 0.06, toon("#5a4636"), -1.2, 2.72, -2.33, room);
  // cama
  const bf = toon("#6d4a33"); box(1.5, 0.32, 2.3, bf, 0.9, 0.2, -1.33, room); box(1.6, 1.0, 0.1, bf, 0.9, 0.55, -2.42, room);
  box(1.4, 0.2, 2.15, toon("#eef1f5"), 0.9, 0.46, -1.3, room);
  const pil = sph(0.3, toon("#f6f3ea"), 0.9, 0.62, -2.12, room); pil.scale.set(1.9, 0.25, 0.85);
  const blanketTex = ctex(256, 256, (g, w, h) => { g.fillStyle = "#3f78c8"; g.fillRect(0, 0, w, h); g.fillStyle = "#5a92dc"; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) g.fillRect(i * 64, j * 64, 64, 64); });
  sets.blanket = box(1.46, 0.12, 1.25, toon("#ffffff", { map: blanketTex }), 0.9, 0.7, -0.84, room);
  // criado-mudo + abajur
  box(0.55, 0.56, 0.45, toon("#8a5d3c"), -0.15, 0.28, -2.15, room); cyl(0.06, 0.09, 0.28, toon("#ddd"), -0.25, 0.7, -2.2, room);
  cyl(0.12, 0.17, 0.18, toon("#f3d9a0"), -0.25, 0.92, -2.2, room);
  // tapete, pôster
  const rug = plane(1.6, 1.0, toon("#c98f3c"), room); rug.rotation.x = -Math.PI / 2; rug.position.set(0.3, 0.005, 0.4);
  const post = ctex(256, 360, (g, w, h) => { g.fillStyle = "#24304a"; g.fillRect(0, 0, w, h); g.fillStyle = "#f2c14e"; g.beginPath(); g.arc(128, 150, 70, 0, 7); g.fill(); g.fillStyle = "#e5e5e5"; g.font = "900 44px Inter"; g.textAlign = "center"; g.fillText(T.poster, 128, 300); });
  const pp = plane(0.6, 0.85, toon("#fff", { map: post }), room); pp.position.set(2.4, 1.85, -2.43);
  // calendário (textura dinâmica)
  sets.calDyn = new Dyn(800, 1000);
  const cp = plane(0.62, 0.78, new THREE.MeshBasicMaterial({ map: sets.calDyn.tex, color: new THREE.Color(0.8, 0.82, 0.9) }), room); cp.position.set(1.55, 1.95, -2.43); sets.calPlane = cp;
  // céu + cidade + sol
  sets.sky = new THREE.ShaderMaterial({ uniforms: { k: { value: 0 } }, vertexShader: `varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);} `,
    fragmentShader: `uniform float k; varying vec2 v; void main(){ vec3 n=mix(vec3(0.02,0.03,0.09),vec3(0.06,0.09,0.25),v.y); vec3 d=mix(vec3(1.4,0.62,0.28),vec3(0.35,0.55,0.95),pow(v.y,0.7)); gl_FragColor=vec4(mix(n,d,k),1.);} `, fog: false });
  const sk = plane(40, 22, sets.sky, room); sk.position.set(-1.2, 4, -16); sk.userData.noND = true;
  const city = toon("#1f2640"); for (let i = 0; i < 9; i++) box(1.2 + (i % 3) * 0.6, 2 + ((i * 7) % 5) * 0.9, 1, city, -7 + i * 1.6, 0.0, -10 - (i % 2), room);
  sets.sun = sph(1.0, glow("#ffe2a0", 3.2), -8.2, -2, -14.5, room); sets.sun.userData.noND = true;
  sets.moon = sph(0.5, glow("#dfe8ff", 1.6), -7.0, 5.0, -14.5, room); sets.moon.userData.noND = true;
  // celular sobre o criado
  sets.phoneBed = box(0.08, 0.012, 0.16, toon("#20242c"), -0.05, 0.57, -2.1, room);
}
const drawCal = (circle, mark10) => sets.calDyn.draw(`cal${circle.toFixed(2)}${mark10}`, (g, w, h) => {
  g.fillStyle = "#f7f3e8"; g.fillRect(0, 0, w, h); g.fillStyle = "#c8392f"; g.fillRect(0, 0, w, 190);
  for (let i = 0; i < 6; i++) { g.fillStyle = "#555"; g.beginPath(); g.arc(90 + i * 125, 20, 14, 0, 7); g.fill(); }
  txt(g, T.deadline, w / 2, 110, 92, "#fff", null);
  for (let d = 1; d <= 10; d++) {
    const c = (d - 1) % 3, r = Math.floor((d - 1) / 3), x = 60 + c * 235 + (d === 10 ? 235 : 0), y = 230 + r * 185;
    g.fillStyle = d === 10 ? "#ffe0d8" : "#fff"; g.fillRect(x, y, 210, 165); g.strokeStyle = "#999"; g.lineWidth = 4; g.strokeRect(x, y, 210, 165);
    txt(g, String(d), x + 105, y + 75, 96, d === 10 ? "#c8392f" : "#333", null);
    if (d === 10 && mark10) txt(g, T.rent, x + 105, y + 140, 30, "#c8392f", null, 0, "center", 800);
    if (d === 10 && circle > 0) { g.strokeStyle = "#d62020"; g.lineWidth = 16; g.lineCap = "round"; g.beginPath(); g.ellipse(x + 105, y + 82, 128, 98, -0.1, -1.6, -1.6 + circle * 6.6); g.stroke(); }
  }
});

// =============== CELULAR (preso à câmera) ===============
const phone = new THREE.Group(); camera.add(phone); phone.visible = false; sets.phone = phone;
const scr = new Dyn(720, 1480);
{
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.158, 0.009), toon("#1b1e26")); phone.add(body);
  const s = new THREE.Mesh(new THREE.PlaneGeometry(0.071, 0.15), new THREE.MeshBasicMaterial({ map: scr.tex, toneMapped: false })); s.position.z = 0.0047; phone.add(s); s.userData.noND = true;
  const skin = toon(WAL.skin);
  const th = cyl(0.009, 0.009, 0.05, skin, 0.038, -0.035, 0.006, phone); th.rotation.z = 0.5; // polegar
  for (let i = 0; i < 3; i++) { const f = cyl(0.0085, 0.0085, 0.03, skin, -0.044, -0.01 - i * 0.022, -0.002, phone); f.rotation.z = 1.4; }
  const palm = sph(0.045, skin, 0.0, -0.085, -0.012, phone); palm.scale.set(1.1, 0.75, 0.45);
}
const screenUI = (key, fn) => scr.draw(key, (g, w, h) => { g.fillStyle = "#f4f6fa"; g.fillRect(0, 0, w, h); fn(g, w, h);
  g.fillStyle = "#11141a"; g.fillRect(0, 0, w, 60); txt(g, "9:41", 70, 32, 28, "#fff", null, 0, "center", 700); txt(g, "▮▮▮ 12%", w - 90, 32, 26, "#ff6b5b", null, 0, "center", 700); });
const appBar = (g, w, title, col) => { g.fillStyle = col; g.fillRect(0, 60, w, 150); txt(g, title, w / 2, 140, 46, "#fff", null); };

// =============== GELADEIRA ===============
const fridge = mk("fridge");
const fL = { hemi: hemi(fridge, 0xd8ecff, 0x6a7890, 0.9), pt: new THREE.PointLight(0xeaf6ff, 6, 4, 1.2) };
fL.pt.position.set(0, 1.0, 0.1); fridge.add(fL.pt);
{
  const wm = toon("#cfdde6");
  box(1.0, 0.04, 0.7, wm, 0, 0.0, 0, fridge); box(1.0, 0.04, 0.7, wm, 0, 1.2, 0, fridge); box(0.04, 1.2, 0.7, wm, -0.5, 0.6, 0, fridge); box(0.04, 1.2, 0.7, wm, 0.5, 0.6, 0, fridge); box(1.0, 1.2, 0.04, wm, 0, 0.6, -0.35, fridge);
  const gl = toon("#cfe9f2", { transparent: true, opacity: 0.55 }); box(0.96, 0.015, 0.62, gl, 0, 0.42, 0, fridge); box(0.96, 0.015, 0.62, gl, 0, 0.82, 0, fridge);
  const egg = sph(0.045, toon("#f7efe0"), -0.12, 0.43 + 0.055, 0.12, fridge); egg.scale.set(1, 1.3, 1); sets.egg = egg;
  const lem = new THREE.Mesh(new THREE.SphereGeometry(0.055, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), toon("#f3d33c")); lem.rotation.set(0, -0.6, Math.PI / 2 + 0.2); lem.position.set(0.14, 0.43 + 0.05, 0.14); fridge.add(lem); lem.castShadow = true; sets.lemon = lem;
  const cut = new THREE.Mesh(new THREE.CircleGeometry(0.052, 28), toon("#fff6b8")); cut.position.z = 0.0005; cut.rotation.x = Math.PI / 2; lem.add(cut);
  box(0.06, 0.16, 0.06, toon("#c4553f"), 0.38, 0.9, -0.22, fridge); // ketchup quase vazio
  const door = new THREE.Group(); door.position.set(0.5, 0, 0.36); fridge.add(door); sets.door = door;
  const dm = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.24, 0.06), toon("#f2f2ee")); dm.position.set(-0.5, 0.6, 0); door.add(dm);
  const kit = plane(8, 6, toon("#2b3350"), fridge); kit.position.set(0, 1.5, 3.5); kit.rotation.y = Math.PI;
}

// =============== MENTE (grade azul) ===============
const mind = mk("mind");
hemi(mind, 0xbfd4ff, 0x1a2a4a, 1.3); sun(mind, 0xffffff, 1.1, [3, 6, 5], [0, 0, 0], 4);
{
  const grid = ctex(512, 512, (g, w, h) => { g.fillStyle = "#14306a"; g.fillRect(0, 0, w, h); g.strokeStyle = "#3f6fd0"; g.lineWidth = 3; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); } }, [6, 6]);
  const f = plane(30, 30, toon("#fff", { map: grid }), mind); f.rotation.x = -Math.PI / 2;
  const bg = plane(40, 20, toon("#0f2452"), mind); bg.position.set(0, 8, -8);
  sets.stacks = [];
  for (let i = 0; i < 9; i++) { const s = new THREE.Group(); s.position.set(-0.95 + (i % 3) * 0.42 + (i > 5 ? 0.2 : 0), 0, -0.9 + Math.floor(i / 3) * 0.5); mind.add(s);
    for (let j = 0; j < 40; j++) { const c = new THREE.Mesh(coinGeo, matGold); c.position.y = 0.014 + j * 0.03; c.rotation.y = j; c.castShadow = c.receiveShadow = true; s.add(c); }
    sets.stacks.push(s); }
}
const setStack = (s, n) => s.children.forEach((c, j) => (c.visible = j < n));

// =============== CORTE DO SOLO ===============
const ground = mk("ground");
hemi(ground, 0xcfe0ff, 0x5a4a3a, 1.2); sun(ground, 0xfff2dc, 1.4, [2, 8, 6], [0, -2, 0], 6);
{
  const soil = ctex(512, 1024, (g, w, h) => { const cols = ["#7a5236", "#6a452c", "#5b3a25", "#4b2f1f", "#3e271a"]; cols.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, (i * h) / 5, w, h / 5 + 2); });
    const r = rng(11); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${r() < 0.5 ? "40,25,15" : "170,130,90"},0.35)`; g.beginPath(); g.ellipse(r() * w, r() * h, 3 + r() * 10, 2 + r() * 6, r() * 3, 0, 7); g.fill(); } });
  const sb = box(8, 8, 1, toon("#fff", { map: soil }), 0, -4, 0, ground);
  box(8, 0.18, 1.2, toon("#5fae4a"), 0, 0.0, 0, ground); // grama
  box(8, 0.05, 1.0, toon("#a8a8a0"), 0, 0.11, -0.9, ground);
  const sky = plane(30, 14, toon("#9ccaf0"), ground); sky.position.set(0, 6, -3); sky.userData.noND = true;
  for (let i = 0; i < 5; i++) box(1.2, 1.5 + (i % 3), 0.8, toon(["#e2b46a", "#c87455", "#7aa0c8", "#d9d2c4", "#9cba7a"][i]), -3.2 + i * 1.6, 0.8 + (i % 3) / 2, -2.2, ground);
}

// =============== MONTANHA DE DINHEIRO (noite) / bancário ===============
const pile = mk("pile");
const pL = { hemi: hemi(pile, 0x6d86c8, 0x1c2030, 0.8), key: sun(pile, 0x9fb6ff, 0.9, [-4, 7, 5], [0, 1, 0], 6), lamp: new THREE.PointLight(0xffc77a, 9, 9, 1.4) };
pL.lamp.position.set(2.6, 3.6, 1.2); pile.add(pL.lamp);
{
  const parts = [], r = rng(5), bx = new THREE.BoxGeometry(0.32, 0.05, 0.15);
  for (let i = 0; i < 520; i++) {
    const a = r() * 6.283, rad = Math.sqrt(r()) * 2.1, hgt = 2.6 * (1 - rad / 2.15) ** 1.2;
    const y = r() * hgt; const rr2 = rad * (1 - 0.15 * (y / 2.6));
    const coin = r() < 0.3; const c = coin ? ["#f2c14e", "#e4ac35"][i % 2] : ["#5fae6e", "#4e9a5c", "#6fbf7c"][i % 3];
    parts.push([coin ? coinGeo : bx, M4(Math.cos(a) * rr2, y + 0.03, Math.sin(a) * rr2 * 0.8, r() - 0.5, r() * 6, r() - 0.5, coin ? 1 : 1), c]);
  }
  const m = new THREE.Mesh(merge(parts), matVC); m.castShadow = m.receiveShadow = true; pile.add(m);
  const gr = plane(40, 40, toon("#3a3f4a"), pile); gr.rotation.x = -Math.PI / 2;
  const walk = plane(40, 1.6, toon("#6a6e78"), pile); walk.rotation.x = -Math.PI / 2; walk.position.set(0, 0.01, 2.6);
  const bg = plane(60, 30, toon("#0c1228"), pile); bg.position.set(0, 10, -12); bg.userData.noND = true;
  sets.pileMoon = sph(0.7, glow("#e8eeff", 1.7), -3.5, 7.5, -11, pile); sets.pileMoon.userData.noND = true;
  for (let i = 0; i < 7; i++) box(1.6, 3 + (i % 3) * 1.5, 1.2, toon("#1a2036"), -9 + i * 3, 1.5, -8, pile);
  cyl(0.05, 0.06, 3.6, toon("#33363d"), 2.6, 1.8, 1.3, pile); sph(0.18, glow("#ffd59a", 2.4), 2.6, 3.65, 1.3, pile).userData.noND = true;
  // rede do bancário (frase 17)
  const hm = new THREE.Group(); pile.add(hm); sets.hammock = hm;
  cyl(0.05, 0.05, 3.4, toon("#7a5236"), -1.35, 1.7, 0, hm); cyl(0.05, 0.05, 3.4, toon("#7a5236"), 1.35, 1.7, 0, hm);
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-1.35, 3.0, 0), new THREE.Vector3(-0.6, 2.72, 0), new THREE.Vector3(0, 2.66, 0), new THREE.Vector3(0.6, 2.72, 0), new THREE.Vector3(1.35, 3.0, 0)]);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.16, 12), toon("#d9473a")); tube.scale.z = 1.6; tube.castShadow = true; hm.add(tube);
  // mesinha com telefone
  box(0.6, 0.7, 0.5, toon("#6d4a33"), 1.0, 0.35, 2.2, hm); sets.tel = box(0.32, 0.12, 0.24, toon("#c8392f"), 1.0, 0.76, 2.2, hm);
  sets.handset = box(0.36, 0.06, 0.08, toon("#a82c24"), 1.0, 0.86, 2.2, hm);
}

// =============== PALCO (fundo infinito) ===============
const stage = mk("stage");
const stL = { hemi: hemi(stage, 0xffffff, 0x6a5a4a, 1.25), key: sun(stage, 0xfff1d8, 1.3, [3, 7, 6], [0, 1, 0], 5) };
const cycMat = toon("#f2b33d");
{
  const f = plane(40, 40, cycMat, stage); f.rotation.x = -Math.PI / 2;
  const bg = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 30, 48, 1, true, Math.PI - 1.3, 2.6), cycMat); bg.material = cycMat; bg.material.side = THREE.DoubleSide; bg.position.set(0, 15, 4); stage.add(bg); bg.userData.noND = true;
  sets.rain = []; for (let i = 0; i < 70; i++) { const c = new THREE.Mesh(coinGeo, matGold); c.castShadow = true; stage.add(c); sets.rain.push(c); c.userData.r = [R(), R(), R(), R()]; }
  // banco estilizado (sem marca) + torre
  const bank = new THREE.Group(); stage.add(bank); sets.bank = bank;
  box(1.1, 0.12, 0.7, toon("#e9e4da"), 0, 0.06, 0, bank); for (let i = 0; i < 4; i++) cyl(0.06, 0.06, 0.7, toon("#f4f0e8"), -0.39 + i * 0.26, 0.47, 0.1, bank);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.7, 0.35, 3), toon("#d9d2c4")); roof.rotation.y = Math.PI / 6; roof.scale.z = 0.55; roof.position.set(0, 1.0, 0); bank.add(roof);
  box(1.0, 0.7, 0.5, toon("#d9d2c4"), 0, 0.47, -0.15, bank);
  const tower = new THREE.Group(); stage.add(tower); sets.tower = tower;
  const tp = []; for (let j = 0; j < 220; j++) tp.push([coinGeo, M4(0, 0.014 + j * 0.03, 0, 0, j, 0, 2.2), j % 2 ? "#f2c14e" : "#e4ac35"]);
  const tm = new THREE.Mesh(merge(tp), matVC); tm.castShadow = true; tower.add(tm);
  const small = new THREE.Group(); stage.add(small); sets.small = small;
  for (let j = 0; j < 3; j++) { const c = new THREE.Mesh(coinGeo, matGold); c.scale.setScalar(2.2); c.position.y = 0.03 + j * 0.065; c.castShadow = true; small.add(c); }
}

// =============== EXTERNA NOTURNA ===============
const ext = mk("ext");
const eL = { hemi: hemi(ext, 0x5a6fb0, 0x151a28, 0.75), key: sun(ext, 0x8ea6ff, 0.6, [-5, 9, 6], [0, 2, 0], 8), lamp: new THREE.PointLight(0xffc77a, 12, 8, 1.3) };
eL.lamp.position.set(1.6, 3.2, 1.4); ext.add(eL.lamp);
{
  const facade = ctex(512, 1024, (g, w, h) => { g.fillStyle = "#c9b79a"; g.fillRect(0, 0, w, h); g.fillStyle = "#b8a585"; for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 3); });
  box(5, 12, 4, toon("#fff", { map: facade }), -1.6, 6, -3, ext);
  const win = [toon("#2a3350"), glow("#ffd98a", 1.25)]; const r = rng(9);
  for (let fl = 0; fl < 6; fl++) for (let c = 0; c < 3; c++) { const lit = r() < 0.4; const m = box(0.9, 1.1, 0.06, lit ? win[1] : win[0], -3.0 + c * 1.4, 1.9 + fl * 1.9, -0.98, ext); m.castShadow = false; if (lit) m.userData.noND = false; }
  box(1.4, 2.2, 0.1, toon("#5a3b2a"), -1.6, 1.1, -0.95, ext); // porta
  const side = plane(40, 40, toon("#4a4e58"), ext); side.rotation.x = -Math.PI / 2;
  box(30, 0.15, 3, toon("#8a8c90"), 0, 0.075, 0.4, ext); // calçada
  cyl(0.06, 0.08, 3.4, toon("#2c2f36"), 1.6, 1.7, 1.6, ext); const arm = box(0.5, 0.06, 0.06, toon("#2c2f36"), 1.4, 3.35, 1.6, ext);
  sph(0.15, glow("#ffd59a", 2.6), 1.2, 3.25, 1.6, ext).userData.noND = true;
  const bins = [["#2f8f4a", "LIXO"], ["#2f62b4", ""], ["#7a7f88", ""]];
  bins.forEach(([c], i) => { cyl(0.32, 0.27, 0.95, toon(c), 0.6 + i * 0.75, 0.62, 1.1, ext); box(0.72, 0.08, 0.72, toon(mix(c, "#000000", 0.25)), 0.6 + i * 0.75, 1.12, 1.1, ext).rotation.y = 0.2 * i; });
  const bag = sph(0.28, toon("#1d1f24"), 2.75, 0.4, 1.2, ext); bag.scale.set(1, 0.85, 1); sph(0.22, toon("#1d1f24"), 0.25, 0.35, 1.5, ext);
  const bg = plane(80, 40, toon("#0b1024"), ext); bg.position.set(0, 15, -14); bg.userData.noND = true; sets.extBg = bg;
  sets.extMoon = sph(1.0, glow("#e8eeff", 1.8), 4, 13, -13, ext); sets.extMoon.userData.noND = true;
  sets.extB = toon("#151a30"); for (let i = 0; i < 6; i++) box(3, 6 + (i % 3) * 3, 2, sets.extB, 4 + i * 3.4, 3, -9, ext);
}

// =============== personagens 2D extras ===============
const PEOPLE = [
  { jacket: "#e07a3c", pants: "#3b3f52", boots: "#222", skin: "#f5c9a0", hat: "hair", hair: "#3a2a1c", seed: 11 },
  { jacket: "#6a5ac9", pants: "#2f3440", boots: "#222", skin: "#ecd0b6", hat: "hair", hair: "#d9b36a", seed: 12 },
  { jacket: "#2f8f8a", pants: "#4a3f35", boots: "#222", skin: "#8d5a3b", hat: "hair", hair: "#1b1410", seed: 13 },
];
const BANKER = { jacket: "#2d3346", pants: "#2d3346", boots: INK, skin: "#f1c9a5", hat: "hair", hair: "#3a2a1c", buttons: "#c9ccd2", moustache: "#3a2a1c", build: "stout", seed: 21 };
const tie = (p, cx, cy, W, u) => { p.poly([[cx - 5 * u, cy + 58 * u], [cx + 5 * u, cy + 58 * u], [cx + 7 * u, cy + 110 * u], [cx, cy + 122 * u], [cx - 7 * u, cy + 110 * u]], "#c8392f", 2 * u); };
const zzz = (g, x, y, t, s = 1) => { for (let i = 0; i < 3; i++) { const k = (t * 0.6 + i / 3) % 1; g.globalAlpha = Math.sin(k * Math.PI); txt(g, "z", x + k * 80 * s + i * 6, y - k * 160 * s, (40 + 30 * k) * s, "#fff", INK, 0.2); } g.globalAlpha = 1; };
const burst = (g, cx, cy, t, col = "#fff3b0", n = 14, r0 = 60, r1 = 300) => {
  g.save(); g.translate(cx, cy); g.globalAlpha = clamp(1.4 - t);
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + 0.2; const a0 = r0 + (r1 - r0) * eo(t) * 0.35, a1 = r0 + (r1 - r0) * eo(t);
    g.strokeStyle = INK; g.lineWidth = 22; g.lineCap = "round"; g.beginPath(); g.moveTo(Math.cos(a) * a0, Math.sin(a) * a0); g.lineTo(Math.cos(a) * a1, Math.sin(a) * a1); g.stroke();
    g.strokeStyle = col; g.lineWidth = 12; g.stroke(); }
  g.restore();
};
const boletoDraw = (g) => { // 600x420
  g.fillStyle = "#fbfaf4"; rr(g, 6, 6, 588, 408, 14); g.fill(); g.lineWidth = 8; g.strokeStyle = INK; g.stroke();
  g.fillStyle = "#c8392f"; g.fillRect(10, 10, 580, 80); txt(g, T.bill, 300, 52, 50, "#fff", null);
  txt(g, T.rent, 300, 140, 40, "#333", null, 0, "center", 800); txt(g, T.goal, 300, 220, 104, "#c8392f", INK, 0.08);
  txt(g, T.due, 300, 300, 34, "#333", null, 0, "center", 800);
  for (let i = 0; i < 46; i++) { g.fillStyle = INK; g.fillRect(40 + i * 11.5, 340, i % 3 ? 4 : 8, 54); }
};

// =============== CENAS ===============
const BASE = { gain: [1, 1, 1], lift: [0, 0, 0], gamma: 1, sat: 0.95, bloom: 0.5, rays: 0, rayCol: [1, 0.85, 0.6], sun: null, vig: 0.42, grain: 0.012, ink: 1, flash: 0, fade: 0, dof: 0, focus: 3, inkCol: [0.02, 0.016, 0.03], cardTint: [1, 1, 1] };
const NIGHT = [0.62, 0.68, 0.95];
const roomNight = () => { sets.sky.uniforms.k.value = 0; sets.sun.position.y = -3; sets.moon.visible = true; roomL.hemi.color.set(0x5a78c8); roomL.hemi.groundColor.set(0x1a2238); roomL.hemi.intensity = 1.05;
  roomL.key.color.set(0x8fb0ff); roomL.key.intensity = 1.1; lamp.intensity = 0; Object.assign(look, { gain: [0.92, 0.96, 1.08], cardTint: NIGHT, lift: [0.01, 0.015, 0.04] }); };
const roomDay = (k = 1) => { sets.sky.uniforms.k.value = k; sets.sun.position.set(-8.2, lerp(1.0, 5.2, k), -14.5); sets.moon.visible = k < 0.5;
  roomL.hemi.color.set(0x5a78c8).lerp(new THREE.Color(0xfff0dc), k); roomL.hemi.groundColor.set(0x1a2238).lerp(new THREE.Color(0x6a5040), k); roomL.hemi.intensity = lerp(1.05, 1.25, k);
  roomL.key.color.set(0x8fb0ff).lerp(new THREE.Color(0xffd6a0), k); roomL.key.intensity = lerp(1.1, 2.6, k); lamp.intensity = 0;
  look.cardTint = [lerp(0.62, 1.04, k), lerp(0.68, 0.98, k), lerp(0.95, 0.9, k)]; };
const walRoom = (id, key, o, pos) => card(id, key + "|" + JSON.stringify(o), (g) => drawWal(g, o), pos);
const blink = (t, ph = 0) => ((t + ph) % 3.1 < 0.12 ? 1 : 0);

//@@SC
// =============== EP2: objetos 2D (bicicleta, ventilador, cadeira, cola, câmara, etiqueta) ===============
const OL = (g, w = 12) => { g.lineWidth = w; g.strokeStyle = INK; g.lineJoin = g.lineCap = "round"; };
const drawBike = (g, flat = 1, spin = 0) => { // 600x400, chão em y=390
  OL(g); const wh = [[140, 300], [460, 300]];
  wh.forEach(([x, y], i) => { const sq = i === 0 ? flat : 0; g.save(); g.translate(x, y + 18 * sq); g.scale(1 + 0.12 * sq, 1 - 0.2 * sq);
    g.fillStyle = "#2a2a30"; g.beginPath(); g.arc(0, 0, 88, 0, 7); g.fill(); g.stroke(); g.fillStyle = "#d9dde3"; g.beginPath(); g.arc(0, 0, 66, 0, 7); g.fill(); g.stroke();
    g.lineWidth = 4; for (let k = 0; k < 8; k++) { const a = k * 0.785 + spin; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 64, Math.sin(a) * 64); g.stroke(); } g.restore(); OL(g); });
  g.strokeStyle = INK; g.lineWidth = 26; const fr = [[140, 300], [260, 300], [380, 170], [215, 170], [140, 300]]; g.beginPath(); fr.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.moveTo(380, 170); g.lineTo(460, 300); g.moveTo(260, 300); g.lineTo(200, 130); g.moveTo(380, 170); g.lineTo(370, 110); g.stroke();
  g.strokeStyle = "#2f8fd8"; g.lineWidth = 14; g.stroke();
  OL(g); g.fillStyle = "#3a2a2a"; rr(g, 160, 112, 90, 26, 12); g.fill(); g.stroke(); g.beginPath(); g.moveTo(340, 110); g.lineTo(410, 104); g.stroke();
};
const drawFan = (g, ang = 0, dust = 1) => { // 600x600, chão y=590
  OL(g); g.fillStyle = "#e8e4d8"; g.beginPath(); g.ellipse(300, 565, 140, 30, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = "#cfc9b8"; g.fillRect(286, 330, 28, 235); g.strokeRect(286, 330, 28, 235);
  g.fillStyle = "#bfe3f0"; g.beginPath(); g.arc(300, 230, 170, 0, 7); g.fill(); g.stroke();
  g.fillStyle = "#f4f1ea"; for (let k = 0; k < 3; k++) { const a = ang + k * 2.094; g.save(); g.translate(300, 230); g.rotate(a); g.beginPath(); g.ellipse(80, 0, 78, 36, 0, 0, 7); g.fill(); g.stroke(); g.restore(); }
  g.fillStyle = "#d8342c"; g.beginPath(); g.arc(300, 230, 30, 0, 7); g.fill(); g.stroke();
  g.lineWidth = 3; g.strokeStyle = "rgba(36,23,38,0.6)"; for (let k = 0; k < 12; k++) { const a = k * 0.5236; g.beginPath(); g.moveTo(300 + Math.cos(a) * 30, 230 + Math.sin(a) * 30); g.lineTo(300 + Math.cos(a) * 168, 230 + Math.sin(a) * 168); g.stroke(); }
  if (dust > 0) { g.fillStyle = `rgba(120,105,85,${0.55 * dust})`; const r = rng(4); for (let k = 0; k < 40; k++) { g.beginPath(); g.arc(160 + r() * 280, 80 + r() * 300, 6 + r() * 16, 0, 7); g.fill(); } }
};
const drawChair = (g, wob = 1, col = "#b9804a") => { // 600x600, chão y=590
  OL(g); g.save(); g.translate(300, 590); g.rotate(-0.12 * wob); g.translate(-300, -590); g.fillStyle = col;
  [[170, 330], [400, 330]].forEach(([x]) => { g.fillRect(x, 330, 30, 260); g.strokeRect(x, 330, 30, 260); });
  g.fillRect(170, 40, 30, 300); g.strokeRect(170, 40, 30, 300); g.fillRect(400, 40, 30, 300); g.strokeRect(400, 40, 30, 300);
  for (let k = 0; k < 3; k++) { g.fillRect(170, 70 + k * 70, 260, 34); g.strokeRect(170, 70 + k * 70, 260, 34); }
  g.fillStyle = mix(col, "#ffffff", 0.15); rr(g, 140, 300, 320, 50, 12); g.fill(); g.stroke();
  if (wob > 0) { g.fillStyle = INK; g.fillRect(420, 590, 14, -26 * wob); } g.restore();
  if (wob <= 0) { g.fillStyle = "#d9dde3"; for (const [x, y] of [[185, 325], [415, 325]]) { g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); OL(g, 5); g.stroke(); } }
};
const drawGlue = (g) => { OL(g); g.fillStyle = "#f4f1ea"; rr(g, 200, 120, 200, 380, 30); g.fill(); g.stroke(); g.fillStyle = "#e0a12c"; g.fillRect(200, 230, 200, 150); g.strokeRect(200, 230, 200, 150);
  txt(g, T.glue, 300, 305, 64, "#fff", INK, 0.12); g.fillStyle = "#d8342c"; g.beginPath(); g.moveTo(250, 120); g.lineTo(350, 120); g.lineTo(300, 40); g.closePath(); g.fill(); g.stroke(); };
const drawTube = (g) => { OL(g, 14); g.fillStyle = "#2a2a30"; g.beginPath(); g.arc(300, 300, 220, 0, 7); g.arc(300, 300, 130, 0, 7, true); g.fill("evenodd"); g.beginPath(); g.arc(300, 300, 220, 0, 7); g.stroke(); g.beginPath(); g.arc(300, 300, 130, 0, 7); g.stroke();
  g.fillStyle = "#c9ccd2"; g.fillRect(290, 60, 20, 40); };
const tagDraw = (s) => (g) => { OL(g, 10); g.fillStyle = "#fff3c4"; g.beginPath(); g.moveTo(60, 60); g.lineTo(480, 60); g.lineTo(560, 150); g.lineTo(480, 240); g.lineTo(60, 240); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = INK; g.beginPath(); g.arc(470, 150, 16, 0, 7); g.fill(); font(g, 110); const k = Math.min(1, 380 / g.measureText(s).width); txt(g, s, 260, 152, 110 * k, "#1f8a5f", null); };
const ITEMS = [(g) => drawBike(g, 1), (g) => drawFan(g, 0.4, 1), (g) => drawChair(g, 1)];
const itemCard = (id, k, x, y, z, s = 1, o = {}) => k === 0 ? card(id, "b" + (o.key || ""), o.fn || ITEMS[0], { cw: 600, ch: 400, su: 0.0017 * s, x, y, z, ...o }) : card(id, "i" + k + (o.key || ""), o.fn || ITEMS[k], { cw: 600, ch: 600, su: 0.0014 * s, x, y, z, ...o });
const wrap = (g, s, maxW) => { const out = []; let cur = ""; for (const w of s.split(" ")) { const t2 = cur ? cur + " " + w : w; if (g.measureText(t2).width > maxW && cur) { out.push(cur); cur = w; } else cur = t2; } if (cur) out.push(cur); return out; };

// =============== EP2: luz da externa (noite → manhã) ===============
const extDay = (k) => { show("ext"); const C = (a) => new THREE.Color(a);
  eL.hemi.color.set(0x5a6fb0).lerp(C(0xfff0dc), k); eL.hemi.groundColor.set(0x151a28).lerp(C(0x6a5a48), k); eL.hemi.intensity = lerp(0.75, 1.35, k);
  eL.key.color.set(0x8ea6ff).lerp(C(0xffe2b8), k); eL.key.intensity = lerp(0.6, 2.4, k); eL.lamp.intensity = 12 * (1 - k);
  sets.extBg.material.color.set("#0b1024").lerp(C("#8cc3ee"), k); sets.extB.color.set("#151a30").lerp(C("#a9b4c8"), k); sets.extMoon.visible = k < 0.5;
  look.cardTint = [lerp(0.85, 1.02, k), lerp(0.82, 1.0, k), lerp(0.92, 0.96, k)]; look.gain = [lerp(0.95, 1.02, k), lerp(0.97, 1, k), lerp(1.07, 0.97, k)]; };
const walExt = (id, lt, o = {}, pos = {}) => walRoom(id, (o.k || "e") + blink(lt, 0.7), { expr: "sly", iq: 1, t: Math.round(lt * 15) / 15, blink: blink(lt, 0.7), ...o }, { x: 0, y: 0.15, z: 1.3, su: 0.0016, ...pos });
const side = (id, P, x, z, ph, dir = 1, o = {}) => card(id, "s" + dir + ph + (o.key || ""), (g) => { const f = () => bodySide(new Pen(g), P, { phase: ph, mode: o.mode || "march", expr: o.expr || "neutral", seed: P.seed }); dir > 0 ? f() : flipX(g, f); }, { x, y: 0.15, z, su: o.su || 0.0016 });
const stageBase = (col) => { show("stage"); cycMat.color.set(col); sets.rain.forEach((c) => (c.visible = false)); sets.tower.visible = sets.small.visible = sets.bank.visible = false; };

// =============== EP3: objetos novos (relógio, placa, cachorro) ===============
const drawClock = (g, t = 0) => { OL(g, 14); g.fillStyle = "#fff8e6"; g.beginPath(); g.arc(300, 300, 250, 0, 7); g.fill(); g.stroke();
  for (let k = 0; k < 12; k++) { const a = k * 0.5236; g.beginPath(); g.moveTo(300 + Math.cos(a) * 210, 300 + Math.sin(a) * 210); g.lineTo(300 + Math.cos(a) * 235, 300 + Math.sin(a) * 235); g.stroke(); }
  const h = t * 0.4 - 1.57, m = t * 4.8 - 1.57; g.lineWidth = 22; g.beginPath(); g.moveTo(300, 300); g.lineTo(300 + Math.cos(h) * 120, 300 + Math.sin(h) * 120); g.stroke();
  g.lineWidth = 14; g.strokeStyle = "#d8342c"; g.beginPath(); g.moveTo(300, 300); g.lineTo(300 + Math.cos(m) * 190, 300 + Math.sin(m) * 190); g.stroke(); g.fillStyle = INK; g.beginPath(); g.arc(300, 300, 18, 0, 7); g.fill(); };
const drawSign = (title, sub, col) => (g) => { OL(g, 14); g.fillStyle = col; rr(g, 20, 20, 960, 300, 30); g.fill(); g.stroke();
  font(g, 130); txt(g, title, 500, 135, 130 * Math.min(1, 880 / g.measureText(title).width), "#fff", INK, 0.12); font(g, 70); txt(g, sub, 500, 255, 70 * Math.min(1, 860 / g.measureText(sub).width), "#fff3b0", INK, 0.1); };
const drawDog = (col, ph = 0) => (g) => { OL(g, 12); const b = Math.sin(ph * 6.28) * 6; g.fillStyle = col;
  for (const [x, o] of [[170, 0], [220, 0.5], [380, 0.25], [430, 0.75]]) { const s = Math.sin((ph + o) * 6.28) * 14; g.beginPath(); g.moveTo(x, 420); g.lineTo(x + s, 560); g.lineWidth = 34; g.strokeStyle = INK; g.stroke(); g.lineWidth = 20; g.strokeStyle = col; g.stroke(); }
  OL(g, 12); g.beginPath(); g.ellipse(300, 400 + b, 180, 90, 0, 0, 7); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(120, 380 + b); g.quadraticCurveTo(60, 300 + b, 90, 250 + b); g.lineWidth = 22; g.stroke(); g.lineWidth = 12; g.strokeStyle = col; g.stroke(); OL(g, 12);
  g.beginPath(); g.ellipse(470, 290 + b, 100, 85, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = mix(col, "#000000", 0.3); g.beginPath(); g.ellipse(430, 230 + b, 35, 70, -0.5, 0, 7); g.fill(); g.stroke();
  g.fillStyle = INK; g.beginPath(); g.arc(500, 270 + b, 12, 0, 7); g.fill(); g.beginPath(); g.ellipse(565, 300 + b, 18, 14, 0, 0, 7); g.fill();
  g.strokeStyle = "#d8342c"; g.lineWidth = 16; g.beginPath(); g.moveTo(400, 340 + b); g.lineTo(430, 375 + b); g.stroke(); };
const token = (id, s, x, y, z, k) => card(id, "tk" + s, (g) => { g.fillStyle = GOLD; g.beginPath(); g.arc(150, 150, 130, 0, 7); g.fill(); OL(g, 14); g.stroke(); font(g, 90); txt(g, s, 150, 150, 90 * Math.min(1, 220 / g.measureText(s).width), INK, null); },
  { cw: 300, ch: 300, su: 0.0013, anchor: "center", x, y, z, sx: eob(k) + 0.001, shadow: false });
// fila na calçada (ext), Wallace na frente com cadeira dobrável e garrafa
const lineUp = (n, x0, z, o = {}) => { for (let i = 0; i < n; i++) side("q" + i, PEOPLE[i % 3], x0 + i * 0.55, z + (i % 2) * 0.1, 0, -1, { mode: "stand", su: 0.0015, expr: o.expr || "neutral", key: o.expr || "" }); };
const walChair = (lt, x, z, o = {}) => { card("fold", "c", (g) => drawChair(g, 0, "#3a8fd8"), { cw: 600, ch: 600, su: 0.0011, x, y: 0.15, z: z + 0.1 });
  card("thermo", "t", (g) => { OL(g); g.fillStyle = "#c8392f"; rr(g, 220, 160, 160, 420, 40); g.fill(); g.stroke(); g.fillStyle = "#e9e4da"; rr(g, 240, 90, 120, 80, 16); g.fill(); g.stroke(); }, { cw: 600, ch: 600, su: 0.0006, x: x + 0.37, y: 0.15, z: z + 0.3 });
  walExt("wc", lt, { expr: "sly", facing: 1, look: 1, k: "c", ...o }, { x, z, su: 0.0016 }); };
const sign = (id, a, b, col, x, y, z, s = 0.0016) => card(id, "sg" + a + b, drawSign(a, b, col), { cw: 1000, ch: 340, su: s, anchor: "center", x, y, z, ry: 0, shadow: false });

// =============== CENAS (24 frases) ===============
const chatScreen = (typed, sent, nRep) => screenUI(`grp${typed.toFixed(2)}${sent}${nRep}`, (g, w) => {
  appBar(g, w, T.group, "#2f7d5b"); txt(g, T.members, w / 2, 188, 26, "#d6efe2", null, 0, "center", 600); g.fillStyle = "#e7ddd0"; g.fillRect(0, 210, w, 1300);
  font(g, 46, 700); let y = 300;
  if (sent) { const ls = wrap(g, T.msg, w - 230); const bh = 50 + ls.length * 62; g.fillStyle = "#d4f5c0"; rr(g, 150, y, w - 190, bh, 30); g.fill(); ls.forEach((l, k) => txt(g, l, 185, y + 56 + k * 62, 46, "#1d2a1f", null, 0, "left", 700)); y += bh + 40; }
  for (let i = 0; i < nRep; i++) { const s = T.replies[i]; font(g, 44, 700); const bw = Math.min(w - 120, g.measureText(s).width + 70); g.fillStyle = "#fff"; rr(g, 40, y, bw, 110, 30); g.fill();
    txt(g, s, 75, y + 57, 44, "#222", null, 0, "left", 600); g.fillStyle = PEOPLE[i % 3].jacket; g.beginPath(); g.arc(40 + bw - 10, y + 10, 16, 0, 7); g.fill(); y += 130; }
  g.fillStyle = "#fff"; rr(g, 30, 1330, w - 60, 110, 55); g.fill();
  if (!sent) { const s = T.msg.slice(0, Math.floor(T.msg.length * typed)); font(g, 42, 700); const ls = wrap(g, s, w - 140); txt(g, (ls[ls.length - 1] || "") + (typed < 1 ? "|" : ""), 70, 1385, 42, "#222", null, 0, "left", 600); }
});
const itemsRow = (lt, gl = 0) => { const s = 1 + 0.06 * gl * Math.sin(lt * 8); itemCard("r0", 0, -0.45, 0, 0.3, 0.6 * s); itemCard("r1", 1, 0.08, 0, 0.2, 0.62 * s); itemCard("r2", 2, 0.58, 0, 0.3, 0.62 * s); };
const phoneScene = (shake = 0, px = 0, py = -0.005, dist = 0.27) => {
  show("room"); phone.visible = true; roomNight(); lamp.intensity = 0;
  cam(0.3, 1.2, 0.4, 0.6, 0.9, -1.8, 40); look.dof = 14; look.focus = dist;
  phone.position.set(px + shake * (R() - 0.5) * 0.004, py + shake * (R() - 0.5) * 0.004, -dist); phone.rotation.set(-0.05, 0.08, 0.02 + shake * (R() - 0.5) * 0.05);
};
const SC = [];
// ---- telas do celular ----
const bubble = (g, s, x, y, maxW, bg, fg, right = false) => { font(g, 40, 600); const ls = wrap(g, s, maxW - 60); const bw = Math.min(maxW, Math.max(...ls.map((l) => g.measureText(l).width)) + 60), bh = 34 + ls.length * 52;
  const bx = right ? 720 - 30 - bw : x; g.fillStyle = bg; rr(g, bx, y, bw, bh, 28); g.fill(); ls.forEach((l, k) => txt(g, l, bx + 30, y + 44 + k * 52, 40, fg, null, 0, "left", 600)); return y + bh + 26; };
const feedScreen = (cap) => screenUI("feed" + cap, (g, w, h) => {
  const gr = g.createLinearGradient(0, 60, 0, h); gr.addColorStop(0, "#1d2b4a"); gr.addColorStop(1, "#0d0f18"); g.fillStyle = gr; g.fillRect(0, 60, w, h);
  OL(g, 10); g.fillStyle = "#cfd6e4"; rr(g, 120, 470, 480, 300, 20); g.fill(); g.stroke(); g.fillStyle = "#2a3550"; rr(g, 145, 495, 430, 250, 10); g.fill();
  const cols = ["#ff6b5b", "#f2c14e", "#7cf0a0", "#6fb3ff"]; for (let i = 0; i < 4; i++) { g.fillStyle = cols[i]; rr(g, 165 + i * 100, 640, 90, 40, 8); g.fill(); }
  g.fillStyle = "#fff"; g.beginPath(); g.moveTo(330, 540); g.lineTo(330, 610); g.lineTo(390, 575); g.fill();
  g.fillStyle = "#8a93a6"; rr(g, 80, 770, 560, 24, 12); g.fill();
  for (let i = 0; i < 6; i++) { const x = 120 + i * 95, y = 380 - (i % 2) * 40; g.fillStyle = GOLD; g.beginPath(); g.arc(x, y, 30, 0, 7); g.fill(); g.lineWidth = 6; g.strokeStyle = INK; g.stroke(); txt(g, "$", x, y + 2, 34, INK, null); }
  [["♥", 900], ["💬", 1040], ["➦", 1180]].forEach(([s, y], k) => { txt(g, s, w - 120, y, 64, "#fff", null); txt(g, T.likes[k], w - 120, y + 60, 26, "#fff", null, 0, "center", 700); });
  txt(g, T.feedUser, 90, 1190, 38, "#fff", null, 0, "left", 800);
  if (cap > 0) T.feedCap.forEach((l, k) => { txt(g, l, 90, 1260 + k * 62, fitG(g, l, 46, 480), "#fff", INK, 0.12, "left", 900); });
  g.fillStyle = "#fff"; rr(g, 0, h - 8, w * 0.62, 8, 4); g.fill();
});
const payScreen = (paid) => screenUI("pay" + paid, (g, w) => { appBar(g, w, T.payTitle, "#3d3d3a");
  OL(g, 6); g.fillStyle = "#fff"; rr(g, 60, 300, w - 120, 520, 36); g.fill(); g.stroke();
  txt(g, T.ai, w / 2, 400, 64, INK, null); txt(g, T.plan, w / 2, 490, 44, "#555", null, 0, "center", 700); txt(g, T.planPrice, w / 2, 600, fitG(g, T.planPrice, 72, w - 180), INK, null);
  g.fillStyle = paid ? "#2f9e5b" : "#cc6b4a"; rr(g, 120, 680, w - 240, 100, 50); g.fill(); txt(g, paid ? T.paid : T.pay, w / 2, 731, 46, "#fff", null);
});
const fitG = (g, s, size, maxW) => { font(g, size); return Math.min(size, size * maxW / g.measureText(s).width); };
const claudeScreen = (st, nChk = 0) => screenUI(`cl${st}${nChk}`, (g, w) => { appBar(g, w, T.ai, "#3d3d3a"); g.fillStyle = "#f5f1ea"; g.fillRect(0, 210, w, 1300);
  let y = 270; y = bubble(g, T.ask, 0, y, 520, "#e3ddd2", "#222", true);
  if (st === 1) txt(g, T.typing, 60, y + 30, 36, "#888", null, 0, "left", 600);
  if (st >= 2) y = bubble(g, st >= 3 ? T.done : T.answer, 40, y, 560, "#fff", "#222");
  if (st >= 3) { OL(g, 8); g.fillStyle = "#2a3550"; rr(g, 80, y, 300, 400, 20); g.fill(); g.stroke(); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(205, y + 160); g.lineTo(205, y + 240); g.lineTo(270, y + 200); g.fill();
    g.fillStyle = "#fff"; rr(g, 100, y + 330, 260, 40, 12); g.fill(); txt(g, "♪", 350, y + 50, 50, "#f2c14e", null);
    T.checks.forEach((c, k) => { if (k < nChk) { txt(g, "✓ " + c, 90, y + 470 + k * 80, 50, "#2f9e5b", null, 0, "left", 900); } }); }
  g.fillStyle = "#fff"; rr(g, 30, 1330, w - 60, 110, 55); g.fill(); });
const storyScreen = (typed, stk) => screenUI(`st${typed.toFixed(2)}${stk.toFixed(2)}`, (g, w, h) => {
  const gr = g.createLinearGradient(0, 60, w, h); gr.addColorStop(0, "#7b3fe4"); gr.addColorStop(1, "#ff7a45"); g.fillStyle = gr; g.fillRect(0, 60, w, h);
  g.fillStyle = "rgba(255,255,255,0.5)"; rr(g, 20, 80, w - 40, 8, 4); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(70, 150, 36, 0, 7); g.fill(); txt(g, "wallace.qi400", 120, 150, 32, "#fff", null, 0, "left", 800);
  const s = T.story.slice(0, Math.ceil(T.story.length * typed)); font(g, 76); wrap(g, s, w - 120).forEach((l, k) => txt(g, l + (typed < 1 && k === wrap(g, s, w - 120).length - 1 ? "|" : ""), w / 2, 560 + k * 92, 76, "#fff", INK, 0.1));
  if (stk > 0.01) { g.save(); g.translate(w / 2, 860); g.rotate(-0.08); g.scale(stk, stk); OL(g, 10); g.fillStyle = "#fff3c4"; rr(g, -200, -90, 400, 180, 30); g.fill(); g.stroke(); txt(g, T.storyPrice, 0, 5, fitG(g, T.storyPrice, 110, 340), "#2f7d5b", null); g.restore(); }
});
const dmScreen = (n) => screenUI("dm" + n, (g, w) => { appBar(g, w, T.dms, "#11141a"); g.fillStyle = "#fff"; g.fillRect(0, 210, w, 1300);
  for (let i = 0; i < n; i++) { const y = 260 + i * 170; g.fillStyle = PEOPLE[i % 3].jacket; g.beginPath(); g.arc(90, y + 60, 52, 0, 7); g.fill(); g.fillStyle = "#ff3b5c"; g.beginPath(); g.arc(w - 70, y + 60, 16, 0, 7); g.fill();
    txt(g, T.dmNames[i], 170, y + 35, 40, "#111", null, 0, "left", 800); txt(g, T.dmMsgs[i], 170, y + 90, 36, "#444", null, 0, "left", 600); } });
const shopScreen = () => screenUI("shop", (g, w) => { appBar(g, w, T.shop, "#2f62b4"); g.fillStyle = "#fff"; g.fillRect(0, 210, w, 1300);
  for (let i = 0; i < 4; i++) { const x = 40 + (i % 2) * 330, y = 260 + Math.floor(i / 2) * 520; OL(g, 6); g.fillStyle = "#f3efe6"; rr(g, x, y, 310, 480, 24); g.fill(); g.stroke();
    g.fillStyle = "#c9a06a"; rr(g, x + 55, y + 60, 200, 200, 14); g.fill(); g.stroke(); txt(g, "?", x + 155, y + 165, 120, INK, null);
    g.fillStyle = "#2f9e5b"; rr(g, x + 30, y + 360, 250, 80, 40); g.fill(); txt(g, T.buy, x + 155, y + 401, fitG(g, T.buy, 36, 220), "#fff", null); } });
// ---- objetos de palco ----
const drawTimeline = (g, t = 0) => { OL(g, 12); g.fillStyle = "#2a3550"; rr(g, 20, 20, 960, 360, 30); g.fill(); g.stroke();
  const cols = ["#ff6b5b", "#f2c14e", "#7cf0a0", "#6fb3ff", "#c58cff"]; for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) { g.fillStyle = cols[(r + i) % 5]; rr(g, 60 + i * 225, 70 + r * 100, 200, 70, 14); g.fill(); }
  const x = 60 + ((t * 0.4) % 1) * 880; g.fillStyle = "#fff"; g.fillRect(x, 40, 8, 320); };
const drawBox = (g) => { OL(g, 12); g.fillStyle = "#c9a06a"; rr(g, 60, 140, 480, 400, 20); g.fill(); g.stroke(); g.fillStyle = "#b08453"; g.fillRect(260, 140, 80, 400); g.strokeRect(260, 140, 80, 400); txt(g, "?", 300, 360, 220, "#fff", INK, 0.08); };
const DOGS = ["#c98f3c", "#f4f1ea", "#5a3b2a"];
const dogs = (lt, n, x0 = 0.5) => DOGS.slice(0, n).forEach((c, i) => card("dog" + i, "d" + i + Math.round(((lt * 1.8 + i * 0.3) % 1) * 8), drawDog(c, Math.round(((lt * 1.8 + i * 0.3) % 1) * 8) / 8), { cw: 600, ch: 600, su: 0.0009, x: x0 + i * 0.5, y: 0.15, z: 2.3 + (i % 2) * 0.15 }));
const rain = (lt, amt) => { show("stage"); cycMat.color.set("#f2a93b"); stL.hemi.intensity = 1.25; sets.tower.visible = sets.small.visible = sets.bank.visible = false;
  cam(0, 1.5, 5.2 - 0.3 * lt, 0, 1.4, 0, 42); look.bloom = 0.7;
  sets.rain.forEach((c) => { const [a, b, cc, d] = c.userData.r; const f = lt - a * 0.8; c.visible = f > 0; if (!c.visible) return;
    const y = 4.5 - 4.9 * f * f; const yy = Math.max(0.03 + d * 0.15, y); c.position.set((b - 0.5) * 2.4, yy, (cc - 0.5) * 2.5 - 0.5); c.rotation.set(f * (3 + 5 * d), 0, f * 4 * b); if (y < yy) c.rotation.set(0.05, d * 6, 0.05); });
  card("amt" + amt, "a", (g) => { font(g, 112); txt(g, amt, 300, 100, 112 * Math.min(1, 560 / g.measureText(amt).width), "#fff7d6", INK, 0.14); }, { cw: 600, ch: 200, k: 2.2, su: 0.0026, anchor: "center", x: 0, y: 1.75 + 0.05 * Math.sin(lt * 3), z: 0.3, sx: eob(sm(0, 0.3, lt)) + 0.001, shadow: true });
  look.flash = lt < 0.15 ? 0.6 * (1 - lt / 0.15) : 0; };
const ph = (sh = 0) => { phoneScene(sh, 0, -0.005, 0.26); roomDay(1); look.cardTint = [1, 1, 1]; };
const wR = (id, lt, o, pos) => walRoom(id, (o.k || "r") + blink(lt), { expr: "sly", iq: 1, t: Math.round(lt * 15) / 15, blink: blink(lt), ...o }, { x: 0, y: 0, z: 0.4, su: 0.0013, ...pos });

// 0 — GANCHO: não sabe editar
SC[0] = (lt, D) => { stageBase("#d8342c"); cam(0, 1.2, 3.0 - 0.4 * lt / D, 0, 1.05, 0, 40); look.flash = lt < 0.18 ? 0.9 * (1 - lt / 0.18) : 0;
  card("tl0", "t" + Math.round(lt * 10), (g) => drawTimeline(g, lt * 2), { cw: 1000, ch: 400, su: 0.0013, anchor: "center", x: 0, y: 0.95, z: -0.6, ry: 0, rz: 0.15 * Math.sin(lt * 9), shadow: false });
  wR("w0", lt, { expr: "nervous", k: "h" }, { x: 0, z: 0.6, su: 0.0014 });
  OV.big = { s: eob(sm(0.0, 0.25, lt)), text: T.hook1, y: 0.24, col: "#fff" }; };
// 1 — GANCHO: e ganhou 180
SC[1] = (lt, D) => { rain(lt, T.hook2); wR("w1", lt, { expr: "grin", k: "g" }, { x: 0.55, z: 0.8, su: 0.0011 }); OV.sparkle = lt; };
// 2 — Dia três
SC[2] = (lt, D) => { show("room"); roomDay(1); look.rays = 0.3; look.sun = [sets.sun.position.x, sets.sun.position.y, sets.sun.position.z];
  cam(0.4, 1.25, 2.5 - 0.3 * lt / D, 0.4, 1.05, 0, 40); wR("w2", lt, { expr: "smile", k: "d" }, { x: 0.4, z: 0.2, su: 0.0016 });
  OV.big = { s: eob(sm(0, 0.3, lt)), text: T.dayBig, y: 0.33, col: "#fff3b0" }; };
// 3 — ia passear com cachorro por 10
SC[3] = (lt, D, t) => { extDay(0.8); cam(0.85, 1.4, 5.4, 0.85, 0.9, 2.0, 42); look.sat = 0.6; walExt("w3", t, { expr: "neutral", facing: 1, look: 1 }, { x: 0.5, z: 2.1 });
  dogs(lt, 3, 0.95); OV.labels = [{ p: [1.2, 1.15, 2.3], s: T.dogPrice, c: "#c9ccd2", a: sm(0.2, 0.5, lt) }]; };
// 4,5 — viu um vídeo no TikTok
SC[4] = (lt, D) => { ph(); feedScreen(0); };
SC[5] = (lt, D) => { ph(); feedScreen(lt > 0.2 ? 1 : 0); look.flash = lt < 0.2 ? 0.15 : 0; };
// 6 — QI de 400
SC[6] = (lt, D) => { extDay(0.8); const tq = wt(6, ["qi", "iq"], 0.3), f = lt - tq; cam(0.05, 1.45, 2.4 - 0.25 * lt / D, 0.05, 1.35, 1.3, 40);
  look.flash = f > 0 && f < 0.35 ? 0.8 * (1 - f / 0.35) ** 2 : 0;
  walExt("w6", lt, { expr: f < 0.6 ? "wow" : "sly", iq: sm(tq - 0.2, tq + 0.4, lt) * 0.5 + 0.5 }, { x: 0.05, z: 1.3 }); };
// 7 — quem edita, ganha
SC[7] = (lt, D) => { stageBase("#f2b33d"); cam(0, 1.2, 4.2, 0, 1.0, 0, 42); look.bloom = 0.7; OV.sparkle = lt;
  card("tl7", "t" + Math.round(lt * 10), (g) => drawTimeline(g, lt * 2), { cw: 1000, ch: 400, su: 0.0011, anchor: "center", x: -0.1, y: 1.0, z: 0, ry: 0 });
  token("tk7", T.cur.trim(), 0.62, 1.35, 0.1, sm(0.3, 0.7, lt)); OV.big = { s: eob(sm(0.2, 0.55, lt)), text: T.service, y: 0.3, col: "#fff" }; };
// 8,9 — pagou a IA: Claude
SC[8] = (lt, D) => { ph(); payScreen(lt > D * 0.6 ? 1 : 0); if (Math.abs(lt - D * 0.6) < 0.12) look.flash = 0.2; };
SC[9] = (lt, D) => { ph(); claudeScreen(lt < D * 0.3 ? 0 : lt < D * 0.6 ? 1 : 2); };
// 10,11 — regra nº 3
SC[10] = (lt, D) => { show("room"); roomDay(1); look.rays = 0.3; look.sun = [sets.sun.position.x, sets.sun.position.y, sets.sun.position.z]; const up = sm(0.1, 0.45, lt);
  cam(0.4, 1.25, 2.6 - 0.35 * eo(lt / D), 0.4, 1.05, 0, 40);
  walRoom("walRule", "r", { expr: "sly", iq: 1, t: Math.round(lt * 15) / 15, armR: [lerp(0.15, 0.3, up), lerp(0.4, -0.3, up), lerp(0.1, 0.12, up), lerp(0.95, -0.8, up), 0] }, { x: 0.4, y: 0, z: 0.2 });
  OV.rule = { s: eob(sm(0.15, 0.6, lt)), t: lt }; };
SC[11] = (lt, D) => { show("room"); roomDay(1); look.rays = 0.3; look.sun = [sets.sun.position.x, sets.sun.position.y, sets.sun.position.z];
  cam(0.4, 1.35, 1.7 - 0.2 * lt / D, 0.4, 1.3, 0, 40);
  walRoom("walRule", "r", { expr: "stern", iq: 1, t: Math.round(lt * 15) / 15, armR: [0.3, -0.3, 0.12, -0.8, 0], blink: blink(lt, 1) }, { x: 0.4, y: 0, z: 0.2 });
  OV.rule = { s: 1, t: lt + 3, sub: eob(sm(0.2, 0.6, lt)) }; };
// 12,13 — stories
SC[12] = (lt, D) => { ph(); storyScreen(Math.round(sm(0.2, D, lt) * 30) / 30, 0); };
SC[13] = (lt, D) => { ph(); storyScreen(1, Math.round(eob(sm(0.1, 0.5, lt)) * 20) / 20); if (lt < 0.2) look.flash = 0.15; };
// 14 — cinco clientes
SC[14] = (lt, D) => { ph(); dmScreen(Math.min(5, 1 + Math.floor(lt / (D * 0.17)))); };
// 15 — Claude cortava, legendava, música
SC[15] = (lt, D) => { ph(); const n = [["cortava", "cut"], ["legendava", "captioned"], ["música", "music"]].filter((w) => lt > wt(15, w, 0.3)).length; claudeScreen(3, n); };
// 16 — cinco vídeos, 300
SC[16] = (lt, D) => rain(lt, T.amount);
// 17 — menos a IA
SC[17] = (lt, D) => { stageBase("#8d8f96"); cam(0, 1.2, 4.2, 0, 1.0, 0, 42); look.sat = 0.6;
  token("tk17", T.cur.trim(), 0, lerp(1.4, -0.6, sm(0.4, D, lt) ** 2), 0, 1); OV.big = { s: eob(sm(0.1, 0.4, lt)), text: T.minusAi, y: 0.3, col: "#ff6b5b" }; };
// 18 — sobraram 180
SC[18] = (lt, D) => { stageBase("#3a8fd8"); cam(0, 1.4, 4.6, 0, 1.0, 0, 42);
  const f = sm(0.2, D * 0.6, lt); const x = lerp(-0.9, 0.45, f), y = lerp(0.9, 0.95, f) + Math.sin(f * Math.PI) * 1.0;
  card("token", "t", (g) => { g.fillStyle = GOLD; g.beginPath(); g.arc(150, 150, 130, 0, 7); g.fill(); g.lineWidth = 14; g.strokeStyle = INK; g.stroke(); font(g, 90); const s = "+" + T.cur.trim() + "180"; txt(g, s, 150, 150, 90 * Math.min(1, 230 / g.measureText(s).width), INK, null); },
    { cw: 300, ch: 300, k: 1.2, su: 0.0013, anchor: "center", x, y, z: 0.3, rz: -lt * 3 * (1 - f), shadow: true, op: f > 0.99 ? 0 : 1 });
  walRoom("walPix", "p" + (f > 0.99 ? 1 : 0), { expr: f > 0.99 ? "grin" : "smile", iq: 1, t: Math.round(lt * 15) / 15, armR: [0.3, 0.1, 0.35, -0.2, 0] }, { x: 0.6, y: 0, z: 0.2, su: 0.0012 }); };
// 19 — agora são 476
SC[19] = (lt, D) => { stageBase("#f2b33d"); cam(0, 1.2, 4.0, 0, 1.0, 0, 42); look.bloom = 0.7; OV.sparkle = lt;
  wR("w19", lt, { expr: "grin", k: "g" }, { x: 0, z: 0.4, su: 0.0012 }); OV.big = { s: eob(sm(0.1, 0.4, lt)), text: T.money(476), y: 0.3, col: "#7cf0a0" }; };
// 20 — faltam 2024 em 7 dias
SC[20] = (lt, D) => { stageBase("#e9e1cf"); sets.tower.visible = sets.small.visible = true; sets.small.position.set(-0.9, 0, 0.6); sets.tower.position.set(0.8, 0, -0.6); sets.small.scale.set(1, 5, 1);
  const up = sm(0.3, D * 0.6, lt); cam(-0.3, lerp(0.8, 4.2, up), lerp(3.8, 7.5, up), 0, lerp(0.6, 3.5, up), 0, 42);
  walRoom("walTow", "w" + blink(lt), { expr: "stern", iq: 1, t: Math.round(lt * 15) / 15, look: 1, blink: blink(lt) }, { x: -0.45, y: 0, z: 0.6, su: 0.00085 });
  OV.labels = [{ p: [-0.9, 1.1, 0.6], s: T.money(476), c: "#7cf0a0" }, { p: [0.8, 6.8, -0.6], s: T.goal, c: "#f2c14e" }];
  const sw = lt > D * 0.6; OV.big = sw ? { s: eob(sm(D * 0.6, D * 0.6 + 0.3, lt)), text: T.days, y: 0.36, col: "#fff" }
    : { s: eob(sm(0.3, 0.7, lt)), text: LANG === "en" ? `${T.left2} ${T.left}` : T.left2, pre: LANG === "en" ? "" : T.left, y: 0.33, col: "#ff6b5b" }; };
// 21,22 — gancho do ep4: dropshipping
SC[21] = (lt, D) => { phoneScene(0, 0, -0.005, 0.26); look.cardTint = [1, 1, 1]; shopScreen(); OV.end = sm(0.1, 0.5, lt); };
SC[22] = (lt, D) => { stageBase("#2f62b4"); cam(0, 1.3, 4.4, 0, 1.1, 0, 42);
  for (let i = 0; i < 5; i++) { const f = lt - i * 0.12; if (f < 0) continue; const y = Math.max(0.4 + (i % 2) * 0.5, 3.5 - 6 * f * f);
    card("bx" + i, "b", drawBox, { cw: 600, ch: 600, su: 0.0008, anchor: "center", x: -0.9 + i * 0.45, y, z: -0.2 + (i % 2) * 0.3, rz: 0.2 * Math.sin(i * 2) }); }
  wR("w22", lt, { expr: "sly", k: "s" }, { x: 0, z: 0.6, su: 0.0011 });
  OV.end = 1; OV.big = { s: eob(sm(0.0, 0.3, lt)), text: T.drop, y: 0.3, col: "#f2c14e" }; look.fade = sm(D - 0.35, D, lt); };

// ---------------- overlay 2D ----------------
let OV = {};
const show = (name) => { for (const k of ["room", "fridge", "mind", "ground", "pile", "stage", "ext"]) sets[k].visible = k === name; phone.visible = false; };
const tGain = () => PH[18].start + (PH[18].end - PH[18].start) * 0.6;
const hudMoney = (t) => Math.round(296 + 180 * sm(tGain(), tGain() + 0.8, t));
const ol = (s, x, y, size, fill = "#fff", sw = 0.18, align = "center", wgt = 900) => txt(g2d, s, x, y, size * S, fill, INK, sw, align, wgt);
const fit = (s, size, maxW) => { font(g2d, size * S); return Math.min(size, size * maxW * S / g2d.measureText(s).width); };
function overlay(t, i, lt) {
  const g = g2d; g.setTransform(1, 0, 0, 1, 0, 0);
  const yb = 205 * S, m = hudMoney(t);
  g.fillStyle = "rgba(20,16,30,0.78)"; rr(g, 70 * S, yb - 70 * S, 940 * S, 150 * S, 40 * S); g.fill(); g.lineWidth = 6 * S; g.strokeStyle = "#f2c14e"; g.stroke();
  ol(`${T.day} 3/10`, 110 * S, yb - 6 * S, 62, "#ffffff", 0.14, "left");
  const bx = 470 * S, bw = 500 * S, hs = `${T.money(m)} / ${T.goal}`; ol(hs, bx + bw / 2, yb - 26 * S, fit(hs, 40, 500), "#7cf0a0", 0.16);
  g.fillStyle = "#3a3346"; rr(g, bx, yb + 16 * S, bw, 30 * S, 15 * S); g.fill();
  g.fillStyle = "#7cf0a0"; rr(g, bx, yb + 16 * S, Math.max(30 * S, (bw * m) / 2500), 30 * S, 15 * S); g.fill();
  for (const [t0, s, c] of [[tGain(), "+" + T.cur + "180", "#7cf0a0"]]) { const d = t - t0; if (d > 0 && d < 0.9) { g.globalAlpha = 1 - d / 0.9; ol(s, bx + bw / 2, yb + 110 * S - d * 80 * S, 70, c); g.globalAlpha = 1; } }
  if (OV.rule) { const r = OV.rule; g.save(); g.translate(540 * S, 400 * S); g.scale(r.s, r.s); g.rotate(-0.05);
    g.fillStyle = "#f2c14e"; rr(g, -360 * S, -95 * S, 720 * S, 190 * S, 30 * S); g.fill(); g.lineWidth = 12 * S; g.strokeStyle = INK; g.stroke(); txt(g, T.rule, 0, 0, fit(T.rule, 120, 660) * S, INK, null); g.restore();
    if (r.sub) { g.save(); g.translate(540 * S, 1450 * S); g.scale(r.sub, r.sub); T.rule2.split("\n").forEach((l, k) => txt(g, l, 0, (k - 0.5) * 105 * S, fit(l, 92, 940) * S, "#fff", INK, 0.18)); g.restore(); } }
  if (OV.clock) { g.fillStyle = "rgba(20,16,30,0.78)"; rr(g, 340 * S, 330 * S, 400 * S, 110 * S, 30 * S); g.fill(); ol(OV.clock, 540 * S, 387 * S, fit(OV.clock, 64, 360), "#fff3b0"); }
  if (OV.strike) { const y = 420 * S, sz = 90; ol(OV.strike.text, 540 * S, y, fit(OV.strike.text, sz, 900), "#c9ccd2"); font(g, fit(OV.strike.text, sz, 900) * S); const w = g.measureText(OV.strike.text).width * 0.6 * OV.strike.k; g.lineWidth = 16 * S; g.strokeStyle = "#d8342c"; g.lineCap = "round"; g.beginPath(); g.moveTo(540 * S - w, y + 10 * S); g.lineTo(540 * S + w, y - 10 * S); g.stroke(); }
  if (OV.big && OV.big.s > 0.001) { const b = OV.big; g.save(); g.translate(540 * S, H * b.y); g.scale(b.s, b.s); if (b.pre) txt(g, b.pre, 0, -110 * S, 80 * S, "#fff", INK, 0.18); txt(g, b.text, 0, 0, fit(b.text, 130, 960) * S, b.col || "#fff", INK, 0.16); g.restore(); }
  if (OV.math) { const { a, b } = OV.math; if (a > 0.001) { g.save(); g.translate(540 * S, 560 * S); g.scale(a, a); txt(g, T.minus, 0, 0, 120 * S, "#fff", INK, 0.16); g.restore(); }
    if (b > 0.001) { g.save(); g.translate(540 * S, 740 * S); g.scale(b, b); txt(g, T.eq, 0, 0, fit(T.eq, 150, 960) * S, "#7cf0a0", INK, 0.16); g.restore(); } }
  if (OV.sparkle !== undefined) for (let k = 0; k < 14; k++) { const a = (k * 2.4 + OV.sparkle * 0.5) % 6.28, r = (250 + 120 * Math.sin(k * 3.1)) * S, s = (0.5 + 0.5 * Math.sin(OV.sparkle * 6 + k)) * 26 * S;
    const x = 540 * S + Math.cos(a) * r * 1.3, y = 1000 * S + Math.sin(a) * r * 1.6; g.fillStyle = "#fff6c8"; g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s * 0.25, y - s * 0.25); g.lineTo(x + s, y); g.lineTo(x + s * 0.25, y + s * 0.25); g.lineTo(x, y + s); g.lineTo(x - s * 0.25, y + s * 0.25); g.lineTo(x - s, y); g.lineTo(x - s * 0.25, y - s * 0.25); g.fill(); }
  if (OV.labels) for (const L of OV.labels) { const v = new THREE.Vector3(...L.p).project(camera); if (v.z < 1 && Math.abs(v.x) < 1.2) { g.globalAlpha = L.a === undefined ? 1 : clamp(L.a);
    const x = clamp((v.x * 0.5 + 0.5) * W, 260 * S, 820 * S); ol(L.s, x, (1 - (v.y * 0.5 + 0.5)) * H - 50 * S, fit(L.s, 70, 500), L.c); g.globalAlpha = 1; } }
  if (OV.end > 0) { g.globalAlpha = OV.end; ol(T.tomorrow, 540 * S, 1480 * S, fit(T.tomorrow, 90, 940), "#fff", 0.2); g.globalAlpha = 1; }
}

// ---------------- frame ----------------
export function frame(f) {
  const t = f / FPS; let i = 0; for (let j = 0; j < PH.length; j++) if (t >= (j ? PH[j].start - 0.12 : 0)) i = j;
  const st = i ? PH[i].start - 0.12 : 0, en = i < PH.length - 1 ? PH[i + 1].start - 0.12 : TIM.duration;
  Object.assign(look, JSON.parse(JSON.stringify(BASE))); OV = {}; cardsBegin();
  sets.moon.visible = true; sets.bank.scale.setScalar(1); sets.small.scale.set(1, 1, 1);
  SC[i](t - st, en - st, t);
  for (const c of E.allCards()) if (c.used && c.autoRy) c.mesh.rotation.y = Math.atan2(camera.position.x - c.mesh.position.x, camera.position.z - c.mesh.position.z);
  cardsEnd(); render(); overlay(t, i, t - st);
  return i;
}
export const phraseAt = (i, k = 0.5) => { const st = PH[i].start - (i ? 0.12 : 0), en = i < PH.length - 1 ? PH[i + 1].start - 0.12 : TIM.duration; return Math.round((st + (en - st) * k) * FPS); };
