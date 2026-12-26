// The 3D stage behind the website: your stand, a phone, and still water that reacts to everything.
import * as THREE from "three";
import whiteFace from "./stand-white.webp";
import blackFace from "./stand-black.webp";
import * as S from "./shaders.js";

const FOV = 28;
const RAD = Math.PI / 180;
const SIM_AREA = 20;
const SCREEN_W = 390;
const SCREEN_H = 844;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
// A curve from a to b that starts at speed va and ends at speed vb, over a stretch of length d
const glide = (a, b, va, vb, d, t) => (1 + 2 * t) * (1 - t) ** 2 * a + t * (1 - t) ** 2 * va * d + t * t * (3 - 2 * t) * b + t * t * (t - 1) * vb * d;

/* ---------- models ---------- */

// The stand is one bent sheet: up the leaning front, round the bend, then back along the foot
function standGeometry() {
  const W = 2, H = 2.1, FOOT = 1.12, R = 0.15, T = 0.052, LEAN = 13 * RAD, CORNER = 0.16;
  const turn = Math.PI / 2 + LEAN;
  const bend = turn * R;
  const front = H - 0.1;
  const total = front + bend + FOOT;
  const path = (s) => { // s runs from the top edge down; gives [y, z, angle]
    const up = [Math.cos(LEAN), -Math.sin(LEAN)];
    const cy = R + T / 2;
    // bottom of the straight front, worked out from the bend centre
    const nx = [Math.sin(LEAN), Math.cos(LEAN)];
    const by = cy + nx[0] * R, bz = nx[1] * R;
    if (s <= front) return [by + up[0] * (front - s), bz + up[1] * (front - s), 0];
    if (s <= front + bend) {
      const a = (s - front) / R;
      const th = Math.atan2(nx[0], nx[1]) - a;
      return [cy + Math.sin(th) * R, Math.cos(th) * R, a];
    }
    return [cy - R, -(s - front - bend), turn];
  };
  const normal = (a) => { const th = LEAN - a; return [Math.sin(th), Math.cos(th)]; };
  const rows = [];
  for (let i = 0; i <= 10; i++) rows.push(CORNER * (1 - Math.cos((i / 10) * Math.PI / 2)));
  for (let i = 1; i <= 4; i++) rows.push(mix(CORNER, front, i / 4));
  for (let i = 1; i <= 14; i++) rows.push(front + (bend * i) / 14);
  rows.push(mix(front + bend, total - CORNER, 0.5));
  for (let i = 10; i >= 0; i--) rows.push(total - CORNER * (1 - Math.cos((i / 10) * Math.PI / 2)));
  const half = (s) => {
    const d = Math.min(s, total - s);
    return d >= CORNER ? W / 2 : W / 2 - CORNER + Math.sqrt(Math.max(0, CORNER * CORNER - (CORNER - d) ** 2));
  };
  const pos = [], nor = [], uv = [], index = [], groups = [];
  const sheet = (side) => {
    const base = pos.length / 3, start = index.length;
    rows.forEach((s) => {
      const [y, z, a] = path(s), n = normal(a), w = half(s);
      for (const x of [-w, w]) {
        pos.push(x, y + n[0] * side * T / 2, z + n[1] * side * T / 2);
        nor.push(0, n[0] * side, n[1] * side);
        uv.push(x / W + 0.5, 1 - s / H);
      }
    });
    for (let i = 0; i < rows.length - 1; i++) {
      const a = base + i * 2;
      side > 0 ? index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) : index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    groups.push([start, index.length - start, side > 0 ? 0 : 1]);
  };
  sheet(1);
  sheet(-1);
  // rounded rim all the way round
  const loop = [...rows.map((s) => [1, s]), ...[...rows].reverse().map((s) => [-1, s])];
  const start = index.length, base = pos.length / 3, STEPS = 6;
  loop.forEach(([side, s], i) => {
    const w = half(s) * side;
    const [y, z, a] = path(s), n = normal(a);
    const nxt = loop[(i + 1) % loop.length], prv = loop[(i - 1 + loop.length) % loop.length];
    // outward direction in the plane of the sheet: x and along-s
    let tx = half(nxt[1]) * nxt[0] - half(prv[1]) * prv[0], ts = nxt[1] - prv[1];
    const len = Math.hypot(tx, ts) || 1;
    const ox = ts / len, os = -tx / len;
    const down = [-n[1], n[0]]; // direction of increasing s in (y,z)
    for (let k = 0; k <= STEPS; k++) {
      const th = -Math.PI / 2 + (Math.PI * k) / STEPS, c = Math.cos(th), q = Math.sin(th);
      const N = [ox * c, n[0] * q + down[0] * os * c, n[1] * q + down[1] * os * c];
      pos.push(w + ox * c * T * 0.32, y + n[0] * q * T / 2 + down[0] * os * c * T * 0.32, z + n[1] * q * T / 2 + down[1] * os * c * T * 0.32);
      nor.push(...N);
      uv.push(0, 0);
    }
  });
  const ring = STEPS + 1;
  for (let i = 0; i < loop.length; i++) {
    const a = base + i * ring, b = base + ((i + 1) % loop.length) * ring;
    for (let k = 0; k < STEPS; k++) index.push(a + k, b + k, a + k + 1, a + k + 1, b + k, b + k + 1);
  }
  groups.push([start, index.length - start, 1]);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  groups.forEach(([a, b, m]) => g.addGroup(a, b, m));
  g.translate(0, 0, 0.35);
  return g;
}

function roundedRect(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
  s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}

function starShape() {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.5 : 1;
    s[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  return s;
}

// A small photo studio that only the reflections see
function studio(renderer) {
  const scene = new THREE.Scene();
  const add = (color, power, w, h, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    scene.add(m);
  };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: "varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
    fragmentShader: "varying vec3 p; void main(){ float y = normalize(p).y; vec3 c = mix(vec3(.17,.42,.44), vec3(.78,.88,.88), smoothstep(-.35,.25,y)); gl_FragColor = vec4(mix(c, vec3(.62,.78,.8), smoothstep(.3,1.,y)),1.); }",
  }));
  scene.add(dome);
  add("#ffffff", 5, 9, 5, -5, 9, 5);
  add("#ffffff", 3.2, 3, 12, 11, 3, 3);
  add("#dffaf6", 2.2, 3, 10, -12, 2, 2);
  add("#ffffff", 1.4, 16, 5, 0, 5, 13);
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(scene, 0.03).texture;
  pm.dispose();
  return env;
}

/* ---------- poses ----------
   Stops along the page: 0 hero, 1 phone arrives, 2 tap, 3 rating, 4 under water, 5 pricing, 6 the end.
   Stand: x is a share of the visible half width, z is depth, ry is turn.
   Phone: x and y are shares of the half screen, h is its height as a share of the screen. */
const WIDE = {
  stand: [
    { x: 0.24, z: 0, ry: -0.42 }, { x: 0.36, z: 0, ry: -0.3 }, { x: 0.36, z: 0.05, ry: -0.24 }, { x: 0.9, z: -3.6, ry: -0.75 },
    { x: 1.7, z: -4.4, ry: -1 }, { x: 2.3, z: -3, ry: -0.8 }, { x: -0.13, z: -3.8, ry: 0.34 },
  ],
  phone: [
    { x: 1.65, y: -0.3, h: 0.86, rx: 0.1, ry: -0.9, rz: -0.3 }, { x: 0.82, y: -0.3, h: 0.7, rx: 0.04, ry: -0.5, rz: -0.2 }, { x: 0.6, y: -0.17, h: 0.72, rx: 0, ry: -0.3, rz: -0.1 },
    { x: 0.4, y: -0.045, h: 0.84, rx: 0, ry: -0.1, rz: 0 }, { x: -0.42, y: -0.045, h: 0.84, rx: 0, ry: 0.12, rz: 0 }, { x: -1.7, y: 0.1, h: 0.84, rx: 0, ry: 0.9, rz: 0.2 }, { x: -1.9, y: 0.1, h: 0.84, rx: 0, ry: 0.9, rz: 0.2 },
  ],
  look: [1.12, 1.12, 1.12, 1.05, 1.05, 1.0, 1.5],
};
const TALL = {
  stand: [
    { x: 0, z: -2.2, ry: -0.4 }, { x: -0.2, z: -1.8, ry: -0.3 }, { x: -0.18, z: -1.8, ry: -0.24 }, { x: 2.4, z: -5, ry: -0.9 },
    { x: 2.8, z: -5, ry: -1 }, { x: 2.8, z: -3, ry: -0.8 }, { x: -0.2, z: -4, ry: 0.36 },
  ],
  phone: [
    { x: 2.6, y: -0.3, h: 0.62, rx: 0.1, ry: -0.9, rz: -0.3 }, { x: 0.66, y: -0.34, h: 0.5, rx: 0.02, ry: -0.42, rz: -0.12 }, { x: 0.36, y: -0.32, h: 0.52, rx: 0, ry: -0.24, rz: -0.05 },
    { x: 0, y: -0.345, h: 0.62, rx: 0, ry: 0, rz: 0 }, { x: 0, y: -0.345, h: 0.62, rx: 0, ry: 0, rz: 0 }, { x: -2.8, y: -0.2, h: 0.68, rx: 0, ry: 0.9, rz: 0.2 }, { x: -3, y: -0.2, h: 0.68, rx: 0, ry: 0.9, rz: 0.2 },
  ],
  look: [-0.35, 1.1, 1.1, 0.9, 0.9, 1.0, 1.15],
};
const at = (list, s) => {
  const i = Math.min(list.length - 2, Math.floor(s)), t = ease(clamp(s - i));
  const a = list[i], b = list[i + 1];
  if (typeof a === "number") return mix(a, b, t);
  return Object.fromEntries(Object.keys(a).map((k) => [k, mix(a[k], b[k], t)]));
};

/* ---------- the stage ---------- */

export function createStage(canvas, { calm, frame, onScreen, visible, onLost }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the last shader does the colour conversion
  renderer.autoClear = false;
  renderer.setClearColor(0x000000, 0); // see-through, so the water shows behind things once you are under it
  const small = window.matchMedia("(max-width: 760px), (pointer: coarse)").matches;
  const dpr = Math.min(window.devicePixelRatio || 1, small ? 1.75 : 2);
  const MOST = small ? 1.8e6 : 6e6; // the most pixels worth drawing, so a huge screen doesn't slow everything down
  let quality = 1;

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);
  const mirrorCam = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);
  const scene = new THREE.Scene();
  scene.environment = studio(renderer);
  const key = new THREE.DirectionalLight("#ffffff", 0.62);
  key.position.set(-3, 6, 5);
  scene.add(key);
  // the phone is drawn last, on top, because on small screens it hangs lower than the water
  const phoneScene = new THREE.Scene();
  phoneScene.environment = scene.environment;
  phoneScene.add(key.clone());

  const time = { value: 0 };
  const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), new THREE.ShaderMaterial({ vertexShader: S.skyVert, fragmentShader: S.skyFrag, uniforms: { uTime: time }, side: THREE.BackSide, depthWrite: false }));
  skyMesh.renderOrder = 10; // after the water and stands, so the hidden part of the sky is never worked out
  skyMesh.frustumCulled = false;
  scene.add(skyMesh);

  /* water */
  const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
  const SIM = small ? 256 : 400;
  let simA = rt(SIM, SIM), simB = rt(SIM, SIM);
  const centre = new THREE.Vector2(0, -2);
  const drops = Array.from({ length: 10 }, () => new THREE.Vector4());
  const queue = [];
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const quadScene = new THREE.Scene().add(quad);
  const quadCam = new THREE.Camera();
  const pass = (material, target) => { quad.material = material; renderer.setRenderTarget(target); renderer.render(quadScene, quadCam); };
  const shader = (fragmentShader, uniforms, o = {}) => new THREE.ShaderMaterial({ vertexShader: S.quadVert, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...o });
  const simMat = shader(S.simFrag, { uPrev: { value: null }, uTexel: { value: new THREE.Vector2(1 / SIM, 1 / SIM) }, uDrops: { value: drops } });
  const mirror = rt(16, 16, { depthBuffer: true });
  const waterMat = new THREE.ShaderMaterial({
    vertexShader: S.waterVert, fragmentShader: S.waterFrag,
    uniforms: { uReflect: { value: mirror.texture }, uSim: { value: null }, uSimOld: { value: null }, uBlend: { value: 1 }, uTime: time, uSize: { value: SIM_AREA }, uTexel: { value: 1 / SIM }, uCentre: { value: centre }, uCalm: { value: 0 }, uMirror: { value: new THREE.Matrix4() } },
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(240, 160).rotateX(-Math.PI / 2).translate(0, 0, -60), waterMat);
  scene.add(water);

  // x, z in the world; size in world units; power can be negative
  const drop = (x, z, size, power) => { if (queue.length < 60) queue.push([(x - centre.x) / SIM_AREA + 0.5, (z - centre.y) / SIM_AREA + 0.5, size / SIM_AREA, power]); };

  /* stands */
  const loader = new THREE.TextureLoader();
  const waits = [];
  const tex = (url) => { let t; waits.push(new Promise((r) => { t = loader.load(url, r, undefined, r); })); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; };
  const geo = standGeometry();
  const makeStand = (url, color) => {
    const base = { roughness: 0.42, specularIntensity: 0.28, clearcoat: 0.16, clearcoatRoughness: 0.2, envMapIntensity: color === "white" ? 0.72 : 0.42 };
    const body = new THREE.MeshPhysicalMaterial({ ...base, color: color === "white" ? "#f6f8f8" : "#15171a" });
    const printed = new THREE.MeshPhysicalMaterial({ ...base, map: tex(url) });
    const mesh = new THREE.Mesh(geo, [printed, body]);
    const g = new THREE.Group().add(mesh);
    scene.add(g);
    return g;
  };
  const stands = { white: makeStand(whiteFace, "white"), black: makeStand(blackFace, "black") };
  let chosen = "white";

  /* phone */
  const phone = new THREE.Group();
  {
    const PX = 1 / SCREEN_H, w = SCREEN_W * PX, b = 0.013;
    const metal = new THREE.MeshPhysicalMaterial({ color: "#b9cfcf", metalness: 1, roughness: 0.24, envMapIntensity: 1.1 });
    const glass = new THREE.MeshPhysicalMaterial({ color: "#050708", roughness: 0.12, envMapIntensity: 0.5 });
    const bw = w + b * 2, bh = 1 + b * 2, br = 0.076;
    const frameGeo = new THREE.ExtrudeGeometry(roundedRect(bw, bh, br), { depth: 0.046, bevelEnabled: true, bevelSize: 0.0075, bevelThickness: 0.0075, bevelSegments: 5, curveSegments: 20 });
    frameGeo.translate(0, 0, -0.0535);
    phone.add(new THREE.Mesh(frameGeo, metal));
    const front = new THREE.Mesh(new THREE.ShapeGeometry(roundedRect(bw, bh, br), 20), glass);
    front.position.z = 0.0006;
    phone.add(front);
    // stands in for the real screen in the reflection
    const lit = new THREE.Mesh(new THREE.ShapeGeometry(roundedRect(w, 1, 0.065), 20), new THREE.MeshBasicMaterial({ color: "#cfe9e9" }));
    lit.position.z = 0.0012;
    phone.add(lit);
    const key1 = (x, y, h) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.008, h, 0.014), metal); m.position.set(x, y, -0.025); phone.add(m); };
    key1(bw / 2 + 0.0085, 0.2, 0.11);
    key1(-bw / 2 - 0.0085, 0.27, 0.04); key1(-bw / 2 - 0.0085, 0.19, 0.07); key1(-bw / 2 - 0.0085, 0.1, 0.07);
    phoneScene.add(phone);
  }

  /* huge word standing in the mist behind everything */
  const wordCanvas = document.createElement("canvas");
  wordCanvas.width = 2048; wordCanvas.height = 640;
  const wordTex = new THREE.CanvasTexture(wordCanvas);
  wordTex.anisotropy = 8;
  const wordMat = new THREE.MeshBasicMaterial({ map: wordTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const word = new THREE.Mesh(new THREE.PlaneGeometry(1, 640 / 2048), wordMat);
  scene.add(word);
  let wordNow = "", wordNext = "", wordShow = 0;
  const drawWord = (text) => {
    const c = wordCanvas.getContext("2d");
    c.clearRect(0, 0, 2048, 640);
    c.fillStyle = "#fff";
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    let size = 700;
    const font = () => { c.font = `600 ${size}px "Mona Sans Variable", sans-serif`; if ("fontStretch" in c) c.fontStretch = "expanded"; if ("letterSpacing" in c) c.letterSpacing = `${-size * 0.05}px`; };
    font();
    size = Math.min(700, (size * 1960) / c.measureText(text).width);
    font();
    c.fillText(text, 1024, 560);
    wordTex.needsUpdate = true;
  };

  /* gold stars and splashing water */
  const starGeo = new THREE.ExtrudeGeometry(starShape(), { depth: 0.24, bevelEnabled: true, bevelSize: 0.14, bevelThickness: 0.14, bevelSegments: 4 });
  starGeo.center();
  const starMat = new THREE.MeshPhysicalMaterial({ color: "#ffb31a", roughness: 0.22, clearcoat: 1, envMapIntensity: 1 });
  const bodies = [];
  const pool = (n, geometry, material) => Array.from({ length: n }, () => {
    const m = new THREE.Mesh(geometry, material);
    m.visible = false;
    scene.add(m);
    const b = { m, v: new THREE.Vector3(), w: new THREE.Vector3(), size: 1, live: false, wet: 0.1 };
    bodies.push(b);
    return b;
  });
  const stars = pool(15, starGeo, starMat);
  const beads = pool(small ? 26 : 46, new THREE.IcosahedronGeometry(1, 2), new THREE.MeshPhysicalMaterial({ color: "#d9f6f5", roughness: 0.04, metalness: 0.15, envMapIntensity: 1.3 }));
  const throwBody = (b, p, v, size, wet) => { b.live = true; b.m.visible = true; b.size = size; b.wet = wet; b.m.position.copy(p); b.v.copy(v); b.w.set(Math.random() * 8 - 4, Math.random() * 8 - 4, Math.random() * 6 - 3); b.m.scale.setScalar(size); };
  const splash = (x, z, power) => {
    drop(x, z, 0.85, -0.5 * power);
    beads.filter((b) => !b.live).slice(0, Math.round(beads.length * Math.min(1, power))).forEach((b) => {
      const a = Math.random() * Math.PI * 2, r = 0.7 + Math.random() * 0.5, out = 0.5 + Math.random() * 1.5;
      throwBody(b, new THREE.Vector3(x + Math.cos(a) * r, 0.04, z + Math.sin(a) * r * 0.7), new THREE.Vector3(Math.cos(a) * out, 1.4 + Math.random() * 2.8 * power, Math.sin(a) * out), 0.012 + Math.random() ** 2 * 0.045, 0.03);
    });
  };

  /* final picture */
  let sceneRT;
  const finalMat = shader(S.finalFrag, { uTex: { value: null }, uTime: time, uLine: { value: -1 }, uAspect: { value: 1 }, uChop: { value: 0 } });

  /* sizes */
  // H is the whole canvas. V is the part you can always see: on a phone the browser's own bar covers the rest.
  // Everything is laid out inside V, and the picture simply carries on underneath the bar.
  let W = 1, H = 1, V = 1, tall = false, low = false, dist = 7.6, sized = "";
  const resize = () => {
    const w0 = canvas.clientWidth || window.innerWidth, h0 = canvas.clientHeight || window.innerHeight;
    const v0 = Math.min(h0, visible?.() || h0);
    const now = [w0, h0, v0, quality].join();
    if (now === sized) return; // phones say "resize" every time the browser bar slides, when nothing here has changed
    sized = now;
    W = w0; H = h0; V = v0;
    const sharp = Math.min(dpr, Math.sqrt(MOST / (W * H))) * quality;
    renderer.setPixelRatio(sharp);
    renderer.setSize(W, H, false);
    tall = W / V < 0.85;
    low = !tall && V < 480; // a phone turned sideways
    dist = tall ? clamp(5.4 / (W / V), 7.6, 13) : clamp(11.6 / (W / V), 7.2, 11);
    camera.setViewOffset(W, V, 0, 0, W, H);
    mirrorCam.setViewOffset(W, V, 0, V - H, W, H);
    const w = Math.round(W * sharp), h = Math.round(H * sharp);
    sceneRT?.dispose();
    sceneRT = rt(w, h, { depthBuffer: true, samples: 4 });
    mirror.setSize(Math.round(w * (small ? 0.5 : 0.6)), Math.round(h * (small ? 0.5 : 0.6)));
    finalMat.uniforms.uAspect.value = W / H;
  };
  resize();
  window.addEventListener("resize", resize);

  /* pointer: ripples follow it, and dragging the stand spins it */
  const ptr = { x: 0, y: 0, sx: 0, sy: 0, spin: 0, vel: 0, drag: null, lx: 0, lz: 0 };
  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  const aim = (e) => { ptr.x = (e.clientX / W) * 2 - 1; ptr.y = 1 - (e.clientY / H) * 2; ray.setFromCamera(new THREE.Vector2(ptr.x, ptr.y), camera); };
  const busyTarget = (e) => e.target.closest?.("a, button, input, textarea, label, summary, .phone, .glass");
  const move = (e) => {
    aim(e);
    if (ptr.drag !== null) {
      const d = (e.clientX - ptr.drag) * 0.011;
      ptr.drag = e.clientX;
      ptr.spin += d;
      ptr.vel = d * 60;
      return;
    }
    if (finalMat.uniforms.uLine.value > 0.4 || busyTarget(e)) return;
    if (ray.ray.intersectPlane(plane, hit) && hit.z > -11) {
      const far = Math.hypot(hit.x - ptr.lx, hit.z - ptr.lz);
      if (far > 0.12) { drop(hit.x, hit.z, 0.24, -Math.min(0.055, far * 0.07)); ptr.lx = hit.x; ptr.lz = hit.z; }
    }
  };
  const down = (e) => {
    if (busyTarget(e)) return;
    aim(e);
    if (ray.intersectObjects([stands.white, stands.black].filter((g) => g.visible)).length) {
      ptr.drag = e.clientX;
      document.documentElement.classList.add("is-dragging");
    } else if (finalMat.uniforms.uLine.value < 0.4 && ray.ray.intersectPlane(plane, hit) && hit.z > -11) drop(hit.x, hit.z, 0.5, -0.32);
  };
  const up = () => { ptr.drag = null; document.documentElement.classList.remove("is-dragging"); };
  window.addEventListener("pointermove", move, { passive: true });
  window.addEventListener("pointerdown", down);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
  // phones can switch the graphics off while the page is in the background
  const lost = (e) => { e.preventDefault(); running = false; onLost?.(); };
  canvas.addEventListener("webglcontextlost", lost);

  /* moving things */
  const track = (o) => ({ o, p: new THREE.Vector3(), q: new THREE.Quaternion(), s: 1 });
  const tracked = [track(stands.white), track(stands.black), track(phone)];
  const euler = new THREE.Euler();
  const v = new THREE.Vector3();
  const m4 = new THREE.Matrix4();
  const camQ = new THREE.Quaternion();

  let running = true, last = 0, clock = 0, landed = calm, rain = 0, rainDebt = 0, simDebt = 0, ready = false, s = null, lastS = 0, lookNow = 1, room = 0;
  const FLY = 2.3;
  const path = new THREE.CatmullRomCurve3([[-9, 4.6, -44], [-3.4, 2.6, -13], [0, 0, 3], [0, 0.6, 0.5], [0, 0, 0]].map((p) => new THREE.Vector3(...p)));

  // On phones the words and the stand share a small screen. The page measures the free space (in pixels from the top)
  // and this works out how far away the stand must be, and where the camera must look, to stand exactly in it.
  let fitKey = null, fitSize = "", fitP = null;
  const fitted = (slots) => {
    if (slots === fitKey && sized === fitSize) return fitP; // the page hands over a new object whenever it measures again
    fitKey = slots; fitSize = sized;
    const base = tall ? TALL : WIDE, k = Math.tan((FOV / 2) * RAD);
    const fit = ({ top, bottom }) => {
      const up = Math.atan((1 - (2 * top) / V) * k), down = Math.atan((1 - (2 * bottom) / V) * k);
      let near = 3, far = 90;
      for (let i = 0; i < 24; i++) { const d = (near + far) / 2; if (Math.atan(0.64 / d) + Math.atan(1.5 / d) > up - down) near = d; else far = d; }
      const d = Math.max(near, 2.5 / (2 * k * (W / V) * 0.9)); // never wider than the screen
      const middle = (up + down) / 2 - (Math.atan(0.64 / d) - Math.atan(1.5 / d)) / 2;
      return { z: dist - d - 0.3, look: 1.5 - dist * Math.tan(middle), ok: bottom - top > 70 };
    };
    const f = { 0: fit(slots.hero), 1: fit(slots.tap), 2: fit(slots.tap), 6: fit(slots.end) };
    fitP = {
      ...base,
      stand: base.stand.map((p, i) => (f[i] ? { ...p, z: f[i].z, x: low && i === 0 ? 0.5 : p.x } : p)),
      look: base.look.map((p, i) => (f[i] ? f[i].look : p)),
      noEnd: !f[6].ok,
    };
    return fitP;
  };

  const pose = (dt, now) => {
    const target = frame();
    const P = tall || low ? fitted(target.slots) : WIDE;
    s = s === null || calm ? target.s : mix(s, target.s, 1 - Math.exp(-dt * 9));
    const speed = Math.abs(s - lastS) / Math.max(dt, 0.001);
    lastS = s;

    ptr.sx = mix(ptr.sx, calm ? 0 : ptr.x, 1 - Math.exp(-dt * 4));
    ptr.sy = mix(ptr.sy, calm ? 0 : ptr.y, 1 - Math.exp(-dt * 4));
    const look = at(P.look, s);
    camera.position.set(ptr.sx * 0.22, 1.5 + ptr.sy * 0.08, dist);
    lookNow = look;
    camera.lookAt(ptr.sx * 0.05, look, 0);
    camera.updateMatrixWorld();
    camQ.copy(camera.quaternion);

    // stand
    if (ptr.drag === null) {
      ptr.vel *= Math.exp(-dt * 2.2);
      ptr.spin += ptr.vel * dt;
      const rest = Math.round(ptr.spin / (Math.PI * 2)) * Math.PI * 2;
      if (Math.abs(ptr.vel) < 1.6) ptr.spin = mix(ptr.spin, rest, 1 - Math.exp(-dt * 1.7));
    }
    const a = at(P.stand, s);
    const half = (z) => Math.tan((FOV / 2) * RAD) * (dist - z) * (W / V);
    let x = a.x * half(a.z), y = 0, z = a.z, ry = a.ry + ptr.spin + ptr.sx * 0.12, rx = 0, rz = 0;
    if (!landed) {
      const t = clamp((clock - 0.4) / FLY);
      // Out of the mist, right past the camera, then down onto the water
      const k = t < 0.58 ? glide(0, 0.5, 0.35, 0.5, 0.58, t / 0.58) : glide(0.5, 1, 0.5, 1.25, 0.42, (t - 0.58) / 0.42);
      path.points[2].set(x * 1.05, 0.1, dist * 0.34);
      path.points[3].set(x * 1.12, 0.62, z + 0.5);
      path.points[4].set(x, 0, z);
      path.getPoint(k, v);
      const off = 1 - k;
      x = v.x; y = Math.max(0, v.y); z = v.z;
      ry += off * 0.75 - Math.PI * 2 * ease(clamp(1 - k * 2.1)); // spins far away, shows its face as it passes
      rx = off * off * 1.2 - Math.sin(Math.PI * k) * 0.16;
      rz = Math.sin(Math.PI * k) * 0.3;
      if (t >= 1) { landed = true; splash(x, z, 1); }
    }
    const showBlack = s > 4.6;
    const main = tracked[chosen === "white" ? 0 : 1], other = tracked[chosen === "white" ? 1 : 0];
    main.p.set(x, y, z); main.q.setFromEuler(euler.set(rx, ry, rz, "YXZ"));
    main.o.visible = !(P.noEnd && s > 5);
    // the other colour joins at the end of the page
    const j = ease(clamp(s - 5));
    other.o.visible = showBlack && !P.noEnd;
    other.p.set(mix(half(-1) * (tall ? 3 : 2.3), (tall ? 0.36 : 0.17) * half(tall || low ? a.z - 1.2 : -5), j), 0, tall || low ? Math.min(-3, a.z - 1.2) : -5);
    other.q.setFromEuler(euler.set(0, mix(-1.4, -0.36, j) + ptr.spin, 0));

    // phone: placed by where it should sit on the glass of your screen
    const b = at(P.phone, s);
    const D = dist * 0.56, hh = Math.tan((FOV / 2) * RAD) * D;
    // the phone fills the space left under the words, and never slips behind the browser bar
    room = room ? mix(room, target.room, 1 - Math.exp(-dt * 8)) : target.room;
    const maxH = tall ? Math.min(b.h, (V - room) / V) : Math.min(b.h, (W * 0.46) / (V * 0.5), (V - 88) / V);
    const bottom = -1 + 2 * (12 / V) + maxH; // its middle, when it stands 12px above the bottom edge
    const settled = clamp(1 - Math.abs(s - 3.5) * 2 + 1.4);
    const t2 = tracked[2];
    v.set(b.x * hh * (W / V), (tall ? mix(b.y - (b.h - maxH), bottom, settled) : low ? bottom : b.y) * hh + (calm ? 0 : Math.sin(now * 0.0011) * 0.008), -D).applyQuaternion(camQ).add(camera.position);
    t2.p.copy(v);
    t2.q.setFromEuler(euler.set(b.rx - ptr.sy * 0.035, b.ry + ptr.sx * 0.06, b.rz)).premultiply(camQ);
    t2.s = (maxH * 2 * hh) / (1 + 0.026);
    phone.visible = Math.abs(b.x) < (tall ? 2.2 : 1.55);

    // word
    const wide = half(-9) * 2;
    word.scale.setScalar(wide * (tall ? 1.02 : 0.96));
    const ws = target.word;
    if (ws !== wordNext) wordNext = ws;
    if (wordNow !== wordNext) { wordShow -= dt * 5; if (wordShow <= 0) { wordShow = 0; wordNow = wordNext; if (wordNow) drawWord(wordNow); } }
    else wordShow = Math.min(1, wordShow + dt * 1.7);
    wordMat.opacity = wordNow && landed ? wordShow * (s > 2 && s < 4 ? 0.46 : 0.72) : 0;
    word.position.set(ptr.sx * -0.35, (640 / 2048) * word.scale.x * 0.5 - (80 / 640) * (640 / 2048) * word.scale.x + (1 - wordShow) * -0.5, -9);
    word.visible = wordMat.opacity > 0.01;
    word.userData.show = wordMat.opacity;

    finalMat.uniforms.uLine.value = 1 - (1 - target.line) * (V / H);
    finalMat.uniforms.uChop.value = 0.012 + Math.min(0.05, speed * 0.02);
    return speed;
  };

  const physics = (dt) => {
    for (const b of bodies) {
      if (!b.live) continue;
      const above = b.m.position.y > 0;
      b.v.y -= 9.8 * dt * (above ? 0.72 : 0.1);
      if (!above) b.v.multiplyScalar(Math.exp(-dt * 6));
      b.m.position.addScaledVector(b.v, dt);
      b.m.rotation.x += b.w.x * dt; b.m.rotation.y += b.w.y * dt; b.m.rotation.z += b.w.z * dt;
      if (above && b.m.position.y <= 0) {
        drop(b.m.position.x, b.m.position.z, b.size * 3 + 0.16, -b.wet);
        if (b.size < 0.07) { b.live = false; b.m.visible = false; }
      }
      if (b.m.position.y < -b.size * 1.6) { b.live = false; b.m.visible = false; }
    }
    if (rain && !calm) {
      rainDebt += dt * rain;
      while (rainDebt > 1) { rainDebt -= 1; drop((Math.random() - 0.5) * half0() * 2.2, dist - 3.4 - Math.random() ** 1.4 * 9, 0.26, -0.16 - Math.random() * 0.12); }
    }
  };
  const half0 = () => Math.tan((FOV / 2) * RAD) * dist * (W / V);

  const simulate = (dt) => {
    simDebt = Math.min(simDebt + dt * 60, 3);
    while (simDebt >= 1) {
      simDebt -= 1;
      drops.forEach((d) => { const q = queue.shift(); q ? d.set(...q) : d.set(9, 9, 0.001, 0); });
      simMat.uniforms.uPrev.value = simA.texture;
      pass(simMat, simB);
      [simA, simB] = [simB, simA];
    }
    // the ripples move 60 times a second; screens don't, so show the moment in between
    waterMat.uniforms.uSim.value = simA.texture;
    waterMat.uniforms.uSimOld.value = simB.texture;
    waterMat.uniforms.uBlend.value = simDebt;
  };

  const place = () => tracked.forEach(({ o, p, q, s: sc }) => { o.position.copy(p); o.quaternion.copy(q); o.scale.setScalar(sc); });

  const PROJ = new THREE.Matrix4();
  const screenMatrix = () => {
    // Works out the CSS matrix that lays the real page exactly over the phone's glass
    phone.updateMatrixWorld();
    PROJ.set(W / 2, 0, 0, W / 2, 0, -H / 2, 0, H / 2, 0, 0, 1, 0, 0, 0, 0, 1);
    m4.multiplyMatrices(PROJ, camera.projectionMatrix).multiply(camera.matrixWorldInverse).multiply(phone.matrixWorld);
    const k = 1 / SCREEN_H;
    m4.multiply(new THREE.Matrix4().makeTranslation((-SCREEN_W / 2) * k, 0.5, 0.0014)).multiply(new THREE.Matrix4().makeScale(k, -k, k));
    const e = m4.elements;
    const w = e[15];
    return `matrix3d(${e.map((n, i) => ((i === 2 || i === 6 || i === 14) ? 0 : i === 10 ? 1 : n / w).toFixed(7)).join(",")})`;
  };

  // Slower devices get fewer pixels instead of a choppy page. If fewer pixels doesn't help (a phone in low power mode
  // is held at 30 frames a second whatever we do), the sharp picture comes back and stays.
  const pace = { n: -12, sum: 0, before: 0, done: calm };
  const keepPace = (raw) => {
    if (pace.done || raw > 1) return;
    pace.n += 1;
    if (pace.n <= 0) return;
    pace.sum += raw;
    if (pace.n < 40 && pace.sum < 1.5) return;
    const avg = pace.sum / pace.n;
    pace.n = -4; pace.sum = 0;
    if (pace.before && avg > pace.before * 0.88) { quality = Math.min(1, quality / 0.78); pace.done = true; return; }
    pace.before = 0;
    if (avg < 0.021) return;
    if (quality < 0.55) { pace.done = true; return; }
    pace.before = avg;
    quality *= 0.78;
  };

  const picture = (deep) => {
    if (!deep) {
      mirrorCam.position.set(camera.position.x, -camera.position.y, camera.position.z);
      mirrorCam.lookAt(ptr.sx * 0.05, -lookNow, 0);
      mirrorCam.updateMatrixWorld();
      waterMat.uniforms.uMirror.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(mirrorCam.projectionMatrix).multiply(mirrorCam.matrixWorldInverse);
      water.visible = false;
      skyMesh.visible = true;
      wordMat.opacity = word.userData.show * 0.34;
      renderer.setRenderTarget(mirror);
      renderer.clear();
      renderer.render(scene, mirrorCam);
      if (!tall && phone.visible) renderer.render(phoneScene, mirrorCam);
      wordMat.opacity = word.userData.show;
    }
    water.visible = skyMesh.visible = !deep;
    renderer.setRenderTarget(sceneRT);
    renderer.clear();
    renderer.render(scene, camera);
    if (phone.visible) { renderer.clearDepth(); renderer.render(phoneScene, camera); }
    finalMat.uniforms.uTex.value = sceneRT.texture;
    pass(finalMat, null);
  };

  const render = (now) => {
    if (!running) return;
    requestAnimationFrame(render);
    if (document.hidden) { last = now; return; }
    const raw = (now - last) / 1000;
    const dt = clamp(raw, 0.001, 0.05);
    last = now;
    clock += dt; // a hiccup pauses the fly-in for a moment instead of making it jump
    time.value = calm ? 8 : now / 1000;

    resize(); // does nothing unless the size or quality changed. Done just before drawing, so the picture is never blank
    pose(dt, now);
    physics(dt);
    simulate(dt);
    place();
    picture(finalMat.uniforms.uLine.value > 1.05);
    onScreen(phone.visible ? screenMatrix() : null, s);
    if (!ready) { ready = true; canvas.dataset.ready = ""; }
    keepPace(raw);
  };

  // Draw everything once where nobody can see it, so nothing has to be prepared in the middle of a scroll
  const warm = () => {
    const all = [];
    [scene, phoneScene].forEach((sc) => sc.traverse((o) => { if (o.isMesh || o.isGroup) { all.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; } }));
    bodies.forEach((b) => b.m.scale.setScalar(0.001));
    word.userData.show = 0.01;
    pose(0.016, last);
    all.forEach(([o]) => { o.visible = true; });
    simulate(0.02);
    place();
    picture(false);
    all.forEach(([o, seen, cull]) => { o.visible = seen; o.frustumCulled = cull; });
    s = null; lastS = 0;
  };

  const go = () => { if (!running) return; drawWord(" "); warm(); requestAnimationFrame(() => requestAnimationFrame((n) => { last = n; render(n); })); };
  const fonts = document.fonts?.load ? document.fonts.load('600 40px "Mona Sans Variable"').catch(() => {}) : Promise.resolve();
  const built = [scene, phoneScene].map((sc) => renderer.compileAsync(sc, camera).catch(() => {}));
  Promise.race([Promise.all([fonts, ...waits, ...built]), new Promise((r) => setTimeout(r, 2500))]).then(go);

  return {
    setStand(color) {
      if (color === chosen) return;
      const from = tracked[chosen === "white" ? 0 : 1], to = tracked[color === "white" ? 0 : 1];
      to.p.copy(from.p); to.q.copy(from.q);
      from.o.visible = false;
      chosen = color;
      if (!calm) ptr.vel += 9.4;
      drop(to.p.x, to.p.z, 0.9, -0.25);
    },
    tap() { const p = tracked[chosen === "white" ? 0 : 1].p; drop(p.x, p.z + 0.4, 0.8, -0.42); },
    stars(n) {
      if (calm) return;
      const p = tracked[2].p, sc = tracked[2].s;
      stars.filter((b) => !b.live).slice(0, n).forEach((b, i) => {
        const side = i % 2 ? 1 : -1;
        const from = new THREE.Vector3(p.x + side * sc * 0.25, p.y + sc * (0.1 + Math.random() * 0.2), p.z - 0.25);
        throwBody(b, from, new THREE.Vector3(side * (0.9 + Math.random() * 1.1), 2 + Math.random() * 1.1, -0.5 - Math.random() * 1.1), 0.085 + Math.random() * 0.04, 0.3);
      });
    },
    rain(n) { rain = n; },
    destroy() {
      running = false;
      canvas.removeEventListener("webglcontextlost", lost);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      [scene, phoneScene].forEach((sc) => sc.traverse((o) => { o.geometry?.dispose(); [].concat(o.material || []).forEach((m) => { m.map?.dispose(); m.dispose(); }); }));
      [simA, simB, mirror, sceneRT].forEach((t) => t.dispose());
      renderer.dispose();
      renderer.forceContextLoss(); // hands the graphics memory straight back
    },
  };
}
