// Lean toon renderer: colour (MSAA) + normal/depth pass -> ink, background DOF, bloom + god rays, grade, vignette.
// Renders natively at the canvas size (1080x1920 for the final) so nothing is upscaled.
import * as THREE from "./three.module.js";

export const W = +(new URLSearchParams(location.search).get("w") || 1080);
export const H = Math.round((W * 16) / 9);
export const S = W / 1080; // pixel-size scale

export const canvas = document.createElement("canvas");
canvas.width = W; canvas.height = H;
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

export const out2d = document.createElement("canvas");
out2d.width = W; out2d.height = H;
document.body.appendChild(out2d);
export const g2d = out2d.getContext("2d");

export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(40, W / H, 0.05, 900);

// ---------- toon materials ----------
const grad = (() => {
  const d = new Uint8Array([90, 90, 90, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 2, 1, THREE.RedFormat);
  t.needsUpdate = true; t.minFilter = t.magFilter = THREE.NearestFilter; return t;
})();
export const toon = (color, opts = {}) => {
  const m = new THREE.MeshToonMaterial({ color: new THREE.Color(color), gradientMap: grad, ...opts });
  return m;
};
export const glow = (color, k = 2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: false, fog: false });

// ---------- painted textures ----------
export const ctex = (w, h, draw, rep = [1, 1]) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d"); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]);
  t.anisotropy = 8; return t;
};
export const rng = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

// ---------- geometry helpers ----------
export const box = (w, h, d, mat, x = 0, y = 0, z = 0, parent = scene) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
};
export const cyl = (r0, r1, h, mat, x = 0, y = 0, z = 0, parent = scene, seg = 24) => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
};
export const sph = (r, mat, x = 0, y = 0, z = 0, parent = scene, seg = 24) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg / 2)), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
};
export const plane = (w, h, mat, parent = scene) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.receiveShadow = true; parent.add(m); return m; };

// ---------- cards (2D drawings on camera-facing planes) ----------
const CARD_VS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const cardMat = (tex) => new THREE.ShaderMaterial({
  uniforms: { map: { value: tex }, tint: { value: new THREE.Vector3(1, 1, 1) }, op: { value: 1 } },
  vertexShader: CARD_VS,
  fragmentShader: `uniform sampler2D map; uniform vec3 tint; uniform float op; varying vec2 vUv;
    void main(){ vec4 c=texture2D(map,vUv); if(c.a<0.04) discard; gl_FragColor=vec4(c.rgb*tint, c.a*op); }`,
  transparent: true, depthWrite: true,
});
const cardMask = (tex) => new THREE.ShaderMaterial({
  uniforms: { map: { value: tex } },
  vertexShader: `varying vec2 vUv; varying float vD; void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying float vD; void main(){ if(texture2D(map,vUv).a<0.5) discard; gl_FragColor=vec4(0.5,0.5,0.,vD/900.); }`,
});

export class Card {
  // design canvas cw x ch units, k = pixels per unit; height in metres = ch*su; anchor: "sole" (bottom at 0.975*ch) or "center"
  constructor(cw, ch, k, su, anchor = "sole") {
    this.cw = cw; this.ch = ch; this.k = k; this.su = su;
    this.c = document.createElement("canvas"); this.c.width = Math.round(cw * k); this.c.height = Math.round(ch * k);
    this.g = this.c.getContext("2d");
    this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    this.tex.minFilter = THREE.LinearMipmapLinearFilter; this.tex.generateMipmaps = true;
    const geo = new THREE.PlaneGeometry(cw * su, ch * su);
    if (anchor === "sole") geo.translate(0, ch * su * 0.5 - 0.025 * ch * su, 0);
    this.mat = cardMat(this.tex); this.mask = cardMask(this.tex);
    this.mesh = new THREE.Mesh(geo, this.mat); this.mesh.userData.card = this; this.mesh.renderOrder = 2;
    this.mesh.castShadow = false;
    this.shadow = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ visible: false }));
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: this.tex, alphaTest: 0.5 });
    this.key = null; this.used = false;
    scene.add(this.mesh);
  }
  draw(key, fn) {
    if (key !== this.key) {
      this.key = key; const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.c.width, this.c.height);
      g.setTransform(this.k, 0, 0, this.k, 0, 0); g.lineCap = "round"; g.lineJoin = "round"; fn(g); this.tex.needsUpdate = true;
    }
  }
}
// pooled cards per frame: request(id, ...) reuses the same card for the same id
const pool = new Map();
export const cardsBegin = () => { for (const c of pool.values()) { c.used = false; } };
export const cardGet = (id, cw, ch, k, su, anchor) => {
  let c = pool.get(id);
  if (!c) { c = new Card(cw, ch, k, su, anchor); pool.set(id, c); }
  c.used = true; return c;
};
export const cardsEnd = () => { for (const c of pool.values()) c.mesh.visible = c.used; };
export const allCards = () => pool.values();

// ---------- render targets & post ----------
const rtColor = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
const rtND = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 0 });
const hw = Math.round(W / 4), hh = Math.round(H / 4);
const rtB1 = new THREE.WebGLRenderTarget(hw, hh, { type: THREE.HalfFloatType });
const rtB2 = new THREE.WebGLRenderTarget(hw, hh, { type: THREE.HalfFloatType });
const rtDof = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });

const fsGeo = new THREE.BufferGeometry();
fsGeo.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
fsGeo.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const fsScene = new THREE.Scene(); const fsMesh = new THREE.Mesh(fsGeo); fsMesh.frustumCulled = false; fsScene.add(fsMesh);
const FSVS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const pass = (mat, target) => { fsMesh.material = mat; renderer.setRenderTarget(target); renderer.render(fsScene, fsCam); };

const ndMat = new THREE.ShaderMaterial({
  vertexShader: `varying vec3 vN; varying float vD; void main(){ vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `varying vec3 vN; varying float vD; void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; gl_FragColor=vec4(n.xy*0.5+0.5, 1., vD/900.); }`,
  side: THREE.DoubleSide,
});

// DOF: blur only depth behind the focus
const dofMat = new THREE.ShaderMaterial({
  uniforms: { tC: { value: null }, tND: { value: null }, focus: { value: 3 }, maxR: { value: 0 }, px: { value: new THREE.Vector2(1 / W, 1 / H) } },
  vertexShader: FSVS,
  fragmentShader: `uniform sampler2D tC,tND; uniform float focus,maxR; uniform vec2 px; varying vec2 vUv;
  float coc(float d){ return clamp((d-focus*1.35)/(focus*1.6),0.,1.); }
  void main(){
    vec4 c0=texture2D(tC,vUv); float d0=texture2D(tND,vUv).a*900.; float k0=coc(d0);
    if(maxR<0.5||k0<0.02){ gl_FragColor=c0; return; }
    vec3 acc=c0.rgb; float wsum=1.;
    for(int i=0;i<40;i++){
      float fi=float(i); float a=fi*2.39996; float r=sqrt((fi+0.5)/40.)*maxR*k0;
      vec2 uv=vUv+vec2(cos(a),sin(a))*r*px;
      float ks=coc(texture2D(tND,uv).a*900.);
      float w=smoothstep(0.,0.25,ks);
      acc+=texture2D(tC,uv).rgb*w; wsum+=w;
    }
    gl_FragColor=vec4(acc/wsum,1.);
  }`,
});
const brightMat = new THREE.ShaderMaterial({
  uniforms: { tC: { value: null }, px: { value: new THREE.Vector2(1 / W, 1 / H) } }, vertexShader: FSVS,
  fragmentShader: `uniform sampler2D tC; uniform vec2 px; varying vec2 vUv; void main(){ vec3 s=vec3(0.);
    for(int x=-1;x<=2;x++) for(int y=-1;y<=2;y++) s+=max(texture2D(tC,vUv+vec2(float(x),float(y))*px).rgb-vec3(1.),0.);
    gl_FragColor=vec4(s/16.,1.); }`,
});
const blurMat = new THREE.ShaderMaterial({
  uniforms: { t: { value: null }, dir: { value: new THREE.Vector2() } }, vertexShader: FSVS,
  fragmentShader: `uniform sampler2D t; uniform vec2 dir; varying vec2 vUv; void main(){
    vec3 s=texture2D(t,vUv).rgb*0.2270270270;
    s+=(texture2D(t,vUv+dir*1.3846153846).rgb+texture2D(t,vUv-dir*1.3846153846).rgb)*0.3162162162;
    s+=(texture2D(t,vUv+dir*3.2307692308).rgb+texture2D(t,vUv-dir*3.2307692308).rgb)*0.0702702703;
    gl_FragColor=vec4(s,1.); }`,
});
const raysMat = new THREE.ShaderMaterial({
  uniforms: { t: { value: null }, sun: { value: new THREE.Vector2(0.5, 0.8) } }, vertexShader: FSVS,
  fragmentShader: `uniform sampler2D t; uniform vec2 sun; varying vec2 vUv; void main(){
    vec2 d=(sun-vUv)/32.; vec2 uv=vUv; vec3 s=vec3(0.); float w=1.;
    for(int i=0;i<32;i++){ s+=texture2D(t,uv).rgb*w; w*=0.955; uv+=d; }
    gl_FragColor=vec4(s/14.,1.); }`,
});
const rtRays = new THREE.WebGLRenderTarget(hw, hh, { type: THREE.HalfFloatType });

export const look = {
  gain: [1, 1, 1], lift: [0, 0, 0], gamma: 1, sat: 0.92, bloom: 0.55, rays: 0, rayCol: [1, 0.85, 0.6], sun: null,
  vig: 0.5, grain: 0.012, ink: 1, flash: 0, fade: 0, dof: 0, focus: 3, inkCol: [0.02, 0.016, 0.03],
};
const finalMat = new THREE.ShaderMaterial({
  uniforms: {
    tC: { value: null }, tND: { value: null }, tB: { value: null }, tR: { value: null },
    px: { value: new THREE.Vector2(1 / W, 1 / H) }, inkR: { value: 2.6 * S }, ink: { value: 1 }, inkCol: { value: new THREE.Vector3() },
    gain: { value: new THREE.Vector3(1, 1, 1) }, lift: { value: new THREE.Vector3() }, gamma: { value: 1 }, sat: { value: 1 },
    bloom: { value: 0.5 }, rays: { value: 0 }, rayCol: { value: new THREE.Vector3(1, 1, 1) }, vig: { value: 0.5 }, grain: { value: 0.01 },
    seed: { value: 0 }, flash: { value: 0 }, fade: { value: 0 }, aspect: { value: W / H },
  },
  vertexShader: FSVS,
  fragmentShader: `uniform sampler2D tC,tND,tB,tR; uniform vec2 px; uniform float inkR,ink,gamma,sat,bloom,rays,vig,grain,seed,flash,fade,aspect;
  uniform vec3 inkCol,gain,lift,rayCol; varying vec2 vUv;
  float h12(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7))+seed)*43758.5453); }
  vec3 toSRGB(vec3 c){ c=max(c,0.); return mix(c*12.92, 1.055*pow(c,vec3(1./2.4))-0.055, step(0.0031308,c)); }
  void main(){
    vec3 c=texture2D(tC,vUv).rgb;
    vec4 n0=texture2D(tND,vUv); float d0=n0.a*900.;
    // ink: near side of depth jumps + normal creases, world pixels only (cards carry their own ink)
    float e=0.;
    if(n0.b>0.5){
      vec3 nn0=vec3(n0.xy*2.-1.,0.); nn0.z=sqrt(max(0.,1.-dot(nn0.xy,nn0.xy)));
      for(int i=0;i<8;i++){
        float a=float(i)*0.785398; vec2 o=vec2(cos(a),sin(a))*inkR*px;
        vec4 n1=texture2D(tND,vUv+o); float d1=n1.a*900.;
        if(n1.b<0.5) continue;
        float far=smoothstep(0.035,0.07,(d1-d0)/max(d0,0.01));
        vec3 nn1=vec3(n1.xy*2.-1.,0.); nn1.z=sqrt(max(0.,1.-dot(nn1.xy,nn1.xy)));
        float cr=smoothstep(0.82,0.6,dot(nn0,nn1))*step(abs(d1-d0),0.08*d0);
        e=max(e,max(far,cr*0.85));
      }
      e*=1.-smoothstep(140.,520.,d0);
    }
    vec3 b=texture2D(tB,vUv).rgb; vec3 r=texture2D(tR,vUv).rgb;
    c+=b*bloom+r*rays*rayCol;
    c=c/(1.+max(c-vec3(0.82),0.)*0.9);
    c=mix(c,inkCol,e*ink);
    float l=dot(c,vec3(0.2126,0.7152,0.0722)); c=mix(vec3(l),c,sat);
    c=c*gain+lift*(1.-c);
    c=pow(max(c,0.),vec3(1./gamma));
    vec2 q=(vUv-0.5)*vec2(aspect,1.); float v=smoothstep(0.25,0.95,length(q)*1.25); c*=1.-vig*v;
    c=mix(c,vec3(1.),flash); c=mix(c,vec3(0.),fade);
    vec3 o=toSRGB(c);
    o+=(h12(gl_FragCoord.xy)-0.5)*grain;
    gl_FragColor=vec4(o,1.);
  }`,
});

export const ndHidden = new Set(); // objects hidden in the ND pass (sky, glows that should not ink, particles)
export function render() {
  // 1. colour
  renderer.setRenderTarget(rtColor); renderer.setClearColor(scene.userData.clear ?? 0x000000, 1); renderer.clear();
  renderer.render(scene, camera);
  // 2. normal+depth with material swaps
  const swaps = [];
  const bg = scene.background, fog = scene.fog; scene.background = null; scene.fog = null;
  scene.traverseVisible((o) => {
    if (!o.isMesh && !o.isPoints && !o.isSprite) return;
    if (ndHidden.has(o) || o.userData.noND) { swaps.push([o, o.material, "hide"]); o.visible = false; return; }
    const card = o.userData.card;
    swaps.push([o, o.material]); o.material = card ? card.mask : ndMat;
  });
  const sm = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
  renderer.setRenderTarget(rtND); renderer.setClearColor(new THREE.Color(0.5, 0.5, 1), 1); renderer.setClearAlpha(1); renderer.clear();
  renderer.render(scene, camera);
  renderer.shadowMap.autoUpdate = sm;
  for (const [o, m, h] of swaps) { o.material = m; if (h) o.visible = true; }
  scene.background = bg; scene.fog = fog;
  // 3. DOF
  dofMat.uniforms.tC.value = rtColor.texture; dofMat.uniforms.tND.value = rtND.texture;
  dofMat.uniforms.focus.value = look.focus; dofMat.uniforms.maxR.value = look.dof * S;
  pass(dofMat, rtDof);
  // 4. bloom + rays
  brightMat.uniforms.tC.value = rtDof.texture; brightMat.uniforms.px.value.set(1 / W, 1 / H); pass(brightMat, rtB1);
  for (let i = 0; i < 2; i++) {
    blurMat.uniforms.t.value = rtB1.texture; blurMat.uniforms.dir.value.set((1.5 + i) / hw, 0); pass(blurMat, rtB2);
    blurMat.uniforms.t.value = rtB2.texture; blurMat.uniforms.dir.value.set(0, (1.5 + i) / hh); pass(blurMat, rtB1);
  }
  if (look.rays > 0 && look.sun) {
    const p = new THREE.Vector3(...look.sun).project(camera);
    raysMat.uniforms.sun.value.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5); raysMat.uniforms.t.value = rtB1.texture; pass(raysMat, rtRays);
  } else { renderer.setRenderTarget(rtRays); renderer.setClearColor(0x000000, 1); renderer.clear(); }
  // 5. final
  const U = finalMat.uniforms;
  U.tC.value = rtDof.texture; U.tND.value = rtND.texture; U.tB.value = rtB1.texture; U.tR.value = rtRays.texture;
  U.gain.value.set(...look.gain); U.lift.value.set(...look.lift); U.gamma.value = look.gamma; U.sat.value = look.sat;
  U.bloom.value = look.bloom; U.rays.value = look.rays; U.rayCol.value.set(...look.rayCol); U.vig.value = look.vig;
  U.grain.value = look.grain; U.seed.value = Math.random() * 100; U.flash.value = look.flash; U.fade.value = look.fade;
  U.ink.value = look.ink; U.inkCol.value.set(...look.inkCol);
  pass(finalMat, null);
  renderer.setRenderTarget(null);
  g2d.setTransform(1, 0, 0, 1, 0, 0); g2d.drawImage(canvas, 0, 0);
}
