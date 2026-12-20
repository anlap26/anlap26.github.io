// Anna: Shadow of the Titan (plibli.com/play/anna-titan/)
// Source: scripts/anna-titan/game.js
// Bundle: games/play/anna-titan/anna-titan.js (esbuild + three)
// Procedural 3D scene, characters, and Web Audio. No CDN.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

const SAVE_KEY = "plibli-anna-titan-v1";
const SHARE = "https://plibli.com/play/anna-titan/";
const $ = (id) => document.getElementById(id);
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

const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowQ, alpha: false, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lowQ ? 1.25 : 1.75));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = !lowQ;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 420);
const world = new THREE.Group();
scene.add(world);

const hemi = new THREE.HemisphereLight(0xffd2a0, 0x2a140c, 0.72);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffc078, 1.55);
sun.position.set(-18, 28, 22);
sun.intensity = 1.85;
sun.castShadow = !lowQ;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.near = 2; sun.shadow.camera.far = 120;
sun.shadow.camera.left = -40; sun.shadow.camera.right = 40;
sun.shadow.camera.top = 40; sun.shadow.camera.bottom = -40;
scene.add(sun);
const fill = new THREE.PointLight(0xff6a22, 1.4, 48, 2);
fill.position.set(0, 6, 8);
scene.add(fill);

let composer = null, bloom = null;
if (!lowQ) {
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.42, 0.7, 0.82);
  composer.addPass(bloom);
}

const mats = {
  stone: new THREE.MeshStandardMaterial({ color: 0x8a7560, roughness: 0.86, metalness: 0.04 }),
  darkStone: new THREE.MeshStandardMaterial({ color: 0x4a3c32, roughness: 0.9, metalness: 0.05 }),
  cobble: new THREE.MeshStandardMaterial({ color: 0x6a5a4c, roughness: 0.92 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xd4a24a, roughness: 0.35, metalness: 0.55, emissive: 0x6a3a08, emissiveIntensity: 0.35 }),
  ivory: new THREE.MeshStandardMaterial({ color: 0xf0e2c4, roughness: 0.62 }),
  cloak: new THREE.MeshStandardMaterial({ color: 0xe8d7b0, roughness: 0.7, side: THREE.DoubleSide }),
  armor: new THREE.MeshStandardMaterial({ color: 0xb7c0c8, roughness: 0.32, metalness: 0.78 }),
  hair: new THREE.MeshStandardMaterial({ color: 0xffe9a0, roughness: 0.38, emissive: 0xc9a24a, emissiveIntensity: 0.28 }),
  skin: new THREE.MeshStandardMaterial({ color: 0xe8c2a4, roughness: 0.55 }),
  horse: new THREE.MeshStandardMaterial({ color: 0x141210, roughness: 0.55 }),
  mane: new THREE.MeshStandardMaterial({ color: 0x1c1612, roughness: 0.7 }),
  obsidian: new THREE.MeshStandardMaterial({ color: 0x1a1214, roughness: 0.38, metalness: 0.42 }),
  magma: new THREE.MeshStandardMaterial({ color: 0xff5a12, roughness: 0.35, emissive: 0xff3a00, emissiveIntensity: 1.6 }),
  dragon: new THREE.MeshStandardMaterial({ color: 0xb7ae98, roughness: 0.42, metalness: 0.28 }),
  eye: new THREE.MeshStandardMaterial({ color: 0xffd24a, emissive: 0xffc020, emissiveIntensity: 2.2, roughness: 0.2 }),
  fire: new THREE.MeshStandardMaterial({ color: 0xff7a18, emissive: 0xff4a00, emissiveIntensity: 1.8, transparent: true, opacity: 0.88 }),
  cloud: new THREE.MeshStandardMaterial({ color: 0xf2e6d4, roughness: 1, transparent: true, opacity: 0.55 }),
  rune: new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xffb020, emissiveIntensity: 1.8, roughness: 0.25, metalness: 0.4 }),
};

function mesh(geo, mat, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast && !lowQ; m.receiveShadow = !lowQ;
  return m;
}
function box(w, h, d, mat) { return mesh(new THREE.BoxGeometry(w, h, d), mat); }
function sph(r, mat, seg = 12) { return mesh(new THREE.SphereGeometry(r, seg, seg), mat); }
function cyl(rt, rb, h, mat, seg = 10) { return mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); }

function makeSky(top, bot) {
  const g = new THREE.SphereGeometry(280, 24, 16);
  const c = [];
  const pos = g.attributes.position;
  const ct = new THREE.Color(top), cb = new THREE.Color(bot);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 280;
    const col = cb.clone().lerp(ct, clamp(y * 0.7 + 0.45, 0, 1));
    c.push(col.r, col.g, col.b);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false }));
  m.frustumCulled = false;
  return m;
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
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size: lowQ ? 0.18 : 0.12, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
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

function makeAnna(armored) {
  const g = new THREE.Group();
  const torso = cyl(0.16, 0.2, 0.52, armored ? mats.armor : mats.ivory, 10); torso.position.y = 1.12; g.add(torso);
  const hips = cyl(0.18, 0.16, 0.22, armored ? mats.armor : mats.ivory, 8); hips.position.y = 0.82; g.add(hips);
  const head = sph(0.16, mats.skin, 12); head.position.y = 1.52; g.add(head);
  const hairCap = sph(0.19, mats.hair, 12); hairCap.position.set(0, 1.58, -0.02); hairCap.scale.set(1.12, 0.92, 1.15); g.add(hairCap);
  const braid = new THREE.Group(); braid.position.set(0.02, 1.46, -0.16);
  for (let i = 0; i < 9; i++) {
    const b = sph(0.07 - i * 0.004, mats.hair, 8);
    b.position.set(Math.sin(i * 0.45) * 0.04, -i * 0.085, -i * 0.02);
    braid.add(b);
  }
  const braid2 = braid.clone(); braid2.position.x = -0.08; g.add(braid2);
  g.add(braid); g.userData.braid = braid;
  if (armored) {
    const helm = sph(0.17, mats.armor, 10); helm.position.y = 1.56; helm.scale.y = 0.7; g.add(helm);
    const plume = box(0.06, 0.22, 0.18, mats.gold); plume.position.set(0, 1.74, -0.04); g.add(plume);
    const sword = box(0.05, 0.95, 0.02, mats.armor); sword.position.set(0.28, 1.05, 0.08); sword.rotation.z = -0.25; g.add(sword);
    const guard = box(0.18, 0.04, 0.04, mats.gold); guard.position.set(0.28, 0.62, 0.08); g.add(guard);
  } else {
    const cloak = mesh(new THREE.ConeGeometry(0.55, 1.2, 12, 1, true), mats.cloak);
    cloak.position.set(0, 0.92, -0.08); cloak.rotation.x = 0.18; g.add(cloak);
    const sash = box(0.42, 0.08, 0.22, mats.gold); sash.position.set(0, 0.9, 0.08); g.add(sash);
    g.userData.cloak = cloak;
  }
  const legL = cyl(0.055, 0.06, 0.55, armored ? mats.armor : mats.ivory, 6); legL.position.set(-0.08, 0.42, 0); g.add(legL);
  const legR = cyl(0.055, 0.06, 0.55, armored ? mats.armor : mats.ivory, 6); legR.position.set(0.08, 0.42, 0); g.add(legR);
  g.userData.legL = legL; g.userData.legR = legR;
  return g;
}

function makeHorse() {
  const g = new THREE.Group();
  const body = sph(0.48, mats.horse, 14); body.scale.set(0.72, 0.68, 1.35); body.position.y = 1.12; g.add(body);
  const chest = sph(0.32, mats.horse, 10); chest.position.set(0, 1.18, 0.42); g.add(chest);
  const neck = cyl(0.13, 0.18, 0.62, mats.horse, 8); neck.position.set(0, 1.48, 0.5); neck.rotation.x = 0.65; g.add(neck);
  const head = sph(0.18, mats.horse, 10); head.scale.set(0.72, 0.68, 1.25); head.position.set(0, 1.7, 0.86); g.add(head);
  const earL = cyl(0.02, 0.05, 0.16, mats.horse, 6); earL.position.set(-0.07, 1.88, 0.8); g.add(earL);
  const earR = cyl(0.02, 0.05, 0.16, mats.horse, 6); earR.position.set(0.07, 1.88, 0.8); g.add(earR);
  const mane = box(0.1, 0.5, 0.62, mats.mane); mane.position.set(0, 1.58, 0.32); g.add(mane);
  const legs = [];
  [[-0.18, 0.28], [0.18, 0.28], [-0.18, -0.32], [0.18, -0.32]].forEach(([x, z]) => {
    const leg = cyl(0.055, 0.06, 0.85, mats.horse, 6); leg.position.set(x, 0.42, z); g.add(leg); legs.push(leg);
  });
  g.userData.legs = legs;
  const tail = cyl(0.04, 0.02, 0.55, mats.mane, 6); tail.position.set(0, 1.05, -0.62); tail.rotation.x = 0.8; g.add(tail);
  return g;
}

function makeTitan() {
  const g = new THREE.Group();
  const torso = box(4.2, 6.4, 2.6, mats.obsidian); torso.position.y = 8.2; g.add(torso);
  const chest = box(1.6, 2.2, 0.35, mats.magma); chest.position.set(0, 8.6, 1.35); g.add(chest);
  g.userData.chest = chest;
  for (let i = 0; i < 5; i++) {
    const crack = box(0.18, 1.4 + (i % 2) * 0.6, 0.12, mats.magma);
    crack.position.set(-1.4 + i * 0.7, 8.1, 1.32); crack.rotation.z = (i - 2) * 0.12; g.add(crack);
  }
  const head = box(2.2, 2.1, 2.0, mats.obsidian); head.position.y = 12.4; g.add(head);
  const hornL = cyl(0.12, 0.38, 2.4, mats.obsidian, 7); hornL.position.set(-1.1, 13.8, 0.1); hornL.rotation.z = 0.45; g.add(hornL);
  const hornR = cyl(0.12, 0.38, 2.4, mats.obsidian, 7); hornR.position.set(1.1, 13.8, 0.1); hornR.rotation.z = -0.45; g.add(hornR);
  const eyeL = sph(0.22, mats.magma, 8); eyeL.position.set(-0.45, 12.55, 1.0); g.add(eyeL);
  const eyeR = sph(0.22, mats.magma, 8); eyeR.position.set(0.45, 12.55, 1.0); g.add(eyeR);
  const jaw = box(1.6, 0.45, 1.2, mats.obsidian); jaw.position.set(0, 11.3, 0.7); g.add(jaw);
  const armL = box(1.1, 5.2, 1.1, mats.obsidian); armL.position.set(-3.1, 8.0, 0.2); g.add(armL);
  const armR = box(1.1, 5.2, 1.1, mats.obsidian); armR.position.set(3.1, 8.0, 0.2); g.add(armR);
  g.userData.armL = armL; g.userData.armR = armR;
  const handL = box(1.8, 0.7, 2.2, mats.obsidian); handL.position.set(-3.1, 5.1, 0.8); g.add(handL);
  const handR = box(1.8, 0.7, 2.2, mats.obsidian); handR.position.set(3.1, 5.1, 0.8); g.add(handR);
  g.userData.handL = handL; g.userData.handR = handR;
  for (let i = 0; i < 4; i++) {
    const c = box(0.18, 0.7, 0.18, mats.obsidian); c.position.set(-3.7 + i * 0.4, 4.7, 1.8); g.add(c);
    const c2 = box(0.18, 0.7, 0.18, mats.obsidian); c2.position.set(2.5 + i * 0.4, 4.7, 1.8); g.add(c2);
  }
  const legL = box(1.4, 5.2, 1.5, mats.obsidian); legL.position.set(-1.2, 2.6, 0); g.add(legL);
  const legR = box(1.4, 5.2, 1.5, mats.obsidian); legR.position.set(1.2, 2.6, 0); g.add(legR);
  const wingL = box(6.8, 0.22, 3.4, mats.obsidian); wingL.position.set(-5.2, 10.4, -1.1); wingL.rotation.set(0.25, 0.15, 0.35); g.add(wingL);
  const wingR = box(6.8, 0.22, 3.4, mats.obsidian); wingR.position.set(5.2, 10.4, -1.1); wingR.rotation.set(0.25, -0.15, -0.35); g.add(wingR);
  g.userData.wingL = wingL; g.userData.wingR = wingR;
  const gaze = new THREE.SpotLight(0xff7a18, 0, 70, 0.28, 0.45, 1.2);
  gaze.position.set(0, 12.4, 1.2); g.add(gaze);
  const gazeT = new THREE.Object3D(); g.add(gazeT); gaze.target = gazeT;
  g.userData.gaze = gaze; g.userData.gazeT = gazeT;
  const beam = mesh(new THREE.ConeGeometry(2.4, 28, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xff7a18, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }), false);
  beam.rotation.x = Math.PI / 2; beam.position.set(0, 12.2, 14); g.add(beam); g.userData.beam = beam;
  return g;
}

function makeDragon() {
  const g = new THREE.Group();
  const body = sph(0.85, mats.dragon, 14); body.scale.set(0.9, 0.75, 1.7); g.add(body);
  const neck = cyl(0.2, 0.32, 1.05, mats.dragon, 8); neck.position.set(0, 0.4, 1.1); neck.rotation.x = 0.8; g.add(neck);
  const head = sph(0.34, mats.dragon, 10); head.scale.set(0.85, 0.72, 1.25); head.position.set(0, 0.82, 1.7); g.add(head);
  const eyeL = sph(0.09, mats.eye, 8); eyeL.position.set(-0.14, 0.92, 1.9); g.add(eyeL);
  const eyeR = sph(0.09, mats.eye, 8); eyeR.position.set(0.14, 0.92, 1.9); g.add(eyeR);
  const wingL = box(3.6, 0.1, 1.7, mats.dragon); wingL.position.set(-2.0, 0.25, -0.1); wingL.rotation.z = 0.18; g.add(wingL);
  const wingR = box(3.6, 0.1, 1.7, mats.dragon); wingR.position.set(2.0, 0.25, -0.1); wingR.rotation.z = -0.18; g.add(wingR);
  const hornL = cyl(0.03, 0.07, 0.45, mats.gold, 6); hornL.position.set(-0.12, 1.12, 1.55); hornL.rotation.x = -0.4; g.add(hornL);
  const hornR = cyl(0.03, 0.07, 0.45, mats.gold, 6); hornR.position.set(0.12, 1.12, 1.55); hornR.rotation.x = -0.4; g.add(hornR);
  g.userData.wingL = wingL; g.userData.wingR = wingR;
  const tail = cyl(0.08, 0.22, 2.2, mats.dragon, 7); tail.position.set(0, 0, -1.6); tail.rotation.x = 1.3; g.add(tail);
  return g;
}

function makePortal() {
  const g = new THREE.Group();
  const left = box(1.6, 12, 1.8, mats.gold); left.position.set(-3.4, 6, 0); g.add(left);
  const right = box(1.6, 12, 1.8, mats.gold); right.position.set(3.4, 6, 0); g.add(right);
  const top = box(8.4, 1.8, 1.8, mats.gold); top.position.set(0, 12.4, 0); g.add(top);
  const glow = mesh(new THREE.PlaneGeometry(5.2, 10.4), new THREE.MeshBasicMaterial({ color: 0xffc14a, transparent: true, opacity: 0.95, side: THREE.DoubleSide, fog: false }), false);
  glow.position.set(0, 6.2, 0.1); g.add(glow); g.userData.glow = glow;
  const light = new THREE.PointLight(0xffd27a, 5.5, 48, 1.4); light.position.set(0, 6, 2); g.add(light);
  return g;
}

function makeCastle(x, z, s = 1) {
  const g = new THREE.Group();
  const keep = box(4 * s, 7 * s, 4 * s, mats.darkStone); keep.position.y = 3.5 * s; g.add(keep);
  for (const [ox, oz] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]]) {
    const t = cyl(0.7 * s, 0.85 * s, 9 * s, mats.stone, 8); t.position.set(ox * s, 4.5 * s, oz * s); g.add(t);
    const cap = mesh(new THREE.ConeGeometry(1.05 * s, 1.6 * s, 8), mats.darkStone); cap.position.set(ox * s, 9.6 * s, oz * s); g.add(cap);
  }
  g.position.set(x, 0, z);
  return g;
}

function makeMountain(x, z, h, r) {
  const m = mesh(new THREE.ConeGeometry(r, h, 7), mats.darkStone);
  m.position.set(x, h * 0.35, z);
  return m;
}

function makePillar(x, z) {
  const g = new THREE.Group();
  const col = cyl(0.55, 0.62, 4.4, mats.stone, 10); col.position.y = 2.2; g.add(col);
  const cap = box(1.5, 0.28, 1.5, mats.darkStone); cap.position.y = 4.5; g.add(cap);
  g.position.set(x, 0, z);
  g.userData.cover = true;
  return g;
}

function makeArch(x, z, rot = 0) {
  const g = new THREE.Group();
  const l = box(0.7, 4.2, 0.7, mats.stone); l.position.set(-1.5, 2.1, 0); g.add(l);
  const r = box(0.7, 4.2, 0.7, mats.stone); r.position.set(1.5, 2.1, 0); g.add(r);
  const top = box(3.8, 0.7, 0.8, mats.darkStone); top.position.set(0, 4.4, 0); g.add(top);
  g.position.set(x, 0, z); g.rotation.y = rot;
  g.userData.cover = true;
  return g;
}

function makeBuilding(x, z, w, h, d) {
  const g = new THREE.Group();
  const b = box(w, h, d, mats.darkStone); b.position.y = h / 2; g.add(b);
  const flame = sph(0.55, mats.fire, 8); flame.position.set(0, h + 0.2, 0); g.add(flame);
  const light = new THREE.PointLight(0xff6a18, 1.1, 12, 2); light.position.set(0, h, 0); g.add(light);
  g.position.set(x, 0, z);
  return g;
}

function makeRune() {
  const g = new THREE.Group();
  const disc = cyl(0.42, 0.42, 0.08, mats.rune, 16); disc.rotation.x = Math.PI / 2; g.add(disc);
  const eye = sph(0.16, mats.eye, 10); g.add(eye);
  const light = new THREE.PointLight(0xffc040, 1.4, 8, 2); g.add(light);
  g.userData.spin = disc;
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
    if (S.hp <= 0) {
    S.mode = "fail"; showCard("at-fail"); $("at-banner").hidden = true; setHud();
  } else setHud();
}

function buildSky(phase) {
  if (phase === 2) {
    scene.background = new THREE.Color(0x2a1810);
    scene.fog = new THREE.FogExp2(0x3a2014, 0.016);
    world.add(makeSky(0x4a2818, 0x1a0c08));
    sun.color.set(0xff8a40); sun.intensity = 1.15; hemi.intensity = 0.62;
  } else if (phase === 3) {
    scene.background = new THREE.Color(0xe0a060);
    scene.fog = new THREE.FogExp2(0xd8a070, 0.006);
    world.add(makeSky(0xf0c080, 0xc47840));
    sun.color.set(0xffd090); sun.intensity = 1.6; hemi.intensity = 0.75;
  } else {
    scene.background = new THREE.Color(0xd49258);
    scene.fog = new THREE.FogExp2(0xc88850, 0.007);
    world.add(makeSky(0xf0c090, 0xc07040));
    sun.color.set(0xffc078); sun.intensity = 1.55; hemi.intensity = 0.72;
  }
}

function buildTitle() {
  clearWorld(); buildSky(1);
  const ground = mesh(new THREE.CircleGeometry(80, 24), mats.stone); ground.rotation.x = -Math.PI / 2; world.add(ground);
  world.add(makeMountain(-28, -40, 28, 16));
  world.add(makeMountain(32, -48, 34, 18));
  world.add(makeCastle(-16, -36, 1.1));
  world.add(makeCastle(18, -42, 1.3));
  const portal = makePortal(); portal.position.set(0, 0, -18); world.add(portal);
  const titan = makeTitan(); titan.position.set(8, 0, -22); titan.scale.setScalar(0.72); world.add(titan);
  actors.titan = titan; actors.portal = portal;
  const horse = makeHorse(); horse.position.set(0, 0, 2.2); world.add(horse);
  const anna = makeAnna(false); anna.position.set(0, 1.22, 2.05); world.add(anna);
  actors.horse = horse; actors.anna = anna;
  embers = makeEmbers(lowQ ? 80 : 180, 50); world.add(embers);
  camera.position.set(3.4, 2.9, 8.8);
  camera.lookAt(0.2, 1.9, -5);
}

function buildP1() {
  clearWorld(); buildSky(1);
  const road = box(10, 0.4, S.p1Len + 30, mats.stone); road.position.set(0, -0.2, S.p1Len * 0.45); world.add(road);
  for (let z = 0; z < S.p1Len + 10; z += 6) {
    const railL = box(0.35, 1.1, 5.4, mats.darkStone); railL.position.set(-5.1, 0.45, z); world.add(railL);
    const railR = box(0.35, 1.1, 5.4, mats.darkStone); railR.position.set(5.1, 0.45, z); world.add(railR);
  }
  for (let i = 0; i < 8; i++) {
    world.add(makeMountain(-22 - (i % 3) * 6, i * 22 - 10, 18 + (i % 4) * 4, 12));
    world.add(makeMountain(24 + (i % 3) * 5, i * 20, 20 + (i % 3) * 5, 13));
  }
  world.add(makeCastle(-14, S.p1Len - 8, 1.2));
  world.add(makeCastle(15, S.p1Len - 4, 1.4));
  const portal = makePortal(); portal.position.set(0, 0, S.p1Len + 6); world.add(portal); actors.portal = portal;
  const titan = makeTitan(); titan.position.set(8, -6, S.p1Len + 10); titan.scale.setScalar(0.7); world.add(titan); actors.titan = titan;
  const horse = makeHorse(); world.add(horse); actors.horse = horse;
  const anna = makeAnna(false); world.add(anna); actors.anna = anna;
  obstacles = [];
  const gaps = TEST ? [18, 36, 54] : [28, 52, 78, 104, 128, 148];
  gaps.forEach((z, i) => {
    const fiss = box(3.2, 0.2, 1.6, mats.magma); fiss.position.set((i % 2 ? 1.4 : -1.4), 0.05, z); world.add(fiss);
    obstacles.push({ type: "fissure", x: fiss.position.x, z, w: 1.7, mesh: fiss, hit: false });
    const deb = box(1.1, 0.7, 1.1, mats.darkStone); deb.position.set(i % 2 ? -2.2 : 2.2, 6, z + 8); world.add(deb);
    obstacles.push({ type: "debris", x: deb.position.x, z: z + 8, y: 6, mesh: deb, hit: false, fall: 0 });
    const shock = mesh(new THREE.TorusGeometry(1.4, 0.12, 8, 20), mats.magma); shock.rotation.x = Math.PI / 2; shock.position.set(0, 0.2, z + 14); world.add(shock);
    obstacles.push({ type: "shock", x: 0, z: z + 14, r: 1.4, mesh: shock, hit: false });
  });
  embers = makeEmbers(lowQ ? 90 : 200, 40); world.add(embers);
  S.x = 0; S.y = 0; S.z = 2; S.vx = 0; S.vy = 0; S.grounded = true; S.progress = 0;
}

function buildP2() {
  clearWorld(); buildSky(2);
  const floor = box(36, 0.4, 42, mats.cobble); floor.position.set(0, -0.2, 4); world.add(floor);
  for (let i = 0; i < 6; i++) world.add(makeBuilding(-14, -8 + i * 6, 5, 6 + (i % 3), 4));
  for (let i = 0; i < 6; i++) world.add(makeBuilding(14, -6 + i * 6, 5, 5 + (i % 2) * 2, 4));
  covers = [];
  const spots = [[-4, 2], [4, 4], [-3, 10], [5, 12], [0, 7], [-6, 14], [6, 16]];
  spots.forEach(([x, z], i) => {
    const c = i % 2 ? makeArch(x, z, 0.2) : makePillar(x, z);
    world.add(c); covers.push({ x, z, r: 1.35 });
  });
  const titan = makeTitan(); titan.position.set(0, 0, -14); titan.scale.setScalar(1.2); world.add(titan); actors.titan = titan;
  const fireGlow = new THREE.PointLight(0xff6a22, 2.2, 28, 1.6); fireGlow.position.set(0, 6, 6); world.add(fireGlow);
  const anna = makeAnna(true); world.add(anna); actors.anna = anna;
  runes = [];
  [[-7, 6], [7, 11], [0, 17]].forEach(([x, z]) => {
    const r = makeRune(); r.position.set(x, 1.1, z); world.add(r); runes.push({ x, z, mesh: r, got: false });
  });
  embers = makeEmbers(lowQ ? 100 : 220, 36, 0xff6a22); world.add(embers);
  S.x = 0; S.y = 0; S.z = 18; S.vx = 0; S.vz = 0; S.runes = 0; S.hidden = false; S.tension = 0; S.gazeA = 0; S.slamT = 0; S.crouch = false;
}

function buildP3() {
  clearWorld(); buildSky(3);
  const sea = mesh(new THREE.CircleGeometry(160, 24), new THREE.MeshStandardMaterial({ color: 0xc9b08a, roughness: 1 }));
  sea.rotation.x = -Math.PI / 2; sea.position.y = -18; world.add(sea);
  for (let i = 0; i < 10; i++) {
    const cl = sph(6 + (i % 3), mats.cloud, 10); cl.position.set((i - 5) * 14, -8 - (i % 2) * 3, -20 - i * 8); cl.scale.y = 0.35; world.add(cl);
  }
  world.add(makeMountain(-30, -50, 32, 18));
  world.add(makeMountain(34, -58, 38, 20));
  world.add(makeCastle(-18, -42, 1.3));
  world.add(makeCastle(20, -48, 1.5));
  const portal = makePortal(); portal.position.set(0, -2, -36); world.add(portal); actors.portal = portal;
  const titan = makeTitan(); titan.position.set(0, -4, -22); titan.scale.setScalar(1.15); world.add(titan); actors.titan = titan;
  const dragon = makeDragon(); world.add(dragon); actors.dragon = dragon;
  const anna = makeAnna(true); anna.scale.setScalar(0.85); world.add(anna); actors.anna = anna;
  meteors = []; shots = [];
  embers = makeEmbers(lowQ ? 70 : 160, 60, 0xffb050); world.add(embers);
  S.x = 0; S.y = 8; S.z = 16; S.vx = 0; S.vy = 0; S.vz = 0; S.boss = TEST ? 4 : 8; S.fireCd = 0;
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
      x = clamp(-S.x * 0.25, -1, 1);
      y = clamp((8 - S.y) * 0.2, -1, 1);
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

function updateP1(dt) {
  const a = axis();
  S.vx = lerp(S.vx, a.x * 7.5, damp(10, dt));
  S.x = clamp(S.x + S.vx * dt, -4.2, 4.2);
  const spd = TEST ? 11 : 8.4;
  S.z += spd * dt;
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
    actors.titan.position.y = -6 + rise * 6;
    actors.titan.userData.wingL.rotation.z = 1.1 + Math.sin(S.t * 1.4) * 0.12;
    actors.titan.userData.wingR.rotation.z = -1.1 - Math.sin(S.t * 1.4) * 0.12;
  }
  if (actors.portal) actors.portal.userData.glow.material.opacity = 0.45 + Math.sin(S.t * 3) * 0.2;
  actors.horse.position.set(S.x, S.y, S.z);
  actors.anna.position.set(S.x, S.y + 1.22, S.z - 0.12);
  actors.anna.scale.setScalar(1.12);
  actors.horse.scale.setScalar(1.08);
  actors.horse.userData.legs.forEach((leg, i) => { leg.rotation.x = Math.sin(S.t * 12 + i) * 0.45; });
  actors.anna.userData.braid.rotation.x = Math.sin(S.t * 8) * 0.12;
  S.progress = clamp(S.z / S.p1Len, 0, 1);
  camera.position.lerp(new THREE.Vector3(S.x * 0.4, 2.7 + S.y, S.z - 5.6), damp(6, dt));
  camera.lookAt(S.x * 0.2, 1.7 + S.y, S.z + 10);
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
  titan.userData.gaze.intensity = 8;
  titan.lookAt(gx, 8, gz);
  titan.userData.beam.lookAt(gx, 1, gz);
  const toA = new THREE.Vector3(S.x - titan.position.x, 0, S.z - titan.position.z).normalize();
  const toG = new THREE.Vector3(gx - titan.position.x, 0, gz - titan.position.z).normalize();
  const facing = toA.dot(toG) > 0.82;
  const nearCover = covers.some((c) => Math.hypot(S.x - c.x, S.z - c.z) < 1.7);
  const blocked = losBlocked(titan.position.x, titan.position.z + 1.2, S.x, S.z);
  S.hidden = nearCover || blocked || S.crouch;
  if (facing && !S.hidden) S.tension = clamp(S.tension + dt * 0.38, 0, 1);
  else S.tension = clamp(S.tension - dt * 0.7, 0, 1);
  if (S.tension > 0.92) {
    S.slamT = 0.55; S.tension = 0.2; Snd.stomp(); hurt();
  }
  if (S.slamT > 0) {
    S.slamT -= dt;
    titan.userData.handR.position.y = 5.1 - Math.sin((0.55 - S.slamT) / 0.55 * Math.PI) * 3.4;
    titan.userData.handR.position.z = 0.8 + Math.sin((0.55 - S.slamT) / 0.55 * Math.PI) * 8;
  } else {
    titan.userData.handR.position.set(3.1, 5.1, 0.8);
  }
  titan.userData.wingL.rotation.z = 1.1 + Math.sin(S.t * 1.2) * 0.1;
  titan.userData.wingR.rotation.z = -1.1 - Math.sin(S.t * 1.2) * 0.1;
  runes.forEach((r) => {
    r.mesh.rotation.y += dt * 1.6;
    r.mesh.position.y = 1.1 + Math.sin(S.t * 2.4 + r.x) * 0.12;
    if (!r.got && Math.hypot(S.x - r.x, S.z - r.z) < 1.15) {
      r.got = true; r.mesh.visible = false; S.runes++; Snd.chime(); toast("Dragon Eye rune " + S.runes + "/3"); setHud();
    }
  });
  actors.anna.position.set(S.x, S.crouch ? -0.25 : 0, S.z);
  actors.anna.rotation.y = Math.atan2(S.vx, S.vz);
  actors.anna.userData.legL.rotation.x = Math.sin(S.t * 10) * (S.crouch ? 0.1 : 0.45);
  actors.anna.userData.legR.rotation.x = -Math.sin(S.t * 10) * (S.crouch ? 0.1 : 0.45);
  camera.position.lerp(new THREE.Vector3(S.x + 1.2, 5.4, S.z + 9.2), damp(5, dt));
  camera.lookAt(0, 6.5, -10);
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
  S.y = clamp(S.y + S.vy * dt, 3.5, 16);
  S.z = 16 + Math.sin(S.t * 0.4) * 1.2;
  const dragon = actors.dragon;
  dragon.position.set(S.x, S.y, S.z);
  dragon.rotation.z = -S.vx * 0.04;
  dragon.rotation.x = S.vy * 0.03;
  dragon.userData.wingL.rotation.z = 1.15 + Math.sin(S.t * 8) * 0.35;
  dragon.userData.wingR.rotation.z = -1.15 - Math.sin(S.t * 8) * 0.35;
  actors.anna.position.set(S.x, S.y + 0.55, S.z - 0.1);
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
    if (b.mesh.position.distanceTo(chestW) < 2.4) {
      b.dead = true; S.boss--; Snd.boom(); S.shake = 0.25;
      chest.material.emissiveIntensity = 2.4;
      setHud();
    }
    if (b.mesh.position.z < -40) b.dead = true;
  });
  shots = shots.filter((b) => { if (b.dead) { world.remove(b.mesh); return false; } return true; });
  actors.titan.userData.wingL.rotation.z = 1.1 + Math.sin(S.t * 1.5) * 0.15;
  actors.titan.userData.wingR.rotation.z = -1.1 - Math.sin(S.t * 1.5) * 0.15;
  actors.titan.position.x = Math.sin(S.t * 0.35) * 3;
  if (actors.portal) actors.portal.userData.glow.material.opacity = 0.35 + (S.boss / 8) * 0.4;
  camera.position.lerp(new THREE.Vector3(S.x + 1.5, S.y + 2.0, S.z + 6.4), damp(5, dt));
  camera.lookAt(actors.titan.position.x * 0.3, 5.5, actors.titan.position.z);
  if (S.boss <= 0) winGame();
}

function updateTitle(dt) {
  S.t += dt;
  if (actors.horse) {
    actors.horse.userData.legs.forEach((leg, i) => { leg.rotation.x = Math.sin(S.t * 6 + i) * 0.25; });
    actors.anna.userData.braid.rotation.z = Math.sin(S.t * 1.4) * 0.08;
  }
  if (actors.titan) {
    actors.titan.userData.wingL.rotation.z = 1.1 + Math.sin(S.t * 1.1) * 0.1;
    actors.titan.userData.wingR.rotation.z = -1.1 - Math.sin(S.t * 1.1) * 0.1;
  }
  camera.position.x = 3.4 + Math.sin(S.t * 0.18) * 0.7;
  camera.position.y = 2.9 + Math.sin(S.t * 0.22) * 0.16;
  camera.lookAt(0.2, 2.0, -6);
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

function boot() {
  bind(); resize(); buildTitle();
  $("at-loading").hidden = true;
  $("at-menu").hidden = false;
  $("at-mute").textContent = save.mute ? "🔇" : "🔊";
  setHud();
  window.__ANNA_TITAN__ = {
    ready: true,
    getState: () => ({ mode: S.mode, phase: S.phase, hp: S.hp, runes: S.runes, boss: S.boss, z: S.z, hidden: S.hidden, won: S.won, progress: S.progress }),
    start: startGame,
    skipPhase: finishPhase,
    win: winGame,
  };
  if (SHOT === "title") { /* stay on title */ }
  else if (SHOT === "1" || SHOT === "2" || SHOT === "3") { startGame(); S.mode = "play"; $("at-banner").hidden = true; setHud(); }
  else if (SHOT === "win") { startGame(); winGame(); }
  requestAnimationFrame(frame);
}

boot();
