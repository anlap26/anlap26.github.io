// Anna: Shadow of the Titan (plibli.com/play/anna-titan/)
// Source: scripts/anna-titan/game.js
// Bundle: games/play/anna-titan/anna-titan.js (esbuild + three)
// Procedural 3D scene, characters, canvas PBR textures, and Web Audio. No CDN.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";

const SAVE_KEY = "plibli-anna-titan-v1";
const SHARE = "https://plibli.com/play/anna-titan/";
const $ = (id) => document.getElementById(id);
const BASE = location.pathname.replace(/[^/]*$/, "");
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
const params = new URLSearchParams(location.search);
const TEST = params.has("test");
const AUTO = params.has("auto");
const SHOT = params.get("shot");

let save = { mute: 0, best: 0, diff: "normal" };
const DIFFS = {
  easy: { speed: 0.84, tension: 0.72, meteor: 0.7, boss: 6, label: "Easy" },
  normal: { speed: 1, tension: 1, meteor: 1, boss: 8, label: "Normal" },
  hard: { speed: 1.16, tension: 1.32, meteor: 1.35, boss: 10, label: "Hard" },
};
function diff() { return DIFFS[save.diff] || DIFFS.normal; }
try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY) || "{}")); } catch (e) {}
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} };

const Snd = {
  ctx: null, master: null, fire: null,
  init() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = save.mute ? 0 : 0.72;
    this.master.connect(this.ctx.destination);
    const n = this.ctx.sampleRate;
    this.nb = this.ctx.createBuffer(1, n, n);
    const d = this.nb.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.startFire();
  },
  setMute(m) {
    save.mute = m ? 1 : 0; persist();
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.72, this.ctx.currentTime, 0.05);
    $("at-mute").textContent = m ? "🔇" : "🔊";
    $("at-mute").setAttribute("aria-pressed", m ? "true" : "false");
  },
  tone(f, dur, type = "sine", vol = 0.18, f2 = 0, delay = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.04);
  },
  noise(dur, vol = 0.16, freq = 900, q = 1, delay = 0, type = "bandpass", f2 = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.nb; f.type = type; f.frequency.setValueAtTime(freq, t);
    if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + dur);
    f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random() * 0.4); s.stop(t + dur + 0.04);
  },
  startFire() {
    if (!this.ctx || this.fire) return;
    const src = this.ctx.createBufferSource(); src.buffer = this.nb; src.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 480;
    const g = this.ctx.createGain(); g.gain.value = 0.045;
    src.connect(f); f.connect(g); g.connect(this.master); src.start();
    this.fire = g;
  },
  hoof() { this.noise(0.07, 0.07, 180, 1.4); this.tone(90, 0.06, "triangle", 0.04, 50); },
  jump() { this.noise(0.18, 0.08, 420, 1, 0, "bandpass", 1400); },
  hit() { this.noise(0.22, 0.16, 220, 0.8); this.tone(140, 0.18, "sawtooth", 0.08, 50); },
  roar() { this.tone(70, 0.7, "sawtooth", 0.12, 38); this.noise(0.6, 0.14, 180, 0.6); },
  stomp() { this.noise(0.28, 0.2, 90, 0.7, 0, "lowpass"); this.tone(48, 0.3, "sine", 0.14, 28); },
  chime() { this.tone(660, 0.18, "sine", 0.1); this.tone(990, 0.28, "triangle", 0.08, 0, 0.06); this.tone(1320, 0.34, "sine", 0.05, 0, 0.12); },
  fireball() { this.noise(0.28, 0.12, 700, 0.8, 0, "bandpass", 180); this.tone(220, 0.22, "sawtooth", 0.06, 80); },
  boom() { this.noise(0.4, 0.18, 140, 0.6, 0, "lowpass"); this.tone(90, 0.35, "square", 0.06, 40); },
  win() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.28, "triangle", 0.1, 0, i * 0.12)); },
};

const canvas = $("at-c");
const stage = $("at-stage");
const QUALITY_KEY = "plibli-anna-titan-quality";
function detectQuality() {
  const forced = params.get("quality");
  if (forced === "hd" || forced === "mobile") return forced;
  try {
    const saved = localStorage.getItem(QUALITY_KEY);
    if (saved === "hd" || saved === "mobile") return saved;
  } catch (e) {}
  const coarse = matchMedia("(pointer: coarse)").matches;
  const mobileUa = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  if (innerWidth < 900 || coarse || mobileUa) return "mobile";
  return "hd";
}
const QUALITY = detectQuality();
const mobile = QUALITY === "mobile";
const lowQ = QUALITY !== "hd";
const TEX = lowQ ? 128 : 256;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowQ, alpha: false, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lowQ ? 1 : 1.75));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = !lowQ;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const MAX_ANISO = renderer.capabilities.getMaxAnisotropy();

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(56, 1, 0.1, 520);
const world = new THREE.Group();
scene.add(world);

const hemi = new THREE.HemisphereLight(0xffd2a0, 0x2a140c, 0.72);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffc078, 1.7);
sun.position.set(-22, 30, 18);
sun.castShadow = !lowQ;
sun.shadow.mapSize.set(lowQ ? 1024 : 2048, lowQ ? 1024 : 2048);
sun.shadow.camera.near = 2; sun.shadow.camera.far = 90;
sun.shadow.camera.left = -28; sun.shadow.camera.right = 28;
sun.shadow.camera.top = 28; sun.shadow.camera.bottom = -28;
sun.shadow.bias = -0.00035;
sun.shadow.normalBias = 0.045;
scene.add(sun);
scene.add(sun.target);
function aimSun(x, y, z, ox, oy, oz) {
  sun.position.set(x + ox, y + oy, z + oz);
  sun.target.position.set(x, y + 1.1, z);
  sun.target.updateMatrixWorld();
}
const fill = new THREE.PointLight(0xff6a22, 1.5, 52, 2);
fill.position.set(0, 6, 8);
scene.add(fill);
const rim = new THREE.DirectionalLight(0x9eb4d4, 0.72);
rim.position.set(10, 12, -18);
scene.add(rim);
const chase = new THREE.PointLight(0xffe6c8, 10, 36, 1.35);
chase.position.set(0, 4, 2);
scene.add(chase);

let composer = null, bloom = null;
if (!lowQ) {
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.38, 0.42, 0.78);
  composer.addPass(bloom);
}

let titanEnv = null;
function ensureTitanEnv() {
  if (titanEnv) return titanEnv;
  const envScene = new THREE.Scene();
  envScene.add(new THREE.HemisphereLight(0xffc090, 0x2a0c08, 1.55));
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(8, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0x5a2014, side: THREE.BackSide })
  );
  envScene.add(shell);
  const key = new THREE.DirectionalLight(0xffd2a0, 2.4);
  key.position.set(-3, 6, 4);
  envScene.add(key);
  const lava = new THREE.PointLight(0xff6a22, 18, 20, 1.4);
  lava.position.set(0, 1.2, 3.4);
  envScene.add(lava);
  const pmrem = new THREE.PMREMGenerator(renderer);
  titanEnv = pmrem.fromScene(envScene, 0.08).texture;
  pmrem.dispose();
  shell.geometry.dispose();
  shell.material.dispose();
  return titanEnv;
}

function hash2(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}
function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
function fbm(x, y) {
  let v = 0, a = 0.5, f = 1;
  for (let i = 0; i < 5; i++) { v += a * noise2(x * f, y * f); f *= 2.03; a *= 0.5; }
  return v;
}

function makeCanvas(draw, size = TEX) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d"), size);
  return c;
}
function texFrom(c, repeat = 1) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = MAX_ANISO;
  t.needsUpdate = true;
  return t;
}
function bumpFrom(c, repeat = 1) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = MAX_ANISO;
  t.needsUpdate = true;
  return t;
}

function drawCobble(ctx, n, masonry) {
  ctx.fillStyle = masonry ? "#6d6256" : "#5a5046";
  ctx.fillRect(0, 0, n, n);
  const cells = masonry ? 7 : 10;
  const s = n / cells;
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      const ox = (y % 2) * s * 0.45;
      const px = x * s + ox + 1.5, py = y * s + 1.5;
      const w = s - 3, h = s - 3;
      const shade = 90 + Math.floor(hash2(x + 3, y + 7) * 50);
      ctx.fillStyle = `rgb(${shade + 18},${shade + 8},${shade - 6})`;
      ctx.fillRect(px, py, w, h);
      ctx.strokeStyle = "rgba(30,22,16,.55)";
      ctx.strokeRect(px, py, w, h);
      ctx.fillStyle = "rgba(255,230,190,.08)";
      ctx.fillRect(px + 2, py + 2, w * 0.4, 2);
    }
  }
}
function drawStone(ctx, n) {
  ctx.fillStyle = "#7a6a58";
  ctx.fillRect(0, 0, n, n);
  for (let i = 0; i < 90; i++) {
    const x = hash2(i, 2) * n, y = hash2(i, 9) * n, r = 4 + hash2(i, 4) * 10;
    ctx.fillStyle = `rgba(${70 + hash2(i, 1) * 40},${58 + hash2(i, 3) * 30},${46},.35)`;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = "rgba(40,28,20,.35)";
  for (let y = 0; y < n; y += 18) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(n, y + 4); ctx.stroke();
  }
}
function drawObsidian(ctx, n) {
  ctx.fillStyle = "#161014";
  ctx.fillRect(0, 0, n, n);
  for (let i = 0; i < 40; i++) {
    ctx.strokeStyle = `rgba(255,${70 + (i % 5) * 18},20,${0.35 + (i % 3) * 0.15})`;
    ctx.lineWidth = 1.2 + (i % 3);
    ctx.beginPath();
    let x = hash2(i, 1) * n, y = hash2(i, 2) * n;
    ctx.moveTo(x, y);
    for (let k = 0; k < 6; k++) { x += (hash2(i, k + 3) - 0.5) * 28; y += 10 + hash2(i, k + 8) * 16; ctx.lineTo(x, y); }
    ctx.stroke();
  }
}
function drawScales(ctx, n) {
  ctx.fillStyle = "#8d8674";
  ctx.fillRect(0, 0, n, n);
  const rows = 14, cols = 12;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const px = x * (n / cols) + (y % 2) * (n / cols) * 0.5;
      const py = y * (n / rows);
      ctx.fillStyle = `rgb(${130 + (x + y) % 5 * 8},${122 + y % 4 * 6},${100})`;
      ctx.beginPath();
      ctx.ellipse(px, py, n / cols * 0.48, n / rows * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(50,42,32,.45)";
      ctx.stroke();
    }
  }
}
function drawSteel(ctx, n) {
  const g = ctx.createLinearGradient(0, 0, n, n);
  g.addColorStop(0, "#d5dde4"); g.addColorStop(0.5, "#8e99a4"); g.addColorStop(1, "#c5ced6");
  ctx.fillStyle = g; ctx.fillRect(0, 0, n, n);
  ctx.strokeStyle = "rgba(255,255,255,.18)";
  for (let i = 0; i < 18; i++) {
    ctx.beginPath(); ctx.moveTo(0, i * 14); ctx.lineTo(n, i * 14 + 8); ctx.stroke();
  }
}
function drawBump(ctx, n, kind) {
  ctx.fillStyle = "#808080"; ctx.fillRect(0, 0, n, n);
  if (kind === "cobble") drawCobble(ctx, n, false);
  else if (kind === "masonry") drawCobble(ctx, n, true);
  else if (kind === "stone") drawStone(ctx, n);
  else if (kind === "obsidian") drawObsidian(ctx, n);
  else if (kind === "scales") drawScales(ctx, n);
  else drawSteel(ctx, n);
  const img = ctx.getImageData(0, 0, n, n);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = (img.data[i] + img.data[i + 1] + img.data[i + 2]) / 3;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
}
function drawCloud(ctx, n) {
  ctx.clearRect(0, 0, n, n);
  for (let i = 0; i < 28; i++) {
    const x = hash2(i, 1) * n, y = hash2(i, 2) * n, r = 18 + hash2(i, 3) * 36;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, "rgba(255,244,226,.55)");
    g.addColorStop(1, "rgba(255,244,226,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
}
function drawEye(ctx, n) {
  ctx.clearRect(0, 0, n, n);
  ctx.fillStyle = "#f0c14a";
  ctx.beginPath(); ctx.ellipse(n / 2, n / 2, n * 0.42, n * 0.28, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#2a1808";
  ctx.beginPath(); ctx.ellipse(n / 2, n / 2, n * 0.16, n * 0.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffe9a0";
  ctx.beginPath(); ctx.arc(n / 2 - 4, n / 2 - 4, 4, 0, Math.PI * 2); ctx.fill();
}

const cobbleC = makeCanvas((ctx, n) => drawCobble(ctx, n, false));
const masonryC = makeCanvas((ctx, n) => drawCobble(ctx, n, true));
const stoneC = makeCanvas(drawStone);
const obsC = makeCanvas(drawObsidian);
const scaleC = makeCanvas(drawScales);
const steelC = makeCanvas(drawSteel);
const cloudC = makeCanvas(drawCloud, 256);
const eyeC = makeCanvas(drawEye, 128);

const maps = {
  cobble: texFrom(cobbleC, 8),
  masonry: texFrom(masonryC, 6),
  stone: texFrom(stoneC, 3),
  obsidian: texFrom(obsC, 2),
  scales: texFrom(scaleC, 3),
  steel: texFrom(steelC, 2),
  cobbleB: bumpFrom(makeCanvas((ctx, n) => drawBump(ctx, n, "cobble")), 8),
  masonryB: bumpFrom(makeCanvas((ctx, n) => drawBump(ctx, n, "masonry")), 6),
  stoneB: bumpFrom(makeCanvas((ctx, n) => drawBump(ctx, n, "stone")), 3),
  obsB: bumpFrom(makeCanvas((ctx, n) => drawBump(ctx, n, "obsidian")), 2),
  scaleB: bumpFrom(makeCanvas((ctx, n) => drawBump(ctx, n, "scales")), 3),
  steelB: bumpFrom(makeCanvas((ctx, n) => drawBump(ctx, n, "steel")), 2),
  cloud: texFrom(cloudC, 1),
  eye: texFrom(eyeC, 1),
};
maps.cloud.wrapS = maps.cloud.wrapT = THREE.ClampToEdgeWrapping;
maps.eye.wrapS = maps.eye.wrapT = THREE.ClampToEdgeWrapping;

const ART = {};
const ART_FILES = {
  cobble: "tex-cobble.webp",
  cobbleN: "tex-cobble-normal.webp",
  cobbleR: "tex-cobble-rough.webp",
  wall: "tex-wall-citadel.webp",
  wallN: "tex-wall-citadel-normal.webp",
  wallR: "tex-wall-citadel-rough.webp",
  earth: "tex-ground-earth.webp",
  earthN: "tex-ground-earth-normal.webp",
  earthR: "tex-ground-earth-rough.webp",
  rock: "tex-mountain-rock.webp",
  rockN: "tex-mountain-rock-normal.webp",
  rockR: "tex-mountain-rock-rough.webp",
  lava: "tex-lava-river.webp",
  pine: "prop-pine-tree.webp",
  gnarled: "prop-gnarled-tree.webp",
  boulder: "prop-rock-boulder.webp",
  brazier: "prop-fire-brazier.webp",
  grass: "tex-meadow-grass.webp",
  dirt: "tex-dirt-path.webp",
  flowers: "prop-wildflowers.webp",
  sunset: "bg-sunset-castles.webp",
  burning: "bg-burning-city.webp",
  rune: "rune-dragon-eye.webp",
};

function loadImage(name) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Missing art " + name));
    img.src = BASE + name;
  });
}

function brightenAlbedo(img, gain, warm = 1) {
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, c.width, c.height);
  const px = data.data;
  for (let i = 0; i < px.length; i += 4) {
    px[i] = Math.min(255, px[i] * gain * warm);
    px[i + 1] = Math.min(255, px[i + 1] * gain * (0.92 + warm * 0.06));
    px[i + 2] = Math.min(255, px[i + 2] * gain * 0.86);
  }
  ctx.putImageData(data, 0, 0);
  return c;
}
function liftAlbedo(img, gain) {
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, c.width, c.height);
  const px = data.data;
  for (let i = 0; i < px.length; i += 4) {
    px[i] = Math.min(255, px[i] * gain);
    px[i + 1] = Math.min(255, px[i + 1] * gain * 1.02);
    px[i + 2] = Math.min(255, px[i + 2] * gain * 1.08);
  }
  ctx.putImageData(data, 0, 0);
  return c;
}

function texFromImage(img, repeatX = 1, repeatY = 1, wrap = true) {
  const t = new THREE.Texture(img);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.repeat.set(repeatX, repeatY);
  t.anisotropy = MAX_ANISO;
  t.needsUpdate = true;
  return t;
}

function dataTexFromImage(img) {
  const t = new THREE.Texture(img);
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = MAX_ANISO;
  t.needsUpdate = true;
  return t;
}

function applyPbr(mat, map, normal, rough, nScale, color) {
  mat.map = map;
  mat.normalMap = normal;
  mat.normalScale = new THREE.Vector2(nScale, nScale);
  mat.roughnessMap = rough;
  mat.roughness = 1;
  mat.metalness = 0.04;
  mat.bumpMap = null;
  if (color) mat.color.set(color);
  mat.needsUpdate = true;
}

async function loadArt() {
  const keys = Object.keys(ART_FILES).filter((k) => !["boulder", "brazier"].includes(k));
  const images = await Promise.all(keys.map((k) => loadImage(ART_FILES[k])));
  keys.forEach((k, i) => { ART[k] = images[i]; });
  maps.cobble = texFromImage(brightenAlbedo(ART.cobble, 1.55, 1.06), 1, 1, true);
  maps.cobbleN = dataTexFromImage(ART.cobbleN);
  maps.cobbleR = dataTexFromImage(ART.cobbleR);
  maps.wall = texFromImage(liftAlbedo(ART.wall, 3.05), 1, 1, true);
  maps.wallN = dataTexFromImage(ART.wallN);
  maps.wallR = dataTexFromImage(ART.wallR);
  maps.earth = texFromImage(brightenAlbedo(ART.earth, 1.35, 1.04), 1, 1, true);
  maps.earthN = dataTexFromImage(ART.earthN);
  maps.earthR = dataTexFromImage(ART.earthR);
  maps.rock = texFromImage(brightenAlbedo(ART.rock, 1.7, 1.02), 1, 1, true);
  maps.rockN = dataTexFromImage(ART.rockN);
  maps.rockR = dataTexFromImage(ART.rockR);
  maps.lava = texFromImage(ART.lava, 1, 1, true);
  maps.pine = texFromImage(ART.pine, 1, 1, false);
  maps.gnarled = texFromImage(ART.gnarled, 1, 1, false);
  maps.boulder = "boulder";
  maps.grass = texFromImage(ART.grass, 1, 1, true);
  maps.dirt = texFromImage(ART.dirt, 1, 1, true);
  maps.flowers = texFromImage(ART.flowers, 1, 1, false);
  maps.sunset = texFromImage(ART.sunset, 1, 1, false);
  maps.burning = texFromImage(ART.burning, 1, 1, false);
  maps.runeEye = texFromImage(ART.rune, 1, 1, false);
  applyPbr(mats.cobble, maps.cobble, maps.cobbleN, maps.cobbleR, 1.7, 0xe8dcc8);
  applyPbr(mats.masonry, maps.wall, maps.wallN, maps.wallR, 2.15, 0x6a6e78);
  applyPbr(mats.stone, maps.wall, maps.wallN, maps.wallR, 2.2, 0x60626c);
  applyPbr(mats.darkStone, maps.wall, maps.wallN, maps.wallR, 2.35, 0x484a54);
  applyPbr(mats.earth, maps.earth, maps.earthN, maps.earthR, 1.45, 0xf0dcc0);
  applyPbr(mats.rock, maps.rock, maps.rockN, maps.rockR, 1.75, 0xc8c4bc);
  [mats.stone, mats.darkStone, mats.masonry].forEach((m) => {
    m.emissive.set(0x12141a);
    m.emissiveIntensity = 0.16;
  });
  mats.lava.map = maps.lava;
  mats.lava.emissiveMap = maps.lava;
  mats.lava.emissive.set(0xff6a18);
  mats.lava.emissiveIntensity = 2.15;
  mats.lava.roughness = 0.62;
  mats.lava.metalness = 0.08;
  mats.lava.needsUpdate = true;
}

function tiledMaterial(srcMat, rx, ry) {
  const mat = srcMat.clone();
  ["map", "normalMap", "roughnessMap", "bumpMap", "emissiveMap"].forEach((key) => {
    if (!srcMat[key]) return;
    mat[key] = srcMat[key].clone();
    mat[key].wrapS = mat[key].wrapT = THREE.RepeatWrapping;
    mat[key].repeat.set(rx, ry);
    mat[key].anisotropy = MAX_ANISO;
    mat[key].needsUpdate = true;
  });
  if (srcMat.normalScale) mat.normalScale = srcMat.normalScale.clone();
  return mat;
}

function spriteMat(map, extra = {}) {
  return new THREE.MeshBasicMaterial({
    map,
    transparent: true,
    alphaTest: 0.12,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
    ...extra,
  });
}

function makeBillboard(map, height, aspect) {
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({
    map,
    transparent: true,
    alphaTest: 0.12,
    depthWrite: false,
    toneMapped: false,
  }));
  spr.center.set(0.5, 0);
  spr.scale.set(height * aspect, height, 1);
  spr.userData.baseH = height;
  spr.userData.baseW = height * aspect;
  return spr;
}

function makeShadowBlob(w, d) {
  const blob = new THREE.Mesh(
    new THREE.CircleGeometry(1, 18),
    new THREE.MeshBasicMaterial({ color: 0x120804, transparent: true, opacity: 0.38, depthWrite: false })
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.03;
  blob.scale.set(w, d, 1);
  blob.userData.shadowBlob = true;
  return blob;
}

function faceCamera(obj) {
  if (!obj) return;
  obj.lookAt(camera.position);
}

const gltfModels = { titan: null, horse: null, knight: null, dragon: null };
const modelWait = {};
const gltfLoader = new GLTFLoader();
gltfLoader.setMeshoptDecoder(MeshoptDecoder);
function modelPath(kind) {
  if (kind === "titan") return QUALITY === "hd" ? "models/titan-hd.glb" : "models/titan.glb";
  const base = kind === "horse" ? "anna-horse" : kind === "knight" ? "anna-knight" : "dragon-flight";
  return QUALITY === "hd" ? "models/" + base + "-hd.glb" : "models/" + base + ".glb";
}
async function ensureModel(kind) {
  if (gltfModels[kind]) return gltfModels[kind];
  if (!modelWait[kind]) {
    modelWait[kind] = gltfLoader.loadAsync(BASE + modelPath(kind)).then((gltf) => {
      gltfModels[kind] = gltf;
      return gltf;
    });
  }
  return modelWait[kind];
}
async function loadModels() {
  await MeshoptDecoder.ready;
  await Promise.all([ensureModel("titan"), ensureModel("horse")]);
}
function meshBounds(root) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
    box.union(b);
  });
  return box;
}

function repairTangents(geometry) {
  const tangent = geometry.getAttribute("tangent");
  if (!tangent) return;
  let bad = false;
  for (let i = 0; i < tangent.count; i++) {
    const x = tangent.getX(i), y = tangent.getY(i), z = tangent.getZ(i);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z) || x * x + y * y + z * z < 1e-8) {
      bad = true;
      break;
    }
  }
  if (!bad) return;
  geometry.deleteAttribute("tangent");
  if (geometry.index && geometry.getAttribute("position") && geometry.getAttribute("normal") && geometry.getAttribute("uv")) {
    geometry.computeTangents();
    const rebuilt = geometry.getAttribute("tangent");
    if (rebuilt) {
      for (let i = 0; i < rebuilt.count; i++) {
        if (!Number.isFinite(rebuilt.getX(i)) || !Number.isFinite(rebuilt.getY(i)) || !Number.isFinite(rebuilt.getZ(i))) {
          geometry.deleteAttribute("tangent");
          break;
        }
      }
    }
  }
}

function floatGeometry(geometry) {
  Object.keys(geometry.attributes).forEach((name) => {
    const attr = geometry.attributes[name];
    if (!attr || (attr.array instanceof Float32Array && !attr.normalized)) return;
    const arr = new Float32Array(attr.count * attr.itemSize);
    for (let i = 0; i < attr.count; i++) {
      for (let k = 0; k < attr.itemSize; k++) arr[i * attr.itemSize + k] = attr.getComponent(i, k);
    }
    geometry.setAttribute(name, new THREE.BufferAttribute(arr, attr.itemSize, false));
  });
}

function normalizeMotionSpace(geometry) {
  const pos = geometry.getAttribute("position");
  if (!pos) return;
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const height = Math.max(0.001, box.max.y - box.min.y);
  const cx = (box.min.x + box.max.x) * 0.5;
  const cz = (box.min.z + box.max.z) * 0.5;
  for (let i = 0; i < pos.count; i++) {
    pos.setXYZ(i, (pos.getX(i) - cx) / height, (pos.getY(i) - box.min.y) / height, (pos.getZ(i) - cz) / height);
  }
  pos.needsUpdate = true;
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
}

function prepGltf(gltf, targetH, opts = {}) {
  const root = cloneSkinned(gltf.scene);
  let box = meshBounds(root);
  const size = new THREE.Vector3();
  box.getSize(size);
  const scale = size.y > 0.001 ? targetH / size.y : 1;
  root.scale.setScalar(scale);
  box = meshBounds(root);
  const center = new THREE.Vector3();
  box.getCenter(center);
  root.position.x -= center.x;
  root.position.z -= center.z;
  root.position.y -= box.min.y;
  const matsOut = [];
  const envMap = ensureTitanEnv();
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (o.geometry) {
      if (opts.motion) o.geometry = o.geometry.clone();
      floatGeometry(o.geometry);
      if (opts.motion) normalizeMotionSpace(o.geometry);
      repairTangents(o.geometry);
    }
    o.castShadow = !lowQ;
    o.receiveShadow = !lowQ;
    const src = Array.isArray(o.material) ? o.material : [o.material];
    const cloned = src.map((m) => {
      if (!m) return m;
      const copy = m.clone();
      copy.envMap = envMap;
      copy.envMapIntensity = opts.envIntensity ?? 1.15;
      if (copy.color) copy.color.set(opts.tint ?? 0xffffff);
      if (copy.metalness !== undefined) copy.metalness = Math.min(copy.metalness, opts.metalCap ?? 0.28);
      if (copy.roughness !== undefined) copy.roughness = Math.max(copy.roughness, 0.46);
      if (opts.lift && copy.color) copy.color.offsetHSL(0, 0, opts.lift);
      if (copy.normalScale) copy.normalScale.set(opts.normalScale ?? 1.15, opts.normalScale ?? 1.15);
      if (opts.emissive && copy.emissive) {
        copy.emissive = copy.emissive.clone();
        copy.emissive.set(0xffffff);
        copy.emissiveIntensity = opts.emissive;
      }
      matsOut.push(copy);
      return copy;
    });
    o.material = Array.isArray(o.material) ? cloned : cloned[0];
  });
  if (opts.motion === "knight") poseKnight(root);
  if (opts.motion) attachMotion(root, opts.motion);
  return { root, scale, size, mats: matsOut };
}

function poseKnight(root) {
  const smooth = (edge0, edge1, x) => {
    const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  };
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const side = x >= 0 ? 1 : -1;
      const outward = smooth(0.13, 0.2, Math.abs(x));
      const limb = x >= 0 ? smooth(0.68, 0.74, y) : smooth(0.16, 0.24, y);
      const head = 1 - smooth(0.88, 0.95, y);
      const w = outward * limb * head;
      if (w < 0.001) continue;
      const sx = side * 0.145, sy = 0.79;
      const ang = -side * 1.22;
      const dx = x - sx, dy = y - sy;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const rx = sx + dx * ca - dy * sa;
      const ry = sy + dx * sa + dy * ca;
      pos.setXYZ(i, x + (rx - x) * w, y + (ry - y) * w, z);
    }
    pos.needsUpdate = true;
    o.geometry.computeVertexNormals();
  });
}

const motionMats = [];
function attachMotion(root, kind) {
  root.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const matsNow = Array.isArray(o.material) ? o.material : [o.material];
    matsNow.forEach((mat) => {
      mat.userData.motion = kind;
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = { value: 0 };
        shader.uniforms.uAmp = { value: 1 };
        shader.uniforms.uSlam = { value: 0 };
        mat.userData.shader = shader;
        shader.vertexShader = shader.vertexShader
          .replace("#include <common>", "#include <common>\nuniform float uTime;\nuniform float uAmp;\nuniform float uSlam;\n");
        const chunk = motionChunk(kind);
        if (shader.vertexShader.includes("#include <skinning_vertex>")) {
          shader.vertexShader = shader.vertexShader.replace("#include <skinning_vertex>", "#include <skinning_vertex>\n" + chunk);
        } else {
          shader.vertexShader = shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n" + chunk);
        }
      };
      mat.customProgramCacheKey = () => "anna-motion-" + kind;
      mat.needsUpdate = true;
      motionMats.push(mat);
    });
  });
}
function motionChunk(kind) {
  if (kind === "horse") {
    return `
      float leg = smoothstep(0.46, 0.12, position.y);
      float side = position.x >= 0.0 ? 1.0 : -1.0;
      float gait = uTime * 11.0 + (position.z > 0.0 ? 0.0 : 3.14159) + side * 0.55;
      transformed.z += sin(gait) * 0.075 * leg * uAmp;
      transformed.y += max(0.0, sin(gait)) * 0.04 * leg * uAmp;
      float tail = smoothstep(-0.22, -0.5, position.z) * smoothstep(0.28, 0.62, position.y);
      transformed.x += sin(uTime * 7.5) * 0.035 * tail;
      float mane = smoothstep(0.62, 0.92, position.y) * smoothstep(0.05, 0.28, position.z);
      transformed.x += sin(uTime * 9.0) * 0.012 * mane;
    `;
  }
  if (kind === "knight") {
    return `
      float side = position.x >= 0.0 ? 1.0 : -1.0;
      float arm = smoothstep(0.12, 0.2, abs(position.x)) * smoothstep(0.28, 0.42, position.y) * (1.0 - smoothstep(0.86, 0.94, position.y));
      float swing = sin(uTime * 8.4 + side * 3.14159) * 0.028 * arm * uAmp;
      transformed.z += swing;
      transformed.x += side * swing * 0.35;
      float leg = smoothstep(0.42, 0.06, position.y);
      transformed.z += sin(uTime * 9.2 + side * 3.14159) * 0.03 * leg * uAmp;
      transformed.y += abs(sin(uTime * 9.2)) * 0.01 * uAmp;
      float cape = smoothstep(0.12, -0.06, position.z) * smoothstep(0.35, 0.78, position.y);
      transformed.z -= (0.015 + sin(uTime * 6.0) * 0.016) * cape;
    `;
  }
  if (kind === "dragon") {
    return `
      float wing = smoothstep(0.16, 0.38, abs(position.x)) * smoothstep(0.34, 0.62, position.y);
      float flap = sin(uTime * 7.2);
      transformed.y += flap * wing * 0.16 * uAmp;
      transformed.z += flap * wing * 0.04;
      float tail = smoothstep(0.22, 0.02, position.z) * smoothstep(0.18, 0.42, position.y);
      transformed.x += sin(uTime * 5.0) * 0.04 * tail;
    `;
  }
  return `
    float wing = smoothstep(0.18, 0.38, abs(position.x)) * smoothstep(0.48, 0.72, position.y);
    transformed.y += sin(uTime * 1.35) * wing * abs(position.x) * 0.55;
    transformed.z -= sin(uTime * 1.35) * wing * 0.05;
    float arm = smoothstep(0.12, 0.28, abs(position.x)) * smoothstep(0.28, 0.42, position.y) * (1.0 - smoothstep(0.62, 0.78, position.y));
    transformed.z += uSlam * arm * 0.18;
    transformed.y -= uSlam * arm * 0.16;
    float jaw = smoothstep(0.78, 0.9, position.y) * smoothstep(0.02, 0.16, position.z);
    transformed.y -= (0.012 + uSlam * 0.04) * jaw;
  `;
}
function tickMotion(kind, amp, slam) {
  motionMats.forEach((mat) => {
    if (mat.userData.motion !== kind || !mat.userData.shader) return;
    mat.userData.shader.uniforms.uTime.value = S.t;
    mat.userData.shader.uniforms.uAmp.value = amp;
    mat.userData.shader.uniforms.uSlam.value = slam || 0;
  });
}

function dressTitan(titan) {
  const titanGltf = gltfModels.titan;
  if (!titanGltf || !titan) return titan;
  const keep = new Set([
    titan.userData.chest,
    titan.userData.gaze,
    titan.userData.gazeT,
    titan.userData.beam,
    titan.userData.zone,
  ]);
  const drop = [];
  titan.children.forEach((child) => { if (!keep.has(child)) drop.push(child); });
  drop.forEach((child) => titan.remove(child));
  if (titan.userData.chest) titan.userData.chest.visible = false;
  const targetH = 16.4;
  const dressed = prepGltf(titanGltf, targetH, { envIntensity: 1.2, normalScale: 1.25, emissive: 2.35, motion: "titan" });
  const root = dressed.root;
  const scale = dressed.scale;
  const size = dressed.size;
  const lavaMats = dressed.mats;
  titan.add(root);
  titan.userData.glbRoot = root;
  titan.userData.glbScale = scale;
  titan.userData.glbY = root.position.y;
  titan.userData.glbZ = root.position.z;
  titan.userData.lavaMats = lavaMats;
  if (titan.userData.chest) {
    titan.userData.chest.visible = false;
    titan.userData.chest.position.set(0, targetH * 0.52, size.z * scale * 0.55);
  }
  if (titanGltf.animations && titanGltf.animations.length) {
    const mixer = new THREE.AnimationMixer(root);
    titanGltf.animations.forEach((clip) => mixer.clipAction(clip).play());
    titan.userData.mixer = mixer;
  }
  const chestGlow = new THREE.PointLight(0xff6a22, 9.4, 54, 1.25);
  chestGlow.position.set(0, targetH * 0.58, size.z * scale * 0.85);
  chestGlow.userData.lava = true;
  titan.add(chestGlow);
  titan.userData.lavaLight = chestGlow;
  const rim = new THREE.PointLight(0xffc078, 7.2, 58, 1.35);
  rim.position.set(-6.4, targetH * 0.92, -4.2);
  rim.userData.lava = true;
  titan.add(rim);
  const fillFront = new THREE.PointLight(0xffb070, 6.4, 46, 1.4);
  fillFront.position.set(2.8, targetH * 0.64, 8.2);
  fillFront.userData.lava = true;
  titan.add(fillFront);
  const eyeGlow = new THREE.PointLight(0xffc060, 4.8, 28, 1.45);
  eyeGlow.position.set(0, targetH * 0.86, size.z * scale * 0.78);
  eyeGlow.userData.lava = true;
  titan.add(eyeGlow);
  const key = new THREE.SpotLight(0xffe0b0, 14, 70, 0.62, 0.42, 1.05);
  key.position.set(4.5, targetH * 1.15, 10);
  key.target.position.set(0, targetH * 0.55, 0);
  titan.add(key);
  titan.add(key.target);
  titan.userData.keyLight = key;
  return titan;
}

function tickTitan(titan) {
  if (!titan || !titan.userData.glbRoot) return;
  const root = titan.userData.glbRoot;
  const breath = Math.sin(S.t * 1.05);
  const base = titan.userData.glbScale || 1;
  root.scale.set(base * (1 + breath * 0.012), base * (1 + breath * 0.04), base * (1 + breath * 0.018));
  root.position.y = (titan.userData.glbY || 0) + breath * 0.12;
  const aimZ = S.phase === 3 ? S.z : S.phase === 2 ? S.z : 8;
  const turn = Math.atan2(S.x - titan.position.x, aimZ - titan.position.z);
  root.rotation.y = turn * 0.22 + Math.sin(S.t * 0.42) * 0.045;
  root.rotation.z = Math.sin(S.t * 0.36) * 0.028;
  root.rotation.x = breath * 0.018 + (titan.userData.slam || 0) * 0.18;
  const pulse = 2.55 + Math.sin(S.t * 2.7) * 0.85 + Math.sin(S.t * 6.1) * 0.22;
  (titan.userData.lavaMats || []).forEach((m) => { m.emissiveIntensity = pulse; });
  if (titan.userData.lavaLight) titan.userData.lavaLight.intensity = 8.6 + Math.sin(S.t * 3.2) * 1.8;
  if (titan.userData.keyLight) titan.userData.keyLight.intensity = 13.2 + Math.sin(S.t * 1.6) * 1.4;
}

function spawnTitan() {
  const titan = dressTitan(makeTitan());
  titan.userData.titanInstance = true;
  return titan;
}

function makeBackdropMaterial(map) {
  return new THREE.ShaderMaterial({
    uniforms: { uMap: { value: map } },
    side: THREE.BackSide,
    transparent: false,
    depthWrite: true,
    fog: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform sampler2D uMap; varying vec2 vUv;
      void main(){
        float u = fract(vUv.x);
        float v = clamp(vUv.y, 0.001, 0.999);
        vec3 col = texture2D(uMap, vec2(u, v)).rgb;
        float seam = min(u, 1.0 - u);
        float blend = smoothstep(0.0, 0.08, seam);
        vec3 edge = mix(texture2D(uMap, vec2(0.002, v)).rgb, texture2D(uMap, vec2(0.998, v)).rgb, 0.5);
        col = mix(edge, col, blend);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

function addBackdrop(phase, title = false) {
  const src = phase === 2 ? maps.burning : maps.sunset;
  if (!src) return;
  const map = src.clone();
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.needsUpdate = true;
  const radius = phase === 2 ? 92 : 180;
  const height = phase === 2 ? 130 : 210;
  const sky = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 48, 1, true), makeBackdropMaterial(map));
  sky.position.y = phase === 2 ? 36 : 62;
  sky.position.z = title ? -8 : phase === 1 ? S.p1Len * 0.35 : 0;
  sky.renderOrder = -8;
  sky.userData.backdrop = true;
  world.add(sky);
}

function makeHorseRider() {
  const g = new THREE.Group();
  if (gltfModels.horse) {
    const dressed = prepGltf(gltfModels.horse, 2.85, { envIntensity: 1.35, normalScale: 1.05, tint: 0xfff6ee, metalCap: 0.18, lift: 0.06, motion: "horse" });
    g.add(dressed.root);
    g.userData.glbRoot = dressed.root;
  }
  g.add(makeShadowBlob(1.15, 1.7));
  const dust = makeEmbers(lowQ ? 10 : 22, 1.4, 0xc4a078);
  dust.position.set(0, 0.15, -0.9);
  g.add(dust);
  g.userData.dust = dust;
  g.userData.modelMode = "horse";
  return g;
}

function makeKnightSprite() {
  const g = new THREE.Group();
  if (gltfModels.knight) {
    const dressed = prepGltf(gltfModels.knight, 2.15, { envIntensity: 1.3, normalScale: 1.1, tint: 0xfff6ee, metalCap: 0.32, motion: "knight" });
    dressed.root.userData.baseScale = dressed.scale;
    g.add(dressed.root);
    g.userData.glbRoot = dressed.root;
  }
  g.add(makeShadowBlob(0.55, 0.7));
  const key = new THREE.PointLight(0xffe2b8, 2.4, 8, 1.6);
  key.position.set(0.4, 1.7, 0.8);
  g.add(key);
  g.rotation.y = Math.PI;
  g.userData.modelMode = "knight";
  g.userData.yaw = Math.PI;
  return g;
}

function makeDragonFlight(faceViewer = false) {
  const g = new THREE.Group();
  if (gltfModels.dragon) {
    const dressed = prepGltf(gltfModels.dragon, 3.35, { envIntensity: 1.55, normalScale: 1.05, tint: 0xfff6ee, metalCap: 0.2, lift: 0.14, motion: "dragon" });
    dressed.root.rotation.y = faceViewer ? 0.72 : Math.PI;
    g.add(dressed.root);
    g.userData.glbRoot = dressed.root;
  }
  const fire = new THREE.PointLight(0xffe2b8, 5.2, 18, 1.5);
  fire.position.set(0.2, 1.8, 1.1);
  fire.userData.flicker = true;
  g.add(fire);
  const trail = makeEmbers(lowQ ? 12 : 28, 1.6, 0xffb050);
  trail.position.set(0, 0.6, 1.2);
  g.add(trail);
  g.userData.trail = trail;
  g.userData.modelMode = "dragon";
  return g;
}

let flameTex = null;
function flameSpriteTex() {
  if (flameTex) return flameTex;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  const glow = ctx.createRadialGradient(64, 70, 2, 64, 64, 62);
  glow.addColorStop(0, "rgba(255,255,245,1)");
  glow.addColorStop(0.16, "rgba(255,226,140,0.95)");
  glow.addColorStop(0.4, "rgba(255,112,28,0.62)");
  glow.addColorStop(0.7, "rgba(170,28,8,0.2)");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 128, 128);
  flameTex = new THREE.CanvasTexture(c);
  flameTex.colorSpace = THREE.SRGBColorSpace;
  return flameTex;
}
function makeFireball(scale = 1) {
  const g = new THREE.Group();
  const tex = flameSpriteTex();
  const flame = (color, w, h, opacity) => {
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex, color, transparent: true, opacity,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    }));
    spr.scale.set(w, h, 1);
    spr.userData.flameBit = true;
    return spr;
  };
  const core = flame(0xfff6dc, 0.28 * scale, 0.4 * scale, 0.98);
  const mid = flame(0xff8a28, 0.7 * scale, 1.15 * scale, 0.78);
  const halo = flame(0xff3a10, 1.05 * scale, 1.7 * scale, 0.42);
  mid.position.y = 0.08 * scale;
  halo.position.y = 0.16 * scale;
  g.add(core); g.add(mid); g.add(halo);
  g.userData.flameCore = core;
  g.userData.flameMid = mid;
  g.userData.flameHalo = halo;
  g.userData.fireScale = scale;
  const sparks = makeEmbers(lowQ ? 8 : 16, 0.85 * scale, 0xffc070);
  g.add(sparks);
  g.userData.sparks = sparks;
  g.userData.fireball = true;
  return g;
}

function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

const mats = {
  stone: new THREE.MeshStandardMaterial({ map: maps.stone, bumpMap: maps.stoneB, bumpScale: 0.18, color: 0xcbb89a, roughness: 1, metalness: 0.04 }),
  darkStone: new THREE.MeshStandardMaterial({ map: maps.stone, bumpMap: maps.stoneB, bumpScale: 0.22, color: 0x6a5a4a, roughness: 1, metalness: 0.04 }),
  cobble: new THREE.MeshStandardMaterial({ map: maps.cobble, bumpMap: maps.cobbleB, bumpScale: 0.28, roughness: 1, metalness: 0.04 }),
  masonry: new THREE.MeshStandardMaterial({ map: maps.masonry, bumpMap: maps.masonryB, bumpScale: 0.24, roughness: 1, metalness: 0.04 }),
  earth: new THREE.MeshStandardMaterial({ color: 0x8a7054, roughness: 1, metalness: 0.04 }),
  rock: new THREE.MeshStandardMaterial({ color: 0x6a6258, roughness: 1, metalness: 0.04 }),
  lava: new THREE.MeshStandardMaterial({ color: 0x2a120c, roughness: 0.62, metalness: 0.08, emissive: 0xff4a10, emissiveIntensity: 1.4 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xd4a24a, roughness: 0.32, metalness: 0.62, emissive: 0x6a3a08, emissiveIntensity: 0.4 }),
  ivory: new THREE.MeshStandardMaterial({ color: 0xf3e6c8, roughness: 0.58 }),
  cloak: new THREE.MeshStandardMaterial({ color: 0xefe0bc, roughness: 0.68, side: THREE.DoubleSide }),
  armor: new THREE.MeshStandardMaterial({ map: maps.steel, bumpMap: maps.steelB, bumpScale: 0.08, color: 0xd5dde6, roughness: 0.28, metalness: 0.86 }),
  hair: new THREE.MeshStandardMaterial({ color: 0xffe9a0, roughness: 0.36, emissive: 0xc9a24a, emissiveIntensity: 0.32 }),
  skin: new THREE.MeshStandardMaterial({ color: 0xe8c2a4, roughness: 0.52 }),
  horse: new THREE.MeshStandardMaterial({ color: 0x12100e, roughness: 0.48, metalness: 0.08 }),
  mane: new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 0.72 }),
  obsidian: new THREE.MeshStandardMaterial({ map: maps.obsidian, bumpMap: maps.obsB, bumpScale: 0.35, color: 0x3a2a2c, roughness: 0.34, metalness: 0.48, emissive: 0x3a1008, emissiveIntensity: 0.25 }),
  magma: new THREE.MeshStandardMaterial({ color: 0xff6a18, roughness: 0.32, emissive: 0xff3a00, emissiveIntensity: 1.8 }),
  dragon: new THREE.MeshStandardMaterial({ map: maps.scales, bumpMap: maps.scaleB, bumpScale: 0.22, color: 0xd2c6aa, roughness: 0.42, metalness: 0.22 }),
  eye: new THREE.MeshStandardMaterial({ color: 0xffd24a, emissive: 0xffc020, emissiveIntensity: 2.4, roughness: 0.18 }),
  fire: new THREE.MeshStandardMaterial({ color: 0xff8a22, emissive: 0xff4a00, emissiveIntensity: 2.1, transparent: true, opacity: 0.82 }),
  membrane: new THREE.MeshStandardMaterial({ color: 0xd46228, roughness: 0.42, metalness: 0.08, transparent: true, opacity: 0.82, side: THREE.DoubleSide, emissive: 0xff4a10, emissiveIntensity: 0.45 }),
  dragonWing: new THREE.MeshStandardMaterial({ map: maps.scales, color: 0xe0d2b0, roughness: 0.48, side: THREE.DoubleSide, transparent: true, opacity: 0.95 }),
  cloud: new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: true,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      { uMap: { value: maps.cloud }, uColor: { value: new THREE.Color(0xc4b09a) }, uOpacity: { value: 0.34 } },
    ]),
    vertexShader: `
      varying vec2 vUv;
      #include <fog_pars_vertex>
      void main(){
        vUv = uv;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      #include <fog_pars_fragment>
      void main(){
        vec4 tex = texture2D(uMap, vUv);
        float edge = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x) * smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.78, vUv.y);
        float a = tex.a * edge * uOpacity;
        if (a < 0.015) discard;
        gl_FragColor = vec4(uColor * tex.rgb, a);
        #include <fog_fragment>
      }`,
  }),
  rune: new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xffb020, emissiveIntensity: 1.8, roughness: 0.25, metalness: 0.4 }),
  window: new THREE.MeshStandardMaterial({ color: 0xffc878, emissive: 0xff9a30, emissiveIntensity: 1.6, roughness: 0.3 }),
  smoke: new THREE.MeshStandardMaterial({ color: 0x3a2a24, roughness: 1, transparent: true, opacity: 0.28, depthWrite: false }),
};

function mesh(geo, mat, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast && !lowQ; m.receiveShadow = !lowQ;
  return m;
}
function box(w, h, d, mat) { return mesh(new THREE.BoxGeometry(w, h, d), mat); }
function sph(r, mat, seg = 14) { return mesh(new THREE.SphereGeometry(r, seg, seg), mat); }
function cyl(rt, rb, h, mat, seg = 12) { return mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); }

const skyUniforms = {
  uTime: { value: 0 },
  uStorm: { value: 0 },
  uSunDir: { value: new THREE.Vector3(-0.18, 0.16, -0.97).normalize() },
};
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyUniforms,
  vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    varying vec3 vP; uniform float uTime; uniform float uStorm; uniform vec3 uSunDir;
    void main(){
      vec3 d = normalize(vP);
      float h = d.y;
      vec3 zen = mix(vec3(0.16,0.14,0.28), vec3(0.18,0.05,0.07), uStorm);
      vec3 mid = mix(vec3(0.72,0.40,0.22), vec3(0.48,0.14,0.10), uStorm);
      vec3 hor = mix(vec3(0.92,0.62,0.32), vec3(0.72,0.24,0.10), uStorm);
      vec3 col = mix(hor, mid, smoothstep(-0.05, 0.22, h));
      col = mix(col, zen, smoothstep(0.18, 0.78, h));
      float sun = max(dot(d, uSunDir), 0.0);
      float disc = smoothstep(0.9984, 0.9995, sun);
      float halo = pow(sun, 32.0) * 0.55;
      float rays = pow(sun, 10.0) * (0.18 + 0.08 * sin(atan(d.x, d.z) * 14.0 + uTime * 0.2));
      col += vec3(1.0, 0.78, 0.38) * (disc * 1.6 + halo + rays) * (1.0 - uStorm * 0.85);
      float smoke = uStorm * smoothstep(0.4, -0.1, h) * 0.25;
      col = mix(col, vec3(0.18,0.08,0.06), smoke);
      gl_FragColor = vec4(col, 1.0);
    }`,
});

function makeSkyDome() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), skyMat);
  m.frustumCulled = false;
  m.renderOrder = -20;
  return m;
}
scene.add(makeSkyDome());

function makeCloudSea(y, spread, count) {
  const g = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const p = mesh(new THREE.PlaneGeometry(28 + (i % 4) * 8, 16 + (i % 3) * 5), mats.cloud, false);
    p.rotation.x = -Math.PI / 2;
    p.position.set((i - count / 2) * 16 + (i % 2) * 6, y + (i % 3) * 0.6, -20 - (i % 5) * 14);
    p.userData.drift = 0.4 + (i % 5) * 0.08;
    g.add(p);
  }
  g.userData.clouds = true;
  return g;
}

function makeRidge(w, d, h, seed, segs) {
  const geo = new THREE.PlaneGeometry(w, d, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const nx = x / w + seed, nz = z / d + seed * 0.7;
    const ridge = Math.pow(fbm(nx * 2.2, nz * 2.2), 1.35);
    const jag = fbm(nx * 7.5, nz * 7.5) * 0.42;
    const spur = fbm(nx * 13.0, nz * 11.0) * 0.18;
    const edgeX = Math.max(0, 1 - Math.pow(Math.abs(x) / (w * 0.5), 1.25));
    const edgeZ = Math.max(0, 1 - Math.pow(Math.abs(z) / (d * 0.5), 1.35));
    const y = (ridge + jag + spur) * h * edgeX * edgeZ;
    pos.setY(i, y);
    const rock = 0.72 + ridge * 0.28;
    colors.push(rock, rock * 0.9, rock * 0.78);
  }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mat = tiledMaterial(mats.rock, Math.max(4, w / 10), Math.max(4, d / 10));
  mat.vertexColors = true;
  mat.flatShading = false;
  return mesh(geo, mat);
}

let emberTex = null;
function emberSpriteTex() {
  if (emberTex) return emberTex;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d");
  const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 31);
  glow.addColorStop(0, "rgba(255,255,255,1)");
  glow.addColorStop(0.22, "rgba(255,236,190,0.85)");
  glow.addColorStop(0.55, "rgba(255,170,80,0.28)");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 64, 64);
  emberTex = new THREE.CanvasTexture(c);
  emberTex.colorSpace = THREE.SRGBColorSpace;
  emberTex.needsUpdate = true;
  return emberTex;
}

function makeEmbers(n, spread, color = 0xff9a3a) {
  const geo = new THREE.BufferGeometry();
  const p = new Float32Array(n * 3);
  const v = [];
  for (let i = 0; i < n; i++) {
    p[i * 3] = (Math.random() - 0.5) * spread;
    p[i * 3 + 1] = Math.random() * 18;
    p[i * 3 + 2] = (Math.random() - 0.5) * spread;
    v.push({ vx: (Math.random() - 0.5) * 0.4, vy: 0.6 + Math.random() * 1.4, vz: (Math.random() - 0.5) * 0.4 });
  }
  geo.setAttribute("position", new THREE.BufferAttribute(p, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({
    map: emberSpriteTex(),
    color,
    size: lowQ ? 0.22 : 0.16,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
    alphaTest: 0.02,
  }));
  pts.userData.vel = v; pts.userData.spread = spread;
  return pts;
}
function tickEmbers(pts, dt, origin) {
  const p = pts.geometry.attributes.position.array, v = pts.userData.vel, s = pts.userData.spread;
  for (let i = 0; i < v.length; i++) {
    p[i * 3] += v[i].vx * dt; p[i * 3 + 1] += v[i].vy * dt; p[i * 3 + 2] += v[i].vz * dt;
    if (p[i * 3 + 1] > 20) {
      p[i * 3] = origin.x + (Math.random() - 0.5) * s;
      p[i * 3 + 1] = origin.y;
      p[i * 3 + 2] = origin.z + (Math.random() - 0.5) * s;
    }
  }
  pts.geometry.attributes.position.needsUpdate = true;
}

function makeBraid(x) {
  const braid = new THREE.Group(); braid.position.set(x, 1.5, -0.16);
  for (let i = 0; i < 11; i++) {
    const b = sph(0.072 - i * 0.0035, mats.hair, 8);
    b.position.set(Math.sin(i * 0.5) * 0.035, -i * 0.078, -i * 0.018);
    braid.add(b);
  }
  return braid;
}

function makeAnna(armored) {
  const g = new THREE.Group();
  const torso = cyl(0.15, 0.19, 0.5, armored ? mats.armor : mats.ivory, 12); torso.position.y = 1.14; g.add(torso);
  const hips = cyl(0.17, 0.15, 0.2, armored ? mats.armor : mats.ivory, 10); hips.position.y = 0.84; g.add(hips);
  const head = sph(0.155, mats.skin, 14); head.position.y = 1.53; g.add(head);
  const hairCap = sph(0.185, mats.hair, 14); hairCap.position.set(0, 1.58, -0.02); hairCap.scale.set(1.14, 0.95, 1.16); g.add(hairCap);
  const braid = makeBraid(0.05); const braid2 = makeBraid(-0.07);
  g.add(braid); g.add(braid2); g.userData.braid = braid;
  if (armored) {
    const breast = box(0.34, 0.32, 0.2, mats.armor); breast.position.set(0, 1.16, 0.08); g.add(breast);
    const pL = sph(0.1, mats.armor, 10); pL.position.set(-0.22, 1.32, 0); pL.scale.set(1.1, 0.7, 1); g.add(pL);
    const pR = sph(0.1, mats.armor, 10); pR.position.set(0.22, 1.32, 0); pR.scale.set(1.1, 0.7, 1); g.add(pR);
    const cape = mesh(new THREE.ConeGeometry(0.42, 1.05, 10, 1, true), mats.cloak);
    cape.position.set(0, 0.95, -0.12); cape.rotation.x = 0.16; g.add(cape);
    const helm = sph(0.165, mats.armor, 12); helm.position.y = 1.56; helm.scale.set(1.05, 0.72, 1.05); g.add(helm);
    const visor = box(0.2, 0.05, 0.08, mats.gold); visor.position.set(0, 1.52, 0.14); g.add(visor);
    const sword = box(0.035, 1.05, 0.012, mats.armor); sword.position.set(0.3, 1.08, 0.06); sword.rotation.z = -0.22; g.add(sword);
    const guard = box(0.2, 0.035, 0.035, mats.gold); guard.position.set(0.3, 0.58, 0.06); g.add(guard);
    const grip = cyl(0.02, 0.02, 0.16, mats.gold, 6); grip.position.set(0.3, 0.48, 0.06); g.add(grip);
  } else {
    const cloak = mesh(new THREE.ConeGeometry(0.58, 1.28, 14, 1, true), mats.cloak);
    cloak.position.set(0, 0.9, -0.1); cloak.rotation.x = 0.2; g.add(cloak);
    const sash = box(0.4, 0.07, 0.2, mats.gold); sash.position.set(0, 0.92, 0.1); g.add(sash);
    g.userData.cloak = cloak;
  }
  const legL = cyl(0.05, 0.055, 0.56, armored ? mats.armor : mats.ivory, 8); legL.position.set(-0.08, 0.42, 0); g.add(legL);
  const legR = cyl(0.05, 0.055, 0.56, armored ? mats.armor : mats.ivory, 8); legR.position.set(0.08, 0.42, 0); g.add(legR);
  g.userData.legL = legL; g.userData.legR = legR;
  return g;
}

function makeHorse() {
  const g = new THREE.Group();
  const body = sph(0.5, mats.horse, 16); body.scale.set(0.7, 0.66, 1.42); body.position.y = 1.14; g.add(body);
  const chest = sph(0.34, mats.horse, 12); chest.position.set(0, 1.2, 0.48); g.add(chest);
  const rump = sph(0.32, mats.horse, 12); rump.position.set(0, 1.16, -0.5); g.add(rump);
  const neck = cyl(0.12, 0.18, 0.7, mats.horse, 10); neck.position.set(0, 1.55, 0.52); neck.rotation.x = 0.55; g.add(neck);
  const head = sph(0.17, mats.horse, 12); head.scale.set(0.7, 0.72, 1.35); head.position.set(0, 1.78, 0.92); g.add(head);
  const muzzle = sph(0.1, mats.horse, 10); muzzle.scale.set(0.7, 0.6, 1.1); muzzle.position.set(0, 1.68, 1.12); g.add(muzzle);
  const earL = cyl(0.018, 0.045, 0.18, mats.horse, 6); earL.position.set(-0.07, 1.96, 0.84); g.add(earL);
  const earR = cyl(0.018, 0.045, 0.18, mats.horse, 6); earR.position.set(0.07, 1.96, 0.84); g.add(earR);
  const mane = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const strand = sph(0.07, mats.mane, 8); strand.scale.set(0.55, 1.3, 0.7);
    strand.position.set(0, 1.72 - i * 0.05, 0.42 - i * 0.08); mane.add(strand);
  }
  g.add(mane); g.userData.mane = mane;
  const legs = [];
  [[-0.18, 0.3], [0.18, 0.3], [-0.18, -0.34], [0.18, -0.34]].forEach(([x, z]) => {
    const leg = new THREE.Group();
    const upper = cyl(0.055, 0.06, 0.46, mats.horse, 8); upper.position.y = -0.2; leg.add(upper);
    const lower = cyl(0.04, 0.045, 0.42, mats.horse, 8); lower.position.y = -0.58; leg.add(lower);
    const hoof = cyl(0.05, 0.055, 0.08, mats.mane, 8); hoof.position.y = -0.8; leg.add(hoof);
    leg.position.set(x, 0.86, z); g.add(leg); legs.push(leg);
  });
  g.userData.legs = legs;
  const tail = new THREE.Group(); tail.position.set(0, 1.12, -0.72);
  for (let i = 0; i < 6; i++) {
    const s = sph(0.06 - i * 0.005, mats.mane, 7); s.position.set(0, -i * 0.1, -i * 0.04); tail.add(s);
  }
  g.add(tail); g.userData.tail = tail;
  return g;
}

function makeWing(side, membraneMat, boneMat, span, chord) {
  const g = new THREE.Group();
  const bones = 4;
  for (let i = 0; i < bones; i++) {
    const bone = cyl(0.035, 0.07, span * (0.42 + i * 0.06), boneMat, 6);
    bone.position.set(side * span * (0.16 + i * 0.18), 0.04, -0.08 - i * 0.18);
    bone.rotation.z = side * (1.35 - i * 0.06);
    bone.rotation.x = Math.PI / 2;
    g.add(bone);
  }
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(side * span * 0.45, chord * 0.15, side * span, -chord * 0.15);
  shape.quadraticCurveTo(side * span * 0.7, -chord * 0.85, side * span * 0.15, -chord);
  shape.quadraticCurveTo(side * span * 0.05, -chord * 0.45, 0, 0);
  const mem = mesh(new THREE.ShapeGeometry(shape, 12), membraneMat, false);
  mem.rotation.x = -Math.PI / 2;
  mem.position.y = 0.02;
  g.add(mem);
  g.userData.mem = mem;
  return g;
}

function makeTitan() {
  const g = new THREE.Group();
  const pelvis = sph(1.7, mats.obsidian, 12); pelvis.scale.set(1.15, 0.7, 0.9); pelvis.position.y = 5.4; g.add(pelvis);
  const torso = cyl(1.5, 2.15, 4.6, mats.obsidian, 12); torso.position.y = 8.3; g.add(torso);
  const chest = sph(1.15, mats.magma, 12); chest.scale.set(1.05, 1.25, 0.45); chest.position.set(0, 8.7, 1.55); g.add(chest);
  g.userData.chest = chest;
  for (let i = 0; i < 6; i++) {
    const crack = box(0.12, 1.6, 0.08, mats.magma);
    crack.position.set(-1.3 + i * 0.5, 8.0, 1.7); crack.rotation.z = (i - 2.5) * 0.1; g.add(crack);
  }
  const shL = sph(1.15, mats.obsidian, 10); shL.position.set(-2.5, 10.3, 0.1); g.add(shL);
  const shR = sph(1.15, mats.obsidian, 10); shR.position.set(2.5, 10.3, 0.1); g.add(shR);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const spike = cyl(0.04, 0.16, 0.9, mats.obsidian, 6);
      spike.position.set(sx * (2.6 + i * 0.15), 11.1, -0.2 + i * 0.25);
      spike.rotation.z = sx * 0.5; g.add(spike);
    }
  }
  const neck = cyl(0.7, 0.95, 1.1, mats.obsidian, 10); neck.position.y = 11.3; g.add(neck);
  const head = sph(1.15, mats.obsidian, 14); head.scale.set(1.05, 0.95, 1.2); head.position.set(0, 12.5, 0.25); g.add(head);
  const snout = sph(0.7, mats.obsidian, 10); snout.scale.set(0.85, 0.6, 1.2); snout.position.set(0, 12.15, 1.15); g.add(snout);
  const jaw = box(1.15, 0.32, 1.05, mats.obsidian); jaw.position.set(0, 11.7, 1.05); g.add(jaw);
  const mouth = sph(0.28, mats.magma, 8); mouth.position.set(0, 11.95, 1.45); g.add(mouth);
  const hornL = cyl(0.08, 0.28, 2.3, mats.obsidian, 7); hornL.position.set(-0.85, 13.7, -0.1); hornL.rotation.z = 0.55; hornL.rotation.x = -0.2; g.add(hornL);
  const hornR = cyl(0.08, 0.28, 2.3, mats.obsidian, 7); hornR.position.set(0.85, 13.7, -0.1); hornR.rotation.z = -0.55; hornR.rotation.x = -0.2; g.add(hornR);
  const eyeL = sph(0.2, mats.magma, 8); eyeL.position.set(-0.38, 12.6, 1.15); g.add(eyeL);
  const eyeR = sph(0.2, mats.magma, 8); eyeR.position.set(0.38, 12.6, 1.15); g.add(eyeR);
  const armL = cyl(0.42, 0.55, 4.4, mats.obsidian, 10); armL.position.set(-2.7, 8.0, 0.25); armL.rotation.z = 0.18; g.add(armL);
  const armR = cyl(0.42, 0.55, 4.4, mats.obsidian, 10); armR.position.set(2.7, 8.0, 0.25); armR.rotation.z = -0.18; g.add(armR);
  g.userData.armL = armL; g.userData.armR = armR;
  const handL = new THREE.Group(); handL.position.set(-3.15, 5.35, 0.85); g.add(handL);
  const handR = new THREE.Group(); handR.position.set(3.15, 5.35, 0.85); g.add(handR);
  g.userData.handL = handL; g.userData.handR = handR;
  g.userData.handRest = { x: 3.15, y: 5.35, z: 0.85 };
  [[handL, -1], [handR, 1]].forEach(([hand, side]) => {
    const palm = sph(0.7, mats.obsidian, 8); palm.scale.set(1.2, 0.55, 1.1); hand.add(palm);
    for (let i = 0; i < 4; i++) {
      const claw = cyl(0.04, 0.1, 0.85, mats.obsidian, 6);
      claw.position.set(side * (-0.45 + i * 0.3), -0.35, 0.55);
      claw.rotation.x = 0.9; hand.add(claw);
    }
  });
  const legL = cyl(0.55, 0.75, 4.8, mats.obsidian, 10); legL.position.set(-1.15, 2.5, 0); g.add(legL);
  const legR = cyl(0.55, 0.75, 4.8, mats.obsidian, 10); legR.position.set(1.15, 2.5, 0); g.add(legR);
  const wingL = makeWing(-1, mats.membrane, mats.obsidian, 7.4, 4.2); wingL.position.set(-1.6, 10.4, -0.8); g.add(wingL);
  const wingR = makeWing(1, mats.membrane, mats.obsidian, 7.4, 4.2); wingR.position.set(1.6, 10.4, -0.8); g.add(wingR);
  g.userData.wingL = wingL; g.userData.wingR = wingR;
  const gaze = new THREE.SpotLight(0xff7a18, 0, 80, 0.32, 0.5, 1.1);
  gaze.position.set(0, 12.5, 1.3); g.add(gaze);
  const gazeT = new THREE.Object3D(); g.add(gazeT); gaze.target = gazeT;
  g.userData.gaze = gaze; g.userData.gazeT = gazeT;
  const beam = mesh(new THREE.ConeGeometry(3.6, 30, 28, 1, true), makeGazeBeamMaterial(), false);
  g.add(beam); g.userData.beam = beam;
  const zone = mesh(new THREE.CircleGeometry(3.6, 28), makeGazeZoneMaterial(), false);
  zone.rotation.x = -Math.PI / 2; zone.position.y = 0.06; world; g.userData.zone = zone;
  return g;
}

function makeDragon() {
  const g = new THREE.Group();
  const body = sph(0.78, mats.dragon, 16); body.scale.set(0.85, 0.72, 1.85); g.add(body);
  for (let i = 0; i < 6; i++) {
    const ridge = cyl(0.04, 0.08, 0.28, mats.dragon, 5);
    ridge.position.set(0, 0.55, 0.7 - i * 0.28); g.add(ridge);
  }
  const neck = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const n = sph(0.22 - i * 0.015, mats.dragon, 10);
    n.position.set(0, 0.18 + i * 0.16, 0.85 + i * 0.22); neck.add(n);
  }
  g.add(neck); g.userData.neck = neck;
  const head = sph(0.32, mats.dragon, 12); head.scale.set(0.85, 0.75, 1.25); head.position.set(0, 0.95, 2.05); g.add(head);
  const snout = sph(0.18, mats.dragon, 10); snout.scale.set(0.7, 0.55, 1.3); snout.position.set(0, 0.86, 2.38); g.add(snout);
  const eyeL = sph(0.08, mats.eye, 8); eyeL.position.set(-0.14, 1.02, 2.22); g.add(eyeL);
  const eyeR = sph(0.08, mats.eye, 8); eyeR.position.set(0.14, 1.02, 2.22); g.add(eyeR);
  const hornL = cyl(0.025, 0.06, 0.5, mats.gold, 6); hornL.position.set(-0.12, 1.22, 1.9); hornL.rotation.x = -0.5; g.add(hornL);
  const hornR = cyl(0.025, 0.06, 0.5, mats.gold, 6); hornR.position.set(0.12, 1.22, 1.9); hornR.rotation.x = -0.5; g.add(hornR);
  const wingL = makeWing(-1, mats.dragonWing, mats.dragon, 4.4, 2.6); wingL.position.set(-0.55, 0.32, 0.1); wingL.rotation.x = 0.18; g.add(wingL);
  const wingR = makeWing(1, mats.dragonWing, mats.dragon, 4.4, 2.6); wingR.position.set(0.55, 0.32, 0.1); wingR.rotation.x = 0.18; g.add(wingR);
  g.userData.wingL = wingL; g.userData.wingR = wingR;
  const tail = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const seg = sph(0.2 - i * 0.018, mats.dragon, 8);
    seg.position.set(0, -i * 0.04, -1.15 - i * 0.28); tail.add(seg);
    const spike = cyl(0.02, 0.05, 0.18, mats.dragon, 5); spike.position.set(0, 0.16 - i * 0.04, -1.15 - i * 0.28); tail.add(spike);
  }
  g.add(tail); g.userData.tail = tail;
  return g;
}

function makePortalMaterial(ring = false) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: { uTime: { value: 0 }, uRing: { value: ring ? 1 : 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      varying vec2 vUv; uniform float uTime; uniform float uRing;
      void main(){
        vec2 p = vUv - 0.5;
        float r = length(p) * 2.0;
        float ang = atan(p.y, p.x);
        float swirl = 0.5 + 0.5 * sin(ang * 5.0 + uTime * 1.8 - r * 8.0);
        float core = pow(smoothstep(1.02, 0.08, r), 1.35);
        float halo = smoothstep(1.08, 0.48, r) * smoothstep(0.12, 0.82, r);
        float a = mix(core * (0.48 + 0.34 * swirl), halo * 0.58, uRing);
        vec3 col = mix(vec3(1.0, 0.48, 0.12), vec3(1.0, 0.78, 0.32), swirl * core);
        gl_FragColor = vec4(col, a);
      }`,
  });
}

function makeGazeBeamMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0.24 } },
    vertexShader: `varying vec2 vUv; varying vec3 vPos; void main(){ vUv = uv; vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      varying vec2 vUv; varying vec3 vPos; uniform float uTime; uniform float uOpacity;
      void main(){
        float radius = mix(3.6, 0.15, vUv.y);
        float radial = length(vPos.xz) / max(radius, 0.001);
        float edge = pow(smoothstep(1.15, 0.02, radial), 2.1);
        float smoke = 0.62 + 0.38 * sin(vUv.y * 16.0 - uTime * 2.6 + vUv.x * 10.0);
        float along = smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.78, vUv.y);
        float a = edge * smoke * along * uOpacity;
        vec3 col = mix(vec3(1.0, 0.42, 0.08), vec3(1.0, 0.78, 0.32), edge);
        gl_FragColor = vec4(col, a);
      }`,
  });
}

function makeGazeZoneMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0.34 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      varying vec2 vUv; uniform float uTime; uniform float uOpacity;
      void main(){
        float r = length(vUv - 0.5) * 2.0;
        float a = pow(smoothstep(1.0, 0.08, r), 1.5) * uOpacity;
        a *= 0.82 + 0.18 * sin(uTime * 3.0 + r * 8.0);
        gl_FragColor = vec4(1.0, 0.48, 0.12, a);
      }`,
  });
}

function paintTerrain(geo, amp, seed, moss) {
  const pos = geo.attributes.position;
  const colors = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const n = fbm(x * 0.07 + seed, z * 0.07 + seed);
    const n2 = fbm(x * 0.21 + seed * 1.7, z * 0.19);
    pos.setY(i, (n - 0.5) * amp + (n2 - 0.5) * amp * 0.35);
    const damp = 0.72 + n * 0.28;
    const soot = 0.86 + n2 * 0.16;
    colors.push(damp * soot, damp * (moss ? 0.92 : 0.84) * soot, damp * 0.7 * soot);
  }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
}

function makeTerrain(w, d, segX, segZ, mat, amp, seed, moss = false) {
  const geo = new THREE.PlaneGeometry(w, d, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  paintTerrain(geo, amp, seed, moss);
  const tiled = tiledMaterial(mat, Math.max(2, w / 4.2), Math.max(2, d / 4.2));
  tiled.vertexColors = true;
  return mesh(geo, tiled);
}

const foliage = [
  new THREE.MeshStandardMaterial({ color: 0x1c3a24, roughness: 0.92 }),
  new THREE.MeshStandardMaterial({ color: 0x274a2c, roughness: 0.9 }),
  new THREE.MeshStandardMaterial({ color: 0x315832, roughness: 0.88 }),
];
const bark = new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.94 });
const deadBark = new THREE.MeshStandardMaterial({ color: 0x4a3a30, roughness: 0.96 });

function paintedTreeMat(map) {
  return new THREE.MeshStandardMaterial({
    map,
    transparent: true,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    roughness: 0.92,
    metalness: 0,
    depthWrite: true,
    emissive: 0x1a2414,
    emissiveIntensity: 0.22,
  });
}

function makePaintedTree(map, height, aspect, x, y, z, flip = false) {
  const g = new THREE.Group();
  const mat = paintedTreeMat(map);
  const width = height * aspect;
  const trunkMat = tiledMaterial(mats.earth, 1.1, 2.2);
  trunkMat.color.set(map === maps.gnarled ? 0x4a3a30 : 0x5a3a24);
  const trunk = cyl(height * 0.018, height * 0.034, height * 0.22, trunkMat, 7);
  trunk.position.y = height * 0.11;
  g.add(trunk);
  for (let i = 0; i < 3; i++) {
    const card = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
    card.position.y = height * 0.5;
    card.rotation.y = (flip ? 0.4 : 0.15) + i * (Math.PI / 3);
    card.castShadow = !lowQ;
    card.receiveShadow = false;
    g.add(card);
  }
  g.add(makeShadowBlob(height * 0.22, height * 0.16));
  g.position.set(x, y, z);
  return g;
}

function makePine(height, x, y, z, flip = false) {
  if (maps.pine && maps.pine.isTexture) return makePaintedTree(maps.pine, height, 291 / 512, x, y, z, flip);
  const g = new THREE.Group();
  const trunkMat = tiledMaterial(mats.earth, 1.2, 2.4);
  trunkMat.color.set(0x5a3a24);
  const trunk = cyl(height * 0.028, height * 0.05, height * 0.42, trunkMat, 8);
  trunk.position.y = height * 0.21;
  g.add(trunk);
  g.position.set(x, y, z);
  return g;
}

function makeGnarled(height, x, y, z, flip = false) {
  if (maps.gnarled && maps.gnarled.isTexture) return makePaintedTree(maps.gnarled, height, 412 / 512, x, y, z, flip);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  return g;
}

function makeBoulder(height, x, y, z, flip = false) {
  const g = new THREE.Group();
  const mat = tiledMaterial(mats.rock, 1.4, 1.4);
  mat.color.set(flip ? 0x8a8074 : 0x9a9084);
  const rock = roughStone(height * 1.15, height * 0.72, height * 0.95, mat, x * 0.3 + z * 0.17 + height);
  rock.position.y = height * 0.28;
  g.add(rock);
  const chip = roughStone(height * 0.45, height * 0.28, height * 0.4, mat, z + 2.2);
  chip.position.set(height * 0.42, height * 0.12, height * 0.18);
  g.add(chip);
  g.add(makeShadowBlob(height * 0.55, height * 0.4));
  g.position.set(x, y, z);
  return g;
}

function makeProp(map, height, aspect, x, y, z, flip = false) {
  if (map === maps.pine) return makePine(height, x, y, z, flip);
  if (map === maps.gnarled) return makeGnarled(height, x, y, z, flip);
  return makeBoulder(height, x, y, z, flip);
}

function makeBrazier(x, z) {
  const g = new THREE.Group();
  const stone = weatheredStone(1.1, 1.2, 0x8a7d70);
  const foot = cyl(0.28, 0.36, 0.18, stone, 8); foot.position.y = 0.09; g.add(foot);
  const stem = cyl(0.12, 0.16, 0.85, stone, 8); stem.position.y = 0.58; g.add(stem);
  const bowl = cyl(0.42, 0.28, 0.28, stone, 10); bowl.position.y = 1.12; g.add(bowl);
  const coals = cyl(0.3, 0.3, 0.06, mats.magma, 8); coals.position.y = 1.24; g.add(coals);
  const flames = makeFlameCluster(); flames.position.set(0, 1.15, 0); g.add(flames);
  const light = new THREE.PointLight(0xff8a32, 5.4, 20, 1.45);
  light.position.set(0, 1.7, 0);
  light.userData.flicker = true;
  light.userData.brazier = true;
  g.add(light);
  g.add(makeShadowBlob(0.45, 0.45));
  g.position.set(x, 0, z);
  return g;
}

function pathCenter(z) {
  return Math.sin(z * 0.027) * 2.35 + Math.sin(z * 0.012 + 0.9) * 0.95;
}

function meadowHeight(x, z) {
  const d = Math.abs(x - pathCenter(z));
  const rise = Math.max(0, Math.min(1, (d - 2.4) / 7.5));
  const soft = rise * rise * (3 - 2 * rise);
  const pathRoll = (fbm(pathCenter(z) * 0.08, z * 0.034) - 0.5) * 0.42;
  const roll = (fbm(x * 0.038 + 2.2, z * 0.031) - 0.46) * 3.4;
  const hill = (fbm(x * 0.016 + 8.4, z * 0.014) - 0.38) * 5.2;
  return pathRoll + (roll + hill) * soft;
}

function meadowPixels(img, size) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, size, size);
  return ctx.getImageData(0, 0, size, size).data;
}

function sampleMeadow(data, size, u, v) {
  const x = (((u % 1) + 1) % 1) * size;
  const y = (((v % 1) + 1) % 1) * size;
  const x0 = Math.floor(x) % size, y0 = Math.floor(y) % size;
  const x1 = (x0 + 1) % size, y1 = (y0 + 1) % size;
  const tx = x - Math.floor(x), ty = y - Math.floor(y);
  const i00 = (y0 * size + x0) * 4, i10 = (y0 * size + x1) * 4;
  const i01 = (y1 * size + x0) * 4, i11 = (y1 * size + x1) * 4;
  const out = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    const a = data[i00 + k] * (1 - tx) + data[i10 + k] * tx;
    const b = data[i01 + k] * (1 - tx) + data[i11 + k] * tx;
    out[k] = a * (1 - ty) + b * ty;
  }
  return out;
}

function bakeMeadow(len, W, D, z0) {
  const c = document.createElement("canvas");
  c.width = lowQ ? 512 : 768;
  c.height = lowQ ? 1024 : 1536;
  const g = c.getContext("2d");
  const img = g.createImageData(c.width, c.height);
  const grass = meadowPixels(ART.grass, 256);
  const dirt = meadowPixels(ART.dirt, 256);
  for (let py = 0; py < c.height; py++) {
    const z = z0 + (py / (c.height - 1)) * D;
    const cx = pathCenter(z);
    const half = 3.35 + Math.sin(z * 0.083) * 0.42 + (fbm(z * 0.07, 2.4) - 0.5) * 1.15;
    for (let px = 0; px < c.width; px++) {
      const x = (px / (c.width - 1)) * W - W * 0.5;
      const g1 = sampleMeadow(grass, 256, x / 9.4, z / 9.4);
      const g2 = sampleMeadow(grass, 256, (x * 0.62 + z * 0.48) / 13.5 + 0.27, (z * 0.71 - x * 0.33) / 13.5 + 0.11);
      const gm = 0.38 + fbm(x * 0.09, z * 0.08) * 0.34;
      const wear = fbm(x * 0.16 + 3.1, z * 0.14);
      const d1 = sampleMeadow(dirt, 256, x / 6.8, z / 7.6);
      const d2 = sampleMeadow(dirt, 256, (x * 0.55 - z * 0.4) / 10.2 + 0.4, (z * 0.58 + x * 0.22) / 10.2);
      const edge = 2.15 + fbm(x * 0.21, z * 0.17) * 1.7;
      const dist = Math.abs(x - cx);
      let k = dist < half ? 1 : Math.max(0, 1 - (dist - half) / edge);
      k = k * k * (3 - 2 * k);
      if (k > 0.15 && k < 0.92) k *= 0.72 + wear * 0.4;
      const grassMix = (1 - k) + k * Math.max(0, wear - 0.62) * 0.55;
      const i = (py * c.width + px) * 4;
      const shade = 0.9 + fbm(x * 0.05, z * 0.045) * 0.16;
      for (let ch = 0; ch < 3; ch++) {
        const meadow = (g1[ch] * (1 - gm) + g2[ch] * gm) * shade;
        const path = (d1[ch] * 0.62 + d2[ch] * 0.38) * (0.96 + wear * 0.08);
        img.data[i + ch] = meadow * grassMix + path * (1 - grassMix);
      }
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = false;
  t.anisotropy = lowQ ? 2 : 4;
  t.needsUpdate = true;
  return t;
}

function makeMeadow(len) {
  const W = 78, D = len + 48;
  const zShift = len * 0.45;
  const z0 = -D * 0.5 + zShift;
  const geo = new THREE.PlaneGeometry(W, D, lowQ ? 32 : 48, lowQ ? 56 : 84);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const colors = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i) + zShift;
    pos.setZ(i, z);
    pos.setY(i, meadowHeight(x, z));
    uv.setXY(i, (x + W * 0.5) / W, (z - z0) / D);
    const shade = 0.9 + fbm(x * 0.07, z * 0.06) * 0.14;
    colors.push(shade, shade * 0.99, shade * 0.93);
  }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ map: bakeMeadow(len, W, D, z0), vertexColors: true, roughness: 0.96, metalness: 0.02 });
  const ground = mesh(geo, mat, false);
  ground.receiveShadow = !lowQ;
  return ground;
}

function makeWildflowers(x, y, z, scale) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    map: maps.flowers,
    transparent: true,
    alphaTest: 0.32,
    side: THREE.DoubleSide,
    roughness: 0.9,
    metalness: 0,
    emissive: 0x1a2410,
    emissiveIntensity: 0.12,
  });
  for (let i = 0; i < 2; i++) {
    const card = new THREE.Mesh(new THREE.PlaneGeometry(1.35 * scale, 1.15 * scale), mat);
    card.position.y = 0.52 * scale;
    card.rotation.y = i * (Math.PI / 2) + 0.3;
    g.add(card);
  }
  g.position.set(x, y, z);
  return g;
}

function scatterMeadow(len) {
  const count = lowQ ? 15 : 22;
  for (let i = 0; i < count; i++) {
    const z = 5 + (i + 0.4) * ((len + 6) / count) + (hash2(i, 4.2) - 0.5) * 5.5;
    const h = hash2(i + 1.7, z * 0.13);
    const side = h > 0.5 ? 1 : -1;
    const cx = pathCenter(z);
    const pineX = cx + side * (7.6 + h * 7.2);
    const pineZ = z + (hash2(i, 8.1) - 0.5) * 4.2;
    world.add(makeProp(maps.pine, 5.4 + h * 2.1, 291 / 512, pineX, meadowHeight(pineX, pineZ), pineZ, side < 0));
    if (h > 0.34) {
      const gx = cx - side * (8.4 + (1 - h) * 5.5);
      const gz = z + 1.6 + hash2(i, 3.3) * 2.4;
      world.add(makeProp(maps.gnarled, 4.6 + h * 1.3, 412 / 512, gx, meadowHeight(gx, gz), gz, side > 0));
    }
    if (hash2(i, 6.6) > 0.28) {
      const far = side * (14 + hash2(i, 9.2) * 8);
      const fxz = z + (hash2(i, 1.4) - 0.5) * 6;
      world.add(makeProp(maps.pine, 6.2 + h, 291 / 512, cx + far, meadowHeight(cx + far, fxz), fxz, side > 0));
    }
    const rx = cx + side * (5.4 + h * 2.4);
    const rz = z + 0.8 + hash2(i, 2.8) * 2.2;
    world.add(makeProp(maps.boulder, 1.15 + h * 0.85, 512 / 371, rx, meadowHeight(rx, rz), rz, h > 0.45));
    const fx = cx - side * (4.7 + h * 1.8);
    const fz = z + hash2(i, 5.5) * 1.6;
    world.add(makeWildflowers(fx, meadowHeight(fx, fz), fz, 0.8 + h * 0.5));
    if (!lowQ && h > 0.55) {
      const fx2 = cx + side * (6.6 + h * 1.4);
      const fz2 = z + 2.2 + hash2(i, 7.7);
      world.add(makeWildflowers(fx2, meadowHeight(fx2, fz2), fz2, 0.68 + h * 0.28));
    }
  }
}

function lavaRiverMaterial(len) {
  const mat = tiledMaterial(mats.lava, 0.42, Math.max(0.85, len / 110));
  mat.color.set(0x1a120e);
  mat.emissive.set(0xff3a0c);
  mat.emissiveIntensity = 0.72;
  mat.roughness = 0.78;
  mat.metalness = 0.04;
  mat.transparent = true;
  mat.depthWrite = false;
  mat.alphaMap = lavaFadeMap();
  mat.userData.lavaRiver = true;
  return mat;
}
let lavaFade = null;
function lavaFadeMap() {
  if (lavaFade) return lavaFade;
  const c = document.createElement("canvas");
  c.width = 64; c.height = 128;
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(64, 128);
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 64; x++) {
      const u = x / 63, v = y / 127;
      const wobble = 0.08 * Math.sin(v * 28.0) + 0.05 * Math.sin(v * 61.0 + u * 9.0);
      const edge = Math.min(u, 1 - u) * 2.4 - wobble;
      const end = Math.min(v, 1 - v) * 5.5;
      const a = Math.max(0, Math.min(1, edge * 1.8)) * Math.max(0, Math.min(1, end));
      const i = (y * 64 + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.round(a * 255);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  lavaFade = new THREE.CanvasTexture(c);
  lavaFade.wrapS = lavaFade.wrapT = THREE.ClampToEdgeWrapping;
  return lavaFade;
}

function makeLavaRiver(len, width = 7.5) {
  const g = new THREE.Group();
  const geo = new THREE.PlaneGeometry(width, len, 10, Math.max(12, Math.floor(len / 6)));
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    const pinch = 0.72 + 0.28 * Math.sin(z * 0.11 + pos.getX(i));
    pos.setX(i, pos.getX(i) * pinch + Math.sin(z * 0.045) * 2.6);
    pos.setY(i, -0.42 + Math.sin(z * 0.07) * 0.05);
  }
  geo.computeVertexNormals();
  const river = mesh(geo, lavaRiverMaterial(len), false);
  river.userData.lavaFlow = true;
  g.add(river);
  const bankMat = tiledMaterial(mats.rock, 1.4, Math.max(2, len / 18));
  bankMat.color.set(0x6a5e52);
  const steps = Math.max(8, Math.floor(len / 7));
  for (let i = 0; i < steps; i++) {
    const z = -len * 0.5 + (i + 0.5) * (len / steps);
    const cx = Math.sin(z * 0.045) * 2.6;
    for (const side of [-1, 1]) {
      const bank = roughStone(1.55 + (i % 3) * 0.18, 0.72 + (i % 2) * 0.16, 1.35 + (i % 2) * 0.22, bankMat, i * 1.7 + side + len);
      bank.position.set(cx + side * (width * 0.5 + 0.85), 0.28, z + Math.sin(i + side) * 0.18);
      bank.rotation.y = i * 0.47 + side * 0.3;
      g.add(bank);
      const lip = roughStone(0.62, 0.28, 0.7, bankMat, i + side * 3.1);
      lip.position.set(cx + side * (width * 0.5 + 0.18), 0.12, z + 0.22);
      g.add(lip);
    }
  }
  g.userData.lavaRiver = true;
  return g;
}

function stoneProjectUVs(geo, scale = 0.22) {
  geo.computeVertexNormals();
  const pos = geo.attributes.position;
  const nrm = geo.attributes.normal;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(nrm.getX(i)), ny = Math.abs(nrm.getY(i)), nz = Math.abs(nrm.getZ(i));
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (nz >= nx && nz >= ny) { uv[i * 2] = x * scale; uv[i * 2 + 1] = y * scale; }
    else if (nx >= ny) { uv[i * 2] = z * scale; uv[i * 2 + 1] = y * scale; }
    else { uv[i * 2] = x * scale; uv[i * 2 + 1] = z * scale; }
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geo;
}

function weatheredStone(rx, ry, tint = 0x3c3e46) {
  const mat = tiledMaterial(mats.stone, rx, ry);
  mat.color.set(tint);
  mat.roughness = 0.92;
  mat.side = THREE.DoubleSide;
  return mat;
}

function gothicFacade(width, height, depth, halfOpen, spring, rise, mat) {
  const shape = new THREE.Shape();
  shape.moveTo(-width * 0.5, 0);
  shape.lineTo(width * 0.5, 0);
  shape.lineTo(width * 0.5, height);
  shape.lineTo(-width * 0.5, height);
  shape.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-halfOpen, 0.02);
  hole.lineTo(-halfOpen, spring);
  hole.quadraticCurveTo(-halfOpen * 0.92, spring + rise * 0.72, 0, spring + rise);
  hole.quadraticCurveTo(halfOpen * 0.92, spring + rise * 0.72, halfOpen, spring);
  hole.lineTo(halfOpen, 0.02);
  hole.closePath();
  shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.07, bevelSegments: 2, curveSegments: 28 });
  geo.translate(0, 0, -depth * 0.5);
  stoneProjectUVs(geo, 0.2);
  return mesh(geo, mat);
}

function addGothicVoussoirs(g, halfOpen, spring, rise, z, mat) {
  const n = 15;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = lerp(-halfOpen, halfOpen, t);
    const u = Math.abs(t - 0.5) * 2;
    const y = spring + rise * (1 - u * u);
    const slope = (t < 0.5 ? 1 : -1) * (1 - u) * 1.15;
    const vous = box(0.48, 0.52, 0.42, mat);
    vous.position.set(x, y + 0.18, z);
    vous.rotation.z = slope;
    g.add(vous);
  }
}

function makePortal() {
  const g = new THREE.Group();
  const stone = weatheredStone(1.8, 3.6, 0xb0a89c);
  const dark = weatheredStone(1.5, 2.8, 0x7a746c);
  for (const sx of [-1, 1]) {
    const pier = box(1.7, 8.4, 2.2, stone);
    pier.position.set(sx * 3.15, 4.2, 0.15);
    g.add(pier);
    const pierCap = box(2.05, 0.42, 2.5, dark);
    pierCap.position.set(sx * 3.15, 8.5, 0.15);
    g.add(pierCap);
  }
  const arch = mesh(new THREE.TorusGeometry(2.45, 0.42, 8, 28, Math.PI), stone);
  arch.position.set(0, 6.2, 0.25);
  g.add(arch);
  const keystone = box(0.62, 0.78, 0.62, dark);
  keystone.position.set(0, 8.85, 0.35);
  g.add(keystone);
  const glow = mesh(new THREE.CircleGeometry(2.2, 32), makePortalMaterial(false), false);
  glow.position.set(0, 4.5, -0.15);
  g.add(glow);
  g.userData.glow = glow;
  const ring = mesh(new THREE.CircleGeometry(2.7, 32), makePortalMaterial(true), false);
  ring.position.set(0, 4.5, -0.05);
  g.add(ring);
  g.userData.swirl = ring;
  for (const sx of [-1, 1]) {
    const tower = cyl(1.18, 1.32, 11.4, stone, 10);
    tower.position.set(sx * 4.55, 5.7, -0.15);
    g.add(tower);
    const plinth = box(2.5, 0.55, 2.9, dark);
    plinth.position.set(sx * 4.55, 0.28, -0.1);
    g.add(plinth);
    const cap = box(2.4, 0.32, 2.85, dark);
    cap.position.set(sx * 4.55, 11.5, -0.15);
    g.add(cap);
    for (let i = 0; i < 3; i++) {
      const merlon = box(0.52, 0.7, 0.46, stone);
      merlon.position.set(sx * 4.55 - 0.7 + i * 0.7, 12.0, 1.05);
      g.add(merlon);
    }
    const slit = box(0.24, 0.95, 0.12, new THREE.MeshStandardMaterial({ color: 0x1a0c06, emissive: 0xff7a28, emissiveIntensity: 1.4, roughness: 0.6 }));
    slit.position.set(sx * 4.55, 6.6, 1.2);
    g.add(slit);
    const fire = new THREE.PointLight(0xff8a32, 2.4, 14, 1.8);
    fire.position.set(sx * 3.4, 6.2, 0.2);
    fire.userData.flicker = true;
    g.add(fire);
    const butt = box(0.55, 6.6, 1.2, dark);
    butt.position.set(sx * 5.55, 3.3, 0.3);
    g.add(butt);
  }
  const lintel = box(5.2, 0.42, 2.1, dark);
  lintel.position.set(0, 10.15, 0.15);
  g.add(lintel);
  for (let i = -2; i <= 2; i++) {
    if (i === 0) continue;
    const merlon = box(0.55, 0.7, 0.48, stone);
    merlon.position.set(i * 0.95, 10.7, 0.95);
    g.add(merlon);
  }
  const floor = box(4.6, 0.18, 4.2, dark);
  floor.position.set(0, 0.02, -0.8);
  g.add(floor);
  const passage = new THREE.PointLight(0xff9a40, 3.6, 18, 1.6);
  passage.position.set(0, 4.2, -1.4);
  passage.userData.flicker = true;
  g.add(passage);
  const faceLight = new THREE.PointLight(0xffe0b8, 16, 42, 1.25);
  faceLight.position.set(0, 8.5, -8);
  g.add(faceLight);
  const faceLightL = new THREE.PointLight(0xffc090, 8, 28, 1.4);
  faceLightL.position.set(-5.2, 7, -5);
  g.add(faceLightL);
  const faceLightR = faceLightL.clone();
  faceLightR.position.x = 5.2;
  g.add(faceLightR);
  const sparks = makeEmbers(lowQ ? 10 : 18, 2.4, 0xffb060);
  sparks.position.set(0, 1.2, -1.2);
  g.add(sparks); g.userData.sparks = sparks;
  const bolt = mesh(new THREE.PlaneGeometry(0.08, 5.2), new THREE.MeshBasicMaterial({ color: 0xffc878, transparent: true, opacity: 0, side: THREE.DoubleSide, fog: false, depthWrite: false }), false);
  bolt.position.set(0.6, 6.2, -0.6);
  g.add(bolt); g.userData.bolt = bolt;
  return g;
}

function addCrenels(g, w, d, y, s, mat) {
  const step = 0.72 * s;
  for (let x = -w * 0.5 + 0.28 * s; x <= w * 0.5 - 0.2 * s; x += step) {
    if (Math.abs(x) < 0.2 * s && Math.random() > 0.55) continue;
    const merlon = box(0.38 * s, 0.55 * s, 0.32 * s, mat);
    merlon.position.set(x, y, d * 0.5 - 0.12 * s); g.add(merlon);
    const merlonB = box(0.38 * s, 0.48 * s, 0.32 * s, mat);
    merlonB.position.set(x, y - 0.04 * s, -d * 0.5 + 0.12 * s); g.add(merlonB);
  }
}

function weatheredRock(tint = 0xd8cbb8) {
  const mat = tiledMaterial(mats.rock, 1.35, 1.2);
  mat.color.set(tint);
  mat.roughness = 0.9;
  mat.metalness = 0.02;
  mat.emissive.set(0x4a4036);
  mat.emissiveIntensity = 0.42;
  return mat;
}

function roughStone(sx, sy, sz, mat, seed) {
  const geo = new THREE.IcosahedronGeometry(0.5, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const n = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
    const u = n - Math.floor(n);
    const n2 = Math.sin(i * 4.171 + seed * 19.19) * 23421.631;
    const v = n2 - Math.floor(n2);
    const jx = 0.62 + u * 0.55;
    const jy = 0.7 + v * 0.42;
    const jz = 0.58 + ((u + v) * 0.5) * 0.62;
    pos.setXYZ(i, pos.getX(i) * sx * jx, pos.getY(i) * sy * jy, pos.getZ(i) * sz * jz);
  }
  geo.computeVertexNormals();
  stoneProjectUVs(geo, 0.55);
  const m = mesh(geo, mat);
  m.rotation.set(seed * 0.35, seed * 0.9, seed * 0.22);
  return m;
}

function stoneTone(i) {
  const tones = [0xe7d7c2, 0xd2c2ae, 0xc4b29c, 0xf0e4d2, 0xb9a894];
  return weatheredRock(tones[Math.abs(i) % tones.length]);
}

function makeWallRun(x, z, len, h) {
  const g = new THREE.Group();
  const steps = Math.max(6, Math.round(len / 1.15));
  for (let i = 0; i < steps; i++) {
    const t = i / Math.max(1, steps - 1);
    const zz = -len * 0.5 + t * len;
    const broken = i % 5 === 3;
    const layers = broken ? 1 : 2 + (i % 2);
    for (let layer = 0; layer < layers; layer++) {
      const sy = (h / layers) * (0.72 + ((i + layer) % 3) * 0.08);
      const rock = roughStone(1.15 + (i % 3) * 0.12, sy, 1.05 + (layer % 2) * 0.16, stoneTone(i + layer), i * 1.7 + layer + x);
      rock.position.set(Math.sin(i * 1.3 + layer) * 0.22, sy * 0.48 + layer * (h / layers) * 0.72, zz + Math.sin(i + layer) * 0.12);
      rock.rotation.y = i * 0.55 + layer * 0.4;
      g.add(rock);
    }
    if (i % 2 === 0) {
      const fallen = roughStone(0.62, 0.34, 0.55, stoneTone(i + 2), i + 4.4);
      fallen.position.set(x > 0 ? -1.05 : 1.05, 0.18, zz);
      g.add(fallen);
    }
  }
  g.add(makeRubble(x > 0 ? -1.25 : 1.25, 0.15, 7));
  g.position.set(x, 0, z);
  return g;
}

function makeRoadWall(x, len) {
  const g = new THREE.Group();
  let z = 0.3;
  let i = 0;
  while (z < len - 0.4) {
    const broken = i % 6 === 4;
    const sy = broken ? 0.26 : 0.48 + (i % 5) * 0.07;
    const rock = roughStone(0.82 + (i % 4) * 0.11, sy, 0.68 + (i % 3) * 0.1, stoneTone(i + Math.round(x)), i * 0.8 + x);
    rock.position.set(x + Math.sin(i * 1.5) * 0.2, sy * 0.4, z);
    rock.rotation.set(Math.sin(i) * 0.12, i * 0.63, Math.cos(i * 0.7) * 0.1);
    g.add(rock);
    if (!broken) {
      const lower = roughStone(0.58 + (i % 3) * 0.08, 0.3 + (i % 2) * 0.06, 0.52, stoneTone(i + 5), i + 1.4 + x);
      lower.position.set(x + Math.sin(i * 2.1) * 0.18, 0.16, z + 0.28);
      lower.rotation.y = i * 0.9;
      g.add(lower);
    }
    if (!broken && i % 2 === 0) {
      const cap = roughStone(0.42 + (i % 3) * 0.06, 0.24 + (i % 2) * 0.05, 0.4, stoneTone(i + 3), i + 2.2);
      cap.position.set(x + Math.sin(i) * 0.14, sy * 0.82, z + 0.12);
      cap.rotation.set(0.1, i * 0.5, -0.08);
      g.add(cap);
    }
    if (broken || i % 4 === 0) {
      const fallen = roughStone(0.38, 0.2, 0.34, stoneTone(i + 1), i + 6.1);
      fallen.position.set(x + (x > 0 ? -0.62 : 0.62), 0.1, z + 0.2);
      g.add(fallen);
    }
    z += broken ? 1.15 : 0.78 + (i % 3) * 0.06;
    i++;
  }
  return g;
}

function makeDebrisChunk(seed) {
  const g = new THREE.Group();
  const tones = [0x6e645c, 0x85786c, 0x5c554e];
  for (let i = 0; i < 4; i++) {
    const rock = roughStone(0.55 + (i % 2) * 0.18, 0.38 + (i % 3) * 0.08, 0.5 + (i % 2) * 0.12, weatheredRock(tones[i % 3]), seed + i);
    rock.position.set((i - 1.5) * 0.22, (i % 2) * 0.16, ((i * 2) % 3 - 1) * 0.16);
    g.add(rock);
  }
  return g;
}

function makeVolcanicOutcrop(seed) {
  const g = new THREE.Group();
  const rock = tiledMaterial(mats.rock, 1.7, 1.9);
  rock.color.set(0x4a3832);
  rock.roughness = 0.96;
  const dark = tiledMaterial(mats.rock, 1.3, 1.5);
  dark.color.set(0x2c2420);
  dark.roughness = 0.97;
  for (let i = 0; i < 8; i++) {
    const boulder = roughStone(1.5 + (i % 3) * 0.45, 0.85 + (i % 2) * 0.55, 1.25 + (i % 3) * 0.28, i % 2 ? dark : rock, seed + i * 0.7);
    boulder.position.set((i - 3.5) * 0.95 + Math.sin(i + seed) * 0.3, 0.35 + (i % 3) * 0.18, Math.cos(i * 1.3 + seed) * 0.7);
    g.add(boulder);
  }
  return g;
}

function makeCastle(x, z, s = 1) {
  const g = new THREE.Group();
  const stone = tiledMaterial(mats.stone, 2.4 * s, 3.2 * s);
  const dark = tiledMaterial(mats.darkStone, 2.2 * s, 3.0 * s);
  const keep = box(4.4 * s, 7.4 * s, 4.4 * s, dark); keep.position.y = 3.7 * s; g.add(keep);
  addCrenels(g, 4.4 * s, 4.4 * s, 7.65 * s, s, stone);
  const buttL = box(0.55 * s, 4.2 * s, 1.3 * s, stone); buttL.position.set(-2.45 * s, 2.1 * s, 0.4 * s); g.add(buttL);
  const buttR = box(0.55 * s, 4.2 * s, 1.3 * s, stone); buttR.position.set(2.45 * s, 2.1 * s, 0.4 * s); g.add(buttR);
  for (const [ox, oz, broken] of [[-2.45, -2.45, false], [2.45, -2.45, true], [-2.45, 2.45, true], [2.45, 2.45, false]]) {
    const tower = cyl(0.82 * s, 0.95 * s, (broken ? 8.2 : 9.4) * s, stone, 8);
    tower.position.set(ox * s, (broken ? 4.1 : 4.7) * s, oz * s); g.add(tower);
    addCrenels(g, 1.7 * s, 1.7 * s, (broken ? 8.45 : 9.65) * s, s * 0.72, dark);
    if (broken) {
      const jag = box(0.7 * s, 0.55 * s, 0.9 * s, dark);
      jag.position.set(ox * s + 0.35 * s, 8.7 * s, oz * s - 0.2 * s);
      jag.rotation.z = 0.35; g.add(jag);
    }
    const slit = box(0.22 * s, 0.7 * s, 0.08 * s, mats.window);
    slit.position.set(ox * s, 5.3 * s, oz * s + 0.88 * s); g.add(slit);
    const glow = new THREE.PointLight(0xff8a3a, 0.7, 6, 2);
    glow.position.set(ox * s, 5.3 * s, oz * s + 1.05 * s); g.add(glow);
  }
  const gate = box(1.25 * s, 2.3 * s, 0.22 * s, dark); gate.position.set(0, 1.15 * s, 2.25 * s); g.add(gate);
  const archL = box(0.28 * s, 1.5 * s, 0.28 * s, stone); archL.position.set(-0.7 * s, 2.35 * s, 2.25 * s); archL.rotation.z = 0.45; g.add(archL);
  const archR = box(0.28 * s, 1.5 * s, 0.28 * s, stone); archR.position.set(0.7 * s, 2.35 * s, 2.25 * s); archR.rotation.z = -0.45; g.add(archR);
  g.position.set(x, 0, z);
  return g;
}

function makeRubble(x, z, n = 4) {
  const g = new THREE.Group();
  const tones = [0x8a7d70, 0x6e655c, 0x9a8c7c];
  for (let i = 0; i < n; i++) {
    const bit = roughStone(0.28 + (i % 3) * 0.1, 0.16 + (i % 2) * 0.08, 0.24 + (i % 2) * 0.1, weatheredRock(tones[i % 3]), i + x);
    bit.position.set((i - n / 2) * 0.28, 0.1, ((i * 3) % 5 - 2) * 0.12);
    g.add(bit);
  }
  g.position.set(x, 0, z);
  return g;
}

function makePillar(x, z) {
  const g = new THREE.Group();
  const stone = weatheredStone(1.3, 2.4, 0xa39888);
  const dark = weatheredStone(1.1, 1.1, 0x6e675c);
  const moss = weatheredStone(1.0, 0.7, 0x6a7358);
  const soot = weatheredStone(1.1, 1.4, 0x5a534c);
  const plinth = cyl(0.78, 0.86, 0.28, dark, 8); plinth.position.y = 0.14; g.add(plinth);
  const base = cyl(0.64, 0.74, 0.22, stone, 8); base.position.y = 0.38; g.add(base);
  const mold = cyl(0.52, 0.6, 0.16, dark, 8); mold.position.y = 0.56; g.add(mold);
  const shaft = cyl(0.4, 0.46, 3.35, stone, 8); shaft.position.y = 2.28; shaft.rotation.y = 0.08; g.add(shaft);
  const sootBand = cyl(0.43, 0.47, 0.7, soot, 8); sootBand.position.y = 1.15; g.add(sootBand);
  const mossBand = cyl(0.48, 0.5, 0.28, moss, 8); mossBand.position.y = 0.78; g.add(mossBand);
  const neck = cyl(0.5, 0.42, 0.18, dark, 8); neck.position.y = 4.02; g.add(neck);
  const capital = cyl(0.7, 0.52, 0.32, stone, 8); capital.position.y = 4.26; g.add(capital);
  const abacus = box(1.05, 0.16, 1.02, dark); abacus.position.y = 4.48; abacus.rotation.y = 0.12; g.add(abacus);
  const chip = box(0.38, 0.28, 0.42, stone); chip.position.set(0.28, 4.62, -0.12); chip.rotation.z = 0.42; chip.rotation.y = 0.3; g.add(chip);
  const broken = box(0.26, 0.22, 0.34, dark); broken.position.set(-0.32, 4.58, 0.18); broken.rotation.x = 0.35; g.add(broken);
  g.add(makeRubble(0.62, 0.4, 5));
  g.add(makeRubble(-0.5, -0.35, 3));
  g.position.set(x, 0, z); g.userData.cover = true;
  return g;
}
function makeArch(x, z, rot = 0) {
  const g = new THREE.Group();
  const stone = weatheredStone(1.2, 2.0, 0xa39888);
  const dark = weatheredStone(1.1, 1.0, 0x6e675c);
  for (const sx of [-1.5, 1.5]) {
    const plinth = cyl(0.5, 0.58, 0.26, dark, 8); plinth.position.set(sx, 0.13, 0); g.add(plinth);
    const pier = cyl(0.32, 0.38, 3.55, stone, 8); pier.position.set(sx, 2.02, 0); g.add(pier);
    const cap = cyl(0.46, 0.34, 0.22, dark, 8); cap.position.set(sx, 3.86, 0); g.add(cap);
  }
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    const a = Math.PI * t;
    const vous = box(0.42, 0.38, 0.5, stone);
    vous.position.set(Math.cos(a) * 1.5, 3.9 + Math.sin(a) * 1.15, 0);
    vous.rotation.z = a - Math.PI / 2;
    g.add(vous);
  }
  const broken = box(0.4, 0.28, 0.46, dark); broken.position.set(0.2, 5.15, 0.05); broken.rotation.z = 0.4; g.add(broken);
  g.add(makeRubble(0, 0.55, 3));
  g.position.set(x, 0, z); g.rotation.y = rot; g.userData.cover = true;
  return g;
}

function makeFlameCluster() {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const f = new THREE.Sprite(new THREE.SpriteMaterial({
      map: flameSpriteTex(),
      color: i % 2 ? 0xffb050 : 0xff6a22,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }));
    f.scale.set(0.55 + i * 0.08, 1.05 + i * 0.12, 1);
    f.position.set((i - 2) * 0.16, 0.55, (i % 2) * 0.08);
    f.userData.flame = true; f.userData.phase = i * 0.7;
    g.add(f);
  }
  return g;
}
function makeBuilding(x, z, w, h, d) {
  const g = new THREE.Group();
  const b = box(w, h, d, tiledMaterial(mats.darkStone, Math.max(1.4, w / 2.2), Math.max(1.6, h / 2.1))); b.position.y = h / 2; g.add(b);
  const roof = box(w + 0.3, 0.35, d + 0.3, tiledMaterial(mats.stone, Math.max(1.4, w / 2.2), Math.max(1.2, d / 2.2))); roof.position.y = h + 0.1; g.add(roof);
  for (let i = 0; i < 3; i++) {
    const win = box(0.45, 0.7, 0.08, mats.window); win.position.set(-1.2 + i * 1.2, h * 0.55, d / 2 + 0.05); g.add(win);
  }
  const flames = makeFlameCluster(); flames.position.set(0, h + 0.15, 0); g.add(flames);
  const smoke = sph(0.7, mats.smoke, 8); smoke.position.set(0.2, h + 1.6, 0); smoke.userData.smoke = true; g.add(smoke);
  const light = new THREE.PointLight(0xff6a18, 1.6, 14, 2); light.position.set(0, h + 0.6, 0); light.userData.flicker = true; g.add(light);
  g.position.set(x, 0, z); g.userData.building = true;
  return g;
}

function makeRune() {
  const g = new THREE.Group();
  const emblem = new THREE.Sprite(new THREE.SpriteMaterial({
    map: maps.runeEye || maps.eye,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
  }));
  emblem.scale.set(1.55, 1.55, 1);
  g.add(emblem);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: maps.runeEye || maps.eye,
    color: 0xffd27a,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  }));
  halo.scale.setScalar(2.1);
  g.add(halo);
  const wisp = new THREE.Sprite(new THREE.SpriteMaterial({
    map: emberSpriteTex(),
    color: 0xffd27a, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  }));
  wisp.scale.set(0.42, 1.8, 1); wisp.position.y = 1.05; wisp.material.opacity = 0.16; g.add(wisp);
  const sparks = makeEmbers(22, 1.2, 0xffe08a); sparks.position.y = 0.2; g.add(sparks);
  const light = new THREE.PointLight(0xffc040, 2.4, 11, 2); g.add(light);
  g.userData.spin = emblem; g.userData.halo = halo; g.userData.sparks = sparks; g.userData.glow = light;
  return g;
}

function clearWorld() {
  while (world.children.length) world.remove(world.children[0]);
  motionMats.length = 0;
}

const S = {
  mode: "title", phase: 0, hp: 3, runes: 0, boss: 8, hidden: false, tension: 0,
  x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, grounded: true, crouch: false,
  t: 0, hoofT: 0, inv: 0, banner: 0, shake: 0, fireCd: 0, slamT: 0, gazeA: 0,
  p1Len: TEST ? 78 : 168, progress: 0, won: false,
};

const keys = { l: 0, r: 0, u: 0, d: 0, jump: 0, fire: 0, hide: 0 };
const joy = { x: 0, y: 0, active: false };
const mouse = { x: 0, y: 0, active: false };
let actors = {};
let obstacles = [];
let covers = [];
let runes = [];
let meteors = [];
let shots = [];
let embers = null;
let last = performance.now();

function toast(msg, sec = 1.8) {
  const el = $("at-toast"); el.textContent = msg; el.classList.add("on");
  clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove("on"), sec * 1000);
}
function setHud() {
  $("at-phase").textContent = S.phase ? ("Phase " + S.phase) : "Title";
  const narrow = stage.clientWidth < 520;
  $("at-goal").textContent = S.phase === 1 ? (narrow ? "Reach the gates" : "Reach the citadel gates") : S.phase === 2 ? (narrow ? "Collect 3 runes" : "Collect 3 Dragon Eye runes") : S.phase === 3 ? (narrow ? "Strike the core" : "Strike the Titan's magma core") : "";
  $("at-hp").textContent = "♥".repeat(Math.max(0, S.hp)) + "♡".repeat(Math.max(0, 3 - S.hp));
  $("at-runes").textContent = S.phase === 2 ? (S.runes + " / 3") : S.phase === 3 ? ("Titan " + Math.max(0, S.boss) + " / " + (S.bossMax || 8)) : Math.round(S.progress * 100) + "%";
  $("at-cover").hidden = S.phase !== 2;
  $("at-cover").textContent = S.phase === 2 ? (S.hidden ? "HIDDEN" : (S.tension > 0.35 ? "SPOTTED" : "EXPOSED")) : "";
  $("at-cover").className = "at-pill " + (S.hidden ? "ok" : S.tension > 0.35 ? "bad" : "");
  $("at-hud").classList.toggle("on", S.mode === "play");
  $("at-touch").classList.toggle("on", S.mode === "play");
  $("at-hide").hidden = S.phase !== 2;
  $("at-jump").hidden = S.phase === 2;
  $("at-jump").textContent = S.phase === 3 ? "Fire" : "Jump";
  $("at-pause").hidden = S.mode !== "play";
  stage.classList.toggle("playing", S.mode === "play");
}
function showCard(id) {
  ["at-menu", "at-pause-card", "at-win", "at-fail", "at-banner"].forEach((k) => { $(k).hidden = k !== id; });
}
function banner(title, sub) {
  $("at-banner-title").textContent = title;
  $("at-banner-sub").textContent = sub;
  $("at-banner").hidden = false;
  S.banner = TEST ? 0.7 : 2.2;
}
function hurt(n = 1) {
  if (S.inv > 0 || S.mode !== "play") return;
  S.hp -= n; S.inv = 1.45; S.shake = 0.35; Snd.hit();
  $("at-flash").classList.add("on"); setTimeout(() => $("at-flash").classList.remove("on"), 180);
  if (S.hp <= 0) { S.mode = "fail"; showCard("at-fail"); $("at-banner").hidden = true; setHud(); }
  else setHud();
}

function buildSky(phase) {
  skyUniforms.uStorm.value = phase === 2 ? 1 : phase === 3 ? 0.42 : 0;
  scene.background = null;
  if (phase === 2) {
    scene.fog = new THREE.FogExp2(0x4a1812, 0.0092);
    sun.color.set(0xffd2b0); sun.intensity = 1.45; hemi.color.set(0xe4ddd6); hemi.intensity = 1.32;
    fill.color.set(0xff6a28); fill.intensity = 3.4;
    rim.color.set(0x8aa0c4); rim.intensity = 0.95;
  } else if (phase === 3) {
    scene.fog = new THREE.FogExp2(0x6a3c2c, 0.0074);
    sun.color.set(0xffc888); sun.intensity = 1.7; hemi.color.set(0xffc090); hemi.intensity = 0.8;
    fill.color.set(0xff6a22); fill.intensity = 1.9;
    rim.color.set(0x9eb4d4); rim.intensity = 0.78;
  } else {
    scene.fog = new THREE.FogExp2(0x8a7468, 0.0068);
    sun.color.set(0xffd0a4); sun.intensity = 1.7; hemi.color.set(0xe6e0d8); hemi.intensity = 1.18;
    fill.color.set(0xff8a32); fill.intensity = 1.45;
    rim.color.set(0x9eb4d4); rim.intensity = 0.72;
  }
}

function addVista(phase) {
  const segs = lowQ ? 28 : 48;
  if (phase === 3) {
    const left = makeRidge(70, 118, 30, 1.2, segs); left.position.set(-58, -13.2, -22); world.add(left);
    const right = makeRidge(72, 122, 34, 2.4, segs); right.position.set(60, -13.4, -26); world.add(right);
    const far = makeRidge(150, 58, 38, 3.1, segs); far.position.set(0, -14.5, -86); world.add(far);
    const floor = makeTerrain(140, 160, lowQ ? 20 : 32, lowQ ? 24 : 40, mats.rock, 1.8, 2.2, false);
    floor.position.set(0, -11.4, -16); world.add(floor);
    const lava = makeLavaRiver(78, 11.5); lava.position.set(1.4, -9.7, -36); world.add(lava);
    const lavaB = makeLavaRiver(52, 6.2); lavaB.position.set(-14, -9.6, -42); lavaB.rotation.y = 0.35; world.add(lavaB);
    for (let i = 0; i < (lowQ ? 6 : 10); i++) {
      const side = i % 2 ? 1 : -1;
      const rock = makeBoulder(3.2 + (i % 3) * 0.5, side * (18 + (i % 4) * 3), -8.1, -8 - i * 8, i % 2 === 0);
      world.add(rock);
    }
    world.add(makeCloudSea(-18.5, 110, lowQ ? 10 : 16));
    return;
  }
  const left = makeRidge(70, 90, 22, 1.2, segs); left.position.set(-38, -2, -10); world.add(left);
  const right = makeRidge(74, 96, 26, 2.4, segs); right.position.set(40, -2, -16); world.add(right);
  const far = makeRidge(120, 50, 30, 3.1, segs); far.position.set(0, -4, -70); world.add(far);
  world.add(makeCloudSea(-1.5, 80, lowQ ? 8 : 14));
}

function flapWings(actor, t, amp, speed) {
  if (!actor) return;
  if (actor.userData.glbRoot && actor.userData.modelMode === "dragon") {
    const beat = Math.sin(t * speed);
    actor.userData.glbRoot.rotation.z = beat * amp * 0.08;
    actor.userData.glbRoot.position.y = Math.abs(beat) * 0.06;
    return;
  }
  if (actor.userData.glbRoot) return;
  if (!actor.userData.wingL || !actor.userData.wingR) return;
  if (!actor.userData.wingL.visible && actor.userData.glbRoot) return;
  actor.userData.wingL.rotation.z = Math.sin(t * speed) * amp;
  actor.userData.wingR.rotation.z = -Math.sin(t * speed) * amp;
}

function buildTitle() {
  clearWorld(); buildSky(1); addVista(1); addBackdrop(1, true);
  const ground = makeTerrain(120, 120, lowQ ? 16 : 28, lowQ ? 16 : 28, mats.earth, 0.55, 0.4, true);
  world.add(ground);
  const court = makeTerrain(22, 28, 10, 12, mats.cobble, 0.06, 1.1, false); court.position.set(0, 0.02, -8); world.add(court);
  world.add(makeCastle(-16, -28, 1.15));
  world.add(makeCastle(18, -34, 1.35));
  world.add(makeProp(maps.pine, 8.4, 291 / 512, -12, 0, -10));
  world.add(makeProp(maps.gnarled, 7.2, 412 / 512, 13, 0, -12, true));
  world.add(makeProp(maps.boulder, 2.1, 512 / 371, -8.5, 0, 2));
  world.add(makeBrazier(-5.4, -6));
  world.add(makeBrazier(5.6, -7));
  const portal = makePortal(); portal.position.set(0.4, 0, -15); portal.scale.setScalar(0.78); world.add(portal);
  const portrait = camera.aspect < 0.85;
  const titan = spawnTitan(); titan.position.set(portrait ? 1.35 : 4.7, 0, -12.2); titan.rotation.y = -0.45; titan.scale.setScalar(portrait ? 0.5 : 0.66); world.add(titan);
  actors.titan = titan; actors.portal = portal;
  const horse = makeHorseRider(); horse.position.set(portrait ? -0.7 : -2.4, 0, portrait ? 3.4 : 2.6); horse.rotation.y = 0.72; horse.scale.setScalar(portrait ? 1.05 : 1.18); world.add(horse);
  const riderLight = new THREE.PointLight(0xffe2c0, 8, 16, 1.4); riderLight.position.set(portrait ? -0.2 : -1.6, 2.4, portrait ? 5.8 : 4.4); world.add(riderLight);
  actors.horse = horse; actors.anna = horse;
  embers = makeEmbers(lowQ ? 90 : 200, 50); world.add(embers);
  camera.position.set(portrait ? 0.08 : 1.2, portrait ? 4.55 : 3.2, portrait ? 15.6 : 11.2);
  camera.lookAt(0.12, portrait ? 3.05 : 2.4, -4);
}

function buildP1() {
  clearWorld(); buildSky(1); addVista(1); addBackdrop(1);
  world.add(makeMeadow(S.p1Len));
  scatterMeadow(S.p1Len);
  world.add(makeCastle(-15, S.p1Len - 6, 1.25));
  world.add(makeCastle(16, S.p1Len - 2, 1.45));
  const portal = makePortal(); portal.position.set(0, 0, S.p1Len + 7); portal.scale.setScalar(0.82); world.add(portal); actors.portal = portal;
  const titan = spawnTitan(); titan.position.set(2.8, 0.2, S.p1Len + 18); titan.rotation.y = Math.PI * 0.96; titan.scale.setScalar(0.78); world.add(titan); actors.titan = titan;
  const horse = makeHorseRider(); world.add(horse); actors.horse = horse; actors.anna = horse;
  obstacles = [];
  const gaps = TEST ? [18, 36, 54] : [28, 52, 78, 104, 128, 148];
  gaps.forEach((z, i) => {
    const fiss = new THREE.Group();
    for (const side of [-1, 1]) {
      for (let b = 0; b < 3; b++) {
        const bank = roughStone(0.42, 0.26, 0.55, weatheredRock(b % 2 ? 0x6a5e54 : 0x7d7064), i * 3 + b + side);
        bank.position.set(side * 1.55, 0.1, -0.55 + b * 0.55);
        fiss.add(bank);
      }
    }
    const lava = mesh(new THREE.CircleGeometry(1.15, 12), tiledMaterial(mats.lava, 1.4, 0.7), false);
    lava.rotation.x = -Math.PI / 2; lava.scale.set(1.25, 0.72, 1); lava.position.y = -0.02; lava.userData.lavaFlow = true; fiss.add(lava);
    const heat = new THREE.PointLight(0xff5a18, 1.8, 7, 2); heat.position.y = 0.4; heat.userData.flicker = true; fiss.add(heat);
    const sparks = makeEmbers(lowQ ? 6 : 12, 1.6, 0xff8a30); sparks.position.y = 0.1; fiss.add(sparks);
    const cx = pathCenter(z);
    fiss.position.set(cx + (i % 2 ? 1.4 : -1.4), meadowHeight(cx, z), z); world.add(fiss);
    obstacles.push({ type: "fissure", x: fiss.position.x, z, w: 1.7, mesh: fiss, hit: false });
    const deb = makeDebrisChunk(i + 2.4); deb.position.set(cx + (i % 2 ? -2.2 : 2.2), 6, z + 8); world.add(deb);
    obstacles.push({ type: "debris", x: deb.position.x, z: z + 8, y: 6, mesh: deb, hit: false, fall: 0 });
    const shock = new THREE.Group();
    if (i % 2 === 0) {
      const bx = cx + (i % 3 ? -6.4 : 6.6), bz = z + 15;
      const brazier = makeBrazier(bx, bz);
      brazier.position.y = meadowHeight(bx, bz);
      world.add(brazier);
    }
    const vent = mesh(new THREE.CircleGeometry(0.55, 10), tiledMaterial(mats.lava, 0.8, 0.4), false);
    vent.rotation.x = -Math.PI / 2; vent.scale.set(1.15, 0.7, 1); vent.position.set(0, 0.03, 0); vent.userData.lavaFlow = true; shock.add(vent);
    shock.position.set(cx, meadowHeight(cx, z + 14), z + 14); world.add(shock);
    obstacles.push({ type: "shock", x: cx, z: z + 14, r: 1.4, mesh: shock, hit: false });
  });
  embers = makeEmbers(lowQ ? 100 : 220, 42); world.add(embers);
  S.x = 0; S.y = 0; S.z = 2; S.vx = 0; S.vy = 0; S.grounded = true; S.progress = 0;
}

function buildP2() {
  clearWorld(); buildSky(2); addBackdrop(2);
  const floor = makeTerrain(40, 46, lowQ ? 16 : 26, lowQ ? 18 : 28, mats.cobble, 0.12, 0.6, false);
  floor.position.set(0, 0.01, 4); world.add(floor);
  const ash = makeTerrain(46, 52, 10, 12, mats.earth, 0.22, 2.8, true); ash.position.set(0, -0.12, 4); world.add(ash);
  for (let i = 0; i < 6; i++) world.add(makeBuilding(-14.5, -8 + i * 6, 5.2, 6.2 + (i % 3), 4.2));
  for (let i = 0; i < 6; i++) world.add(makeBuilding(14.5, -6 + i * 6, 5.2, 5.4 + (i % 2) * 2, 4.2));
  [[-9.5, 1], [9.2, 3.5], [-8.4, 13], [8.8, 15], [-11, 8], [11.2, 9.5]].forEach(([x, z], i) => {
    world.add(makeProp(maps.boulder, 1.55 + (i % 3) * 0.2, 512 / 371, x, 0, z, i % 2 === 0));
  });
  [[-6.4, 0.4], [6.6, 5.2], [-5.8, 15.4], [6.2, 13.2]].forEach(([x, z]) => world.add(makeBrazier(x, z)));
  [[-2.4, 4.5], [3.1, 8.8], [-1.2, 13.6]].forEach(([x, z]) => {
    const channel = new THREE.Group();
    const bankA = box(2.9, 0.16, 0.18, tiledMaterial(mats.darkStone, 1.2, 0.4)); bankA.position.set(0, 0.02, -0.42); channel.add(bankA);
    const bankB = box(2.9, 0.16, 0.18, tiledMaterial(mats.darkStone, 1.2, 0.4)); bankB.position.set(0, 0.02, 0.42); channel.add(bankB);
    const crack = mesh(new THREE.PlaneGeometry(2.6, 0.55), tiledMaterial(mats.lava, 1.4, 0.6), false);
    crack.rotation.x = -Math.PI / 2; crack.position.y = -0.02; crack.userData.lavaFlow = true; channel.add(crack);
    channel.position.set(x, 0, z); world.add(channel);
  });
  covers = [];
  [[-4, 2], [4, 4], [-3, 10], [5, 12], [0, 7], [-6, 14], [6, 16]].forEach(([x, z], i) => {
    world.add(i % 2 ? makeArch(x, z, 0.15) : makePillar(x, z));
    covers.push({ x, z, r: 1.35 });
  });
  const titan = spawnTitan(); titan.position.set(0, 0, -12); titan.scale.setScalar(camera.aspect < 0.85 ? 1.12 : 1.38); world.add(titan); actors.titan = titan;
  world.add(titan.userData.zone);
  const anna = makeKnightSprite(); world.add(anna); actors.anna = anna;
  runes = [];
  [[-7, 6], [7, 11], [0, 15.2]].forEach(([x, z]) => {
    const r = makeRune(); r.position.set(x, 1.15, z); world.add(r); runes.push({ x, z, mesh: r, got: false });
  });
  embers = makeEmbers(lowQ ? 140 : 280, 38, 0xff6a22); world.add(embers);
  S.x = 0; S.y = 0; S.z = 19.2; S.vx = 0; S.vz = 0; S.runes = 0; S.hidden = false; S.tension = 0; S.gazeA = 0; S.slamT = 0; S.crouch = false;
}

function buildP3() {
  clearWorld(); buildSky(3); addVista(3); addBackdrop(3);
  [[-16, -7.2, -38, 5.4], [-19, -7.6, -44, 4.2], [17, -7.4, -40, 5.8], [21, -7.8, -48, 4.4], [14, -7.1, -34, 3.6]].forEach(([x, y, z, h], i) => {
    world.add(makeBoulder(h, x, y, z, i % 2 === 0));
  });
  world.add(makeBoulder(4.2, -14, -7.4, -32));
  world.add(makeBoulder(3.6, 16, -7.6, -36, true));
  const gate = makePortal(); gate.position.set(16.5, -1.2, -54); gate.rotation.y = -0.45; gate.scale.setScalar(0.42); world.add(gate); actors.portal = gate;
  const leftRocks = makeVolcanicOutcrop(2.4); leftRocks.position.set(-15.5, -6.8, -46); world.add(leftRocks);
  const rightRocks = makeVolcanicOutcrop(5.1); rightRocks.position.set(17.2, -7.0, -50); rightRocks.rotation.y = 0.4; world.add(rightRocks);
  const titan = spawnTitan(); titan.position.set(1.6, -0.45, -18); titan.scale.setScalar(camera.aspect < 0.85 ? 1.02 : 1.28); world.add(titan); actors.titan = titan;
  const dragon = makeDragonFlight(); world.add(dragon); actors.dragon = dragon;
  actors.anna = dragon;
  meteors = []; shots = [];
  embers = makeEmbers(lowQ ? 80 : 180, 64, 0xffb050); world.add(embers);
  S.x = camera.aspect < 0.85 ? -4.6 : -6.4; S.y = 7.1; S.z = 18; S.vx = 0; S.vy = 0; S.vz = 0; S.boss = TEST ? 4 : diff().boss; S.bossMax = S.boss; S.fireCd = 0;
}

let phaseLock = false;
async function startPhase(n) {
  if (phaseLock) return;
  phaseLock = true;
  S.mode = "load";
  try {
    if (n === 2) await ensureModel("knight");
    if (n === 3) await ensureModel("dragon");
  } catch (err) {
    phaseLock = false;
    $("at-loading").hidden = false;
    $("at-loading").textContent = "The citadel art failed to awaken.";
    return;
  }
  S.phase = n; S.hp = 3; S.inv = 1.6; S.mode = "banner";
  ["at-menu", "at-pause-card", "at-win", "at-fail"].forEach((k) => { $(k).hidden = true; });
  if (n === 1) { buildP1(); snapPlayCamera(); banner("Phase 1", "Horseback Chase — Arrival at the Burning Citadel"); }
  if (n === 2) { buildP2(); snapPlayCamera(); banner("Phase 2", "Stealth & Escape — hide from the Titan's gaze"); }
  if (n === 3) { buildP3(); snapPlayCamera(); banner("Phase 3", "Dragon Flight — strike the magma core"); }
  Snd.roar(); setHud();
  phaseLock = false;
}
function snapPlayCamera() {
  const portrait = camera.aspect < 0.85;
  if (S.phase === 1) {
    camera.position.set(S.x + (portrait ? 1.6 : 2.8), portrait ? 3.5 : 3.15, S.z - (portrait ? 6.4 : 7.4));
    camera.lookAt(S.x * 0.2, 1.7, S.z + 9);
  } else if (S.phase === 2) {
    camera.position.set(S.x + 0.3, portrait ? 4.5 : 3.05, S.z + (portrait ? 11.4 : 6.6));
    camera.lookAt(S.x * 0.1, portrait ? 7.4 : 5.6, S.z - 15);
  } else if (S.phase === 3) {
    camera.position.set(S.x + (portrait ? 0.2 : 1.1), S.y + (portrait ? 3.8 : 2.9), S.z + (portrait ? 14.2 : 13.2));
    camera.lookAt(S.x + (portrait ? 2.6 : 5.1), S.y + (portrait ? 2.2 : 0.6), S.z - 22);
  }
}
function finishPhase() {
  if (S.phase === 1) return startPhase(2);
  if (S.phase === 2) return startPhase(3);
  winGame();
}
function buildVictory() {
  clearWorld(); buildSky(1); addVista(1); addBackdrop(1, true);
  const ground = makeTerrain(90, 90, lowQ ? 14 : 22, lowQ ? 14 : 22, mats.earth, 0.4, 0.3, true);
  world.add(ground);
  const portal = makePortal(); portal.position.set(0, 0, -12); portal.scale.setScalar(0.85); world.add(portal); actors.portal = portal;
  if (portal.userData.glow && portal.userData.glow.material.uniforms) portal.userData.glow.material.uniforms.uTime.value = 1.2;
  const portrait = camera.aspect < 0.85;
  const dragon = makeDragonFlight(true); dragon.position.set(portrait ? 0.02 : -0.1, portrait ? 7.15 : 5.85, portrait ? 2.6 : 5.1); dragon.rotation.y = portrait ? 0.18 : 0.22; dragon.scale.setScalar(portrait ? 0.74 : 0.86); world.add(dragon);
  actors.dragon = dragon; actors.anna = dragon;
  const victoryLight = new THREE.PointLight(0xffe0b0, 12, 24, 1.3); victoryLight.position.set(portrait ? 0.4 : 0.2, 7.4, 7); world.add(victoryLight);
  embers = makeEmbers(lowQ ? 70 : 140, 36, 0xffd27a); world.add(embers);
  camera.position.set(portrait ? 0.1 : 0.2, portrait ? 5.1 : 3.8, portrait ? 16.8 : 14.2);
  camera.lookAt(0, portrait ? 6.6 : 5.4, -0.4);
}
function winGame() {
  S.mode = "win"; S.won = true; Snd.win();
  save.best = Math.max(save.best || 0, 1); persist();
  if (gltfModels.dragon) buildVictory();
  showCard("at-win"); setHud();
}
async function startGame() {
  Snd.init();
  S.won = false; showCard("");
  $("at-menu").hidden = true;
  await startPhase(SHOT === "2" ? 2 : SHOT === "3" ? 3 : 1);
}

function axis() {
  let x = (keys.r - keys.l) + joy.x;
  let y = (keys.u - keys.d) - joy.y;
  if (!AUTO && mouse.active && !joy.active && !keys.l && !keys.r && !keys.u && !keys.d) {
    x = mouse.x; y = mouse.y;
  }
  if (AUTO && S.mode === "play") {
    if (S.phase === 1) {
      x = clamp(-S.x * 0.6, -1, 1);
      const speed = (TEST ? 11 : 8.4) * diff().speed;
      const lead = Math.min(6.2, Math.max(3.4, speed * 0.46));
      const near = obstacles.find((o) => !o.hit && o.z - S.z < lead && o.z - S.z > 0.35);
      if (near && S.grounded) keys.jump = 1;
    } else if (S.phase === 2) {
      const next = runes.find((r) => !r.got);
      if (next) {
        const dx = next.x - S.x, dz = next.z - S.z, m = Math.hypot(dx, dz) || 1;
        x = dx / m; y = -dz / m;
      }
      if (S.tension > 0.18) { keys.hide = 1; x *= 0.15; y *= 0.15; }
    } else if (S.phase === 3) {
      const chest = actors.titan && actors.titan.userData.chest;
      if (chest) {
        const w = new THREE.Vector3();
        chest.getWorldPosition(w);
        x = clamp((w.x - S.x) * 0.28, -1, 1);
        y = clamp((w.y - S.y) * 0.22, -1, 1);
      } else {
        x = clamp(-S.x * 0.25, -1, 1);
        y = clamp((8 - S.y) * 0.2, -1, 1);
      }
      keys.fire = 1;
    }
  }
  return { x: clamp(x, -1, 1), y: clamp(y, -1, 1) };
}
function losBlocked(ax, az, bx, bz) {
  for (const c of covers) {
    const vx = bx - ax, vz = bz - az, wx = c.x - ax, wz = c.z - az;
    const len = vx * vx + vz * vz || 1;
    let t = (wx * vx + wz * vz) / len; t = clamp(t, 0, 1);
    const px = ax + vx * t, pz = az + vz * t;
    if (Math.hypot(px - c.x, pz - c.z) < c.r) return true;
  }
  return false;
}

function aimBeam(titan, gx, gz) {
  const beam = titan.userData.beam;
  const from = new THREE.Vector3();
  titan.localToWorld(from.set(0, 12.5, 1.3));
  const to = new THREE.Vector3(gx, 0.4, gz);
  const dir = to.clone().sub(from);
  const len = dir.length();
  beam.scale.set(1, len / 30, 1);
  const mid = from.clone().add(to).multiplyScalar(0.5);
  titan.worldToLocal(mid);
  beam.position.copy(mid);
  const localDir = dir.normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), localDir);
  const inv = titan.getWorldQuaternion(new THREE.Quaternion()).invert();
  beam.quaternion.copy(inv.multiply(q));
  const zone = titan.userData.zone;
  if (zone) {
    zone.position.set(gx, 0.07, gz);
    if (zone.material.uniforms && zone.material.uniforms.uOpacity) zone.material.uniforms.uOpacity.value = 0.28 + S.tension * 0.28;
    else zone.material.opacity = 0.22 + S.tension * 0.25;
  }
  if (beam.material.uniforms && beam.material.uniforms.uTime) beam.material.uniforms.uTime.value = S.t;
}

function updateP1(dt) {
  const a = axis();
  S.vx = lerp(S.vx, a.x * 7.5, damp(10, dt));
  S.x = clamp(S.x + S.vx * dt, -4.2, 4.2);
  if (SHOT !== "1") S.z += (TEST ? 11 : 8.4) * diff().speed * dt;
  if ((keys.jump || a.y > 0.6) && S.grounded) { S.vy = 9.4; S.grounded = false; Snd.jump(); keys.jump = 0; }
  S.vy -= 16.5 * dt; S.y += S.vy * dt;
  const ground = meadowHeight(S.x, S.z);
  if (S.y <= ground) { S.y = ground; S.vy = 0; S.grounded = true; }
  S.hoofT += dt;
  if (S.grounded && S.hoofT > 0.28) { S.hoofT = 0; Snd.hoof(); }
  obstacles.forEach((o) => {
    if (o.type === "debris") {
      o.fall += dt;
      if (o.fall > 0.8) { o.y = Math.max(0.4, o.y - 9 * dt); o.mesh.position.y = o.y; }
    }
    if (o.type === "shock") { o.r += dt * 2.4; }
    if (o.hit) return;
    if (Math.abs(S.z - o.z) > 1.3) return;
    if (o.type === "fissure" && Math.abs(S.x - o.x) < o.w && S.y < 0.62) { o.hit = true; hurt(); }
    if (o.type === "debris" && Math.hypot(S.x - o.x, S.z - o.z) < 1.2 && S.y < o.y + 0.45) { o.hit = true; hurt(); }
    if (o.type === "shock" && S.y < 0.55) { o.hit = true; hurt(); }
  });
  if (actors.titan) {
    const rise = clamp((S.z - S.p1Len * 0.45) / (S.p1Len * 0.4), 0, 1);
    actors.titan.position.y = -0.4 + rise * 0.4;
    flapWings(actors.titan, S.t, 0.18, 1.4);
  }
  const gallop = Math.sin(S.t * 11);
  actors.horse.position.set(S.x, S.y + Math.abs(gallop) * 0.07, S.z);
  actors.horse.rotation.y = -S.vx * 0.035;
  actors.horse.rotation.z = -S.vx * 0.055;
  actors.horse.rotation.x = gallop * 0.04;
  if (actors.horse.userData.dust) tickEmbers(actors.horse.userData.dust, dt, { x: 0, y: 0.05, z: -0.8 });
  S.progress = clamp(S.z / S.p1Len, 0, 1);
  chase.position.set(S.x, 3.2 + S.y, S.z - 2.4);
  aimSun(S.x, S.y, S.z, -8, 16, 4);
  fill.position.set(S.x, 4.5, S.z - 1);
  const portrait1 = camera.aspect < 0.85;
  camera.position.lerp(new THREE.Vector3(S.x + (portrait1 ? 1.6 : 2.8), (portrait1 ? 3.5 : 3.15) + S.y, S.z - (portrait1 ? 6.4 : 7.4)), damp(6, dt));
  camera.lookAt(S.x * 0.2, 1.7 + S.y, S.z + 9);
  if (S.z >= S.p1Len) finishPhase();
}

function updateP2(dt) {
  const a = axis();
  S.crouch = !!(keys.hide || a.y < -0.7);
  const spd = S.crouch ? 2.4 : 5.4;
  S.vx = lerp(S.vx, a.x * spd, damp(12, dt));
  S.vz = lerp(S.vz, -a.y * spd, damp(12, dt));
  S.x = clamp(S.x + S.vx * dt, -10, 10);
  S.z = clamp(S.z + S.vz * dt, -2, 20);
  covers.forEach((c) => {
    const dx = S.x - c.x, dz = S.z - c.z, d = Math.hypot(dx, dz);
    if (d < 0.85) { S.x = c.x + dx / (d || 1) * 0.85; S.z = c.z + dz / (d || 1) * 0.85; }
  });
  const titan = actors.titan;
  S.gazeA += dt * (TEST ? 0.45 : 0.62);
  const gx = Math.sin(S.gazeA) * 9;
  const gz = 8 + Math.cos(S.gazeA * 0.7) * 6;
  titan.userData.gazeT.position.set(gx, 0.4, gz);
  titan.userData.gaze.intensity = 10;
  titan.lookAt(gx, titan.position.y + 10, gz);
  aimBeam(titan, gx, gz);
  const toA = new THREE.Vector3(S.x - titan.position.x, 0, S.z - titan.position.z).normalize();
  const toG = new THREE.Vector3(gx - titan.position.x, 0, gz - titan.position.z).normalize();
  const facing = toA.dot(toG) > 0.82;
  const nearCover = covers.some((c) => Math.hypot(S.x - c.x, S.z - c.z) < 1.7);
  const blocked = losBlocked(titan.position.x, titan.position.z + 1.2, S.x, S.z);
  S.hidden = nearCover || blocked || S.crouch;
  if (facing && !S.hidden) S.tension = clamp(S.tension + dt * 0.38 * diff().tension, 0, 1);
  else S.tension = clamp(S.tension - dt * 0.7, 0, 1);
  const rest = titan.userData.handRest;
  if (S.tension > 0.92) { S.slamT = 0.55; S.tension = 0.2; Snd.stomp(); hurt(); }
  if (S.slamT > 0) {
    S.slamT -= dt;
    const k = Math.sin((0.55 - S.slamT) / 0.55 * Math.PI);
    titan.userData.slam = k;
    if (titan.userData.handR) titan.userData.handR.position.set(rest.x, rest.y - k * 3.4, rest.z + k * 8);
    if (titan.userData.glbRoot) {
      titan.userData.glbRoot.rotation.x = k * 0.18;
      titan.userData.glbRoot.position.z = (titan.userData.glbZ || 0) + k * 1.4;
    }
  } else {
    titan.userData.slam = 0;
    if (titan.userData.handR) titan.userData.handR.position.set(rest.x, rest.y, rest.z);
    if (titan.userData.glbRoot) {
      titan.userData.glbRoot.rotation.x = 0;
      titan.userData.glbRoot.position.z = titan.userData.glbZ || 0;
    }
  }
  flapWings(titan, S.t, 0.14, 1.2);
  runes.forEach((r) => {
    r.mesh.position.y = 1.25 + Math.sin(S.t * 2.4 + r.x) * 0.16;
    const pulse = 1 + Math.sin(S.t * 3.2 + r.x) * 0.08;
    if (r.mesh.userData.spin) r.mesh.userData.spin.scale.set(1.55 * pulse, 1.55 * pulse, 1);
    if (r.mesh.userData.halo) {
      r.mesh.userData.halo.scale.setScalar(2.05 + Math.sin(S.t * 3.4 + r.z) * 0.18);
      r.mesh.userData.halo.material.opacity = 0.34 + Math.sin(S.t * 4 + r.x) * 0.1;
    }
    if (r.mesh.userData.glow) r.mesh.userData.glow.intensity = 2.1 + Math.sin(S.t * 5 + r.x) * 0.5;
    if (r.mesh.userData.sparks) tickEmbers(r.mesh.userData.sparks, dt, { x: 0, y: 0.1, z: 0 });
    if (!r.got && Math.hypot(S.x - r.x, S.z - r.z) < 1.15) {
      r.got = true; r.mesh.visible = false; S.runes++; Snd.chime(); toast("Dragon Eye rune " + S.runes + "/3"); setHud();
    }
  });
  const stride = Math.hypot(S.vx, S.vz);
  const bob = S.crouch ? Math.sin(S.t * 2.2) * 0.015 : Math.abs(Math.sin(S.t * 10)) * 0.06 * Math.min(1, stride * 0.35);
  actors.anna.position.set(S.x, (S.crouch ? -0.22 : 0) + bob, S.z);
  actors.anna.rotation.z = S.crouch ? 0.04 : Math.sin(S.t * 10) * 0.03 * Math.min(1, stride * 0.4);
  actors.anna.rotation.x = S.crouch ? 0.12 : stride > 0.4 ? 0.06 : 0;
  if (stride > 0.25) actors.anna.userData.yaw = lerpAngle(actors.anna.userData.yaw ?? Math.PI, Math.atan2(S.vx, S.vz), damp(8, dt));
  actors.anna.rotation.y = actors.anna.userData.yaw ?? Math.PI;
  if (actors.anna.userData.glbRoot) actors.anna.userData.glbRoot.scale.y = (actors.anna.userData.glbRoot.userData.baseScale || actors.anna.userData.glbRoot.scale.x) * (S.crouch ? 0.86 : 1);
  const portrait2 = camera.aspect < 0.85;
  camera.position.lerp(new THREE.Vector3(S.x + 0.3, portrait2 ? 4.5 : 3.05, S.z + (portrait2 ? 11.4 : 6.6)), damp(5, dt));
  camera.lookAt(S.x * 0.1, portrait2 ? 7.4 : 5.6, S.z - 15);
  fill.position.set(S.x, 4, S.z);
  chase.position.set(S.x + 0.4, 2.8, S.z + 2.2);
  aimSun(S.x, 0, S.z, -8, 16, 6);
  if (S.runes >= 3) { Snd.roar(); finishPhase(); }
}

function spawnMeteor() {
  const m = makeFireball(1.6 + Math.random() * 0.8);
  m.position.set(S.x + (Math.random() - 0.5) * 16, 18, S.z - 10 - Math.random() * 18);
  world.add(m);
  meteors.push({ mesh: m, vx: (Math.random() - 0.5) * 2, vy: -7 - Math.random() * 4, vz: 4 + Math.random() * 3 });
}
function updateP3(dt) {
  const a = axis();
  S.vx = lerp(S.vx, a.x * 10, damp(6, dt));
  S.vy = lerp(S.vy, a.y * 7, damp(6, dt));
  S.x = clamp(S.x + S.vx * dt, -14, 14);
  S.y = clamp(S.y + S.vy * dt, 4.2, 17.5);
  S.z = 16 + Math.sin(S.t * 0.4) * 1.2;
  const dragon = actors.dragon;
  dragon.position.set(S.x, S.y, S.z);
  dragon.rotation.z = -S.vx * 0.07;
  dragon.rotation.x = -S.vy * 0.045;
  flapWings(dragon, S.t, 0.18, 7.2);
  if (dragon.userData.trail) tickEmbers(dragon.userData.trail, dt, { x: 0, y: 0.4, z: 1.1 });
  S.fireCd -= dt;
  if ((keys.fire || AUTO) && S.fireCd <= 0) {
    S.fireCd = TEST ? 0.18 : 0.32;
    const bolt = makeFireball(1); bolt.position.set(S.x, S.y + 0.4, S.z - 1.4); world.add(bolt);
    shots.push({ mesh: bolt, vz: -28 });
    Snd.fireball(); keys.fire = 0;
  }
  if (Math.random() < dt * (TEST ? 1.1 : 1.6) * diff().meteor) spawnMeteor();
  meteors.forEach((m) => {
    m.mesh.position.x += m.vx * dt; m.mesh.position.y += m.vy * dt; m.mesh.position.z += m.vz * dt;
    if (m.mesh.userData.sparks) tickEmbers(m.mesh.userData.sparks, dt, { x: 0, y: 0, z: 0 });
    if (m.mesh.position.distanceTo(dragon.position) < 1.3) { m.mesh.visible = false; m.dead = true; hurt(); }
    if (m.mesh.position.y < -10) m.dead = true;
  });
  meteors = meteors.filter((m) => { if (m.dead) { world.remove(m.mesh); return false; } return true; });
  const chest = actors.titan.userData.chest;
  const chestW = new THREE.Vector3(); chest.getWorldPosition(chestW);
  shots.forEach((b) => {
    b.mesh.position.z += b.vz * dt;
    if (b.mesh.userData.sparks) tickEmbers(b.mesh.userData.sparks, dt, { x: 0, y: 0, z: 0.2 });
    if (b.mesh.position.distanceTo(chestW) < 4.8) {
      b.dead = true; S.boss--; Snd.boom(); S.shake = 0.25;
      chest.material.emissiveIntensity = 2.6;
      (actors.titan.userData.lavaMats || []).forEach((m) => { m.emissiveIntensity = 2.8; });
      setHud();
    }
    if (b.mesh.position.z < -40) b.dead = true;
  });
  shots = shots.filter((b) => { if (b.dead) { world.remove(b.mesh); return false; } return true; });
  flapWings(actors.titan, S.t, 0.16, 1.5);
  actors.titan.position.x = Math.sin(S.t * 0.35) * 3;
  const portrait = camera.aspect < 0.85;
  const back = portrait ? 14.2 : 13.2;
  const lift = portrait ? 3.8 : 2.9;
  camera.position.lerp(new THREE.Vector3(S.x + (portrait ? 0.2 : 1.1), S.y + lift, S.z + back), damp(5, dt));
  camera.lookAt(S.x + (portrait ? 2.6 : 5.1), S.y + (portrait ? 2.2 : 0.6), S.z - 22);
  chase.position.set(S.x, S.y + 2.4, S.z + 3.2);
  aimSun(S.x, S.y, S.z, -10, 10, 8);
  if (S.boss <= 0) winGame();
}

function updateTitle(dt) {
  S.t += dt;
  if (actors.horse) {
    actors.horse.position.y = Math.abs(Math.sin(S.t * 6)) * 0.04;
    actors.horse.rotation.y = Math.sin(S.t * 0.4) * 0.04;
  }
  flapWings(actors.titan, S.t, 0.12, 1.1);
  aimSun(0, 0, -4, -10, 16, 12);
  const portrait = camera.aspect < 0.85;
  camera.position.x = (portrait ? 0.08 : 1.2) + Math.sin(S.t * 0.18) * 0.4;
  camera.position.y = (portrait ? 4.55 : 3.2) + Math.sin(S.t * 0.22) * 0.16;
  camera.position.z = portrait ? 15.6 : 11.2;
  camera.lookAt(0.12, portrait ? 3.05 : 2.4, -4);
}

function tickWorld(dt) {
  skyUniforms.uTime.value = S.t;
  mats.obsidian.emissiveIntensity = 0.22 + Math.sin(S.t * 2.4) * 0.08;
  mats.magma.emissiveIntensity = 1.6 + Math.sin(S.t * 3.1) * 0.35;
  world.traverse((o) => {
    if (o.userData.clouds) {
      o.children.forEach((c) => { c.position.x += c.userData.drift * dt; if (c.position.x > 70) c.position.x = -70; });
    }
    if (o.userData.flame) {
      const k = 0.85 + Math.sin(S.t * 11 + o.userData.phase) * 0.22;
      o.scale.set((o.userData.baseSX || o.scale.x) * k, (o.userData.baseSY || o.scale.y) * (0.8 + Math.sin(S.t * 13 + o.userData.phase) * 0.28), 1);
      if (!o.userData.baseSX) { o.userData.baseSX = o.scale.x / k; o.userData.baseSY = o.scale.y; }
    }
    if (o.userData.smoke) {
      o.position.y += dt * 0.35;
      o.material.opacity = 0.18 + Math.sin(S.t + o.position.x) * 0.06;
      if (o.position.y > 12) o.position.y = 7;
    }
    if (o.userData.brazier) o.intensity = 5.1 + Math.sin(S.t * 13 + o.position.z) * 1.15;
    else if (o.userData.flicker && !o.userData.lava) o.intensity = 1.3 + Math.sin(S.t * 14 + o.position.x) * 0.45;
    if (o.userData.billboard) faceCamera(o);
    if (o.userData.fireball) {
      const flick = 0.86 + Math.sin(S.t * 18 + o.position.x) * 0.16;
      const fs = o.userData.fireScale || 1;
      if (o.userData.flameMid) o.userData.flameMid.scale.set(0.7 * fs * flick, 1.15 * fs * (1.05 - flick * 0.08), 1);
      if (o.userData.flameHalo) o.userData.flameHalo.material.opacity = 0.28 + flick * 0.16;
    }
    if (o.userData.lavaFlow && o.material && o.material.map) {
      o.material.map.offset.y = (S.t * 0.018) % 1;
      o.material.map.offset.x = Math.sin(S.t * 0.07) * 0.012;
      if (o.material.emissiveMap) {
        o.material.emissiveMap.offset.y = o.material.map.offset.y;
        o.material.emissiveMap.offset.x = o.material.map.offset.x;
      }
      const river = o.material.userData && o.material.userData.lavaRiver;
      o.material.emissiveIntensity = river ? 1.55 + Math.sin(S.t * 1.6) * 0.22 : 1.35 + Math.sin(S.t * 2.4) * 0.28;
    }
  });
  if (actors.titan && actors.titan.userData.mixer) actors.titan.userData.mixer.update(dt);
  tickTitan(actors.titan);
  tickMotion("horse", S.mode === "play" && S.phase === 1 ? 1 : 0.25, 0);
  tickMotion("knight", S.phase === 2 ? (S.crouch ? 0.15 : 1) : 0.2, 0);
  tickMotion("dragon", 1, 0);
  tickMotion("titan", 1, actors.titan ? (actors.titan.userData.slam || 0) : 0);
  if (actors.portal) {
    const p = actors.portal;
    if (p.userData.swirl) p.userData.swirl.rotation.z += dt * 1.4;
    if (p.userData.glow && p.userData.glow.material.uniforms) p.userData.glow.material.uniforms.uTime.value = S.t;
    else if (p.userData.glow) p.userData.glow.material.opacity = 0.7 + Math.sin(S.t * 3) * 0.18;
    if (p.userData.swirl && p.userData.swirl.material.uniforms) p.userData.swirl.material.uniforms.uTime.value = S.t;
    if (p.userData.rays) p.userData.rays.rotation.z = S.t * 0.18;
    if (p.userData.glow && p.userData.glow.material.uniforms) {
      p.userData.glow.scale.setScalar(1 + Math.sin(S.t * 2.2) * 0.03);
    }
    if (p.userData.bolt) {
      const flash = Math.sin(S.t * 0.7) > 0.96 ? 0.85 : 0;
      p.userData.bolt.material.opacity = flash;
      p.userData.bolt.rotation.z = Math.sin(S.t * 9) * 0.2;
    }
  }
}

function resize() {
  const r = stage.getBoundingClientRect();
  const w = Math.max(2, r.width), h = Math.max(2, r.height);
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  if (composer) { composer.setSize(w, h); bloom.setSize(w, h); }
}
function stepSim(dt) {
  if (S.mode !== "title") S.t += dt;
  if (S.inv > 0) S.inv -= dt;
  if (S.shake > 0) S.shake -= dt;
  if (S.mode === "banner") {
    S.banner -= dt;
    if (S.banner <= 0) { $("at-banner").hidden = true; S.mode = "play"; setHud(); }
  }
  if (S.mode === "title") updateTitle(dt);
  if (S.mode === "play") {
    if (S.phase === 1) updateP1(dt);
    else if (S.phase === 2) updateP2(dt);
    else if (S.phase === 3) updateP3(dt);
    if (S.phase) setHud();
  }
  tickWorld(dt);
  if (embers) tickEmbers(embers, dt, { x: S.x, y: 0.2, z: S.z });
}
let simAcc = 0;
function frame(now) {
  const raw = Math.min(0.25, Math.max(0, (now - last) / 1000));
  last = now;
  simAcc += raw;
  let steps = 0;
  while (simAcc >= 1 / 60 && steps < 8) {
    stepSim(1 / 60);
    simAcc -= 1 / 60;
    steps++;
  }
  if (steps === 0 && raw > 0) stepSim(Math.min(raw, 1 / 30));
  if (S.shake > 0) {
    camera.position.x += (Math.random() - 0.5) * 0.18;
    camera.position.y += (Math.random() - 0.5) * 0.12;
  }
  if (composer) composer.render(); else renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

function bind() {
  const unlock = () => Snd.init();
  addEventListener("pointerdown", unlock, { once: true });
  addEventListener("keydown", (e) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " ", "Spacebar"].includes(e.key)) e.preventDefault();
    if (e.key === "a" || e.key === "A" || e.key === "ArrowLeft") keys.l = 1;
    if (e.key === "d" || e.key === "D" || e.key === "ArrowRight") keys.r = 1;
    if (e.key === "w" || e.key === "W" || e.key === "ArrowUp") keys.u = 1;
    if (e.key === "s" || e.key === "S" || e.key === "ArrowDown") keys.d = 1;
    if (e.key === " " || e.code === "Space") { keys.jump = 1; keys.fire = 1; }
    if (e.key === "c" || e.key === "C" || e.key === "Shift") keys.hide = 1;
    if (e.key === "p" || e.key === "P") togglePause();
    if (e.key === "m" || e.key === "M") { Snd.init(); Snd.setMute(!save.mute); }
  });
  addEventListener("keyup", (e) => {
    if (e.key === "a" || e.key === "A" || e.key === "ArrowLeft") keys.l = 0;
    if (e.key === "d" || e.key === "D" || e.key === "ArrowRight") keys.r = 0;
    if (e.key === "w" || e.key === "W" || e.key === "ArrowUp") keys.u = 0;
    if (e.key === "s" || e.key === "S" || e.key === "ArrowDown") keys.d = 0;
    if (e.key === "c" || e.key === "C" || e.key === "Shift") keys.hide = 0;
  });
  const joyEl = $("at-joy"), knob = $("at-knob");
  const setJoy = (ev) => {
    const r = joyEl.getBoundingClientRect();
    const x = ((ev.clientX - r.left) / r.width) * 2 - 1;
    const y = ((ev.clientY - r.top) / r.height) * 2 - 1;
    const m = Math.hypot(x, y) || 1, k = m > 1 ? 1 / m : 1;
    joy.x = x * k; joy.y = y * k; joy.active = true;
    knob.style.transform = `translate(${joy.x * 28}px, ${joy.y * 28}px)`;
  };
  joyEl.addEventListener("pointerdown", (e) => { joyEl.setPointerCapture(e.pointerId); setJoy(e); });
  joyEl.addEventListener("pointermove", (e) => { if (joy.active) setJoy(e); });
  const endJoy = () => { joy.active = false; joy.x = 0; joy.y = 0; knob.style.transform = "translate(0,0)"; };
  joyEl.addEventListener("pointerup", endJoy); joyEl.addEventListener("pointercancel", endJoy);
  $("at-jump").addEventListener("pointerdown", (e) => { e.preventDefault(); keys.jump = 1; keys.fire = 1; });
  $("at-hide").addEventListener("pointerdown", (e) => { e.preventDefault(); keys.hide = 1; });
  $("at-hide").addEventListener("pointerup", () => { keys.hide = 0; });
  $("at-play").addEventListener("click", startGame);
  const diffBtn = $("at-diff");
  const syncDiff = () => {
    if (!diffBtn) return;
    diffBtn.textContent = diff().label;
    diffBtn.setAttribute("aria-label", "Difficulty " + diff().label);
  };
  syncDiff();
  if (diffBtn) diffBtn.addEventListener("click", () => {
    save.diff = save.diff === "easy" ? "normal" : save.diff === "normal" ? "hard" : "easy";
    persist(); syncDiff();
  });
  stage.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch" || S.mode !== "play") return;
    const r = stage.getBoundingClientRect();
    mouse.x = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
    mouse.y = clamp(-(((e.clientY - r.top) / r.height) * 2 - 1), -1, 1);
    mouse.active = true;
  });
  stage.addEventListener("pointerleave", () => { mouse.active = false; mouse.x = 0; mouse.y = 0; });
  stage.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch" || S.mode !== "play") return;
    if (e.target.closest("button")) return;
    keys.jump = 1; keys.fire = 1;
  });
  $("at-again").addEventListener("click", startGame);
  $("at-retry").addEventListener("click", startGame);
  $("at-resume").addEventListener("click", togglePause);
  $("at-pause").addEventListener("click", togglePause);
  $("at-mute").addEventListener("click", () => { Snd.init(); Snd.setMute(!save.mute); });
  $("at-fs").addEventListener("click", () => {
    if (!document.fullscreenElement) stage.requestFullscreen?.(); else document.exitFullscreen?.();
  });
  let qualityBtn = $("at-quality");
  if (!qualityBtn) {
    qualityBtn = document.createElement("button");
    qualityBtn.id = "at-quality";
    qualityBtn.type = "button";
    stage.appendChild(qualityBtn);
  }
  qualityBtn.textContent = QUALITY === "hd" ? "Ultra HD" : "Mobile";
  qualityBtn.setAttribute("aria-label", QUALITY === "hd" ? "Switch to Mobile quality" : "Switch to Ultra HD quality");
  qualityBtn.addEventListener("click", () => {
    const next = QUALITY === "hd" ? "mobile" : "hd";
    try { localStorage.setItem(QUALITY_KEY, next); } catch (e) {}
    const url = new URL(location.href);
    url.searchParams.set("quality", next);
    location.replace(url.toString());
  });
  $("at-share").addEventListener("click", async () => {
    const text = "I sealed the Dragon Gate in Anna: Shadow of the Titan. " + SHARE;
    try { if (navigator.share) await navigator.share({ title: "Anna: Shadow of the Titan", text, url: SHARE }); else { await navigator.clipboard.writeText(text); toast("Copied"); } } catch (e) {}
  });
  addEventListener("resize", resize);
}
function togglePause() {
  if (S.mode === "play") { S.mode = "pause"; showCard("at-pause-card"); }
  else if (S.mode === "pause") { S.mode = "play"; $("at-pause-card").hidden = true; }
  setHud();
}
async function boot() {
  bind(); resize();
  try {
    await loadArt();
    await loadModels();
  } catch (err) {
    $("at-loading").textContent = "The citadel art failed to awaken.";
    return;
  }
  buildTitle();
  $("at-loading").hidden = true;
  $("at-menu").hidden = false;
  $("at-mute").textContent = save.mute ? "🔇" : "🔊";
  setHud();
  window.__ANNA_TITAN__ = {
    ready: true,
    getState: () => ({ mode: S.mode, phase: S.phase, hp: S.hp, runes: S.runes, boss: S.boss, x: S.x, y: S.y, z: S.z, hidden: S.hidden, won: S.won, progress: S.progress, quality: QUALITY, models: { titan: modelPath("titan"), horse: modelPath("horse"), knight: modelPath("knight"), dragon: modelPath("dragon") } }),
    start: startGame,
    skipPhase: finishPhase,
    win: winGame,
  };
  if (SHOT === "title") { /* stay on title */ }
  else if (SHOT === "1" || SHOT === "2" || SHOT === "3") {
    await startGame(); S.mode = "play"; $("at-banner").hidden = true;
    if (SHOT === "1") {
      S.z = S.p1Len * 0.42; S.progress = 0.42; S.inv = 8;
      if (actors.horse) actors.horse.position.set(S.x, 0, S.z);
      const portraitShot = camera.aspect < 0.85;
      camera.position.set(S.x + (portraitShot ? 1.6 : 2.8), portraitShot ? 3.5 : 3.15, S.z - (portraitShot ? 6.4 : 7.4));
      camera.lookAt(S.x * 0.2, 1.7, S.z + 9);
    }
    if (SHOT === "2") {
      const portrait2 = camera.aspect < 0.85;
      camera.position.set(S.x + 0.3, portrait2 ? 4.5 : 3.05, S.z + (portrait2 ? 11.4 : 6.6));
      camera.lookAt(S.x * 0.1, portrait2 ? 7.4 : 5.6, S.z - 15);
    }
    if (SHOT === "3") {
      const portrait = camera.aspect < 0.85;
      camera.position.set(S.x + (portrait ? 0.2 : 1.1), S.y + (portrait ? 3.8 : 2.9), S.z + (portrait ? 14.2 : 13.2));
      camera.lookAt(S.x + (portrait ? 2.6 : 5.1), S.y + (portrait ? 2.2 : 0.6), S.z - 22);
    }
    setHud();
  }
  else if (SHOT === "win") { await ensureModel("dragon"); winGame(); }
  requestAnimationFrame(frame);
}
boot();
