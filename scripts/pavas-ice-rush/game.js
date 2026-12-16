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
  hdri: "assets/env/snowy_forest_1k.hdr",
};

const CLIPS = ["Idle", "Skate", "Jump", "Fall", "Celebrate"];
const BASE = location.pathname.replace(/[^/]*$/, "");
const url = (path) => BASE + path;
const BEST_KEY = "plibli-pavas-ice-rush-best";
const MUTE_KEY = "plibli-pavas-ice-rush-mute";
const Q_KEY = "plibli-pavas-ice-rush-q";
const CHUNK = 42;
const CHARACTER_SCALE = 2.05;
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

function chunkContent(i, treesPerSide) {
  const rand = mulberry(i * 9176 + 91);
  const s0 = i * CHUNK;
  const trees = [];
  const rocks = [];
  const snowmen = [];
  const stars = [];
  for (const side of [-1, 1]) {
    for (let t = 0; t < treesPerSide; t++) {
      const s = s0 + rand() * CHUNK;
      const hw = halfWidth(s);
      trees.push({
        s,
        lat: side * (hw + 1.35 + rand() * (7 + rand() * 16)),
        rot: rand() * Math.PI * 2,
        sc: 0.85 + rand() * 1.05,
        snow: rand() * 0.55,
      });
    }
    if (rand() < 0.75) {
      const s = s0 + rand() * CHUNK;
      rocks.push({
        s,
        lat: side * (halfWidth(s) + 0.3 + rand() * 2.4),
        rot: rand() * 6,
        sc: 0.35 + rand() * 1.05,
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
  return { trees, rocks, snowmen, stars };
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
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.82;
renderer.shadowMap.enabled = Q >= 2;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0xd5e0e8, 1);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xd5e0e8, 0.013);
scene.background = new THREE.Color(0xd5e0e8);
const camera = new THREE.PerspectiveCamera(62, 1, 0.08, 400);
scene.add(camera);

const hemi = new THREE.HemisphereLight(0xe7f1ff, 0x6d7a62, 0.55);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1dd, 1.25);
sun.position.set(-30, 40, 16);
sun.castShadow = Q >= 2;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 80;
sun.shadow.camera.left = -16;
sun.shadow.camera.right = 16;
sun.shadow.camera.top = 16;
sun.shadow.camera.bottom = -16;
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
const camPos = new THREE.Vector3(0, 2.2, 6);
const lookAt = new THREE.Vector3();
const desired = new THREE.Vector3();
const lookDesired = new THREE.Vector3();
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
  if (Q <= 0) return { trees: 4, ahead: 120, snow: 160, fog: 0.02, dpr: 1, shadows: false, lod: "lod1" };
  if (Q === 1) return { trees: 7, ahead: 170, snow: 300, fog: 0.015, dpr: 1.25, shadows: false, lod: "lod1" };
  return { trees: 10, ahead: 210, snow: 480, fog: 0.011, dpr: 1.6, shadows: true, lod: "lod0" };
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
    /Color$/.test(k) ? THREE.SRGBColorSpace : THREE.LinearSRGBColorSpace,
  )));
  const hdri = await rgbe.loadAsync(url(TEX.hdri));
  maps = Object.fromEntries(names.map((k, i) => [k, loaded[i]]));
  maps.hdri = hdri;
  maps.hdri.mapping = THREE.EquirectangularReflectionMapping;
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  scene.environment = pmrem.fromEquirectangular(maps.hdri).texture;
  scene.background = maps.hdri;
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

function foliageColors(geo, y0, y1) {
  const pos = geo.attributes.position;
  const arr = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const snow = smoothstep(lerp(y0, y1, 0.45), y1, pos.getY(i));
    arr[i * 3] = lerp(0.05, 0.86, snow);
    arr[i * 3 + 1] = lerp(0.18, 0.9, snow);
    arr[i * 3 + 2] = lerp(0.08, 0.9, snow);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return geo;
}

function buildProps() {
  const cones = [];
  for (let i = 0; i < 4; i++) {
    const r = 1.2 - i * 0.24;
    const h = 1.15;
    const y0 = 0.85 + i * 0.62;
    const cone = new THREE.ConeGeometry(r, h, 7);
    cone.translate(0, y0, 0);
    foliageColors(cone, y0 - h * 0.15, y0 + h * 0.42);
    cones.push(cone);
  }
  const foliage = mergeGeometries(cones, false);
  foliage.computeVertexNormals();
  const trunk = new THREE.CylinderGeometry(0.09, 0.16, 1.15, 6);
  trunk.translate(0, 0.55, 0);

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

  const parts = [];
  const add = (geo, color, x, yv, z, rotX) => {
    if (rotX) geo.rotateX(rotX);
    geo.translate(x, yv, z);
    parts.push(coloredGeo(geo, color));
  };
  add(new THREE.SphereGeometry(0.46, 12, 8), 0xf4f7fb, 0, 0.42, 0);
  add(new THREE.SphereGeometry(0.32, 12, 8), 0xf7fbff, 0, 1.0, 0);
  add(new THREE.SphereGeometry(0.22, 10, 8), 0xf7fbff, 0, 1.46, 0);
  add(new THREE.CylinderGeometry(0.17, 0.18, 0.08, 8), 0x1b1b1b, 0, 1.64, 0);
  add(new THREE.CylinderGeometry(0.11, 0.12, 0.28, 8), 0x151515, 0, 1.8, 0);
  add(new THREE.ConeGeometry(0.045, 0.32, 6), 0xe07020, 0, 1.46, 0.2, Math.PI / 2);
  const armL = new THREE.CylinderGeometry(0.025, 0.03, 0.55, 5);
  armL.rotateZ(Math.PI / 2.4);
  armL.translate(-0.42, 1.05, 0);
  parts.push(coloredGeo(armL, 0x3a2a1a));
  const armR = new THREE.CylinderGeometry(0.025, 0.03, 0.55, 5);
  armR.rotateZ(-Math.PI / 2.4);
  armR.translate(0.42, 1.05, 0);
  parts.push(coloredGeo(armR, 0x3a2a1a));
  add(new THREE.SphereGeometry(0.045, 6, 5), 0x222222, 0, 1.02, 0.3);
  add(new THREE.SphereGeometry(0.04, 6, 5), 0x222222, 0, 0.78, 0.4);
  const snowman = mergeGeometries(parts, false);
  snowman.computeVertexNormals();

  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? 0.22 : 0.09;
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const x = Math.cos(a) * rad;
    const yv = Math.sin(a) * rad;
    if (i === 0) shape.moveTo(x, yv);
    else shape.lineTo(x, yv);
  }
  shape.closePath();
  const star = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.015, bevelSegments: 1 });
  star.center();
  star.rotateX(Math.PI / 2);

  const foliageMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 });
  const trunkMat = makeStandard("barkColor", "barkRough", "barkNormal", { roughness: 0.9 });
  trunkMat.map.repeat.set(1, 2);
  const rockMat = makeStandard("rockColor", "rockRough", "rockNormal", { roughness: 0.92, color: 0xb7c2c8 });
  const snowmanMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.02 });
  const starMat = new THREE.MeshStandardMaterial({
    color: 0xffd76a,
    emissive: 0xffb703,
    emissiveIntensity: 0.85,
    roughness: 0.32,
    metalness: 0.45,
  });

  const maxTrees = 260;
  treesMesh = new THREE.InstancedMesh(foliage, foliageMat, maxTrees);
  trunkMesh = new THREE.InstancedMesh(trunk, trunkMat, maxTrees);
  rockMesh = new THREE.InstancedMesh(rock, rockMat, 80);
  snowmanMesh = new THREE.InstancedMesh(snowman, snowmanMat, 36);
  starMesh = new THREE.InstancedMesh(star, starMat, 60);
  for (const m of [treesMesh, trunkMesh, rockMesh, snowmanMesh, starMesh]) {
    m.frustumCulled = false;
    m.count = 0;
    scene.add(m);
  }
  snowmanMesh.castShadow = true;
  snowmanMesh.receiveShadow = true;

  const dot = softDot();
  snowPoints = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({
    color: 0xffffff, size: 0.09, map: dot, transparent: true, depthWrite: false, opacity: 0.9, sizeAttenuation: true,
  }));
  scene.add(snowPoints);
  sprayPoints = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({
    color: 0xf4fbff, size: 0.16, map: dot, transparent: true, depthWrite: false, opacity: 0.7, sizeAttenuation: true,
  }));
  scene.add(sprayPoints);
  allocWeather();

  trailGeo = new THREE.BufferGeometry();
  trailPos = new Float32Array(TN * 2 * 3);
  trailAlpha = new Float32Array(TN * 2);
  trailGeo.setAttribute("position", new THREE.BufferAttribute(trailPos, 3));
  trailGeo.setAttribute("aAlpha", new THREE.BufferAttribute(trailAlpha, 1));
  const trailIdx = [];
  for (let i = 0; i < TN - 1; i++) trailIdx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  trailGeo.setIndex(trailIdx);
  trailMesh = new THREE.Mesh(trailGeo, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    vertexShader: "attribute float aAlpha; varying float vA; void main(){ vA = aAlpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying float vA; void main(){ gl_FragColor = vec4(0.78, 0.9, 1.0, vA * 0.5); }",
  }));
  trailMesh.frustumCulled = false;
  trailMesh.renderOrder = 2;
  scene.add(trailMesh);

  mountains = buildMountains();
  scene.add(mountains);

  const blobGeo = new THREE.CircleGeometry(0.42, 18);
  blob = new THREE.Mesh(blobGeo, new THREE.MeshBasicMaterial({ color: 0x152028, transparent: true, opacity: 0.3, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2;
  blob.renderOrder = 1;
  scene.add(blob);
}

function buildMountains() {
  const group = new THREE.Group();
  const mat = makeStandard("rockColor", "rockRough", "rockNormal", { roughness: 0.95, color: 0x9aa8b2 });
  const snowMat = makeStandard("snowColor", "snowRough", "snowNormal", { roughness: 1, color: 0xd5dee6 });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.2;
    const rad = 300 + (i % 4) * 24;
    const h = 46 + (i % 5) * 14;
    const r = 34 + (i % 3) * 10;
    const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), mat);
    peak.position.set(Math.cos(a) * rad, h * 0.08, Math.sin(a) * rad);
    group.add(peak);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.42, h * 0.26, 6), snowMat);
    cap.position.set(peak.position.x, h * 0.42, peak.position.z);
    group.add(cap);
  }
  return group;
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
  const sn = 70;
  sprayPos = new Float32Array(sn * 3);
  sprayLife = new Float32Array(sn);
  sprayVel = new Float32Array(sn * 3);
  sprayPoints.geometry.setAttribute("position", new THREE.BufferAttribute(sprayPos, 3));
}

function resetFlake(i, first) {
  const box = 18;
  snowPos[i * 3] = (Math.random() - 0.5) * box;
  snowPos[i * 3 + 1] = first ? Math.random() * 12 : 8 + Math.random() * 4;
  snowPos[i * 3 + 2] = (Math.random() - 0.5) * box;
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
  gltf.scene.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.frustumCulled = false;
    obj.castShadow = true;
    obj.receiveShadow = true;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (!m) continue;
      m.envMapIntensity = 0.85;
      if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
    }
  });
  gltf.scene.scale.setScalar(CHARACTER_SCALE);
  gltf.userData.ready = true;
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
  scene.fog.density = set.fog;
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
    iceEdge.push(ice.vert(f.x - f.rx * hw, 0.045 + lift, f.z - f.rz * hw, d * 0.16, 0, 0, 1, 0));
    iceEdge.push(ice.vert(f.x + f.rx * hw, 0.045 + lift, f.z + f.rz * hw, d * 0.16, 2.2, 0, 1, 0));
    lipL.push(snow.vert(f.x - f.rx * hw, 0.05 + lift, f.z - f.rz * hw, d * 0.07, 0, 0, 1, 0));
    lipR.push(snow.vert(f.x + f.rx * hw, 0.05 + lift, f.z + f.rz * hw, d * 0.07, 0, 0, 1, 0));
    const bands = [0.2, 2.6, 8];
    const heights = [0.16, 0.62, 0.18];
    for (let b = 0; b < 3; b++) {
      const lat = hw + bands[b];
      const yy = heights[b] + lift;
      bankL[b].push(snow.vert(f.x - f.rx * lat, yy, f.z - f.rz * lat, d * 0.07, b * 0.5, -f.rx, 1.6, -f.rz));
      bankR[b].push(snow.vert(f.x + f.rx * lat, yy, f.z + f.rz * lat, d * 0.07, b * 0.5, f.rx, 1.6, f.rz));
    }
    const far = hw + 28;
    flatL.push(snow.vert(f.x - f.rx * far, 0.06 + lift, f.z - f.rz * far, d * 0.045, 5, 0, 1, 0));
    flatR.push(snow.vert(f.x + f.rx * far, 0.06 + lift, f.z + f.rz * far, d * 0.045, 5, 0, 1, 0));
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
      color: 0xf4fbff,
      metalness: 0.18,
      roughness: 0.38,
      envMapIntensity: 1.45,
    });
    iceMat.normalScale.set(0.7, 0.7);
    const snowMat = makeStandard("snowColor", "snowRough", "snowNormal", {
      color: 0xffffff,
      roughness: 0.96,
      envMapIntensity: 0.45,
    });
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

  const trees = [];
  const rocks = [];
  const snowmen = [];
  const starList = [];
  for (let i = a; i <= b; i++) {
    const chunk = chunkContent(i, set.trees);
    trees.push(...chunk.trees);
    rocks.push(...chunk.rocks);
    snowmen.push(...chunk.snowmen);
    starList.push(...chunk.stars);
  }
  entities = { trees, rocks, snowmen, stars: starList };
  placeStatic();
}

function placeStatic() {
  const treeN = Math.min(entities.trees.length, treesMesh.instanceMatrix.count);
  treesMesh.count = treeN;
  trunkMesh.count = treeN;
  for (let i = 0; i < treeN; i++) {
    const t = entities.trees[i];
    const f = frameAt(t.s);
    dummy.position.set(f.x + f.rx * t.lat, 0, f.z + f.rz * t.lat);
    dummy.rotation.set(0, t.rot, 0);
    dummy.scale.setScalar(t.sc);
    dummy.updateMatrix();
    treesMesh.setMatrixAt(i, dummy.matrix);
    trunkMesh.setMatrixAt(i, dummy.matrix);
    tint.setRGB(0.55 + t.snow * 0.4, 0.7 + t.snow * 0.28, 0.55 + t.snow * 0.35);
    treesMesh.setColorAt(i, tint);
  }
  treesMesh.instanceMatrix.needsUpdate = true;
  trunkMesh.instanceMatrix.needsUpdate = true;
  if (treesMesh.instanceColor) treesMesh.instanceColor.needsUpdate = true;

  const rockN = Math.min(entities.rocks.length, rockMesh.instanceMatrix.count);
  rockMesh.count = rockN;
  for (let i = 0; i < rockN; i++) {
    const r = entities.rocks[i];
    const f = frameAt(r.s);
    dummy.position.set(f.x + f.rx * r.lat, 0.05, f.z + f.rz * r.lat);
    dummy.rotation.set(r.rot, r.rot * 0.7, 0);
    dummy.scale.set(r.sc, r.sc * 0.7, r.sc);
    dummy.updateMatrix();
    rockMesh.setMatrixAt(i, dummy.matrix);
  }
  rockMesh.instanceMatrix.needsUpdate = true;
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
  }
  snowmanMesh.instanceMatrix.needsUpdate = true;

  const list = entities.stars;
  const starN = Math.min(list.length, starMesh.instanceMatrix.count);
  starMesh.count = starN;
  for (let i = 0; i < starN; i++) {
    const st = list[i];
    const got = collected.has(st.id);
    const f = frameAt(st.s);
    const bob = Math.sin(time * 2.4 + i) * 0.08;
    dummy.position.set(f.x + f.rx * st.lat, got ? -20 : st.y + bob, f.z + f.rz * st.lat);
    dummy.rotation.set(0, time * 1.6 + i, 0);
    const sc = got ? 0.001 : 1;
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    starMesh.setMatrixAt(i, dummy.matrix);
  }
  starMesh.instanceMatrix.needsUpdate = true;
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
    blob.position.set(px, 0.05, pz);
    blob.visible = grounded && y < 0.2;
    blob.material.opacity = grounded ? 0.28 : 0;
  }

  const port = portrait();
  if (mode === "menu" || mode === "boot") {
    const ang = time * 0.18;
    desired.set(f.x + Math.sin(ang) * 3.5, 1.35, f.z + Math.cos(ang) * 3.5);
    lookDesired.set(px, 0.95, pz);
  } else if (SHOT === "jump" && mode === "pose") {
    desired.set(px + f.rx * 6.4, 1.2, pz + f.rz * 6.4);
    lookDesired.set(px, y + 0.85, pz);
  } else if (SHOT === "card" && mode === "hero") {
    // In front and to her left, so the hat and scarf read in the key art.
    desired.set(f.x + Math.sin(f.h) * 3.15 + f.rx * 1.35, 1.15, f.z - Math.cos(f.h) * 3.15 + f.rz * 1.35);
    lookDesired.set(px, 1.05, pz);
  } else {
    const backDist = port ? 3.35 : 4.15;
    const aheadDist = port ? 3.1 : 4.4;
    const back = frameAt(Math.max(0, s - backDist));
    const ahead = frameAt(s + aheadDist);
    const fallen = mode === "fall" || mode === "over";
    const side = fallen ? 1.5 : 0;
    desired.set(
      back.x + back.rx * (lat * 0.72 + side),
      (fallen ? 1.7 : port ? 1.85 : 1.55) + y * 0.2,
      back.z + back.rz * (lat * 0.72 + side),
    );
    lookDesired.set(ahead.x + ahead.rx * lat * 0.2, 0.85 + y * 0.12, ahead.z + ahead.rz * lat * 0.2);
  }
  const k = camInit ? 1 - Math.exp(-dt * (mode === "play" ? 5.5 : 2.2)) : 1;
  camPos.lerp(desired, k);
  lookAt.lerp(lookDesired, k);
  camInit = true;
  const sh = shake * 0.18 + (mode === "play" ? speed * 0.0009 : 0);
  camera.position.set(
    camPos.x + Math.sin(time * 31) * sh,
    camPos.y + Math.cos(time * 23) * sh * 0.55,
    camPos.z + Math.sin(time * 17) * sh,
  );
  camera.lookAt(lookAt);
  const targetFov = (port ? 64 : 52) + ((mode === "play" || mode === "pose") ? Math.max(0, speed - 14) * 0.42 : 0);
  camera.fov = lerp(camera.fov, targetFov, 1 - Math.exp(-dt * 3));
  camera.updateProjectionMatrix();

  if (mountains) {
    mtnAnchor.lerp(new THREE.Vector3(px, 0, pz), 1 - Math.exp(-dt * 0.25));
    mountains.position.set(mtnAnchor.x, -8, mtnAnchor.z);
  }
  sun.position.set(px - 24, 36, pz + 14);
  sun.target.position.set(px, 0, pz);
  if (qualitySettings().shadows) sun.target.updateMatrixWorld();
}

function updateSnow(dt, speedNow) {
  if (!snowPos) return;
  const n = snowPos.length / 3;
  for (let i = 0; i < n; i++) {
    snowPos[i * 3 + 1] -= dt * (2.2 + speedNow * 0.04);
    snowPos[i * 3 + 2] += dt * speedNow * 0.55;
    if (snowPos[i * 3 + 1] < -2 || snowPos[i * 3 + 2] > 10) resetFlake(i, false);
  }
  snowPoints.geometry.attributes.position.needsUpdate = true;
  snowPoints.position.copy(camera.position);
  // Flakes live in a box recentered on the camera, so subtract the camera offset by parenting-like placement.
  // Positions are camera-local; the object sits on the camera without inheriting rotation.
  snowPoints.position.copy(camera.position);
  snowPoints.quaternion.identity();
}

function emitSpray() {
  const f = frameAt(s);
  let slot = -1;
  for (let i = 0; i < sprayLife.length; i++) if (sprayLife[i] <= 0) { slot = i; break; }
  if (slot < 0) slot = (Math.random() * sprayLife.length) | 0;
  const side = Math.random() < 0.5 ? -0.16 : 0.16;
  sprayPos[slot * 3] = f.x + f.rx * (lat + side);
  sprayPos[slot * 3 + 1] = 0.12;
  sprayPos[slot * 3 + 2] = f.z + f.rz * (lat + side);
  sprayVel[slot * 3] = f.rx * side * 2.5 - Math.sin(f.h) * speed * 0.15;
  sprayVel[slot * 3 + 1] = 0.8 + Math.random();
  sprayVel[slot * 3 + 2] = f.rz * side * 2.5 + Math.cos(f.h) * speed * 0.15;
  sprayLife[slot] = 0.28 + Math.random() * 0.15;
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
  const spacing = 0.85;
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
  for (let i = 0; i < TN; i++) trail[i].a = Math.max(0, trail[i].a - dt * 0.55);
  const width = 0.2;
  for (let i = 0; i < TN; i++) {
    const p = trail[(trailCursor + i) % TN];
    const fade = i / (TN - 1);
    const a = p.a * fade;
    trailPos[i * 6] = p.x - p.rx * width;
    trailPos[i * 6 + 1] = 0.055;
    trailPos[i * 6 + 2] = p.z - p.rz * width;
    trailPos[i * 6 + 3] = p.x + p.rx * width;
    trailPos[i * 6 + 4] = 0.055;
    trailPos[i * 6 + 5] = p.z + p.rz * width;
    trailAlpha[i * 2] = a;
    trailAlpha[i * 2 + 1] = a;
  }
  trailGeo.attributes.position.needsUpdate = true;
  trailGeo.attributes.aAlpha.needsUpdate = true;
}

function updateSpeedLines() {
  const boost = mode === "play" ? smoothstep(18, 28, speed) : 0;
  for (const line of speedLines) {
    line.material.opacity = boost * 0.22;
    line.visible = boost > 0.05;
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
  for (let i = 0; i < 16; i++) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, 0.42), mat);
    const side = i % 2 === 0 ? -1 : 1;
    const edge = 0.58 + (i % 4) * 0.05;
    mesh.position.set(side * edge, ((i % 8) - 3.5) * 0.09, -1.05);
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
    sprayAcc += dt * (3 + speed * 0.25 + Math.abs(latV) * 0.3);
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
  renderer.render(scene, camera);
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
    const chunk = chunkContent(3, qualitySettings().trees);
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
      play() { beginRun(); },
      jump() { requestJump(); },
      steer(v) { touchSteer = clamp(v, -1, 1); },
    };
  }
}

if (SHOT === "card") document.documentElement.classList.add("shot-card");

boot();
