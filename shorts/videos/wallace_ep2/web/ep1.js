// Wallace QI 400 — Episódio 1 (Dia 1). Cenas guiadas pelo timing de cada idioma.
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
  pt: { day: "DIA", rent: "ALUGUEL", bill: "BOLETO", due: "VENCE EM 10 DIAS", bal: "Saldo disponível", cur: "R$ ", ring: "TRIM!", poster: "BRASIL", bank: "MEU BANCO", deadline: "PRAZO",
    owner: "Seu Jorge (dono do apê)", audio: "Áudio", online: "digitando...", interest: "+ JUROS", fine: "+ MULTA", forgot: "ESQUECIDO",
    spend: "GASTANDO", rule: "REGRA Nº 1", rule2: "PROCURE O QUE\nJÁ É SEU", push: "Valores a Receber", pushSub: "Você pode ter dinheiro esquecido",
    site: "VALORES A RECEBER", siteSub: "Consulte com seu CPF", cpf: "CPF", consult: "CONSULTAR", pockets: ["CONTA ANTIGA", "TARIFA ERRADA", "CONSÓRCIO"],
    billions: "BILHÕES", found: "VOCÊ TEM VALORES A RECEBER", acct: "Conta poupança · aberta em 2015", amount: "R$ 63,00", inherit: "HERANÇA",
    req: "SOLICITAR", reqd: "Valor solicitado", left: "FALTAM", days9: "9 DIAS", tomorrow: "AMANHÃ: O LIXO DOS VIZINHOS", zero: "R$ 0,40",
    goal: "R$ 2.500", left2: "R$ 2.437", money: (v) => "R$ " + v.toLocaleString("pt-BR"), received: "Pix recebido" },
  en: { day: "DAY", rent: "RENT", bill: "RENT BILL", due: "DUE IN 10 DAYS", bal: "Available balance", cur: "$", ring: "RING!", poster: "USA", bank: "MY BANK", deadline: "DEADLINE",
    owner: "Mr. Jones (landlord)", audio: "Voice message", online: "typing...", interest: "+ INTEREST", fine: "+ LATE FEE", forgot: "FORGOTTEN",
    spend: "SPENT", rule: "RULE #1", rule2: "FIND WHAT'S\nALREADY YOURS", push: "Forgotten Money", pushSub: "You may have money waiting for you",
    site: "FORGOTTEN MONEY", siteSub: "Check with your ID number", cpf: "ID number", consult: "CHECK", pockets: ["OLD ACCOUNT", "WRONG FEES", "CLOSED PLAN"],
    billions: "BILLIONS", found: "YOU HAVE MONEY TO CLAIM", acct: "Savings account · opened in 2015", amount: "$63.00", inherit: "INHERITANCE",
    req: "CLAIM", reqd: "Amount claimed", left: "TO GO", days9: "9 DAYS", tomorrow: "TOMORROW: THE NEIGHBORS' TRASH", zero: "$0.40",
    goal: "$2,500", left2: "$2,437", money: (v) => "$" + v.toLocaleString("en-US"), received: "Transfer received" },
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
  c.mesh.castShadow = shadow; return c;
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
  const bg = plane(80, 40, toon("#0b1024"), ext); bg.position.set(0, 15, -14); bg.userData.noND = true;
  sets.extMoon = sph(1.0, glow("#e8eeff", 1.8), 4, 13, -13, ext); sets.extMoon.userData.noND = true;
  for (let i = 0; i < 6; i++) box(3, 6 + (i % 3) * 3, 2, toon("#151a30"), 4 + i * 3.4, 3, -9, ext);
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

const SC = [];
// 0 — quarto azul, dormindo, boleto cai no rosto
SC[0] = (lt, D, t) => {
  show("room"); roomNight(); sets.blanket.visible = true;
  cam(0.9 + 0.05 * lt, 3.25 - 0.22 * lt, -0.2 - 0.1 * lt, 0.9, 0.55, -1.55, 50);
  const z = Math.round(t * 6) / 6;
  card("walBed", "sleep" + (lt > 1.35 ? "s" : "") + z, (g) => { drawWal(g, { expr: "sleep" }); if (lt < 1.35) zzz(g, 360, 150, z, 1.2); }, { x: 0.9, y: 0.71, z: -0.73, rx: -Math.PI / 2, ry: 0, shadow: false });
  const f = clamp(lt / 1.35), fy = lerp(1.55, 0.7, eo(f) * 0.3 + f * 0.7);
  card("boleto", "b", boletoDraw, { cw: 600, ch: 420, k: 1.4, su: 0.00062, anchor: "center", x: 0.9 + 0.12 * Math.sin(lt * 5) * (1 - f), y: Math.max(0.76, fy), z: -1.93 + 0.1 * (1 - f), rx: lerp(-0.6, -Math.PI / 2, f), ry: 0, rz: 0.4 * Math.sin(lt * 4) * (1 - f) + 0.15, shadow: true });
  if (lt > 1.35 && lt < 1.6) look.flash = 0.15 * (1 - (lt - 1.35) / 0.25);
};
// 1 — calendário 10 dias
SC[1] = (lt, D) => {
  show("room"); roomNight(); look.cardTint = [1, 1, 1];
  drawCal(sm(0.5, 1.6, lt), true); lamp.intensity = 1.5; lamp.position.set(1.4, 2.0, -1.6);
  cam(1.52 + 0.02 * lt, 1.98, -0.9 - 0.07 * lt, 1.55, 1.9, -2.43, 38);
};
// 2,3 — celular: saldo
const bankScreen = (lt, reveal) => screenUI("bank" + Math.round(reveal * 20), (g, w) => {
  appBar(g, w, T.bank, "#5b3fb5"); txt(g, T.bal, w / 2, 330, 40, "#666", null, 0, "center", 700);
  const s = reveal < 1 ? T.cur + "•••" : T.zero; txt(g, s, w / 2, 470, 120, reveal < 1 ? "#999" : "#d63a2f", null);
  for (let i = 0; i < 4; i++) { g.fillStyle = "#e6e8ee"; rr(g, 50, 640 + i * 170, w - 100, 140, 24); g.fill(); g.fillStyle = "#c7cbd6"; g.fillRect(90, 690 + i * 170, 260, 24); g.fillRect(90, 730 + i * 170, 160, 18); txt(g, "- " + T.cur + ["12,90", "4,50", "33,00", "7,99"][i].replace(",", LANG === "en" ? "." : ","), w - 160, 712 + i * 170, 36, "#d63a2f", null, 0, "center", 800); }
});
const phoneScene = (shake = 0, px = 0, py = -0.005, dist = 0.27) => {
  show("room"); phone.visible = true; roomNight(); lamp.intensity = 0;
  cam(0.3, 1.2, 0.4, 0.6, 0.9, -1.8, 40); look.dof = 14; look.focus = dist;
  phone.position.set(px + shake * (R() - 0.5) * 0.004, py + shake * (R() - 0.5) * 0.004, -dist); phone.rotation.set(-0.05, 0.08, 0.02 + shake * (R() - 0.5) * 0.05);
};
SC[2] = (lt) => { phoneScene(0, 0, -0.005, 0.3 - 0.01 * lt); bankScreen(lt, 0); };
SC[3] = (lt) => { phoneScene(lt < 0.3 ? 1 : 0, 0, -0.005, 0.27 - 0.012 * lt); bankScreen(lt, lt > 0.15 ? 1 : 0); };
// 4,5 — geladeira
SC[4] = (lt, D) => {
  show("fridge"); const o = sm(0.0, 0.5, lt);
  sets.door.rotation.y = o * 1.9; fL.pt.intensity = 2.2 * o; fL.hemi.intensity = 0.2 + 0.6 * o;
  cam(0.0, 0.6, -0.3, 0.0, 0.62, 2, 56); look.cardTint = [0.8 * o + 0.15, 0.88 * o + 0.15, 1.0 * o + 0.2];
  walRoom("walFr", "f", { expr: "neutral", look: 0 }, { x: 0.05, y: -0.75, z: 1.3, su: 0.0019, shadow: false });
  look.fade = 1 - sm(0, 0.25, lt);
};
SC[5] = (lt, D) => {
  show("fridge"); sets.door.rotation.y = 1.9; fL.pt.intensity = 2.2; fL.hemi.intensity = 0.8;
  cam(0.02, 0.8 - 0.03 * lt, 2.7 - 0.35 * lt, 0.0, 0.58, 0, 38); look.dof = 4; look.focus = 2.4;
  sets.lemon.position.x = 0.1 + 0.02 * Math.sin(lt * 3); look.cardTint = [0.95, 1, 1.1];
};
// 6 — 3 áudios de 4 min, celular vibrando
SC[6] = (lt, D) => {
  phoneScene(Math.sin(lt * 50) > 0.2 && lt % 1.2 < 0.6 ? 1.6 : 0, 0, -0.005, 0.26);
  const n = 1 + Math.min(2, Math.floor(lt / 0.9));
  screenUI("chat" + n, (g, w) => {
    appBar(g, w, T.owner, "#2f7d5b"); g.fillStyle = "#e7ddd0"; g.fillRect(0, 210, w, 1300);
    for (let i = 0; i < n; i++) { const y = 300 + i * 250; g.fillStyle = "#fff"; rr(g, 40, y, w - 140, 190, 30); g.fill();
      g.fillStyle = "#2f7d5b"; g.beginPath(); g.arc(120, y + 95, 46, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(105, y + 70); g.lineTo(140, y + 95); g.lineTo(105, y + 120); g.fill();
      for (let k = 0; k < 26; k++) { const hh = 14 + 50 * Math.abs(Math.sin(k * 1.7 + i)); g.fillStyle = "#8a9a92"; g.fillRect(190 + k * 15, y + 95 - hh / 2, 8, hh); }
      txt(g, "4:0" + (i * 3 + 1) % 10, w - 170, y + 160, 32, "#777", null, 0, "center", 700); }
    txt(g, T.online, w / 2, 1100, 34, "#2f7d5b", null, 0, "center", 700);
  });
};
// 7 — sol nasce, god rays
SC[7] = (lt, D) => {
  show("room"); const k = sm(0.1, D * 0.95, lt); roomDay(k); sets.blanket.visible = true;
  cam(0.9, 1.25, 0.9 - 0.1 * lt, -1.2, 1.85, -2.5, 44);
  look.rays = 0.9 * k; look.sun = [sets.sun.position.x, sets.sun.position.y, sets.sun.position.z]; look.rayCol = [1, 0.8, 0.55];
  card("walBed", "sleepb", (g) => drawWal(g, { expr: "sleep" }), { x: 0.9, y: 0.71, z: -0.73, rx: -Math.PI / 2, ry: 0, shadow: false });
};
// 8 — QI 400
SC[8] = (lt, D) => {
  show("room"); roomDay(1); sets.blanket.visible = false; const tq = wt(8, ["qi", "iq"], 0.5);
  const iq = sm(tq, tq + 0.5, lt); const f = lt - tq;
  look.flash = f > 0 && f < 0.35 ? 0.9 * (1 - f / 0.35) ** 2 : 0;
  cam(0.9, 1.1 + 0.05 * lt, 2.9 - 0.3 * lt, 0.9, 0.9, -0.4, 40); look.rays = 0.45; look.sun = [sets.sun.position.x, sets.sun.position.y, sets.sun.position.z];
  const expr = f < 0 ? (lt < 0.5 ? "sleep" : "neutral") : f < 0.7 ? "shock" : "wow";
  const tt = Math.round(t8(lt) * 15) / 15;
  walRoom("walSit", "x", { expr, mode: "sit", iq, t: tt, blink: f < 0 ? blink(lt) : 0 }, { x: 0.9, y: 0, z: -0.05, shadow: true });
};
const t8 = (x) => x;
// 9 — boleto + juros (pilhas crescendo)
SC[9] = (lt, D) => {
  show("mind"); look.bloom = 0.6;
  cam(0.5 - 0.2 * lt / D, 1.5, 3.6 - 0.4 * lt / D, -0.2, 1.1, -0.4, 40);
  sets.stacks.forEach((s, i) => setStack(s, Math.floor(clamp((lt - 0.3 - i * 0.18) / 2.5) * (8 + i * 4))));
  card("bigBill", "b", boletoDraw, { cw: 600, ch: 420, k: 1.6, su: 0.0019, anchor: "center", x: -0.45, y: 1.75, z: -1.3, ry: 0.15 });
  const a = sm(1.2, 1.6, lt), b = sm(2.4, 2.8, lt);
  card("jur1", "j", (g) => txt(g, T.interest, 300, 60, 92, "#ff6b5b", INK), { cw: 600, ch: 120, k: 1.4, su: 0.0018, anchor: "center", x: -0.35, y: 1.12, z: -0.5, sx: eob(a) + 0.001 });
  card("jur2", "m", (g) => txt(g, T.fine, 300, 60, 92, "#ff6b5b", INK), { cw: 600, ch: 120, k: 1.4, su: 0.0018, anchor: "center", x: -0.25, y: 0.9, z: -0.4, sx: eob(b) + 0.001 });
  walRoom("walMind", "m" + blink(lt), { expr: "stern", iq: 1, t: Math.round(lt * 15) / 15, facing: -1, look: -1, blink: blink(lt) }, { x: 0.45, y: 0, z: 1.0, su: 0.0012 });
};
// 10,11,15 — corte do solo
const groundCoins = []; for (let i = 0; i < 26; i++) { const c = new THREE.Mesh(coinGeo, matGold); ground.add(c); c.castShadow = true; groundCoins.push(c); }
const pocket = (id, label, x, y, w, h, fill, lab, glowK = 0) => card(id, "p" + label + fill.toFixed(2) + lab.toFixed(2) + glowK.toFixed(1), (g) => {
  g.save(); g.translate(300, 300); g.fillStyle = "#1b120c"; g.beginPath(); g.ellipse(0, 0, 270, 200, 0, 0, 7); g.fill(); g.lineWidth = 14; g.strokeStyle = INK; g.stroke();
  if (glowK > 0) { const gr = g.createRadialGradient(0, 40, 0, 0, 40, 260); gr.addColorStop(0, `rgba(255,214,90,${0.65 * glowK})`); gr.addColorStop(1, "rgba(255,214,90,0)"); g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, 262, 192, 0, 0, 7); g.fill(); }
  const r = rng(label.length * 7 + 3); const n = Math.floor(30 * fill);
  for (let i = 0; i < n; i++) { const x = (r() - 0.5) * 360, y = 150 - r() * 160 * fill; if (r() < 0.5) { g.fillStyle = GOLD; g.beginPath(); g.ellipse(x, y, 34, 14, 0, 0, 7); g.fill(); g.lineWidth = 5; g.strokeStyle = INK; g.stroke(); }
    else { g.save(); g.translate(x, y); g.rotate((r() - 0.5) * 0.8); g.fillStyle = NOTE; g.fillRect(-48, -20, 96, 40); g.lineWidth = 5; g.strokeStyle = INK; g.strokeRect(-48, -20, 96, 40); g.fillStyle = "#3d7d49"; g.beginPath(); g.arc(0, 0, 11, 0, 7); g.fill(); g.restore(); } }
  // teia
  g.strokeStyle = "rgba(230,230,240,0.55)"; g.lineWidth = 3; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(-200, -130); g.lineTo(-200 + Math.cos(i * 0.3) * 140, -130 + Math.sin(i * 0.3) * 140); g.stroke(); }
  g.restore();
  if (lab > 0) { g.globalAlpha = clamp(lab); rr(g, 70, 470, 460, 100, 26); g.fillStyle = "#fff3c4"; g.fill(); g.lineWidth = 10; g.strokeStyle = INK; g.stroke(); txt(g, label, 300, 522, label.length > 12 ? 46 : 56, INK, null); g.globalAlpha = 1; }
}, { cw: 600, ch: 600, k: 1.2, su: w / 600, anchor: "center", x, y, z: 0.53, ry: 0, shadow: false });
const groundBase = () => { show("ground"); look.sat = 1; };
SC[10] = (lt, D) => {
  groundBase(); cam(0, 1.0 - 0.6 * sm(0, D, lt), 5.2, 0, 0.6 - 1.2 * sm(0, D, lt), 0, 42);
  walRoom("walG", "g" + blink(lt), { expr: "sly", iq: 1, t: Math.round(lt * 15) / 15, armR: [0.3, -0.3, 0.15, -0.75, 0], blink: blink(lt) }, { x: 0, y: 0.11, z: 0.2, su: 0.0011 });
  pocket("pk1", T.forgot, -0.5, -1.1, 0.95, 0.6, 0.45, 0); pocket("pk2", T.forgot, 0.55, -1.75, 0.9, 0.6, 0.35, 0);
};
SC[11] = (lt, D) => {
  groundBase(); const k = sm(0, 0.8, lt); cam(0, -0.2 - 0.4 * k, 5.6, 0, -0.6 - 0.5 * k, 0, 44);
  const tSp = wt(11, ["gastando", "spending"], 0.4), tFg = wt(11, ["esquecendo", "forgetting"], 0.85);
  // pedestres andando e deixando moedas cair
  for (let i = 0; i < 2; i++) { const x = lerp(-1.6, 1.6, ((lt * 0.3 + i * 0.5) % 1)); const ph = (lt * 1.6 + i * 0.3) % 1;
    card("ped" + i, "w" + Math.round(ph * 12), (g) => bodySide(new Pen(g), PEOPLE[i], { phase: Math.round(ph * 12) / 12, mode: "march", expr: "neutral", seed: PEOPLE[i].seed }), { x, y: 0.11, z: 0.25, su: 0.001 }); }
  groundCoins.forEach((c, i) => { const t0 = 0.2 + i * 0.16, f = lt - t0; c.visible = f > 0; if (f <= 0) return;
    const hole = i % 2 ? [-0.5, -1.1] : [0.55, -1.75]; const x0 = lerp(-1, 1, (i * 0.37) % 1);
    const p = clamp(f / 1.1); c.position.set(lerp(x0, hole[0] + (R() - 0.5) * 0.01, p), lerp(0.3, hole[1] + 0.05, p * p), 0.6); c.rotation.set(f * 6, 0, f * 4); });
  pocket("pk1", T.forgot, -0.5, -1.1, 0.95, 0.6, 0.45 + 0.3 * sm(0, D, lt), sm(tFg - 0.2, tFg + 0.2, lt)); pocket("pk2", T.forgot, 0.55, -1.75, 0.9, 0.6, 0.35 + 0.3 * sm(0, D, lt), sm(tFg, tFg + 0.4, lt));
};
SC[15] = (lt, D) => {
  groundBase(); groundCoins.forEach((c) => (c.visible = false)); cam(0, -2.7 - 0.25 * lt / D, 5.4 - 0.3 * lt / D, 0, -2.8, 0, 46);
  const ts = [wt(15, ["antiga", "accounts"], 0.25), wt(15, ["tarifa", "fees"], 0.5), wt(15, ["consórcio", "consorcio", "plans"], 0.8)];
  const P = [[-0.42, -1.75], [0.45, -2.65], [-0.35, -3.6]];
  T.pockets.forEach((l, i) => { const a = sm(ts[i] - 0.15, ts[i] + 0.2, lt); pocket("pq" + i, l, P[i][0], P[i][1], 1.0 * (0.6 + 0.4 * eob(a)), 0.6, 0.85, a, a); });
};
// 12,13 — regra nº 1
SC[12] = (lt, D) => {
  show("room"); roomDay(1); sets.blanket.visible = true; look.rays = 0.3; look.sun = [sets.sun.position.x, sets.sun.position.y, sets.sun.position.z];
  const up = sm(0.1, 0.45, lt);
  cam(0.4, 1.25, 2.6 - 0.35 * eo(lt / D), 0.4, 1.05, 0, 40);
  walRoom("walRule", "r", { expr: "sly", iq: 1, t: Math.round(lt * 15) / 15, armR: [lerp(0.15, 0.3, up), lerp(0.4, -0.3, up), lerp(0.1, 0.12, up), lerp(0.95, -0.8, up), 0] }, { x: 0.4, y: 0, z: 0.2 });
  OV.rule = { s: eob(sm(0.15, 0.6, lt)), t: lt };
};
SC[13] = (lt, D) => {
  show("room"); roomDay(1); look.rays = 0.3; look.sun = [sets.sun.position.x, sets.sun.position.y, sets.sun.position.z];
  cam(0.4, 1.35, 1.7 - 0.2 * lt / D, 0.4, 1.3, 0, 40);
  walRoom("walRule", "r", { expr: lt > D * 0.5 ? "grin" : "sly", iq: 1, t: Math.round(lt * 15) / 15, armR: [0.3, -0.3, 0.12, -0.8, 0], blink: blink(lt, 1) }, { x: 0.4, y: 0, z: 0.2 });
  OV.rule = { s: 1, t: lt + 3, sub: eob(sm(0.2, 0.6, lt)) };
};
// 14 — push + site
SC[14] = (lt, D) => {
  phoneScene(0, 0, -0.005, 0.27 - 0.01 * lt); roomDay(1); look.cardTint = [1, 1, 1]; const tSite = D * 0.35;
  if (lt < tSite) { const k = eob(sm(0.1, 0.5, lt));
    screenUI("push" + Math.round(k * 20), (g, w) => { g.fillStyle = "#3a4a7a"; g.fillRect(0, 0, w, 1480); txt(g, "9:41", w / 2, 300, 150, "#fff", null, 0, "center", 300);
      g.save(); g.translate(0, (1 - k) * -260); g.fillStyle = "rgba(255,255,255,0.95)"; rr(g, 30, 90, w - 60, 200, 34); g.fill();
      g.fillStyle = "#1f8a5f"; rr(g, 60, 125, 70, 70, 16); g.fill(); txt(g, "$", 95, 160, 50, "#fff", null);
      txt(g, T.push, 160, 145, 38, "#111", null, 0, "left", 800); txt(g, T.pushSub, 160, 205, 27, "#444", null, 0, "left", 600); g.restore(); });
  } else screenUI("site", (g, w) => {
    g.fillStyle = "#1f5fa8"; g.fillRect(0, 60, w, 260); txt(g, T.site, w / 2, 170, 52, "#fff", null); txt(g, T.siteSub, w / 2, 250, 34, "#dce8ff", null, 0, "center", 600);
    txt(g, T.cpf, 80, 460, 36, "#333", null, 0, "left", 700); g.fillStyle = "#fff"; rr(g, 60, 500, w - 120, 110, 18); g.fill(); g.lineWidth = 4; g.strokeStyle = "#9aa"; g.stroke();
    txt(g, "___.___.___-__", w / 2, 556, 46, "#aab", null, 0, "center", 600);
    g.fillStyle = "#1f8a5f"; rr(g, 60, 680, w - 120, 120, 60); g.fill(); txt(g, T.consult, w / 2, 740, 48, "#fff", null);
  });
};
// 16 — montanha de dinheiro com teia, gente passando
SC[16] = (lt, D) => {
  show("pile"); sets.hammock.visible = false; Object.assign(look, { cardTint: [0.72, 0.76, 1.0], gain: [0.95, 0.97, 1.06] }); pL.hemi.intensity = 0.85; pL.key.intensity = 0.9;
  cam(-0.5 + 0.8 * lt / D, 1.6, 7.2 - 0.6 * lt / D, 0, 1.3, 0, 42);
  card("web", "w", (g) => { g.strokeStyle = "rgba(235,240,255,0.85)"; g.lineWidth = 3; g.lineCap = "round";
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 3.14; g.beginPath(); g.moveTo(300, 20); g.lineTo(300 + Math.cos(a) * 280, 20 + Math.sin(a) * 280); g.stroke(); }
    for (let r = 50; r < 290; r += 45) { g.beginPath(); for (let i = 0; i <= 8; i++) { const a = (i / 8) * 3.14; const x = 300 + Math.cos(a) * r, y = 20 + Math.sin(a) * r; i ? g.quadraticCurveTo(300 + Math.cos(a - 0.2) * r * 0.9, 20 + Math.sin(a - 0.2) * r * 0.9, x, y) : g.moveTo(x, y); } g.stroke(); }
    g.fillStyle = INK; g.beginPath(); g.ellipse(390, 190, 16, 20, 0, 0, 7); g.fill(); for (let i = 0; i < 4; i++) { g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.moveTo(390, 190); g.lineTo(360 - i * 4, 165 + i * 14); g.moveTo(390, 190); g.lineTo(420 + i * 4, 165 + i * 14); g.stroke(); }
  }, { cw: 600, ch: 320, k: 1.0, su: 0.0045, anchor: "center", x: 0.3, y: 1.6, z: 0.75, shadow: false });
  for (let i = 0; i < 3; i++) { const dir = i % 2 ? -1 : 1; const x = dir * lerp(-4.5, 4.5, ((lt * 0.28 + i * 0.37) % 1)); const ph = Math.round(((lt * 1.5 + i * 0.3) % 1) * 12) / 12;
    card("ped" + i, "p" + dir + ph, (g) => { const f = () => bodySide(new Pen(g), PEOPLE[i], { phase: ph, mode: "march", expr: "neutral", seed: PEOPLE[i].seed }); dir > 0 ? f() : flipX(g, f); }, { x, y: 0, z: 2.6 + i * 0.15, su: 0.0017 }); }
  OV.big = { s: eob(sm(0.2, 0.6, lt)), text: T.billions, y: 0.3 };
};
// 17 — bancário dormindo na rede, telefone tocando
SC[17] = (lt, D) => {
  show("pile"); sets.hammock.visible = true; Object.assign(look, { cardTint: [1, 0.95, 0.88] }); pL.hemi.intensity = 1.2; pL.hemi.color.set(0xfff0dc); pL.key.intensity = 1.6; pL.key.color.set(0xffe0b0);
  cam(0.5, 2.5, 7.4 - 0.5 * lt / D, 0.4, 2.2, 0, 40);
  const ring = Math.sin(lt * 40) * (lt % 1.0 < 0.6 ? 1 : 0); sets.tel.rotation.z = 0.06 * ring; sets.handset.position.y = 0.86 + Math.abs(ring) * 0.02;
  const z = Math.round(lt * 6) / 6;
  card("banker", "bk" + z, (g) => { bodyFront(new Pen(g), BANKER, { seed: 21, mode: "stand", expr: "sleep", onHead: (p, cx, cy, W, u) => tie(p, cx, cy, W, u), armL: [0.3, -0.2, 0.0, -0.75, 0], armR: [0.3, -0.2, 0.0, -0.75, 0] }); zzz(g, 380, 140, z, 1.3); },
    { x: 0.95, y: 2.9, z: 0.15, rz: Math.PI / 2 - 0.08, ry: 0, su: 0.0016 });
  card("ringfx", "r" + (ring > 0 ? 1 : 0), (g) => { if (ring <= 0) return; for (let i = 0; i < 3; i++) { g.strokeStyle = INK; g.lineWidth = 12; g.beginPath(); g.arc(300, 300, 80 + i * 55, -2.4, -0.7); g.stroke(); } txt(g, T.ring, 300, 120, 70, "#ff6b5b", INK); }, { cw: 600, ch: 400, k: 1, su: 0.0016, anchor: "center", x: 1.0, y: 1.3, z: 2.3, shadow: false });
};
// 18 — noite, digitando CPF, prende a respiração, apareceu
SC[18] = (lt, D) => {
  show("room"); roomNight(); sets.blanket.visible = false; lamp.intensity = 2.2; lamp.position.set(0.9, 1.15, 0.45);
  const tB = wt(18, ["respira", "breath"], 0.55), tA = wt(18, ["apareceu", "there"], 0.85);
  cam(0.9, 1.05, 2.4 - 0.5 * sm(tB, tA, lt), 0.9, 0.9, -0.4, 40); look.cardTint = [0.75, 0.82, 1.05];
  const expr = lt < tB - 0.1 ? "stern" : lt < tA ? "puff" : "shock"; const tt = Math.round(lt * 15) / 15;
  const typing = lt < tB ? Math.round(lt * 8) % 2 : 0;
  walRoom("walNight", "n", { expr, mode: "sit", iq: 1, t: tt, armR: [0.12, 0.25, -0.05, 0.05 + 0.03 * typing, 1], armL: [0.12, 0.25, -0.02, 0.1, 1],
    extra: expr === "puff" ? {} : {}, onHead: expr === "puff" ? (p, cx, cy, W, u) => { p.ell(cx - 30 * u, cy + 24 * u, 12 * u, 10 * u, "#e7a98a", 0); p.ell(cx + 36 * u, cy + 24 * u, 12 * u, 10 * u, "#e7a98a", 0); } : undefined }, { x: 0.9, y: 0, z: -0.05 });
  card("phGlow", "pg", (g) => { g.fillStyle = "#1b1e26"; rr(g, 20, 20, 160, 300, 24); g.fill(); g.lineWidth = 10; g.strokeStyle = INK; g.stroke(); g.fillStyle = "#cfe6ff"; rr(g, 34, 40, 132, 260, 14); g.fill(); },
    { cw: 200, ch: 340, k: 1, su: 0.00045, anchor: "center", x: 0.9, y: 0.52, z: 0.22, rx: -0.3, shadow: false, tint: [1.4, 1.4, 1.5] });
  const f = lt - tA; if (f > 0) { look.flash = f < 0.3 ? 0.5 * (1 - f / 0.3) : 0; OV.burst = { t: f / 0.8, y: 0.47 }; }
};
// 19 — tela: conta de 2015
SC[19] = (lt, D) => {
  phoneScene(0, 0, -0.005, 0.25); roomNight(); look.cardTint = [1, 1, 1];
  const k = sm(0.1, 0.6, lt);
  screenUI("found" + Math.round(k * 10), (g, w) => {
    g.fillStyle = "#1f5fa8"; g.fillRect(0, 60, w, 200); txt(g, T.site, w / 2, 160, 48, "#fff", null);
    g.fillStyle = "#e8f6ee"; rr(g, 40, 320, w - 80, 220, 30); g.fill(); txt(g, "✓", w / 2, 380, 70, "#1f8a5f", null); txt(g, T.found, w / 2, 470, 33, "#1f8a5f", null, 0, "center", 800);
    g.globalAlpha = k; g.fillStyle = "#fff"; rr(g, 40, 600, w - 80, 360, 30); g.fill(); g.lineWidth = 4; g.strokeStyle = "#ccd"; g.stroke();
    txt(g, "2015", w / 2, 720, 140, "#1f5fa8", null); txt(g, T.acct, w / 2, 860, 32, "#444", null, 0, "center", 600); g.globalAlpha = 1;
  });
};
// 20 — R$ 63,00 chuva de moedas
SC[20] = (lt, D) => {
  show("stage"); cycMat.color.set("#f2a93b"); stL.hemi.intensity = 1.25; sets.tower.visible = sets.small.visible = sets.bank.visible = false;
  cam(0, 1.5, 5.2 - 0.3 * lt / D, 0, 1.4, 0, 42); look.bloom = 0.7;
  sets.rain.forEach((c) => { const [a, b, cc, d] = c.userData.r; const f = lt - a * 0.8; c.visible = f > 0; if (!c.visible) return;
    const y = 4.5 - 4.9 * f * f; const yy = Math.max(0.03 + d * 0.15, y); c.position.set((b - 0.5) * 2.4, yy, (cc - 0.5) * 2.5 - 0.5); c.rotation.set(f * (3 + 5 * d), 0, f * 4 * b); if (y < yy) c.rotation.set(0.05, d * 6, 0.05); });
  card("amt", "a", (g) => { txt(g, T.amount, 300, 100, 112, "#fff7d6", INK, 0.14); }, { cw: 600, ch: 200, k: 2.2, su: 0.0026, anchor: "center", x: 0, y: 1.75 + 0.05 * Math.sin(lt * 3), z: 0.3, sx: eob(sm(0, 0.35, lt)) + 0.001, shadow: true });
  look.flash = lt < 0.15 ? 0.6 * (1 - lt / 0.15) : 0;
};
// 21 — cartola e monóculo
SC[21] = (lt, D) => {
  show("stage"); cycMat.color.set("#8e2a35"); sets.rain.forEach((c) => (c.visible = false)); sets.tower.visible = sets.small.visible = sets.bank.visible = false;
  cam(0, 1.3, 3.2 - 0.3 * lt / D, 0, 1.2, 0, 40); look.bloom = 0.7;
  const mono = (p, cx, cy, W, u) => { p.ell(cx + 16 * u, cy, 12 * u, 12 * u, "rgba(220,240,255,0.3)", 3 * u); p.stroke([[cx + 27 * u, cy + 6 * u], [cx + 34 * u, cy + 40 * u], [cx + 24 * u, cy + 80 * u]], 1.6 * u, "#e8c45a"); };
  card("frame", "f", (g) => { g.lineWidth = 50; g.strokeStyle = "#d9a83a"; rr(g, 40, 40, 520, 820, 30); g.stroke(); g.lineWidth = 8; g.strokeStyle = INK; rr(g, 15, 15, 570, 870, 40); g.stroke(); rr(g, 65, 65, 470, 770, 20); g.stroke(); },
    { cw: 600, ch: 900, k: 1.2, su: 0.0032, anchor: "center", x: 0, y: 1.25, z: -0.6, ry: 0, shadow: false });
  walRoom("walRich", "h" + blink(lt), { expr: lt > D * 0.6 ? "smile_closed" : "smile", t: 0, extra: { hat: "tophat", jacket: "#2e2a36", tank: false, buttons: "#e8c45a" }, onHead: mono, blink: blink(lt), armR: [0.25, 0.2, 0.05, 0.45, 1] }, { x: 0, y: 0, z: 0, su: 0.0017 });
  OV.sparkle = lt; OV.big = { s: eob(sm(D * 0.5, D * 0.7, lt)), text: T.inherit, y: 0.78, col: "#f2c14e" };
};
// 22 — Pix voando, ting, placar sobe
SC[22] = (lt, D) => {
  show("stage"); cycMat.color.set("#3a8fd8"); sets.rain.forEach((c) => (c.visible = false)); sets.tower.visible = sets.small.visible = false; sets.bank.visible = true; sets.bank.position.set(-0.6, 0, -0.6); sets.bank.scale.setScalar(0.9);
  cam(0, 1.4, 4.6, 0, 1.0, 0, 42);
  const f = sm(0.25, D * 0.75, lt); const x = lerp(-0.6, 0.45, f), y = lerp(1.1, 0.95, f) + Math.sin(f * Math.PI) * 1.0;
  card("token", "t", (g) => { g.fillStyle = GOLD; g.beginPath(); g.arc(150, 150, 130, 0, 7); g.fill(); g.lineWidth = 14; g.strokeStyle = INK; g.stroke(); LANG === "en" ? txt(g, "$63", 150, 150, 100, INK, null) : (txt(g, "R$", 150, 110, 60, INK, null), txt(g, "63", 150, 185, 84, INK, null)); },
    { cw: 300, ch: 300, k: 1.2, su: 0.0013, anchor: "center", x, y, z: 0.3, rz: -lt * 3 * (1 - f), shadow: true, op: f > 0.99 ? 0 : 1 });
  walRoom("walPix", "p" + (f > 0.99 ? 1 : 0), { expr: f > 0.99 ? "grin" : "smile", iq: 1, t: Math.round(lt * 15) / 15, armR: [0.3, 0.1, 0.35, -0.2, 0] }, { x: 0.6, y: 0, z: 0.2, su: 0.0012 });
  if (f > 0.99) OV.ting = lt - D * 0.75;
};
// 23,24 — pilha minúscula vs torre
SC[23] = (lt, D) => {
  show("stage"); cycMat.color.set("#e9e1cf"); sets.rain.forEach((c) => (c.visible = false)); sets.bank.visible = false; sets.tower.visible = sets.small.visible = true;
  sets.small.position.set(-0.9, 0, 0.6); sets.tower.position.set(0.8, 0, -0.6);
  const up = sm(0.3, D, lt); cam(-0.3, lerp(0.7, 4.2, up), lerp(3.8, 7.5, up), 0, lerp(0.5, 3.5, up), 0, 42);
  walRoom("walTow", "w" + blink(lt), { expr: "nervous", iq: 1, t: Math.round(lt * 15) / 15, look: 1, blink: blink(lt) }, { x: -0.45, y: 0, z: 0.6, su: 0.00085 });
  OV.labels = [{ p: [-0.9, 0.35, 0.6], s: T.cur + "63", c: "#fff" }, { p: [0.8, 6.8, -0.6], s: T.goal, c: "#f2c14e" }];
  OV.big = { s: eob(sm(0.6, 1.0, lt)), text: `${T.left2} ${LANG === "en" ? T.left : ""}`.trim(), pre: LANG === "en" ? "" : T.left, y: 0.33, col: "#ff6b5b" };
};
SC[24] = (lt, D) => {
  show("stage"); cycMat.color.set("#e9e1cf"); sets.tower.visible = sets.small.visible = true; sets.bank.visible = false; sets.rain.forEach((c) => (c.visible = false));
  sets.small.position.set(-0.9, 0, 0.6); sets.tower.position.set(0.8, 0, -0.6);
  cam(-0.3, 4.2, 7.5 + 0.4 * lt, 0, 3.5, 0, 42);
  OV.big = { s: eob(sm(0.0, 0.35, lt)), text: T.days9, y: 0.36, col: "#fff" };
};
// 25 — externa noturna: lixeiras, Wallace espiando, câmera sobe
SC[25] = (lt, D) => {
  show("ext"); Object.assign(look, { cardTint: [0.85, 0.82, 0.92], gain: [0.95, 0.97, 1.07] });
  const up = sm(D * 0.35, D + 0.3, lt);
  cam(1.6 - 0.3 * up, lerp(1.3, 6.5, up), lerp(5.2, 9.5, up), lerp(1.3, 0.6, up), lerp(0.9, 4.5, up), 0, 42);
  walRoom("walPeek", "k" + blink(lt), { expr: "sly", iq: 1, t: Math.round(lt * 15) / 15, facing: 1, look: 1, blink: blink(lt) }, { x: 0.62, y: 0.05, z: 0.7, su: 0.0017, tint: [0.95, 0.9, 0.85] });
  look.fade = sm(D - 0.2, D + 0.4, lt);
  OV.end = sm(D * 0.55, D * 0.75, lt);
};

// ---------------- overlay 2D (placar, textos, legenda) ----------------
let OV = {};
const show = (name) => { for (const k of ["room", "fridge", "mind", "ground", "pile", "stage", "ext"]) sets[k].visible = k === name; phone.visible = false; };
const hudMoney = (t) => { const p = PH[22]; const tA = p.start + (p.end - p.start) * 0.75; return Math.round(63 * sm(tA, tA + 0.6, t)); };
const ol = (s, x, y, size, fill = "#fff", sw = 0.18, align = "center", wgt = 900) => txt(g2d, s, x, y, size * S, fill, INK, sw, align, wgt);
function overlay(t, i, lt) {
  const g = g2d; g.setTransform(1, 0, 0, 1, 0, 0);
  // placar
  const yb = 205 * S, m = hudMoney(t);
  g.fillStyle = "rgba(20,16,30,0.78)"; rr(g, 70 * S, yb - 70 * S, 940 * S, 150 * S, 40 * S); g.fill(); g.lineWidth = 6 * S; g.strokeStyle = "#f2c14e"; g.stroke();
  ol(`${T.day} 1/10`, 110 * S, yb - 6 * S, 62, "#ffffff", 0.14, "left");
  const bx = 470 * S, bw = 500 * S; ol(`${T.money(m)} / ${T.goal}`, bx + bw / 2, yb - 26 * S, 40, m > 0 ? "#7cf0a0" : "#ffffff", 0.16);
  g.fillStyle = "#3a3346"; rr(g, bx, yb + 16 * S, bw, 30 * S, 15 * S); g.fill();
  g.fillStyle = "#7cf0a0"; rr(g, bx, yb + 16 * S, Math.max(30 * S, (bw * m) / 2500), 30 * S, 15 * S); if (m > 0) g.fill();
  if (OV.ting !== undefined && OV.ting < 0.6) { g.globalAlpha = 1 - OV.ting / 0.6; ol("+" + T.cur + "63", bx + bw / 2, yb + 110 * S - OV.ting * 80 * S, 70, "#7cf0a0"); g.globalAlpha = 1; }
  if (OV.rule) { const r = OV.rule; g.save(); g.translate(540 * S, 400 * S); g.scale(r.s, r.s); g.rotate(-0.05);
    g.fillStyle = "#f2c14e"; rr(g, -360 * S, -95 * S, 720 * S, 190 * S, 30 * S); g.fill(); g.lineWidth = 12 * S; g.strokeStyle = INK; g.stroke(); txt(g, T.rule, 0, 0, 120 * S, INK, null); g.restore();
    if (r.sub) { g.save(); g.translate(540 * S, 1450 * S); g.scale(r.sub, r.sub); T.rule2.split("\n").forEach((l, k) => txt(g, l, 0, (k - 0.5) * 105 * S, 92 * S, "#fff", INK, 0.18)); g.restore(); } }
  if (OV.big && OV.big.s > 0.001) { const b = OV.big; g.save(); g.translate(540 * S, H * b.y); g.scale(b.s, b.s); if (b.pre) txt(g, b.pre, 0, -110 * S, 80 * S, "#fff", INK, 0.18); txt(g, b.text, 0, 0, 130 * S, b.col || "#fff", INK, 0.16); g.restore(); }
  if (OV.burst && OV.burst.t < 1.2) burst(g, 540 * S, H * OV.burst.y, OV.burst.t, "#fff3b0", 16, 150 * S, 520 * S);
  if (OV.sparkle !== undefined) for (let k = 0; k < 14; k++) { const a = (k * 2.4 + OV.sparkle * 0.5) % 6.28, r = (250 + 120 * Math.sin(k * 3.1)) * S, s = (0.5 + 0.5 * Math.sin(OV.sparkle * 6 + k)) * 26 * S;
    const x = 540 * S + Math.cos(a) * r * 1.3, y = 1000 * S + Math.sin(a) * r * 1.6; g.fillStyle = "#fff6c8"; g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s * 0.25, y - s * 0.25); g.lineTo(x + s, y); g.lineTo(x + s * 0.25, y + s * 0.25); g.lineTo(x, y + s); g.lineTo(x - s * 0.25, y + s * 0.25); g.lineTo(x - s, y); g.lineTo(x - s * 0.25, y - s * 0.25); g.fill(); }
  if (OV.labels) for (const L of OV.labels) { const v = new THREE.Vector3(...L.p).project(camera); if (v.z < 1 && Math.abs(v.x) < 1.2) ol(L.s, (v.x * 0.5 + 0.5) * W, (1 - (v.y * 0.5 + 0.5)) * H - 50 * S, 70, L.c); }
  if (OV.end > 0) { g.globalAlpha = OV.end; { font(g, 58 * S); const k = Math.min(1, 940 * S / g.measureText(T.tomorrow).width); ol(T.tomorrow, 540 * S, 1480 * S, 58 * k, "#f2c14e", 0.2); }; g.globalAlpha = 1; }
  if (SUBS) { const p = PH[i]; const ws = p.words; let k = 0; for (let j = 0; j < ws.length; j++) if (t >= ws[j].t) k = j;
    const words = p.text.split(/\s+/); const s0 = Math.floor(k / 3) * 3; const chunk = words.slice(s0, s0 + 3);
    font(g, 78 * S); let tw = chunk.map((w) => g.measureText(w + " ").width); let x = 540 * S - tw.reduce((a, b) => a + b, 0) / 2;
    chunk.forEach((w, j) => { txt(g, w.toUpperCase(), x + tw[j] / 2, 1330 * S, 78 * S, s0 + j === k ? "#f2c14e" : "#fff", INK, 0.2); x += tw[j]; }); }
}

// ---------------- frame ----------------
export function frame(f) {
  const t = f / FPS; let i = 0; for (let j = 0; j < PH.length; j++) if (t >= (j ? PH[j].start - 0.12 : 0)) i = j;
  const st = i ? PH[i].start - 0.12 : 0, en = i < PH.length - 1 ? PH[i + 1].start - 0.12 : TIM.duration;
  Object.assign(look, JSON.parse(JSON.stringify(BASE))); OV = {}; cardsBegin();
  sets.moon.visible = true; sets.bank.scale.setScalar(1);
  pL.hemi.color.set(0x6d86c8); pL.key.color.set(0x9fb6ff);
  SC[i](t - st, en - st, t);
  cardsEnd(); render(); overlay(t, i, t - st);
  return i;
}
export const phraseAt = (i, k = 0.5) => { const st = PH[i].start - (i ? 0.12 : 0), en = i < PH.length - 1 ? PH[i + 1].start - 0.12 : TIM.duration; return Math.round((st + (en - st) * k) * FPS); };
