// Wallace (série "Wallace QI 400"): cabeça de feijão, pele morena, regata clara, bermuda azul, chinelo, boné vermelho pra trás.
import { Pen, bodyFront, bodySide, INK, mix } from "./toonbase.js";
export const WAL = { jacket: "#efece2", tank: true, pants: "#2f63b4", shorts: 0.5, boots: "#2fa7d8", hat: "cap", cap: "#d8342c", capBack: true, skin: "#c99067", seed: 4 };
// QI 400: óculos + brilho saindo da cabeça. glowT = tempo (anima os raios), iq = 0..1
export const iqHead = (iq, glowT = 0) => (p, cx, cy, W, u) => {
  if (iq <= 0) return;
  const g = p.g, ey = cy, ex = 13 * u;
  // óculos redondos
  g.save(); g.globalAlpha = Math.min(1, iq * 1.5);
  for (const s of [-1, 1]) { p.ell(cx + s * ex + 3 * u, ey, 10 * u, 9 * u, "rgba(200,235,255,0.25)", 2.6 * u); }
  p.stroke([[cx - ex + 13 * u, ey - 2 * u], [cx + ex - 7 * u, ey - 2 * u]], 2.4 * u);
  p.stroke([[cx - ex - 7 * u, ey - 3 * u], [cx - 48 * u, ey - 8 * u]], 2.4 * u);
  p.stroke([[cx + ex + 13 * u, ey - 3 * u], [cx + 48 * u, ey - 8 * u]], 2.4 * u);
  // reflexo
  for (const s of [-1, 1]) p.stroke([[cx + s * ex - 2 * u, ey - 5 * u], [cx + s * ex + 2 * u, ey - 7 * u]], 1.6 * u, "#ffffff");
  g.restore();
  // brilho: raios saindo do topo da cabeça
  g.save(); g.globalCompositeOperation = "lighter";
  const top = cy - 62 * u;
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + (i - 4) * 0.28 + 0.05 * Math.sin(glowT * 3 + i);
    const r0 = 10 * u, r1 = (38 + 14 * Math.sin(glowT * 5 + i * 1.7)) * u * iq;
    g.strokeStyle = `rgba(255,214,90,${0.55 * iq})`; g.lineWidth = 3.2 * u; g.lineCap = "round";
    g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, top + Math.sin(a) * r0 + 14 * u); g.lineTo(cx + Math.cos(a) * (r0 + r1), top + Math.sin(a) * (r0 + r1) + 14 * u); g.stroke();
  }
  const gr = g.createRadialGradient(cx, top + 10 * u, 0, cx, top + 10 * u, 60 * u * iq + 1);
  gr.addColorStop(0, `rgba(255,220,120,${0.3 * iq})`); gr.addColorStop(1, "rgba(255,240,170,0)");
  g.fillStyle = gr; g.beginPath(); g.arc(cx, top + 10 * u, 60 * u * iq + 1, 0, 7); g.fill();
  g.restore();
};
// desenha o Wallace de frente num contexto 600x1000 (Card)
export const drawWal = (g, o = {}) => {
  const p = new Pen(g); p.ol = 12;
  const { iq = 0, t = 0, extra = {}, onHead, ...rest } = o;
  const oh = iq > 0 || onHead ? (pp, cx, cy, W, u, H) => { if (onHead) onHead(pp, cx, cy, W, u, H); iqHead(iq, t)(pp, cx, cy, W, u); } : undefined;
  bodyFront(p, { ...WAL, ...extra }, { seed: WAL.seed, mode: "stand", ...rest, onHead: oh });
};
export const drawWalSide = (g, o = {}) => { const p = new Pen(g); bodySide(p, WAL, { seed: WAL.seed, mode: "stand", ...o }); };
