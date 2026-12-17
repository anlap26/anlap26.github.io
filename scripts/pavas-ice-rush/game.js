// Pava's Ice Rush
// Source: scripts/pavas-ice-rush/game.js
// Bundle: games/play/pavas-ice-rush/pavas-ice-rush.js (esbuild + three r187)
//
// The rigged GLBs are the only character files. Swap those two files in place
// when the feet are updated: bone names, clip names, facing (-Z) and height (1.0) stay the same.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";

const PAVA_MODELS = {
  lod0: "assets/pava_rigged_lod0.meshopt.glb",
  lod1: "assets/pava_rigged_lod1.meshopt.glb",
};

const TEX = {
  iceColor: "assets/tex/ice-color.webp",
  iceRough: "assets/tex/ice-rough.webp",
  iceNormal: "assets/tex/ice-normal.webp",
  snowColor: "assets/tex/snow-color.webp",
  snowRough: "assets/tex/snow-rough.webp",
  snowNormal: "assets/tex/snow-normal.webp",
  rockColor: "assets/tex/rock-color.webp",
  rockRough: "assets/tex/rock-rough.webp",
  rockNormal: "assets/tex/rock-normal.webp",
  barkColor: "assets/tex/bark-color.webp",
  barkRough: "assets/tex/bark-rough.webp",
  barkNormal: "assets/tex/bark-normal.webp",
  hdri: "assets/env/snowy_forest_path_01_1k.hdr",
  pine: "assets/tex/pine-sprig.webp",
  reeds: "assets/tex/reeds.webp",
  bubbles: "assets/tex/ice-bubbles.webp",
  sparkle: "assets/tex/sparkle.webp",
  dirt: "assets/tex/lens-dirt.webp",
};

const CLIPS = ["Idle", "Skate", "Jump", "Fall", "Celebrate"];
const BASE = location.pathname.replace(/[^/]*$/, "");
const url = (path) => BASE + path;
const BEST_KEY = "plibli-pavas-ice-rush-best";
const MUTE_KEY = "plibli-pavas-ice-rush-mute";
const Q_KEY = "plibli-pavas-ice-rush-q";
const CHUNK = 42;
const CHARACTER_SCALE = 2.05;
const ORNAMENT_TINTS = [0xc43b3b, 0xd4a017, 0x1f8a4c, 0x3a7ec9, 0xe8eef2, 0x8e1e2b];
const GRAV = 16.5;
const JUMP_V = 7.55;

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

const params = new URLSearchParams(location.search);
const SHOT = params.get("shot");
const TEST = params.has("test") || params.has("perf") || !!SHOT;

function autoQuality() {
  const coarse = matchMedia("(pointer: coarse)").matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  const cores = navigator.hardwareConcurrency || 8;
  const mem = navigator.deviceMemory || 8;
  if (coarse || mem <= 3) return 0;
  if (cores <= 4 || mem <= 4) return 1;
  return 2;
}

let Q = autoQuality();
try {
  const saved = localStorage.getItem(Q_KEY);
  if (saved === "0" || saved === "1" || saved === "2") Q = Number(saved);
} catch (e) { /* private mode */ }
if (params.has("q")) {
  const forced = Number(params.get("q"));
  if (forced === 0 || forced === 1 || forced === 2) Q = forced;
}

let best = 0;
try { best = parseInt(localStorage.getItem(BEST_KEY) || "0", 10) || 0; } catch (e) { /* private mode */ }
let muted = false;
try { muted = localStorage.getItem(MUTE_KEY) === "1"; } catch (e) { /* private mode */ }

const stage = $("ir-stage");
const canvas = $("ir-c");
const hudScore = $("ir-score");
const hudDist = $("ir-dist");
const hudBest = $("ir-best");
const hudStars = $("ir-stars");

// ---------- audio (synthesised; nothing is sampled) ----------
const Snd = {
  ctx: null, master: null, noise: null, skateGain: null, skateFilter: null,
  init() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);
    const n = this.ctx.sampleRate;
    this.noise = this.ctx.createBuffer(1, n, n);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 900;
    bp.Q.value = 0.7;
    this.skateGain = this.ctx.createGain();
    this.skateGain.gain.value = 0;
    src.connect(bp);
    bp.connect(this.skateGain);
    this.skateGain.connect(this.master);
    src.start();
    this.skateFilter = bp;
  },
  setMute(on) {
    muted = on;
    try { localStorage.setItem(MUTE_KEY, on ? "1" : "0"); } catch (e) { /* private mode */ }
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(on ? 0 : 0.9, this.ctx.currentTime, 0.04);
    const btn = $("ir-mute");
    if (btn) {
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      btn.textContent = on ? "\u{1F507}" : "\u{1F50A}";
    }
  },
  skate(speed, turning) {
    if (!this.skateGain || !this.ctx) return;
    const vol = mode === "play" && speed > 6 ? Math.min(0.22, 0.04 + speed * 0.006 + Math.abs(turning) * 0.04) : 0;
    this.skateGain.gain.setTargetAtTime(vol, this.ctx.currentTime, 0.08);
    this.skateFilter.frequency.setTargetAtTime(700 + speed * 28, this.ctx.currentTime, 0.08);
  },
  tone(f, dur, type, vol, f2) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(40, f2), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.03);
  },
  burst(dur, vol, freq, q, type = "bandpass", f2 = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const s = this.ctx.createBufferSource();
    const f = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    s.buffer = this.noise;
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (f2) f.frequency.exponentialRampToValueAtTime(Math.max(40, f2), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(this.master);
    s.start(t, Math.random() * 0.4);
    s.stop(t + dur + 0.02);
  },
  jump() { this.burst(0.22, 0.12, 500, 0.8, "bandpass", 1800); this.tone(320, 0.16, "triangle", 0.05, 540); },
  star() { [880, 1174, 1568].forEach((f, i) => this.tone(f, 0.22, "sine", 0.07, 0)); this.tone(2093, 0.18, "triangle", 0.03); },
  crash() { this.burst(0.45, 0.35, 180, 0.6, "lowpass", 50); this.tone(140, 0.32, "sawtooth", 0.08, 55); },
  record() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.28, "triangle", 0.08, 0)); },
};

function updateMuteButton() {
  const btn = $("ir-mute");
  if (!btn) return;
  btn.setAttribute("aria-pressed", muted ? "true" : "false");
  btn.textContent = muted ? "\u{1F507}" : "\u{1F50A}";
}

// ---------- path ----------
const pathPts = [{ x: 0, z: 0, h: 0 }];
function curvature(s) {
  const intro = 1 - smoothstep(12, 80, s);
  const k = Math.sin(s * 0.0115) * 0.015 + Math.sin(s * 0.0031 + 0.9) * 0.009;
  return k * (1 - intro * 0.7);
}
function buildPathTo(s) {
  while (pathPts.length < s + 3) {
    const prev = pathPts[pathPts.length - 1];
    const h = prev.h + curvature(pathPts.length - 1);
    pathPts.push({ x: prev.x + Math.sin(h), z: prev.z - Math.cos(h), h });
  }
}
function samplePath(s) {
  const c = Math.max(0, s);
  buildPathTo(c);
  const i = Math.floor(c);
  const t = c - i;
  const a = pathPts[i];
  const b = pathPts[Math.min(pathPts.length - 1, i + 1)];
  return {
    x: lerp(a.x, b.x, t),
    z: lerp(a.z, b.z, t),
    h: lerp(a.h, b.h, t),
  };
}
function halfWidth(s) {
  const n = Math.sin(s * 0.0062) * 0.55 + Math.sin(s * 0.0025 + 1.7) * 0.45;
  const lake = smoothstep(0.32, 0.84, n);
  const river = 4.6 + lake * 11.5;
  const intro = 1 - smoothstep(16, 58, s);
  return river * (1 - intro) + 13 * intro;
}
function frameAt(s) {
  const p = samplePath(s);
  return { ...p, rx: Math.cos(p.h), rz: Math.sin(p.h) };
}

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function chunkContent(i, set) {
  const rand = mulberry(i * 9176 + 91);
  const s0 = i * CHUNK;
  const near = [];
  const far = [];
  const rocks = [];
  const reeds = [];
  const logs = [];
  const snowmen = [];
  const stars = [];
  for (const side of [-1, 1]) {
    for (let t = 0; t < set.near; t++) {
      const s = s0 + (t + rand()) / set.near * CHUNK;
      const hw = halfWidth(s);
      near.push({
        s,
        lat: side * (hw + 1.05 + rand() * (2.2 + rand() * 5.5)),
        rot: rand() * Math.PI * 2,
        tilt: (rand() - 0.5) * 0.22,
        sc: 0.85 + rand() * 1.15,
        snow: rand(),
      });
    }
    for (let t = 0; t < set.far; t++) {
      const s = s0 + rand() * CHUNK;
      const hw = halfWidth(s);
      far.push({
        s,
        lat: side * (hw + 7 + rand() * (10 + rand() * 18)),
        rot: rand() * Math.PI * 2,
        tilt: (rand() - 0.5) * 0.16,
        sc: 1.1 + rand() * 1.8,
        snow: rand(),
      });
    }
    for (let r = 0; r < 2; r++) {
      const s = s0 + rand() * CHUNK;
      rocks.push({
        s,
        lat: side * (halfWidth(s) + 0.15 + rand() * 3.2),
        rot: rand() * 6,
        sc: 0.28 + rand() * 0.95,
        bury: rand(),
      });
    }
    for (let r = 0; r < 3; r++) {
      const s = s0 + rand() * CHUNK;
      reeds.push({
        s,
        lat: side * (halfWidth(s) - 0.15 + rand() * 1.35),
        rot: rand() * Math.PI,
        sc: 0.55 + rand() * 0.7,
      });
    }
    if (rand() < 0.85) {
      const s = s0 + rand() * CHUNK;
      logs.push({
        s,
        lat: side * (halfWidth(s) + 0.35 + rand() * 1.6),
        rot: rand() * 0.5,
        sc: 0.75 + rand() * 0.7,
      });
    }
  }
  if (i >= 1) {
    const s = s0 + CHUNK * 0.58;
    const usable = Math.max(1.4, halfWidth(s) - 1.15);
    const roll = rand();
    const wantRow = i > 3 && usable < 6.4 && roll < Math.min(0.5, 0.12 + i * 0.02);
    if (wantRow) {
      const gap = (rand() - 0.5) * usable * 0.25;
      [ -usable * 0.66, gap, usable * 0.66 ].forEach((lat, n) => {
        snowmen.push({ id: "m" + i + "r" + n, s: s + (n - 1) * 0.8, lat, sc: 0.86 });
      });
    } else if (roll < 0.42 && i > 2) {
      const mid = (rand() - 0.5) * usable * 0.35;
      const sep = 1.45 + rand() * 0.55;
      snowmen.push({ id: "m" + i + "a", s, lat: clamp(mid - sep, -usable, usable), sc: 0.9 });
      snowmen.push({ id: "m" + i + "b", s: s + 0.6, lat: clamp(mid + sep, -usable, usable), sc: 0.92 });
    } else {
      snowmen.push({
        id: "m" + i,
        s,
        lat: (rand() * 2 - 1) * usable * 0.82,
        sc: 0.8 + rand() * 0.32,
      });
    }
    const lineLat = (rand() * 2 - 1) * Math.min(usable, 3.2) * 0.45;
    const high = rand() < 0.4;
    for (let k = 0; k < 5; k++) {
      const arc = high ? Math.sin((k / 4) * Math.PI) * 1.2 : 0;
      stars.push({
        id: "s" + i + ":" + k,
        s: s0 + 6 + k * 3.3,
        lat: lineLat,
        y: 1.05 + arc,
      });
    }
  }
  return { near, far, rocks, reeds, logs, snowmen, stars };
}

// ---------- scene ----------
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: Q >= 2,
  alpha: false,
  powerPreference: "high-performance",
  failIfMajorPerformanceCaveat: false,
});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = Q >= 2;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0xd7e4f0, 1);

const FOG = 0xd7e4f0;
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(FOG, 0.014);
scene.background = new THREE.Color(FOG);
const camera = new THREE.PerspectiveCamera(46, 1, 0.05, 480);
scene.add(camera);

const hemi = new THREE.HemisphereLight(0xe7f2fb, 0x9aa6b2, 1.25);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff3df, 0.55);
sun.position.set(40, 11, -16);
const rim = new THREE.DirectionalLight(0xd5e4f4, 0.38);
rim.position.set(-26, 6, 20);
scene.add(rim);
scene.add(rim.target);
sun.castShadow = Q >= 2;
sun.shadow.mapSize.set(Q >= 2 ? 2048 : 1024, Q >= 2 ? 2048 : 1024);
sun.shadow.radius = Q >= 2 ? 3 : 1;
sun.shadow.camera.near = 0.5;
sun.shadow.camera.far = 48;
sun.shadow.camera.left = -12;
sun.shadow.camera.right = 12;
sun.shadow.camera.top = 12;
sun.shadow.camera.bottom = -12;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.04;
scene.add(sun);
scene.add(sun.target);

const holder = new THREE.Group();
holder.rotation.order = "YXZ";
scene.add(holder);

let maps = null;
let modelRoot = null;
let mixer = null;
let actions = {};
let activeName = "";
const modelCache = {};
let modelToken = 0;

const collected = new Set();
let treesMesh = null;
let trunkMesh = null;
let rockMesh = null;
let snowmanMesh = null;
let starMesh = null;
let terrain = null;
let ground = null;
let mountains = null;
let mtnAnchor = new THREE.Vector3();
let entities = { trees: [], rocks: [], snowmen: [], stars: [] };
let windowKey = "";

let mode = "boot"; // boot, menu, play, fall, over, pause
let s = 0;
let lat = 0;
let latV = 0;
let y = 0;
let vy = 0;
let speed = 0;
let grounded = true;
let stars = 0;
let score = 0;
let shake = 0;
let fallT = 0;
let newRecord = false;
let camInit = false;
const camPos = new THREE.Vector3(0, 2.4, 8);
const lookAt = new THREE.Vector3();
const desired = new THREE.Vector3();
const lookDesired = new THREE.Vector3();
const heroPt = new THREE.Vector3();
const drawSize = new THREE.Vector2();
const reflSky = new THREE.Color(0x9eb4c4);
const clock = new THREE.Clock();
let fpsFrames = 0;
let fpsTime = 0;
let fps = 0;

const keys = { left: false, right: false };
let touchLeft = false;
let touchRight = false;
let touchSteer = 0;
let jumpQueued = false;

function qualitySettings() {
  // Low is the phone path: no shadows, no reflection, no bloom, fewer trees.
  if (Q <= 0) return { near: 3, far: 6, ahead: 130, snow: 180, fog: 0.008, dpr: 1, shadows: false, lod: "lod1", reflect: false, bloom: false };
  if (Q === 1) return { near: 6, far: 12, ahead: 180, snow: 340, fog: 0.0055, dpr: 1.15, shadows: false, lod: "lod1", reflect: false, bloom: false };
  return { near: 10, far: 20, ahead: 240, snow: 640, fog: 0.0034, dpr: 1.5, shadows: true, lod: "lod0", reflect: true, bloom: true };
}

function qLabel() {
  return ["Low", "Medium", "High"][Q];
}

function resize() {
  const w = Math.max(2, stage.clientWidth);
  const h = Math.max(2, stage.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, qualitySettings().dpr);
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (composer) {
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);
  }
  if (reflTarget) {
    const rw = Q >= 2 ? Math.min(768, Math.max(320, w)) : 256;
    const rh = Q >= 2 ? Math.min(432, Math.max(180, h)) : 144;
    reflTarget.setSize(rw, rh);
  }
  if (gtaoPass) gtaoPass.setSize(w * dpr, h * dpr);
}

function portrait() {
  return canvas.clientWidth / Math.max(1, canvas.clientHeight) < 0.95;
}

function loadTexture(path, colorSpace) {
  const loader = new THREE.TextureLoader();
  return new Promise((resolve, reject) => {
    loader.load(url(path), (tex) => {
      tex.colorSpace = colorSpace;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = Q >= 2 ? 8 : 2;
      resolve(tex);
    }, undefined, reject);
  });
}

async function loadMaps() {
  const rgbe = new RGBELoader();
  const names = Object.keys(TEX).filter((k) => k !== "hdri");
  const loaded = await Promise.all(names.map((k) => loadTexture(
    TEX[k],
    /Color$|^pine$|^reeds$|^dirt$/.test(k) ? THREE.SRGBColorSpace : THREE.LinearSRGBColorSpace,
  )));
  const hdri = await rgbe.loadAsync(url(TEX.hdri));
  maps = Object.fromEntries(names.map((k, i) => [k, loaded[i]]));
  maps.hdri = hdri;
  maps.hdri.mapping = THREE.EquirectangularReflectionMapping;
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  scene.environment = pmrem.fromEquirectangular(maps.hdri).texture;
  scene.background = maps.hdri;
  scene.backgroundBlurriness = 0.38;
  scene.backgroundIntensity = 0.82;
  scene.environmentIntensity = 0.78;
  scene.backgroundRotation.y = 3.6;
  scene.environmentRotation.y = 3.6;
  pmrem.dispose();
}

function makeStandard(colorName, roughName, normalName, extra) {
  const mat = new THREE.MeshStandardMaterial({
    map: maps[colorName],
    roughnessMap: maps[roughName],
    normalMap: maps[normalName],
    roughness: 1,
    metalness: 0,
    ...extra,
  });
  return mat;
}

function coloredGeo(geo, color) {
  const c = new THREE.Color(color);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return geo;
}

function makePine(tiers, perTier, crossed) {
  const cards = [];
  const aim = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  for (let t = 0; t < tiers; t++) {
    const k = t / Math.max(1, tiers - 1);
    const y = 0.7 + k * (2.6 + tiers * 0.34);
    const len = 1.65 * (1 - k * 0.62);
    const wid = len * 0.78;
    for (let b = 0; b < perTier; b++) {
      const ang = (b / perTier) * Math.PI * 2 + t * 0.45;
      aim.set(Math.cos(ang), -0.22 - k * 0.38, Math.sin(ang)).normalize();
      const twists = crossed ? [0, Math.PI / 2] : [0.4];
      for (const tw of twists) {
        const card = new THREE.PlaneGeometry(wid, len);
        card.translate(0, len * 0.5, 0);
        card.rotateY(tw);
        card.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, aim));
        card.translate(0, y, 0);
        cards.push(card);
      }
    }
  }
  const foliage = mergeGeometries(cards);
  foliage.computeVertexNormals();
  return foliage;
}

function buildProps() {
  const foliage = makePine(8, 6, true);
  const farFoliage = makePine(4, 5, false);
  const trunk = new THREE.CylinderGeometry(0.055, 0.15, 2.6, 7);
  trunk.translate(0, 1.3, 0);

  const rock = new THREE.IcosahedronGeometry(1, 1);
  const rp = rock.attributes.position;
  for (let i = 0; i < rp.count; i++) {
    const x = rp.getX(i);
    const yv = rp.getY(i);
    const z = rp.getZ(i);
    const n = 0.72 + 0.28 * Math.sin(x * 6.5 + yv * 4.2) * Math.cos(z * 5.4 + x);
    rp.setXYZ(i, x * n, Math.abs(yv) * n * 0.62, z * n);
  }
  rock.computeVertexNormals();

  const body = mergeGeometries([
    new THREE.SphereGeometry(0.48, 14, 10).translate(0, 0.42, 0),
    new THREE.SphereGeometry(0.34, 14, 10).translate(0, 1.02, 0),
    new THREE.SphereGeometry(0.22, 12, 8).translate(0, 1.48, 0),
  ]);
  body.computeVertexNormals();
  const trim = [];
  const add = (geo, color, x, yv, z, rotX) => {
    if (rotX) geo.rotateX(rotX);
    geo.translate(x, yv, z);
    trim.push(coloredGeo(geo, color));
  };
  add(new THREE.CylinderGeometry(0.18, 0.19, 0.07, 8), 0x1a1a1a, 0, 1.66, 0);
  add(new THREE.CylinderGeometry(0.11, 0.12, 0.26, 8), 0x111111, 0, 1.82, 0);
  add(new THREE.ConeGeometry(0.05, 0.34, 6), 0xe07020, 0, 1.48, 0.22, Math.PI / 2);
  const armL = new THREE.CylinderGeometry(0.022, 0.028, 0.62, 5);
  armL.rotateZ(Math.PI / 2.5);
  armL.translate(-0.46, 1.05, 0);
  trim.push(coloredGeo(armL, 0x4a3420));
  const armR = new THREE.CylinderGeometry(0.022, 0.028, 0.62, 5);
  armR.rotateZ(-Math.PI / 2.5);
  armR.translate(0.46, 1.05, 0);
  trim.push(coloredGeo(armR, 0x4a3420));
  add(new THREE.SphereGeometry(0.045, 6, 5), 0x1c1c1c, 0, 1.05, 0.32);
  add(new THREE.SphereGeometry(0.04, 6, 5), 0x1c1c1c, 0, 0.78, 0.44);
  const scarf = new THREE.TorusGeometry(0.2, 0.045, 6, 12, Math.PI * 1.55);
  scarf.rotateX(Math.PI / 2.2);
  scarf.translate(0, 1.24, 0.02);
  trim.push(coloredGeo(scarf, 0xb4232a));
  const trimGeo = mergeGeometries(trim, false);
  trimGeo.computeVertexNormals();

  const bauble = new THREE.SphereGeometry(0.2, Q >= 2 ? 28 : 14, Q >= 2 ? 20 : 10);
  const cap = new THREE.CylinderGeometry(0.045, 0.062, 0.07, 8);
  cap.translate(0, 0.2, 0);
  const hook = new THREE.TorusGeometry(0.045, 0.012, 6, 10, Math.PI);
  hook.translate(0, 0.26, 0);
  const capGeo = mergeGeometries([cap, hook]);
  const glowMap = glowDisc();
  const glowA = new THREE.PlaneGeometry(0.62, 0.62);
  const glowB = glowA.clone();
  glowB.rotateY(Math.PI / 2);
  const starGlowGeo = mergeGeometries([glowA, glowB]);
  starGlowGeo.userData.map = glowMap;

  const foliageMat = new THREE.MeshStandardMaterial({
    map: maps.pine,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
    roughness: 0.82,
    metalness: 0,
  });
  const trunkMat = makeStandard("barkColor", "barkRough", "barkNormal", { roughness: 0.92, color: 0xc8b8a4 });
  trunkMat.map.repeat.set(1, 3);
  const rockMat = makeStandard("rockColor", "rockRough", "rockNormal", { roughness: 0.9, color: 0xc5ced4 });
  const snowmanMat = makeStandard("snowColor", "snowRough", "snowNormal", { roughness: 0.82, color: 0xf7fbff });
  const trimMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.02 });
  const reedMat = new THREE.MeshStandardMaterial({
    map: maps.reeds,
    alphaTest: 0.25,
    side: THREE.DoubleSide,
    roughness: 0.9,
  });
  baubleMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: Q >= 2 ? 0.04 : 0.62,
    roughness: Q >= 2 ? 0.06 : 0.22,
    transmission: Q >= 2 ? 0.86 : 0,
    thickness: 0.4,
    ior: 1.52,
    envMapIntensity: 1.15,
    transparent: Q >= 2,
    emissive: new THREE.Color(0xfff1d2),
    emissiveIntensity: 0.08,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0xc6a15a,
    metalness: 1,
    roughness: 0.28,
    envMapIntensity: 0.8,
  });
  const starGlowMat = new THREE.MeshBasicMaterial({
    map: starGlowGeo.userData.map,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
    opacity: 0.45,
  });
  const reedA = new THREE.PlaneGeometry(0.45, 1.05);
  reedA.translate(0, 0.52, 0);
  const reedB = reedA.clone();
  reedB.rotateY(0.9);
  const reedGeo = mergeGeometries([reedA, reedB]);

  const logGeo = new THREE.CylinderGeometry(0.11, 0.16, 2.2, 6);
  logGeo.rotateZ(Math.PI / 2);
  logGeo.translate(0, 0.14, 0);
  treesMesh = new THREE.InstancedMesh(foliage, foliageMat, 280);
  farMesh = new THREE.InstancedMesh(farFoliage, foliageMat, 560);
  trunkMesh = new THREE.InstancedMesh(trunk, trunkMat, 280);
  rockMesh = new THREE.InstancedMesh(rock, rockMat, 200);
  logMesh = new THREE.InstancedMesh(logGeo, trunkMat, 80);
  snowmanMesh = new THREE.InstancedMesh(body, snowmanMat, 36);
  snowmanTrim = new THREE.InstancedMesh(trimGeo, trimMat, 36);
  reedMesh = new THREE.InstancedMesh(reedGeo, reedMat, 280);
  starMesh = new THREE.InstancedMesh(bauble, baubleMat, 60);
  capMesh = new THREE.InstancedMesh(capGeo, capMat, 60);
  starGlow = new THREE.InstancedMesh(starGlowGeo, starGlowMat, 60);
  for (const m of [treesMesh, farMesh, trunkMesh, rockMesh, logMesh, snowmanMesh, snowmanTrim, reedMesh, starMesh, capMesh, starGlow]) {
    m.frustumCulled = false;
    m.count = 0;
    scene.add(m);
  }
  snowmanMesh.castShadow = true;
  snowmanMesh.receiveShadow = true;
  trunkMesh.castShadow = false;

  const dot = softDot();
  snowPoints = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({
    color: 0xf7fbff, size: 0.038, map: dot, transparent: true, depthWrite: false, opacity: 0.72, sizeAttenuation: true,
  }));
  scene.add(snowPoints);
  driftPoints = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({
    color: 0xf4f8ff, size: 0.11, map: dot, transparent: true, depthWrite: false, opacity: 0.28, sizeAttenuation: true,
  }));
  scene.add(driftPoints);
  sprayPoints = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({
    color: 0xe7f3fb, size: 0.055, map: dot, transparent: true, depthWrite: false, opacity: 0.45, sizeAttenuation: true,
  }));
  scene.add(sprayPoints);
  allocWeather();

  trailGeo = new THREE.BufferGeometry();
  trailPos = new Float32Array(TN * 4 * 3);
  trailAlpha = new Float32Array(TN * 4);
  trailGeo.setAttribute("position", new THREE.BufferAttribute(trailPos, 3));
  trailGeo.setAttribute("aAlpha", new THREE.BufferAttribute(trailAlpha, 1));
  const trailIdx = [];
  for (let i = 0; i < TN - 1; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    trailIdx.push(a, a + 1, b, a + 1, b + 1, b);
    trailIdx.push(a + 2, a + 3, b + 2, a + 3, b + 3, b + 2);
  }
  trailGeo.setIndex(trailIdx);
  trailMesh = new THREE.Mesh(trailGeo, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    vertexShader: "attribute float aAlpha; varying float vA; void main(){ vA = aAlpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying float vA; void main(){ gl_FragColor = vec4(0.62, 0.74, 0.84, vA * 0.42); }",
  }));
  trailMesh.frustumCulled = false;
  trailMesh.renderOrder = 2;
  scene.add(trailMesh);

  const dirtMat = new THREE.MeshBasicMaterial({
    map: maps.dirt,
    transparent: true,
    depthWrite: false,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  lens = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.05), dirtMat);
  lens.position.set(0, 0, -0.9);
  lens.renderOrder = 10;
  camera.add(lens);

  const blobGeo = new THREE.CircleGeometry(0.72, 20);
  blob = new THREE.Mesh(blobGeo, new THREE.MeshBasicMaterial({ color: 0x243038, transparent: true, opacity: 0.16, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2;
  blob.renderOrder = 1;
  scene.add(blob);
}

let farMesh = null;
let snowmanTrim = null;
let starGlow = null;
let capMesh = null;
let logMesh = null;
let baubleMat = null;
let reedMesh = null;
let gtaoPass = null;
let gradePass = null;
let driftPoints = null;
let driftPos = null;
let lens = null;
let ridge = null;
let ridgeMat = null;
let composer = null;
let reflTarget = null;
let reflCam = null;
let iceUniforms = null;

function hash2(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x, z) {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi);
  const b = hash2(xi + 1, zi);
  const c = hash2(xi, zi + 1);
  const d = hash2(xi + 1, zi + 1);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
function fbm(x, z) {
  let a = 0;
  let f = 0.015;
  let amp = 1;
  let sum = 0;
  for (let i = 0; i < 5; i++) {
    a += amp * vnoise(x * f, z * f);
    sum += amp;
    f *= 2.05;
    amp *= 0.5;
  }
  return a / sum;
}
function snowBump(x, z) {
  return Math.sin(x * 0.33 + z * 0.17) * 0.7 + Math.sin(x * 0.91 - z * 0.42) * 0.32 + Math.sin(x * 2.1 + z * 1.6) * 0.14;
}

function glowDisc() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 62);
  grd.addColorStop(0, "rgba(255,236,180,0.95)");
  grd.addColorStop(0.28, "rgba(255,196,70,0.45)");
  grd.addColorStop(0.62, "rgba(255,170,40,0.12)");
  grd.addColorStop(1, "rgba(255,160,30,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function tuneIce(mat) {
  iceUniforms = {
    reflMap: { value: null },
    bubbleMap: { value: maps.bubbles },
    useRefl: { value: 0 },
    screenSize: { value: new THREE.Vector2(1280, 720) },
  };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, iceUniforms);
    shader.fragmentShader = "uniform sampler2D reflMap;\nuniform sampler2D bubbleMap;\nuniform float useRefl;\nuniform vec2 screenSize;\n" + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
      float across = abs(vMapUv.y - 1.1);
      float center = smoothstep(0.9, 0.12, across);
      vec3 shore = vec3(0.62, 0.74, 0.78);
      vec3 deep = vec3(0.05, 0.22, 0.26);
      diffuseColor.rgb = mix(shore, diffuseColor.rgb, 0.28);
      diffuseColor.rgb = mix(diffuseColor.rgb, deep, center * 0.78);
      vec3 bubbles = texture2D(bubbleMap, vMapUv * 2.8).rgb;
      float bubble = smoothstep(0.52, 0.82, bubbles.b);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.75, 0.78), bubble * (0.18 + center * 0.28));
      float crack = smoothstep(0.58, 0.88, texture2D(bubbleMap, vMapUv * 4.4).r);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.35, 0.55, 0.58), crack * 0.55);
      float dustN = texture2D(bubbleMap, vMapUv * vec2(0.16, 0.55)).g;
      float dust = smoothstep(0.74, 0.9, dustN);
      dust *= smoothstep(0.15, 0.55, across);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.94, 0.96, 0.97), dust * 0.72);`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
      float acrossR = abs(vMapUv.y - 1.1);
      float crackR = smoothstep(0.58, 0.88, texture2D(bubbleMap, vMapUv * 4.4).r);
      float dustR = smoothstep(0.74, 0.9, texture2D(bubbleMap, vMapUv * vec2(0.16, 0.55)).g);
      dustR *= smoothstep(0.15, 0.55, acrossR);
      roughnessFactor = mix(0.58, 0.72, roughnessFactor);
      roughnessFactor = mix(roughnessFactor, 0.55, crackR * 0.45);
      roughnessFactor = mix(roughnessFactor, 0.92, dustR);`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `#include <opaque_fragment>
      if (useRefl > 0.5) {
        vec2 suv = clamp(gl_FragCoord.xy / screenSize, vec2(0.002), vec2(0.998));
        vec3 refl = texture2D(reflMap, vec2(suv.x, 1.0 - suv.y)).rgb;
        float fres = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.1);
        float bright = max(refl.r, max(refl.g, refl.b));
        if (bright > 0.32) refl *= 0.03;
        refl = min(refl, vec3(0.28));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, refl, fres * 0.28 + 0.04);
      }`);
  };
  mat.customProgramCacheKey = () => "ice-v10";
  if (reflTarget) iceUniforms.reflMap.value = reflTarget.texture;
}

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    time: { value: 0 },
  },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float time;
    varying vec2 vUv;
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float vig = smoothstep(0.95, 0.4, length(vUv - 0.5));
      c *= mix(0.94, 1.0, vig);
      float grain = fract(sin(dot(vUv * vec2(1280.0, 720.0) + time, vec2(12.9898, 78.233))) * 43758.5453);
      c += (grain - 0.5) * 0.03;
      gl_FragColor = vec4(c, 1.0);
    }
  `,
};

function setupEffects() {
  reflTarget = new THREE.WebGLRenderTarget(640, 360);
  reflTarget.texture.colorSpace = THREE.SRGBColorSpace;
  reflCam = new THREE.PerspectiveCamera(46, 1, 0.05, 420);
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  if (Q >= 2) {
    try {
      gtaoPass = new GTAOPass(scene, camera, 512, 512);
      gtaoPass.blendIntensity = 0.28;
      composer.addPass(gtaoPass);
    } catch (err) {
      gtaoPass = null;
    }
  }
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.012, 0.16, 0.94));
  gradePass = new ShaderPass(GradeShader);
  composer.addPass(gradePass);
  resize();
}

function rebuildRidges(s0, s1) {
  const along = 42;
  const across = 16;
  const pos = [];
  const uv = [];
  const idx = [];
  function pushSide(sign) {
    const base = pos.length / 3;
    for (let i = 0; i < along; i++) {
      const d = lerp(s0, s1, i / (along - 1));
      const f = frameAt(d);
      for (let j = 0; j < across; j++) {
        const t = j / (across - 1);
        const dist = halfWidth(d) + 24 + t * 72;
        const x = f.x + f.rx * sign * dist;
        const z = f.z + f.rz * sign * dist;
        const n = fbm(x, z);
        const rise = smoothstep(0.08, 0.92, t);
        const h = rise * rise * (18 + n * 46) + snowBump(x, z) * 0.2;
        pos.push(x, h, z);
        uv.push(x * 0.02, z * 0.02);
      }
    }
    for (let i = 0; i < along - 1; i++) {
      for (let j = 0; j < across - 1; j++) {
        const a = base + i * across + j;
        if (sign > 0) idx.push(a, a + 1, a + across, a + 1, a + across + 1, a + across);
        else idx.push(a, a + across, a + 1, a + 1, a + across, a + across + 1);
      }
    }
  }
  pushSide(1);
  pushSide(-1);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  if (!ridge) {
    ridgeMat = new THREE.ShaderMaterial({
      uniforms: {
        rockMap: { value: maps.rockColor },
        snowMap: { value: maps.snowColor },
        sunDir: { value: new THREE.Vector3(0.86, 0.26, -0.43).normalize() },
        fogColor: { value: new THREE.Color(FOG) },
        fogDensity: { value: scene.fog.density },
      },
      vertexShader: `
        varying vec3 vN;
        varying vec3 vW;
        varying vec2 vUv;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          vW = w.xyz;
          vN = normalize(mat3(modelMatrix) * normal);
          vUv = uv;
          gl_Position = projectionMatrix * viewMatrix * w;
        }
      `,
      fragmentShader: `
        uniform sampler2D rockMap;
        uniform sampler2D snowMap;
        uniform vec3 sunDir;
        uniform vec3 fogColor;
        uniform float fogDensity;
        varying vec3 vN;
        varying vec3 vW;
        varying vec2 vUv;
        void main() {
          float slope = smoothstep(0.28, 0.72, vN.y);
          float peak = smoothstep(6.0, 22.0, vW.y);
          float snow = max(slope, peak);
          vec3 rock = texture2D(rockMap, vW.xz * 0.035).rgb;
          vec3 sn = texture2D(snowMap, vW.xz * 0.06).rgb;
          vec3 col = mix(rock * vec3(0.72, 0.78, 0.84), sn, snow);
          float ndl = clamp(dot(normalize(vN), sunDir), 0.0, 1.0);
          col *= 0.42 + ndl * 0.85;
          float dist = length(cameraPosition - vW);
          float fog = clamp(1.0 - exp(-dist * 0.0026), 0.0, 0.55);
          gl_FragColor = vec4(mix(col, fogColor, fog), 1.0);
        }
      `,
    });
    ridge = new THREE.Mesh(geo, ridgeMat);
    ridge.frustumCulled = false;
    ridge.receiveShadow = true;
    scene.add(ridge);
  } else {
    ridge.geometry.dispose();
    ridge.geometry = geo;
  }
  if (ridgeMat) ridgeMat.uniforms.fogDensity.value = scene.fog.density;
}

function softDot() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.45, "rgba(255,255,255,0.55)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

let snowPoints = null;
let sprayPoints = null;
let snowPos = null;
let sprayPos = null;
let sprayLife = null;
let sprayVel = null;
let trailGeo = null;
let trailPos = null;
let trailAlpha = null;
let trailMesh = null;
let blob = null;
const TN = 26;
const trail = Array.from({ length: TN }, () => ({ x: 0, z: 0, rx: 1, rz: 0, a: 0 }));
let trailCursor = 0;
let trailDist = 0;
let sprayAcc = 0;

function allocWeather() {
  const n = qualitySettings().snow;
  snowPos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) resetFlake(i, true);
  snowPoints.geometry.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
  const dn = Math.max(24, Math.floor(n * 0.28));
  driftPos = new Float32Array(dn * 3);
  for (let i = 0; i < dn; i++) resetDrift(i);
  if (driftPoints) driftPoints.geometry.setAttribute("position", new THREE.BufferAttribute(driftPos, 3));
  const sn = 70;
  sprayPos = new Float32Array(sn * 3);
  sprayLife = new Float32Array(sn);
  sprayVel = new Float32Array(sn * 3);
  sprayPoints.geometry.setAttribute("position", new THREE.BufferAttribute(sprayPos, 3));
}

function resetFlake(i, first) {
  const box = 22;
  const layer = i % 3;
  snowPos[i * 3] = (Math.random() - 0.5) * box * (0.55 + layer * 0.28);
  snowPos[i * 3 + 1] = first ? Math.random() * (6 + layer * 3) : 7 + layer * 2 + Math.random() * 3;
  snowPos[i * 3 + 2] = (Math.random() - 0.5) * box * (0.55 + layer * 0.28);
}

function resetDrift(i) {
  driftPos[i * 3] = (Math.random() - 0.5) * 16;
  driftPos[i * 3 + 1] = 0.08 + Math.random() * 0.55;
  driftPos[i * 3 + 2] = (Math.random() - 0.5) * 16;
}

function featherMaterial(src, meshName) {
  if (!src) return src;
  if (src.userData && src.userData.feather) return src;
  const extra = /extra|feather|card/i.test(src.name || "") || /extra|feather|card/i.test(meshName);
  // Legs, toes and feather cards live on PavaExtras. A physical sheen plus that
  // metalness map turned them into black sticks and hid the toes. Keep the
  // authored colour and normal, force them dielectric, and cut out with alphaTest.
  if (extra) {
    const mat = new THREE.MeshStandardMaterial();
    THREE.MeshStandardMaterial.prototype.copy.call(mat, src);
    mat.name = src.name || "";
    mat.map = src.map || null;
    mat.normalMap = src.normalMap || null;
    if (src.normalScale) mat.normalScale.copy(src.normalScale);
    mat.roughnessMap = src.roughnessMap || null;
    mat.metalnessMap = null;
    mat.metalness = 0;
    mat.roughness = 0.72;
    mat.side = THREE.DoubleSide;
    mat.transparent = false;
    mat.alphaTest = 0.5;
    mat.depthWrite = true;
    mat.envMapIntensity = 0.4;
    if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace;
    if (mat.normalMap) mat.normalMap.colorSpace = THREE.NoColorSpace;
    mat.userData.feather = true;
    return mat;
  }
  const phys = new THREE.MeshPhysicalMaterial();
  // copy() on MeshPhysicalMaterial reads sheen fields a Standard material does not have.
  THREE.MeshStandardMaterial.prototype.copy.call(phys, src);
  phys.name = src.name || "";
  phys.normalMap = src.normalMap || null;
  if (src.normalScale) phys.normalScale.copy(src.normalScale);
  phys.roughnessMap = src.roughnessMap || null;
  phys.metalnessMap = src.metalnessMap || null;
  phys.map = src.map || null;
  // A light sheen only. A stronger cool sheen turned the eye into a plastic mask.
  phys.sheen = 0.08;
  phys.sheenRoughness = 0.86;
  phys.sheenColor = new THREE.Color(0xf3ece4);
  phys.envMapIntensity = 0.5;
  if (phys.map) phys.map.colorSpace = THREE.SRGBColorSpace;
  if (phys.normalMap) phys.normalMap.colorSpace = THREE.NoColorSpace;
  phys.userData.feather = true;
  return phys;
}

function lockRoot(clip, keepY) {
  const tracks = clip.tracks.map((track) => {
    if (track.name !== "root.position") return track;
    const values = new Float32Array(track.values);
    for (let i = 0; i < values.length; i += 3) {
      values[i] = 0;
      if (!keepY) values[i + 1] = 0;
      values[i + 2] = 0;
    }
    return new THREE.VectorKeyframeTrack(track.name, new Float32Array(track.times), values);
  });
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}

function prepareModel(gltf) {
  if (gltf.userData.ready) return;
  gltf.userData.clips = {};
  for (const name of CLIPS) {
    const src = THREE.AnimationClip.findByName(gltf.animations, name);
    if (!src) throw new Error("Missing animation " + name);
    // Root XZ is removed so the run stays on the track. Jump Y is removed too; physics lifts her.
    // Other clips keep root Y (the floor fix lives there). Never call skeleton.pose().
    gltf.userData.clips[name] = lockRoot(src, name !== "Jump");
  }
  // Any number of skinned meshes share one skeleton. Feather cards (PavaExtras) stay double-sided.
  // New GLBs can replace the files in PAVA_MODELS without changing this loader.
  let skinned = 0;
  gltf.scene.traverse((obj) => {
    if (!obj.isMesh) return;
    if (obj.isSkinnedMesh) skinned += 1;
    obj.frustumCulled = false;
    obj.castShadow = Q >= 2;
    obj.receiveShadow = true;
    const list = Array.isArray(obj.material) ? obj.material : [obj.material];
    const next = list.map((m) => featherMaterial(m, obj.name || ""));
    obj.material = Array.isArray(obj.material) ? next : next[0];
  });
  if (skinned < 1) throw new Error("Pava rig has no skinned mesh");
  gltf.scene.scale.setScalar(CHARACTER_SCALE);
  gltf.userData.ready = true;
  gltf.userData.skinned = skinned;
}

async function useModel(lodKey) {
  const token = ++modelToken;
  if (!modelCache[lodKey]) {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    modelCache[lodKey] = await loader.loadAsync(url(PAVA_MODELS[lodKey]));
  }
  if (token !== modelToken) return;
  const gltf = modelCache[lodKey];
  prepareModel(gltf);
  if (modelRoot && modelRoot !== gltf.scene) holder.remove(modelRoot);
  modelRoot = gltf.scene;
  holder.add(modelRoot);
  mixer = new THREE.AnimationMixer(modelRoot);
  actions = {};
  for (const name of CLIPS) {
    const action = mixer.clipAction(gltf.userData.clips[name]);
    action.enabled = true;
    actions[name] = action;
  }
  const keep = activeName && actions[activeName] ? activeName : "Idle";
  activeName = "";
  playClip(keep, { fade: 0 });
  mixer.update(0);
}

function playClip(name, opts = {}) {
  const action = actions[name];
  if (!action) return;
  const once = !!opts.once;
  action.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
  action.clampWhenFinished = once;
  if (activeName === name) {
    if (once) action.reset().play();
    return;
  }
  action.reset().fadeIn(opts.fade ?? 0.16).play();
  if (activeName && actions[activeName]) actions[activeName].fadeOut(opts.fade ?? 0.16);
  activeName = name;
}

function applyQuality(fromUser) {
  const set = qualitySettings();
  renderer.shadowMap.enabled = set.shadows;
  sun.castShadow = set.shadows;
  if (modelRoot) {
    modelRoot.traverse((obj) => {
      if (obj.isMesh) obj.castShadow = set.shadows;
    });
  }
  scene.fog.density = set.fog;
  if (ridgeMat) ridgeMat.uniforms.fogDensity.value = set.fog;
  const shadowSize = Q >= 2 ? 2048 : 1024;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.radius = Q >= 2 ? 3 : 1;
  if (sun.shadow.map) {
    sun.shadow.map.dispose();
    sun.shadow.map = null;
  }
  if (baubleMat) {
    baubleMat.transmission = Q >= 2 ? 0.86 : 0;
    baubleMat.metalness = Q >= 2 ? 0.04 : 0.62;
    baubleMat.roughness = Q >= 2 ? 0.06 : 0.22;
    baubleMat.transparent = Q >= 2;
    baubleMat.needsUpdate = true;
  }
  if (snowPoints) allocWeather();
  windowKey = "";
  const btn = $("ir-q");
  if (btn) btn.textContent = qLabel();
  resize();
  const want = set.lod;
  if (modelRoot && modelCache[want] && modelRoot === modelCache[want].scene) return;
  if (modelRoot || fromUser) useModel(want).catch((err) => showError(err));
}

function Surface() {
  this.pos = [];
  this.uv = [];
  this.nrm = [];
  this.idx = [];
}
Surface.prototype.vert = function (x, yv, z, u, v, nx, ny, nz) {
  this.pos.push(x, yv, z);
  this.uv.push(u, v);
  this.nrm.push(nx, ny, nz);
  return this.pos.length / 3 - 1;
};
Surface.prototype.quad = function (a, b, c, d) {
  this.idx.push(a, b, d, b, c, d);
};
Surface.prototype.geo = function () {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(this.nrm, 3));
  geo.setIndex(this.idx);
  geo.normalizeNormals();
  return geo;
};

function buildTerrain(s0, s1) {
  const ice = new Surface();
  const snow = new Surface();
  const step = 3;
  const samples = [];
  for (let d = s0; d <= s1; d += step) samples.push(d);
  const cols = samples.length;
  const iceEdge = [];
  const lipL = [];
  const lipR = [];
  const bankL = [[], [], []];
  const bankR = [[], [], []];
  const flatL = [];
  const flatR = [];
  for (let i = 0; i < cols; i++) {
    const d = samples[i];
    const f = frameAt(d);
    const hw = halfWidth(d);
    const lift = 0.08 * Math.sin(d * 0.05);
    iceEdge.push(ice.vert(f.x - f.rx * hw, 0.006 + lift * 0.15, f.z - f.rz * hw, d * 0.16, 0, 0, 1, 0));
    iceEdge.push(ice.vert(f.x + f.rx * hw, 0.006 + lift * 0.15, f.z + f.rz * hw, d * 0.16, 2.2, 0, 1, 0));
    const lx = f.x - f.rx * hw;
    const lz = f.z - f.rz * hw;
    const rxp = f.x + f.rx * hw;
    const rzp = f.z + f.rz * hw;
    lipL.push(snow.vert(lx, 0.05 + lift, lz, lx * 0.32, lz * 0.32, 0, 1, 0));
    lipR.push(snow.vert(rxp, 0.05 + lift, rzp, rxp * 0.32, rzp * 0.32, 0, 1, 0));
    const bands = [0.15, 2.4, 7.5];
    const heights = [0.22, 0.85, 0.28];
    for (let b = 0; b < 3; b++) {
      const lat = hw + bands[b];
      const xl = f.x - f.rx * lat;
      const zl = f.z - f.rz * lat;
      const xr = f.x + f.rx * lat;
      const zr = f.z + f.rz * lat;
      bankL[b].push(snow.vert(xl, heights[b] + lift + snowBump(xl, zl), zl, xl * 0.32, zl * 0.32, -f.rx, 1.4, -f.rz));
      bankR[b].push(snow.vert(xr, heights[b] + lift + snowBump(xr, zr), zr, xr * 0.32, zr * 0.32, f.rx, 1.4, f.rz));
    }
    const far = hw + 34;
    const xfl = f.x - f.rx * far;
    const zfl = f.z - f.rz * far;
    const xfr = f.x + f.rx * far;
    const zfr = f.z + f.rz * far;
    flatL.push(snow.vert(xfl, 0.08 + lift + snowBump(xfl, zfl) * 0.35, zfl, xfl * 0.32, zfl * 0.32, 0, 1, 0));
    flatR.push(snow.vert(xfr, 0.08 + lift + snowBump(xfr, zfr) * 0.35, zfr, xfr * 0.32, zfr * 0.32, 0, 1, 0));
  }
  for (let i = 0; i < cols - 1; i++) {
    ice.quad(iceEdge[i * 2], iceEdge[i * 2 + 1], iceEdge[(i + 1) * 2 + 1], iceEdge[(i + 1) * 2]);
    snow.quad(lipL[i], bankL[0][i], bankL[0][i + 1], lipL[i + 1]);
    snow.quad(lipR[i], lipR[i + 1], bankR[0][i + 1], bankR[0][i]);
    snow.quad(bankL[0][i], bankL[1][i], bankL[1][i + 1], bankL[0][i + 1]);
    snow.quad(bankL[1][i], bankL[2][i], bankL[2][i + 1], bankL[1][i + 1]);
    snow.quad(bankL[2][i], flatL[i], flatL[i + 1], bankL[2][i + 1]);
    snow.quad(bankR[0][i], bankR[0][i + 1], bankR[1][i + 1], bankR[1][i]);
    snow.quad(bankR[1][i], bankR[1][i + 1], bankR[2][i + 1], bankR[2][i]);
    snow.quad(bankR[2][i], bankR[2][i + 1], flatR[i + 1], flatR[i]);
  }
  return { ice: ice.geo(), snow: snow.geo() };
}

const dummy = new THREE.Object3D();
const tint = new THREE.Color();

function syncWorld() {
  const set = qualitySettings();
  const a = Math.max(0, Math.floor((s - 24) / CHUNK));
  const b = Math.floor((s + set.ahead) / CHUNK);
  const key = a + ":" + b + ":" + Q;
  if (key === windowKey) return;
  windowKey = key;
  if (terrain) {
    terrain.geometry.dispose();
    ground.geometry.dispose();
  }
  const built = buildTerrain(Math.max(0, s - 18), s + set.ahead);
  if (!terrain) {
    const iceMat = makeStandard("iceColor", "iceRough", "iceNormal", {
      color: 0xc5d5d8,
      metalness: 0,
      roughness: 0.62,
      envMapIntensity: 0,
    });
    iceMat.normalScale.set(0.45, 0.45);
    iceMat.polygonOffset = true;
    iceMat.polygonOffsetFactor = 1;
    iceMat.polygonOffsetUnits = 1;
    tuneIce(iceMat);
    const snowMat = makeStandard("snowColor", "snowRough", "snowNormal", {
      color: 0xf7f8fa,
      roughness: 0.86,
      envMapIntensity: 0.12,
    });
    snowMat.normalScale.set(2.4, 2.4);
    snowMat.emissiveMap = maps.sparkle;
    snowMat.emissive = new THREE.Color(0xf7fbff);
    snowMat.emissiveIntensity = 0.04;
    maps.sparkle.repeat.set(14, 14);
    iceMat.side = THREE.DoubleSide;
    snowMat.side = THREE.DoubleSide;
    terrain = new THREE.Mesh(built.ice, iceMat);
    ground = new THREE.Mesh(built.snow, snowMat);
    terrain.receiveShadow = true;
    ground.receiveShadow = true;
    scene.add(terrain);
    scene.add(ground);
  } else {
    terrain.geometry = built.ice;
    ground.geometry = built.snow;
  }

  const near = [];
  const farTrees = [];
  const rocks = [];
  const reeds = [];
  const logs = [];
  const snowmen = [];
  const starList = [];
  for (let i = a; i <= b; i++) {
    const chunk = chunkContent(i, set);
    near.push(...chunk.near);
    farTrees.push(...chunk.far);
    rocks.push(...chunk.rocks);
    reeds.push(...chunk.reeds);
    logs.push(...chunk.logs);
    snowmen.push(...chunk.snowmen);
    starList.push(...chunk.stars);
  }
  entities = { near, far: farTrees, rocks, reeds, logs, snowmen, stars: starList };
  placeStatic();
  rebuildRidges(Math.max(0, s - 18), s + set.ahead);
}

function placeTree(mesh, list, withTrunk) {
  const n = Math.min(list.length, mesh.instanceMatrix.count);
  mesh.count = n;
  if (withTrunk) trunkMesh.count = n;
  for (let i = 0; i < n; i++) {
    const t = list[i];
    const f = frameAt(t.s);
    dummy.position.set(f.x + f.rx * t.lat, 0, f.z + f.rz * t.lat);
    dummy.rotation.set(t.tilt || 0, t.rot, (t.tilt || 0) * 0.6);
    dummy.scale.setScalar(t.sc);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    if (withTrunk) trunkMesh.setMatrixAt(i, dummy.matrix);
    const frost = 0.72 + t.snow * 0.28;
    tint.setRGB(frost * 0.85, frost * 0.95, frost);
    mesh.setColorAt(i, tint);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  if (withTrunk) trunkMesh.instanceMatrix.needsUpdate = true;
}

function placeStatic() {
  placeTree(treesMesh, entities.near, true);
  placeTree(farMesh, entities.far, false);

  const rockN = Math.min(entities.rocks.length, rockMesh.instanceMatrix.count);
  rockMesh.count = rockN;
  for (let i = 0; i < rockN; i++) {
    const r = entities.rocks[i];
    const f = frameAt(r.s);
    dummy.position.set(f.x + f.rx * r.lat, -0.05 - r.bury * 0.18, f.z + f.rz * r.lat);
    dummy.rotation.set(r.rot, r.rot * 0.7, r.bury);
    dummy.scale.set(r.sc * 1.2, r.sc * 0.65, r.sc);
    dummy.updateMatrix();
    rockMesh.setMatrixAt(i, dummy.matrix);
  }
  rockMesh.instanceMatrix.needsUpdate = true;

  const reedN = Math.min(entities.reeds.length, reedMesh.instanceMatrix.count);
  reedMesh.count = reedN;
  for (let i = 0; i < reedN; i++) {
    const r = entities.reeds[i];
    const f = frameAt(r.s);
    dummy.position.set(f.x + f.rx * r.lat, 0, f.z + f.rz * r.lat);
    dummy.rotation.set(0, r.rot, 0);
    dummy.scale.setScalar(r.sc);
    dummy.updateMatrix();
    reedMesh.setMatrixAt(i, dummy.matrix);
  }
  reedMesh.instanceMatrix.needsUpdate = true;

  const logN = Math.min((entities.logs || []).length, logMesh.instanceMatrix.count);
  logMesh.count = logN;
  for (let i = 0; i < logN; i++) {
    const r = entities.logs[i];
    const f = frameAt(r.s);
    dummy.position.set(f.x + f.rx * r.lat, 0.02, f.z + f.rz * r.lat);
    dummy.rotation.set(0, f.h + r.rot, 0);
    dummy.scale.set(r.sc, r.sc * 0.85, r.sc);
    dummy.updateMatrix();
    logMesh.setMatrixAt(i, dummy.matrix);
  }
  logMesh.instanceMatrix.needsUpdate = true;
  snowmanMesh.castShadow = qualitySettings().shadows;
}

function updateActors(time) {
  const men = entities.snowmen;
  const menN = Math.min(men.length, snowmanMesh.instanceMatrix.count);
  snowmanMesh.count = menN;
  for (let i = 0; i < menN; i++) {
    const m = men[i];
    const f = frameAt(m.s);
    dummy.position.set(f.x + f.rx * m.lat, 0, f.z + f.rz * m.lat);
    dummy.rotation.set(0, -f.h, 0);
    dummy.scale.setScalar(m.sc);
    dummy.updateMatrix();
    snowmanMesh.setMatrixAt(i, dummy.matrix);
    snowmanTrim.setMatrixAt(i, dummy.matrix);
  }
  snowmanMesh.instanceMatrix.needsUpdate = true;
  snowmanTrim.instanceMatrix.needsUpdate = true;
  snowmanTrim.count = menN;

  const list = entities.stars;
  const starN = Math.min(list.length, starMesh.instanceMatrix.count);
  starMesh.count = starN;
  for (let i = 0; i < starN; i++) {
    const st = list[i];
    const got = collected.has(st.id);
    const f = frameAt(st.s);
    const bob = Math.sin(time * 1.6 + i) * 0.06;
    dummy.position.set(f.x + f.rx * st.lat, got ? -20 : st.y + bob, f.z + f.rz * st.lat);
    dummy.rotation.set(0, time * 0.45 + i, 0);
    const sc = got ? 0.001 : 1;
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    starMesh.setMatrixAt(i, dummy.matrix);
    capMesh.setMatrixAt(i, dummy.matrix);
    tint.set(ORNAMENT_TINTS[i % ORNAMENT_TINTS.length]);
    starMesh.setColorAt(i, tint);
    dummy.scale.setScalar(sc * 1.35);
    dummy.updateMatrix();
    starGlow.setMatrixAt(i, dummy.matrix);
  }
  starMesh.instanceMatrix.needsUpdate = true;
  if (starMesh.instanceColor) starMesh.instanceColor.needsUpdate = true;
  capMesh.count = starN;
  capMesh.instanceMatrix.needsUpdate = true;
  starGlow.count = starN;
  starGlow.instanceMatrix.needsUpdate = true;
}

function steerInput() {
  let x = 0;
  if (keys.left) x -= 1;
  if (keys.right) x += 1;
  if (touchLeft) x -= 1;
  if (touchRight) x += 1;
  x += touchSteer;
  return clamp(x, -1, 1);
}

function requestJump() {
  jumpQueued = true;
}

function currentScore() {
  return Math.floor(s) * 10 + stars * 50;
}

function updateHud() {
  score = currentScore();
  if (hudScore.textContent !== String(score)) hudScore.textContent = String(score);
  const dist = Math.floor(s) + " m";
  if (hudDist.textContent !== dist) hudDist.textContent = dist;
  const bestText = String(Math.max(best, score));
  if (mode === "play" && hudBest.textContent !== String(best)) hudBest.textContent = String(best);
  if (hudStars) hudStars.textContent = String(stars);
}

function popText(text) {
  const el = $("ir-pop");
  if (!el) return;
  el.textContent = text;
  el.classList.remove("show");
  void el.offsetWidth;
  el.classList.add("show");
}

function crash() {
  if (mode !== "play") return;
  mode = "fall";
  fallT = 0;
  jumpQueued = false;
  playClip("Fall", { once: true, fade: 0.08 });
  Snd.crash();
  shake = 1;
  stage.classList.add("hit");
  setTimeout(() => stage.classList.remove("hit"), 280);
}

function finishRun() {
  mode = "over";
  score = currentScore();
  newRecord = score > best && score > 0;
  if (newRecord) {
    best = score;
    try { localStorage.setItem(BEST_KEY, String(best)); } catch (e) { /* private mode */ }
    playClip("Celebrate", { fade: 0.35 });
    Snd.record();
  }
  $("ir-score2").textContent = String(score);
  $("ir-dist2").textContent = String(Math.floor(s));
  $("ir-stars2").textContent = String(stars);
  $("ir-best2").textContent = String(best);
  $("ir-new").hidden = !newRecord;
  $("ir-over").hidden = false;
  $("ir-pause").hidden = true;
  stage.classList.remove("playing");
  hudBest.textContent = String(best);
}

function beginRun() {
  s = 0;
  lat = 0;
  latV = 0;
  y = 0;
  vy = 0;
  speed = 11;
  grounded = true;
  stars = 0;
  score = 0;
  shake = 0;
  fallT = 0;
  newRecord = false;
  collected.clear();
  windowKey = "";
  for (const p of trail) p.a = 0;
  mode = "play";
  playClip("Skate", { fade: 0.12 });
  $("ir-start").hidden = true;
  $("ir-over").hidden = true;
  $("ir-pausec").hidden = true;
  $("ir-pause").hidden = false;
  stage.classList.add("playing");
  camInit = false;
  updateHud();
  syncWorld();
}

function showMenu() {
  mode = "menu";
  s = 6;
  lat = 0;
  latV = 0;
  y = 0;
  vy = 0;
  speed = 0;
  grounded = true;
  playClip("Idle", { fade: 0.3 });
  $("ir-start").hidden = false;
  $("ir-over").hidden = true;
  $("ir-pausec").hidden = true;
  $("ir-pause").hidden = true;
  stage.classList.remove("playing");
  windowKey = "";
  syncWorld();
  hudBest.textContent = String(best);
}

function showError(err) {
  console.error(err);
  const status = $("ir-status");
  if (status) status.textContent = "This browser could not start the 3D view. Try another browser, or reload.";
  const go = $("ir-go");
  if (go) go.disabled = true;
}

function placeHero(dt, time) {
  const f = frameAt(s);
  const px = f.x + f.rx * lat;
  const pz = f.z + f.rz * lat;
  holder.position.set(px, y, pz);
  const lean = clamp(-latV * 0.055, -0.4, 0.4);
  const pitch = mode === "play" && !grounded ? -0.18 : speed * 0.003;
  holder.rotation.set(pitch, f.h, lean);
  if (blob) {
    blob.position.set(px - Math.sin(f.h) * 0.18, 0.01, pz + Math.cos(f.h) * 0.18);
    blob.scale.setScalar(0.5);
    blob.visible = grounded && y < 0.2;
    blob.material.opacity = grounded ? 0.22 : 0;
  }

  const port = portrait();
  if (mode === "menu" || mode === "boot") {
    const ang = time * 0.18;
    desired.set(f.x + Math.sin(ang) * 4.6, 2.35, f.z + Math.cos(ang) * 4.6);
    lookDesired.set(px, 1.05, pz);
  } else if (SHOT === "jump" && mode === "pose") {
    desired.set(px + f.rx * 4.4, y + 0.7, pz + f.rz * 4.4);
    lookDesired.set(px, y + 0.85, pz);
  } else if (SHOT === "close") {
    // Three-quarter, low enough that the hat and the toes both stay in frame.
    const front = 3.35;
    const side = 2.55;
    desired.set(
      f.x + Math.sin(f.h) * front + f.rx * side,
      1.05,
      f.z - Math.cos(f.h) * front + f.rz * side,
    );
    lookDesired.set(px, 0.72, pz);
  } else if (SHOT === "beauty") {
    const back = frameAt(Math.max(0, s - 11));
    const ahead = frameAt(s + 22);
    desired.set(back.x + back.rx * 1.2, 5.4, back.z + back.rz * 1.2);
    lookDesired.set(ahead.x, 1.4, ahead.z);
  } else if (SHOT === "card" && mode === "hero") {
    // In front and to her left, so the hat and scarf read in the key art.
    desired.set(f.x + Math.sin(f.h) * 3.15 + f.rx * 1.35, 1.15, f.z - Math.cos(f.h) * 3.15 + f.rz * 1.35);
    lookDesired.set(px, 1.05, pz);
  } else {
    const backDist = port ? 3.35 : 3.85;
    const back = frameAt(Math.max(0, s - backDist));
    const aim = frameAt(s + 1.2);
    const fallen = mode === "fall" || mode === "over";
    const side = fallen ? 1.4 : 0;
    desired.set(
      back.x + back.rx * (lat * 0.12 + side),
      (fallen ? 1.7 : port ? 1.72 : 1.48) + y * 0.08,
      back.z + back.rz * (lat * 0.12 + side),
    );
    lookDesired.set(aim.x * 0.12 + px * 0.88, y + 0.95, aim.z * 0.12 + pz * 0.88);
  }
  const k = camInit ? 1 - Math.exp(-dt * (mode === "play" ? 2.5 : 1.8)) : 1;
  camPos.lerp(desired, k);
  lookAt.lerp(lookDesired, k);
  camInit = true;
  const sh = shake * 0.12 + (mode === "play" ? speed * 0.00045 : 0);
  camera.position.set(
    camPos.x + Math.sin(time * 31) * sh,
    camPos.y + Math.cos(time * 23) * sh * 0.55,
    camPos.z + Math.sin(time * 17) * sh,
  );
  heroPt.set(px, y + 0.95, pz);
  const camDist = camera.position.distanceTo(heroPt);
  if (camDist < 2.35 && camDist > 0.001) {
    camera.position.sub(heroPt).multiplyScalar(2.35 / camDist).add(heroPt);
  }
  if (camera.position.y < 0.42) camera.position.y = 0.42;
  camera.lookAt(lookAt);
  const baseFov = port ? 50 : 42;
  const speedFov = (mode === "play" || mode === "pose") ? Math.min(6, Math.max(0, speed - 12) * 0.22) : 0;
  const targetFov = SHOT === "close" ? 40 : baseFov + speedFov;
  camera.fov = lerp(camera.fov, targetFov, 1 - Math.exp(-dt * 2.2));
  camera.updateProjectionMatrix();

  if (mountains) {
    mtnAnchor.lerp(new THREE.Vector3(px, 0, pz), 1 - Math.exp(-dt * 0.25));
    mountains.position.set(mtnAnchor.x, -8, mtnAnchor.z);
  }
  sun.position.set(px + 42, 10.5, pz - 20);
  sun.target.position.set(px, 0.6, pz);
  rim.position.set(px - 28, 5.5, pz + 24);
  rim.target.position.set(px, 1.1, pz);
  if (qualitySettings().shadows) sun.target.updateMatrixWorld();
  if (lens) {
    const kick = mode === "play" ? smoothstep(14, 26, speed) : 0;
    lens.material.opacity = kick * 0.05;
  }
}

function updateSnow(dt, speedNow) {
  if (!snowPos) return;
  const n = snowPos.length / 3;
  for (let i = 0; i < n; i++) {
    const layer = i % 3;
    const fall = 0.7 + layer * 0.55;
    snowPos[i * 3] += dt * (0.15 + layer * 0.12);
    snowPos[i * 3 + 1] -= dt * (fall + speedNow * 0.02);
    snowPos[i * 3 + 2] += dt * speedNow * (0.22 + layer * 0.12);
    if (snowPos[i * 3 + 1] < -1.5 || snowPos[i * 3 + 2] > 12) resetFlake(i, false);
  }
  snowPoints.geometry.attributes.position.needsUpdate = true;
  snowPoints.position.copy(camera.position);
  snowPoints.quaternion.identity();
  if (driftPos && driftPoints) {
    const dn = driftPos.length / 3;
    for (let i = 0; i < dn; i++) {
      driftPos[i * 3] += dt * 2.4;
      driftPos[i * 3 + 2] += dt * (0.6 + speedNow * 0.25);
      driftPos[i * 3 + 1] = 0.12 + Math.sin(timeSeed(i) + driftPos[i * 3] * 0.4) * 0.08;
      if (driftPos[i * 3] > 9 || driftPos[i * 3 + 2] > 9) resetDrift(i);
    }
    driftPoints.geometry.attributes.position.needsUpdate = true;
    driftPoints.position.copy(camera.position);
    driftPoints.quaternion.identity();
  }
}

function timeSeed(i) {
  return i * 1.7;
}

function emitSpray() {
  const f = frameAt(s);
  let slot = -1;
  for (let i = 0; i < sprayLife.length; i++) if (sprayLife[i] <= 0) { slot = i; break; }
  if (slot < 0) slot = (Math.random() * sprayLife.length) | 0;
  const side = Math.random() < 0.5 ? -0.16 : 0.16;
  sprayPos[slot * 3] = f.x + f.rx * (lat + side);
  sprayPos[slot * 3 + 1] = 0.04;
  sprayPos[slot * 3 + 2] = f.z + f.rz * (lat + side);
  sprayVel[slot * 3] = f.rx * side * 1.4 - Math.sin(f.h) * speed * 0.05;
  sprayVel[slot * 3 + 1] = 0.25 + Math.random() * 0.35;
  sprayVel[slot * 3 + 2] = f.rz * side * 1.4 + Math.cos(f.h) * speed * 0.05;
  sprayLife[slot] = 0.16 + Math.random() * 0.1;
}

function updateSpray(dt) {
  if (!sprayPos) return;
  for (let i = 0; i < sprayLife.length; i++) {
    if (sprayLife[i] <= 0) {
      sprayPos[i * 3 + 1] = -40;
      continue;
    }
    sprayLife[i] -= dt;
    sprayPos[i * 3] += sprayVel[i * 3] * dt;
    sprayPos[i * 3 + 1] += sprayVel[i * 3 + 1] * dt;
    sprayPos[i * 3 + 2] += sprayVel[i * 3 + 2] * dt;
    sprayVel[i * 3 + 1] -= dt * 6;
  }
  sprayPoints.geometry.attributes.position.needsUpdate = true;
}

function updateTrail(dt) {
  trailDist += speed * dt;
  const spacing = 0.55;
  if (mode === "play" && trailDist > spacing) {
    trailDist = 0;
    const f = frameAt(s);
    const p = trail[trailCursor];
    p.x = f.x + f.rx * lat;
    p.z = f.z + f.rz * lat;
    p.rx = f.rx;
    p.rz = f.rz;
    p.a = grounded ? 1 : 0;
    trailCursor = (trailCursor + 1) % TN;
  }
  for (let i = 0; i < TN; i++) trail[i].a = Math.max(0, trail[i].a - dt * 0.85);
  const gap = 0.1;
  const half = 0.012;
  for (let i = 0; i < TN; i++) {
    const p = trail[(trailCursor + i) % TN];
    const fade = i / (TN - 1);
    const a = p.a * fade;
    const yv = 0.05;
    const base = i * 12;
    const pairs = [[-gap - half, -gap + half], [gap - half, gap + half]];
    pairs.forEach((pair, k) => {
      trailPos[base + k * 6] = p.x + p.rx * pair[0];
      trailPos[base + k * 6 + 1] = yv;
      trailPos[base + k * 6 + 2] = p.z + p.rz * pair[0];
      trailPos[base + k * 6 + 3] = p.x + p.rx * pair[1];
      trailPos[base + k * 6 + 4] = yv;
      trailPos[base + k * 6 + 5] = p.z + p.rz * pair[1];
      trailAlpha[i * 4 + k * 2] = a;
      trailAlpha[i * 4 + k * 2 + 1] = a;
    });
  }
  trailGeo.attributes.position.needsUpdate = true;
  trailGeo.attributes.aAlpha.needsUpdate = true;
}

function updateSpeedLines() {
  const boost = mode === "play" ? smoothstep(23, 32, speed) : 0;
  for (const line of speedLines) {
    line.material.opacity = boost * 0.055;
    line.visible = boost > 0.35;
  }
}

const speedLines = [];
function makeSpeedLines() {
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  for (let i = 0; i < 8; i++) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.0012, 0.0012, 0.55), mat);
    const side = i % 2 === 0 ? -1 : 1;
    const edge = 0.78 + (i % 4) * 0.04;
    mesh.position.set(side * edge, ((i % 4) - 1.5) * 0.16, -1.35);
    camera.add(mesh);
    speedLines.push(mesh);
  }
}

function simulate(dt) {
  if (mode === "pause" || mode === "boot") return;
  if (mode === "hero" || mode === "pose") {
    if (mixer) mixer.update(dt);
    return;
  }
  if (mode === "menu" || mode === "over") {
    if (mixer) mixer.update(dt);
    return;
  }
  if (mode === "fall") {
    speed = Math.max(0, speed - dt * 26);
    s += speed * dt;
    fallT += dt;
    if (mixer) mixer.update(dt);
    if (fallT > 1.12) finishRun();
    return;
  }
  const input = steerInput();
  const target = 12 + Math.min(16, s / 80);
  speed += (target - speed) * Math.min(1, dt * 0.45);
  latV += input * 26 * dt;
  latV *= Math.exp(-dt * 2.35);
  lat += latV * dt;
  const limit = halfWidth(s) - 0.55;
  if (lat > limit) { lat = limit; if (latV > 0) latV *= -0.12; }
  if (lat < -limit) { lat = -limit; if (latV < 0) latV *= -0.12; }
  if (jumpQueued && grounded) {
    grounded = false;
    vy = JUMP_V;
    jumpQueued = false;
    playClip("Jump", { once: true, fade: 0.08 });
    Snd.jump();
  } else jumpQueued = false;
  if (!grounded) {
    vy -= GRAV * dt;
    y += vy * dt;
    if (y <= 0) {
      y = 0;
      vy = 0;
      grounded = true;
      shake = Math.max(shake, 0.25);
      playClip("Skate", { fade: 0.12 });
    }
  }
  s += speed * dt;
  if (activeName === "Skate" && actions.Skate) actions.Skate.timeScale = clamp(speed / 11, 0.8, 1.75);
  if (mixer) mixer.update(dt);

  for (const m of entities.snowmen) {
    const ds = m.s - s;
    if (ds > 1.3 || ds < -1.1) continue;
    const rad = 0.42 * m.sc + 0.28;
    if (Math.abs(m.lat - lat) < rad && y < 0.9 * m.sc) {
      crash();
      break;
    }
  }
  if (mode !== "play") return;
  let picked = 0;
  for (const st of entities.stars) {
    if (collected.has(st.id)) continue;
    if (Math.abs(st.s - s) < 1.2 && Math.abs(st.lat - lat) < 0.72 && Math.abs((y + 0.85) - st.y) < 1.15) {
      collected.add(st.id);
      stars += 1;
      picked += 1;
    }
  }
  if (picked) {
    Snd.star();
    popText("+" + picked * 50);
  }
  if (grounded && speed > 8) {
    sprayAcc += dt * (8 + speed * 0.35 + Math.abs(latV) * 0.4);
    while (sprayAcc > 1) {
      sprayAcc -= 1;
      emitSpray();
    }
  }
}

function frame(dt, time) {
  simulate(dt);
  syncWorld();
  updateActors(time);
  placeHero(dt, time);
  updateSnow(dt, mode === "play" || mode === "fall" ? speed : 2.5);
  updateSpray(dt);
  updateTrail(dt);
  updateSpeedLines();
  shake = Math.max(0, shake - dt * 1.4);
  if (mode === "play" || mode === "fall" || mode === "pose") updateHud();
  Snd.skate(speed, latV);
  const set = qualitySettings();
  renderer.getDrawingBufferSize(drawSize);
  if (iceUniforms) iceUniforms.screenSize.value.copy(drawSize);
  if (gradePass) gradePass.uniforms.time.value = time;
  if (set.reflect && reflTarget && terrain) {
    terrain.visible = false;
    const wy = 0.006;
    reflCam.fov = camera.fov;
    reflCam.aspect = camera.aspect;
    reflCam.position.set(camera.position.x, wy - (camera.position.y - wy), camera.position.z);
    reflCam.up.set(0, -1, 0);
    reflCam.lookAt(lookAt.x, wy - (lookAt.y - wy), lookAt.z);
    reflCam.updateProjectionMatrix();
    const prev = renderer.getRenderTarget();
    const prevBg = scene.background;
    scene.background = reflSky;
    renderer.setRenderTarget(reflTarget);
    renderer.render(scene, reflCam);
    renderer.setRenderTarget(prev);
    scene.background = prevBg;
    terrain.visible = true;
    reflCam.up.set(0, 1, 0);
    if (iceUniforms) iceUniforms.useRefl.value = 1;
  } else if (iceUniforms) {
    iceUniforms.useRefl.value = 0;
  }
  if (composer && set.bloom) composer.render();
  else renderer.render(scene, camera);
}

let running = false;
function loop() {
  if (!running) return;
  requestAnimationFrame(loop);
  let dt = Math.min(0.05, clock.getDelta());
  if (mode === "pause") dt = 0;
  const time = clock.elapsedTime;
  frame(dt, time);
  fpsTime += dt || 0.016;
  fpsFrames += 1;
  if (fpsTime >= 0.5) {
    fps = fpsFrames / fpsTime;
    fpsFrames = 0;
    fpsTime = 0;
    if (TEST && $("ir-fps")) $("ir-fps").textContent = fps.toFixed(0);
  }
}

function setupShot() {
  if (!SHOT) return;
  if (SHOT === "close") {
    beginRun();
    mode = "pose";
    s = 40;
    speed = 0;
    lat = 0;
    y = 0;
    vy = 0;
    grounded = true;
    playClip("Idle", { fade: 0 });
    if (actions.Idle) actions.Idle.time = 0.42;
    windowKey = "";
    syncWorld();
    setTimeout(() => { window.__shotReady = true; }, 900);
    return;
  }
  if (SHOT === "beauty") {
    document.documentElement.classList.add("shot-card", "shot-beauty");
    mode = "pose";
    s = 96;
    lat = 0.2;
    speed = 18;
    playClip("Skate", { fade: 0 });
    windowKey = "";
    syncWorld();
    setTimeout(() => { window.__shotReady = true; }, 700);
    return;
  }
  if (SHOT === "card") {
    document.body.classList.add("shot-card");
    mode = "hero";
    s = 14;
    lat = 0.4;
    playClip("Skate", { fade: 0 });
    if (actions.Skate) actions.Skate.timeScale = 1;
    windowKey = "";
    syncWorld();
    setTimeout(() => { window.__shotReady = true; }, 700);
    return;
  }
  if (SHOT === "start") {
    setTimeout(() => { window.__shotReady = true; }, 600);
    return;
  }
  if (SHOT === "speed") {
    beginRun();
    s = 205;
    speed = 23;
    lat = 0.8;
    latV = 1.4;
    windowKey = "";
    syncWorld();
    setTimeout(() => { window.__shotReady = true; }, 600);
    return;
  }
  if (SHOT === "jump") {
    beginRun();
    const chunk = chunkContent(3, qualitySettings());
    const m = chunk.snowmen[0];
    s = m.s - 1.1;
    lat = m.lat;
    y = 1.85;
    vy = 0;
    grounded = false;
    speed = 16;
    mode = "pose";
    playClip("Jump", { once: true, fade: 0 });
    if (actions.Jump) actions.Jump.time = 0.48;
    windowKey = "";
    syncWorld();
    setTimeout(() => { window.__shotReady = true; }, 350);
    return;
  }
  if (SHOT === "ornament") {
    beginRun();
    const chunk = chunkContent(2, qualitySettings());
    const st = chunk.stars[2] || chunk.stars[0];
    s = st.s - 2.4;
    lat = st.lat;
    speed = 15;
    windowKey = "";
    syncWorld();
    setTimeout(() => { window.__shotReady = true; }, 700);
    return;
  }
  if (SHOT === "over") {
    best = 900;
    beginRun();
    s = 70;
    speed = 14;
    windowKey = "";
    syncWorld();
    setTimeout(() => crash(), 250);
  }
}

function wireInput() {
  const steerKeys = { ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right" };
  window.addEventListener("keydown", (e) => {
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
    if (steerKeys[e.code]) {
      keys[steerKeys[e.code]] = true;
      e.preventDefault();
    }
    if ((e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") && !e.repeat) {
      if (mode === "play") requestJump();
      e.preventDefault();
    }
    if ((e.code === "Escape" || e.code === "KeyP") && mode === "play") {
      mode = "pause";
      $("ir-pausec").hidden = false;
      $("ir-pause").hidden = true;
      stage.classList.remove("playing");
    }
  });
  window.addEventListener("keyup", (e) => {
    if (steerKeys[e.code]) keys[steerKeys[e.code]] = false;
  });
  const hold = (id, set) => {
    const el = $(id);
    if (!el) return;
    const down = (e) => { e.preventDefault(); e.stopPropagation(); set(true); };
    const up = (e) => { e.preventDefault(); set(false); };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("pointerleave", up);
  };
  hold("ir-left", (v) => { touchLeft = v; });
  hold("ir-right", (v) => { touchRight = v; });
  const jumpBtn = $("ir-jump");
  jumpBtn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (mode === "play") requestJump();
  });
  let drag = null;
  stage.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button") || e.target.closest(".ir-card")) return;
    if (mode !== "play") return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, jumped: false };
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    touchSteer = clamp(dx / 72, -1, 1);
    if (!drag.jumped && dy < -46 && Math.abs(dy) > Math.abs(dx)) {
      drag.jumped = true;
      requestJump();
    }
  });
  const endDrag = (e) => {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    drag = null;
    touchSteer = 0;
  };
  stage.addEventListener("pointerup", endDrag);
  stage.addEventListener("pointercancel", endDrag);

  $("ir-go").addEventListener("click", () => { Snd.init(); beginRun(); });
  $("ir-again").addEventListener("click", () => { Snd.init(); beginRun(); });
  $("ir-menu").addEventListener("click", () => showMenu());
  $("ir-quit").addEventListener("click", () => showMenu());
  $("ir-resume").addEventListener("click", () => {
    mode = "play";
    $("ir-pausec").hidden = true;
    $("ir-pause").hidden = false;
    stage.classList.add("playing");
  });
  $("ir-pause").addEventListener("click", () => {
    if (mode !== "play") return;
    mode = "pause";
    $("ir-pausec").hidden = false;
    $("ir-pause").hidden = true;
    stage.classList.remove("playing");
  });
  $("ir-mute").addEventListener("click", () => { Snd.init(); Snd.setMute(!muted); });
  $("ir-fs").addEventListener("click", () => {
    const el = stage;
    if (document.fullscreenElement) document.exitFullscreen();
    else if (el.requestFullscreen) el.requestFullscreen();
    else stage.classList.toggle("ir-full");
  });
  document.addEventListener("fullscreenchange", () => {
    stage.classList.toggle("ir-full", !!document.fullscreenElement);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && mode === "play") {
      mode = "pause";
      $("ir-pausec").hidden = false;
      $("ir-pause").hidden = true;
      stage.classList.remove("playing");
    }
  });
  new ResizeObserver(resize).observe(stage);
}

// Fix the quality button without the double-step mistake above. Rewire after definition.
function wireQuality() {
  const btn = $("ir-q");
  const fresh = btn.cloneNode(true);
  btn.replaceWith(fresh);
  fresh.addEventListener("click", () => {
    Q = (Q + 1) % 3;
    try { localStorage.setItem(Q_KEY, String(Q)); } catch (e) { /* private mode */ }
    applyQuality(true);
  });
}

async function boot() {
  updateMuteButton();
  hudBest.textContent = String(best);
  $("ir-q").textContent = qLabel();
  wireInput();
  wireQuality();
  resize();
  if (!renderer.getContext()) {
    showError(new Error("no webgl"));
    return;
  }
  try {
    $("ir-status").textContent = "Loading the river…";
    await loadMaps();
    buildProps();
    setupEffects();
    makeSpeedLines();
    await useModel(qualitySettings().lod);
    applyQuality(false);
    showMenu();
    $("ir-status").textContent = "";
    $("ir-go").disabled = false;
    running = true;
    clock.start();
    setupShot();
    if (SHOT === "over") {
      const mark = () => { if (mode === "over") window.__shotReady = true; else requestAnimationFrame(mark); };
      mark();
    }
    loop();
  } catch (err) {
    showError(err);
  }
  if (TEST) {
    window.__ice = {
      get fps() { return fps; },
      get mode() { return mode; },
      get score() { return score; },
      get distance() { return s; },
      get stars() { return stars; },
      get y() { return y; },
      get quality() { return Q; },
      meshes() {
        const names = [];
        if (modelRoot) modelRoot.traverse((obj) => {
          if (!obj.isSkinnedMesh) return;
          const m = obj.material;
          names.push([
            obj.name,
            m && m.name,
            m && m.alphaTest,
            m && m.side,
            !!(m && m.normalMap),
            m && m.sheen,
          ].join(":"));
        });
        return names;
      },
      feet() {
        const out = [];
        if (!modelRoot) return out;
        modelRoot.updateMatrixWorld(true);
        const p = new THREE.Vector3();
        modelRoot.traverse((obj) => {
          if (obj.isBone && /foot/i.test(obj.name)) {
            obj.getWorldPosition(p);
            out.push([obj.name, p.x.toFixed(2), p.y.toFixed(2), p.z.toFixed(2)]);
          }
        });
        return out;
      },
      play() { beginRun(); },
      jump() { requestJump(); },
      steer(v) { touchSteer = clamp(v, -1, 1); },
    };
  }
}

if (SHOT === "card") document.documentElement.classList.add("shot-card");
if (SHOT === "beauty") document.documentElement.classList.add("shot-card", "shot-beauty");

boot();
