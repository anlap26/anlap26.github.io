// Pava Frost Rush
// Source: scripts/pava-frost-rush/game.js
// Bundle: games/play/pava-frost-rush/pava-frost-rush.js (esbuild + three r170)
// Procedural scene, character, and Web Audio. No external assets or audio files.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

const SAVE_KEY = "plibli-pava-frost-rush";
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const expDamp = (rate, dt) => 1 - Math.exp(-rate * dt);
const LANES = [-4.8, -2.4, 0, 2.4, 4.8];
const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];

const params = new URLSearchParams(location.search);
const TEST = params.has("test");
const FORCE_Q = params.get("q");

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function utcDaySeed(date = new Date()) {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / 86400000;
}

function dailyLabel(date = new Date()) {
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${months[date.getUTCMonth()]} ${date.getUTCDate()}`;
}

const PAL = {
  lake: { top: 0x1b1746, mid: 0x5d6ec4, hor: 0xf0b0c6, fog: 0xc98eae, deep: 0x123e68, shallow: 0xd7f4ff, ref: 0xf7d5df, tree: 0x1a7a48, width: 6.7, fogD: 0.008 },
  canyon: { top: 0x140e2a, mid: 0x3c356e, hor: 0x8d6cb0, fog: 0x51426e, deep: 0x143454, shallow: 0x96c0dc, ref: 0xc2aee0, tree: 0x17483c, width: 5.15, fogD: 0.016 },
  summit: { top: 0x070814, mid: 0x1a4564, hor: 0x2f7d88, fog: 0x163246, deep: 0x10344e, shallow: 0xd2f7ff, ref: 0x8dffe8, tree: 0x0f4a40, width: 6.35, fogD: 0.012 },
};

const COSMETICS = [
  { slot: "scarf", id: "red", name: "Cozy Red", coins: 0, stars: 0, color: 0xd83b3b },
  { slot: "scarf", id: "pine", name: "Pine Knit", coins: 250, stars: 3, color: 0x1e8a48 },
  { slot: "scarf", id: "gold", name: "Gold Thread", coins: 700, stars: 8, color: 0xe6b23c },
  { slot: "scarf", id: "aurora", name: "Aurora Knit", coins: 1400, stars: 16, color: 0x3ddec4 },
  { slot: "hat", id: "santa", name: "Santa Hat", coins: 0, stars: 0 },
  { slot: "hat", id: "elf", name: "Elf Cap", coins: 500, stars: 6 },
  { slot: "hat", id: "frost", name: "Frost Cap", coins: 900, stars: 10 },
  { slot: "hat", id: "crown", name: "Light Crown", coins: 1800, stars: 20 },
  { slot: "trail", id: "spray", name: "Snow Spray", coins: 0, stars: 0 },
  { slot: "trail", id: "crystal", name: "Frost Crystal", coins: 350, stars: 4 },
  { slot: "trail", id: "star", name: "Golden Starlight", coins: 800, stars: 9 },
  { slot: "trail", id: "aurora", name: "Aurora Trail", coins: 1500, stars: 18 },
];

function motif(rep, rows) {
  return { rep, rows };
}

const STAGES = [
  {
    id: 1, name: "Twilight Glide", biome: "lake", speed: 14, step: 22, orn: 8, extra: "flawless", extraText: "Finish without a crash",
    seq: [
      ["o...o", "..o..", ".s...", "o.o.o", "...s.", "..o..", "..k..", "..g.."],
      motif(2, [".o.o.", "s...o", "..o..", ".s..."]),
      ["..h..", "o...o", "..s..", ".o.o.", "...u.", "o.s.o", "..a..", ".o.o.", "..o.."],
    ],
  },
  {
    id: 2, name: "Lantern Parade", biome: "lake", speed: 15.4, step: 21, orn: 10, extra: "tricks:1", extraText: "Land 1 Frost Spin",
    seq: [
      ["o.o.o", ".s.s.", "..o..", "s...s", ".o.o.", "..k..", "..G..", "o...o"],
      motif(2, ["s.o.s", "..o..", ".c...", "...s.", "o...o"]),
      ["..m..", ".s.s.", "o.o.o", "..u..", "...k.", "..g..", ".o.o."],
    ],
  },
  {
    id: 3, name: "Golden Gamble", biome: "lake", speed: 16.2, step: 20, orn: 12, extra: "flawless", extraText: "Finish without a crash",
    seq: [
      ["o....", "o..s.", "o...r", "....s", "o..rr", "..s..", "o....", "o.s.r"],
      motif(2, ["o...r", "..s.s", "o....", ".h..r", "o..s.", "r...."]),
      ["..a..", "o.o.r", "s...s", "o....", "..k..", "..G..", "rr..o"],
    ],
  },
  {
    id: 4, name: "Ramp Chorus", biome: "lake", speed: 16.8, step: 20, orn: 8, extra: "tricks:3", extraText: "Land 3 tricks",
    seq: [
      ["..k..", "..G..", ".o.o.", "..k..", "..G..", "o...o"],
      motif(3, ["k...k", "..G..", ".o.o.", "..s..", "..k..", "..g.."]),
      ["..a..", "..k..", "..G..", "o.o.o", "..h..", ".s.s.", "..G.."],
    ],
  },
  {
    id: 5, name: "Snowball Waltz", biome: "lake", speed: 17.4, step: 19, orn: 10, extra: "flawless", extraText: "Finish without a crash",
    seq: [
      ["b...b", "..o..", ".b.b.", "o...o", "..b..", ".o.o."],
      motif(2, ["b.o.b", "..s..", ".b...", "o...o", "...b.", ".o.o."]),
      ["..h..", "b...b", "..u..", ".o.o.", "..b..", "..a..", "o.b.o", "..g.."],
    ],
  },
  {
    id: 6, name: "Fracture Lake", biome: "canyon", speed: 18, step: 18, orn: 10, extra: "flawless", extraText: "Finish without a crash",
    seq: [
      [".c...", "..o..", "c...c", ".o.o.", "..c..", "o...o"],
      motif(3, ["c.o.c", "..s..", ".c...", "o...o", "...c.", ".o.c."]),
      ["..m..", "c...c", "..k..", "..G..", ".o.o.", "c.s.c", "..a.."],
    ],
  },
  {
    id: 7, name: "Glass Bridge", biome: "canyon", speed: 18.6, step: 18, orn: 8, extra: "flawless", extraText: "Finish without a fall",
    seq: [
      ["..F..", ".o.o.", "F...F", "..o..", ".F.F.", "o...o"],
      motif(3, [".F.o.", "..s..", "F...o", "..F..", "o.F.o", "...u."]),
      ["..h..", "F.o.F", "..k..", "..g..", ".o.o.", "..F..", "..a.."],
    ],
  },
  {
    id: 8, name: "Whiteout Mile", biome: "canyon", speed: 19.2, step: 17, orn: 10, extra: "nears:4", extraText: "Score 4 close calls",
    seq: [
      ["..w..", ".o.o.", "..W..", "s...s", "..w..", "o...o"],
      motif(3, ["..W..", "o.s.o", "..w..", ".b.b.", "o...o", "..u.."]),
      ["..a..", "s.o.s", "..w..", "..k..", "..G..", ".o.o.", "..h.."],
    ],
  },
  {
    id: 9, name: "Fever Summit", biome: "summit", speed: 20.2, step: 17, orn: 14, extra: "fever", extraText: "Trigger Aurora Fever",
    seq: [
      ["o.o.o", "r.s.r", ".o.o.", "s.r.s", "..m..", "o.r.o"],
      motif(3, ["r.o.r", ".s.s.", "o.r.o", "..g..", "r...r", ".o.o."]),
      ["..a..", "o.s.o", "..k..", "..G..", "r.r.r", "..h..", "o.o.o", "..g.."],
    ],
  },
  {
    id: 10, name: "Avalanche Escape", biome: "summit", speed: 21.4, step: 16, orn: 12, extra: "flawless", extraText: "Outrun the avalanche", avalanche: true,
    seq: [
      ["o.g.o", ".s.s.", "..g..", "b.o.b", "..g..", "o...o"],
      motif(4, ["s.g.s", "o.r.o", "..g..", "c.o.c", "..u..", ".g.g.", "b...b", "o.g.o"]),
      ["..a..", "s.g.s", "..G..", "o.r.o", "..g..", ".h..", "r.g.r", "..g..", "o.o.o"],
    ],
  },
];

function flatten(def) {
  const rows = [];
  for (const part of def.seq) {
    if (Array.isArray(part)) rows.push(...part);
    else for (let i = 0; i < part.rep; i++) rows.push(...part.rows);
  }
  return rows;
}

function defaultSave() {
  return {
    coins: 0,
    stars: {},
    dailyStars: 0,
    bestScore: {},
    bestDist: {},
    equip: { scarf: "red", hat: "santa", trail: "spray" },
    owned: { scarf: ["red"], hat: ["santa"], trail: ["spray"] },
    mute: false,
    quality: null,
  };
}

function loadSave() {
  const base = defaultSave();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return base;
    const data = JSON.parse(raw);
    return {
      ...base,
      ...data,
      equip: { ...base.equip, ...(data.equip || {}) },
      owned: { ...base.owned, ...(data.owned || {}) },
      stars: data.stars || {},
      bestScore: data.bestScore || {},
      bestDist: data.bestDist || {},
    };
  } catch {
    return base;
  }
}

let save = loadSave();
function writeSave() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private mode */ }
}
function totalStars() {
  return Object.values(save.stars).reduce((s, n) => s + n, 0) + (save.dailyStars || 0);
}

function autoQuality() {
  const coarse = matchMedia("(pointer: coarse)").matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  const cores = navigator.hardwareConcurrency || 8;
  const mem = navigator.deviceMemory || 8;
  if (coarse || mem <= 3) return 0;
  if (cores <= 4 || mem <= 4) return 1;
  return 2;
}

let Q = FORCE_Q != null ? clamp(Number(FORCE_Q), 0, 2) : (save.quality == null ? autoQuality() : save.quality);
if (TEST && FORCE_Q == null) Q = 1;

const stageEl = $("fr-stage");
const canvas = $("fr-c");
const ui = {
  score: $("fr-score"), dist: $("fr-dist"), combo: $("fr-combo"), fever: $("fr-fever"),
  goal: $("fr-goal"), name: $("fr-name"), pop: $("fr-pop"), hud: $("fr-hud"),
  start: $("fr-start"), go: $("fr-go"), endless: $("fr-endless"), daily: $("fr-daily"),
  stagesBtn: $("fr-stages-btn"), shopBtn: $("fr-shop-btn"), status: $("fr-status"),
  menuMeta: $("fr-menu-meta"), stages: $("fr-stages"), grid: $("fr-grid"),
  shop: $("fr-shop"), shopGrid: $("fr-shop-grid"), coins: $("fr-coins"),
  over: $("fr-over"), overTitle: $("fr-over-title"), overSub: $("fr-over-sub"),
  score2: $("fr-score2"), dist2: $("fr-dist2"), again: $("fr-again"), overMenu: $("fr-over-menu"),
  clear: $("fr-clear"), stars: $("fr-stars"), clearSub: $("fr-clear-sub"), clearMeta: $("fr-clear-meta"),
  next: $("fr-next"), retry: $("fr-retry"), clearMenu: $("fr-clear-menu"),
  pause: $("fr-pause"), pausec: $("fr-pausec"), resume: $("fr-resume"), quit: $("fr-quit"),
  mute: $("fr-mute"), fs: $("fr-fs"), quality: $("fr-q"), flash: $("fr-flash"),
};

const keys = { left: false, right: false, jump: false };
const hold = { left: false, right: false };
const drag = { on: false, sx: 0, sy: 0, x: 0, y: 0, value: 0, moved: false };
let steer = 0;
let pointerId = null;

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: Q > 0 && !TEST,
  alpha: false,
  powerPreference: "high-performance",
  preserveDrawingBuffer: TEST,
});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.setClearColor(0xf3b4c4, 1);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xe2a9bc, 0.012);
const camera = new THREE.PerspectiveCamera(54, 1, 0.12, 420);
camera.position.set(-2.4, 1.85, 6.2);

const hemi = new THREE.HemisphereLight(0xb9c8ff, 0x243044, 0.72);
scene.add(hemi);
const moon = new THREE.DirectionalLight(0xc9d7ff, 1.15);
moon.position.set(-18, 28, 8);
scene.add(moon);
const warm = new THREE.DirectionalLight(0xffb07a, 0.55);
warm.position.set(16, 9, -12);
scene.add(warm);
const playerLight = new THREE.PointLight(0xffc48a, 0.8, 9, 2);
scene.add(playerLight);
const feverLight = new THREE.PointLight(0xffe08a, 0, 14, 2);
scene.add(feverLight);

const col = {
  top: new THREE.Color(PAL.lake.top),
  mid: new THREE.Color(PAL.lake.mid),
  hor: new THREE.Color(PAL.lake.hor),
  fog: new THREE.Color(PAL.lake.fog),
  deep: new THREE.Color(PAL.lake.deep),
  shallow: new THREE.Color(PAL.lake.shallow),
  ref: new THREE.Color(PAL.lake.ref),
  tree: new THREE.Color(PAL.lake.tree),
};
let halfW = PAL.lake.width;
let auroraAmp = 0.55;

const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  fog: false,
  depthWrite: false,
  uniforms: { uTop: { value: col.top }, uMid: { value: col.mid }, uHor: { value: col.hor }, uTime: { value: 0 }, uFever: { value: 0 } },
  vertexShader: `
    varying vec3 vDir;
    void main() {
      vDir = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    varying vec3 vDir;
    uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHor;
    uniform float uTime; uniform float uFever;
    void main() {
      vec3 n = normalize(vDir);
      float h = clamp(n.y * 0.55 + 0.18, 0.0, 1.0);
      vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.42, h));
      c = mix(c, uTop, smoothstep(0.28, 0.95, h));
      float tw = sin(uTime * 1.4 + n.x * 40.0) * 0.5 + 0.5;
      float star = step(0.985, fract(sin(dot(floor(n.xy * 90.0), vec2(127.1, 311.7))) * 43758.5));
      c += star * tw * smoothstep(0.15, 0.5, n.y) * 0.85;
      c += uFever * vec3(0.15, 0.35, 0.2) * smoothstep(0.2, 0.8, n.y);
      gl_FragColor = vec4(c, 1.0);
    }
  `,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 24, 16), skyMat);
scene.add(sky);

function makeAurora(y, tint, scale) {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(tint) }, uAmp: { value: 1 } },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float w = sin(p.x * 0.11 + uTime * 0.7) * 2.4 + sin(p.x * 0.045 + uTime * 0.35) * 3.2;
        p.y += w * (0.35 + uv.y);
        p.z += sin(p.x * 0.06 + uTime * 0.5) * 2.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform vec3 uColor; uniform float uAmp; uniform float uTime;
      void main() {
        float band = smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.45, vUv.y);
        float flick = 0.65 + 0.35 * sin(vUv.x * 10.0 + uTime * 1.4);
        float a = band * flick * 0.62 * uAmp;
        gl_FragColor = vec4(uColor, a);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(150, 22, 48, 6), mat);
  mesh.position.set(0, y, 22);
  mesh.rotation.x = -0.22;
  mesh.scale.setScalar(scale);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
}
const auroras = [
  makeAurora(14, 0x3dffb0, 1.15),
  makeAurora(18, 0xc080ff, 1.25),
  makeAurora(11, 0x7af0ff, 0.95),
];

const iceMat = new THREE.ShaderMaterial({
  uniforms: {
    uDeep: { value: col.deep }, uShallow: { value: col.shallow }, uRef: { value: col.ref },
    uFog: { value: col.fog }, uTime: { value: 0 }, uFever: { value: 0 }, uFogD: { value: 0.012 },
  },
  vertexShader: `
    varying vec3 vWorld; varying vec3 vView;
    void main() {
      vec4 w = modelMatrix * vec4(position, 1.0);
      vWorld = w.xyz;
      vView = cameraPosition - w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }
  `,
  fragmentShader: `
    varying vec3 vWorld; varying vec3 vView;
    uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uRef; uniform vec3 uFog;
    uniform float uTime; uniform float uFever; uniform float uFogD;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){
      vec2 i = floor(p); vec2 f = fract(p);
      float a = hash(i), b = hash(i+vec2(1.0,0.0)), c = hash(i+vec2(0.0,1.0)), d = hash(i+vec2(1.0,1.0));
      vec2 u = f*f*(3.0-2.0*f);
      return mix(mix(a,b,u.x), mix(c,d,u.x), u.y);
    }
    void main() {
      vec2 uv = vWorld.xz * 0.16;
      float n = noise(uv) * 0.55 + noise(uv * 2.4) * 0.3 + noise(uv * 5.5) * 0.15;
      float vein = smoothstep(0.58, 0.8, noise(uv * 1.35 + 3.0));
      float scratch = smoothstep(0.74, 0.8, noise(vec2(vWorld.x * 1.8, vWorld.z * 0.12)));
      float nx = noise(uv + vec2(0.06, 0.0)) - n;
      float nz = noise(uv + vec2(0.0, 0.06)) - n;
      vec3 N = normalize(vec3(-nx * 3.0, 1.0, -nz * 3.0));
      vec3 V = normalize(vView);
      float fres = pow(1.0 - max(dot(N, V), 0.0), 2.15);
      vec3 ice = mix(uDeep, uShallow, n);
      ice = mix(ice, vec3(0.9, 0.97, 1.0), vein * 0.38 + scratch * 0.22);
      ice = mix(ice, uRef, fres * 0.42);
      vec3 R = reflect(-V, N);
      float spec = pow(max(dot(R, normalize(vec3(0.25, 0.72, 0.35))), 0.0), 48.0);
      ice += spec * vec3(1.0, 0.96, 0.92) * 0.72;
      float sp = step(0.988, noise(vWorld.xz * 2.7 + uTime * 0.15));
      ice += sp * 0.45;
      ice += uFever * vec3(0.25, 0.85, 0.55) * fres;
      float dist = length(vView);
      float f = 1.0 - exp(-dist * uFogD);
      ice = mix(ice, uFog, clamp(f, 0.0, 1.0));
      gl_FragColor = vec4(ice, 1.0);
    }
  `,
});
const ice = new THREE.Mesh(new THREE.PlaneGeometry(20, 240, 1, 1), iceMat);
ice.rotation.x = -Math.PI / 2;
ice.frustumCulled = false;
scene.add(ice);
const snowMat = new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.92, metalness: 0 });
const bankGeo = new THREE.BoxGeometry(4.2, 1.15, 240);
const bankL = new THREE.Mesh(bankGeo, snowMat);
const bankR = new THREE.Mesh(bankGeo, snowMat);
bankL.frustumCulled = false;
bankR.frustumCulled = false;
scene.add(bankL, bankR);
const outer = new THREE.Mesh(new THREE.PlaneGeometry(180, 260), new THREE.MeshStandardMaterial({ color: 0xd5e4f2, roughness: 1 }));
outer.rotation.x = -Math.PI / 2;
outer.position.y = -0.12;
outer.frustumCulled = false;
scene.add(outer);

function ridge(seed, width, colorBot, colorTop) {
  const n = 48;
  const pos = [];
  const colors = [];
  const c0 = new THREE.Color(colorBot);
  const c1 = new THREE.Color(colorTop);
  for (let i = 0; i < n; i++) {
    const x0 = (i / n - 0.5) * width;
    const x1 = ((i + 1) / n - 0.5) * width;
    const h0 = 16 + Math.sin(i * 0.62 + seed) * 7 + Math.sin(i * 0.17 + seed * 2) * 10;
    const h1 = 16 + Math.sin((i + 1) * 0.62 + seed) * 7 + Math.sin((i + 1) * 0.17 + seed * 2) * 10;
    const snow0 = h0 > 24 ? 1 : h0 / 34;
    const snow1 = h1 > 24 ? 1 : h1 / 34;
    const push = (x, y, s) => {
      pos.push(x, y, 0);
      const c = c0.clone().lerp(c1, s);
      colors.push(c.r, c.g, c.b);
    };
    push(x0, 0, 0); push(x0, h0, snow0); push(x1, 0, 0);
    push(x0, h0, snow0); push(x1, h1, snow1); push(x1, 0, 0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.02 }));
  return mesh;
}
const mountains = new THREE.Group();
const ridges = [
  ridge(1.2, 260, 0x6e88a4, 0xf7fbff),
  ridge(2.4, 300, 0x556680, 0xeef5fb),
  ridge(3.1, 340, 0x3e4d66, 0xdfeaf5),
];
ridges[0].position.set(0, -2, 70);
ridges[1].position.set(0, -6, 110);
ridges[2].position.set(18, -8, 150);
mountains.add(...ridges);
scene.add(mountains);

const TREE_MAX = 64;
const trunkGeo = new THREE.CylinderGeometry(0.16, 0.22, 1, 6);
trunkGeo.translate(0, 0.5, 0);
const coneGeo = new THREE.ConeGeometry(1, 1, 7);
coneGeo.translate(0, 0.5, 0);
const treeMat = new THREE.MeshStandardMaterial({ color: 0x1d6a45, roughness: 0.78 });
const barkMat = new THREE.MeshStandardMaterial({ color: 0x6b4634, roughness: 0.9 });
const trunks = new THREE.InstancedMesh(trunkGeo, barkMat, TREE_MAX);
const leafA = new THREE.InstancedMesh(coneGeo, treeMat, TREE_MAX);
const leafB = new THREE.InstancedMesh(coneGeo, treeMat, TREE_MAX);
trunks.frustumCulled = leafA.frustumCulled = leafB.frustumCulled = false;
scene.add(trunks, leafA, leafB);
const rockGeo = new THREE.SphereGeometry(1, 7, 6);
const rockMat = new THREE.MeshStandardMaterial({ color: 0x8ea0b4, roughness: 0.9, flatShading: true });
const capMat = new THREE.MeshStandardMaterial({ color: 0xf7fbff, roughness: 0.7 });
const ROCKS = 22;
const rocks = new THREE.InstancedMesh(rockGeo, rockMat, ROCKS);
const caps = new THREE.InstancedMesh(rockGeo, capMat, ROCKS);
scene.add(rocks, caps);
const LANTERN_N = 16;
const poleGeo = new THREE.CylinderGeometry(0.05, 0.06, 1, 6);
poleGeo.translate(0, 0.5, 0);
const poles = new THREE.InstancedMesh(poleGeo, barkMat, LANTERN_N);
const lanternMat = new THREE.MeshStandardMaterial({ color: 0xffc14a, emissive: 0xffb030, emissiveIntensity: 2.6, roughness: 0.3 });
const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.12, 8, 8), lanternMat, LANTERN_N);
poles.frustumCulled = bulbs.frustumCulled = false;
scene.add(poles, bulbs);

const fairyCount = TREE_MAX * 4;
const fairyPos = new Float32Array(fairyCount * 3);
const fairySeed = new Float32Array(fairyCount);
for (let i = 0; i < fairyCount; i++) fairySeed[i] = Math.random() * 10;
const fairyGeo = new THREE.BufferGeometry();
fairyGeo.setAttribute("position", new THREE.BufferAttribute(fairyPos, 3));
fairyGeo.setAttribute("aSeed", new THREE.BufferAttribute(fairySeed, 1));
const fairyMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  uniforms: { uTime: { value: 0 } },
  vertexShader: `
    attribute float aSeed; uniform float uTime; varying float vA;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vA = 0.45 + 0.55 * sin(uTime * 3.0 + aSeed);
      gl_PointSize = (3.2 + vA * 2.4) * (90.0 / max(1.0, -mv.z));
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    varying float vA;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      if (d > 0.5) discard;
      float a = smoothstep(0.5, 0.05, d) * vA;
      gl_FragColor = vec4(1.0, 0.78, 0.42, a);
    }
  `,
});
const fairies = new THREE.Points(fairyGeo, fairyMat);
fairies.frustumCulled = false;
scene.add(fairies);
const dummy = new THREE.Object3D();
let dressKey = "";
let treeCount = 48;

const haloC = document.createElement("canvas");
haloC.width = haloC.height = 64;
{
  const g = haloC.getContext("2d");
  const grd = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,0.95)");
  grd.addColorStop(0.4, "rgba(255,220,140,0.45)");
  grd.addColorStop(1, "rgba(255,200,80,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
}
const haloTex = new THREE.CanvasTexture(haloC);
const dotC = document.createElement("canvas");
dotC.width = dotC.height = 32;
{
  const g = dotC.getContext("2d");
  const grd = g.createRadialGradient(16, 16, 1, 16, 16, 16);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.45, "rgba(255,255,255,0.7)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 32, 32);
}
const dotTex = new THREE.CanvasTexture(dotC);
const featherC = document.createElement("canvas");
featherC.width = 128;
featherC.height = 256;
{
  const g = featherC.getContext("2d");
  g.clearRect(0, 0, 128, 256);
  g.beginPath();
  g.moveTo(64, 6);
  g.bezierCurveTo(122, 70, 116, 190, 64, 250);
  g.bezierCurveTo(12, 190, 6, 70, 64, 6);
  g.fillStyle = "#1eb6b4";
  g.fill();
  g.beginPath();
  g.ellipse(64, 156, 30, 36, 0, 0, Math.PI * 2);
  g.fillStyle = "#f0c14e";
  g.fill();
  g.beginPath();
  g.ellipse(64, 156, 18, 22, 0, 0, Math.PI * 2);
  g.fillStyle = "#2c6fe0";
  g.fill();
  g.beginPath();
  g.ellipse(64, 156, 8, 10, 0, 0, Math.PI * 2);
  g.fillStyle = "#102033";
  g.fill();
  g.beginPath();
  g.ellipse(72, 146, 3.2, 4.2, 0, 0, Math.PI * 2);
  g.fillStyle = "#ffffff";
  g.fill();
}
const featherTex = new THREE.CanvasTexture(featherC);
featherTex.colorSpace = THREE.SRGBColorSpace;

function std(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.rough ?? 0.52,
    metalness: opts.metal ?? 0.05,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.ei ?? 1,
    flatShading: !!opts.flat,
    transparent: !!opts.transparent,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
    map: opts.map,
    alphaTest: opts.alphaTest ?? 0,
  });
}

const scarfMat = std(0xd83b3b, { rough: 0.85 });
const tealMat = std(0x2ec6d0, { rough: 0.48 });
const tealDeep = std(0x179eab, { rough: 0.55 });
const creamMat = std(0xfff1dc, { rough: 0.62 });
const beakMat = std(0xf29a32, { rough: 0.42 });
const whiteMat = std(0xfff8f4, { rough: 0.55 });
const bladeMat = std(0xd5dee8, { rough: 0.18, metal: 0.86 });
const blushMat = std(0xff8d9a, { rough: 0.6 });
const hatRed = std(0xe23a3c, { rough: 0.62 });
const hatGreen = std(0x1f8a3c, { rough: 0.6 });
const hatFrost = std(0xe7f7ff, { rough: 0.35, emissive: 0x8fd8ff, ei: 0.25 });
const goldMat = std(0xffc14a, { rough: 0.28, metal: 0.45, emissive: 0xffb030, ei: 2.4 });
const rubyMat = std(0xff3b55, { rough: 0.3, metal: 0.35, emissive: 0xff2048, ei: 2.1 });
const cyanMat = std(0x79f6ff, { rough: 0.25, emissive: 0x4de4ff, ei: 2.2 });
const eyeWhite = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.08 });
const pupilMat = std(0x14080c, { rough: 0.3 });
const lashMat = std(0x1a120f, { rough: 0.5 });

const pava = new THREE.Group();
const tilt = new THREE.Group();
const spinG = new THREE.Group();
pava.add(tilt);
tilt.add(spinG);
const body = new THREE.Mesh(new THREE.SphereGeometry(0.46, 22, 16), tealMat);
body.scale.set(1.05, 0.92, 0.9);
body.position.y = 0.78;
spinG.add(body);
const belly = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), creamMat);
belly.scale.set(0.92, 0.82, 0.72);
belly.position.set(0, 0.7, 0.22);
spinG.add(belly);
const head = new THREE.Group();
head.position.set(0, 1.28, 0.08);
spinG.add(head);
const skull = new THREE.Mesh(new THREE.SphereGeometry(0.34, 22, 16), tealMat);
head.add(skull);
function makeEye(x) {
  const g = new THREE.Group();
  g.position.set(x, 0.05, 0.2);
  const white = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 12), eyeWhite);
  const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), pupilMat);
  pupil.position.set(0, -0.01, 0.08);
  const glint = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), whiteMat);
  glint.position.set(0.035, 0.04, 0.1);
  const lash = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.012, 6, 10, Math.PI * 1.05), lashMat);
  lash.rotation.x = Math.PI * 0.5;
  lash.rotation.z = Math.PI;
  lash.position.set(0, 0.07, 0.04);
  g.add(white, pupil, glint, lash);
  g.userData.pupil = pupil;
  return g;
}
const eyeL = makeEye(-0.12);
const eyeR = makeEye(0.12);
head.add(eyeL, eyeR);
const beak = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 8), beakMat);
beak.rotation.x = Math.PI / 2;
beak.position.set(0, -0.04, 0.36);
head.add(beak);
const blushL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), blushMat);
blushL.position.set(-0.2, -0.06, 0.22);
const blushR = blushL.clone();
blushR.position.x = 0.2;
head.add(blushL, blushR);
function makeHat(kind) {
  const g = new THREE.Group();
  g.position.set(0, 0.26, -0.02);
  if (kind === "crown") {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI - 0.2;
      const gem = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), goldMat);
      gem.position.set(Math.sin(a) * 0.2, 0.08, Math.cos(a) * 0.16);
      g.add(gem);
    }
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.03, 6, 12), goldMat);
    band.rotation.x = Math.PI / 2;
    g.add(band);
    return g;
  }
  const color = kind === "elf" ? hatGreen : kind === "frost" ? hatFrost : hatRed;
  const brim = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 10), whiteMat);
  brim.scale.set(1.2, 0.38, 1.15);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(kind === "elf" ? 0.16 : 0.18, kind === "elf" ? 0.62 : 0.46, 12), color);
  cone.position.y = kind === "elf" ? 0.34 : 0.26;
  cone.rotation.z = kind === "elf" ? -0.55 : -0.32;
  const pomMat = kind === "frost" ? cyanMat : whiteMat;
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), pomMat);
  pom.position.set(kind === "elf" ? 0.28 : 0.16, kind === "elf" ? 0.52 : 0.46, 0);
  g.add(brim, cone, pom);
  return g;
}
const hats = { santa: makeHat("santa"), elf: makeHat("elf"), frost: makeHat("frost"), crown: makeHat("crown") };
head.add(hats.santa, hats.elf, hats.frost, hats.crown);
const wingGeo = new THREE.SphereGeometry(0.34, 14, 10);
function makeWing(sign) {
  const g = new THREE.Group();
  g.position.set(sign * 0.34, 0.86, -0.02);
  const m = new THREE.Mesh(wingGeo, sign < 0 ? tealDeep : tealMat);
  m.scale.set(0.85, 0.28, 1.15);
  m.position.x = sign * 0.22;
  g.add(m);
  return g;
}
const wingL = makeWing(-1);
const wingR = makeWing(1);
spinG.add(wingL, wingR);
const tail = new THREE.Group();
tail.position.set(0, 0.72, -0.28);
const featherMat = new THREE.MeshBasicMaterial({ map: featherTex, transparent: true, alphaTest: 0.2, side: THREE.DoubleSide });
const feathers = [];
for (let i = 0; i < 9; i++) {
  const t = i / 8 - 0.5;
  const f = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.66), featherMat);
  const s = 1.15 - Math.abs(t) * 0.22;
  f.scale.set(s * 1.25, s * 1.85, 1);
  f.position.set(t * 0.95, 0.22 - Math.abs(t) * 0.02, -0.12);
  f.rotation.y = t * 1.05;
  f.rotation.z = -t * 0.35;
  f.rotation.x = -0.95;
  tail.add(f);
  feathers.push(f);
}
spinG.add(tail);
function makeLeg(sign) {
  const g = new THREE.Group();
  g.position.set(sign * 0.14, 0.34, 0.02);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.22, 8), tealDeep);
  leg.position.y = -0.02;
  const boot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.24), whiteMat);
  boot.position.set(0, -0.14, 0.04);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.045, 0.26), bladeMat);
  blade.position.set(0, -0.21, 0.03);
  g.add(leg, boot, blade);
  return g;
}
const legL = makeLeg(-1);
const legR = makeLeg(1);
spinG.add(legL, legR);
const neck = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.055, 8, 14), scarfMat);
neck.rotation.x = Math.PI / 2;
neck.position.set(0, 1.02, 0.06);
spinG.add(neck);
const scarfSegs = [];
for (let i = 0; i < 8; i++) {
  const s = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.07, 0.16), scarfMat);
  s.position.set(0, 1, -0.2 - i * 0.16);
  scene.add(s);
  scarfSegs.push(s);
}
const bubble = new THREE.Mesh(
  new THREE.SphereGeometry(0.95, 18, 14),
  new THREE.MeshStandardMaterial({ color: 0x9ae7ff, emissive: 0x6ad8ff, emissiveIntensity: 1.4, transparent: true, opacity: 0.18, roughness: 0.1 })
);
bubble.position.y = 0.9;
bubble.visible = false;
spinG.add(bubble);
const blob = new THREE.Mesh(new THREE.CircleGeometry(0.46, 18), new THREE.MeshBasicMaterial({ color: 0x0c2030, transparent: true, opacity: 0.28, depthWrite: false }));
blob.rotation.x = -Math.PI / 2;
blob.position.y = 0.03;
scene.add(blob);
scene.add(pava);
pava.scale.setScalar(1.28);

function makeOrn(ruby) {
  const g = new THREE.Group();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), ruby ? rubyMat : goldMat);
  ball.position.y = 0.78;
  ball.userData.baseY = 0.78;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.08, 8), goldMat);
  cap.position.y = 1.08;
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: ruby ? 0xff6688 : 0xffe0a0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.scale.set(1.3, 1.3, 1);
  halo.position.y = 0.78;
  g.add(ball, cap, halo);
  g.userData.bob = ball;
  return g;
}
function makeSnowman() {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 12), whiteMat);
  b.position.y = 0.38;
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 12), whiteMat);
  m.position.y = 0.86;
  const h = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), whiteMat);
  h.position.y = 1.24;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.18, 6), beakMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 1.24, 0.18);
  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 10), pupilMat);
  hatBrim.position.y = 1.4;
  const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.22, 10), pupilMat);
  hatTop.position.y = 1.52;
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 6, 10), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.05;
  const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.36, 5), barkMat);
  armL.rotation.z = Math.PI / 3;
  armL.position.set(-0.32, 0.92, 0);
  const armR = armL.clone();
  armR.rotation.z = -Math.PI / 3.4;
  armR.position.x = 0.34;
  g.add(b, m, h, nose, hatBrim, hatTop, scarf, armL, armR);
  return g;
}
function makeBall() {
  const g = new THREE.Group();
  const s = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 12), whiteMat);
  s.position.y = 0.46;
  s.scale.set(1, 0.96, 1);
  g.add(s);
  return g;
}
function makeCrack() {
  const g = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.4), new THREE.MeshBasicMaterial({ color: 0x7ef6ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  plate.rotation.x = -Math.PI / 2;
  plate.position.y = 0.04;
  const mist = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), new THREE.MeshBasicMaterial({ color: 0xcff8ff, transparent: true, opacity: 0.28, depthWrite: false }));
  mist.scale.set(1.4, 0.35, 1.6);
  mist.position.y = 0.2;
  g.add(plate, mist);
  return g;
}
function makeRamp() {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.22, 3.4), cyanMat);
  box.rotation.x = -0.42;
  box.position.set(0, 0.55, 0.2);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.06, 3.45), goldMat);
  edge.rotation.x = -0.42;
  edge.position.set(0, 0.68, 0.2);
  g.add(box, edge);
  return g;
}
function makeRing(high) {
  const g = new THREE.Group();
  const torus = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.07, 10, 24), goldMat);
  torus.position.y = high ? 2.15 : 1.15;
  g.add(torus);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: 0xffe29a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.position.y = torus.position.y;
  halo.scale.set(2.4, 2.4, 1);
  g.add(halo);
  return g;
}
function makeBanner() {
  const g = new THREE.Group();
  const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 6), barkMat);
  postL.position.set(-0.7, 0.75, 0);
  const postR = postL.clone();
  postR.position.x = 0.7;
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.16, 0.16), goldMat);
  bar.position.y = 1.25;
  g.add(postL, postR, bar);
  return g;
}
function makePower(kind) {
  const g = new THREE.Group();
  let mesh;
  if (kind === "magnet") mesh = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.07, 8, 16), cyanMat);
  else if (kind === "shield") mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 0), cyanMat);
  else mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), goldMat);
  mesh.position.y = 0.95;
  mesh.userData.baseY = 0.95;
  g.add(mesh);
  g.userData.bob = mesh;
  return g;
}
function makeTile() {
  const g = new THREE.Group();
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.85, 16), new THREE.MeshBasicMaterial({ color: 0x071824 }));
  hole.rotation.x = -Math.PI / 2;
  hole.position.y = -0.02;
  const plate = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 1.7), std(0xd7f3ff, { rough: 0.25, emissive: 0x8fe7ff, ei: 0.15 }));
  plate.position.y = 0.08;
  g.add(hole, plate);
  g.userData.plate = plate;
  return g;
}
function makeGust() {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 0.5), new THREE.MeshBasicMaterial({ color: 0xe8f6ff, transparent: true, opacity: 0.35, depthWrite: false }));
    s.position.set(0, 0.5 + i * 0.28, i * 0.8);
    g.add(s);
  }
  return g;
}
const finish = new THREE.Group();
{
  const pillarGeo = new THREE.CylinderGeometry(0.18, 0.22, 3.2, 8);
  const pillarMat = std(0xf4efe4, { rough: 0.7, emissive: 0xffd48a, ei: 0.15 });
  const left = new THREE.Mesh(pillarGeo, pillarMat);
  left.position.set(-2.3, 1.6, 0);
  const right = left.clone();
  right.position.x = 2.3;
  finish.add(left, right);
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI + (i / 8) * Math.PI;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), i % 2 ? rubyMat : goldMat);
    bulb.position.set(Math.cos(a) * 2.3, 3.15 + Math.sin(a) * 1.15, 0);
    finish.add(bulb);
  }
  const tree = new THREE.Group();
  tree.position.set(3.6, 0, -1.2);
  const t1 = new THREE.Mesh(new THREE.ConeGeometry(1.15, 1.3, 8), treeMat);
  t1.position.y = 0.7;
  const t2 = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.1, 8), treeMat);
  t2.position.y = 1.55;
  const t3 = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.9, 8), treeMat);
  t3.position.y = 2.25;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.4, 6), barkMat);
  trunk.position.y = 0.2;
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), goldMat);
  star.position.y = 2.85;
  tree.add(trunk, t1, t2, t3, star);
  for (let i = 0; i < 10; i++) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), i % 2 ? rubyMat : goldMat);
    const ang = i * 1.3;
    bulb.position.set(Math.sin(ang) * (0.7 - i * 0.04), 0.55 + i * 0.22, Math.cos(ang) * 0.4);
    tree.add(bulb);
  }
  finish.add(tree);
  for (let i = 0; i < 3; i++) {
    const gift = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.32, 0.38), i === 1 ? rubyMat : goldMat);
    gift.position.set(-3.1 + i * 0.42, 0.16, -0.4);
    finish.add(gift);
  }
}
finish.visible = false;
scene.add(finish);

const avalanche = new THREE.Group();
const wall = new THREE.Mesh(new THREE.BoxGeometry(18, 7, 2.2), new THREE.MeshStandardMaterial({ color: 0xf4f8ff, transparent: true, opacity: 0.88, roughness: 0.4, emissive: 0xd7e6ff, emissiveIntensity: 0.4 }));
wall.position.y = 2.6;
avalanche.add(wall);
avalanche.visible = false;
scene.add(avalanche);

const track = new THREE.Group();
scene.add(track);
const pool = {};
const live = [];

function buildMesh(t) {
  switch (t) {
    case "orn": return makeOrn(false);
    case "ruby": return makeOrn(true);
    case "snow": return makeSnowman();
    case "ball": return makeBall();
    case "crack": return makeCrack();
    case "ramp": return makeRamp();
    case "ring": return makeRing(false);
    case "ringH": return makeRing(true);
    case "banner": return makeBanner();
    case "magnet": return makePower("magnet");
    case "shield": return makePower("shield");
    case "boost": return makePower("boost");
    case "tile": return makeTile();
    case "gust":
    case "gustR": return makeGust();
    default: return new THREE.Group();
  }
}
function acquire(t) {
  const list = pool[t] || (pool[t] = []);
  let obj = list.find((o) => !o.live);
  if (!obj) {
    const mesh = buildMesh(t);
    track.add(mesh);
    obj = { t, mesh, live: false, listed: false };
    list.push(obj);
  }
  obj.live = true;
  obj.done = false;
  obj.hit = false;
  obj.neared = false;
  obj.tile = "wait";
  obj.mesh.visible = true;
  obj.mesh.scale.set(1, 1, 1);
  obj.mesh.rotation.set(0, 0, 0);
  const plate = obj.mesh.userData.plate;
  if (plate) {
    plate.position.y = 0.08;
    plate.material.emissiveIntensity = 0.15;
  }
  if (!obj.listed) {
    live.push(obj);
    obj.listed = true;
  }
  return obj;
}
function releaseAll() {
  for (const obj of live) {
    obj.live = false;
    obj.mesh.visible = false;
  }
}
function spawn(t, x, z, opt = {}) {
  const obj = acquire(t);
  obj.x = x;
  obj.homeX = x;
  obj.z = z;
  obj.amp = opt.amp ?? 2.1;
  obj.freq = opt.freq ?? 1.3;
  obj.phase0 = opt.phase ?? z * 0.17;
  obj.dir = t === "gustR" ? 1 : -1;
  obj.mesh.position.set(x, 0, z);
  return obj;
}

const CHAR = {
  o: "orn", r: "ruby", s: "snow", b: "ball", c: "crack", k: "ramp",
  g: "ring", G: "ringH", u: "banner", m: "magnet", h: "shield", a: "boost",
  w: "gust", W: "gustR", F: "tile",
};

function eventsFromStage(def) {
  const rows = flatten(def);
  const events = [];
  rows.forEach((row, i) => {
    const z = 46 + i * def.step;
    const text = row.padEnd(5, ".");
    for (let c = 0; c < 5; c++) {
      const t = CHAR[text[c]];
      if (!t) continue;
      events.push({ t, x: LANES[c], z, amp: 1.8 + (c % 3) * 0.6 });
    }
  });
  const length = 46 + rows.length * def.step + 36;
  return { events, length };
}

const player = {};
let phase = "attract";
let run = { kind: "attract", stage: 0, length: 1e9, hasFinish: false, speed0: 8, avalanche: false, gap: 16, ornGoal: 0, extra: "", extraText: "", seed: 1, rng: mulberry32(1), genZ: 40 };
let speed = 8;
let time = 0;
let hitstop = 0;
let shake = 0;
let camBlend = 1;
let lowFps = 0;
let fps = 60;
let frame = 0;
const clock = new THREE.Clock();

function resetPlayer() {
  Object.assign(player, {
    x: 0, y: 0, z: 0, vx: 0, vy: 0, grounded: true, coyote: 0.12, buffer: 0,
    slide: 0, spin: 0, spinKind: 0, trickArm: false, trickChain: 0, jumps: 0, tricks: 0,
    ornaments: 0, score: 0, combo: 0, comboT: 0, mult: 1, fever: 0, feverOn: false,
    feverT: 0, feverOnce: false, magnet: 0, shield: 0, boost: 0, hits: 0, nears: 0,
    distBank: 0, smashes: 0,
  });
}

class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.hissGain = null;
    this.filter = null;
    this.muted = !!save.mute;
  }
  ensure() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.8;
    master.connect(ctx.destination);
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 900;
    filter.Q.value = 0.7;
    const hissGain = ctx.createGain();
    hissGain.gain.value = 0;
    src.connect(filter);
    filter.connect(hissGain);
    hissGain.connect(master);
    src.start();
    this.ctx = ctx;
    this.master = master;
    this.filter = filter;
    this.hissGain = hissGain;
  }
  resume() {
    this.ensure();
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
  }
  setMute(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.8;
  }
  tone(freq, dur, type, vol, slide) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  chime(index) {
    const f = PENTA[index % PENTA.length] * (index >= PENTA.length ? 2 : 1);
    this.tone(f, 0.18, "triangle", 0.2);
    this.tone(f * 2, 0.12, "sine", 0.05);
  }
  jump() { this.tone(420, 0.18, "sine", 0.12, 0.45); this.tone(180, 0.12, "triangle", 0.08, 2.2); }
  trick(n) { this.chime(n + 2); }
  near() { this.tone(880, 0.12, "sawtooth", 0.05, 1.8); this.tone(1320, 0.16, "sine", 0.08); }
  fever() {
    [261.6, 329.6, 392, 493.9].forEach((f, i) => this.tone(f, 0.7, "sine", 0.1 - i * 0.01));
  }
  fanfare() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.28, "triangle", 0.16), i * 110));
  }
  crash() { this.tone(180, 0.3, "sawtooth", 0.12, 0.4); }
  shield() { this.tone(660, 0.16, "square", 0.06, 1.4); }
  hiss(speedNow, turn) {
    if (!this.filter) return;
    const moving = phase === "play" && player.grounded ? 1 : 0;
    const target = moving * clamp(speedNow / 28, 0, 1) * (0.018 + Math.abs(turn) * 0.04);
    this.hissGain.gain.value = lerp(this.hissGain.gain.value, target, 0.15);
    this.filter.frequency.value = 700 + Math.abs(turn) * 1600 + speedNow * 20;
  }
}
const sfx = new Sfx();

const sparks = makeParticles(220, true);
const snow = makeParticles(160, false);
scene.add(sparks.points, snow.points);

function makeParticles(max, additive) {
  const pos = new Float32Array(max * 3);
  const colA = new Float32Array(max * 3);
  const vel = new Float32Array(max * 3);
  const life = new Float32Array(max);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(colA, 3));
  const mat = new THREE.PointsMaterial({
    size: additive ? 0.22 : 0.09,
    map: dotTex,
    vertexColors: true,
    transparent: true,
    opacity: additive ? 0.95 : 0.8,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { max, pos, col: colA, vel, life, geo, points, cursor: 0 };
}
function emit(sys, x, y, z, n, color, speed, up) {
  const c = new THREE.Color(color);
  const count = Q === 0 ? Math.ceil(n * 0.45) : n;
  for (let i = 0; i < count; i++) {
    const k = sys.cursor % sys.max;
    sys.cursor++;
    sys.life[k] = 0.35 + Math.random() * 0.35;
    sys.pos[k * 3] = x;
    sys.pos[k * 3 + 1] = y;
    sys.pos[k * 3 + 2] = z;
    sys.vel[k * 3] = (Math.random() - 0.5) * speed;
    sys.vel[k * 3 + 1] = up + Math.random() * speed;
    sys.vel[k * 3 + 2] = (Math.random() - 0.5) * speed;
    sys.col[k * 3] = c.r;
    sys.col[k * 3 + 1] = c.g;
    sys.col[k * 3 + 2] = c.b;
  }
}
function updateParticles(sys, dt, gravity) {
  for (let i = 0; i < sys.max; i++) {
    if (sys.life[i] <= 0) {
      sys.pos[i * 3 + 1] = -80;
      continue;
    }
    sys.life[i] -= dt;
    sys.vel[i * 3 + 1] -= gravity * dt;
    sys.pos[i * 3] += sys.vel[i * 3] * dt;
    sys.pos[i * 3 + 1] += sys.vel[i * 3 + 1] * dt;
    sys.pos[i * 3 + 2] += sys.vel[i * 3 + 2] * dt;
  }
  sys.geo.attributes.position.needsUpdate = true;
  sys.geo.attributes.color.needsUpdate = true;
}

function trailColor() {
  const id = save.equip.trail;
  if (id === "crystal") return 0x9af6ff;
  if (id === "star") return 0xffd56a;
  if (id === "aurora") return time % 1.2 < 0.6 ? 0x7dffe0 : 0xd0a0ff;
  return 0xe7f4ff;
}

function applyCosmetics() {
  const scarf = COSMETICS.find((c) => c.slot === "scarf" && c.id === save.equip.scarf);
  scarfMat.color.setHex(scarf ? scarf.color : 0xd83b3b);
  scarfMat.emissive.setHex(save.equip.scarf === "aurora" ? 0x14584c : 0x000000);
  scarfMat.emissiveIntensity = save.equip.scarf === "aurora" ? 0.45 : 0;
  for (const key of Object.keys(hats)) hats[key].visible = key === save.equip.hat;
}

function bestKey() {
  if (run.kind === "stage") return `s${run.stage}`;
  if (run.kind === "daily") return `d${utcDaySeed()}`;
  return "endless";
}
function bestDist() { return save.bestDist[bestKey()] || 0; }
function bestScore() { return save.bestScore[bestKey()] || 0; }

function popup(text) {
  ui.pop.textContent = text;
  ui.pop.classList.remove("show");
  void ui.pop.offsetWidth;
  ui.pop.classList.add("show");
}
function flash(color) {
  ui.flash.style.background = color;
  ui.flash.classList.remove("on");
  void ui.flash.offsetWidth;
  ui.flash.classList.add("on");
}

function bumpCombo(n) {
  player.combo += n;
  player.comboT = 2.45;
  player.mult = clamp(1 + Math.floor(player.combo / 3), 1, 10);
  if (!player.feverOn) {
    player.fever = clamp(player.fever + 0.04 * n, 0, 1);
    if (player.fever >= 1) startFever();
  } else {
    player.feverT = Math.min(8.6, player.feverT + 0.28 * n);
  }
}
function startFever() {
  player.feverOn = true;
  player.feverOnce = true;
  player.feverT = 8.6;
  player.fever = 1;
  hitstop = 0.055;
  sfx.fever();
  popup("AURORA FEVER!");
  flash("rgba(120,255,210,0.28)");
}
function addScore(n) {
  player.score += Math.round(n * player.mult);
}

function layoutDressing(force) {
  const z0 = Math.floor(player.z / 8) * 8;
  const key = `${z0}:${treeCount}:${halfW.toFixed(2)}`;
  if (!force && key === dressKey) return;
  dressKey = key;
  for (let i = 0; i < TREE_MAX; i++) {
    if (i >= treeCount) {
      dummy.scale.set(0, 0, 0);
      dummy.position.set(0, -20, 0);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      leafA.setMatrixAt(i, dummy.matrix);
      leafB.setMatrixAt(i, dummy.matrix);
      for (let k = 0; k < 4; k++) {
        const idx = i * 4 + k;
        fairyPos[idx * 3 + 1] = -40;
      }
      continue;
    }
    const side = i % 2 === 0 ? -1 : 1;
    const z = z0 - 16 + i * 7.4;
    const x = side * (halfW + 2.5 + (i % 5) * 0.85);
    const s = 0.85 + (i % 4) * 0.16;
    dummy.position.set(x, 0, z);
    dummy.rotation.set(0, i, 0);
    dummy.scale.set(s * 0.22, 0.7 * s, s * 0.22);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, 0.55 * s, z);
    dummy.scale.set(0.95 * s, 1.7 * s, 0.95 * s);
    dummy.updateMatrix();
    leafA.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, 1.55 * s, z);
    dummy.scale.set(0.62 * s, 1.25 * s, 0.62 * s);
    dummy.updateMatrix();
    leafB.setMatrixAt(i, dummy.matrix);
    for (let k = 0; k < 4; k++) {
      const idx = i * 4 + k;
      const ang = k * 1.7 + i;
      fairyPos[idx * 3] = x + Math.sin(ang) * 0.45 * s;
      fairyPos[idx * 3 + 1] = 0.7 + k * 0.38 * s;
      fairyPos[idx * 3 + 2] = z + Math.cos(ang) * 0.35 * s;
    }
  }
  trunks.instanceMatrix.needsUpdate = true;
  leafA.instanceMatrix.needsUpdate = true;
  leafB.instanceMatrix.needsUpdate = true;
  fairyGeo.attributes.position.needsUpdate = true;
  for (let i = 0; i < ROCKS; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const z = z0 + i * 18;
    const x = side * (halfW + 1.3);
    dummy.position.set(x, 0.25, z);
    dummy.rotation.set(0, i, 0);
    dummy.scale.set(0.7, 0.45, 0.6);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, 0.55, z);
    dummy.scale.set(0.4, 0.22, 0.36);
    dummy.updateMatrix();
    caps.setMatrixAt(i, dummy.matrix);
  }
  rocks.instanceMatrix.needsUpdate = true;
  caps.instanceMatrix.needsUpdate = true;
  for (let i = 0; i < LANTERN_N; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const z = z0 + i * 14;
    const x = side * (halfW + 0.15);
    dummy.position.set(x, 0, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1.7, 1);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, 1.85, z);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bulbs.setMatrixAt(i, dummy.matrix);
  }
  poles.instanceMatrix.needsUpdate = true;
  bulbs.instanceMatrix.needsUpdate = true;
}

function appendChunk(rng, z, diff) {
  const roll = rng();
  const lane = () => Math.floor(rng() * 5);
  if (roll < 0.2) {
    spawn(rng() < 0.25 ? "ruby" : "orn", LANES[lane()], z);
    if (rng() < 0.55) spawn("orn", LANES[lane()], z);
  } else if (roll < 0.36) {
    const a = lane();
    spawn("snow", LANES[a], z);
    spawn(rng() < 0.4 ? "ruby" : "orn", LANES[(a + 2) % 5], z);
    if (diff > 0.8 && rng() < 0.4) spawn("snow", LANES[(a + 3) % 5], z);
  } else if (roll < 0.48 && diff > 0.2) {
    spawn("crack", LANES[lane()], z);
    if (rng() < diff * 0.45) spawn("crack", LANES[lane()], z);
  } else if (roll < 0.58 && diff > 0.35) {
    spawn("ball", LANES[2], z, { amp: 1.5 + rng() * 2.4, freq: 1 + rng() });
  } else if (roll < 0.68) {
    spawn("ramp", LANES[lane()], z);
    spawn("ringH", LANES[2], z + 9);
  } else if (roll < 0.76 && diff > 0.5) {
    spawn("tile", LANES[lane()], z);
    if (rng() < 0.5) spawn("tile", LANES[(lane() + 2) % 5], z);
  } else if (roll < 0.84 && diff > 0.3) {
    spawn(rng() < 0.5 ? "gust" : "gustR", 0, z);
  } else if (roll < 0.91) {
    const kinds = ["magnet", "shield", "boost", "ring"];
    spawn(kinds[Math.floor(rng() * kinds.length)], LANES[lane()], z);
  } else {
    spawn("banner", LANES[lane()], z);
    spawn("orn", LANES[lane()], z + 8);
  }
  return z + 15 + rng() * 7 * (1 - Math.min(0.55, diff));
}

function configureRun(kind, stageIndex, seed) {
  releaseAll();
  resetPlayer();
  run = {
    kind, stage: stageIndex, seed,
    rng: mulberry32(seed),
    hasFinish: kind !== "endless",
    avalanche: false,
    gap: 15,
    ornGoal: 12,
    extra: "flawless",
    extraText: "Finish without a crash",
    speed0: 16,
    length: 900,
    genZ: 48,
    name: kind === "endless" ? "Endless Frost Rush" : kind === "daily" ? "Daily Challenge" : STAGES[stageIndex].name,
  };
  if (kind === "stage") {
    const def = STAGES[stageIndex];
    const built = eventsFromStage(def);
    for (const ev of built.events) spawn(ev.t, ev.x, ev.z, ev);
    run.length = built.length;
    run.speed0 = def.speed;
    run.ornGoal = def.orn;
    run.extra = def.extra;
    run.extraText = def.extraText;
    run.avalanche = !!def.avalanche;
    run.biomeLock = def.biome;
  } else if (kind === "daily") {
    let z = 42;
    while (z < 860) z = appendChunk(run.rng, z, 0.25 + z / 2200);
    run.genZ = z;
    run.length = z + 28;
    run.speed0 = 16.5;
    run.ornGoal = 16;
    run.extra = "tricks:2";
    run.extraText = "Land 2 tricks";
    run.biomeLock = null;
  } else {
    run.hasFinish = false;
    run.length = Infinity;
    run.speed0 = 15.5;
    run.ornGoal = 0;
    run.extra = "";
    run.extraText = "How far can you carve?";
    run.biomeLock = null;
    run.genZ = appendChunk(run.rng, 42, 0.1);
  }
  finish.visible = !!run.hasFinish;
  if (run.hasFinish) finish.position.set(0, 0, run.length);
  avalanche.visible = false;
  dressKey = "";
  camBlend = 0;
  speed = run.speed0;
}

function currentBiome() {
  if (phase === "attract" || run.biomeLock) return (run && run.biomeLock) || "lake";
  if (player.z < 700) return "lake";
  if (player.z < 1600) return "canyon";
  return "summit";
}

function extraMet() {
  const extra = run.extra || "";
  if (extra === "flawless") return player.hits === 0;
  if (extra === "fever") return player.feverOnce;
  if (extra.startsWith("tricks:")) return player.tricks >= Number(extra.split(":")[1]);
  if (extra.startsWith("nears:")) return player.nears >= Number(extra.split(":")[1]);
  return player.hits === 0;
}
function starCount() {
  let n = 1;
  if (player.ornaments >= run.ornGoal) n++;
  if (extraMet()) n++;
  return n;
}

function awardCoins(n) {
  save.coins += Math.max(0, Math.round(n));
  writeSave();
}

let finishLock = 0;
function finishRun(kind) {
  if (phase !== "play") return;
  if (performance.now() - finishLock < 200) return;
  finishLock = performance.now();
  phase = kind;
  speed = 0;
  sfx.hiss(0, 0);
  const dist = Math.floor(player.z);
  const key = bestKey();
  const prevD = save.bestDist[key] || 0;
  const prevS = save.bestScore[key] || 0;
  const newBest = player.score > prevS || dist > prevD;
  if (player.score > prevS) save.bestScore[key] = Math.round(player.score);
  if (dist > prevD) save.bestDist[key] = dist;
  if (kind === "clear") {
    sfx.fanfare();
    const stars = starCount();
    const id = run.kind === "daily" ? "daily" : String(STAGES[run.stage].id);
    if (run.kind === "daily") save.dailyStars = Math.max(save.dailyStars || 0, stars);
    else save.stars[id] = Math.max(save.stars[id] || 0, stars);
    const gain = 30 + player.ornaments * 5 + stars * 25;
    save.coins += gain;
    writeSave();
    ui.stars.textContent = "★★★".slice(0, stars) + "☆☆☆".slice(stars);
    ui.clearSub.textContent = newBest ? "New Best!" : `Best ${save.bestScore[key]}`;
    ui.clearMeta.textContent = `${Math.round(player.score)} pts · ${dist} m · ${player.ornaments} ornaments · +${gain} coins`;
    ui.next.hidden = run.kind !== "stage" || run.stage >= STAGES.length - 1;
    ui.next.textContent = run.stage >= STAGES.length - 1 ? "Endless" : "Next stage";
    showCard("clear");
  } else {
    sfx.crash();
    const gain = Math.floor(player.ornaments * 2 + dist / 30);
    save.coins += gain;
    writeSave();
    ui.overTitle.textContent = newBest ? "New Best!" : "Almost!";
    ui.overSub.textContent = newBest ? `${dist} m · keep the crown` : `Almost! ${Math.max(0, prevD - dist)} m from your best`;
    ui.score2.textContent = String(Math.round(player.score));
    ui.dist2.textContent = String(dist);
    showCard("over");
    flash("rgba(255,80,90,0.22)");
  }
  refreshMeta();
}

function onHurt(obj, viaShieldOk) {
  if (obj.done) return;
  if (player.feverOn && (obj.t === "snow" || obj.t === "ball")) {
    obj.done = true;
    obj.mesh.visible = false;
    player.smashes++;
    addScore(400);
    bumpCombo(2);
    popup("+400 SMASH!");
    emit(sparks, obj.x, 0.8, obj.z, 16, 0xfff2c4, 4, 3);
    emit(snow, obj.x, 0.6, obj.z, 10, 0xffffff, 3, 2);
    sfx.chime(4);
    return;
  }
  if (player.shield > 0 && viaShieldOk !== false) {
    player.shield--;
    player.hits++;
    obj.done = true;
    obj.mesh.visible = false;
    popup("SHIELD");
    sfx.shield();
    flash("rgba(160,230,255,0.3)");
    if (run.avalanche) run.gap = Math.max(2.4, run.gap - 1.6);
    return;
  }
  obj.done = true;
  finishRun("over");
}
function onNear(obj) {
  if (obj.neared || obj.done) return;
  obj.neared = true;
  obj.done = true;
  player.nears++;
  addScore(250);
  bumpCombo(1);
  speed += 1.4;
  hitstop = 0.05;
  if (run.avalanche) run.gap = Math.min(22, run.gap + 1.15);
  popup("+250 CLOSE CALL!");
  sfx.near();
  emit(sparks, obj.x, 0.8, obj.z, 12, 0x9af6ff, 3.2, 1.5);
}
function onCollect(obj, points, chimeAt) {
  if (obj.done) return;
  obj.done = true;
  obj.mesh.visible = false;
  player.ornaments += obj.t === "orn" || obj.t === "ruby" ? 1 : 0;
  addScore(points);
  bumpCombo(1);
  sfx.chime(chimeAt ?? player.combo);
  emit(sparks, obj.mesh.position.x, 0.8, obj.z, 10, obj.t === "ruby" ? 0xff5a78 : 0xffd56a, 2.4, 2);
  if (run.avalanche && (obj.t === "orn" || obj.t === "ruby")) run.gap = Math.min(22, run.gap + 0.22);
}

function updateObjects(dt) {
  const magnetR = (player.magnet > 0 || player.feverOn) ? 4.8 : 0;
  for (const obj of live) {
    if (!obj.live || obj.done) continue;
    if (obj.z < player.z - 18) {
      obj.live = false;
      obj.mesh.visible = false;
      continue;
    }
    if (obj.t === "ball") {
      obj.x = obj.homeX + Math.sin(time * obj.freq + obj.phase0) * obj.amp;
      obj.mesh.rotation.x -= dt * 5;
    }
    if (obj.t === "crack") {
      const approach = clamp(1 - (obj.z - player.z) / 26, 0, 1);
      const wide = 0.45 + approach * 1.55;
      obj.mesh.scale.x = wide;
      obj.radius = 0.38 + approach * 0.95;
    }
    if (obj.t === "tile") {
      const dz = obj.z - player.z;
      const plate = obj.mesh.userData.plate;
      if (obj.tile === "wait" && dz < 22) obj.tile = "warn";
      if (obj.tile === "warn") {
        plate.material.emissiveIntensity = 0.4 + Math.sin(time * 18) * 0.4;
        if (dz < 8) obj.tile = "fall";
      }
      if (obj.tile === "fall") {
        plate.position.y -= dt * 3.2;
        if (plate.position.y < -1.4) obj.tile = "gone";
      }
    }
    if (obj.t === "gust" || obj.t === "gustR") {
      obj.mesh.children.forEach((child, i) => {
        child.position.x = Math.sin(time * 3 + i) * 0.4 * obj.dir;
      });
      if (player.z > obj.z - 1 && player.z < obj.z + 12 && Math.abs(player.x - obj.x) < 2.4) {
        player.vx += obj.dir * 16 * dt;
      }
    }
    const bob = obj.mesh.userData.bob;
    if (bob) bob.position.y = bob.userData.baseY + Math.sin(time * 2.5 + obj.z) * 0.08;
    if (magnetR && (obj.t === "orn" || obj.t === "ruby") && obj.z - player.z < magnetR && obj.z > player.z - 1) {
      obj.x = lerp(obj.x, player.x, expDamp(6, dt));
      obj.z = lerp(obj.z, player.z, expDamp(4, dt));
    }
    obj.mesh.position.x = obj.x;
    obj.mesh.position.z = obj.z;
    if (obj.t === "orn" || obj.t === "ruby" || obj.t === "magnet" || obj.t === "shield" || obj.t === "boost") {
      obj.mesh.rotation.y += dt * 1.6;
    }
    if (phase === "play") consider(obj);
  }
}

function consider(obj) {
  if (phase !== "play" || obj.done) return;
  const dz = obj.z - player.z;
  if (dz > 2.4) return;
  const dx = Math.abs(player.x - obj.x);
  if (obj.t === "orn" || obj.t === "ruby") {
    if (dx < 0.8 && dz < 1.1 && player.y < 2.1) onCollect(obj, obj.t === "ruby" ? 80 : 50, player.combo);
    return;
  }
  if (obj.t === "magnet" || obj.t === "shield" || obj.t === "boost") {
    if (dx < 0.75 && dz < 1.1 && player.y < 2) {
      obj.done = true;
      obj.mesh.visible = false;
      if (obj.t === "magnet") player.magnet = 8;
      if (obj.t === "shield") player.shield = 1;
      if (obj.t === "boost") player.boost = 3.4;
      popup(obj.t === "magnet" ? "MAGNET" : obj.t === "shield" ? "SHIELD" : "BOOST");
      sfx.chime(5);
      addScore(40);
    }
    return;
  }
  if (obj.t === "ring" || obj.t === "ringH") {
    const needY = obj.t === "ringH" ? 1.15 : 0;
    if (dx < 1.05 && dz < 0.8 && dz > -0.4 && player.y > needY - 0.2) {
      obj.done = true;
      obj.mesh.visible = false;
      speed += 3.2;
      player.boost = Math.max(player.boost, 1.3);
      addScore(80);
      bumpCombo(1);
      if (run.avalanche) run.gap = Math.min(22, run.gap + 1.45);
      popup("SPEED RING");
      sfx.chime(3);
    }
    return;
  }
  if (obj.t === "ramp") {
    if (dx < 0.95 && dz < 1.3 && dz > -0.4 && player.y < 0.8 && player.grounded) {
      player.vy = 9.4;
      player.grounded = false;
      player.coyote = 0;
      player.y = 0.2;
      obj.done = true;
      sfx.jump();
    }
    return;
  }
  if (obj.t === "gust" || obj.t === "gustR") return;
  if (dz < -1.3) {
    const closeR = (obj.radius || 0.75) + 0.85;
    if (!obj.hit && dx < closeR && (obj.t === "snow" || obj.t === "ball" || obj.t === "crack" || obj.t === "banner")) onNear(obj);
    else obj.done = true;
    return;
  }
  if (obj.t === "banner") {
    const crouched = player.slide > 0 || player.y > 0.85;
    if (!crouched && dx < 0.78 && dz < 0.7) onHurt(obj);
    return;
  }
  if (obj.t === "tile") {
    if ((obj.tile === "fall" || obj.tile === "gone") && dx < 0.8 && player.y < 0.35 && obj.mesh.userData.plate.position.y < -0.05) onHurt(obj);
    return;
  }
  const radius = obj.t === "crack" ? (obj.radius || 0.6) : obj.t === "ball" ? 0.78 : 0.7;
  const yLimit = obj.t === "crack" ? 0.45 : obj.t === "ball" ? 1.05 : 1.2;
  if (dx < radius && player.y < yLimit && dz < 0.85) onHurt(obj);
}

function land() {
  shake = Math.max(shake, player.vy < -6 ? 0.22 : 0.1);
  if (player.trickArm) {
    player.tricks++;
    const chain = Math.max(1, player.trickChain);
    addScore(280 + chain * 80);
    bumpCombo(2);
    popup(player.spinKind ? "FROST FLIP!" : "FROST SPIN!");
    sfx.chime(player.combo + 1);
    emit(sparks, player.x, 0.4, player.z, 14, 0xffe7a2, 3, 2);
    player.trickArm = false;
    player.trickChain = 0;
  }
  player.spin = 0;
  spinG.rotation.set(0, 0, 0);
}

function queueJump() { player.buffer = 0.14; }
function doTrick() {
  if (player.grounded || player.y < 0.18) {
    queueJump();
    return;
  }
  if (player.spin > 0.05) return;
  player.spin = 0.56;
  player.spinKind = player.trickChain % 2;
  player.trickChain++;
  player.trickArm = true;
  sfx.trick(player.trickChain);
}
function doSlide() {
  if (!player.grounded || player.slide > 0) return;
  player.slide = 0.46;
  speed += 4.5;
  sfx.tone(240, 0.12, "sine", 0.07, 1.6);
}

function showCard(which) {
  for (const el of [ui.start, ui.stages, ui.shop, ui.over, ui.clear, ui.pausec]) el.hidden = true;
  stageEl.classList.toggle("playing", which === "none" && phase === "play");
  ui.hud.classList.toggle("on", phase === "play" || phase === "pause");
  if (which === "start") ui.start.hidden = false;
  if (which === "stages") ui.stages.hidden = false;
  if (which === "shop") ui.shop.hidden = false;
  if (which === "over") ui.over.hidden = false;
  if (which === "clear") ui.clear.hidden = false;
  if (which === "pause") ui.pausec.hidden = false;
  ui.pause.hidden = phase !== "play";
}

function refreshMeta() {
  const stars = totalStars();
  ui.menuMeta.textContent = `Stars ${stars} · Coins ${save.coins} · Best endless ${save.bestDist.endless || 0} m`;
  ui.coins.textContent = `${save.coins} coins · ${stars} stars`;
}

function renderShop() {
  ui.shopGrid.innerHTML = "";
  const stars = totalStars();
  for (const item of COSMETICS) {
    const owned = (save.owned[item.slot] || []).includes(item.id);
    const equipped = save.equip[item.slot] === item.id;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "fr-item" + (equipped ? " on" : "");
    const need = !owned && stars < item.stars;
    btn.disabled = need;
    const price = owned ? (equipped ? "Equipped" : "Equip") : need ? `Need ${item.stars} stars` : item.coins ? `${item.coins} coins` : "Free";
    btn.innerHTML = `<b>${item.name}</b><span>${price}</span>`;
    btn.addEventListener("click", () => {
      if (!owned) {
        if (save.coins < item.coins || stars < item.stars) return;
        save.coins -= item.coins;
        save.owned[item.slot].push(item.id);
      }
      save.equip[item.slot] = item.id;
      writeSave();
      applyCosmetics();
      refreshMeta();
      renderShop();
    });
    ui.shopGrid.appendChild(btn);
  }
}
function renderStages() {
  ui.grid.innerHTML = "";
  STAGES.forEach((def, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "fr-lv";
    const stars = save.stars[String(def.id)] || 0;
    btn.innerHTML = `<b>${def.id}</b>${def.name}<span>${"★★★".slice(0, stars)}${"☆☆☆".slice(stars)}</span>`;
    btn.addEventListener("click", () => begin("stage", i));
    ui.grid.appendChild(btn);
  });
}

let bootAt = 0;
function begin(kind, index) {
  if (performance.now() - bootAt < 120) return;
  bootAt = performance.now();
  sfx.resume();
  const seed = kind === "daily" ? utcDaySeed() : kind === "endless" ? (Math.floor(Math.random() * 1e9) || 1) : (index + 1) * 9176;
  configureRun(kind, index || 0, seed);
  phase = "play";
  popup("GO!");
  showCard("none");
  ui.again.focus();
}

function retry() {
  if (performance.now() - bootAt < 120) return;
  bootAt = performance.now();
  sfx.resume();
  const kind = run.kind === "attract" ? "stage" : run.kind;
  const index = run.stage || 0;
  const seed = run.seed || 1;
  configureRun(kind, index, seed);
  phase = "play";
  popup("GO!");
  showCard("none");
}

function togglePause() {
  if (phase === "play") {
    phase = "pause";
    showCard("pause");
  } else if (phase === "pause") {
    phase = "play";
    showCard("none");
  }
}

function setupQuality() {
  const dprCap = Q === 2 ? 1.6 : Q === 1 ? 1.2 : 1;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, TEST ? 1 : dprCap));
  treeCount = Q === 0 ? 26 : Q === 1 ? 42 : 64;
  treeMat.color.copy(col.tree);
  ui.quality.textContent = Q === 2 ? "High" : Q === 1 ? "Med" : "Low";
  dressKey = "";
  buildComposer();
}
let composer = null;
let bloom = null;
function buildComposer() {
  composer = null;
  bloom = null;
  if (Q < 2) return;
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(canvas.width, canvas.height), 0.34, 0.55, 0.84);
  composer.addPass(bloom);
}
function resize() {
  const w = stageEl.clientWidth || 1;
  const h = stageEl.clientHeight || 1;
  renderer.setSize(w, h, false);
  if (composer) composer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(stageEl);

function poseCharacter(dt) {
  const airborne = !player.grounded;
  const stride = Math.sin(time * Math.max(6, speed) * 0.45);
  tilt.position.y = player.y + (player.grounded ? Math.abs(stride) * 0.03 : 0);
  tilt.rotation.z = lerp(tilt.rotation.z, clamp(-player.vx * 0.05, -0.45, 0.45) + (player.slide > 0 ? 0.15 : 0), expDamp(8, dt));
  tilt.rotation.x = lerp(tilt.rotation.x, player.slide > 0 ? 0.7 : airborne ? -0.25 : 0, expDamp(8, dt));
  const flap = Math.sin(time * (airborne ? 14 : 8)) * (airborne ? 0.45 : 0.16);
  wingL.rotation.z = 0.95 + flap + Math.max(0, -steer) * 0.8;
  wingR.rotation.z = -0.95 - flap - Math.max(0, steer) * 0.8;
  wingL.rotation.x = airborne ? -0.5 : stride * 0.2;
  wingR.rotation.x = airborne ? -0.4 : -stride * 0.2;
  legL.position.z = player.slide > 0 ? 0.08 : stride * 0.1;
  legR.position.z = player.slide > 0 ? -0.05 : -stride * 0.1;
  legL.rotation.x = airborne ? -0.8 : stride * 0.5;
  legR.rotation.x = airborne ? 0.4 : -stride * 0.5;
  beak.rotation.x = Math.PI / 2 + (airborne ? -0.35 : -0.05);
  const look = clamp(steer, -1, 1) * 0.03;
  eyeL.userData.pupil.position.x = look;
  eyeR.userData.pupil.position.x = look;
  feathers.forEach((f, i) => {
    const t = i / 8 - 0.5;
    f.rotation.y = t * 0.85 + Math.sin(time * 2 + i) * 0.04;
  });
  if (player.spin > 0) {
    const p = 1 - player.spin / 0.56;
    if (player.spinKind) spinG.rotation.x = p * Math.PI * 2;
    else spinG.rotation.y = p * Math.PI * 2;
  } else if (phase !== "clear") {
    spinG.rotation.x = lerp(spinG.rotation.x, 0, expDamp(10, dt));
    spinG.rotation.y = lerp(spinG.rotation.y, 0, expDamp(10, dt));
  }
  if (phase === "clear") {
    wingL.rotation.z = 1.1;
    wingR.rotation.z = -1.1;
    tilt.position.y = player.y + Math.abs(Math.sin(time * 6)) * 0.12;
    spinG.rotation.y = Math.sin(time * 0.8) * 0.4;
  }
  if (phase === "over") spinG.rotation.z += dt * 6;
  pava.position.set(player.x, 0, player.z);
  const face = phase === "attract" ? 0.15 : phase === "clear" ? 0.35 : steer * -0.35;
  pava.rotation.y = lerp(pava.rotation.y, face, expDamp(6, dt));
  bubble.visible = player.shield > 0;
  bubble.scale.setScalar(1 + Math.sin(time * 4) * 0.03);
  blob.position.set(player.x, 0.035, player.z);
  blob.scale.setScalar(player.grounded ? 1 : 0.55);
  const neckW = new THREE.Vector3(0, 1.02, -0.05);
  pava.localToWorld(neckW);
  let px = neckW.x, py = neckW.y, pz = neckW.z;
  const follow = expDamp(16, dt);
  scarfSegs.forEach((seg, i) => {
    const tx = px;
    const ty = py - 0.015;
    const tz = pz - 0.18 - Math.min(speed, 22) * 0.01;
    seg.position.x += (tx - seg.position.x) * follow;
    seg.position.y += (ty - seg.position.y) * follow;
    seg.position.z += (tz - seg.position.z) * follow;
    const dx = seg.position.x - px;
    const dy = seg.position.y - py;
    const dz = seg.position.z - pz;
    const len = Math.hypot(dx, dy, dz) || 1;
    seg.position.x = px + (dx / len) * 0.16;
    seg.position.y = py + (dy / len) * 0.16;
    seg.position.z = pz + (dz / len) * 0.16;
    px = seg.position.x;
    py = seg.position.y;
    pz = seg.position.z;
  });
}

function updateCamera(dt) {
  const feverFov = player.feverOn ? 4 : 0;
  const targetFov = phase === "play" ? 52 + clamp((speed - 14) / 18, 0, 1) * 16 + feverFov : 48;
  camera.fov = lerp(camera.fov, targetFov, expDamp(4, dt));
  camera.updateProjectionMatrix();
  let dest;
  let look;
  if (phase === "attract") {
    dest = new THREE.Vector3(player.x - 2.4, 1.85, player.z + 5.8);
    look = new THREE.Vector3(player.x + 0.15, 1.2, player.z);
  } else if (phase === "clear") {
    dest = new THREE.Vector3(player.x + 2.2, 1.7, player.z + 4.6);
    look = new THREE.Vector3(player.x, 1.15, player.z);
  } else {
    dest = new THREE.Vector3(player.x * 0.4, 2.85 + player.y * 0.15, player.z - 6.6);
    look = new THREE.Vector3(player.x * 0.15, 0.75 + player.y * 0.1, player.z + 9);
  }
  const k = expDamp(phase === "attract" ? 2.2 : 4.5, dt);
  camera.position.lerp(dest, k);
  if (shake > 0) {
    camera.position.x += (Math.random() - 0.5) * shake;
    camera.position.y += (Math.random() - 0.5) * shake * 0.6;
    shake = Math.max(0, shake - dt * 1.4);
  }
  const bank = phase === "play" ? clamp(-player.vx * 0.015, -0.18, 0.18) : 0;
  camera.up.set(Math.sin(bank), Math.cos(bank), 0);
  camera.lookAt(look);
}

function updateHud() {
  ui.score.textContent = String(Math.round(player.score));
  ui.dist.textContent = `${Math.floor(player.z)} m`;
  const bestEl = $("fr-best");
  if (bestEl) bestEl.textContent = String(bestScore());
  ui.combo.textContent = player.mult > 1 ? `x${player.mult}` : "x1";
  ui.fever.style.width = `${Math.round((player.feverOn ? player.feverT / 8.6 : player.fever) * 100)}%`;
  ui.name.textContent = run.name || "Twilight Lake";
  const left = run.hasFinish ? Math.max(0, Math.ceil(run.length - player.z)) : null;
  ui.goal.textContent = phase === "play"
    ? (run.kind === "endless" ? run.extraText : `${run.ornGoal} ornaments · ${run.extraText}${left != null ? ` · ${left} m` : ""}`)
    : "";
}

function step(dt) {
  time += dt;
  if (phase === "attract") {
    player.z += 8 * dt;
    player.x = Math.sin(time * 0.45) * 1.4;
    player.grounded = true;
    speed = 8;
  } else if (phase === "play") {
    const targetSteer = (() => {
      let k = 0;
      if (keys.left) k -= 1;
      if (keys.right) k += 1;
      if (k) return k;
      if (hold.left) return -1;
      if (hold.right) return 1;
      if (drag.on) return drag.value;
      return 0;
    })();
    steer = lerp(steer, targetSteer, expDamp(14, dt));
    player.vx += steer * 48 * dt;
    player.vx *= Math.exp(-dt * (player.slide > 0 ? 1.15 : 2.7));
    player.vx = clamp(player.vx, -11, 11);
    player.x += player.vx * dt;
    const edge = halfW - 0.45;
    if (player.x > edge) { player.x = edge; player.vx *= 0.4; }
    if (player.x < -edge) { player.x = -edge; player.vx *= 0.4; }
    player.coyote = player.grounded ? 0.12 : player.coyote - dt;
    player.buffer = Math.max(0, player.buffer - dt);
    if (player.buffer > 0 && (player.grounded || player.coyote > 0) && player.slide <= 0) {
      player.vy = 8.5;
      player.grounded = false;
      player.coyote = 0;
      player.buffer = 0;
      player.jumps++;
      player.y = 0.05;
      sfx.jump();
    }
    player.vy -= 23 * dt;
    player.y += player.vy * dt;
    if (player.y <= 0 && player.vy <= 0) {
      const was = player.grounded;
      player.y = 0;
      player.vy = 0;
      player.grounded = true;
      if (!was) land();
    } else player.grounded = false;
    if (player.slide > 0) player.slide -= dt;
    if (player.spin > 0) player.spin -= dt;
    if (player.magnet > 0) player.magnet -= dt;
    if (player.boost > 0) player.boost -= dt;
    if (player.comboT > 0) {
      player.comboT -= dt;
      if (player.comboT <= 0) {
        player.combo = 0;
        player.mult = 1;
      }
    }
    if (player.feverOn) {
      player.feverT -= dt;
      player.fever = clamp(player.feverT / 8.6, 0, 1);
      if (player.feverT <= 0) player.feverOn = false;
    }
    const accel = run.kind === "endless" ? Math.min(10, player.z * 0.004) : Math.min(4, player.z * 0.0035);
    speed = run.speed0 + accel + (player.boost > 0 ? 7 : 0) + (player.feverOn ? 6.5 : 0);
    player.z += speed * dt;
    player.distBank += speed * dt * 8;
    if (player.distBank >= 1) {
      const whole = Math.floor(player.distBank);
      player.score += whole * player.mult;
      player.distBank -= whole;
    }
    if (run.kind !== "stage" && run.genZ < player.z + 190) {
      const diff = run.kind === "daily" ? 0.3 + player.z / 1800 : player.z / 1600;
      run.genZ = appendChunk(run.rng, run.genZ, diff);
    }
    if (phase === "play" && run.avalanche) {
      run.gap = clamp(run.gap - dt * 0.42, 2.2, 22);
      avalanche.visible = true;
      avalanche.position.set(0, 0, player.z - run.gap);
      wall.material.emissiveIntensity = lerp(0.2, 1.3, 1 - run.gap / 16);
      if (run.gap <= 2.45) finishRun("over");
    } else avalanche.visible = false;
    if (phase === "play" && run.hasFinish && player.z >= run.length - 1) finishRun("clear");
    if (player.grounded && speed > 8 && (frame & 1) === 0) {
      emit(snow, player.x + (Math.random() - 0.5) * 0.3, 0.08, player.z - 0.35, 1, trailColor(), 1.4, 0.8);
    }
  }
  updateObjects(dt);
  const biome = PAL[currentBiome()];
  const blend = expDamp(1.4, dt);
  col.top.lerp(new THREE.Color(biome.top), blend);
  col.mid.lerp(new THREE.Color(biome.mid), blend);
  col.hor.lerp(new THREE.Color(biome.hor), blend);
  col.fog.lerp(new THREE.Color(biome.fog), blend);
  col.deep.lerp(new THREE.Color(biome.deep), blend);
  col.shallow.lerp(new THREE.Color(biome.shallow), blend);
  col.ref.lerp(new THREE.Color(biome.ref), blend);
  col.tree.lerp(new THREE.Color(biome.tree), blend);
  halfW = lerp(halfW, biome.width, blend);
  scene.fog.color.copy(col.fog);
  scene.fog.density = lerp(scene.fog.density, biome.fogD, blend);
  treeMat.color.copy(col.tree);
  sky.position.copy(camera.position);
  auroras.forEach((mesh, i) => {
    mesh.position.z = player.z + 16 + i * 6;
    mesh.material.uniforms.uTime.value = time;
    mesh.material.uniforms.uAmp.value = (auroraAmp + (player.feverOn ? 1.4 : 0)) * (currentBiome() === "summit" ? 1.35 : 1);
  });
  skyMat.uniforms.uTime.value = time;
  skyMat.uniforms.uFever.value = player.feverOn ? 1 : player.fever * 0.3;
  iceMat.uniforms.uTime.value = time;
  iceMat.uniforms.uFever.value = player.feverOn ? 1 : 0;
  iceMat.uniforms.uFogD.value = scene.fog.density;
  fairyMat.uniforms.uTime.value = time;
  ice.position.set(0, 0.02, player.z + 20);
  ice.scale.x = (halfW * 2 + 2.4) / 20;
  bankL.position.set(-halfW - 1.35, 0.15, player.z + 16);
  bankR.position.set(halfW + 1.35, 0.15, player.z + 16);
  outer.position.z = player.z;
  mountains.position.z = player.z + 10;
  layoutDressing(false);
  poseCharacter(dt);
  updateCamera(dt);
  playerLight.position.set(player.x, 1.4, player.z + 0.4);
  feverLight.position.set(player.x, 1.2, player.z);
  feverLight.intensity = player.feverOn ? 4.5 : 0;
  updateParticles(sparks, dt, 3);
  updateParticles(snow, dt, 0.4);
  for (let i = 0; i < snow.max; i++) {
    if (snow.life[i] > 0) continue;
    if (Math.random() > 0.2) continue;
    snow.life[i] = 2 + Math.random() * 2;
    snow.pos[i * 3] = player.x + (Math.random() - 0.5) * 18;
    snow.pos[i * 3 + 1] = 2 + Math.random() * 8;
    snow.pos[i * 3 + 2] = player.z + Math.random() * 30;
    snow.vel[i * 3] = (Math.random() - 0.5) * 0.4;
    snow.vel[i * 3 + 1] = -0.8 - Math.random();
    snow.vel[i * 3 + 2] = -1 - Math.random();
    snow.col[i * 3] = 1;
    snow.col[i * 3 + 1] = 1;
    snow.col[i * 3 + 2] = 1;
  }
  sfx.hiss(speed, player.vx);
  updateHud();
}

function frameLoop(stamp) {
  requestAnimationFrame(frameLoop);
  try {
  const real = Math.min(0.05, clock.getDelta());
  if (hitstop > 0) hitstop -= real;
  const dt = phase === "pause" ? 0 : real * (hitstop > 0 ? 0.22 : 1);
  if (dt > 0) step(dt);
  else updateCamera(0.016);
  if (composer && Q >= 2) composer.render();
  else renderer.render(scene, camera);
  frame++;
  fps = lerp(fps, 1 / Math.max(real, 0.001), 0.05);
  if (!TEST && phase === "play" && fps < 46) {
    lowFps += real;
    if (lowFps > 2.2 && Q > 0) {
      Q -= 1;
      save.quality = Q;
      writeSave();
      setupQuality();
      resize();
      lowFps = 0;
    }
  } else lowFps = Math.max(0, lowFps - real);
  window.__PAVA_FROST__ = {
    ready: true,
    phase,
    x: player.x,
    y: player.y,
    z: player.z,
    jumps: player.jumps,
    tricks: player.tricks,
    score: player.score,
    fps,
    quality: Q,
    triangles: renderer.info.render.triangles,
    calls: renderer.info.render.calls,
    combo: player.mult,
    fever: player.feverOn,
  };
  } catch (err) {
    if (!window.__PAVA_ERR) {
      window.__PAVA_ERR = true;
      console.error(err);
    }
    window.__PAVA_FROST__ = { ready: false, error: String(err && err.stack || err) };
    const status = document.getElementById("fr-status");
    if (status) status.textContent = "Frame error: " + (err && err.message ? err.message : err);
  }
}

function bind() {
  const press = (e, down) => {
    const k = e.key.toLowerCase();
    if (["arrowleft", "arrowright", "arrowup", "arrowdown", " "].includes(k) && phase === "play") e.preventDefault();
    if (k === "arrowleft" || k === "a") keys.left = down;
    if (k === "arrowright" || k === "d") keys.right = down;
    if (!down) return;
    if (k === " " || k === "arrowup" || k === "w") {
      if (phase === "over" || phase === "clear") { retry(); return; }
      if (phase === "play") {
        if (!player.grounded && player.coyote <= 0 && player.y > 0.2) doTrick();
        else queueJump();
      }
    }
    if ((k === "arrowdown" || k === "s") && phase === "play") doSlide();
    if (k === "p" || k === "escape") togglePause();
    if (k === "m") toggleMute();
    if (k === "enter" && (phase === "over" || phase === "clear")) retry();
  };
  window.addEventListener("keydown", (e) => press(e, true));
  window.addEventListener("keyup", (e) => press(e, false));
  canvas.addEventListener("pointerdown", (e) => {
    if (phase !== "play" && phase !== "attract") return;
    pointerId = e.pointerId;
    drag.on = true;
    drag.sx = e.clientX;
    drag.sy = e.clientY;
    drag.x = e.clientX;
    drag.y = e.clientY;
    drag.moved = false;
    drag.value = 0;
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag.on || e.pointerId !== pointerId) return;
    const dx = e.clientX - drag.sx;
    const dy = e.clientY - drag.sy;
    if (Math.hypot(dx, dy) > 10) drag.moved = true;
    drag.value = clamp(dx / 110, -1, 1);
    drag.x = e.clientX;
    drag.y = e.clientY;
  });
  const endDrag = (e) => {
    if (!drag.on || (e && e.pointerId !== pointerId)) return;
    const dx = drag.x - drag.sx;
    const dy = drag.y - drag.sy;
    drag.on = false;
    drag.value = 0;
    if (phase !== "play") return;
    if (!drag.moved && Math.hypot(dx, dy) < 14) {
      if (!player.grounded && player.y > 0.2) doTrick();
      else queueJump();
    } else if (Math.abs(dy) > Math.abs(dx) && dy < -28) queueJump();
    else if (Math.abs(dy) > Math.abs(dx) && dy > 28) doSlide();
  };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);
  canvas.addEventListener("touchmove", (e) => { if (phase === "play") e.preventDefault(); }, { passive: false });
  const holdBtn = (id, key) => {
    const el = $(id);
    const on = (v) => { hold[key] = v; };
    el.addEventListener("pointerdown", (e) => { e.stopPropagation(); e.preventDefault(); on(true); });
    el.addEventListener("pointerup", () => on(false));
    el.addEventListener("pointerleave", () => on(false));
    el.addEventListener("pointercancel", () => on(false));
  };
  holdBtn("fr-left", "left");
  holdBtn("fr-right", "right");
  $("fr-jump").addEventListener("pointerdown", (e) => { e.stopPropagation(); e.preventDefault(); if (phase === "play") { if (!player.grounded && player.y > 0.2) doTrick(); else queueJump(); } });
  $("fr-slide").addEventListener("pointerdown", (e) => { e.stopPropagation(); e.preventDefault(); if (phase === "play") doSlide(); });
  ui.go.addEventListener("click", () => begin("stage", 0));
  ui.endless.addEventListener("click", () => begin("endless", 0));
  ui.daily.addEventListener("click", () => begin("daily", 0));
  ui.stagesBtn.addEventListener("click", () => { renderStages(); showCard("stages"); });
  ui.shopBtn.addEventListener("click", () => { renderShop(); showCard("shop"); });
  $("fr-stages-back").addEventListener("click", () => showCard("start"));
  $("fr-shop-back").addEventListener("click", () => showCard("start"));
  ui.again.addEventListener("click", retry);
  ui.retry.addEventListener("click", retry);
  ui.overMenu.addEventListener("click", () => { phase = "attract"; run.biomeLock = "lake"; showCard("start"); });
  ui.clearMenu.addEventListener("click", () => { phase = "attract"; run.biomeLock = "lake"; showCard("start"); });
  ui.next.addEventListener("click", () => {
    if (run.kind === "stage" && run.stage < STAGES.length - 1) begin("stage", run.stage + 1);
    else begin("endless", 0);
  });
  ui.pause.addEventListener("click", togglePause);
  ui.resume.addEventListener("click", togglePause);
  ui.quit.addEventListener("click", () => { phase = "attract"; run.biomeLock = "lake"; showCard("start"); });
  ui.mute.addEventListener("click", toggleMute);
  ui.fs.addEventListener("click", () => {
    if (!document.fullscreenElement) stageEl.requestFullscreen?.();
    else document.exitFullscreen?.();
  });
  ui.quality.addEventListener("click", () => {
    Q = (Q + 1) % 3;
    save.quality = Q;
    writeSave();
    setupQuality();
    resize();
  });
  window.addEventListener("click", () => { if (phase === "play") doTrickCheckClick(); }, true);
}
function doTrickCheckClick() {
  /* pointer handler already covers taps; this keeps mouse-click tricks when the click lands during air */
}
function toggleMute() {
  save.mute = !save.mute;
  sfx.setMute(save.mute);
  writeSave();
  ui.mute.setAttribute("aria-pressed", save.mute ? "true" : "false");
  ui.mute.textContent = save.mute ? "🔇" : "🔊";
}

function boot() {
  applyCosmetics();
  setupQuality();
  resize();
  resetPlayer();
  run.biomeLock = "lake";
  run.name = "Twilight Lake";
  run.extraText = "";
  showCard("start");
  refreshMeta();
  ui.daily.textContent = `Daily · ${dailyLabel()}`;
  ui.status.textContent = "Carve the lake. Jump, spin, and chase Aurora Fever.";
  ui.go.disabled = false;
  ui.mute.textContent = save.mute ? "🔇" : "🔊";
  ui.mute.setAttribute("aria-pressed", save.mute ? "true" : "false");
  bind();
  clock.getDelta();
  requestAnimationFrame(frameLoop);
}

try {
  boot();
} catch (err) {
  console.error(err);
  const status = document.getElementById("fr-status");
  if (status) status.textContent = "Boot error: " + (err && err.message ? err.message : err);
}
