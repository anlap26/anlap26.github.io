// Pava on Ice. Flat sprite billboards, no rig. Source for games/play/pava-on-ice/pava-on-ice.js
import * as THREE from "three";

const ANIMS = {
  skate: { file: "sprites/pava_skate.webp", frames: 8, cols: 4, rows: 2, fps: 12 },
  skate_back: { file: "sprites/pava_skate_back.webp", frames: 5, cols: 5, rows: 1, fps: 10, ping: true },
  jump: { file: "sprites/pava_jump.webp", frames: 4, cols: 4, rows: 1, fps: 10, once: true },
  fall: { file: "sprites/pava_fall.webp", frames: 4, cols: 4, rows: 1, fps: 10, once: true },
  idle: { file: "sprites/pava_idle.webp", frames: 5, cols: 5, rows: 1, fps: 6 },
};
const FW = 360;
const FH = 480;
const SAVE = "plibli-pava-on-ice";
const LEVELS = [
  { name: "Frozen pond", need: 6, length: 78, speed: 7.2, men: 3, cracks: 2, trees: 0.15 },
  { name: "Forest river", need: 8, length: 110, speed: 8.6, men: 6, cracks: 4, trees: 1 },
  { name: "Mountain lake", need: 10, length: 128, speed: 10, men: 8, cracks: 6, trees: 0.45, rocks: true },
  { name: "Night ice", need: 10, length: 136, speed: 11.2, men: 9, cracks: 7, trees: 0.7, night: true },
  { name: "Festive rink", need: 12, length: 148, speed: 12.4, men: 10, cracks: 7, trees: 0.35, festive: true },
];

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const stage = $("po-stage");
const canvas = $("po-c");

let save = { unlocked: 1, stars: [0, 0, 0, 0, 0], best: 0 };
try { save = Object.assign(save, JSON.parse(localStorage.getItem(SAVE) || "{}")); } catch (e) { /* private */ }
function writeSave() { try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch (e) { /* private */ } }

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance" });
renderer.setClearColor(0xb7d4e4, 1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xb7d4e4, 18, 46);
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 80);
scene.add(new THREE.HemisphereLight(0xe8f4ff, 0xc5d0c8, 1.15));
const sun = new THREE.DirectionalLight(0xfff4e0, 0.7);
sun.position.set(6, 12, 8);
scene.add(sun);
const lamps = [];

function iceTex() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = "#8ec4d4";
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = "rgba(255,255,255,.35)";
  g.lineWidth = 1;
  for (let i = 0; i < 18; i++) {
    g.beginPath();
    g.moveTo(Math.random() * 256, Math.random() * 256);
    g.lineTo(Math.random() * 256, Math.random() * 256);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 18);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const ice = new THREE.Mesh(
  new THREE.PlaneGeometry(14, 220),
  new THREE.MeshStandardMaterial({ map: iceTex(), roughness: 0.45, metalness: 0.02, color: 0xd5eef6 }),
);
ice.rotation.x = -Math.PI / 2;
ice.position.set(0, 0, -90);
scene.add(ice);
const bankMat = new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.9 });
for (const side of [-1, 1]) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.7, 220), bankMat);
  b.position.set(side * 6.2, 0.2, -90);
  scene.add(b);
}

const H = 2.35;
const W = H * (FW / FH);
const geo = new THREE.PlaneGeometry(W, H);
geo.translate(((207 - 210) / FW) * W, H / 2 - H * (6 / FH), 0);
const heroMat = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, depthWrite: true });
const hero = new THREE.Mesh(geo, heroMat);
hero.position.set(0, 0, 0);
scene.add(hero);
const shadow = new THREE.Mesh(
  new THREE.CircleGeometry(0.55, 16),
  new THREE.MeshBasicMaterial({ color: 0x1c3038, transparent: true, opacity: 0.22, depthWrite: false }),
);
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = 0.02;
scene.add(shadow);
const sprayBits = [];
const sparkBits = [];
const bitGeo = new THREE.SphereGeometry(0.06, 5, 4);
for (let i = 0; i < 16; i++) {
  const m = new THREE.Mesh(bitGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }));
  m.visible = false;
  scene.add(m);
  sprayBits.push({ m, life: 0, vx: 0, vy: 0, vz: 0 });
}
for (let i = 0; i < 8; i++) {
  const m = new THREE.Mesh(bitGeo, new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, depthWrite: false }));
  m.visible = false;
  scene.add(m);
  sparkBits.push(m);
}
let spark = 0;
const sparkAt = new THREE.Vector3();
function puff() {
  const b = sprayBits.find((s) => s.life <= 0);
  if (!b) return;
  b.life = 0.32;
  b.m.visible = true;
  b.m.position.set(px + (Math.random() - 0.5) * 0.25, 0.06, pz + 0.4);
  b.vx = (Math.random() - 0.5) * 1.4;
  b.vy = 0.5 + Math.random() * 0.8;
  b.vz = 1.2;
}

const tex = {};
const loader = new THREE.TextureLoader();
const base = location.pathname.replace(/[^/]*$/, "");
function loadTex(file) {
  return new Promise((res, rej) => {
    loader.load(base + file, (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.magFilter = THREE.LinearFilter;
      t.minFilter = THREE.LinearFilter;
      t.generateMipmaps = false;
      res(t);
    }, undefined, rej);
  });
}

let anim = "idle";
let frame = 0;
let frameT = 0;
let pingDir = 1;
function showFrame() {
  const a = ANIMS[anim];
  const t = tex[anim];
  if (!t) return;
  const i = Math.max(0, Math.min(a.frames - 1, frame | 0));
  const col = i % a.cols;
  const row = Math.floor(i / a.cols);
  t.repeat.set(1 / a.cols, 1 / a.rows);
  t.offset.set(col / a.cols, 1 - (row + 1) / a.rows);
  heroMat.map = t;
  heroMat.needsUpdate = true;
}
function setAnim(name) {
  if (anim === name) return;
  anim = name;
  frame = 0;
  frameT = 0;
  pingDir = 1;
  showFrame();
}

const props = new THREE.Group();
scene.add(props);
const treeGeo = new THREE.ConeGeometry(0.7, 2.4, 6);
const treeMat = new THREE.MeshStandardMaterial({ color: 0x2f6b58 });
const trunkGeo = new THREE.CylinderGeometry(0.12, 0.16, 0.8, 5);
const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b5344 });
let trees;
let trunks;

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

const COLORS = [0xd23b45, 0xe0b23a, 0x3aaa6a, 0x3a86d0, 0xf2f4f8];
let items = [];
let levelIndex = 0;
let px = 0;
let pz = 0;
let vy = 0;
let py = 0;
let lives = 3;
let got = 0;
let hits = 0;
let inv = 0;
let spin = 0;
let playing = false;
let won = false;
let steer = 0;
const keys = { l: false, r: false };

function clearProps() {
  while (props.children.length) {
    const c = props.children.pop();
    c.geometry && c.geometry.dispose && c.geometry.dispose();
  }
  for (const l of lamps) scene.remove(l);
  lamps.length = 0;
  if (trees) { scene.remove(trees); trees = null; }
  if (trunks) { scene.remove(trunks); trunks = null; }
}

function buildLevel(i) {
  clearProps();
  const L = LEVELS[i];
  const rng = mulberry(100 + i * 17);
  items = [];
  const span = L.length - 14;
  for (let k = 0; k < L.need + 3; k++) {
    items.push({ type: "orn", x: (rng() - 0.5) * 6.2, z: -10 - (k / (L.need + 2)) * span, c: k % COLORS.length, on: true });
  }
  for (let k = 0; k < L.men; k++) {
    const z = -16 - rng() * span;
    items.push({ type: "man", x: (rng() - 0.5) * 5.4, z, on: true });
  }
  for (let k = 0; k < L.cracks; k++) {
    items.push({ type: "crack", x: (rng() - 0.5) * 5, z: -18 - rng() * span, on: true });
  }
  items.push({ type: "finish", x: 0, z: -L.length, on: true });

  const ornMat = COLORS.map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.35, roughness: 0.25, metalness: 0.15 }));
  const manMat = new THREE.MeshStandardMaterial({ color: 0xf7fbff, roughness: 0.8 });
  const nose = new THREE.MeshStandardMaterial({ color: 0xe07020 });
  const crackMat = new THREE.MeshBasicMaterial({ color: 0x16323c, transparent: true, opacity: 0.85 });
  for (const it of items) {
    if (it.type === "orn") {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), ornMat[it.c]);
      m.position.set(it.x, 0.85, it.z);
      props.add(m);
      it.mesh = m;
    } else if (it.type === "man") {
      const g = new THREE.Group();
      const a = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), manMat);
      a.position.y = 0.38;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), manMat);
      b.position.y = 0.86;
      const c = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), manMat);
      c.position.y = 1.18;
      const n = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 5), nose);
      n.rotation.x = Math.PI / 2;
      n.position.set(0, 1.18, 0.16);
      g.add(a, b, c, n);
      g.position.set(it.x, 0, it.z);
      props.add(g);
      it.mesh = g;
    } else if (it.type === "crack") {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 2.1), crackMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(it.x, 0.03, it.z);
      props.add(m);
      it.mesh = m;
    } else {
      const post = new THREE.MeshStandardMaterial({ color: 0xf2d48a, emissive: 0xc9a24a, emissiveIntensity: 0.3 });
      const g = new THREE.Group();
      for (const s of [-1, 1]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.6, 6), post);
        p.position.set(s * 2.2, 0.8, 0);
        g.add(p);
      }
      const bar = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.12, 0.12), post);
      bar.position.y = 1.5;
      g.add(bar);
      g.position.set(0, 0, it.z);
      props.add(g);
      it.mesh = g;
    }
  }

  const count = Math.round(18 * L.trees) + (L.festive ? 6 : 0);
  if (count) {
    trees = new THREE.InstancedMesh(treeGeo, treeMat, count);
    trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
    const dummy = new THREE.Object3D();
    for (let n = 0; n < count; n++) {
      const side = n % 2 ? 1 : -1;
      dummy.position.set(side * (5.4 + rng() * 1.2), 1.2, -4 - rng() * L.length);
      dummy.scale.setScalar(0.8 + rng() * 0.7);
      dummy.updateMatrix();
      trees.setMatrixAt(n, dummy.matrix);
      const sc = dummy.scale.x;
      dummy.position.y = 0.35;
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      trunks.setMatrixAt(n, dummy.matrix);
    }
    trees.instanceMatrix.needsUpdate = true;
    trunks.instanceMatrix.needsUpdate = true;
    scene.add(trees);
    scene.add(trunks);
  }
  if (L.rocks) {
    const rock = new THREE.MeshStandardMaterial({ color: 0x9aa7b0, roughness: 0.9 });
    for (let n = 0; n < 8; n++) {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), rock);
      m.position.set((n % 2 ? 1 : -1) * (5.8 + rng()), 0.25, -10 - rng() * L.length);
      m.scale.y = 0.6;
      props.add(m);
    }
  }
  if (L.night) {
    scene.fog.color.set(0x1c3148);
    scene.background = new THREE.Color(0x14283c);
    renderer.setClearColor(0x14283c, 1);
    ice.material.color.set(0x6f9bb0);
    for (let n = 0; n < 4; n++) {
      const lamp = new THREE.PointLight(0xffd29a, 8, 14);
      lamp.position.set((n % 2 ? 1 : -1) * 4.2, 2.2, -20 - n * 28);
      scene.add(lamp);
      lamps.push(lamp);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 5), new THREE.MeshStandardMaterial({ color: 0x223 }));
      pole.position.copy(lamp.position);
      pole.position.y = 1.1;
      props.add(pole);
    }
  } else {
    scene.fog.color.set(0xb7d4e4);
    scene.background = new THREE.Color(0xb7d4e4);
    renderer.setClearColor(0xb7d4e4, 1);
    ice.material.color.set(0xd5eef6);
  }
  if (L.festive) {
    const g = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.3, 3.2, 8), new THREE.MeshStandardMaterial({ color: 0x1f6b45 }));
    cone.position.y = 1.8;
    g.add(cone);
    for (let n = 0; n < 8; n++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), ornMat[n % 4]);
      const a = n / 8 * Math.PI * 2;
      b.position.set(Math.cos(a) * 0.7, 1.1 + (n % 4) * 0.4, Math.sin(a) * 0.7);
      g.add(b);
    }
    g.position.set(0, 0, -L.length - 3);
    props.add(g);
  }
}

function toast(text) {
  const el = $("po-toast");
  el.textContent = text;
  el.classList.add("on");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove("on"), 1400);
}

function blip(freq, dur, type) {
  try {
    const ac = blip.ac || (blip.ac = new (window.AudioContext || window.webkitAudioContext)());
    if (muted) return;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type || "sine";
    o.frequency.value = freq;
    g.gain.value = 0.05;
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    o.connect(g);
    g.connect(ac.destination);
    o.start();
    o.stop(ac.currentTime + dur);
  } catch (e) { /* no audio */ }
}
let muted = false;

function resize() {
  const w = stage.clientWidth || 2;
  const h = stage.clientHeight || 2;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(w, h, false);
  camera.aspect = w / Math.max(1, h);
  camera.updateProjectionMatrix();
  const u = Math.min(w / 390, h / 700, 1.15);
  stage.style.setProperty("--u", String(u));
}

let mode = "menu";
function show(id) {
  for (const c of ["po-menu", "po-rules", "po-levels", "po-over"]) {
    $(c).hidden = c !== id;
  }
  stage.classList.toggle("po-playing", id === "");
  mode = id === "" ? "play" : id.slice(3);
}
function starsText(n) { return "★★★".slice(0, n) + "☆☆☆".slice(n); }

function paintLevels() {
  const grid = $("po-grid");
  grid.innerHTML = "";
  LEVELS.forEach((L, i) => {
    const b = document.createElement("button");
    b.className = "po-lv";
    b.disabled = i + 1 > save.unlocked;
    b.innerHTML = `<b>${i + 1}</b><small>${L.name}</small><span>${starsText(save.stars[i] || 0)}</span>`;
    b.addEventListener("click", () => startLevel(i));
    grid.appendChild(b);
  });
  $("po-best").textContent = String(save.best);
}

function startLevel(i) {
  levelIndex = i;
  const L = LEVELS[i];
  buildLevel(i);
  px = 0;
  pz = -2;
  py = 0;
  vy = 0;
  lives = 3;
  got = 0;
  hits = 0;
  inv = 0;
  spin = 0;
  won = false;
  playing = true;
  setAnim("skate");
  $("po-lv").textContent = String(i + 1);
  $("po-need").textContent = String(L.need);
  updateHud();
  show("");
  toast(L.name + ". Collect " + L.need + " ornaments.");
}

function updateHud() {
  $("po-lives").textContent = "♥".repeat(lives) + "♡".repeat(Math.max(0, 3 - lives));
  $("po-got").textContent = String(got);
}

function finishLevel() {
  playing = false;
  const L = LEVELS[levelIndex];
  let stars = 1;
  if (lives >= 2) stars = 2;
  if (hits === 0) stars = 3;
  if (stars > (save.stars[levelIndex] || 0)) save.stars[levelIndex] = stars;
  const score = got * 50 + (levelIndex + 1) * 100 + lives * 30;
  if (score > save.best) save.best = score;
  if (levelIndex + 1 >= save.unlocked && levelIndex < LEVELS.length - 1) save.unlocked = levelIndex + 2;
  writeSave();
  setAnim("idle");
  $("po-stars").textContent = starsText(stars);
  $("po-sum").textContent = L.name + " cleared. Score " + score + ".";
  $("po-next").hidden = levelIndex >= LEVELS.length - 1;
  show("po-over");
  blip(660, 0.18);
  setTimeout(() => blip(880, 0.22), 120);
}

function fail() {
  playing = false;
  setAnim("fall");
  $("po-stars").textContent = "☆☆☆";
  $("po-sum").textContent = "Out of lives on " + LEVELS[levelIndex].name + ".";
  $("po-next").hidden = true;
  show("po-over");
  blip(180, 0.3, "triangle");
}

function hit() {
  if (inv > 0) return;
  hits += 1;
  lives -= 1;
  inv = 1.3;
  py = 0;
  vy = 0;
  setAnim("fall");
  blip(140, 0.2, "sawtooth");
  updateHud();
  if (lives <= 0) fail();
  else toast("Ouch. " + lives + " left.");
}

function tick(dt) {
  if (!playing) {
    if (mode === "menu" || mode === "rules" || mode === "levels") {
      frameT += dt;
      const a = ANIMS.idle;
      if (frameT > 1 / a.fps) { frameT = 0; frame = (frame + 1) % a.frames; showFrame(); }
    }
    camera.position.set(px, 4.6, pz + 7.4);
    camera.lookAt(px, 1.1, pz - 6);
    hero.position.set(px, 0, pz);
    hero.quaternion.copy(camera.quaternion);
    return;
  }
  const L = LEVELS[levelIndex];
  steer = (keys.r ? 1 : 0) - (keys.l ? 1 : 0) + touchSteer;
  steer = clamp(steer, -1, 1);
  px = clamp(px + steer * dt * 7.5, -3.7, 3.7);
  if (py <= 0 && jumpQueued) { vy = 7.2; py = 0.01; setAnim("jump"); blip(520, 0.08); }
  jumpQueued = false;
  vy -= dt * 16;
  py = Math.max(0, py + vy * dt);
  if (py === 0 && anim === "jump") setAnim(spin > 0 ? "skate_back" : "skate");
  pz -= L.speed * dt;
  if (inv > 0) inv -= dt;
  if (spin > 0) {
    spin -= dt;
    if (spin <= 0 && py === 0 && anim === "skate_back") setAnim("skate");
  }
  frameT += dt;
  const a = ANIMS[anim];
  const step = 1 / a.fps;
  if (frameT > step) {
    frameT -= step;
    if (a.ping) {
      frame += pingDir;
      if (frame >= a.frames - 1 || frame <= 0) pingDir *= -1;
      frame = clamp(frame, 0, a.frames - 1);
    } else if (a.once) frame = Math.min(a.frames - 1, frame + 1);
    else frame = (frame + 1) % a.frames;
    showFrame();
  }
  for (const it of items) {
    if (!it.on) continue;
    const dx = px - it.x;
    const dz = pz - it.z;
    if (it.type === "orn" && dx * dx + dz * dz < 0.85) {
      it.on = false;
      it.mesh.visible = false;
      got += 1;
      spin = 0.45;
      spark = 0.42;
      sparkAt.set(it.x, 0.9, it.z);
      setAnim("skate_back");
      updateHud();
      blip(740, 0.07);
    } else if (it.type === "man" && py < 0.85 && dx * dx + dz * dz < 0.55) {
      it.on = false;
      it.mesh.visible = false;
      hit();
    } else if (it.type === "crack" && py < 0.25 && Math.abs(dx) < 0.7 && Math.abs(dz) < 1.05) {
      it.on = false;
      it.mesh.visible = false;
      hit();
    } else if (it.type === "finish" && pz < it.z + 0.5) {
      if (got >= L.need) { finishLevel(); break; }
      pz = it.z + 0.8;
      toast("Need " + (L.need - got) + " more ornaments.");
    }
  }
  hero.position.set(px, py, pz);
  shadow.position.set(px, 0.02, pz);
  shadow.material.opacity = py > 0.2 ? 0.1 : 0.22;
  hero.visible = inv <= 0 || Math.sin(inv * 40) > 0;
  const camZ = pz + 7.2;
  camera.position.lerp(new THREE.Vector3(px * 0.35, 4.8 + py * 0.15, camZ), 1 - Math.exp(-dt * 4));
  camera.lookAt(px * 0.2, 1.15, pz - 7);
  hero.quaternion.copy(camera.quaternion);
  hero.rotateZ(-steer * 0.28);
  const stretch = py > 0 ? (vy > 0 ? 1.1 : 0.9) : 1 + Math.sin(pz * 1.3) * 0.035;
  hero.scale.set(1 + Math.abs(steer) * 0.06, stretch, 1);
  if (py <= 0 && Math.random() < 0.55) puff();
  for (const b of sprayBits) {
    if (b.life <= 0) continue;
    b.life -= dt;
    b.m.position.x += b.vx * dt;
    b.m.position.y += b.vy * dt;
    b.m.position.z += b.vz * dt;
    b.vy -= dt * 3;
    b.m.material.opacity = Math.max(0, b.life * 2);
    if (b.life <= 0) b.m.visible = false;
  }
  sparkBits.forEach((m, i) => {
    if (spark <= 0) { m.visible = false; return; }
    const a = (i / sparkBits.length) * Math.PI * 2 + spark * 9;
    const r = (0.5 - spark) * 1.6;
    m.visible = true;
    m.position.set(sparkAt.x + Math.cos(a) * r, sparkAt.y + Math.sin(spark * 14 + i) * 0.25, sparkAt.z + Math.sin(a) * r);
    m.material.opacity = Math.min(1, spark * 2.2);
  });
  if (spark > 0) spark -= dt;
  ice.position.z = pz - 40;
}

let jumpQueued = false;
let touchSteer = 0;
let raf = 0;
let last = performance.now();
function loop(now) {
  raf = requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  tick(dt);
  renderer.render(scene, camera);
}

function boot() {
  resize();
  new ResizeObserver(resize).observe(stage);
  Promise.all(Object.keys(ANIMS).map((k) => loadTex(ANIMS[k].file).then((t) => { tex[k] = t; })))
    .then(() => {
      setAnim("idle");
      showFrame();
      $("po-loading").hidden = true;
      paintLevels();
      show("po-menu");
      requestAnimationFrame(loop);
    })
    .catch(() => { $("po-loading").textContent = "Could not load Pava. Reload the page."; });
}

window.addEventListener("keydown", (e) => {
  if (e.code === "ArrowLeft" || e.code === "KeyA") { keys.l = true; e.preventDefault(); }
  if (e.code === "ArrowRight" || e.code === "KeyD") { keys.r = true; e.preventDefault(); }
  if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") { jumpQueued = true; e.preventDefault(); }
  if (e.code === "Escape" || e.code === "KeyP") { if (playing) { playing = false; $("po-pause").hidden = false; } }
});
window.addEventListener("keyup", (e) => {
  if (e.code === "ArrowLeft" || e.code === "KeyA") keys.l = false;
  if (e.code === "ArrowRight" || e.code === "KeyD") keys.r = false;
});
function hold(btn, which) {
  const down = (e) => { e.preventDefault(); if (which === "j") jumpQueued = true; else keys[which] = true; };
  const up = () => { if (which !== "j") keys[which] = false; };
  btn.addEventListener("pointerdown", down);
  btn.addEventListener("pointerup", up);
  btn.addEventListener("pointerleave", up);
  btn.addEventListener("pointercancel", up);
}
hold($("po-left"), "l");
hold($("po-right"), "r");
hold($("po-jump"), "j");
stage.addEventListener("pointerdown", (e) => {
  if (!playing || e.target.closest("button")) return;
  stage.setPointerCapture(e.pointerId);
  stage._x = e.clientX;
});
stage.addEventListener("pointermove", (e) => {
  if (!playing || stage._x == null || !stage.hasPointerCapture(e.pointerId)) return;
  touchSteer = clamp((e.clientX - stage._x) / 80, -1, 1);
});
stage.addEventListener("pointerup", () => { touchSteer = 0; stage._x = null; });

$("po-play").addEventListener("click", () => startLevel(Math.max(0, save.unlocked - 1)));
$("po-levels-btn").addEventListener("click", () => { paintLevels(); show("po-levels"); });
$("po-rules-btn").addEventListener("click", () => show("po-rules"));
$("po-back").addEventListener("click", () => show("po-menu"));
$("po-back2").addEventListener("click", () => show("po-menu"));
$("po-again").addEventListener("click", () => startLevel(levelIndex));
$("po-next").addEventListener("click", () => startLevel(levelIndex + 1));
$("po-menu-btn").addEventListener("click", () => { playing = false; show("po-menu"); paintLevels(); });
$("po-resume").addEventListener("click", () => { $("po-pause").hidden = true; playing = true; show(""); });
$("po-quit").addEventListener("click", () => { $("po-pause").hidden = true; playing = false; show("po-menu"); });
$("po-pause-btn").addEventListener("click", () => { if (mode === "play" && playing) { playing = false; $("po-pause").hidden = false; } });
$("po-mute").addEventListener("click", () => {
  muted = !muted;
  $("po-mute").setAttribute("aria-pressed", muted ? "true" : "false");
  $("po-mute").textContent = muted ? "🔇" : "🔊";
});
$("po-fs").addEventListener("click", () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else stage.requestFullscreen && stage.requestFullscreen();
});

boot();
