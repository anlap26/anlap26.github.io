// Anna and the Lost Dragon (plibli.com/play/dragon-maze/): 3D maze explorer. Three.js is bundled (no CDN).
// Source: scripts/dragon-maze/game.js + maze.mjs. Bundle: games/play/dragon-maze/dragon-maze.js (esbuild).
import * as THREE from "three";
import { buildLevel, LEVELS, DIRS, PHYS } from "./maze.mjs";

const CS = 4, WT = 0.5, WH = 4.4, TIERH = 1.4, RL = 3.2, OUTH = 5.5, GAPW = 1.8, HR = 0.42;
const { SPEED, GRAV, JUMPV } = PHYS;
// Anna sprite sheets (16-frame run loops, 8 columns x 2 rows) cut from generated video; UPP = world units per sprite pixel
const HSET = { back: { cw: 249, ch: 422, idle: 9, air: 12 }, back34: { cw: 296, ch: 429, idle: 9, air: 12 }, side: { cw: 334, ch: 428, idle: 8, air: 12 }, front34: { cw: 293, ch: 449, idle: 2, air: 8 } };
const UPP = 2.0 / 435, FALLT = 6.5, FOGC = 0xc9ad8a, SCARE_LV = new Set([0, 2, 4, 6, 7, 9]);
const SHEET = { eggs: { n: 3 }, dragon: { n: 3, cw: 411, h: 256 }, props: { n: 6, cw: 300, h: 256 } };
const SAVE_KEY = "plibli-dragon-maze-v1";
const SHARE = "https://plibli.com/play/dragon-maze/";
const $ = (id) => document.getElementById(id);
const BASE = location.pathname.replace(/[^\/]*$/, "");
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

// ---------- save ----------
let save = { u: 1, s: [], t: [], intro: 0, tut: 0, mute: 0, joy: 0 };
try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY) || "{}")); } catch (e) {}
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} };

// ---------- audio (all sounds are synthesised in WebAudio; the ambient music is generated too) ----------
const Snd = {
  ctx: null, master: null, music: null, musicOn: false, nextNote: 0, bar: 0,
  init() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.gain.value = save.mute ? 0 : 0.8; this.master.connect(this.ctx.destination);
    this.music = this.ctx.createGain(); this.music.gain.value = 0.22; this.music.connect(this.master);
    const n = this.ctx.sampleRate; this.nb = this.ctx.createBuffer(1, n, n); const d = this.nb.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  },
  setMute(m) { save.mute = m ? 1 : 0; persist(); if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.05); },
  tone(f, dur, type = "sine", vol = 0.2, f2 = 0, delay = 0, dest) {
    if (!this.ctx) return; const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || this.master); o.start(t); o.stop(t + dur + 0.05);
  },
  noise(dur, vol = 0.2, freq = 1200, q = 1, delay = 0, type = "bandpass", f2 = 0) {
    if (!this.ctx) return; const t = this.ctx.currentTime + delay, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.nb; f.type = type; f.frequency.setValueAtTime(freq, t); if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + dur); f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  },
  step() { this.noise(0.07, 0.05, 700 + Math.random() * 300, 2); },
  jump() { this.noise(0.25, 0.09, 500, 1, 0, "bandpass", 1800); this.tone(260, 0.15, "triangle", 0.05, 420); },
  land() { this.noise(0.12, 0.1, 300, 1.5); },
  egg() { [880, 1108, 1318, 1760].forEach((f, i) => this.tone(f, 0.5, "sine", 0.12, 0, i * 0.07)); this.tone(2637, 0.7, "triangle", 0.03, 0, 0.28); },
  gold() { [784, 988, 1175, 1568, 1976].forEach((f, i) => this.tone(f, 0.6, "triangle", 0.1, 0, i * 0.06)); },
  key() { this.tone(1318, 0.4, "triangle", 0.12); this.tone(1976, 0.6, "sine", 0.08, 0, 0.1); },
  gate() { this.noise(1.2, 0.25, 160, 0.8, 0, "lowpass", 60); this.tone(55, 1.1, "sawtooth", 0.06, 40); },
  plate() { this.tone(196, 0.3, "square", 0.05); this.noise(0.4, 0.15, 220, 1); },
  hurt() { this.tone(180, 0.25, "sawtooth", 0.12, 90); this.noise(0.2, 0.18, 400, 1); },
  fall() { this.tone(500, 0.8, "sine", 0.1, 80); },
  shrine() { [523, 659, 784].forEach((f) => this.tone(f, 1.2, "sine", 0.06)); },
  win() { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.45, "triangle", 0.12, 0, i * 0.11)); },
  roar() { this.noise(2.2, 0.35, 220, 0.7, 0, "lowpass", 90); this.tone(70, 2, "sawtooth", 0.12, 45); this.tone(105, 1.6, "sawtooth", 0.06, 60, 0.15); },
  chirp() { this.tone(1400, 0.12, "sine", 0.06, 2200); this.tone(1800, 0.12, "sine", 0.05, 2600, 0.13); },
  // ambient music: a soft drone and a slow lyre in D dorian
  startMusic() { if (!this.ctx || this.musicOn) return; this.musicOn = true; this.nextNote = this.ctx.currentTime + 0.1; this.drone(); },
  drone() {
    if (!this.musicOn) return; const t = this.ctx.currentTime, chords = [[146.8, 220, 293.7], [130.8, 196, 261.6], [116.5, 174.6, 233.1], [130.8, 196, 293.7]];
    const ch = chords[this.bar++ % 4];
    for (const f of ch) for (const det of [-3, 3]) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain(), lp = this.ctx.createBiquadFilter(); o.type = "sawtooth"; o.frequency.value = f; o.detune.value = det;
      lp.type = "lowpass"; lp.frequency.value = 600; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 2); g.gain.linearRampToValueAtTime(0.0001, t + 8.4);
      o.connect(lp); lp.connect(g); g.connect(this.music); o.start(t); o.stop(t + 8.6);
    }
    const scale = [293.7, 329.6, 349.2, 392, 440, 493.9, 523.3, 587.3, 659.3];
    for (let k = 0; k < 6; k++) if (Math.random() < 0.8) this.tone(scale[Math.floor(Math.random() * scale.length)], 1.6, "triangle", 0.07, 0, 0.4 + k * 1.3, this.music);
    this.droneT = setTimeout(() => this.drone(), 8000);
  },
  creak() { this.tone(95, 1.0, "sawtooth", 0.045, 62); this.noise(0.9, 0.05, 260, 5, 0, "bandpass", 180); this.tone(140, 0.5, "square", 0.02, 90, 0.25); },
  thud() { this.noise(0.5, 0.35, 160, 0.8, 0, "lowpass", 50); this.tone(62, 0.4, "sine", 0.3, 38); },
  rumble() { this.noise(1.6, 0.12, 120, 0.8, 0, "lowpass", 70); },
  bats() {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), am = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
    src.buffer = this.nb; src.loop = true; f.type = "bandpass"; f.Q.value = 0.9; f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(3200, t + 0.9); f.frequency.exponentialRampToValueAtTime(900, t + 2.4);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.85); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
    am.gain.value = 0.55; lfo.frequency.value = 17; lg.gain.value = 0.5; lfo.connect(lg); lg.connect(am.gain);
    src.connect(f); f.connect(am); am.connect(g); g.connect(this.master); src.start(t); src.stop(t + 2.7); lfo.start(t); lfo.stop(t + 2.7);
    for (let k = 0; k < 7; k++) this.tone(3200 + Math.random() * 1800, 0.08, "sine", 0.025, 5200, 0.5 + Math.random() * 1.4);
  },
  stopMusic() { this.musicOn = false; clearTimeout(this.droneT); },
};

// ---------- boot ----------
function hasGL() { try { const c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); } catch (e) { return false; } }
const params = new URLSearchParams(location.search);
const FORCE2D = params.get("mode") === "2d" || !hasGL();
const isMobile = matchMedia("(pointer: coarse)").matches || /Android|iPhone|iPad/i.test(navigator.userAgent);
let Q = params.has("q") ? clamp(+params.get("q") | 0, 0, 2) : isMobile ? ((navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 4) <= 2 ? 0 : 1) : 2;
const AUTOQ = !params.has("q");

const stage = $("dm-stage");
let canvas = $("dm-c");
let renderer = null, scene, camera, ctx2d = null;
let IMG = {}, TEX = {};
const loadImg = (n) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = BASE + n; });

// ---------- state ----------
const S = {
  mode: "menu", li: 0, L: null, t: 0, time: 0, hearts: 3, keys: 0, eggs: new Set(), gold: false, gatesOpen: new Set(), plates: new Set(), shrine: 0, lastSafe: 0,
  x: 0, y: 0, z: 0, vx: 0, vz: 0, vy: 0, ground: true, coyote: 0, jbuf: 0, glide: 0, inv: 0, yaw: 0, camYaw: 0, camYawV: 0, anim: 0, land: 0, idleT: 0, stepT: 0,
  seen: null, hintT: 0, hintCd: 0, auto: false, autoWait: 0, tut: 0, tutMove: 0, fps: 60, fpsAcc: 0, fpsN: 0, msgT: 0, flash: 0, finale: 0, dragon: false, started: 0, hits: 0, falls: 0,
};
const input = { x: 0, y: 0, jumpHeld: false, keys: new Set(), joy: null, cam: null };
window.__dm = { assist: (b) => { S.noAssist = !b; }, cam: () => [camera.position.x, camera.position.y, camera.position.z, camDist], jump: () => { input.jumpQueued = true; }, swipe: (dx, dy) => swipe(dx, dy), tap: () => onTap(), run: () => S.run, toScreen: (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(camera), r = stage.getBoundingClientRect(); return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height]; }, sim: (sec) => simFast(sec), step: (dt) => { S.manual = true; tick(dt, dt); }, S, get L() { return S.L; }, get Q() { return Q; }, start: (i) => startLevel(i), setAuto: (b) => { S.auto = !!b; }, teleport: (x, z) => { S.x = x; S.z = z; S.y = groundAt(x, z); S.vy = 0; const c = cellAt(x, z); if (c >= 0) { S.run.tgt = c; S.run.go = false; S.run.wait = true; } }, groundAt: (x, z) => groundAt(x, z), save: () => save, is2d: () => FORCE2D || !renderer, ents: () => ents, setT: (t) => { S.t = t; }, scare: () => ({ t: S.scareT, n: batMesh && batMesh.visible }) };

// ---------- level geometry (shared by 3D, 2D and physics) ----------
let L = null, colliders = [], buckets = [], blocks = [], hzByCell = new Map();
const th = (c) => TIERH * L.tier[c];
const cellAt = (x, z) => { const i = Math.floor(x / CS), j = Math.floor(z / CS); return i < 0 || j < 0 || i >= L.W || j >= L.H ? -1 : j * L.W + i; };
const ctr = (c) => [((c % L.W) + 0.5) * CS, (((c / L.W) | 0) + 0.5) * CS];
function groundAt(x, z) {
  const c = cellAt(x, z); if (c < 0) return -99;
  const i = c % L.W, j = (c / L.W) | 0, u = x - i * CS, v = z - j * CS, h0 = th(c);
  let h = h0;
  const rm = L.ramp[c];
  if (rm) for (let d = 0; d < 4; d++) if (rm & (1 << d)) {
    const hn = th(L.nb(c, d)), de = d === 0 ? v : d === 1 ? CS - u : d === 2 ? CS - v : u;
    if (de < RL) h = Math.max(h, h0 + (hn - h0) * (1 - de / RL));
  }
  const hz = hzByCell.get(c);
  if (hz && hz.type === "gap") { const al = hz.axis === 0 ? v : u; if (Math.abs(al - CS / 2) < GAPW / 2) return -99; }
  return h;
}
function addCollider(b) {
  colliders.push(b);
  const i0 = Math.max(0, Math.floor(b.x0 / CS) - 0), i1 = Math.min(L.W - 1, Math.floor(b.x1 / CS)), j0 = Math.max(0, Math.floor(b.z0 / CS)), j1 = Math.min(L.H - 1, Math.floor(b.z1 / CS));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) buckets[j * L.W + i].push(b);
}
function buildColliders() {
  colliders = []; blocks = []; buckets = []; hzByCell = new Map();
  for (let c = 0; c < L.N; c++) buckets.push([]);
  for (const h of L.hz) hzByCell.set(h.c, h);
  const W = L.W, H = L.H;
  // walls on cell edges (+ pillars at vertices); outer walls are taller
  for (let j = 0; j <= H; j++) for (let i = 0; i < W; i++) { // horizontal edges (z = j*CS)
    const a = j > 0 ? (j - 1) * W + i : -1, b = j < H ? j * W + i : -1;
    if (a >= 0 && b >= 0 && L.isOpen(b, 0)) continue;
    const top = Math.max(a >= 0 ? th(a) : 0, b >= 0 ? th(b) : 0) + WH + (a < 0 || b < 0 ? OUTH : 0);
    addCollider({ x0: i * CS - WT / 2, x1: (i + 1) * CS + WT / 2, z0: j * CS - WT / 2, z1: j * CS + WT / 2, top, outer: a < 0 || b < 0, edge: [a, b], hor: true });
  }
  for (let i = 0; i <= W; i++) for (let j = 0; j < H; j++) { // vertical edges (x = i*CS)
    const a = i > 0 ? j * W + i - 1 : -1, b = i < W ? j * W + i : -1;
    if (a >= 0 && b >= 0 && L.isOpen(b, 3)) continue;
    const top = Math.max(a >= 0 ? th(a) : 0, b >= 0 ? th(b) : 0) + WH + (a < 0 || b < 0 ? OUTH : 0);
    addCollider({ x0: i * CS - WT / 2, x1: i * CS + WT / 2, z0: j * CS - WT / 2, z1: (j + 1) * CS + WT / 2, top, outer: a < 0 || b < 0, edge: [a, b], hor: false });
  }
  for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) {
    let top = 0; for (const [di, dj] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) { const x = i + di, z = j + dj; if (x >= 0 && z >= 0 && x < W && z < H) top = Math.max(top, th(z * W + x)); }
    const outer = i === 0 || j === 0 || i === W || j === H;
    addCollider({ x0: i * CS - 0.42, x1: i * CS + 0.42, z0: j * CS - 0.42, z1: j * CS + 0.42, top: top + WH + 0.35 + (outer ? OUTH : 0), pillar: true, outer, vi: i, vj: j });
  }
  for (const g of L.gates) {
    const [cx, cz] = ctr(g.c), dx = DIRS[g.d][0], dz = DIRS[g.d][1], ex = cx + dx * CS / 2, ez = cz + dz * CS / 2;
    const b = dx ? { x0: ex - 0.2, x1: ex + 0.2, z0: ez - CS / 2, z1: ez + CS / 2 } : { x0: ex - CS / 2, x1: ex + CS / 2, z0: ez - 0.2, z1: ez + 0.2 };
    b.top = th(g.c) + WH; b.gate = g; g.col = b; addCollider(b);
  }
  for (const h of L.hz) if (h.type === "column") {
    const [cx, cz] = ctr(h.c), y = th(h.c);
    const b = h.axis === 0 ? { x0: cx - CS / 2, x1: cx + CS / 2, z0: cz - 0.4, z1: cz + 0.4 } : { x0: cx - 0.4, x1: cx + 0.4, z0: cz - CS / 2, z1: cz + CS / 2 };
    b.top = y + 0.78; b.block = true; blocks.push(b); addCollider(b);
  }
  for (const h of L.hz) if (h.type === "fall") {
    const [cx, cz] = ctr(h.c), y = th(h.c);
    const b = h.axis === 0 ? { x0: cx - CS / 2, x1: cx + CS / 2, z0: cz - 0.4, z1: cz + 0.4 } : { x0: cx - 0.4, x1: cx + 0.4, z0: cz - CS / 2, z1: cz + CS / 2 };
    b.top = y + 0.78; b.block = true; b.dyn = h; b.active = false; h.col = b; blocks.push(b); addCollider(b);
  }
}
function bridgeVert(b) { if (!L.bridge || !L.bridge.size) return false; let n = 0; for (const di of [-1, 0]) for (const dj of [-1, 0]) { const i = b.vi + di, j = b.vj + dj; if (i >= 0 && j >= 0 && i < L.W && j < L.H && L.bridge.has(j * L.W + i)) n++; } return n >= 2; }
function prepLevel() {
  const Rg = mulRand(L.li * 977 + 13), W = L.W;
  L.scare = -1; L.bridge = new Set();
  const bad = new Set([L.start, L.altar, L.gold, ...L.shrines, ...L.eggs, ...L.hz.map((h) => h.c), ...L.gates.flatMap((g) => [g.c, g.n, g.item]), ...L.boulders.flatMap((b) => b.cells)]);
  if (SCARE_LV.has(L.li)) { if (L.li === 0) { if (L.deg(9) === 2) L.scare = 9; } else { const p = L.path; for (let k = Math.floor(p.length * 0.4); k < p.length - 2; k++) { const c = p[k]; if (L.deg(c) === 2 && !L.ramp[c] && !bad.has(c)) { L.scare = c; break; } } } }
  bad.add(L.scare);
  if (L.li === 0) { L.bridge.add(12); return; }
  const straight = (c) => { if (bad.has(c) || L.ramp[c] || L.deg(c) !== 2) return -1; for (const [a, b, ax] of [[0, 2, 0], [1, 3, 1]]) if (L.isOpen(c, a) && L.isOpen(c, b) && L.tier[L.nb(c, a)] === L.tier[c] && L.tier[L.nb(c, b)] === L.tier[c]) return ax; return -1; };
  const want = [0, 0, 1, 1, 2, 2, 2, 3, 3, 3][L.li] || 0, order = [...Array(L.N).keys()].sort(() => Rg() - 0.5);
  let made = 0;
  for (const c of order) {
    if (made >= want) break; const ax = straight(c); if (ax < 0 || L.bridge.has(c)) continue;
    const d = ax === 0 ? 2 : 1, run = [c]; let x = L.nb(c, d);
    while (run.length < 3 && x >= 0 && straight(x) === ax && !L.bridge.has(x)) { run.push(x); x = L.nb(x, d); }
    if (run.length >= 2) { run.forEach((q) => L.bridge.add(q)); made++; }
  }
}

// ---------- 3D ----------
class GB {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.ix = []; }
  quad(vs, n, uvs, cols) { const k = this.p.length / 3; for (const v of vs) this.p.push(v[0], v[1], v[2]); for (let i = 0; i < 4; i++) { this.n.push(n[0], n[1], n[2]); this.c.push(cols[i], cols[i], cols[i] * 0.97); } this.uv.push(...uvs); this.ix.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  box(x0, y0, z0, x1, y1, z1, s = 3, faces = 61, sh0 = 0.62, shy = 3) {
    const b = clamp(sh0, 0, 1), t = clamp(sh0 + (y1 - y0) / shy * (1 - sh0), 0, 1), up = [b, t, t, b];
    if (faces & 1) this.quad([[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]], [0, 1, 0], [x0 / s, z0 / s, x0 / s, z1 / s, x1 / s, z1 / s, x1 / s, z0 / s], [1, 1, 1, 1]);
    if (faces & 4) this.quad([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], [1, 0, 0], [z0 / s, y0 / s, z0 / s, y1 / s, z1 / s, y1 / s, z1 / s, y0 / s], up);
    if (faces & 8) this.quad([[x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0]], [-1, 0, 0], [z1 / s, y0 / s, z1 / s, y1 / s, z0 / s, y1 / s, z0 / s, y0 / s], up);
    if (faces & 16) this.quad([[x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [x0, y0, z1]], [0, 0, 1], [x1 / s, y0 / s, x1 / s, y1 / s, x0 / s, y1 / s, x0 / s, y0 / s], up);
    if (faces & 32) this.quad([[x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0]], [0, 0, -1], [x0 / s, y0 / s, x0 / s, y1 / s, x1 / s, y1 / s, x1 / s, y0 / s], up);
  }
  mesh(mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.ix);
    g.computeBoundingSphere(); return new THREE.Mesh(g, mat);
  }
}
let batMesh = null, bats = [], batF = [0, -1], streaks = null, streakD = [], fogFar = 30, world = null, sun = null, hemi = null, heroMesh, heroTexs, heroGlow, tapMark, floorMeshG, shadowMesh, dragonSpr, dragonTex, bigDragon, hintPts, wallMesh, ents = [], lightPillar = null, sparkles = null;
const ray = new THREE.Raycaster();
function canvasTex(draw, w = 64, h = 64) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function radial(stops) { return canvasTex((g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); stops.forEach(([o, c]) => gr.addColorStop(o, c)); g.fillStyle = gr; g.fillRect(0, 0, w, h); }); }
function frameTex(name, n, i) { const t = TEX[name].clone(); t.needsUpdate = true; t.repeat.set(1 / n, 1); t.offset.set(i / n, 0); return t; }
function spriteMat(map, extra = {}) { return new THREE.MeshBasicMaterial({ map, alphaTest: 0.35, side: THREE.DoubleSide, toneMapped: false, ...extra }); }
function outerFloor() { const t = TEX.floor.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(90, 90); t.needsUpdate = true; return t; }
function addMat(map, color = 0xffffff, opacity = 1) { return new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, fog: false }); }

function init3D() {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: Q >= 1, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.2;
  scene = new THREE.Scene(); scene.background = new THREE.Color(FOGC); scene.fog = new THREE.Fog(FOGC, 3, 32);
  camera = new THREE.PerspectiveCamera(62, 1, 0.1, 400);
  hemi = new THREE.HemisphereLight(0xfff3e0, 0x9a6a40, 1.9); scene.add(hemi);
  sun = new THREE.DirectionalLight(0xffd6a0, 2.6); sun.position.set(-30, 40, -12); scene.add(sun); scene.add(sun.target);
  for (const [k, cs] of [["wall", 1], ["floor", 1], ["bg", 1], ["face", 1]]) { const t = new THREE.Texture(IMG[k]); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Q >= 2 ? 4 : 1; t.needsUpdate = true; TEX[k] = t; }
  for (const k of ["hero", "eggs", "dragon", "props", "big"]) { const t = new THREE.Texture(IMG[k]); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; TEX[k] = t; }
  TEX.glow = radial([[0, "rgba(255,236,190,1)"], [0.25, "rgba(255,200,120,.55)"], [1, "rgba(255,160,60,0)"]]);
  TEX.blue = radial([[0, "rgba(200,245,255,1)"], [0.3, "rgba(90,200,255,.5)"], [1, "rgba(40,120,255,0)"]]);
  TEX.shadow = radial([[0, "rgba(0,0,0,.8)"], [0.55, "rgba(0,0,0,.45)"], [1, "rgba(0,0,0,0)"]]);
  TEX.ring = canvasTex((g, w) => { g.strokeStyle = "rgba(255,240,180,1)"; g.lineWidth = 7; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 10, 0, 7); g.stroke(); g.strokeStyle = "rgba(255,190,80,.55)"; g.lineWidth = 12; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 24, 0, 7); g.stroke(); }, 128, 128);
  TEX.shaft = canvasTex((g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "rgba(255,236,190,.95)"); gr.addColorStop(0.55, "rgba(255,220,160,.35)"); gr.addColorStop(1, "rgba(255,210,150,0)"); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.globalCompositeOperation = "destination-in"; const gx = g.createLinearGradient(0, 0, w, 0); gx.addColorStop(0, "rgba(0,0,0,0)"); gx.addColorStop(0.5, "rgba(0,0,0,1)"); gx.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gx; g.fillRect(0, 0, w, h); }, 64, 256);
  TEX.bat = canvasTex((g, w, h) => { g.fillStyle = "#fff"; for (const m of [1, -1]) { g.save(); g.translate(w / 2, 0); g.scale(m, 1); g.beginPath(); g.moveTo(0, h * 0.42); g.bezierCurveTo(14, 4, 40, 2, 60, h * 0.34); g.quadraticCurveTo(52, h * 0.44, 49, h * 0.58); g.quadraticCurveTo(40, h * 0.5, 34, h * 0.68); g.quadraticCurveTo(24, h * 0.56, 14, h * 0.78); g.lineTo(0, h * 0.74); g.closePath(); g.fill(); g.restore(); } g.beginPath(); g.ellipse(w / 2, h * 0.5, 7, 13, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(w / 2 - 6, h * 0.22); g.lineTo(w / 2 - 3, h * 0.04); g.lineTo(w / 2, h * 0.2); g.lineTo(w / 2 + 3, h * 0.04); g.lineTo(w / 2 + 6, h * 0.22); g.fill(); }, 128, 64);
  TEX.plank = canvasTex((g, w, h) => { for (let i = 0; i < 4; i++) { const y = (i * h) / 4; g.fillStyle = ["#7a5733", "#6a4a2a", "#84602f", "#725030"][i]; g.fillRect(0, y, w, h / 4 - 3); g.strokeStyle = "rgba(40,22,8,.35)"; g.lineWidth = 1; for (let k = 0; k < 6; k++) { g.beginPath(); const yy = y + 4 + k * 4 + Math.random() * 2; g.moveTo(0, yy); g.bezierCurveTo(w / 3, yy + 2, w * 0.6, yy - 2, w, yy + 1); g.stroke(); } g.fillStyle = "#2a1808"; g.fillRect(0, y + h / 4 - 3, w, 3); } }, 128, 128);
  TEX.plank.wrapS = TEX.plank.wrapT = THREE.RepeatWrapping;
  TEX.flame = radial([[0, "rgba(255,255,220,1)"], [0.3, "rgba(255,170,40,.8)"], [1, "rgba(255,60,0,0)"]]);
  // backdrop: the painted ruin city all around (fog-free), mirrored so it wraps seamlessly
  TEX.bg.wrapS = THREE.MirroredRepeatWrapping; TEX.bg.repeat.set(4, 1); TEX.bg.wrapT = THREE.ClampToEdgeWrapping;
  const sky = new THREE.Mesh(new THREE.CylinderGeometry(160, 160, 120, 40, 1, true), new THREE.MeshBasicMaterial({ map: TEX.bg, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }));
  sky.position.y = 41; sky.renderOrder = -2; sky.name = "sky"; scene.add(sky);
  const mist = new THREE.Mesh(new THREE.CircleGeometry(380, 28), new THREE.MeshBasicMaterial({ color: 0x4a3a2a }));
  mist.rotation.x = -Math.PI / 2; mist.position.y = -9.4; scene.add(mist); scene.userData.mist = mist; scene.userData.sky = sky;
  const mist2 = new THREE.Mesh(new THREE.CircleGeometry(380, 28), new THREE.MeshBasicMaterial({ color: FOGC, transparent: true, opacity: 0.9, fog: false, depthWrite: false })); mist2.rotation.x = -Math.PI / 2; mist2.position.y = -4.2; mist2.renderOrder = -1; scene.add(mist2); scene.userData.mist2 = mist2;
  heroTexs = {}; for (const k of Object.keys(HSET)) { const t = new THREE.Texture(IMG["h" + k]); t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(1 / 8, 1 / 2); t.needsUpdate = true; heroTexs[k] = t; }
  const hg = new THREE.PlaneGeometry(1, 1); hg.translate(0, 0.5, 0);
  heroMesh = new THREE.Mesh(hg, new THREE.MeshBasicMaterial({ map: heroTexs.back34, color: 0xf0cfa4, alphaTest: 0.35, side: THREE.DoubleSide, toneMapped: false })); scene.add(heroMesh);
  heroGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color: 0xffb060, transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); scene.add(heroGlow);
  shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.15), new THREE.MeshBasicMaterial({ map: TEX.shadow, transparent: true, depthWrite: false, toneMapped: false })); shadowMesh.rotation.x = -Math.PI / 2; scene.add(shadowMesh);
  dragonTex = TEX.dragon.clone(); dragonTex.needsUpdate = true; dragonTex.repeat.set(1 / 3, 1);
  dragonSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: dragonTex, alphaTest: 0.3, toneMapped: false })); dragonSpr.visible = false; scene.add(dragonSpr);
  hintPts = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ map: TEX.glow, size: 0.75, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffd27a, toneMapped: false }));
  hintPts.geometry.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(3 * 400), 3)); hintPts.geometry.setDrawRange(0, 0); hintPts.frustumCulled = false; scene.add(hintPts);
  makeBats(); makeStreaks();
  applyQuality();
}
function applyQuality() {
  if (!renderer) return;
  const dpr = window.devicePixelRatio || 1;
  renderer.setPixelRatio([Math.min(dpr, 1) * 0.7, Math.min(dpr, 1.3), Math.min(dpr, 1.75)][Q]);
  renderer.shadowMap.enabled = Q >= 2; renderer.shadowMap.type = THREE.PCFShadowMap;
  sun.castShadow = Q >= 2; sun.shadow.mapSize.set(1024, 1024); const sc = sun.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.near = 1; sc.far = 120; sc.updateProjectionMatrix(); sun.shadow.bias = -0.0008;
  fogFar = [24, 30, 36][Q]; if (batMesh) batMesh.count = [20, 30, 40][Q];
  if (wallMesh) { wallMesh.castShadow = Q >= 2; }
  resize();
}
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  if (renderer) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w / h < 0.8 ? 68 : 60; camera.updateProjectionMatrix(); }
  else if (ctx2d) { const d = Math.min(window.devicePixelRatio || 1, 2); canvas.width = w * d; canvas.height = h * d; }
  stage.style.setProperty("--u", clamp(Math.min(w / 390, h / 700), 0.72, 1.35).toFixed(3));
}

const batDummy = new THREE.Object3D();
function makeBats() {
  batMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 0.5), new THREE.MeshBasicMaterial({ map: TEX.bat, color: 0x241912, alphaTest: 0.4, side: THREE.DoubleSide, toneMapped: false }), 40);
  batMesh.frustumCulled = false; batMesh.visible = false; batMesh.count = 30; scene.add(batMesh);
  const R = mulRand(77); bats = Array.from({ length: 40 }, () => ({ d0: 9 + R() * 6, lat: (R() - 0.5) * 6, y: 0.5 + R() * 2.8, v: 9 + R() * 5, ph: R() * 6.3, sc: 0.75 + R() * 0.55, up: 0.4 + R() * 1.2 }));
}
function startBats() { if (!batMesh) return; const d = DIRS[S.run.dir]; batF = [d[0], d[1]]; batMesh.visible = true; S.bshk = 0; Snd.bats(); }
function updBats() {
  const t = S.scareT, fx = batF[0], fz = batF[1], rx = -fz, rz = fx;
  if (t > 3.6) { batMesh.visible = false; return; }
  if (!S.bshk && t > 0.85) { S.bshk = 1; S.shake = 0.35; }
  for (let i = 0; i < batMesh.count; i++) {
    const b = bats[i], tp = b.d0 / b.v, along = b.d0 - b.v * t, post = Math.max(0, t - tp), lat = b.lat * (1 + post * 0.9) + Math.sin(t * 3 + b.ph) * 0.4;
    const fade = t < 2.7 ? 1 : clamp(1 - (t - 2.7) / 0.9, 0, 1), flap = 0.3 + 0.7 * Math.abs(Math.sin(t * 21 + b.ph));
    batDummy.position.set(S.x + fx * along + rx * lat, S.y + b.y + Math.sin(t * 6 + b.ph) * 0.3 + post * b.up, S.z + fz * along + rz * lat);
    batDummy.quaternion.copy(camera.quaternion); batDummy.scale.set(b.sc * 0.62 * flap * fade + 0.001, b.sc * 0.5 * fade + 0.001, 1); batDummy.updateMatrix(); batMesh.setMatrixAt(i, batDummy.matrix);
  }
  batMesh.instanceMatrix.needsUpdate = true;
}
function updScare(dt) {
  let k = 0;
  if (L.scare >= 0 && S.mode === "play") {
    const [sx, sz] = ctr(L.scare), dd = Math.hypot(S.x - sx, S.z - sz);
    if (!S.scareT) { k = clamp(1 - (dd - 3.5) / 12, 0, 1); if (dd < 2.2) { S.scareT = 0.001; startBats(); } }
    else { S.scareT += dt; k = S.scareT < 2.2 ? 1 : clamp(1 - (S.scareT - 2.2) / 3.2, 0, 1); }
  }
  S.fogK = lerp(S.fogK || 0, k, Math.min(1, dt * 3));
  if (batMesh && S.scareT > 0 && batMesh.visible) updBats();
}
function makeStreaks() {
  const n = 40, g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(n * 6), 3));
  streaks = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xfff1d0, transparent: true, opacity: 0, depthWrite: false })); streaks.frustumCulled = false; scene.add(streaks);
  streakD = Array.from({ length: n }, () => ({ f: 1 + Math.random() * 8, lat: (Math.random() - 0.5) * 3.4, h: 0.03 + Math.random() * 0.7 }));
}
function updStreaks(dt) {
  if (!streaks) return;
  const sp = S.mode === "play" && S.ground ? Math.hypot(S.vx, S.vz) : 0, k = clamp((sp - 2.5) / 3, 0, 1);
  streaks.visible = k > 0.02; if (!streaks.visible) return;
  streaks.material.opacity = 0.34 * k;
  const pos = streaks.geometry.attributes.position.array, fx = -Math.sin(S.camYaw), fz = -Math.cos(S.camYaw), rx = Math.cos(S.camYaw), rz = -Math.sin(S.camYaw), len = 0.5 + 0.18 * sp;
  streakD.forEach((q, i) => {
    q.f -= sp * dt * 1.1; if (q.f < 0.7) { q.f = 7 + Math.random() * 3; q.lat = (Math.random() - 0.5) * 3.4; q.h = 0.03 + Math.random() * 0.7; }
    const x = camera.position.x + fx * q.f + rx * q.lat, z = camera.position.z + fz * q.f + rz * q.lat, y = S.y + q.h;
    pos.set([x, y, z, x + fx * len, y, z + fz * len], i * 6);
  });
  streaks.geometry.attributes.position.needsUpdate = true;
}
function instPlanes(map, w, h, list, mat) {
  if (!list.length) return null;
  const geo = new THREE.PlaneGeometry(w, h), m = new THREE.InstancedMesh(geo, mat || spriteMat(map), list.length), o = new THREE.Object3D();
  list.forEach((p, i) => { o.position.set(p[0], p[1], p[2]); o.rotation.set(p[4] || 0, p[3], 0); o.scale.setScalar(p[5] || 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.instanceMatrix.needsUpdate = true; world.add(m); return m;
}
function instMesh(geo, mat, list) {
  if (!list.length) return null;
  const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D();
  list.forEach((p, i) => { o.position.set(p[0], p[1], p[2]); o.rotation.set(p[4] || 0, p[3] || 0, p[6] || 0); o.scale.set(p[5] || 1, p[7] || p[5] || 1, p[5] || 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.instanceMatrix.needsUpdate = true; m.castShadow = Q >= 2; m.receiveShadow = Q >= 2; world.add(m); return m;
}

function buildWorld3D() {
  if (world) { scene.remove(world); world.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
  world = new THREE.Group(); scene.add(world); ents = [];
  const R = mulRand(L.li * 31 + 5), dens = [0.55, 0.85, 1][Q];
  const wallMat = new THREE.MeshLambertMaterial({ map: TEX.wall, vertexColors: true, color: 0xfff0e0 });
  const floorMat = new THREE.MeshLambertMaterial({ map: TEX.floor, vertexColors: true });
  const wallMatI = new THREE.MeshLambertMaterial({ map: TEX.wall, color: 0xf3e2c8 });
  const gw = new GB(), gf = new GB(), gp = new GB(), gr = new GB(), bridge = L.bridge || new Set();
  // floors (+ foundations, stairs, gaps)
  for (let c = 0; c < L.N; c++) {
    const i = c % L.W, j = (c / L.W) | 0, x0 = i * CS, z0 = j * CS, x1 = x0 + CS, z1 = z0 + CS, h = th(c), hz = hzByCell.get(c);
    const parts = [];
    if (hz && hz.type === "gap") { const m = CS / 2 - GAPW / 2; parts.push(hz.axis === 0 ? [x0, z0, x1, z0 + m] : [x0, z0, x0 + m, z1], hz.axis === 0 ? [x0, z1 - m, x1, z1] : [x1 - m, z0, x1, z1]); }
    else parts.push([x0, z0, x1, z1]);
    if (bridge.has(c)) gp.box(x0, h - 0.16, z0, x1, h, z1, CS / 2, 61, 0.55, 0.2);
    else for (const [a, b, cc, d] of parts) { gf.box(a, h - 0.01, b, cc, h, d, CS / 2, 1); gw.box(a, -10, b, cc, h - 0.01, d, 3, 60, 0.35, 10 + h); }
    if (L.ramp[c]) for (let dd = 0; dd < 4; dd++) if (L.ramp[c] & (1 << dd)) {
      const hn = th(L.nb(c, dd)), n = 7;
      for (let k = 0; k < n; k++) {
        const far = RL - (k * RL) / n, near = RL - ((k + 1) * RL) / n, top = h + (hn - h) * ((k + 0.6) / n);
        let bx; // step rectangle in cell-local coords
        if (dd === 0) bx = [x0, z0 + near, x1, z0 + far]; else if (dd === 2) bx = [x0, z1 - far, x1, z1 - near];
        else if (dd === 1) bx = [x1 - far, z0, x1 - near, z1]; else bx = [x0 + near, z0, x0 + far, z1];
        gw.box(bx[0], h, bx[1], bx[2], top, bx[3], 1.6, 61, 0.8, 1);
      }
    }
  }
  // walls and pillars
  const rail = (b) => {
    const cell = bridge.has(b.edge[0]) ? b.edge[0] : b.edge[1], y = th(cell), m = b.hor ? (b.z0 + b.z1) / 2 : (b.x0 + b.x1) / 2, a0 = (b.hor ? b.x0 : b.z0) + 0.35, a1 = (b.hor ? b.x1 : b.z1) - 0.35, T = 0.05;
    const bx = (u0, v0, u1, v1, w0, w1) => (b.hor ? gr.box(u0, w0, m + v0, u1, w1, m + v1, 1, 61, 0.9, 1) : gr.box(m + v0, w0, u0, m + v1, w1, u1, 1, 61, 0.9, 1));
    for (const u of [a0, (a0 + a1) / 2, a1]) bx(u - 0.07, -0.07, u + 0.07, 0.07, y - 0.1, y + 1.15);
    bx(a0, -T, a1, T, y + 1.0, y + 1.07); bx(a0, -T, a1, T, y + 0.5, y + 0.56);
  };
  for (const b of colliders) {
    if (b.gate || b.block) continue;
    if (!b.pillar && (bridge.has(b.edge[0]) || bridge.has(b.edge[1]))) { rail(b); continue; }
    if (b.pillar && bridgeVert(b)) continue;
    // outer walls skip their outward faces, so a camera pushed outside the maze sees through them
    let fm = 61;
    if (b.outer) {
      if (b.pillar) { if (b.vi === 0) fm &= ~8; if (b.vi === L.W) fm &= ~4; if (b.vj === 0) fm &= ~32; if (b.vj === L.H) fm &= ~16; }
      else if (b.hor) { if (b.edge[0] < 0) fm &= ~32; if (b.edge[1] < 0) fm &= ~16; }
      else { if (b.edge[0] < 0) fm &= ~8; if (b.edge[1] < 0) fm &= ~4; }
    }
    const y0 = -10; gw.box(b.x0, y0, b.z0, b.x1, b.top, b.z1, 3, fm, 0.25, b.top - y0 - 1.5);
    if (b.pillar) gw.box(b.x0 - 0.12, b.top - 0.01, b.z0 - 0.12, b.x1 + 0.12, b.top + 0.25, b.z1 + 0.12, 1.5, 61, 0.9, 1);
    else gw.box(b.x0 - 0.08, b.top - 0.01, b.z0 - 0.08, b.x1 + 0.08, b.top + 0.16, b.z1 + 0.08, 1.2, 61, 0.85, 1);
  }
  wallMesh = gw.mesh(wallMat); wallMesh.castShadow = Q >= 2; wallMesh.receiveShadow = Q >= 2; world.add(wallMesh);
  if (gp.p.length) { const pm = gp.mesh(new THREE.MeshLambertMaterial({ map: TEX.plank, vertexColors: true })); pm.receiveShadow = Q >= 2; world.add(pm); }
  if (gr.p.length) world.add(gr.mesh(new THREE.MeshLambertMaterial({ color: 0x8a6a42, vertexColors: true })));
  floorMeshG = gf.mesh(floorMat); floorMeshG.receiveShadow = Q >= 2; world.add(floorMeshG);
  // decoration spots on wall faces
  const lanterns = [], halos = [], vines = [], faces = [], sparks = [];
  for (const b of colliders) {
    if (b.pillar || b.gate || b.block) continue;
    if (bridge.has(b.edge[0]) || bridge.has(b.edge[1])) continue;
    const mx = (b.x0 + b.x1) / 2, mz = (b.z0 + b.z1) / 2;
    [[b.edge[0], -1], [b.edge[1], 1]].forEach(([cell, sgn]) => {
      if (cell < 0) return;
      const nx = b.hor ? 0 : sgn, nz = b.hor ? sgn : 0, yaw = Math.atan2(nx, nz), h = th(cell), off = WT / 2 + 0.03;
      const px = mx + nx * off, pz = mz + nz * off;
      if (b.outer) {
        if (R() < 0.42) faces.push([px + nx * 0.02, h + 4.8, pz + nz * 0.02, yaw]);
        if (Q > 0) for (let k = 0; k < 7 * dens; k++) { const s = R() - 0.5; sparks.push(b.hor ? mx + s * CS : px + nx * 0.06, h + 3.4 + R() * 5, b.hor ? pz + nz * 0.06 : mz + s * CS); }
      }
      const r = R();
      if (r < 0.2 * dens) { lanterns.push([px + nx * 0.12, h + 2.05, pz + nz * 0.12, yaw]); halos.push([px + nx * 0.05, h + 2.05, pz + nz * 0.05, yaw]); }
      else if (r < 0.38 * dens) vines.push([px + nx * 0.04, h + WH - 0.85 + (b.outer ? 0.2 : 0), pz + nz * 0.04, yaw]);
    });
  }
  instPlanes(null, 0.42, 1.08, lanterns, spriteMat(frameTex("props", 6, 1)));
  instPlanes(null, 2.2, 2.2, halos, addMat(TEX.glow, 0xffc070, 0.75));
  for (const c of bridge) for (let d = 0; d < 4; d++) if (!L.isOpen(c, d) && R() < 0.7) { const [cx, cz] = ctr(c), nx = DIRS[d][0], nz = DIRS[d][1]; vines.push([cx + nx * (CS / 2 - 0.05), th(c) - 0.5 - R() * 0.5, cz + nz * (CS / 2 - 0.05), Math.atan2(-nx, -nz)]); }
  instPlanes(null, 1.5, 1.7, vines, spriteMat(frameTex("props", 6, 2)));
  // light shafts falling into the corridors
  { const sh = []; for (let c = 0; c < L.N; c++) if (R() < 0.13 * dens) { const [cx, cz] = ctr(c), y = th(c) + 4.6, yw = R() * 3; sh.push([cx, y, cz, yw, 0.28], [cx, y, cz, yw + Math.PI / 2, 0.28]); } instPlanes(null, 2.4, 9.5, sh, addMat(TEX.shaft, 0xffe3ae, 0.17)); }
  // giant cracked stone faces on the outer walls, and a huge one behind the dragon altar
  const faceMat = new THREE.MeshLambertMaterial({ map: TEX.face, side: THREE.DoubleSide });
  const [ax, az] = ctr(L.altar); let bestF = null;
  for (let d = 0; d < 4; d++) if (!L.isOpen(L.altar, d)) { bestF = d; if (L.nb(L.altar, d) < 0) break; }
  if (bestF !== null) { const nx = -DIRS[bestF][0], nz = -DIRS[bestF][1]; faces.push([ax - nx * (CS / 2 - WT / 2 - 0.05), th(L.altar) + 3.6, az - nz * (CS / 2 - WT / 2 - 0.05), Math.atan2(nx, nz), 0, 1.45]); }
  if (faces.length) { const fm = instPlanes(null, 3.3, 4.4, faces, faceMat); fm.receiveShadow = Q >= 2; }
  // pillars: towers with turquoise domes, arches over some passages
  const towers = [], domes = [], spires = [], arches = [];
  for (const b of colliders) if (b.pillar && !bridgeVert(b)) {
    const outer = b.outer, p = outer ? 0.5 : 0;
    if (R() < p) { const s = outer ? 1 : 0.7, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2; towers.push([cx, b.top + 0.9 * s, cz, 0, 0, s]); domes.push([cx, b.top + 1.8 * s, cz, 0, 0, s]); spires.push([cx, b.top + 2.75 * s, cz, 0, 0, s]); }
  }
  instMesh(new THREE.CylinderGeometry(0.72, 0.8, 1.8, 10), wallMatI, towers);
  instMesh(new THREE.SphereGeometry(0.82, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3fb3b5, roughness: 0.35, metalness: 0.25 }), domes);
  instMesh(new THREE.ConeGeometry(0.12, 0.6, 6), new THREE.MeshStandardMaterial({ color: 0xe0b44a, roughness: 0.3, metalness: 0.8 }), spires);
  for (let c = 0; c < L.N; c++) for (const d of [1, 2]) {
    if (!L.isOpen(c, d)) continue; const n = L.nb(c, d); if (L.tier[n] !== L.tier[c] || R() > 0.28 * dens) continue;
    const [cx, cz] = ctr(c), ex = cx + DIRS[d][0] * CS / 2, ez = cz + DIRS[d][1] * CS / 2;
    arches.push([ex, th(c) + WH + 0.15, ez, d === 1 ? Math.PI / 2 : 0, 0, 1, 0, 0.55]);
  }
  instMesh(new THREE.TorusGeometry(CS / 2, 0.24, 6, 18, Math.PI), wallMatI, arches);
  // sparkling lantern lights on the high outer walls
  if (sparks.length) {
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(sparks, 3));
    sparkles = new THREE.Points(g, new THREE.PointsMaterial({ map: TEX.glow, size: 0.55, color: 0xffd08a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); world.add(sparkles);
  } else sparkles = null;
  // collectibles and set pieces
  const eggTex = [0, 1, 2].map((i) => frameTex("eggs", 3, i));
  L.eggs.forEach((c, k) => ents.push(makePickup("egg", c, eggTex[k % 2], 0.85, 1.15, 0xffd27a)));
  if (L.gold >= 0) ents.push(makePickup("gold", L.gold, eggTex[2], 0.85, 1.15, 0xfff0a0));
  for (const g of L.gates) {
    const gr = new THREE.Group(), [cx, cz] = ctr(g.c), ex = cx + DIRS[g.d][0] * CS / 2, ez = cz + DIRS[g.d][1] * CS / 2, h = th(g.c);
    const bronze = new THREE.MeshStandardMaterial({ color: 0x8a6a3a, roughness: 0.45, metalness: 0.7 });
    for (let k = -3; k <= 3; k++) { const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, WH, 6), bronze); bar.position.set(k * 0.5, WH / 2, 0); gr.add(bar); }
    for (const yy of [0.5, WH - 0.3]) { const bar = new THREE.Mesh(new THREE.BoxGeometry(CS - WT, 0.14, 0.14), bronze); bar.position.y = yy; gr.add(bar); }
    const rune = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), addMat(TEX.blue, 0x9fe8ff, 0.9)); rune.position.y = 1.7; gr.add(rune);
    gr.position.set(ex, h, ez); gr.rotation.y = DIRS[g.d][0] ? Math.PI / 2 : 0; world.add(gr);
    ents.push({ kind: "gate", g, obj: gr, open: 0 });
    if (g.item >= 0) {
      if (g.type === "key") ents.push(makePickup("key", g.item, frameTex("props", 6, 5), 0.55, 1.25, 0x7fd8ff, g));
      else {
        const [px, pz] = ctr(g.item), pl = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1, 0.18, 20), new THREE.MeshStandardMaterial({ color: 0x9a8a70, roughness: 0.8, emissive: 0x1a6fa0, emissiveIntensity: 0.6 }));
        pl.position.set(px, th(g.item) + 0.09, pz); world.add(pl);
        const gl = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), addMat(TEX.blue, 0x9fe8ff, 0.8)); gl.rotation.x = -Math.PI / 2; gl.position.set(px, th(g.item) + 0.2, pz); world.add(gl);
        ents.push({ kind: "plate", g, c: g.item, obj: pl, glow: gl, x: px, z: pz });
      }
    }
  }
  L.shrines.forEach((c, k) => {
    const [sx, sz] = ctr(c), h = th(c), gr = new THREE.Group();
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.6, 8), wallMatI); post.position.y = 0.8; gr.add(post);
    const lan = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 1.08), spriteMat(frameTex("props", 6, 1))); lan.position.y = 2.0; gr.add(lan);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color: 0x9fe0ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.35 })); halo.scale.setScalar(2.4); halo.position.y = 2; gr.add(halo);
    gr.position.set(sx + CS * 0.3, h, sz + CS * 0.3); world.add(gr); ents.push({ kind: "shrine", c, idx: k, obj: gr, halo, lan });
  });
  // dragon altar with a lotus and a light pillar
  { const h = th(L.altar), gr = new THREE.Group();
    const dais = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.7, 0.45, 24), wallMatI); dais.position.y = 0.22; gr.add(dais);
    const lotus = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.65), spriteMat(frameTex("props", 6, 0))); lotus.position.y = 1.25; gr.add(lotus);
    lightPillar = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 40, 20, 1, true), addMat(TEX.glow, 0xffe2a0, 0.12)); lightPillar.position.y = 20; gr.add(lightPillar);
    gr.position.set(ax, h, az); world.add(gr); ents.push({ kind: "altar", obj: gr, lotus });
  }
  // hazards
  const stoneMat = new THREE.MeshLambertMaterial({ map: TEX.wall, color: 0xd8c4a0 });
  for (const hz of L.hz) {
    const [cx, cz] = ctr(hz.c), h = th(hz.c), lat = hz.axis === 0 ? Math.PI / 2 : 0;
    if (hz.type === "column") {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, CS - WT - 0.1, 14), stoneMat); col.rotation.z = Math.PI / 2; col.rotation.y = hz.axis === 0 ? 0 : Math.PI / 2;
      col.position.set(cx, h + 0.4, cz); col.castShadow = Q >= 2; world.add(col);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.95), stoneMat); cap.position.set(cx + (hz.axis === 0 ? 1.4 : 0.2), h + 0.47, cz + (hz.axis === 0 ? 0.2 : 1.4)); cap.rotation.y = 0.4; world.add(cap);
    } else if (hz.type === "gap") {
      for (let k = 0; k < 4; k++) { const deb = new THREE.Mesh(new THREE.BoxGeometry(0.5 + R() * 0.4, 0.25, 0.4), stoneMat); const s = (R() - 0.5) * 2.6, side = k % 2 ? 1 : -1; deb.position.set(cx + (hz.axis === 0 ? s : side * (GAPW / 2 + 0.2)), h + 0.1, cz + (hz.axis === 0 ? side * (GAPW / 2 + 0.2) : s)); deb.rotation.y = R() * 3; world.add(deb); }
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(hz.axis === 0 ? CS : GAPW, hz.axis === 0 ? GAPW : CS), new THREE.MeshBasicMaterial({ color: 0x1a0d05, transparent: true, opacity: 0.6, depthWrite: false })); glow.rotation.x = -Math.PI / 2; glow.position.set(cx, h - 3.5, cz); world.add(glow);
      ents.push({ kind: "hz", hz });
    } else if (hz.type === "fall") {
      const grp = new THREE.Group(), piv = new THREE.Group(), tree = hz.tree !== undefined ? hz.tree : L.li >= 4 && Math.round(hz.ph * 10) % 2 === 1;
      grp.position.set(cx, h, cz); grp.rotation.y = hz.axis === 0 ? 0 : Math.PI / 2; piv.position.set(1.55, 0.4, 0); grp.add(piv); world.add(grp);
      if (!tree) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.46, 3.5, 14), stoneMat); col.position.y = 1.35; col.castShadow = Q >= 2; piv.add(col);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.32, 1.0), stoneMat); cap.position.y = 3.2; piv.add(cap);
        const bs = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.3, 0.98), stoneMat); bs.position.y = -0.2; piv.add(bs);
      } else {
        const bark = new THREE.MeshLambertMaterial({ color: 0x4a3626 }), tr = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.42, 3.6, 8), bark); tr.position.y = 1.4; piv.add(tr);
        for (const [by, rz] of [[2.3, 0.9], [2.9, -0.8]]) { const br = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.12, 1.4, 6), bark); br.position.set(0.5 * Math.sign(rz) * -1, by, 0); br.rotation.z = rz; piv.add(br); }
      }
      const shw = new THREE.Mesh(new THREE.PlaneGeometry(CS - 0.3, 1.5), new THREE.MeshBasicMaterial({ map: TEX.shadow, color: 0x180800, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); shw.rotation.x = -Math.PI / 2; shw.position.set(0, 0.05, 0); grp.add(shw);
      ents.push({ kind: "hz", hz, piv, shw, h, cyc: -1, imp: -1 });
    } else if (hz.type === "spikes") {
      const list = []; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) list.push([cx + a * 0.62, 0, cz + b * 0.55]);
      const sp = instMesh(new THREE.ConeGeometry(0.15, 0.85, 6), new THREE.MeshStandardMaterial({ color: 0x9a9184, roughness: 0.4, metalness: 0.7 }), list);
      const base = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.06, 3.0), new THREE.MeshLambertMaterial({ color: 0x3b2c20 })); base.position.set(cx, h + 0.02, cz); if (hz.axis === 1) base.rotation.y = Math.PI / 2; world.add(base);
      ents.push({ kind: "hz", hz, obj: sp, h });
    } else if (hz.type === "pend") {
      const piv = new THREE.Group(); piv.position.set(cx, h + 5.4, cz); piv.rotation.y = hz.axis === 0 ? 0 : Math.PI / 2; world.add(piv);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.6, 5), new THREE.MeshStandardMaterial({ color: 0x5a4a30, metalness: 0.8, roughness: 0.4 })); arm.position.y = -2.3; piv.add(arm);
      const blade = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.25), spriteMat(frameTex("props", 6, 4))); blade.position.y = -4.6; piv.add(blade);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, CS), stoneMat); beam.position.set(cx, h + 5.5, cz); beam.rotation.y = lat; world.add(beam);
      ents.push({ kind: "hz", hz, obj: piv, h });
    } else if (hz.type === "fire") {
      const n = 36, g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
      const pts = new THREE.Points(g, new THREE.PointsMaterial({ map: TEX.flame, size: 0.9, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); pts.frustumCulled = false; world.add(pts);
      for (const s of [-1, 1]) { const nz = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.5, 8), new THREE.MeshStandardMaterial({ color: 0x3a2a1a, metalness: 0.6 })); nz.rotation.z = Math.PI / 2; nz.rotation.y = hz.axis === 0 ? 0 : Math.PI / 2; nz.position.set(cx + (hz.axis === 0 ? s * 1.6 : 0), h + 0.9, cz + (hz.axis === 0 ? 0 : s * 1.6)); world.add(nz); }
      ents.push({ kind: "hz", hz, obj: pts, h, n, cx, cz });
    }
  }
  for (const b of L.boulders) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.78, 16, 12), new THREE.MeshLambertMaterial({ map: TEX.wall, color: 0xc0aa88 })); m.castShadow = Q >= 2; m.visible = false; world.add(m);
    const c0 = b.cells[0], c1 = b.cells[b.cells.length - 1], hi = (L.dist ? L.dist[c0] >= L.dist[c1] : true) ? c0 : c1, lo = hi === c0 ? c1 : c0;
    const A = ctr(hi), B = ctr(lo), len0 = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, ux = (B[0] - A[0]) / len0, uz = (B[1] - A[1]) / len0;
    const a = [A[0] - ux * CS * 0.4, A[1] - uz * CS * 0.4], z = [B[0] + ux * CS * 0.4, B[1] + uz * CS * 0.4], len = Math.hypot(z[0] - a[0], z[1] - a[1]), vb = 4.6;
    ents.push({ kind: "boulder", b, obj: m, a, z, h: th(c0), len, ux, uz, vb, tr: len / vb, per: len / vb + 3.4, off: b.off !== undefined ? b.off : (c0 % 7) * 0.9, cyc: -1, rolling: false, x: a[0], zz: a[1] });
  }
  bigDragon = null;
  if (L.li === LEVELS.length - 1) {
    bigDragon = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.big, alphaTest: 0.25, toneMapped: false, transparent: true, opacity: 0 }));
    bigDragon.scale.set(11, 11 * IMG.big.height / IMG.big.width, 1); bigDragon.position.set(ax, th(L.altar) - 6, az); world.add(bigDragon);
  }
}
function makePickup(kind, c, tex, w, hgt, glowCol, gate) {
  const [x, z] = ctr(c), y = th(c), spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, alphaTest: 0.3, toneMapped: false }));
  spr.scale.set(w, hgt, 1); const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color: glowCol, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.85 }));
  halo.scale.setScalar(2.4); const gr = new THREE.Group(); gr.add(halo); gr.add(spr); gr.position.set(x, y + 0.95, z); world.add(gr);
  return { kind, c, obj: gr, x, z, y, g: gate, got: false };
}
function mulRand(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- level flow ----------
function buildEnts2D() {
  ents = [];
  L.eggs.forEach((c) => { const [x, z] = ctr(c); ents.push({ kind: "egg", c, x, z, y: th(c) }); });
  if (L.gold >= 0) { const [x, z] = ctr(L.gold); ents.push({ kind: "gold", c: L.gold, x, z, y: th(L.gold) }); }
  for (const g of L.gates) { ents.push({ kind: "gate", g, open: 0 }); if (g.item >= 0) { const [x, z] = ctr(g.item); ents.push({ kind: g.type === "key" ? "key" : "plate", c: g.item, g, x, z, y: th(g.item) }); } }
  L.shrines.forEach((c, k) => ents.push({ kind: "shrine", c, idx: k }));
  for (const h of L.hz) if (h.type !== "column") ents.push({ kind: "hz", hz: h, h: th(h.c) });
  for (const b of L.boulders) { const a = ctr(b.cells[0]), z = ctr(b.cells[b.cells.length - 1]); ents.push({ kind: "boulder", b, a, z, h: th(b.cells[0]), t: 0, len: Math.hypot(z[0] - a[0], z[1] - a[1]) }); }
}
function startLevel(li) {
  S.li = li; L = S.L = buildLevel(li); buildColliders(); prepLevel();
  if (renderer) buildWorld3D(); else buildEnts2D();
  const [sx, sz] = ctr(L.start);
  Object.assign(S, { x: sx, z: sz, y: th(L.start), vx: 0, vz: 0, vy: 0, ground: true, hearts: 3, keys: 0, gold: false, time: 0, shrine: L.start, lastSafe: L.start, inv: 0, hintT: 0, hintCd: 0, finale: 0, hits: 0, falls: 0, glide: 0 });
  S.eggs = new Set(); S.gatesOpen = new Set(); S.plates = new Set(); S.seen = new Uint8Array(L.N);
  runInit(); if (batMesh) batMesh.visible = false;
  S.dragon = li >= 1; S.dragonInit = 0; S.tutT = 0; S.scareT = 0; S.fogK = 0; S.bshk = 0; S.slide = 0; S.shake = 0; S.camY = undefined;
  S.tut = li === 0 && !save.tut ? 1 : 0; S.tutMove = 0;
  setMode("play"); updHud(); toast(L.name, 2.2); Snd.startMusic();
}
function setMode(m) {
  S.mode = m;
  if (m !== "play") { if (S.run) S.run.go = false; ptrs.clear(); gest = null; input.btnHeld = false; }
  for (const id of ["dm-menu", "dm-levels", "dm-pausec", "dm-done", "dm-story"]) $(id).hidden = true;
  const map = { menu: "dm-menu", levels: "dm-levels", pause: "dm-pausec", done: "dm-done", story: "dm-story" };
  if (map[m]) $(map[m]).hidden = false;
  stage.classList.toggle("dm-playing", m === "play");
}
function toast(t, s = 2) { const el = $("dm-toast"); el.textContent = t; el.classList.add("on"); S.msgT = s; }
function updHud() {
  if (!L) return;
  $("dm-eggs").textContent = S.eggs.size + "/" + L.eggs.length;
  $("dm-hearts").textContent = "♥".repeat(Math.max(0, S.hearts)) + "♡".repeat(Math.max(0, 3 - S.hearts));
  $("dm-keys").textContent = S.keys ? "🗝️" + (S.keys > 1 ? "×" + S.keys : "") : "";
  $("dm-gold").hidden = !S.gold;
  $("dm-lvl").textContent = "Level " + (S.li + 1);
}
const fmtT = (t) => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");

// ---------- physics ----------
function collide() {
  const c = cellAt(S.x, S.z), list = new Set();
  const i = Math.floor(S.x / CS), j = Math.floor(S.z / CS);
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const x = i + di, z = j + dj; if (x >= 0 && z >= 0 && x < L.W && z < L.H) for (const b of buckets[z * L.W + x]) list.add(b); }
  for (let it = 0; it < 2; it++) for (const b of list) {
    if (b.gate && S.gatesOpen.has(b.gate.id)) continue;
    if (b.block && (S.y >= b.top - 0.12 || (b.dyn && !b.active))) continue;
    const px = clamp(S.x, b.x0, b.x1), pz = clamp(S.z, b.z0, b.z1), dx = S.x - px, dz = S.z - pz, d2 = dx * dx + dz * dz;
    if (d2 >= HR * HR) continue;
    if (d2 > 1e-8) { const d = Math.sqrt(d2), push = HR - d; S.x += (dx / d) * push; S.z += (dz / d) * push; if (Math.abs(dx) > Math.abs(dz)) S.vx *= 0.3; else S.vz *= 0.3; }
    else { // centre inside the box: leave along the shortest side
      const o = [S.x - b.x0 + HR, b.x1 - S.x + HR, S.z - b.z0 + HR, b.z1 - S.z + HR], m = Math.min(...o);
      if (m === o[0]) S.x = b.x0 - HR; else if (m === o[1]) S.x = b.x1 + HR; else if (m === o[2]) S.z = b.z0 - HR; else S.z = b.z1 + HR;
    }
  }
  if (c < 0) { S.x = clamp(S.x, 0.5, L.W * CS - 0.5); S.z = clamp(S.z, 0.5, L.H * CS - 0.5); }
}
function floorUnder() {
  let g = groundAt(S.x, S.z);
  for (const b of blocks) if ((!b.dyn || b.active) && S.x > b.x0 - 0.2 && S.x < b.x1 + 0.2 && S.z > b.z0 - 0.2 && S.z < b.z1 + 0.2 && S.y >= b.top - 0.15) g = Math.max(g, b.top);
  return g;
}
function physics(dt) {
  const rs = runSteer(dt), wx = rs.wx, wz = rs.wz, mag = rs.mag;
  if (rs.jump) input.jumpQueued = true;
  const acc = S.ground ? 14 : mag < 0.15 ? 0.35 : 6, spd = SPEED * (S.slide > 0 ? 1.12 : 1); // in the air Anna keeps her momentum
  S.vx = lerp(S.vx, wx * spd, Math.min(1, acc * dt)); S.vz = lerp(S.vz, wz * spd, Math.min(1, acc * dt));
  S.yaw += angDiff(S.yaw, rdir(S.run.dir)) * Math.min(1, 9 * dt);
  S.camYaw += angDiff(S.camYaw, S.yaw) * Math.min(1, 3.4 * dt);
  if (mag > 0.15) S.idleT = 0; else S.idleT += dt;
  S.x += S.vx * dt; S.z += S.vz * dt;
  collide();
  // jump (coyote time + buffer), cloak glide when holding jump while falling
  if (input.jumpQueued) { S.jbuf = 0.16; input.jumpQueued = false; }
  S.jbuf -= dt; S.coyote -= dt;
  if (S.jbuf > 0 && (S.ground || S.coyote > 0)) {
    // the jump always travels: full run speed in the held direction, or forward the way Anna faces
    const hl = Math.hypot(wx, wz);
    if (mag > 0.15 && hl > 1e-3 && S.run.go) { S.vx = (wx / hl) * SPEED; S.vz = (wz / hl) * SPEED; } else { S.vx = -Math.sin(S.yaw) * SPEED; S.vz = -Math.cos(S.yaw) * SPEED; }
    S.vy = JUMPV; S.ground = false; S.coyote = 0; S.jbuf = 0; S.glide = 0; Snd.jump(); if (S.tut === 2) S.tutJ = 1; }
  const g = floorUnder();
  if (S.ground) {
    if (g < S.y - 0.55) { S.ground = false; S.coyote = 0.12; S.vy = 0; }
    else S.y = g;
  }
  if (!S.ground) {
    S.vy -= GRAV * dt;
    if (S.vy < 0 && (input.jumpHeld || (S.auto && S.autoGlide)) && S.glide < 1.1) { S.glide += dt; S.vy = Math.max(S.vy, -2.6); }
    S.y += S.vy * dt;
    if (S.y <= g && S.vy <= 0 && g > -50) { if (S.vy < -6) { S.land = 0.12; Snd.land(); } S.y = g; S.vy = 0; S.ground = true; }
  }
  const c = cellAt(S.x, S.z);
  if (c >= 0 && S.ground && !hzByCell.has(c)) S.lastSafe = c;
  if (c >= 0 && S.y < th(c) - 2.6) fallOut();
  // reveal map around Anna
  if (c >= 0) { S.seen[c] = 1; for (let d = 0; d < 4; d++) if (L.isOpen(c, d)) S.seen[L.nb(c, d)] = 1; }
  // footsteps + anim
  const sp = Math.hypot(S.vx, S.vz);
  if (S.ground && sp > 0.6) { S.anim += (sp * dt) / 3.4; S.stepT -= dt * sp; if (S.stepT < 0) { S.stepT = 1.7; Snd.step(); } }
  if (S.tut === 1) { S.tutMove += sp * dt; if (S.tutMove > 4) S.tut = 2; }
}
function fallOut() { S.falls++; Snd.fall(); flash(); S.hearts--; respawn(S.hearts <= 0 ? S.shrine : S.lastSafe); if (S.hearts <= 0) { S.hearts = 3; toast("Anna rests at the shrine", 2); } else toast("Careful! Jump the gaps", 1.6); updHud(); }
function respawn(c) { if (S.run) { S.run.tgt = c; S.run.go = false; S.run.wait = true; } const [x, z] = ctr(c); S.x = x; S.z = z; S.y = th(c); S.vx = S.vz = S.vy = 0; S.ground = true; S.inv = 1.2; }
function flash() { S.flash = 0.35; }
function hurt(fromX, fromZ) {
  if (S.inv > 0) return; S.hits++; S.hearts--; S.inv = 1.3; Snd.hurt(); flash();
  const dx = S.x - fromX, dz = S.z - fromZ, d = Math.hypot(dx, dz) || 1; S.vx = (dx / d) * 7; S.vz = (dz / d) * 7; S.vy = 4.5; S.ground = false;
  if (S.hearts <= 0) { S.hearts = 3; respawn(S.shrine); toast("Anna rests at the shrine", 2); }
  updHud();
}

// ---------- hazards and pickups ----------
const hzState = (hz, t) => {
  if (hz.type === "spikes") { const p = (t * 0.36 + hz.ph) % 1; return p < 0.55 ? 0 : p < 0.62 ? (p - 0.55) / 0.07 : p < 0.9 ? 1 : 1 - (p - 0.9) / 0.1; }
  if (hz.type === "fire") { const p = (t * 0.3 + hz.ph) % 1; return p < 0.55 ? 0 : p < 0.6 ? 0.5 : 1; }
  if (hz.type === "pend") return Math.sin(t * 1.9 + hz.ph);
  return 0;
};
function updateWorld(dt) {
  const t = S.t, hc = cellAt(S.x, S.z);
  updScare(dt);
  for (const e of ents) {
    if (e.kind === "egg" || e.kind === "gold" || e.kind === "key") {
      if (e.got) continue;
      if (e.obj) { e.obj.position.y = e.y + 0.95 + Math.sin(t * 2.2 + e.c) * 0.14; e.obj.children[0].material.opacity = 0.65 + Math.sin(t * 3 + e.c) * 0.2; }
      if (Math.hypot(S.x - e.x, S.z - e.z) < 1.05 && Math.abs(S.y - e.y) < 1.6) {
        e.got = true; if (e.obj) e.obj.visible = false;
        if (e.kind === "egg") { S.eggs.add(e.c); Snd.egg(); toast(S.eggs.size === L.eggs.length ? "All dragon eggs! Go to the glowing altar" : "Dragon egg " + S.eggs.size + "/" + L.eggs.length, 1.8); if (S.tut === 3) S.tut = 4; }
        else if (e.kind === "gold") { S.gold = true; Snd.gold(); toast("Golden egg: bonus star!", 2); }
        else { S.keys++; Snd.key(); toast("Rune key! Find the rune gate", 2); }
        updHud();
      }
    } else if (e.kind === "gate") {
      const g = e.g;
      if (!S.gatesOpen.has(g.id) && g.type === "key" && S.keys > 0) { const [cx, cz] = ctr(g.c); const ex = cx + DIRS[g.d][0] * CS / 2, ez = cz + DIRS[g.d][1] * CS / 2; if (Math.hypot(S.x - ex, S.z - ez) < 2.6) { S.keys--; openGate(g); } }
      if (S.gatesOpen.has(g.id) && e.open < 1) { e.open = Math.min(1, e.open + dt * 0.8); if (e.obj) e.obj.position.y = th(g.c) - e.open * (WH + 0.1); }
    } else if (e.kind === "plate") {
      if (!S.plates.has(e.g.id) && Math.hypot(S.x - e.x, S.z - e.z) < 1.1 && S.ground) { S.plates.add(e.g.id); Snd.plate(); if (e.obj) { e.obj.position.y -= 0.08; e.glow.visible = false; } openGate(e.g, true); }
    } else if (e.kind === "shrine") {
      if (hc === e.c && S.shrine !== e.c) { S.shrine = e.c; Snd.shrine(); toast("Shrine lit: checkpoint", 1.5); }
      if (e.halo) { const on = S.shrine === e.c; e.halo.material.opacity = on ? 0.9 + Math.sin(t * 4) * 0.1 : 0.3; e.halo.scale.setScalar(on ? 3.2 : 2.2); }
    } else if (e.kind === "boulder") {
      const u = (t + e.off) % e.per, cyc = Math.floor((t + e.off) / e.per), roll = u < e.tr;
      if (roll && e.cyc !== cyc) { e.cyc = cyc; if (Math.hypot(S.x - e.a[0], S.z - e.a[1]) < 24) Snd.rumble(); }
      e.rolling = roll;
      if (roll) {
        const d = u * e.vb; e.x = e.a[0] + e.ux * d; e.zz = e.a[1] + e.uz * d;
        if (e.obj) { e.obj.visible = true; e.obj.position.set(e.x, e.h + 0.78, e.zz); if (e.ux || e.uz) { if (Math.abs(e.uz) > 0.5) e.obj.rotation.x = Math.sign(e.uz) * d / 0.78; else e.obj.rotation.z = -Math.sign(e.ux) * d / 0.78; } }
        if (Math.hypot(S.x - e.x, S.z - e.zz) < 0.78 + HR && S.y < e.h + 1.15) hurt(e.x, e.zz);
      } else if (e.obj) e.obj.visible = false;
    } else if (e.kind === "hz") {
      const hz = e.hz, [cx, cz] = ctr(hz.c), st = hzState(hz, t), al = hz.axis === 0 ? S.z - cz : S.x - cx, la = hz.axis === 0 ? S.x - cx : S.z - cz, inCell = hc === hz.c;
      if (hz.type === "spikes") { if (e.obj) e.obj.position.y = e.h - 0.45 + st * 0.8; if (inCell && st > 0.5 && Math.abs(al) < 1.5 && S.y < e.h + 0.55) hurt(S.x + S.vx * 0.2 + 0.001, S.z + S.vz * 0.2); }
      else if (hz.type === "pend") { const ang = st * 0.36; if (e.obj) e.obj.rotation.z = ang; const bl = Math.sin(ang) * 4.6; if (inCell && Math.abs(al) < 0.55 && Math.abs(la + bl * (hz.axis === 0 ? -1 : 1)) < 0.75 && S.y < e.h + 1.2) hurt(S.x + S.vx * 0.2 + 0.001, S.z + S.vz * 0.2); }
      else if (hz.type === "fire") {
        if (e.obj) { const pos = e.obj.geometry.attributes.position, on = st; e.obj.visible = on > 0; if (on > 0) { for (let k = 0; k < e.n; k++) { const f = ((k / e.n) + t * 1.7) % 1, s = (k % 2 ? 1 : -1), l = s * (1.5 - f * 1.5 * on); const wob = Math.sin(t * 13 + k) * 0.15; pos.setXYZ(k, e.cx + (hz.axis === 0 ? l : wob), e.h + 0.9 + f * 0.5 + wob, e.cz + (hz.axis === 0 ? wob : l)); } pos.needsUpdate = true; e.obj.material.size = 0.7 + on * 0.5; } }
        if (inCell && st > 0.9 && Math.abs(al) < 0.7 && S.y < e.h + 1.7) hurt(S.x + S.vx * 0.2 + 0.001, S.z + S.vz * 0.2);
      } else if (hz.type === "fall") {
        const q = t + hz.ph, u = q % FALLT, cyc = Math.floor(q / FALLT), near = Math.hypot(S.x - cx, S.z - cz) < 16;
        if (u >= 1.2 && e.cyc !== cyc) { e.cyc = cyc; if (near) Snd.creak(); }
        const lying = u >= 2.65 && u < 4.8, b = hz.col;
        if (lying && !b.active) { if (near) { Snd.thud(); S.shake = Math.max(S.shake || 0, 0.25); } if (inCell && Math.abs(al) < 1.0 && S.y < (e.h || 0) + 1.0) hurt(S.x + S.vx * 0.2 + 0.001, S.z + S.vz * 0.2); }
        b.active = lying;
        if (e.piv) {
          let a = 0; if (u < 1.2) a = Math.sin(t * 3) * 0.006; else if (u < 2.3) a = 0.12 * ((u - 1.2) / 1.1) + Math.sin(t * 22) * 0.008; else if (u < 2.65) { const w = (u - 2.3) / 0.35; a = 0.12 + (Math.PI / 2 - 0.12) * w * w; } else a = Math.PI / 2;
          e.piv.rotation.z = a; e.piv.visible = u < 5.4; e.piv.position.y = u < 0.8 ? 0.4 - 3.6 * (1 - u / 0.8) : u >= 4.8 ? 0.4 - (u - 4.8) * 1.6 : 0.4;
          e.shw.material.opacity = u < 1.2 ? 0 : u < 2.65 ? 0.15 + 0.5 * ((u - 1.2) / 1.45) : u < 4.8 ? 0.3 : 0;
        }
      }
    } else if (e.kind === "altar") {
      const ready = S.eggs.size === L.eggs.length;
      if (lightPillar) lightPillar.material.opacity = ready ? 0.32 + Math.sin(t * 3) * 0.08 : 0.06;
    }
  }
  if (hc === L.altar && S.eggs.size === L.eggs.length && S.mode === "play" && !S.finale) levelDone();
  if (S.tut === 2 && S.tutJ) S.tut = 3;
}
function openGate(g, remote) { if (S.gatesOpen.has(g.id)) return; S.gatesOpen.add(g.id); Snd.gate(); toast(remote ? "A rune gate rumbles open somewhere…" : "The rune gate opens!", 2.2); updHud(); }

// ---------- paths: hint trail and autopilot ----------
function passable(c, n) {
  const g = L.gates.find((x) => (x.c === c && x.n === n) || (x.c === n && x.n === c));
  return !g || S.gatesOpen.has(g.id) || (g.type === "key" && S.keys > 0);
}
function targets(withGold) {
  const out = [];
  for (const e of ents) {
    if ((e.kind === "egg" || (withGold && e.kind === "gold")) && !e.got) out.push(e.c);
    if (e.kind === "key" && !e.got && !S.gatesOpen.has(e.g.id)) out.push(e.c);
    if (e.kind === "plate" && !S.plates.has(e.g.id)) out.push(e.c);
  }
  if (S.eggs.size === L.eggs.length) out.push(L.altar);
  return out;
}
function pathTo(withGold) {
  const from = cellAt(S.x, S.z); if (from < 0) return null;
  const want = new Set(targets(withGold)); if (!want.size) return null;
  const par = new Int32Array(L.N).fill(-2), q = [from]; par[from] = -1;
  for (let k = 0; k < q.length; k++) {
    const c = q[k];
    if (want.has(c)) { const p = []; for (let x = c; x >= 0; x = par[x]) p.unshift(x); return p; }
    for (let d = 0; d < 4; d++) { if (!L.isOpen(c, d)) continue; const n = L.nb(c, d); if (par[n] !== -2 || !passable(c, n)) continue; par[n] = c; q.push(n); }
  }
  return null;
}
function useHint() {
  if (S.hintCd > 0 || S.mode !== "play") return;
  const p = pathTo(false); if (!p) return;
  S.hintPath = p; S.hintT = 7; S.hintCd = 12; Snd.chirp(); if (S.tut === 3) S.tut = 3.5;
  if (hintPts) {
    const arr = hintPts.geometry.attributes.position.array; let k = 0;
    const pts = [[S.x, S.z]].concat(p.slice(1).map(ctr));
    for (let s = 0; s < pts.length - 1 && k < 400; s++) { const [ax, az] = pts[s], [bx, bz] = pts[s + 1], len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / 0.7)); for (let u = 0; u < n && k < 400; u++) { const x = lerp(ax, bx, u / n), z = lerp(az, bz, u / n); arr[k * 3] = x; arr[k * 3 + 1] = Math.max(groundAt(x, z), th(p[Math.min(p.length - 1, s)])) + 0.45; arr[k * 3 + 2] = z; k++; } }
    hintPts.geometry.setDrawRange(0, k); hintPts.geometry.attributes.position.needsUpdate = true;
  }
}
let autoPath = null, autoT = 0;
// ---------- level complete, story ----------
function levelDone() {
  const li = S.li, stars = 1 + (S.time <= Math.round(L.par * 1.35) ? 1 : 0) + (S.gold ? 1 : 0);
  save.s[li] = Math.max(save.s[li] || 0, stars); save.t[li] = Math.min(save.t[li] || 1e9, Math.round(S.time)); save.u = Math.max(save.u, Math.min(LEVELS.length, li + 2)); if (li === 0) save.tut = 1; persist();
  Snd.win(); S.tut = 0;
  $("dm-stars").textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
  $("dm-dtitle").textContent = L.name + " cleared!";
  $("dm-dstats").innerHTML = "Time <b>" + fmtT(S.time) + "</b> (star under " + fmtT(Math.round(L.par * 1.35)) + ") · Eggs <b>" + S.eggs.size + "/" + L.eggs.length + "</b> · Golden egg " + (S.gold ? "<b>✓</b>" : "✗");
  $("dm-next").hidden = li >= LEVELS.length - 1;
  if (li === LEVELS.length - 1) { S.finale = 0.001; S.mode = "finale"; Snd.roar(); return; }
  if (li === 0) { story("hatch"); return; }
  setMode("done");
}
function story(kind) {
  const img = $("dm-simg");
  if (kind === "hatch") { img.src = BASE + "dragon-baby-1.webp"; $("dm-stitle").textContent = "A dragon egg hatched!"; $("dm-stext").textContent = "Meet Ember, a baby dragon. Ember follows Anna through the ruins and grows with every level. Tap 💡 and Ember shows the way to the next egg."; S.after = "done"; }
  else { img.src = BASE + "dragon-big.webp"; $("dm-stitle").textContent = "The Lost Dragon awakens!"; $("dm-stext").textContent = "Anna brought every egg home. The great dragon of the ruins opens its eyes, and Ember flies up to meet it. You finished all " + LEVELS.length + " levels. Can you collect every star?"; S.after = "menu"; }
  setMode("story");
}

// ---------- render ----------
let camDist = 6.8, camPitch = 0.72;
function render3D(dt) {
  const t = S.t;
  const rel = angDiff(S.camYaw, S.yaw), ar = Math.abs(rel), hkey = ar < 0.4 ? "back" : ar < 1.15 ? "back34" : ar < 1.95 ? "side" : "front34", hs = HSET[hkey];
  let fr = hs.idle;
  if (!S.ground) fr = hs.air; else if (S.land > 0) fr = hs.idle; else if (Math.hypot(S.vx, S.vz) > 0.6) fr = Math.floor(S.anim * 16) % 16;
  S.land -= dt;
  const htx = heroTexs[hkey]; heroMesh.material.map = htx; htx.offset.set((fr % 8) / 8, 1 - (Math.floor(fr / 8) + 1) / 2);
  const hh = hs.ch * UPP; heroMesh.scale.set(hs.cw * UPP * (rel < -0.05 ? -1 : 1), hh * (S.slide > 0 ? 0.62 : 1), 1);
  heroMesh.position.set(S.x, S.y - 0.03, S.z); heroMesh.rotation.order = "YXZ"; heroMesh.rotation.y = S.camYaw; heroMesh.rotation.x = 0.1;
  const latV = S.vx * Math.cos(S.camYaw) - S.vz * Math.sin(S.camYaw); heroMesh.rotation.z = lerp(heroMesh.rotation.z, -latV * 0.035, Math.min(1, dt * 8));
  heroMesh.visible = S.mode !== "menu" && !(S.inv > 0 && Math.floor(S.inv * 12) % 2);
  { const cdx = S.x - camera.position.x, cdz = S.z - camera.position.z, cl = Math.hypot(cdx, cdz) || 1; heroGlow.visible = heroMesh.visible; heroGlow.scale.set(hs.cw * UPP * 1.5, hh * 1.15, 1); heroGlow.position.set(S.x + (cdx / cl) * 0.4, S.y + hh * 0.5, S.z + (cdz / cl) * 0.4); }
  const gy = floorUnder(); shadowMesh.visible = gy > -50 && S.mode !== "menu"; shadowMesh.position.set(S.x, gy + 0.03, S.z); shadowMesh.scale.setScalar(clamp(1 - (S.y - gy) * 0.18, 0.4, 1));
  // Ember the dragon
  dragonSpr.visible = S.dragon && S.mode !== "menu";
  if (dragonSpr.visible) {
    const sc = 0.62 + S.li * 0.055, fx = -Math.sin(S.camYaw), fz = -Math.cos(S.camYaw), rx = Math.cos(S.camYaw), rz = -Math.sin(S.camYaw);
    let tx = S.x + rx * 1.25 + fx * 0.6, tz = S.z + rz * 1.25 + fz * 0.6, ty = S.y + 2.3 + Math.sin(t * 2.4) * 0.18, sit = S.idleT > 3 && S.ground && !S.hintT;
    if (S.hintT > 0 && S.hintPath && S.hintPath.length > 1) { const c = S.hintPath[Math.min(2, S.hintPath.length - 1)], [hx, hz] = ctr(c); tx = hx; tz = hz; ty = th(c) + 2.2; }
    if (sit) { tx = S.x + rx * 1.0; tz = S.z + rz * 1.0; ty = S.y + 0.62 * sc; }
    const p = dragonSpr.position; if (!S.dragonInit) { p.set(tx, ty, tz); S.dragonInit = 1; }
    p.x = lerp(p.x, tx, Math.min(1, dt * 3)); p.y = lerp(p.y, ty, Math.min(1, dt * 3)); p.z = lerp(p.z, tz, Math.min(1, dt * 3));
    dragonTex.offset.x = (sit ? 2 : Math.floor(t * 7) % 2) / 3; dragonSpr.scale.set(sc * 1.6, sc * 1.0, 1);
  }
  if (hintPts) { hintPts.visible = S.hintT > 0; hintPts.material.opacity = clamp(S.hintT, 0, 1) * (0.7 + Math.sin(t * 6) * 0.3); }
  if (sparkles) sparkles.material.opacity = 0.75 + Math.sin(t * 2.7) * 0.25;
  sun.position.set(S.x - 30, S.y + 40, S.z - 12); sun.target.position.set(S.x, S.y, S.z);
  scene.userData.sky.position.x = L ? L.W * CS / 2 : 0; scene.userData.sky.position.z = L ? L.H * CS / 2 : 0; for (const m of [scene.userData.mist, scene.userData.mist2]) { m.position.x = scene.userData.sky.position.x; m.position.z = scene.userData.sky.position.z; }
  // low chase camera: just behind and above Anna, looking down the path; walls in the way clip instead of lifting the camera
  const fx = -Math.sin(S.camYaw), fz = -Math.cos(S.camYaw);
  S.camY = S.camY === undefined || !isFinite(S.camY) ? S.y : lerp(S.camY, S.y, Math.min(1, dt * 7));
  const tgt = new THREE.Vector3(S.x, S.camY + 1.7, S.z), look = new THREE.Vector3(S.x + fx * 6, S.camY + 0.95, S.z + fz * 6);
  let back = 3.1, rise = 0.65;
  if (S.mode === "finale" && bigDragon) { const [ax, az] = ctr(L.altar); S.finale += dt; bigDragon.material.opacity = clamp(S.finale / 1.5, 0, 1); bigDragon.position.y = lerp(th(L.altar) - 6, th(L.altar) + 5.2, clamp(S.finale / 2.5, 0, 1)); tgt.set(ax, th(L.altar) + 3.5, az); look.set(ax, th(L.altar) + 3.3, az); back = 11; rise = 3; if (S.finale > 4.2) { S.finale = 0; story("final"); } }
  const dirv = new THREE.Vector3(-fx * back, rise, -fz * back), full = dirv.length(); dirv.divideScalar(full);
  let dist = full;
  let nearT = 0.1;
  if (wallMesh && S.mode !== "finale") { ray.set(tgt, dirv); ray.near = 0; ray.far = full; const hit = ray.intersectObject(wallMesh, false)[0]; if (hit) nearT = Math.min(full - hit.distance + 0.12, full - 0.55); } // walls between camera and Anna are cut away, never lift the camera
  camDist = dist;
  if (Math.abs(camera.near - nearT) > 0.02) { camera.near = lerp(camera.near, nearT, Math.min(1, dt * 14)); camera.updateProjectionMatrix(); }
  camera.position.copy(tgt).addScaledVector(dirv, camDist);
  if (S.shake > 0) { const a = 0.09 * Math.min(1, S.shake / 0.2); camera.position.x += (Math.random() - 0.5) * a; camera.position.y += (Math.random() - 0.5) * a; camera.position.z += (Math.random() - 0.5) * a; }
  camera.lookAt(look);
  const fk = S.fogK || 0; scene.fog.near = lerp(3, 0.6, fk); scene.fog.far = lerp(fogFar, 7.5, fk);
  updStreaks(dt);
  renderer.render(scene, camera);
}
function render2D() {
  const g = ctx2d, w = canvas.width, h = canvas.height, sc = Math.min(w, h) / (CS * 4.2);
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = "#2a1a0e"; g.fillRect(0, 0, w, h);
  if (!L) return;
  g.setTransform(sc, 0, 0, sc, w / 2 - S.x * sc, h / 2 - S.z * sc);
  for (let c = 0; c < L.N; c++) { const i = c % L.W, j = (c / L.W) | 0; g.fillStyle = ["#c89a5f", "#d6ab70", "#e2bd84", "#edcf98"][L.tier[c]]; g.fillRect(i * CS, j * CS, CS, CS); if (L.ramp[c]) { g.fillStyle = "rgba(90,60,30,.25)"; for (let k = 0; k < 6; k++) g.fillRect(i * CS + 0.3, j * CS + k * 0.66, CS - 0.6, 0.12); } }
  for (const hz of L.hz) { const [cx, cz] = ctr(hz.c), st = hzState(hz, S.t);
    if (hz.type === "gap") { g.fillStyle = "#2a1608"; hz.axis === 0 ? g.fillRect(cx - CS / 2, cz - GAPW / 2, CS, GAPW) : g.fillRect(cx - GAPW / 2, cz - CS / 2, GAPW, CS); }
    if (hz.type === "spikes") { g.fillStyle = st > 0.5 ? "#555" : "rgba(80,80,80,.3)"; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { g.beginPath(); g.arc(cx + a * 0.6, cz + b * 0.55, 0.14, 0, 7); g.fill(); } }
    if (hz.type === "fire" && st > 0.5) { g.fillStyle = "rgba(255,120,20,.8)"; hz.axis === 0 ? g.fillRect(cx - 1.7, cz - 0.4, 3.4, 0.8) : g.fillRect(cx - 0.4, cz - 1.7, 0.8, 3.4); }
    if (hz.type === "pend") { const bl = Math.sin(st * 0.36) * 4.6; g.fillStyle = "#8a6a3a"; hz.axis === 0 ? g.fillRect(cx + bl - 0.5, cz - 0.1, 1, 0.2) : g.fillRect(cx - 0.1, cz - bl - 0.5, 0.2, 1); } }
  g.fillStyle = "#7a5a3a"; for (const b of colliders) { if ((b.gate && S.gatesOpen.has(b.gate.id)) || (b.dyn && !b.active)) continue; g.fillStyle = b.gate ? "#3aa0d0" : b.block ? "#9c8a6a" : "#7a5634"; g.fillRect(b.x0, b.z0, b.x1 - b.x0, b.z1 - b.z0); }
  const di = (img, i, n, x, z, s) => { if (!img) return; const fw = img.width / n; g.drawImage(img, i * fw, 0, fw, img.height, x - s / 2, z - s * img.height / fw / 2, s, s * img.height / fw); };
  for (const e of ents) { if (e.got) continue;
    if (e.kind === "egg") di(IMG.eggs, e.c % 2, 3, e.x, e.z, 0.9); if (e.kind === "gold") di(IMG.eggs, 2, 3, e.x, e.z, 0.9); if (e.kind === "key") di(IMG.props, 5, 6, e.x, e.z, 1.1);
    if (e.kind === "plate" && !S.plates.has(e.g.id)) { g.fillStyle = "#6fc6ff"; g.beginPath(); g.arc(e.x, e.z, 0.9, 0, 7); g.fill(); }
    if (e.kind === "boulder" && e.x !== undefined) { g.fillStyle = "#8c7a60"; g.beginPath(); g.arc(e.x, e.zz, 0.78, 0, 7); g.fill(); }
    if (e.kind === "shrine") { const [x, z] = ctr(e.c); g.fillStyle = S.shrine === e.c ? "#9fe0ff" : "#c8b080"; g.beginPath(); g.arc(x + 1.2, z + 1.2, 0.35, 0, 7); g.fill(); } }
  { const [ax, az] = ctr(L.altar); di(IMG.props, 0, 6, ax, az, 2.2); }
  if (S.hintT > 0 && S.hintPath) { g.strokeStyle = "rgba(255,210,120,.9)"; g.lineWidth = 0.25; g.setLineDash([0.4, 0.4]); g.beginPath(); g.moveTo(S.x, S.z); for (const c of S.hintPath.slice(1)) { const [x, z] = ctr(c); g.lineTo(x, z); } g.stroke(); g.setLineDash([]); }
  const hs = HSET.back34, fr = !S.ground ? hs.air : Math.hypot(S.vx, S.vz) > 0.6 ? Math.floor(S.anim * 16) % 16 : hs.idle;
  if (!(S.inv > 0 && Math.floor(S.inv * 12) % 2)) { const sz = 2.7, w = sz * hs.cw / hs.ch; g.drawImage(IMG.hback34, (fr % 8) * hs.cw, Math.floor(fr / 8) * hs.ch, hs.cw, hs.ch, S.x - w / 2, S.z - sz * 0.9, w, sz); }
  if (S.dragon) di(IMG.dragon, Math.floor(S.t * 7) % 2, 3, S.x + 1.2, S.z - 1.0, 1.4);
}
let mapT = 0;
function drawMap() {
  const cv = $("dm-map"), big = cv.classList.contains("big"), px = big ? 300 : 150; if (cv.width !== px) { cv.width = px; cv.height = px; }
  const g = cv.getContext("2d"), s = (px - 10) / Math.max(L.W, L.H), ox = (px - s * L.W) / 2, oz = (px - s * L.H) / 2;
  g.clearRect(0, 0, px, px); g.fillStyle = "rgba(30,18,8,.55)"; g.fillRect(0, 0, px, px);
  for (let c = 0; c < L.N; c++) { if (!S.seen[c]) continue; const i = c % L.W, j = (c / L.W) | 0, x = ox + i * s, y = oz + j * s;
    g.fillStyle = ["#b88a50", "#cfa268", "#e0b97f", "#efd39c"][L.tier[c]]; g.fillRect(x, y, s, s);
    g.fillStyle = "#3a2410"; const wv = Math.max(1, s * 0.14);
    if (!L.isOpen(c, 0)) g.fillRect(x, y, s, wv); if (!L.isOpen(c, 2)) g.fillRect(x, y + s - wv, s, wv); if (!L.isOpen(c, 3)) g.fillRect(x, y, wv, s); if (!L.isOpen(c, 1)) g.fillRect(x + s - wv, y, wv, s);
    if (L.ramp[c]) { g.fillStyle = "rgba(60,40,20,.35)"; g.fillRect(x + s * 0.3, y + s * 0.3, s * 0.4, s * 0.4); }
  }
  const dot = (c, col, r) => { if (c < 0 || !S.seen[c]) return; const i = c % L.W, j = (c / L.W) | 0; g.fillStyle = col; g.beginPath(); g.arc(ox + (i + 0.5) * s, oz + (j + 0.5) * s, r * s, 0, 7); g.fill(); };
  for (const e of ents) { if (e.got) continue; if (e.kind === "egg") dot(e.c, "#3ddc84", 0.22); if (e.kind === "gold") dot(e.c, "#ffd84e", 0.22); if (e.kind === "key") dot(e.c, "#6fd0ff", 0.2); if (e.kind === "plate" && !S.plates.has(e.g.id)) dot(e.c, "#6fd0ff", 0.25); }
  for (const gt of L.gates) if (!S.gatesOpen.has(gt.id) && S.seen[gt.c]) { const i = gt.c % L.W, j = (gt.c / L.W) | 0; g.fillStyle = "#3aa0ff"; const x = ox + (i + 0.5 + DIRS[gt.d][0] * 0.5) * s, y = oz + (j + 0.5 + DIRS[gt.d][1] * 0.5) * s; g.fillRect(x - s * 0.3, y - s * 0.3, s * 0.6, s * 0.6); }
  dot(L.altar, S.eggs.size === L.eggs.length ? "#fff3b0" : "#d0a0ff", 0.3);
  const hx = ox + (S.x / CS) * s, hy = oz + (S.z / CS) * s, yw = renderer ? S.camYaw : 0;
  g.save(); g.translate(hx, hy); g.rotate(-yw); g.fillStyle = "#fff"; g.strokeStyle = "#000"; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -s * 0.45); g.lineTo(s * 0.3, s * 0.3); g.lineTo(-s * 0.3, s * 0.3); g.closePath(); g.fill(); g.stroke(); g.restore();
}

// ---------- input: one-finger runner controls (swipe to turn, swipe up to jump, tap to stop or go) ----------
const KEYMAP = { KeyW: "go", ArrowUp: "go", KeyS: "back", ArrowDown: "back", KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right" };
function readInput(dt) { input.jumpHeld = input.keys.has("Space") || input.btnHeld || false; S.slide = Math.max(0, (S.slide || 0) - dt); S.shake = Math.max(0, (S.shake || 0) - dt); }
addEventListener("keydown", (e) => {
  if (S.mode !== "play") { if ((e.code === "Escape" || e.code === "KeyP") && S.mode === "pause") { setMode("play"); e.preventDefault(); } return; }
  if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
  if (e.code === "Space" && !e.repeat) input.jumpQueued = true;
  if (!e.repeat && KEYMAP[e.code]) { const k = KEYMAP[e.code]; if (k === "go") tapGo(); else if (k === "left") doTurn(-1); else if (k === "right") doTurn(1); else doBack(); }
  if (e.code === "KeyH") useHint();
  if (e.code === "KeyM") toggleMute();
  if (e.code === "Escape" || e.code === "KeyP") pause();
  input.keys.add(e.code); Snd.init();
});
addEventListener("keyup", (e) => input.keys.delete(e.code));
addEventListener("blur", () => { input.keys.clear(); input.btnHeld = false; if (S.mode === "play") pause(); });
document.addEventListener("visibilitychange", () => { if (document.hidden && S.mode === "play") pause(); });
const ptrs = new Map();
let gest = null;
const SWIPE_PX = 24;
const BACK = (d) => (d + 2) & 3;
const rdir = (d) => Math.atan2(-DIRS[d][0], -DIRS[d][1]);
// swipe: up = jump, down = slide (or turn round when stopped), left/right = turn at the next junction (2D mode: absolute directions)
function swipe(dx, dy) {
  if (S.mode !== "play") return;
  if (!renderer) {
    const d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0), rel = (d - S.run.dir + 4) & 3;
    if (rel === 0) tapGo(true); else if (rel === 1) doTurn(1); else if (rel === 3) doTurn(-1); else uTurn();
    return;
  }
  if (Math.abs(dy) >= Math.abs(dx)) { if (dy < 0) input.jumpQueued = true; else doBack(); }
  else doTurn(dx > 0 ? 1 : -1);
}
function onTap() { tapGo(false); }
stage.addEventListener("pointerdown", (e) => {
  if (S.mode !== "play" || e.target.closest("button, .dm-card, #dm-map")) return;
  Snd.init(); e.preventDefault();
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (!gest) gest = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: performance.now(), done: false };
  try { stage.setPointerCapture(e.pointerId); } catch (er) {}
});
stage.addEventListener("pointermove", (e) => {
  if (gest && !gest.done && gest.id === e.pointerId) { const dx = e.clientX - gest.x0, dy = e.clientY - gest.y0; if (Math.hypot(dx, dy) > SWIPE_PX) { gest.done = true; swipe(dx, dy); } }
});
const endPtr = (e) => {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.delete(e.pointerId);
  if (gest && gest.id === e.pointerId) {
    if (!gest.done && e.type === "pointerup" && Math.hypot(e.clientX - gest.x0, e.clientY - gest.y0) < 14 && performance.now() - gest.t0 < 500) onTap();
    gest = null;
  }
};
stage.addEventListener("pointerup", endPtr); stage.addEventListener("pointercancel", endPtr);
const jb = $("dm-jump");
jb.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); Snd.init(); input.jumpQueued = true; input.btnHeld = true; });
for (const ev of ["pointerup", "pointercancel", "pointerleave"]) jb.addEventListener(ev, () => { input.btnHeld = false; });
$("dm-hint").addEventListener("click", (e) => { e.stopPropagation(); useHint(); });
$("dm-map").addEventListener("click", () => { $("dm-map").classList.toggle("big"); mapT = 0; });

// ---------- the runner: Anna follows the corridors by herself, you choose the turns ----------
function runInit() {
  let d0 = 0; while (d0 < 4 && !L.isOpen(L.start, d0)) d0++;
  S.run = { dir: d0, go: false, q: 0, qt: 0, tgt: L.start, wait: true, warned: 0 };
  S.yaw = S.camYaw = rdir(d0);
}
function exits(c, dir) { const o = []; for (let d = 0; d < 4; d++) { if (d === BACK(dir) || !L.isOpen(c, d)) continue; const n = L.nb(c, d); if (n >= 0 && passable(c, n)) o.push(d); } return o; }
function atCentre() { const [cx, cz] = ctr(S.run.tgt); return Math.hypot(S.x - cx, S.z - cz) < 0.6; }
function moveTo(d) { const r = S.run; r.dir = d; r.tgt = L.nb(r.tgt, d); r.go = true; r.wait = false; }
function tapGo(fromSwipe) {
  const r = S.run; if (S.mode !== "play" || !r) return;
  if (r.go && !fromSwipe) { r.go = false; r.wait = false; return; }          // tap while running = stop
  if (r.go) return;
  if (!atCentre()) { r.go = true; r.wait = false; return; }
  const o = exits(r.tgt, r.dir);
  if (o.includes(r.dir)) moveTo(r.dir); else if (o.length === 1) moveTo(o[0]);
  else if (!o.length) toast(L.deg(r.tgt) === 1 ? "Dead end: swipe down to turn round" : "The rune gate is locked. Find the key", 1.6);
  else toast("Swipe left or right to choose", 1.3);
}
function doTurn(s) {
  const r = S.run; if (S.mode !== "play" || !r) return;
  const td = (r.dir + s + 4) & 3;
  if (!r.go && atCentre()) {
    const n = L.isOpen(r.tgt, td) ? L.nb(r.tgt, td) : -1;
    if (n >= 0 && passable(r.tgt, n)) moveTo(td); else toast("A wall! Try the other way", 1.1);
  } else { r.q = s; r.qt = 1.6; }
}
function uTurn() {
  const r = S.run; if (S.mode !== "play" || !r) return;
  const bd = BACK(r.dir), n = L.isOpen(r.tgt, bd) ? L.nb(r.tgt, bd) : -1;
  if (n >= 0 && passable(r.tgt, n)) { r.dir = bd; r.tgt = n; r.go = true; r.wait = false; r.q = 0; } else toast("A wall behind you", 1.1);
}
function doBack() {
  const r = S.run; if (S.mode !== "play" || !r) return;
  if (r.go && S.ground && Math.hypot(S.vx, S.vz) > 1) { S.slide = 0.7; return; }  // swipe down while running = slide
  uTurn();
}
function hazardWait(nc, hc) {
  const chz = hzByCell.get(hc); if (chz && (chz.type === "spikes" || chz.type === "fire")) return false;
  const hz = nc >= 0 ? hzByCell.get(nc) : null; if (!hz) return false;
  const [hx, hz2] = ctr(nc), near = Math.hypot(S.x - hx, S.z - hz2) < 3.3;
  if (hz.type === "spikes" || hz.type === "fire") { const p = hz.type === "spikes" ? (S.t * 0.36 + hz.ph) % 1 : (S.t * 0.3 + hz.ph) % 1; return near && (p > 0.3 || p < 0.02); }
  if (hz.type === "fall") { if (hc === nc) return false; const u = (S.t + hz.ph) % FALLT; return near && u > 0.9 && u < 2.8; }
  return false;
}
function jumpAhead(dx, dz) {
  if (!S.ground) return false;
  for (const a of [0.7, 1.1]) { const ax = S.x + dx * a, az = S.z + dz * a; if (groundAt(ax, az) < S.y - 1) return true; for (const b of blocks) if ((!b.dyn || b.active) && ax > b.x0 && ax < b.x1 && az > b.z0 && az < b.z1 && S.y < b.top - 0.1) return true; }
  return false;
}
function boulderJump() {
  if (!S.ground) return false;
  for (const e of ents) if (e.kind === "boulder" && e.rolling) {
    const rx = S.x - e.x, rz = S.z - e.zz, along = rx * e.ux + rz * e.uz, perp = Math.abs(rx * e.uz - rz * e.ux);
    if (perp > 1.2 || along < 0.5 || along > 9) continue;
    const vc = e.vb - (S.vx * e.ux + S.vz * e.uz); if (vc < 2.5) continue;
    const tc = along / vc; if (tc < 0.44 && tc > 0.1) return true;
  }
  return false;
}
function runSteer(dt) {
  const r = S.run, none = { wx: 0, wz: 0, mag: 0, jump: false };
  if (!r || S.mode !== "play") return none;
  if (r.qt > 0) { r.qt -= dt; if (r.qt <= 0) r.q = 0; }
  let [tx, tz] = ctr(r.tgt), dx = tx - S.x, dz = tz - S.z, dl = Math.hypot(dx, dz);
  if (r.go && dl < 0.4) {                                                     // reached the middle of a cell: decide where next
    const c = r.tgt, o = exits(c, r.dir); let nd = -1;
    if (r.q) { const td = (r.dir + r.q + 4) & 3; if (o.includes(td)) { nd = td; r.q = 0; } }
    if (nd < 0) {
      if (o.length === 1) nd = o[0];
      else if (!o.length) {
        if (L.deg(c) === 1) nd = BACK(r.dir);                                // dead end: turn round by herself
        else { r.go = false; r.wait = true; if (!r.warned) { r.warned = 1; toast("The rune gate is locked. Find the key", 1.8); } }
      } else { r.go = false; r.wait = true; }                                // a fork: wait for a swipe
    }
    if (nd >= 0) { r.dir = nd; r.tgt = L.nb(c, nd); [tx, tz] = ctr(r.tgt); dx = tx - S.x; dz = tz - S.z; dl = Math.hypot(dx, dz); }
  }
  const ux = dl > 1e-4 ? dx / dl : 0, uz = dl > 1e-4 ? dz / dl : 0;
  let mag = r.go ? 1 : r.wait && dl > 0.1 && S.ground && S.jbuf <= 0 && !input.jumpQueued ? clamp(dl / 0.9, 0.12, 0.55) : 0;
  const hc = cellAt(S.x, S.z);
  if (r.go && hazardWait(r.tgt, hc)) mag = 0;
  const jump = !S.noAssist && ((mag > 0.15 && jumpAhead(ux, uz)) || boulderJump());
  return { wx: ux * mag, wz: uz * mag, mag, jump };
}
// the test bot plays with the same swipes a finger would
function botSwipe() {
  const r = S.run; if (!r || S.mode !== "play") return;
  autoT -= 1 / 60; if (!autoPath || autoT <= 0) { autoPath = pathTo(true); autoT = 0.2; }
  S.autoGlide = !S.ground;
  if (!autoPath) return;
  const hc = cellAt(S.x, S.z);
  if (!r.go) {
    if (!atCentre()) { tapGo(); return; }
    const c = r.tgt; let k = autoPath.indexOf(c); if (k < 0 || k + 1 >= autoPath.length) { autoPath = pathTo(true); autoT = 0.2; k = autoPath ? autoPath.indexOf(c) : -1; }
    if (!autoPath || k < 0 || k + 1 >= autoPath.length) return;
    const nx = autoPath[k + 1]; let nd = 0; for (let d = 0; d < 4; d++) if (L.isOpen(c, d) && L.nb(c, d) === nx) nd = d;
    const rel = (nd - r.dir + 4) & 3;
    if (rel === 0) tapGo(); else if (rel === 1) doTurn(1); else if (rel === 3) doTurn(-1); else uTurn();
  } else {
    const kh = autoPath.indexOf(hc);
    if (kh >= 0 && autoPath[kh + 1] >= 0 && autoPath[kh + 1] === L.nb(hc, BACK(r.dir))) uTurn();
  }
}

// ---------- UI ----------
function toggleMute() { Snd.init(); Snd.setMute(!save.mute); $("dm-mute").textContent = save.mute ? "🔇" : "🔊"; $("dm-mute").setAttribute("aria-pressed", save.mute ? "true" : "false"); const v = $("dm-video"); if (v) v.muted = !!save.mute; }
function pause() { if (S.mode !== "play") return; setMode("pause"); }
function buildLevelGrid() {
  const box = $("dm-lvgrid"); box.innerHTML = "";
  LEVELS.forEach((lv, i) => {
    const b = document.createElement("button"); b.type = "button"; b.className = "dm-lv"; const locked = i + 1 > save.u;
    b.disabled = locked; b.innerHTML = "<b>" + (i + 1) + "</b><span>" + (locked ? "🔒" : "★".repeat(save.s[i] || 0) + "☆".repeat(3 - (save.s[i] || 0))) + "</span><small>" + lv.name + "</small>";
    b.addEventListener("click", () => { Snd.init(); startLevel(i); }); box.appendChild(b);
  });
  $("dm-totstars").textContent = save.s.reduce((a, b) => a + (b || 0), 0) + "/" + LEVELS.length * 3;
}
function refreshMenu() { $("dm-play").textContent = save.u > 1 || save.s[0] ? "Continue: level " + Math.min(save.u, LEVELS.length) : "Play"; }
$("dm-play").addEventListener("click", () => { Snd.init(); startLevel(save.intro ? Math.min(save.u, LEVELS.length) - 1 : 0); });
$("dm-lvbtn").addEventListener("click", () => { buildLevelGrid(); setMode("levels"); });
$("dm-lvback").addEventListener("click", () => { refreshMenu(); setMode("menu"); });
$("dm-introbtn").addEventListener("click", () => { Snd.init(); playIntro(() => { refreshMenu(); setMode("menu"); }); });
$("dm-pause").addEventListener("click", (e) => { e.stopPropagation(); pause(); });
$("dm-resume").addEventListener("click", () => setMode("play"));
$("dm-restart").addEventListener("click", () => startLevel(S.li));
$("dm-tomenu").addEventListener("click", () => { refreshMenu(); setMode("menu"); });
$("dm-next").addEventListener("click", () => startLevel(Math.min(LEVELS.length - 1, S.li + 1)));
$("dm-retry").addEventListener("click", () => startLevel(S.li));
$("dm-dmenu").addEventListener("click", () => { refreshMenu(); setMode("menu"); });
$("dm-sok").addEventListener("click", () => { if (S.after === "done") setMode("done"); else { refreshMenu(); buildLevelGrid(); setMode("levels"); } });
$("dm-mute").addEventListener("click", (e) => { e.stopPropagation(); toggleMute(); });
$("dm-share").addEventListener("click", async () => {
  const stars = save.s.reduce((a, b) => a + (b || 0), 0), txt = "I found the Lost Dragon with Anna in the ruins maze: " + stars + "/" + LEVELS.length * 3 + " stars. Can you beat it? " + SHARE;
  try { if (navigator.share) await navigator.share({ title: "Anna and the Lost Dragon", text: txt, url: SHARE }); else { await navigator.clipboard.writeText(txt); toast("Copied! Paste it to a friend", 2); } } catch (e) {}
});
$("dm-fs").addEventListener("click", (e) => {
  e.stopPropagation();
  const full = document.fullscreenElement || stage.classList.contains("dm-full");
  if (full) { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); stage.classList.remove("dm-full"); document.documentElement.classList.remove("dm-noscroll"); }
  else if (stage.requestFullscreen) stage.requestFullscreen().catch(() => { stage.classList.add("dm-full"); document.documentElement.classList.add("dm-noscroll"); });
  else { stage.classList.add("dm-full"); document.documentElement.classList.add("dm-noscroll"); }
  setTimeout(resize, 120);
});
addEventListener("resize", () => setTimeout(resize, 60));
document.addEventListener("fullscreenchange", () => setTimeout(resize, 80));

// ---------- intro film ----------
let introPrev = "menu", introBooted = false;
// returning to the page (bfcache restore, or back from another app/tab) shows the horse intro again
function replayIntro() {
  if (!introBooted || S.mode === "intro") return;
  if (S.mode === "play") pause();
  const back = S.mode;
  playIntro(() => { if (S.mode !== "intro") return; if (back === "play" || back === "pause") setMode("pause"); else { refreshMenu(); setMode("menu"); } });
}
window.addEventListener("pageshow", (e) => { if (e.persisted) replayIntro(); });
document.addEventListener("visibilitychange", () => { if (document.hidden) { introWasHidden = true; } else if (introWasHidden) { introWasHidden = false; replayIntro(); } });
let introWasHidden = false;

function playIntro(done) {
  const box = $("dm-intro"), v = $("dm-video"), cap = $("dm-cap");
  let finished = false;
  const end = () => { if (finished) return; finished = true; v.pause(); box.hidden = true; save.intro = 1; persist(); clearInterval(timer); done(); };
  box.hidden = false; introPrev = S.mode === "intro" ? introPrev : S.mode; setMode("intro"); v.muted = true; v.currentTime = 0; // muted so it can autoplay on every visit
  if (!v.src) v.src = BASE + "intro.mp4";
  const lines = [[0, "The last dragon of the north is lost…"], [4.4, "Anna follows its trail to the Ruins of Faces."], [7.2, "Find the dragon eggs. Wake the dragon."]];
  const timer = setInterval(() => { let s = ""; for (const [t, l] of lines) if (v.currentTime >= t) s = l; cap.textContent = s; if (v.ended) end(); }, 150);
  v.onended = end; $("dm-skip").onclick = end;
  const p = v.play(); if (p && p.catch) p.catch(() => { v.muted = true; v.play().catch(end); });
  setTimeout(() => { if (!finished && v.readyState < 2 && v.currentTime === 0) end(); }, 9000);
}

// headless test hook: run the game logic fast without rendering
function simFast(sec) {
  const dt = 1 / 60;
  for (let i = 0; i < sec * 60 && S.mode === "play"; i++) { readInput(dt); S.t += dt; S.time += dt; if (S.auto) botSwipe(); physics(dt / 2); physics(dt / 2); updateWorld(dt); S.inv = Math.max(0, S.inv - dt); S.hintT = Math.max(0, S.hintT - dt); S.hintCd = Math.max(0, S.hintCd - dt); }
  return { mode: S.mode, eggs: S.eggs.size, time: Math.round(S.time), hits: S.hits, falls: S.falls, gates: S.gatesOpen.size, gold: S.gold };
}
// ---------- main loop ----------
let last = performance.now(), fpsWin = 0, fpsFrames = 0, downgrades = 0;
const TUT = { 1: ["Tap to run · Swipe left or right to turn · Swipe up to jump", "Click or ↑ to run · ←/→ or A/D to turn · Space to jump"], 2: ["Swipe up or tap ⬆ to jump the fallen column", "Press Space to jump the fallen column"], 3: ["Find all the dragon eggs 🥚 Lost? Tap 💡", "Find all the dragon eggs 🥚 Lost? Press H"], 3.5: ["Find all the dragon eggs 🥚", "Find all the dragon eggs 🥚"], 4: ["Bring the eggs to the glowing altar", "Bring the eggs to the glowing altar"] };
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000; last = now; const dt = Math.min(0.05, raw);
  if (!S.manual) tick(dt, raw);
}
function tick(dt, raw) {
  readInput(dt);
  if (S.mode === "play") {
    S.t += dt; S.time += dt; if (S.tut === 2 && (S.tutT = (S.tutT || 0) + dt) > 9) S.tut = 3;
    if (S.auto) botSwipe();
    const n = dt > 0.017 ? 3 : 2; for (let k = 0; k < n; k++) physics(dt / n);
    updateWorld(dt);
    S.inv = Math.max(0, S.inv - dt); S.hintT = Math.max(0, S.hintT - dt); S.hintCd = Math.max(0, S.hintCd - dt);
    $("dm-time").textContent = fmtT(S.time);
    $("dm-hint").style.setProperty("--cd", (S.hintCd / 12).toFixed(3)); $("dm-hint").classList.toggle("cool", S.hintCd > 0);
    if ((mapT -= dt) <= 0) { drawMap(); mapT = 0.15; }
    fpsWin += raw; fpsFrames++;
    if (fpsWin > 3) { S.fps = fpsFrames / fpsWin; if (AUTOQ && renderer && S.fps < 40 && Q > 0 && downgrades < 2) { Q--; downgrades++; applyQuality(); } fpsWin = 0; fpsFrames = 0; }
  } else if (S.mode === "finale") S.t += dt;
  else if (S.mode === "menu" || S.mode === "levels" || S.mode === "intro") { S.t += dt; S.camYaw += dt * 0.08; }
  if (S.msgT > 0) { S.msgT -= dt; if (S.msgT <= 0) $("dm-toast").classList.remove("on"); }
  if (S.flash > 0) S.flash -= dt; $("dm-flash").style.opacity = Math.max(0, S.flash * 2).toFixed(2);
  const tut = $("dm-tut"), tl = S.mode === "play" && S.tut ? TUT[S.tut] : null; tut.hidden = !tl; if (tl) tut.textContent = tl[isMobile ? 0 : 1];
  if (L || S.mode === "menu") { if (renderer) { if (L) render3D(dt); else renderer.render(scene, camera); } else if (ctx2d) render2D(); }
}

async function boot() {
  const names = { hback: "hero-back.webp", hback34: "hero-back34.webp", hside: "hero-side.webp", hfront34: "hero-front34.webp", eggs: "eggs.webp", dragon: "dragon-baby.webp", props: "props.webp", big: "dragon-big.webp", wall: "tex-wall.webp", floor: "tex-floor.webp", bg: "bg.webp", face: "face.webp" };
  const ks = Object.keys(names), imgs = await Promise.all(ks.map((k) => loadImg(names[k])));
  ks.forEach((k, i) => { IMG[k] = imgs[i]; });
  if (!FORCE2D) { try { init3D(); } catch (e) { console.warn("3D failed, using 2D", e); renderer = null; } }
  if (!renderer) { const nc = canvas.cloneNode(false); canvas.parentNode.replaceChild(nc, canvas); canvas = nc; ctx2d = nc.getContext("2d"); stage.classList.add("dm-2d"); }
  resize(); refreshMenu(); $("dm-mute").textContent = save.mute ? "🔇" : "🔊";
  // menu backdrop: a slow orbit over the first level
  if (renderer) { L = S.L = buildLevel(0); buildColliders(); prepLevel(); buildWorld3D(); const [sx, sz] = ctr(L.start); Object.assign(S, { x: sx + 4, z: sz + 6, y: 0 }); S.seen = new Uint8Array(L.N); S.dragon = false; heroMesh.visible = false; }
  $("dm-loading").hidden = true; setMode("menu");
  introBooted = true; playIntro(() => { if (S.mode === "intro") { refreshMenu(); setMode("menu"); } }); // the horse intro plays on every page load
  requestAnimationFrame(frame);
}
// 2D mode swaps the canvas element; keep the reference current
Object.defineProperty(window, "__dmReady", { value: true });
boot();
