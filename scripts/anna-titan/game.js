// Anna: Shadow of the Titan (plibli.com/play/anna-titan/)
// Source: scripts/anna-titan/game.js
// Bundle: games/play/anna-titan/anna-titan.js (esbuild + three)
// Procedural 3D scene, characters, canvas PBR textures, and Web Audio. No CDN.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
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
const AUTO = params.has("auto") || TEST;
const SHOT = params.get("shot");

let save = { mute: 0, best: 0 };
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
const mobile = matchMedia("(pointer: coarse)").matches || innerWidth < 820;
const lowQ = mobile || innerWidth < 700;
const TEX = lowQ ? 128 : 256;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowQ, alpha: false, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lowQ ? 1.25 : 1.75));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = !lowQ;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(56, 1, 0.1, 520);
const world = new THREE.Group();
scene.add(world);

const hemi = new THREE.HemisphereLight(0xffd2a0, 0x2a140c, 0.72);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffc078, 1.7);
sun.position.set(-22, 30, 18);
sun.castShadow = !lowQ;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.near = 2; sun.shadow.camera.far = 140;
sun.shadow.camera.left = -46; sun.shadow.camera.right = 46;
sun.shadow.camera.top = 46; sun.shadow.camera.bottom = -46;
scene.add(sun);
const fill = new THREE.PointLight(0xff6a22, 1.5, 52, 2);
fill.position.set(0, 6, 8);
scene.add(fill);
const rim = new THREE.DirectionalLight(0xffe2a8, 0.85);
rim.position.set(8, 10, -16);
scene.add(rim);

let composer = null, bloom = null;
if (!lowQ) {
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.46, 0.62, 0.72);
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
  t.anisotropy = lowQ ? 1 : 4;
  t.needsUpdate = true;
  return t;
}
function bumpFrom(c, repeat = 1) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = lowQ ? 1 : 4;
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
  wall: "tex-wall-citadel.webp",
  sunset: "bg-sunset-castles.webp",
  burning: "bg-burning-city.webp",
  horse: "anna-horse-back.webp",
  knightBack: "anna-knight-back.webp",
  knightSide: "anna-knight-side.webp",
  dragon: "dragon-flight.webp",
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

function texFromImage(img, repeatX = 1, repeatY = 1, wrap = true) {
  const t = new THREE.Texture(img);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.repeat.set(repeatX, repeatY);
  t.anisotropy = lowQ ? 1 : 8;
  t.needsUpdate = true;
  return t;
}

async function loadArt() {
  const keys = Object.keys(ART_FILES);
  const images = await Promise.all(keys.map((k) => loadImage(ART_FILES[k])));
  keys.forEach((k, i) => { ART[k] = images[i]; });
  maps.cobble = texFromImage(ART.cobble, 1, 1, true);
  maps.wall = texFromImage(ART.wall, 1, 1, true);
  maps.sunset = texFromImage(ART.sunset, 1, 1, false);
  maps.burning = texFromImage(ART.burning, 1, 1, false);
  maps.horse = texFromImage(ART.horse, 1, 1, false);
  maps.knightBack = texFromImage(ART.knightBack, 1, 1, false);
  maps.knightSide = texFromImage(ART.knightSide, 1, 1, false);
  maps.dragonFlight = texFromImage(ART.dragon, 1, 1, false);
  maps.runeEye = texFromImage(ART.rune, 1, 1, false);
  mats.cobble.map = maps.cobble;
  mats.cobble.bumpMap = maps.cobble;
  mats.cobble.bumpScale = 0.18;
  mats.cobble.needsUpdate = true;
  mats.masonry.map = maps.wall;
  mats.masonry.bumpMap = maps.wall;
  mats.masonry.bumpScale = 0.16;
  mats.masonry.needsUpdate = true;
  mats.stone.map = maps.wall;
  mats.stone.bumpMap = maps.wall;
  mats.stone.color.set(0xf2e6d2);
  mats.stone.needsUpdate = true;
  mats.darkStone.map = maps.wall;
  mats.darkStone.bumpMap = maps.wall;
  mats.darkStone.color.set(0xcbbba4);
  mats.darkStone.needsUpdate = true;
  mats.masonry.color.set(0xe8dcc8);
  mats.masonry.needsUpdate = true;
}

function tiledMaterial(srcMat, rx, ry) {
  const mat = srcMat.clone();
  if (srcMat.map) {
    mat.map = srcMat.map.clone();
    mat.map.wrapS = mat.map.wrapT = THREE.RepeatWrapping;
    mat.map.repeat.set(rx, ry);
    mat.map.needsUpdate = true;
  }
  if (srcMat.bumpMap) {
    mat.bumpMap = srcMat.bumpMap.clone();
    mat.bumpMap.wrapS = mat.bumpMap.wrapT = THREE.RepeatWrapping;
    mat.bumpMap.repeat.set(rx, ry);
    mat.bumpMap.needsUpdate = true;
  }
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

let titanGltf = null;
async function loadTitanModel() {
  try {
    const res = await fetch(BASE + "models/manifest.json");
    if (!res.ok) return;
    const man = await res.json();
    if (!man || !man.titan) return;
    const loader = new GLTFLoader();
    titanGltf = await loader.loadAsync(BASE + "models/titan.glb");
  } catch (err) {
    titanGltf = null;
  }
}

function dressTitan(titan) {
  if (!titanGltf || !titan) return titan;
  const keep = new Set([
    titan.userData.chest,
    titan.userData.gaze,
    titan.userData.gazeT,
    titan.userData.beam,
    titan.userData.zone,
    titan.userData.handL,
    titan.userData.handR,
    titan.userData.wingL,
    titan.userData.wingR,
  ]);
  titan.traverse((o) => {
    if (o === titan || keep.has(o)) return;
    if (o.isMesh && o !== titan.userData.chest && o !== titan.userData.beam && o !== titan.userData.zone) {
      o.visible = false;
    }
  });
  if (titan.userData.wingL) titan.userData.wingL.visible = false;
  if (titan.userData.wingR) titan.userData.wingR.visible = false;
  if (titan.userData.handL) titan.userData.handL.visible = false;
  if (titan.userData.handR) titan.userData.handR.visible = false;
  const root = cloneSkinned(titanGltf.scene);
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  box.getSize(size);
  const targetH = 16.4;
  const scale = size.y > 0.001 ? targetH / size.y : 1;
  root.scale.setScalar(scale);
  box.setFromObject(root);
  const center = new THREE.Vector3();
  box.getCenter(center);
  root.position.x -= center.x;
  root.position.z -= center.z;
  root.position.y -= box.min.y;
  const lavaMats = [];
  const envMap = ensureTitanEnv();
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = !lowQ;
    o.receiveShadow = !lowQ;
    const src = Array.isArray(o.material) ? o.material : [o.material];
    const cloned = src.map((m) => {
      if (!m) return m;
      const copy = m.clone();
      copy.envMap = envMap;
      copy.envMapIntensity = 1.15;
      copy.metalness = 0.42;
      copy.roughness = 0.58;
      if (copy.color) copy.color.set(0xfff1e4);
      if (copy.emissive) {
        copy.emissive = copy.emissive.clone();
        copy.emissive.set(0xffffff);
        copy.emissiveIntensity = 2.6;
      }
      if (copy.normalScale) copy.normalScale.set(1.25, 1.25);
      lavaMats.push(copy);
      return copy;
    });
    o.material = Array.isArray(o.material) ? cloned : cloned[0];
  });
  titan.add(root);
  titan.userData.glbRoot = root;
  titan.userData.glbScale = scale;
  titan.userData.glbY = root.position.y;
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
  root.rotation.x = breath * 0.018;
  const pulse = 2.55 + Math.sin(S.t * 2.7) * 0.85 + Math.sin(S.t * 6.1) * 0.22;
  (titan.userData.lavaMats || []).forEach((m) => { m.emissiveIntensity = pulse; });
  if (titan.userData.lavaLight) titan.userData.lavaLight.intensity = 8.6 + Math.sin(S.t * 3.2) * 1.8;
  if (titan.userData.keyLight) titan.userData.keyLight.intensity = 13.2 + Math.sin(S.t * 1.6) * 1.4;
}

function spawnTitan() {
  return dressTitan(makeTitan());
}

function addBackdrop(phase, title = false) {
  const src = phase === 2 ? maps.burning : maps.sunset;
  if (!src) return;
  const map = src.clone();
  map.wrapS = THREE.MirroredRepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.repeat.set(2, 1);
  map.needsUpdate = true;
  const sky = new THREE.Mesh(
    new THREE.CylinderGeometry(phase === 2 ? 78 : 150, phase === 2 ? 78 : 150, phase === 2 ? 78 : 128, 36, 1, true),
    new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false })
  );
  sky.position.y = phase === 2 ? 22 : 38;
  sky.position.z = title ? -8 : phase === 1 ? S.p1Len * 0.35 : 0;
  sky.renderOrder = -8;
  sky.userData.backdrop = true;
  world.add(sky);
  const mistCol = phase === 2 ? 0x6a1810 : 0xc88850;
  const mist = new THREE.Mesh(
    new THREE.CylinderGeometry(phase === 2 ? 70 : 132, phase === 2 ? 70 : 132, 16, 28, 1, true),
    new THREE.MeshBasicMaterial({ color: mistCol, transparent: true, opacity: phase === 2 ? 0.22 : 0.16, depthWrite: false, fog: false, side: THREE.BackSide })
  );
  mist.position.y = phase === 2 ? 5 : 7;
  mist.position.z = sky.position.z;
  mist.userData.mistSheet = true;
  world.add(mist);
}

function makeHorseRider() {
  const g = new THREE.Group();
  const spr = makeBillboard(maps.horse, 2.72, 678 / 768);
  g.add(spr);
  g.add(makeShadowBlob(1.15, 1.55));
  g.userData.sprite = spr;
  g.userData.spriteMode = "horse";
  return g;
}

function makeKnightSprite() {
  const g = new THREE.Group();
  const back = makeBillboard(maps.knightBack, 1.92, 458 / 768);
  const side = makeBillboard(maps.knightSide, 1.92, 520 / 768);
  side.visible = false;
  g.add(back);
  g.add(side);
  g.add(makeShadowBlob(0.55, 0.7));
  g.userData.back = back;
  g.userData.side = side;
  g.userData.sprite = back;
  g.userData.spriteMode = "knight";
  return g;
}

function makeDragonFlight() {
  const g = new THREE.Group();
  const spr = makeBillboard(maps.dragonFlight, 3.55, 960 / 647);
  g.add(spr);
  g.userData.sprite = spr;
  g.userData.spriteMode = "dragon";
  const fire = new THREE.PointLight(0xff8a30, 1.8, 16, 2);
  fire.position.set(0.4, 1.4, 0.6);
  fire.userData.flicker = true;
  g.add(fire);
  return g;
}

const mats = {
  stone: new THREE.MeshStandardMaterial({ map: maps.stone, bumpMap: maps.stoneB, bumpScale: 0.18, color: 0xcbb89a, roughness: 0.86, metalness: 0.05 }),
  darkStone: new THREE.MeshStandardMaterial({ map: maps.stone, bumpMap: maps.stoneB, bumpScale: 0.22, color: 0x6a5a4a, roughness: 0.9, metalness: 0.06 }),
  cobble: new THREE.MeshStandardMaterial({ map: maps.cobble, bumpMap: maps.cobbleB, bumpScale: 0.28, roughness: 0.92, metalness: 0.04 }),
  masonry: new THREE.MeshStandardMaterial({ map: maps.masonry, bumpMap: maps.masonryB, bumpScale: 0.24, roughness: 0.88, metalness: 0.05 }),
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
  cloud: new THREE.MeshStandardMaterial({ map: maps.cloud, color: 0xfff1dc, roughness: 1, transparent: true, opacity: 0.62, depthWrite: false }),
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
      vec3 zen = mix(vec3(0.18,0.16,0.42), vec3(0.22,0.06,0.08), uStorm);
      vec3 mid = mix(vec3(0.86,0.42,0.18), vec3(0.55,0.16,0.08), uStorm);
      vec3 hor = mix(vec3(1.0,0.72,0.32), vec3(0.85,0.28,0.08), uStorm);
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
  return m;
}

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
    const jag = fbm(nx * 7.5, nz * 7.5) * 0.35;
    const edge = 1 - Math.pow(Math.abs(x) / (w * 0.5), 1.6);
    const y = (ridge + jag) * h * Math.max(0.15, edge);
    pos.setY(i, y);
    const rock = 0.28 + ridge * 0.35;
    colors.push(rock + 0.08, rock * 0.82, rock * 0.68);
  }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.04, flatShading: true });
  return mesh(geo, mat);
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
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size: lowQ ? 0.16 : 0.11, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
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
  const beam = mesh(new THREE.ConeGeometry(3.2, 30, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xff8a28, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }), false);
  g.add(beam); g.userData.beam = beam;
  const zone = mesh(new THREE.CircleGeometry(3.4, 24), new THREE.MeshBasicMaterial({ color: 0xff7a18, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending }), false);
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

function makePortal() {
  const g = new THREE.Group();
  const left = box(1.7, 11.2, 1.9, tiledMaterial(mats.stone, 1.4, 4.2)); left.position.set(-3.5, 5.6, 0); g.add(left);
  const right = box(1.7, 11.2, 1.9, tiledMaterial(mats.stone, 1.4, 4.2)); right.position.set(3.5, 5.6, 0); g.add(right);
  const arch = mesh(new THREE.TorusGeometry(3.5, 0.85, 10, 24, Math.PI), tiledMaterial(mats.stone, 3, 1.2));
  arch.position.set(0, 11.1, 0); g.add(arch);
  const crown = box(2.2, 1.4, 1.6, tiledMaterial(mats.stone, 1.6, 1.1)); crown.position.set(0, 14.6, 0); g.add(crown);
  for (let i = 0; i < 8; i++) {
    const rune = box(0.28, 0.55, 0.08, mats.gold);
    rune.position.set(i < 4 ? -3.5 : 3.5, 2.2 + (i % 4) * 2.1, 1.0); g.add(rune);
  }
  const vortex = mesh(new THREE.CircleGeometry(3.15, 32), new THREE.MeshBasicMaterial({ color: 0xffc14a, transparent: true, opacity: 0.88, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending }), false);
  vortex.position.set(0, 6.4, 0.12); g.add(vortex); g.userData.glow = vortex;
  const swirl = mesh(new THREE.RingGeometry(0.6, 2.8, 32), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.55, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending }), false);
  swirl.position.set(0, 6.4, 0.18); g.add(swirl); g.userData.swirl = swirl;
  const light = new THREE.PointLight(0xffd27a, 6.2, 52, 1.3); light.position.set(0, 6.4, 2.2); g.add(light);
  const bolt = mesh(new THREE.PlaneGeometry(0.12, 8), new THREE.MeshBasicMaterial({ color: 0xfff4c8, transparent: true, opacity: 0, side: THREE.DoubleSide, fog: false }), false);
  bolt.position.set(1.2, 8, 0.4); g.add(bolt); g.userData.bolt = bolt;
  return g;
}

function makeCastle(x, z, s = 1) {
  const g = new THREE.Group();
  const keep = box(4.2 * s, 7.2 * s, 4.2 * s, tiledMaterial(mats.darkStone, 2.2 * s, 3.4 * s)); keep.position.y = 3.6 * s; g.add(keep);
  for (const [ox, oz] of [[-2.3, -2.3], [2.3, -2.3], [-2.3, 2.3], [2.3, 2.3]]) {
    const t = cyl(0.72 * s, 0.88 * s, 9.2 * s, tiledMaterial(mats.stone, 2.2, 3.6 * s), 10); t.position.set(ox * s, 4.6 * s, oz * s); g.add(t);
    const cap = cyl(0.15 * s, 1.05 * s, 1.8 * s, tiledMaterial(mats.darkStone, 1.4, 1.2), 8); cap.position.set(ox * s, 10.1 * s, oz * s); g.add(cap);
    const win = box(0.28 * s, 0.5 * s, 0.08 * s, mats.window); win.position.set(ox * s, 5.4 * s, oz * s + 0.9 * s); g.add(win);
  }
  const gate = box(1.2 * s, 2.2 * s, 0.2 * s, tiledMaterial(mats.darkStone, 1.1, 1.6)); gate.position.set(0, 1.1 * s, 2.15 * s); g.add(gate);
  g.position.set(x, 0, z);
  return g;
}

function makePillar(x, z) {
  const g = new THREE.Group();
  const base = cyl(0.78, 0.86, 0.35, tiledMaterial(mats.stone, 1.6, 0.6), 12); base.position.y = 0.18; g.add(base);
  const col = cyl(0.5, 0.58, 4.3, tiledMaterial(mats.stone, 1.8, 2.4), 14); col.position.y = 2.3; g.add(col);
  const cap = box(1.45, 0.32, 1.45, tiledMaterial(mats.darkStone, 1.2, 1.2)); cap.position.y = 4.55; g.add(cap);
  g.position.set(x, 0, z); g.userData.cover = true;
  return g;
}
function makeArch(x, z, rot = 0) {
  const g = new THREE.Group();
  const l = cyl(0.32, 0.38, 4.1, tiledMaterial(mats.stone, 1.2, 2.2), 10); l.position.set(-1.5, 2.05, 0); g.add(l);
  const r = cyl(0.32, 0.38, 4.1, tiledMaterial(mats.stone, 1.2, 2.2), 10); r.position.set(1.5, 2.05, 0); g.add(r);
  const arch = mesh(new THREE.TorusGeometry(1.5, 0.28, 8, 16, Math.PI), tiledMaterial(mats.stone, 2.2, 0.8));
  arch.position.set(0, 4.1, 0); g.add(arch);
  g.position.set(x, 0, z); g.rotation.y = rot; g.userData.cover = true;
  return g;
}

function makeFlameCluster() {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const f = mesh(new THREE.ConeGeometry(0.28 + i * 0.05, 0.9 + i * 0.15, 7), mats.fire, false);
    f.position.set((i - 1.5) * 0.18, 0.45, (i % 2) * 0.1);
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
  const pillar = mesh(new THREE.CylinderGeometry(0.18, 0.42, 4.2, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }), false);
  pillar.position.y = 2.1; g.add(pillar);
  const sparks = makeEmbers(18, 1.4, 0xffe08a); sparks.position.y = 0.2; g.add(sparks);
  const light = new THREE.PointLight(0xffc040, 2.4, 11, 2); g.add(light);
  g.userData.spin = emblem; g.userData.halo = halo; g.userData.sparks = sparks; g.userData.glow = light;
  return g;
}

function clearWorld() {
  while (world.children.length) world.remove(world.children[0]);
}

const S = {
  mode: "title", phase: 0, hp: 3, runes: 0, boss: 8, hidden: false, tension: 0,
  x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, grounded: true, crouch: false,
  t: 0, hoofT: 0, inv: 0, banner: 0, shake: 0, fireCd: 0, slamT: 0, gazeA: 0,
  p1Len: TEST ? 78 : 168, progress: 0, won: false,
};

const keys = { l: 0, r: 0, u: 0, d: 0, jump: 0, fire: 0, hide: 0 };
const joy = { x: 0, y: 0, active: false };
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
  $("at-goal").textContent = S.phase === 1 ? "Reach the citadel gates" : S.phase === 2 ? "Collect 3 Dragon Eye runes" : S.phase === 3 ? "Strike the Titan's magma core" : "";
  $("at-hp").textContent = "♥".repeat(Math.max(0, S.hp)) + "♡".repeat(Math.max(0, 3 - S.hp));
  $("at-runes").textContent = S.phase === 2 ? (S.runes + "/3") : S.phase === 3 ? ("Titan " + Math.max(0, S.boss) + "/8") : Math.round(S.progress * 100) + "%";
  $("at-cover").hidden = S.phase !== 2;
  $("at-cover").textContent = S.phase === 2 ? (S.hidden ? "HIDDEN" : (S.tension > 0.35 ? "SPOTTED" : "EXPOSED")) : "";
  $("at-cover").className = "at-pill " + (S.hidden ? "ok" : S.tension > 0.35 ? "bad" : "");
  $("at-hud").classList.toggle("on", S.mode === "play");
  $("at-touch").classList.toggle("on", S.mode === "play");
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
  skyUniforms.uStorm.value = phase === 2 ? 1 : 0;
  if (phase === 2) {
    scene.background = new THREE.Color(0x3a100c);
    scene.fog = new THREE.FogExp2(0x4a1410, 0.012);
    sun.color.set(0xff6a32); sun.intensity = 1.15; hemi.color.set(0xff7a48); hemi.intensity = 0.72;
    fill.color.set(0xff4a18); fill.intensity = 2.4;
  } else if (phase === 3) {
    scene.background = new THREE.Color(0xc47840);
    scene.fog = new THREE.FogExp2(0xd8a070, 0.0062);
    sun.color.set(0xffd090); sun.intensity = 1.75; hemi.color.set(0xffd2a0); hemi.intensity = 0.82;
    fill.color.set(0xff7a28); fill.intensity = 1.7;
  } else {
    scene.background = new THREE.Color(0xd4a060);
    scene.fog = new THREE.FogExp2(0xd4a060, 0.0072);
    sun.color.set(0xffc078); sun.intensity = 1.85; hemi.color.set(0xffd2a0); hemi.intensity = 0.8;
    fill.color.set(0xff8a32); fill.intensity = 1.35;
  }
}

function addVista(phase) {
  const segs = lowQ ? 28 : 48;
  const left = makeRidge(70, 90, 22, 1.2, segs); left.position.set(-38, -2, -10); world.add(left);
  const right = makeRidge(74, 96, 26, 2.4, segs); right.position.set(40, -2, -16); world.add(right);
  const far = makeRidge(120, 50, 30, 3.1, segs); far.position.set(0, -4, -70); world.add(far);
  world.add(makeCloudSea(phase === 3 ? -10 : -1.5, 80, lowQ ? 8 : 14));
}

function flapWings(actor, t, amp, speed) {
  if (!actor) return;
  if (actor.userData.spriteMode === "dragon" && actor.userData.sprite) {
    const spr = actor.userData.sprite;
    const beat = Math.sin(t * speed);
    spr.scale.y = spr.userData.baseH * (1 + beat * amp * 0.18);
    spr.position.y = beat * 0.12;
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
  const ground = mesh(new THREE.CircleGeometry(90, 32), tiledMaterial(mats.cobble, 18, 18)); ground.rotation.x = -Math.PI / 2; world.add(ground);
  world.add(makeCastle(-16, -28, 1.15));
  world.add(makeCastle(18, -34, 1.35));
  const portal = makePortal(); portal.position.set(0, 0, -16); world.add(portal);
  const titan = spawnTitan(); titan.position.set(7.2, 0, -20); titan.rotation.y = 0.18; titan.scale.setScalar(0.92); world.add(titan);
  actors.titan = titan; actors.portal = portal;
  const horse = makeHorseRider(); horse.position.set(0, 0, 2.4); world.add(horse);
  actors.horse = horse; actors.anna = horse;
  embers = makeEmbers(lowQ ? 90 : 200, 50); world.add(embers);
  camera.position.set(3.6, 2.8, 8.6);
  camera.lookAt(0.2, 2.0, -5);
}

function buildP1() {
  clearWorld(); buildSky(1); addVista(1); addBackdrop(1);
  const road = box(10.4, 0.45, S.p1Len + 34, tiledMaterial(mats.cobble, 3.4, (S.p1Len + 34) / 3.2)); road.position.set(0, -0.22, S.p1Len * 0.45); world.add(road);
  const verge = box(28, 0.2, S.p1Len + 40, tiledMaterial(mats.cobble, 8, (S.p1Len + 40) / 3.4)); verge.position.set(0, -0.38, S.p1Len * 0.45); world.add(verge);
  for (let z = 0; z < S.p1Len + 12; z += 5.5) {
    const railL = box(0.38, 1.15, 5.1, tiledMaterial(mats.stone, 1.2, 2.4)); railL.position.set(-5.2, 0.5, z); world.add(railL);
    const railR = box(0.38, 1.15, 5.1, tiledMaterial(mats.stone, 1.2, 2.4)); railR.position.set(5.2, 0.5, z); world.add(railR);
  }
  for (let z = 12; z < S.p1Len; z += 28) {
    const wallL = box(1.4, 7.2, 10, tiledMaterial(mats.darkStone, 2.2, 3.4)); wallL.position.set(-12.5, 3.4, z); world.add(wallL);
    const wallR = box(1.4, 6.4, 9, tiledMaterial(mats.darkStone, 2.0, 3.1)); wallR.position.set(13.2, 3.0, z + 8); world.add(wallR);
  }
  world.add(makeCastle(-15, S.p1Len - 6, 1.25));
  world.add(makeCastle(16, S.p1Len - 2, 1.45));
  const portal = makePortal(); portal.position.set(0, 0, S.p1Len + 7); world.add(portal); actors.portal = portal;
  const titan = spawnTitan(); titan.position.set(-10.2, 0.6, S.p1Len + 16); titan.rotation.y = Math.PI * 0.92; titan.scale.setScalar(1.28); world.add(titan); actors.titan = titan;
  const horse = makeHorseRider(); world.add(horse); actors.horse = horse; actors.anna = horse;
  obstacles = [];
  const gaps = TEST ? [18, 36, 54] : [28, 52, 78, 104, 128, 148];
  gaps.forEach((z, i) => {
    const fiss = box(3.2, 0.18, 1.6, mats.magma); fiss.position.set((i % 2 ? 1.4 : -1.4), 0.06, z); world.add(fiss);
    obstacles.push({ type: "fissure", x: fiss.position.x, z, w: 1.7, mesh: fiss, hit: false });
    const deb = box(1.05, 0.7, 1.05, tiledMaterial(mats.darkStone, 1.1, 1.1)); deb.position.set(i % 2 ? -2.2 : 2.2, 6, z + 8); world.add(deb);
    obstacles.push({ type: "debris", x: deb.position.x, z: z + 8, y: 6, mesh: deb, hit: false, fall: 0 });
    const shock = mesh(new THREE.TorusGeometry(1.4, 0.12, 8, 22), mats.magma); shock.rotation.x = Math.PI / 2; shock.position.set(0, 0.22, z + 14); world.add(shock);
    obstacles.push({ type: "shock", x: 0, z: z + 14, r: 1.4, mesh: shock, hit: false });
  });
  embers = makeEmbers(lowQ ? 100 : 220, 42); world.add(embers);
  S.x = 0; S.y = 0; S.z = 2; S.vx = 0; S.vy = 0; S.grounded = true; S.progress = 0;
}

function buildP2() {
  clearWorld(); buildSky(2); addBackdrop(2);
  const floor = box(38, 0.42, 44, tiledMaterial(mats.cobble, 10, 12)); floor.position.set(0, -0.2, 4); world.add(floor);
  for (let i = 0; i < 6; i++) world.add(makeBuilding(-14.5, -8 + i * 6, 5.2, 6.2 + (i % 3), 4.2));
  for (let i = 0; i < 6; i++) world.add(makeBuilding(14.5, -6 + i * 6, 5.2, 5.4 + (i % 2) * 2, 4.2));
  covers = [];
  [[-4, 2], [4, 4], [-3, 10], [5, 12], [0, 7], [-6, 14], [6, 16]].forEach(([x, z], i) => {
    world.add(i % 2 ? makeArch(x, z, 0.15) : makePillar(x, z));
    covers.push({ x, z, r: 1.35 });
  });
  const titan = spawnTitan(); titan.position.set(0, 0, -12); titan.scale.setScalar(1.38); world.add(titan); actors.titan = titan;
  world.add(titan.userData.zone);
  const anna = makeKnightSprite(); world.add(anna); actors.anna = anna;
  runes = [];
  [[-7, 6], [7, 11], [0, 17]].forEach(([x, z]) => {
    const r = makeRune(); r.position.set(x, 1.15, z); world.add(r); runes.push({ x, z, mesh: r, got: false });
  });
  embers = makeEmbers(lowQ ? 140 : 280, 38, 0xff6a22); world.add(embers);
  S.x = 0; S.y = 0; S.z = 18; S.vx = 0; S.vz = 0; S.runes = 0; S.hidden = false; S.tension = 0; S.gazeA = 0; S.slamT = 0; S.crouch = false;
}

function buildP3() {
  clearWorld(); buildSky(3); addVista(3); addBackdrop(3);
  world.add(makeCastle(-18, -40, 1.35));
  world.add(makeCastle(20, -46, 1.55));
  const portal = makePortal(); portal.position.set(0, -1, -36); world.add(portal); actors.portal = portal;
  const titan = spawnTitan(); titan.position.set(0, -0.45, -18); titan.scale.setScalar(1.38); world.add(titan); actors.titan = titan;
  const dragon = makeDragonFlight(); world.add(dragon); actors.dragon = dragon;
  actors.anna = dragon;
  meteors = []; shots = [];
  embers = makeEmbers(lowQ ? 80 : 180, 64, 0xffb050); world.add(embers);
  S.x = 0; S.y = 11.2; S.z = 16; S.vx = 0; S.vy = 0; S.vz = 0; S.boss = TEST ? 4 : 8; S.fireCd = 0;
}

function startPhase(n) {
  S.phase = n; S.hp = 3; S.inv = 1.6; S.mode = "banner";
  ["at-menu", "at-pause-card", "at-win", "at-fail"].forEach((k) => { $(k).hidden = true; });
  if (n === 1) { buildP1(); banner("Phase 1", "Horseback Chase — Arrival at the Burning Citadel"); }
  if (n === 2) { buildP2(); banner("Phase 2", "Stealth & Escape — hide from the Titan's gaze"); }
  if (n === 3) { buildP3(); banner("Phase 3", "Dragon Flight — strike the magma core"); }
  Snd.roar(); setHud();
}
function finishPhase() {
  if (S.phase === 1) startPhase(2);
  else if (S.phase === 2) startPhase(3);
  else winGame();
}
function winGame() {
  S.mode = "win"; S.won = true; Snd.win();
  save.best = Math.max(save.best || 0, 1); persist();
  showCard("at-win"); setHud();
  toast("The Dragon Gate is sealed.");
}
function startGame() {
  Snd.init();
  S.won = false; showCard("");
  $("at-menu").hidden = true;
  startPhase(SHOT === "2" ? 2 : SHOT === "3" ? 3 : 1);
}

function axis() {
  let x = (keys.r - keys.l) + joy.x;
  let y = (keys.u - keys.d) - joy.y;
  if (AUTO && S.mode === "play") {
    if (S.phase === 1) {
      x = clamp(-S.x * 0.6, -1, 1);
      const near = obstacles.find((o) => !o.hit && o.z - S.z < 7 && o.z - S.z > 0.4);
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
  if (zone) { zone.position.set(gx, 0.07, gz); zone.material.opacity = 0.22 + S.tension * 0.25; }
}

function updateP1(dt) {
  const a = axis();
  S.vx = lerp(S.vx, a.x * 7.5, damp(10, dt));
  S.x = clamp(S.x + S.vx * dt, -4.2, 4.2);
  if (SHOT !== "1") S.z += (TEST ? 11 : 8.4) * dt;
  if ((keys.jump || a.y > 0.6) && S.grounded) { S.vy = 7.4; S.grounded = false; Snd.jump(); keys.jump = 0; }
  S.vy -= 18 * dt; S.y += S.vy * dt;
  if (S.y <= 0) { S.y = 0; S.vy = 0; S.grounded = true; }
  S.hoofT += dt;
  if (S.grounded && S.hoofT > 0.28) { S.hoofT = 0; Snd.hoof(); }
  obstacles.forEach((o) => {
    if (o.type === "debris") {
      o.fall += dt;
      if (o.fall > 0.8) { o.y = Math.max(0.4, o.y - 9 * dt); o.mesh.position.y = o.y; }
    }
    if (o.type === "shock") { o.r += dt * 2.4; o.mesh.scale.setScalar(o.r / 1.4); }
    if (o.hit) return;
    if (Math.abs(S.z - o.z) > 1.3) return;
    if (o.type === "fissure" && Math.abs(S.x - o.x) < o.w && S.y < 0.85) { o.hit = true; hurt(); }
    if (o.type === "debris" && Math.hypot(S.x - o.x, S.z - o.z) < 1.2 && S.y < o.y + 0.6) { o.hit = true; hurt(); }
    if (o.type === "shock" && S.y < 0.7) { o.hit = true; hurt(); }
  });
  if (actors.titan) {
    const rise = clamp((S.z - S.p1Len * 0.45) / (S.p1Len * 0.4), 0, 1);
    actors.titan.position.y = -0.4 + rise * 0.4;
    flapWings(actors.titan, S.t, 0.18, 1.4);
  }
  const gallop = Math.sin(S.t * 12);
  actors.horse.position.set(S.x, S.y + Math.abs(gallop) * 0.08, S.z);
  actors.horse.rotation.z = -S.vx * 0.045;
  actors.horse.rotation.x = gallop * 0.03;
  if (actors.horse.userData.sprite) {
    const spr = actors.horse.userData.sprite;
    spr.scale.set(spr.userData.baseW * (1 + Math.abs(S.vx) * 0.02), spr.userData.baseH * (1 + gallop * 0.025), 1);
  }
  S.progress = clamp(S.z / S.p1Len, 0, 1);
  camera.position.lerp(new THREE.Vector3(S.x * 0.4, 2.65 + S.y, S.z - 5.8), damp(6, dt));
  camera.lookAt(S.x * 0.2, 1.75 + S.y, S.z + 10);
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
  if (facing && !S.hidden) S.tension = clamp(S.tension + dt * 0.38, 0, 1);
  else S.tension = clamp(S.tension - dt * 0.7, 0, 1);
  const rest = titan.userData.handRest;
  if (S.tension > 0.92) { S.slamT = 0.55; S.tension = 0.2; Snd.stomp(); hurt(); }
  if (S.slamT > 0) {
    S.slamT -= dt;
    const k = Math.sin((0.55 - S.slamT) / 0.55 * Math.PI);
    titan.userData.handR.position.set(rest.x, rest.y - k * 3.4, rest.z + k * 8);
  } else titan.userData.handR.position.set(rest.x, rest.y, rest.z);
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
  const bob = S.crouch ? 0 : Math.abs(Math.sin(S.t * 10)) * 0.07 * Math.min(1, stride * 0.35);
  actors.anna.position.set(S.x, (S.crouch ? -0.28 : 0) + bob, S.z);
  actors.anna.rotation.z = S.crouch ? 0.08 : Math.sin(S.t * 10) * 0.035 * Math.min(1, stride * 0.4);
  if (actors.anna.userData.spriteMode === "knight") {
    const sideMove = Math.abs(S.vx) > Math.abs(S.vz) + 0.35;
    actors.anna.userData.back.visible = !sideMove;
    actors.anna.userData.side.visible = sideMove;
    const crouchScale = S.crouch ? 0.82 : 1;
    const back = actors.anna.userData.back;
    const side = actors.anna.userData.side;
    back.scale.set(back.userData.baseW, back.userData.baseH * crouchScale, 1);
    side.scale.set((S.vx < 0 ? -1 : 1) * side.userData.baseW, side.userData.baseH * crouchScale, 1);
    actors.anna.userData.sprite = sideMove ? side : back;
  }
  camera.position.lerp(new THREE.Vector3(S.x + 0.8, 3.25, S.z + 6.5), damp(5, dt));
  camera.lookAt(S.x * 0.18, 3.15, S.z - 9.2);
  fill.position.set(S.x, 4, S.z);
  if (S.runes >= 3) { Snd.roar(); finishPhase(); }
}

function spawnMeteor() {
  const m = sph(0.55 + Math.random() * 0.4, mats.magma, 8);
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
  dragon.rotation.z = -S.vx * 0.06;
  dragon.rotation.x = S.vy * 0.04;
  flapWings(dragon, S.t, 0.42, 8);
  if (dragon.userData.sprite) {
    dragon.userData.sprite.rotation.z = Math.sin(S.t * 8) * 0.04 - S.vx * 0.03;
  }
  S.fireCd -= dt;
  if ((keys.fire || AUTO) && S.fireCd <= 0) {
    S.fireCd = TEST ? 0.18 : 0.32;
    const bolt = sph(0.22, mats.eye, 8); bolt.position.set(S.x, S.y + 0.4, S.z - 1.4); world.add(bolt);
    shots.push({ mesh: bolt, vz: -28 });
    Snd.fireball(); keys.fire = 0;
  }
  if (Math.random() < dt * (TEST ? 1.1 : 1.6)) spawnMeteor();
  meteors.forEach((m) => {
    m.mesh.position.x += m.vx * dt; m.mesh.position.y += m.vy * dt; m.mesh.position.z += m.vz * dt;
    if (m.mesh.position.distanceTo(dragon.position) < 1.3) { m.mesh.visible = false; m.dead = true; hurt(); }
    if (m.mesh.position.y < -10) m.dead = true;
  });
  meteors = meteors.filter((m) => { if (m.dead) { world.remove(m.mesh); return false; } return true; });
  const chest = actors.titan.userData.chest;
  const chestW = new THREE.Vector3(); chest.getWorldPosition(chestW);
  shots.forEach((b) => {
    b.mesh.position.z += b.vz * dt;
    if (b.mesh.position.distanceTo(chestW) < 3.4) {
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
  camera.position.lerp(new THREE.Vector3(S.x + 1.7, S.y + 2.4, S.z + 7.2), damp(5, dt));
  camera.lookAt(actors.titan.position.x * 0.3, 8.8, actors.titan.position.z);
  if (S.boss <= 0) winGame();
}

function updateTitle(dt) {
  S.t += dt;
  if (actors.horse) {
    actors.horse.position.y = Math.abs(Math.sin(S.t * 6)) * 0.04;
    if (actors.horse.userData.sprite) actors.horse.userData.sprite.rotation.z = Math.sin(S.t * 1.6) * 0.03;
  }
  flapWings(actors.titan, S.t, 0.12, 1.1);
  camera.position.x = 3.6 + Math.sin(S.t * 0.18) * 0.7;
  camera.position.y = 2.8 + Math.sin(S.t * 0.22) * 0.16;
  camera.lookAt(0.2, 2.1, -6);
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
      o.scale.set(k, 0.8 + Math.sin(S.t * 13 + o.userData.phase) * 0.28, k);
    }
    if (o.userData.smoke) {
      o.position.y += dt * 0.35;
      o.material.opacity = 0.18 + Math.sin(S.t + o.position.x) * 0.06;
      if (o.position.y > 12) o.position.y = 7;
    }
    if (o.userData.flicker && !o.userData.lava) o.intensity = 1.3 + Math.sin(S.t * 14 + o.position.x) * 0.45;
    if (o.userData.billboard) faceCamera(o);
    if (o.userData.mistSheet) o.material.opacity = (S.phase === 2 ? 0.26 : 0.2) + Math.sin(S.t * 0.6) * 0.04;
  });
  if (actors.titan && actors.titan.userData.mixer) actors.titan.userData.mixer.update(dt);
  tickTitan(actors.titan);
  if (actors.portal) {
    const p = actors.portal;
    if (p.userData.swirl) p.userData.swirl.rotation.z += dt * 1.4;
    if (p.userData.glow) p.userData.glow.material.opacity = 0.7 + Math.sin(S.t * 3) * 0.18;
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
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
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
  $("at-again").addEventListener("click", startGame);
  $("at-retry").addEventListener("click", startGame);
  $("at-resume").addEventListener("click", togglePause);
  $("at-pause").addEventListener("click", togglePause);
  $("at-mute").addEventListener("click", () => { Snd.init(); Snd.setMute(!save.mute); });
  $("at-fs").addEventListener("click", () => {
    if (!document.fullscreenElement) stage.requestFullscreen?.(); else document.exitFullscreen?.();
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
    await loadTitanModel();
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
    getState: () => ({ mode: S.mode, phase: S.phase, hp: S.hp, runes: S.runes, boss: S.boss, x: S.x, y: S.y, z: S.z, hidden: S.hidden, won: S.won, progress: S.progress }),
    start: startGame,
    skipPhase: finishPhase,
    win: winGame,
  };
  if (SHOT === "title") { /* stay on title */ }
  else if (SHOT === "1" || SHOT === "2" || SHOT === "3") {
    startGame(); S.mode = "play"; $("at-banner").hidden = true;
    if (SHOT === "1") { S.z = S.p1Len * 0.9; S.progress = 0.9; S.inv = 8; }
    setHud();
  }
  else if (SHOT === "win") { startGame(); winGame(); }
  requestAnimationFrame(frame);
}
boot();
