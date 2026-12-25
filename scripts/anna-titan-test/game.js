// Anna corridor test. Joystick mapping matches scripts/anna-titan/game.js.
// Bundle: games/play/anna-titan-test/anna-test.js (esbuild + three).
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
const BASE = location.pathname.replace(/[^/]*$/, "");
const TEST = new URLSearchParams(location.search).has("test");
const DIAG = new URLSearchParams(location.search).has("diag");
const diag = { gpu: "", errors: [] };

const HSET = {
  back: { cw: 249, ch: 422, idle: 9, file: "hero-back.webp" },
  back34: { cw: 296, ch: 429, idle: 9, file: "hero-back34.webp" },
  side: { cw: 334, ch: 428, idle: 8, file: "hero-side.webp" },
  front34: { cw: 293, ch: 449, idle: 2, file: "hero-front34.webp" },
};
const UPP = 2.0 / 435;
const SPEED = 4.05;
const CELL = 2.05;
const WALL_H = 5.4;
const ALCOVE_H = 10.4;
const WALL_T = 0.56;
const HR = 0.52;

const canvas = $("at-c");
const keys = { l: 0, r: 0, u: 0, d: 0 };
const joy = { x: 0, y: 0, active: false };
const S = {
  mode: "menu", x: 0, z: 0, vx: 0, vz: 0, yaw: 0, camYaw: 0, anim: 0, idleT: 0,
  time: 0, shake: 0, won: false, view: "back", frame: 9,
};

let renderer, scene, camera, heroMesh, shadowMesh, heroTexs = {}, heroFill;
let wallMat, floorMat, ceilMat, beamMat, alcoveCeilMat, alcoveWallMat, woodMat, lanternMap;
let columnMat, baseMat;
let decor = {};
let titans = [];
let debris = [];
let torches = [];
let torchSpots = [];
let floorMeshes = [];
let glowBits = [];
let walk = new Set();
let openings = new Set();
let solids = [];
let wallBoxes = [];
let columns = [];
let exit = { x: 0, z: 0 };
let audio;
let camX = 0, camZ = 0, camReady = false;
let pathCells = [];
let routeS = 0;
let routeLen = 1;

// Titans stand behind broken end walls. The run turns before each wall,
// so Anna never has to walk into a dead end.
const VISTAS = [
  { cx: 4, cz: 22 },
  { cx: 18, cz: 38 },
  { cx: 4, cz: 54 },
];
const EXIT_CELL = { cx: 16, cz: 62 };
// Side breaches sit on outer corridor cells so every stretch can see sky, city, and the Titan.
const BREACHES = [
  { cx: 5, cz: 10, dx: 1, dz: 0, bg: "sunset" },
  { cx: 19, cz: 26, dx: 1, dz: 0, bg: "city" },
  { cx: 3, cz: 43, dx: -1, dz: 0, bg: "sunset" },
  { cx: 17, cz: 57, dx: 1, dz: 0, bg: "city" },
];

function key(x, z) { return x + "," + z; }
function cellOf(x, z) { return [Math.round(x / CELL), Math.round(z / CELL)]; }
function worldOf(cx, cz) { return [cx * CELL, cz * CELL]; }
function isWalk(x, z) { const [cx, cz] = cellOf(x, z); return walk.has(key(cx, cz)); }

function stampZ(cx, z0, z1) {
  const za = Math.min(z0, z1), zb = Math.max(z0, z1);
  for (let z = za; z <= zb; z++) for (let x = cx - 1; x <= cx + 1; x++) walk.add(key(x, z));
}
function stampX(cz, x0, x1) {
  const xa = Math.min(x0, x1), xb = Math.max(x0, x1);
  for (let x = xa; x <= xb; x++) for (let z = cz - 1; z <= cz + 1; z++) walk.add(key(x, z));
}

function stampJunction(cx, cz) {
  // Open the corner cells so a side-corridor wall cannot cut into the hall Anna is leaving.
  for (let z = cz - 3; z <= cz + 3; z++) for (let x = cx - 3; x <= cx + 3; x++) walk.add(key(x, z));
}

function buildRoute() {
  stampZ(4, 0, 22);
  stampX(18, 4, 18);
  stampZ(18, 18, 38);
  stampX(34, 4, 18);
  stampZ(4, 34, 54);
  stampX(50, 4, 16);
  stampZ(16, 50, 62);
  for (const [cx, cz] of [[4, 18], [18, 18], [18, 34], [4, 34], [4, 50], [16, 50]]) stampJunction(cx, cz);
  for (let z = 63; z <= 68; z++) for (let x = 13; x <= 19; x++) walk.add(key(x, z));
  for (const v of VISTAS) {
    for (let z = v.cz - 2; z <= v.cz; z++) for (let x = v.cx - 2; x <= v.cx + 2; x++) walk.add(key(x, z));
    for (let x = v.cx - 2; x <= v.cx + 2; x++) openings.add(x + "," + v.cz + ",0,1");
  }
  const [sx, sz] = worldOf(4, 3);
  S.x = sx; S.z = sz; S.yaw = 0; S.camYaw = 0;
  const [ex, ez] = worldOf(EXIT_CELL.cx, EXIT_CELL.cz);
  exit.x = ex; exit.z = ez + CELL * 0.42;
  for (let x = EXIT_CELL.cx - 1; x <= EXIT_CELL.cx + 1; x++) openings.add(x + "," + EXIT_CELL.cz + ",0,1");
  pathCells = [[4, 3], [4, 18], [18, 18], [18, 34], [4, 34], [4, 50], [16, 50], [16, 62]];
}

function loadImage(name) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = BASE + name;
  });
}

function texFrom(img, repeat) {
  const t = new THREE.Texture(img);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.needsUpdate = true;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}

function radialShadow() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  grd.addColorStop(0, "rgba(0,0,0,.7)");
  grd.addColorStop(0.55, "rgba(0,0,0,.34)");
  grd.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function flameTex() {
  const c = document.createElement("canvas");
  c.width = 64; c.height = 96;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(32, 62, 2, 32, 48, 34);
  grd.addColorStop(0, "rgba(255,255,230,1)");
  grd.addColorStop(0.28, "rgba(255,176,48,.9)");
  grd.addColorStop(0.7, "rgba(255,70,10,.35)");
  grd.addColorStop(1, "rgba(255,40,0,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 96);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function woodTex() {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = "#5a381c";
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 7; i++) {
    const x = i * 36;
    g.fillStyle = i % 2 ? "#6b4424" : "#4e3018";
    g.fillRect(x, 0, 34, 256);
    g.strokeStyle = "rgba(28,14,6,.5)";
    g.beginPath();
    g.moveTo(x + 10, 0); g.lineTo(x + 13, 256);
    g.moveTo(x + 24, 0); g.lineTo(x + 21, 256);
    g.stroke();
  }
  g.fillStyle = "#2c241c";
  g.fillRect(0, 34, 256, 16);
  g.fillRect(0, 204, 256, 16);
  g.fillStyle = "#b08948";
  for (const y of [42, 212]) for (let x = 12; x < 256; x += 32) {
    g.beginPath(); g.arc(x, y, 3.4, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function frameTex(tex, n, i) {
  const t = tex.clone();
  t.needsUpdate = true;
  t.repeat.set(1 / n, 1);
  t.offset.set(i / n, 0);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function glowTex() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grd.addColorStop(0, "rgba(255,236,190,1)");
  grd.addColorStop(0.35, "rgba(255,180,80,.45)");
  grd.addColorStop(1, "rgba(255,140,40,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function tintMesh(mesh, kind) {
  mesh.updateMatrixWorld(true);
  const pos = mesh.geometry.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
    let shade = 1;
    if (kind === "wall" || kind === "stone") {
      const foot = clamp(v.y / 1.7, 0, 1);
      shade = 0.56 + 0.44 * foot;
      if (v.y > 4.7) shade *= 0.84;
    } else if (kind === "floor") shade = 0.92;
    else if (kind === "ceil") shade = 0.74;
    colors[i * 3] = shade;
    colors[i * 3 + 1] = shade * 0.97;
    colors[i * 3 + 2] = shade * 0.9;
  }
  mesh.geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
}

function shadeFloors() {
  const v = new THREE.Vector3();
  for (const mesh of floorMeshes) {
    mesh.updateMatrixWorld(true);
    const pos = mesh.geometry.attributes.position;
    const col = mesh.geometry.attributes.color;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      const clear = wallClearance(v.x, v.z);
      const shade = 0.68 + 0.32 * clamp(clear / 1.7, 0, 1);
      col.setXYZ(i, shade, shade * 0.97, shade * 0.9);
    }
    col.needsUpdate = true;
  }
}

function warmTorches() {
  const v = new THREE.Vector3();
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.color) return;
    o.updateMatrixWorld(true);
    const pos = o.geometry.attributes.position;
    const col = o.geometry.attributes.color;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      let warm = 0;
      for (const t of torchSpots) {
        const d = Math.hypot(v.x - t.x, v.z - t.z);
        warm = Math.max(warm, clamp(1 - d / 3.4, 0, 1));
      }
      if (warm <= 0) continue;
      col.setXYZ(i, Math.min(1.15, col.getX(i) * (1 + warm * 0.22)), Math.min(1.08, col.getY(i) * (1 + warm * 0.08)), col.getZ(i) * (1 - warm * 0.1));
    }
    col.needsUpdate = true;
  });
}

function alignWallUv(mesh, rx, ry) {
  const geo = mesh.geometry;
  const pos = geo.attributes.position;
  const nrm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const wx = pos.getX(i) + mesh.position.x;
    const wy = pos.getY(i) + mesh.position.y;
    const wz = pos.getZ(i) + mesh.position.z;
    const nx = Math.abs(nrm.getX(i)), ny = Math.abs(nrm.getY(i));
    if (ny > 0.5) uv.setXY(i, wx / rx, wz / ry);
    else if (nx > 0.5) uv.setXY(i, wz / rx, wy / ry);
    else uv.setXY(i, wx / rx, wy / ry);
  }
  uv.needsUpdate = true;
}

function addBox(w, h, d, mat, x, y, z, rx = 2.4, ry = 2.4, solid = false, track = true) {
  const geo = new THREE.BoxGeometry(w, h, d, 1, Math.max(1, Math.round(h / 1.35)), 1);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  alignWallUv(m, rx, ry);
  if (mat && mat.vertexColors) tintMesh(m, "wall");
  scene.add(m);
  if (track) wallBoxes.push({ x, z, hx: w * 0.5, hz: d * 0.5, y0: y - h * 0.5, y1: y + h * 0.5 });
  if (solid) solids.push({ x, z, hx: w * 0.5, hz: d * 0.5 });
  return m;
}

function paintPlaneUv(mesh, tile) {
  mesh.updateMatrixWorld(true);
  const uv = mesh.geometry.attributes.uv;
  const pos = mesh.geometry.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
    uv.setXY(i, v.x / tile, v.z / tile);
  }
  uv.needsUpdate = true;
}

function addFloorCeil(cx, cz, tall) {
  const [x, z] = worldOf(cx, cz);
  const span = CELL + 0.03;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(span, span, 2, 2), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(x, 0, z);
  paintPlaneUv(floor, 3.4);
  tintMesh(floor, "floor");
  scene.add(floor);
  floorMeshes.push(floor);

  const h = tall ? ALCOVE_H : WALL_H;
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(span, span, 1, 1), ceilMat);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(x, h, z);
  paintPlaneUv(ceil, 2.4);
  tintMesh(ceil, "ceil");
  scene.add(ceil);
}

function addStone(w, h, d, x, y, z, rotY = 0, rotZ = 0) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  const su = Math.max(w, d) / 1.7, sv = h / 1.7;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  uv.needsUpdate = true;
  const mesh = new THREE.Mesh(geo, wallMat);
  mesh.position.set(x, y, z);
  mesh.rotation.y = rotY;
  mesh.rotation.z = rotZ;
  tintMesh(mesh, "stone");
  scene.add(mesh);
  return mesh;
}

function nearVista(cx, cz) {
  return VISTAS.some((v) => Math.abs(cx - v.cx) <= 2 && cz >= v.cz - 2 && cz <= v.cz);
}

function heightAt(cx, cz) {
  return nearVista(cx, cz) ? ALCOVE_H : WALL_H;
}

function addArch(x, z, alongZ) {
  const half = CELL * 1.42;
  const pierH = 2.72;
  const rise = 1.95;
  const depth = 0.66;
  const pier = (along) => {
    if (alongZ) {
      addStone(0.62, pierH, depth, x + along, pierH * 0.5, z);
      addStone(0.78, 0.2, depth + 0.08, x + along, 0.1, z);
    } else {
      addStone(depth, pierH, 0.62, x, pierH * 0.5, z + along);
      addStone(depth + 0.08, 0.2, 0.78, x, 0.1, z + along);
    }
  };
  pier(-half);
  pier(half);
  const n = 22;
  for (let i = 0; i <= n; i++) {
    const a = Math.PI * (i / n);
    const along = Math.cos(a) * half;
    const y = pierH + Math.sin(a) * rise;
    const tilt = Math.atan2(Math.cos(a) * rise, -Math.sin(a) * half);
    const stone = addStone(0.78, 0.46, depth, 0, 0, 0);
    stone.rotation.order = "YXZ";
    if (alongZ) {
      stone.position.set(x + along, y, z);
      stone.rotation.z = tilt;
    } else {
      stone.position.set(x, y, z + along);
      stone.rotation.y = Math.PI / 2;
      stone.rotation.z = tilt;
    }
  }
  const crown = pierH + rise;
  const headerH = Math.max(0.5, WALL_H - crown + 0.2);
  if (alongZ) addBox(half * 2 + 0.7, headerH, 0.52, wallMat, x, crown + headerH * 0.5 - 0.02, z, 2.2, 2.2, false, false);
  else addBox(0.52, headerH, half * 2 + 0.7, wallMat, x, crown + headerH * 0.5 - 0.02, z, 2.2, 2.2, false, false);
}

function corridorAxis(cx, cz) {
  const left = walk.has(key(cx - 1, cz));
  const right = walk.has(key(cx + 1, cz));
  const back = walk.has(key(cx, cz - 1));
  const fwd = walk.has(key(cx, cz + 1));
  const centerZ = left && right && !walk.has(key(cx - 2, cz)) && !walk.has(key(cx + 2, cz)) && (back || fwd);
  const centerX = back && fwd && !walk.has(key(cx, cz - 2)) && !walk.has(key(cx, cz + 2)) && (left || right);
  if (centerZ && !centerX) return "z";
  if (centerX && !centerZ) return "x";
  return null;
}

function isOpening(cx, cz, dx, dz) {
  return openings.has(cx + "," + cz + "," + dx + "," + dz);
}

function breachAt(cx, cz, dx, dz) {
  return BREACHES.find((b) => b.cx === cx && b.cz === cz && b.dx === dx && b.dz === dz);
}

function closedEdge(cx, cz, dx, dz) {
  if (walk.has(key(cx + dx, cz + dz))) return false;
  if (isOpening(cx, cz, dx, dz)) return false;
  return true;
}

function buildWorld() {
  const cells = [...walk].map((k) => k.split(",").map(Number));
  for (const [cx, cz] of cells) addFloorCeil(cx, cz, nearVista(cx, cz));

  for (const [cx, cz] of cells) {
    const [x, z] = worldOf(cx, cz);
    const h = heightAt(cx, cz);
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [dx, dz] of dirs) {
      if (!closedEdge(cx, cz, dx, dz)) continue;
      if (breachAt(cx, cz, dx, dz)) continue;
      const wx = x + dx * (CELL * 0.5 + WALL_T * 0.5);
      const wz = z + dz * (CELL * 0.5 + WALL_T * 0.5);
      const alongX = dz !== 0;
      addBox(alongX ? CELL + WALL_T * 2 + 0.18 : WALL_T, h, alongX ? WALL_T : CELL + WALL_T * 2 + 0.18, wallMat, wx, h * 0.5, wz, 2.35, 2.35);
      solids.push({
        x: wx, z: wz,
        hx: alongX ? (CELL + WALL_T * 2 + 0.18) * 0.5 : WALL_T * 0.5,
        hz: alongX ? WALL_T * 0.5 : (CELL + WALL_T * 2 + 0.18) * 0.5,
      });
    }
    const corners = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    for (const [dx, dz] of corners) {
      if (!closedEdge(cx, cz, dx, 0) || !closedEdge(cx, cz, 0, dz)) continue;
      const px = x + dx * (CELL * 0.5 + WALL_T * 0.5);
      const pz = z + dz * (CELL * 0.5 + WALL_T * 0.5);
      addBox(WALL_T + 0.1, h + 0.08, WALL_T + 0.1, wallMat, px, (h + 0.08) * 0.5, pz, 2.35, 2.35);
    }
    for (const [dx, dz] of dirs) {
      if (!walk.has(key(cx + dx, cz + dz))) continue;
      const nh = heightAt(cx + dx, cz + dz);
      if (nh <= h + 0.05) continue;
      const wx = x + dx * (CELL * 0.5);
      const wz = z + dz * (CELL * 0.5);
      const alongX = dz !== 0;
      addBox(alongX ? CELL + 0.12 : 0.22, nh - h, alongX ? 0.22 : CELL + 0.12, wallMat, wx, (h + nh) * 0.5, wz, 2.35, 2.35, false, false);
    }
  }

  let n = 0;
  for (const [cx, cz] of cells) {
    n++;
    const axis = corridorAxis(cx, cz);
    if (!axis) continue;
    const [x, z] = worldOf(cx, cz);
    if (n % 4 === 0) {
      const beamY = heightAt(cx, cz) - 0.18;
      if (axis === "z") addBox(CELL * 2.55, 0.24, 0.28, beamMat, x, beamY, z, 1.6, 1.6, false, false);
      else addBox(0.28, 0.24, CELL * 2.55, beamMat, x, beamY, z, 1.6, 1.6, false, false);
    }
    const near = VISTAS.some((v) => Math.abs(cx - v.cx) <= 2 && cz >= v.cz - 3 && cz <= v.cz);
    const nearTurn = pathCells.some(([tx, tz], i) => i > 0 && i < pathCells.length - 1 && Math.abs(cx - tx) + Math.abs(cz - tz) <= 2);
    if (!near && !nearTurn && (cx * 3 + cz) % 4 === 0) addArch(x, z, axis === "z");
  }

  for (const v of VISTAS) placeVista(v);
  for (const b of BREACHES) placeSideBreach(b);
  placeExit();
}

function placeVista(v) {
  const [x, zEnd] = worldOf(v.cx, v.cz);
  for (let i = 1; i <= 5; i++) {
    for (let dx = -2; dx <= 2; dx++) addFloorCeil(v.cx + dx, v.cz + i, true);
  }
  const faceZ = zEnd + CELL * 0.5;
  // Collapsed end wall. The opening is uneven so it reads as a breach, and the Titan stays behind it.
  addBox(3.15, 9.2, 1.2, wallMat, x - 4.85, 4.6, faceZ, 2.25, 2.25, true);
  addBox(3.15, 9.2, 1.2, wallMat, x + 4.85, 4.6, faceZ, 2.25, 2.25, true);
  addBox(1.55, 3.4, 1.15, wallMat, x - 3.15, 7.5, faceZ, 2.2, 2.2, false, false);
  addBox(1.35, 2.6, 1.15, wallMat, x + 3.25, 7.9, faceZ, 2.2, 2.2, false, false);
  addStone(1.85, 1.05, 1.1, x - 2.35, 6.55, faceZ + 0.02, 0.08, 0.38);
  addStone(1.45, 0.92, 1.0, x - 1.85, 5.55, faceZ - 0.04, -0.12, -0.32);
  addStone(1.7, 1.0, 1.05, x + 2.45, 6.35, faceZ + 0.04, -0.1, -0.42);
  addStone(1.3, 0.88, 0.95, x + 1.9, 5.35, faceZ + 0.02, 0.14, 0.26);
  addStone(1.55, 0.7, 0.95, x - 0.35, 7.35, faceZ + 0.08, 0.2, 0.22);
  addStone(1.25, 0.62, 0.9, x + 0.85, 7.05, faceZ - 0.02, -0.16, -0.18);
  addStone(1.1, 0.55, 0.85, x + 0.15, 6.45, faceZ + 0.1, 0.28, 0.34);
  addBox(6.1, 1.15, 1.12, wallMat, x, 0.58, faceZ, 1.9, 1.9, true);
  addStone(1.7, 0.42, 0.95, x - 1.55, 0.2, faceZ - 1.2, 0.35, 0.06);
  addStone(1.45, 0.36, 0.85, x + 1.6, 0.16, faceZ - 1.35, -0.4, -0.05);
  addStone(1.15, 0.3, 0.72, x + 0.05, 0.14, faceZ - 0.95, 0.18, 0.1);
  addStone(0.95, 0.28, 0.62, x - 0.7, 0.13, faceZ - 1.55, -0.25, 0.08);
  addStone(1.05, 0.34, 0.7, x + 2.15, 0.18, faceZ - 0.85, 0.42, -0.08);
  addStone(0.82, 0.26, 0.58, x - 2.2, 0.14, faceZ - 0.7, -0.3, 0.12);
  solids.push({ x, z: faceZ, hx: 4.85, hz: 0.66 });
  wallBoxes.push({ x, z: faceZ, hx: 4.85, hz: 0.58, y0: 0, y1: 1.25 });

  const backZ = faceZ + CELL * 4.55;
  addBox(CELL * 5.6, ALCOVE_H, 0.82, wallMat, x, ALCOVE_H * 0.5, backZ, 2.35, 2.35);
  placeBackdrop(decor.city, x, 5.4, backZ - 0.55, Math.PI, 15.5, 9.4);
  addBox(0.82, ALCOVE_H, CELL * 4.7, wallMat, x - CELL * 2.7, ALCOVE_H * 0.5, faceZ + CELL * 2.25, 2.35, 2.35);
  addBox(0.82, ALCOVE_H, CELL * 4.7, wallMat, x + CELL * 2.7, ALCOVE_H * 0.5, faceZ + CELL * 2.25, 2.35, 2.35);
  addTorch(x - 3.55, 3.15, faceZ - 0.62, Math.PI, true);
  addTorch(x + 3.65, 3.15, faceZ - 0.62, Math.PI, true);
  addTorch(x - 4.35, 3.5, faceZ + 2.6, Math.PI / 2, true);
  addTorch(x + 4.35, 3.5, faceZ + 2.6, -Math.PI / 2, true);

  const hz = faceZ + 3.35;
  const rim = new THREE.PointLight(0xffb060, 18, 16, 1.35);
  rim.position.set(x + 1.6, 5.2, hz + 1.1);
  scene.add(rim);
  const key = new THREE.PointLight(0xffe6c4, 22, 18, 1.3);
  key.position.set(x - 1.8, 6.4, hz);
  scene.add(key);
  const fill = new THREE.PointLight(0xffd2a0, 14, 14, 1.4);
  fill.position.set(x, 3.2, faceZ + 1.4);
  scene.add(fill);
  titans.push({
    x: x + 0.1, z: hz,
    yaw: Math.PI + 0.08,
    breachX: x, breachZ: faceZ - 0.9,
    seen: false, root: null, fire: null,
  });
}

function placeBackdrop(map, x, y, z, yaw, w, h) {
  if (!map) return;
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map, toneMapped: false, side: THREE.DoubleSide }),
  );
  plane.position.set(x, y, z);
  plane.rotation.y = yaw;
  scene.add(plane);
}

function placeSideBreach(b) {
  const [x, z] = worldOf(b.cx, b.cz);
  const wx = x + b.dx * (CELL * 0.5);
  const wz = z + b.dz * (CELL * 0.5);
  const alongX = b.dz !== 0;
  const sillW = alongX ? CELL + 0.2 : 0.7;
  const sillD = alongX ? 0.7 : CELL + 0.2;
  addBox(sillW, 1.05, sillD, wallMat, wx, 0.52, wz, 1.8, 1.8, true);
  addStone(1.15, 0.42, 0.7, wx - b.dz * 0.7, 0.22, wz - b.dx * 0.7, 0.3, 0.08);
  addStone(0.95, 0.34, 0.62, wx + b.dz * 0.85, 0.18, wz + b.dx * 0.55, -0.25, -0.06);
  addStone(1.35, 0.7, 0.85, wx - (alongX ? 1.15 : 0), 3.55, wz - (alongX ? 0 : 1.15), 0.1, 0.28);
  addStone(1.2, 0.62, 0.8, wx + (alongX ? 1.2 : 0), 3.15, wz + (alongX ? 0 : 1.2), -0.12, -0.22);
  addBox(alongX ? 0.7 : 0.55, 2.4, alongX ? 0.55 : 0.7, wallMat, wx - (alongX ? CELL * 0.55 : 0), 3.7, wz - (alongX ? 0 : CELL * 0.55), 1.8, 1.8, false, false);
  addBox(alongX ? 0.7 : 0.55, 2.2, alongX ? 0.55 : 0.7, wallMat, wx + (alongX ? CELL * 0.55 : 0), 3.85, wz + (alongX ? 0 : CELL * 0.55), 1.8, 1.8, false, false);
  const inward = Math.atan2(-b.dx, -b.dz);
  const map = b.bg === "city" ? decor.city : decor.sunset;
  placeBackdrop(map, wx + b.dx * 8.2, 4.8, wz + b.dz * 8.2, inward, 16, 10);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), floorMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(wx + b.dx * 4.2, -0.02, wz + b.dz * 4.2);
  paintPlaneUv(ground, 3.4);
  tintMesh(ground, "floor");
  scene.add(ground);
  floorMeshes.push(ground);
  titans.push({
    x: wx + b.dx * 4.4, z: wz + b.dz * 4.4,
    yaw: inward,
    breachX: wx, breachZ: wz,
    seen: false, root: null, fire: null,
  });
}

function placeExit() {
  const [x, z] = worldOf(EXIT_CELL.cx, EXIT_CELL.cz);
  const gateZ = z + CELL * 0.5;
  addBox(1.15, 4.55, 1.15, wallMat, x - 2.35, 2.28, gateZ, 1.7, 1.7, true);
  addBox(1.15, 4.55, 1.15, wallMat, x + 2.35, 2.28, gateZ, 1.7, 1.7, true);
  addBox(1.4, 0.32, 1.4, wallMat, x - 2.35, 4.7, gateZ, 1.4, 1.4, false, false);
  addBox(1.4, 0.32, 1.4, wallMat, x + 2.35, 4.7, gateZ, 1.4, 1.4, false, false);
  addArch(x, gateZ - 0.08, true);

  const doorGeoL = new THREE.BoxGeometry(1.28, 3.35, 0.28);
  const luv = doorGeoL.attributes.uv;
  for (let i = 0; i < luv.count; i++) luv.setXY(i, luv.getX(i) * 0.72, luv.getY(i) * 1.15);
  doorGeoL.translate(0.64, 0, 0);
  const doorL = new THREE.Mesh(doorGeoL, woodMat);
  doorL.position.set(x - 1.72, 1.68, gateZ + 0.18);
  doorL.rotation.y = 1.22;
  scene.add(doorL);
  const doorGeoR = new THREE.BoxGeometry(1.28, 3.35, 0.28);
  const ruv = doorGeoR.attributes.uv;
  for (let i = 0; i < ruv.count; i++) ruv.setXY(i, ruv.getX(i) * 0.72, ruv.getY(i) * 1.15);
  doorGeoR.translate(-0.64, 0, 0);
  const doorR = new THREE.Mesh(doorGeoR, woodMat);
  doorR.position.set(x + 1.72, 1.68, gateZ + 0.18);
  doorR.rotation.y = -1.22;
  scene.add(doorR);
  solids.push({ x: x - 2.05, z: gateZ + 0.62, hx: 0.32, hz: 0.62 });
  solids.push({ x: x + 2.05, z: gateZ + 0.62, hx: 0.32, hz: 0.62 });

  const hallZ = gateZ + CELL * 6.2;
  addBox(CELL * 6.4, WALL_H, 0.64, wallMat, x, WALL_H * 0.5, hallZ, 2.3, 2.3);
  addBox(0.64, WALL_H, CELL * 6.3, wallMat, x - CELL * 3.15, WALL_H * 0.5, gateZ + CELL * 3.1, 2.3, 2.3);
  addBox(0.64, WALL_H, CELL * 6.3, wallMat, x + CELL * 3.15, WALL_H * 0.5, gateZ + CELL * 3.1, 2.3, 2.3);

  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 3.6),
    new THREE.MeshBasicMaterial({ color: 0xffd090, transparent: true, opacity: 0.28, toneMapped: false, side: THREE.DoubleSide }),
  );
  glow.position.set(x, 1.9, gateZ + 1.15);
  scene.add(glow);
  const gateLight = new THREE.PointLight(0xffc27a, 28, 16, 1.25);
  gateLight.position.set(x, 2.9, gateZ + 1.4);
  scene.add(gateLight);
  const courtLight = new THREE.PointLight(0xffe0b0, 32, 18, 1.2);
  courtLight.position.set(x, 3.4, gateZ + 3.6);
  scene.add(courtLight);
  const hallFill = new THREE.PointLight(0xffe6c4, 22, 16, 1.25);
  hallFill.position.set(x, 3.1, gateZ + 6.2);
  scene.add(hallFill);
  addTorch(x - 2.35, 2.7, gateZ - 0.85, Math.PI / 2, true);
  addTorch(x + 2.35, 2.7, gateZ - 0.85, -Math.PI / 2, true);
  addTorch(x - 2.2, 2.8, hallZ - 0.4, Math.PI, true);
  addTorch(x + 2.2, 2.8, hallZ - 0.4, Math.PI, true);
}

function addTorch(x, y, z, face, lit) {
  const inwardX = Math.sin(face) * -0.18;
  const inwardZ = Math.cos(face) * -0.18;
  let light = null;
  if (lit) {
    light = null;
  }
  const flame = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 1.12),
    new THREE.MeshBasicMaterial({ map: lanternMap, alphaTest: 0.28, side: THREE.DoubleSide, toneMapped: false }),
  );
  flame.position.set(x + inwardX, y, z + inwardZ);
  flame.rotation.y = face;
  scene.add(flame);
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(2.15, 2.15),
    new THREE.MeshBasicMaterial({ map: glowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide, opacity: 0.62 }),
  );
  halo.position.set(x + inwardX * 1.15, y + 0.05, z + inwardZ * 1.15);
  halo.rotation.y = face;
  scene.add(halo);
  torches.push({ light, flame, halo, base: 16 });
  torchSpots.push({ x, z });
}

function scatterTorches() {
  let i = 0;
  const dirs = [[1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2], [0, 1, 0], [0, -1, Math.PI]];
  for (const k of walk) {
    const [cx, cz] = k.split(",").map(Number);
    if (nearVista(cx, cz)) continue;
    const [x, z] = worldOf(cx, cz);
    for (const [dx, dz, face] of dirs) {
      if (!closedEdge(cx, cz, dx, dz)) continue;
      i++;
      if (i % 2 !== 0) continue;
      const lit = i % 6 === 0;
      addTorch(x + dx * (CELL * 0.5 - 0.05), 2.12, z + dz * (CELL * 0.5 - 0.05), face, lit);
    }
  }
}

function addBillboards(map, items, alpha) {
  if (!items.length || !map) return;
  const geo = new THREE.PlaneGeometry(1, 1);
  const mat = new THREE.MeshBasicMaterial({ map, alphaTest: alpha, side: THREE.DoubleSide, toneMapped: false });
  const mesh = new THREE.InstancedMesh(geo, mat, items.length);
  const dummy = new THREE.Object3D();
  items.forEach((it, i) => {
    dummy.position.set(it.x, it.y, it.z);
    dummy.rotation.set(0, it.yaw, 0);
    dummy.scale.set(it.w, it.h, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  scene.add(mesh);
}

function addGlowPool(x, z) {
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 2.6),
    new THREE.MeshBasicMaterial({ map: decor.glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0.38 }),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(x, 0.04, z);
  scene.add(pool);
  glowBits.push(pool);
}

function sectionOf(cx, cz) {
  const [x, z] = worldOf(cx, cz);
  return nearestRoute(x, z, false).seg;
}

function dressHalls() {
  const banners = [], braziers = [], rubble = [], plants = [], flowers = [], reliefs = [], stones = [];
  const shafts = [], bases = [], caps = [];
  const dirs = [[1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2], [0, 1, 0], [0, -1, Math.PI]];
  let n = 0;
  for (const k of walk) {
    const [cx, cz] = k.split(",").map(Number);
    if (nearVista(cx, cz)) continue;
    const [x, z] = worldOf(cx, cz);
    const axis = corridorAxis(cx, cz);
    const sec = sectionOf(cx, cz);
    for (const [dx, dz, face] of dirs) {
      if (!closedEdge(cx, cz, dx, dz) || breachAt(cx, cz, dx, dz)) continue;
      n++;
      const wx = x + dx * (CELL * 0.5 - 0.08);
      const wz = z + dz * (CELL * 0.5 - 0.08);
      const inward = face + Math.PI;
      // Seven halls, each with a different dominant dressing so a turn is readable.
      if ((sec === 0 || sec === 6 || n % 5 === 0)) {
        banners.push({ x: wx - dx * 0.12, y: 2.55, z: wz - dz * 0.12, yaw: inward, w: 1.15, h: 2.35 });
      }
      if ((sec === 1 || sec === 5 || n % 6 === 1)) {
        reliefs.push({ x: wx - dx * 0.05, y: 2.4, z: wz - dz * 0.05, yaw: inward, w: 1.55, h: 2.05 });
        addBox(1.75, 2.25, 0.16, wallMat, wx + dx * 0.02, 2.4, wz + dz * 0.02, 1.6, 1.6, false, false);
      }
      if ((sec === 2 || sec === 6 || n % 4 === 2)) {
        const bx = x + dx * (CELL * 0.5 - 0.72);
        const bz = z + dz * (CELL * 0.5 - 0.72);
        braziers.push({ x: bx, y: 0.95, z: bz, yaw: inward, w: 1.15, h: 1.9 });
        solids.push({ x: bx, z: bz, hx: 0.38, hz: 0.38 });
        torchSpots.push({ x: bx, z: bz });
        addGlowPool(bx, bz);
        const halo = new THREE.Mesh(
          new THREE.PlaneGeometry(2.3, 2.3),
          new THREE.MeshBasicMaterial({ map: decor.glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide, opacity: 0.55 }),
        );
        halo.position.set(bx, 1.55, bz);
        halo.rotation.y = inward;
        scene.add(halo);
        torches.push({ light: null, flame: halo, halo, base: 16 });
      }
      if (sec === 3 || sec === 4) {
        if (n % 2 === 0) rubble.push({ x: x + dx * (CELL * 0.5 - 0.55), y: 0.42, z: z + dz * (CELL * 0.5 - 0.55), yaw: inward, w: 1.15, h: 0.85 });
        else plants.push({ x: x + dx * (CELL * 0.5 - 0.48), y: 0.38, z: z + dz * (CELL * 0.5 - 0.42), yaw: inward, w: 0.72, h: 0.72 });
      } else if (n % 4 === 0) {
        rubble.push({ x: x + dx * (CELL * 0.5 - 0.55), y: 0.42, z: z + dz * (CELL * 0.5 - 0.55), yaw: inward, w: 1.05, h: 0.78 });
      }
      if ((sec === 3 || sec === 0) && n % 3 === 1) {
        flowers.push({ x: wx - dx * 0.2, y: 3.55, z: wz - dz * 0.2, yaw: inward, w: 0.95, h: 1.15 });
      }
      if (sec === 1 && n % 3 === 0) {
        stones.push({ x: wx - dx * 0.05, y: 1.7, z: wz - dz * 0.05, yaw: inward, w: 0.85, h: 0.85 });
      }
      if (sec === 4) {
        const moon = new THREE.Mesh(
          new THREE.PlaneGeometry(2.8, 2.8),
          new THREE.MeshBasicMaterial({ map: decor.glow, color: 0x8eb7ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0.42 }),
        );
        moon.rotation.x = -Math.PI / 2;
        moon.position.set(x, 0.05, z);
        scene.add(moon);
      }
    }
    if (axis && (cx + cz) % 3 === 0) {
      const side = axis === "z" ? [[1, 0], [-1, 0]] : [[0, 1], [0, -1]];
      for (const [dx, dz] of side) {
        const ox = cx + dx, oz = cz + dz;
        if (!walk.has(key(ox, oz)) || !closedEdge(ox, oz, dx, dz) || breachAt(ox, oz, dx, dz)) continue;
        const [ex, ez] = worldOf(ox, oz);
        const px = ex + dx * (CELL * 0.5 - 0.58);
        const pz = ez + dz * (CELL * 0.5 - 0.58);
        shafts.push({ x: px, z: pz });
        bases.push({ x: px, z: pz });
        caps.push({ x: px, z: pz });
        columns.push({ x: px, z: pz, r: 0.42, h: 4.7 });
        solids.push({ x: px, z: pz, hx: 0.42, hz: 0.42 });
      }
    }
  }
  // Turn walls face the camera before Anna rounds the corner, so they carry a banner and a relief.
  for (const [cx, cz] of pathCells.slice(1, -1)) {
    const [x, z] = worldOf(cx, cz);
    for (const [dx, dz, face] of dirs) {
      if (!closedEdge(cx, cz, dx, dz)) continue;
      const wx = x + dx * (CELL * 0.5 - 0.1);
      const wz = z + dz * (CELL * 0.5 - 0.1);
      banners.push({ x: wx, y: 2.6, z: wz, yaw: face + Math.PI, w: 1.25, h: 2.5 });
      reliefs.push({ x: wx - dz * 1.15, y: 2.2, z: wz - dx * 1.15, yaw: face + Math.PI, w: 1.4, h: 1.75 });
    }
  }
  for (const [cx, cz] of pathCells.slice(1, -1)) {
    const [x, z] = worldOf(cx, cz);
    addGlowPool(x, z);
    const mark = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 3.4),
      new THREE.MeshBasicMaterial({ map: decor.glow, color: 0xffe2a0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0.5 }),
    );
    mark.rotation.x = -Math.PI / 2;
    mark.position.set(x, 0.06, z);
    scene.add(mark);
  }
  addBillboards(decor.banner, banners, 0.2);
  addBillboards(decor.brazier, braziers, 0.22);
  addBillboards(decor.rubble, rubble, 0.22);
  addBillboards(decor.lotus, plants, 0.22);
  addBillboards(decor.flowers, flowers, 0.22);
  addBillboards(decor.relief, reliefs, 0.08);
  addBillboards(decor.spiral, stones, 0.22);
  placeColumns(shafts, bases, caps);
}

function placeColumns(shafts, bases, caps) {
  if (!shafts.length) return;
  const dummy = new THREE.Object3D();
  const make = (geo, mat, list, y, sy) => {
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((p, i) => {
      dummy.position.set(p.x, y, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, sy, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    scene.add(mesh);
  };
  const shaft = new THREE.CylinderGeometry(0.34, 0.38, 3.85, 8, 3);
  const base = new THREE.CylinderGeometry(0.54, 0.58, 0.42, 8, 1);
  const cap = new THREE.CylinderGeometry(0.58, 0.4, 0.4, 8, 1);
  make(shaft, columnMat, shafts, 2.15, 1);
  make(base, baseMat, bases, 0.2, 1);
  make(cap, baseMat, caps, 4.15, 1);
}

function blocked(x, z) {
  if (!isWalk(x, z)) return true;
  for (const s of solids) {
    if (Math.abs(x - s.x) < s.hx + HR && Math.abs(z - s.z) < s.hz + HR) return true;
  }
  return false;
}

function insideWall(x, y, z, pad = 0.18) {
  for (const b of wallBoxes) {
    if (Math.abs(x - b.x) < b.hx + pad && Math.abs(z - b.z) < b.hz + pad && y > b.y0 - 0.04 && y < b.y1 + 0.04) return true;
  }
  for (const c of columns) {
    if (y < c.h + 0.2 && Math.hypot(x - c.x, z - c.z) < c.r + pad) return true;
  }
  return false;
}

function losClear(ax, ay, az, bx, by, bz) {
  for (let i = 1; i <= 8; i++) {
    const t = i / 8;
    if (insideWall(ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t, 0.1)) return false;
  }
  return true;
}

function wallClearance(x, z) {
  let best = 4;
  for (const b of wallBoxes) {
    const dx = Math.max(Math.abs(x - b.x) - b.hx, 0);
    const dz = Math.max(Math.abs(z - b.z) - b.hz, 0);
    const inside = Math.abs(x - b.x) < b.hx && Math.abs(z - b.z) < b.hz;
    const d = inside ? -0.2 : Math.hypot(dx, dz);
    if (d < best) best = d;
  }
  return best;
}

function cameraSpotOk(x, z) {
  if (!isWalk(x, z)) return false;
  if (insideWall(x, 2.2, z, 0.42)) return false;
  if (wallClearance(x, z) < 0.38) return false;
  const pads = [[0.34, 0], [-0.34, 0], [0, 0.34], [0, -0.34]];
  for (const [ox, oz] of pads) {
    if (!isWalk(x + ox, z + oz)) return false;
    if (insideWall(x + ox, 2.2, z + oz, 0.08)) return false;
  }
  const dx = S.x - x, dz = S.z - z;
  const len = Math.hypot(dx, dz) || 1;
  if (insideWall(x + (dx / len) * 0.7, 1.7, z + (dz / len) * 0.7, 0.06)) return false;
  return losClear(S.x, 1.35, S.z, x, 2.2, z);
}

function corridorOpen(yaw, dist) {
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  return isWalk(S.x + fx * 1.5, S.z + fz * 1.5) && isWalk(S.x + fx * dist, S.z + fz * dist);
}

function openLength(yaw) {
  let len = 0;
  for (let d = 0.7; d <= 9.2; d += 0.4) {
    if (!isWalk(S.x + Math.sin(yaw) * d, S.z + Math.cos(yaw) * d)) break;
    len = d;
  }
  return len;
}

// At a corner the wall ahead is close, so look down the corridor that is still open.
function lookYaw() {
  const ahead = openLength(S.camYaw);
  if (ahead >= 4.4) return S.camYaw;
  let bestYaw = S.camYaw, best = ahead;
  for (let i = 0; i < 28; i++) {
    const yaw = (i / 28) * Math.PI * 2;
    const len = openLength(yaw);
    const facing = Math.cos(angDiff(S.camYaw, yaw));
    const score = len + Math.max(0, facing) * 0.7;
    if (score > best + 0.35) { best = score; bestYaw = yaw; }
  }
  return bestYaw;
}

function cameraSeesAhead(tx, tz) {
  const yaw = lookYaw();
  if (openLength(yaw) < 3.2) return false;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  if (!losClear(tx, 1.7, tz, S.x, 1.3, S.z)) return false;
  return losClear(tx, 1.8, tz, S.x + fx * 3.2, 1.25, S.z + fz * 3.2);
}

function routePoints() {
  return pathCells.map(([cx, cz]) => worldOf(cx, cz));
}

function segLen(i) {
  const pts = routePoints();
  return Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
}

function segYaw(i) {
  const pts = routePoints();
  return Math.atan2(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
}

function vistaSeg(cx, cz) {
  if (Math.abs(cx - 4) <= 2 && cz >= 19 && cz <= 23) return 0;
  if (Math.abs(cx - 18) <= 2 && cz >= 35 && cz <= 39) return 2;
  if (Math.abs(cx - 4) <= 2 && cz >= 51 && cz <= 55) return 4;
  return -1;
}

function nearestRoute(x, z, keep) {
  const pts = routePoints();
  const [cx, cz] = cellOf(x, z);
  const forced = vistaSeg(cx, cz);
  let best = { d: 1e9, s: 0, seg: 0 };
  let acc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0], bz = pts[i + 1][1];
    const vx = bx - ax, vz = bz - az;
    const len = Math.hypot(vx, vz) || 1;
    let t = ((x - ax) * vx + (z - az) * vz) / (len * len);
    t = clamp(t, 0, 1);
    const px = ax + vx * t, pz = az + vz * t;
    const d = Math.hypot(x - px, z - pz);
    const s = acc + t * len;
    const jump = keep ? Math.abs(s - routeS) : 0;
    const score = d + (forced >= 0 && i !== forced ? 12 : 0) + (keep && jump > 7 ? 6 : 0);
    if (score < best.d) best = { d: score, s, seg: i };
    acc += len;
  }
  routeLen = acc;
  return best;
}

function routeHeading(x, z) {
  const hit = nearestRoute(x, z, true);
  routeS = hit.s;
  let acc = 0;
  const before = 5.4, after = 2.6;
  for (let i = 0; i < pathCells.length - 2; i++) {
    acc += segLen(i);
    if (hit.s > acc - before && hit.s < acc + after) {
      const t = clamp((hit.s - (acc - before)) / (before + after), 0, 1);
      const ease = t * t * (3 - 2 * t);
      const y0 = segYaw(i), y1 = segYaw(i + 1);
      return y0 + angDiff(y0, y1) * ease;
    }
  }
  return segYaw(hit.seg);
}

function tintSections() {
  const tint = [
    [1.04, 0.98, 0.9],
    [0.96, 0.97, 1.02],
    [1.06, 0.93, 0.82],
    [0.93, 1.0, 0.9],
    [0.8, 0.9, 1.1],
    [1.0, 0.94, 0.88],
    [1.1, 0.98, 0.76],
  ];
  const v = new THREE.Vector3();
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.color) return;
    o.updateMatrixWorld(true);
    const pos = o.geometry.attributes.position;
    const col = o.geometry.attributes.color;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      const [cx, cz] = cellOf(v.x, v.z);
      const t = tint[sectionOf(cx, cz)] || tint[0];
      col.setXYZ(i, col.getX(i) * t[0], col.getY(i) * t[1], col.getZ(i) * t[2]);
    }
    col.needsUpdate = true;
  });
}

function moveHero(dt) {
  let ax = (keys.r - keys.l) + joy.x;
  let ay = (keys.u - keys.d) - joy.y;
  const mag = Math.hypot(ax, ay);
  if (mag > 1) { ax /= mag; ay /= mag; }
  const fx = Math.sin(S.camYaw), fz = Math.cos(S.camYaw);
  const rx = -Math.cos(S.camYaw), rz = Math.sin(S.camYaw);
  const wishX = rx * ax + fx * ay;
  const wishZ = rz * ax + fz * ay;
  const sp = Math.hypot(wishX, wishZ);
  S.vx = wishX * SPEED;
  S.vz = wishZ * SPEED;
  if (sp > 0.08) {
    S.yaw = Math.atan2(S.vx, S.vz);
    S.idleT = 0;
    const nx = S.x + S.vx * dt;
    const nz = S.z + S.vz * dt;
    if (!blocked(nx, S.z)) S.x = nx;
    if (!blocked(S.x, nz)) S.z = nz;
    S.anim += (Math.hypot(S.vx, S.vz) * dt) / 3.4;
  } else {
    S.vx = 0; S.vz = 0; S.idleT += dt;
  }
}

function viewYaw() {
  if (!camera) return S.camYaw;
  return Math.atan2(S.x - camera.position.x, S.z - camera.position.z);
}

function footPads(img, cw, ch) {
  const c = document.createElement("canvas");
  c.width = img.naturalWidth || img.width;
  c.height = img.naturalHeight || img.height;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const pix = g.getImageData(0, 0, c.width, c.height).data;
  const pads = [];
  for (let fr = 0; fr < 16; fr++) {
    const x0 = (fr % 8) * cw;
    const y0 = Math.floor(fr / 8) * ch;
    let pad = 0;
    for (let y = ch - 1; y >= 0; y--) {
      let hit = false;
      for (let x = 0; x < cw; x++) {
        if (pix[((y0 + y) * c.width + x0 + x) * 4 + 3] > 90) { hit = true; break; }
      }
      if (hit) { pad = ch - 1 - y; break; }
    }
    pads.push(pad);
  }
  return pads;
}

function heroView() {
  const rel = angDiff(viewYaw(), S.yaw);
  const ar = Math.abs(rel);
  const hkey = ar < 0.4 ? "back" : ar < 1.15 ? "back34" : ar < 1.95 ? "side" : "front34";
  return { rel, hkey, hs: HSET[hkey] };
}

function updateHero() {
  const { rel, hkey, hs } = heroView();
  const moving = Math.hypot(S.vx, S.vz) > 0.45;
  const fr = moving ? Math.floor(S.anim * 16) % 16 : hs.idle;
  const map = heroTexs[hkey];
  heroMesh.material.map = map;
  map.offset.set((fr % 8) / 8, 1 - (Math.floor(fr / 8) + 1) / 2);
  const hh = hs.ch * UPP;
  const flip = rel > 0.05 ? -1 : 1;
  heroMesh.scale.set(hs.cw * UPP * flip, hh, 1);
  const pad = hs.foot ? hs.foot[fr] : 0;
  heroMesh.position.set(S.x, -pad * UPP - 0.018, S.z);
  heroMesh.rotation.order = "YXZ";
  heroMesh.rotation.y = viewYaw();
  heroMesh.rotation.x = 0.08;
  shadowMesh.position.set(S.x, 0.025, S.z);
  shadowMesh.visible = true;
  if (heroFill) heroFill.position.set(S.x, 2.05, S.z);
  S.view = hkey;
  S.frame = fr;
}

function viewReach(x, z, yaw) {
  let len = 0;
  for (let d = 0.55; d <= 4.4; d += 0.35) {
    const px = x + Math.sin(yaw) * d;
    const pz = z + Math.cos(yaw) * d;
    if (!isWalk(px, pz) || insideWall(px, 1.55, pz, 0.04)) break;
    len = d;
  }
  return len;
}

function updateCamera(dt) {
  // Heading follows the route toward the exit. The stick never turns the camera.
  const want = routeHeading(S.x, S.z);
  S.camYaw += Math.sin(angDiff(S.camYaw, want)) * Math.min(1, dt * 3.4);
  S.camYaw = Math.atan2(Math.sin(S.camYaw), Math.cos(S.camYaw));
  const portrait = camera.aspect < 0.8;
  const backMax = portrait ? 3.9 : 3.5;
  const backMin = portrait ? 3.05 : 2.55;
  let best = null;
  const consider = (tx, tz, dist, bias, minDist = backMin) => {
    if (dist < minDist - 0.02) return;
    if (!cameraSpotOk(tx, tz)) return;
    if (wallClearance(tx, tz) < 0.62) return;
    const yawToAnna = Math.atan2(S.x - tx, S.z - tz);
    const reach = viewReach(tx, tz, yawToAnna);
    if (reach < dist + 0.8) return;
    if (!losClear(tx, 2.05, tz, S.x, 1.25, S.z)) return;
    const score = dist + bias + wallClearance(tx, tz) * 0.9 + Math.min(reach, 5) * 0.25;
    if (!best || score > best.score) best = { x: tx, z: tz, dist, score };
  };
  for (let d = backMax; d >= backMin; d -= 0.08) {
    consider(S.x - Math.sin(S.camYaw) * d, S.z - Math.cos(S.camYaw) * d, d, 1.2);
    if (best && best.dist >= d - 0.02) break;
  }
  if (!best) {
    const orbit = [0.2, -0.2, 0.42, -0.42, 0.68, -0.68, 0.95, -0.95, 1.25, -1.25, 1.55, -1.55, 1.9, -1.9];
    for (let d = backMax; d >= 2.55; d -= 0.1) {
      for (const ang of orbit) {
        const yaw = S.camYaw + ang;
        consider(S.x - Math.sin(yaw) * d, S.z - Math.cos(yaw) * d, d, -Math.abs(ang) * 0.7, 2.55);
      }
      if (best) break;
    }
  }
  if (!best) {
    for (let d = 3.4; d >= 2.2; d -= 0.12) {
      for (let a = 0; a < 28; a++) {
        const yaw = (a / 28) * Math.PI * 2;
        const tx = S.x - Math.sin(yaw) * d;
        const tz = S.z - Math.cos(yaw) * d;
        if (!isWalk(tx, tz) || insideWall(tx, 2.1, tz, 0.38)) continue;
        if (wallClearance(tx, tz) < 0.48) continue;
        if (!losClear(tx, 2.0, tz, S.x, 1.2, S.z)) continue;
        const yawToAnna = Math.atan2(S.x - tx, S.z - tz);
        const reach = viewReach(tx, tz, yawToAnna);
        const score = d + wallClearance(tx, tz) * 0.8 + reach * 0.3;
        if (!best || score > best.score) best = { x: tx, z: tz, dist: d, score };
      }
      if (best && best.dist >= d - 0.02) break;
    }
  }
  if (!best) {
    best = camReady && isWalk(camX, camZ) && !insideWall(camX, 2.1, camZ, 0.3)
      ? { x: camX, z: camZ, dist: Math.hypot(S.x - camX, S.z - camZ) }
      : { x: S.x - Math.sin(S.camYaw) * 1.8, z: S.z - Math.cos(S.camYaw) * 1.8, dist: 1.8 };
  }
  const live = camReady ? Math.hypot(S.x - camX, S.z - camZ) : 0;
  const liveClear = camReady ? wallClearance(camX, camZ) : 0;
  if (!camReady || live < backMin - 0.28 || liveClear < 0.5 || insideWall(camX, 2.15, camZ, 0.22)) {
    camX = best.x; camZ = best.z; camReady = true;
  } else {
    const k = 1 - Math.exp(-dt * 10);
    const nx = lerp(camX, best.x, k);
    const nz = lerp(camZ, best.z, k);
    const nd = Math.hypot(S.x - nx, S.z - nz);
    if (nd >= backMin - 0.22 && cameraSpotOk(nx, nz) && wallClearance(nx, nz) >= 0.52 && !insideWall(nx, 2.15, nz, 0.22)) {
      camX = nx; camZ = nz;
    } else {
      camX = best.x; camZ = best.z;
    }
  }
  if ((!cameraSpotOk(camX, camZ) || wallClearance(camX, camZ) < 0.46) && cameraSpotOk(best.x, best.z)) {
    camX = best.x; camZ = best.z;
  }
  const liveDist = Math.hypot(S.x - camX, S.z - camZ) || best.dist;
  const ahead = openLength(S.camYaw);
  const hit = nearestRoute(S.x, S.z, true);
  // Vista bays stay open past a corner, so look along the route heading once it starts turning.
  const turning = Math.abs(angDiff(segYaw(hit.seg), S.camYaw)) > 0.22 || (ahead < 7.2 && Math.abs(angDiff(S.camYaw, lookYaw())) > 0.32);
  const camY = turning || ahead < 5.4 ? 2.85 : liveDist < 2.8 ? 2.5 : 2.24;
  camera.position.set(camX, camY, camZ);
  if (S.shake > 0) {
    camera.position.x += (Math.random() - 0.5) * 0.08;
    camera.position.y += (Math.random() - 0.5) * 0.05;
    S.shake -= dt;
  }
  // Straight halls keep Anna centered. At a corner, look into the open turn so the wall does not fill the phone.
  let lookX = S.x, lookZ = S.z, lookY = 1.08;
  if (turning) {
    const reach = Math.min(6.4, Math.max(2.8, openLength(S.camYaw) * 0.7));
    lookX = S.x + Math.sin(S.camYaw) * reach;
    lookZ = S.z + Math.cos(S.camYaw) * reach;
    lookY = 1.38;
  }
  camera.lookAt(lookX, lookY, lookZ);
  camera.updateMatrixWorld();
  const framed = new THREE.Vector3(S.x, 1.15, S.z).project(camera);
  // Keep looking into the turn. If Anna nears the edge, ease the look back toward her instead of filling the phone with the wall.
  const edge = turning ? 0.92 : 0.62;
  if (Math.abs(framed.x) > edge || framed.y < -0.82 || framed.y > 0.62) {
    if (turning) {
      lookX = lerp(lookX, S.x, 0.55);
      lookZ = lerp(lookZ, S.z, 0.55);
      camera.lookAt(lookX, 1.16, lookZ);
      camera.updateMatrixWorld();
      const again = new THREE.Vector3(S.x, 1.15, S.z).project(camera);
      if (Math.abs(again.x) > 0.96 || again.y < -0.86 || again.y > 0.7) camera.lookAt(S.x, 1.08, S.z);
    } else camera.lookAt(S.x, 1.08, S.z);
  }
  const wantFov = portrait ? 78 : 58;
  if (Math.abs(camera.fov - wantFov) > 0.2) {
    camera.fov = wantFov;
    camera.updateProjectionMatrix();
  }
}

function ensureAudio() {
  if (audio) { if (audio.state === "suspended") audio.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  audio = new AC();
}
function roar() {
  if (!audio) return;
  const t = audio.currentTime;
  const o = audio.createOscillator();
  const g = audio.createGain();
  const f = audio.createBiquadFilter();
  o.type = "sawtooth";
  o.frequency.setValueAtTime(70, t);
  o.frequency.exponentialRampToValueAtTime(38, t + 1.1);
  f.type = "lowpass"; f.frequency.value = 420;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.22, t + 0.08);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
  o.connect(f); f.connect(g); g.connect(audio.destination);
  o.start(t); o.stop(t + 1.25);
}
function stepSnd() {
  if (!audio) return;
  const t = audio.currentTime;
  const o = audio.createOscillator();
  const g = audio.createGain();
  o.type = "triangle";
  o.frequency.value = 90 + Math.random() * 30;
  g.gain.setValueAtTime(0.04, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
  o.connect(g); g.connect(audio.destination);
  o.start(t); o.stop(t + 0.09);
}

function spawnDebris(x, z) {
  for (let i = 0; i < 6; i++) {
    const s = 0.16 + Math.random() * 0.18;
    const m = addBox(s, s * 0.7, s, wallMat, x + (Math.random() - 0.5) * 1.5, 4.4 + Math.random(), z + (Math.random() - 0.5) * 1.2, 1.2, 1.2, false, false);
    debris.push({ m, vy: -0.2, life: 2.2 });
  }
}

function updateTitans(dt, t) {
  for (const tn of titans) {
    if (!tn.root) continue;
    if (tn.fire) tn.fire.material.opacity = 0.55 + Math.sin(t * 7) * 0.25;
    if (tn.eyeL) tn.eyeL.intensity = 14 + Math.sin(t * 5) * 3;
    if (tn.root) {
      const breath = Math.sin(t * 1.15);
      tn.root.scale.setScalar(1 + breath * 0.012);
      tn.root.position.y = breath * 0.04;
    }
    const d = Math.hypot(S.x - tn.x, S.z - tn.z);
    if (d < 16 && !tn.seen) {
      tn.seen = true;
      S.shake = 0.8;
      roar();
      spawnDebris(tn.breachX ?? tn.x, tn.breachZ ?? tn.z);
    }
  }
  for (const b of debris) {
    b.life -= dt;
    b.vy -= 14 * dt;
    b.m.position.y += b.vy * dt;
    b.m.rotation.x += dt * 2;
    if (b.m.position.y < 0.12) { b.m.position.y = 0.12; b.vy = 0; }
    b.m.visible = b.life > 0;
  }
}

function titanEnv() {
  const envScene = new THREE.Scene();
  envScene.add(new THREE.HemisphereLight(0xffe4c4, 0x3a2214, 1.35));
  const sun = new THREE.DirectionalLight(0xffd2a0, 1.4);
  sun.position.set(-4, 8, 6);
  envScene.add(sun);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(envScene, 0.06).texture;
  pmrem.dispose();
  return tex;
}

async function loadTitan() {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  await MeshoptDecoder.ready;
  const gltf = await loader.loadAsync(BASE + "titan.glb");
  const envMap = titanEnv();
  for (const tn of titans) {
    const root = gltf.scene.clone(true);
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    box.getSize(size);
    let base = size.y > 0.01 ? 8.8 / size.y : 1;
    const wide = Math.max(size.x, size.z) * base;
    if (wide > 6.6) base *= 6.6 / wide;
    root.scale.setScalar(base);
    const box2 = new THREE.Box3().setFromObject(root);
    const c = new THREE.Vector3();
    box2.getCenter(c);
    root.position.x -= c.x;
    root.position.z -= c.z;
    root.position.y -= box2.min.y;
    const holder = new THREE.Group();
    holder.add(root);
    holder.position.set(tn.x, 0, tn.z);
    holder.rotation.y = tn.yaw;
    scene.add(holder);
    tn.root = holder;
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.frustumCulled = false;
      const src = Array.isArray(o.material) ? o.material : [o.material];
      const cloned = src.map((m) => {
        if (!m) return m;
        const copy = m.clone();
        if (copy.map) copy.map.colorSpace = THREE.SRGBColorSpace;
        copy.envMap = envMap;
        copy.envMapIntensity = 0.85;
        if (copy.metalness !== undefined) copy.metalness = Math.min(copy.metalness, 0.28);
        if (copy.roughness !== undefined) copy.roughness = Math.max(copy.roughness, 0.48);
        if (copy.emissiveIntensity !== undefined) copy.emissiveIntensity = 2.15;
        return copy;
      });
      o.material = Array.isArray(o.material) ? cloned : cloned[0];
    });
    const fire = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.9), new THREE.MeshBasicMaterial({ map: flameTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide }));
    fire.position.set(0, 3.35, 1.05);
    holder.add(fire);
    tn.fire = fire;
    const eye = new THREE.PointLight(0xffb060, 10, 10, 1.5);
    eye.position.set(0, 6.1, 0.9);
    holder.add(eye);
    tn.eyeL = eye;
    const chest = new THREE.PointLight(0xff5a18, 16, 10, 1.45);
    chest.position.set(0, 3.5, 1.15);
    holder.add(chest);
    const key = new THREE.PointLight(0xffe0b8, 14, 12, 1.4);
    key.position.set(-2.2, 5.4, 2.4);
    holder.add(key);
  }
}

function resize() {
  const w = canvas.clientWidth || innerWidth;
  const h = canvas.clientHeight || innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w / h < 0.8 ? 78 : 58;
  camera.updateProjectionMatrix();
}

function hud() {
  $("at-hud").classList.toggle("on", S.mode === "play");
  const t = Math.floor(S.time);
  $("at-time").textContent = Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0");
  const left = Math.max(0, Math.round(routeLen - routeS));
  $("at-goal").textContent = "Reach the exit gate · " + left + " m";
}

let last = 0, stepAcc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  try {
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  if (S.mode === "play") {
    S.time += dt;
    moveHero(dt);
    stepAcc += Math.hypot(S.vx, S.vz) * dt;
    if (stepAcc > 1.15) { stepAcc = 0; stepSnd(); }
    if (S.z > exit.z + 0.2 && Math.abs(S.x - exit.x) < 1.55) win();
  }
  if (S.mode !== "win") updateCamera(dt);
  updateHero();
  updateTitans(dt, now / 1000);
  for (const tr of torches) {
    if (tr.light) tr.light.intensity = tr.base + Math.sin(now / 90 + tr.base) * 2;
    tr.flame.scale.setScalar(0.92 + Math.sin(now / 70) * 0.08);
    tr.halo.material.opacity = 0.42 + Math.sin(now / 80) * 0.1;
  }
  hud();
  renderer.render(scene, camera);
  if (DIAG) paintDiag();
  } catch (err) {
    diag.errors.push(String(err && err.message || err).slice(0, 180));
    console.error(err);
    fallbackDraw();
  }
}

function fallbackDraw() {
  if (!scene || !renderer || !camera) return;
  scene.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const next = mats.map((m) => {
      if (!m || m.isMeshBasicMaterial) return m;
      return new THREE.MeshBasicMaterial({ map: m.map || null, color: m.color || 0xffffff, toneMapped: false });
    });
    o.material = Array.isArray(o.material) ? next : next[0];
  });
  try { renderer.render(scene, camera); } catch (err) { console.error(err); }
}

function paintDiag() {
  let el = document.getElementById("at-diag");
  if (!el) {
    el = document.createElement("div");
    el.id = "at-diag";
    el.style.cssText = "position:absolute;z-index:7;left:8px;bottom:8px;max-width:70%;color:#ffe7c8;font:11px/1.3 monospace;background:rgba(0,0,0,.45);padding:4px 6px;pointer-events:none";
    $("at-stage").appendChild(el);
  }
  el.textContent = (diag.gpu || "gpu?") + (diag.errors.length ? " | " + diag.errors[0] : " | ok");
}

function win() {
  if (S.won) return;
  S.won = true;
  S.mode = "win";
  S.vx = 0;
  S.vz = 0;
  $("at-wintext").textContent = "Anna reached the exit in " + $("at-time").textContent + ".";
  $("at-win").hidden = false;
  $("at-touch").classList.remove("on");
}

function start() {
  ensureAudio();
  S.mode = "play";
  S.won = false;
  S.time = 0;
  S.shake = 0;
  camReady = false;
  const [sx, sz] = worldOf(4, 3);
  S.x = sx; S.z = sz; S.yaw = 0; S.camYaw = 0; S.anim = 0; routeS = 0;
  for (const tn of titans) tn.seen = false;
  $("at-menu").hidden = true;
  $("at-win").hidden = true;
  $("at-touch").classList.add("on");
}

function bind() {
  addEventListener("keydown", (e) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(e.key)) e.preventDefault();
    if (e.key === "a" || e.key === "A" || e.key === "ArrowLeft") keys.l = 1;
    if (e.key === "d" || e.key === "D" || e.key === "ArrowRight") keys.r = 1;
    if (e.key === "w" || e.key === "W" || e.key === "ArrowUp") keys.u = 1;
    if (e.key === "s" || e.key === "S" || e.key === "ArrowDown") keys.d = 1;
  });
  addEventListener("keyup", (e) => {
    if (e.key === "a" || e.key === "A" || e.key === "ArrowLeft") keys.l = 0;
    if (e.key === "d" || e.key === "D" || e.key === "ArrowRight") keys.r = 0;
    if (e.key === "w" || e.key === "W" || e.key === "ArrowUp") keys.u = 0;
    if (e.key === "s" || e.key === "S" || e.key === "ArrowDown") keys.d = 0;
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
  $("at-start").addEventListener("click", start);
  $("at-again").addEventListener("click", start);
  $("at-pause").addEventListener("click", () => {
    if (S.mode === "play") { S.mode = "pause"; $("at-menu").hidden = false; $("at-start").textContent = "Resume"; }
    else if (S.mode === "pause") { S.mode = "play"; $("at-menu").hidden = true; }
  });
  addEventListener("resize", resize);
}

async function boot() {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "default", failIfMajorPerformanceCaveat: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.25));
  const gl = renderer.getContext();
  const dbg = gl.getExtension("WEBGL_debug_renderer_info");
  diag.gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); diag.errors.push("webgl context lost"); });
  renderer.debug.onShaderError = (gl, program, vs, fs) => {
    const msg = (gl.getShaderInfoLog(fs) || gl.getShaderInfoLog(vs) || "shader error").slice(0, 180);
    diag.errors.push(msg);
    console.error(msg);
  };
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8a5a38);
  scene.fog = new THREE.Fog(0xc4966c, 34, 78);
  camera = new THREE.PerspectiveCamera(78, 1, 0.08, 80);
  scene.add(new THREE.HemisphereLight(0xfff6ea, 0xc09060, 2.05));
  const sun = new THREE.DirectionalLight(0xffe4bc, 1.7);
  sun.position.set(-8, 16, -6);
  scene.add(sun);
  heroFill = new THREE.PointLight(0xffe2c0, 8, 8, 1.55);
  scene.add(heroFill);

  const names = ["hero-back.webp", "hero-back34.webp", "hero-side.webp", "hero-front34.webp", "hero-front.webp", "tex-wall.webp", "tex-floor.webp", "props.webp", "banner.webp", "prop-brazier.webp", "prop-rubble.webp", "relief-face.webp", "bg-city.webp", "bg-sunset.webp"];
  const imgs = {};
  await Promise.all(names.map(async (n) => { imgs[n] = await loadImage(n); }));
  for (const [k, hs] of Object.entries(HSET)) {
    const t = texFrom(imgs[hs.file], false);
    if (!hs.single) { t.repeat.set(1 / 8, 1 / 2); }
    hs.foot = footPads(imgs[hs.file], hs.cw, hs.ch);
    heroTexs[k] = t;
  }
  const wallTex = texFrom(imgs["tex-wall.webp"], true);
  const floorTex = texFrom(imgs["tex-floor.webp"], true);
  const propsTex = texFrom(imgs["props.webp"], false);
  lanternMap = frameTex(propsTex, 6, 1);
  decor.lotus = frameTex(propsTex, 6, 0);
  decor.flowers = frameTex(propsTex, 6, 2);
  decor.spiral = frameTex(propsTex, 6, 3);
  decor.banner = texFrom(imgs["banner.webp"], false);
  decor.brazier = texFrom(imgs["prop-brazier.webp"], false);
  decor.rubble = texFrom(imgs["prop-rubble.webp"], false);
  decor.relief = texFrom(imgs["relief-face.webp"], false);
  decor.city = texFrom(imgs["bg-city.webp"], false);
  decor.sunset = texFrom(imgs["bg-sunset.webp"], false);
  decor.glow = glowTex();
  wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;

  // Unlit textured stone. Lambert and ACES dropped the corridor on the owner's phone while sprites still drew.
  wallMat = new THREE.MeshBasicMaterial({ map: wallTex, color: 0xf0e2d0, vertexColors: true, toneMapped: false });
  floorMat = new THREE.MeshBasicMaterial({ map: floorTex, color: 0xcbb79a, vertexColors: true, toneMapped: false });
  floorMat.polygonOffset = true;
  floorMat.polygonOffsetFactor = 1;
  floorMat.polygonOffsetUnits = 1;
  ceilMat = new THREE.MeshBasicMaterial({ map: wallTex, color: 0xc4a07c, vertexColors: true, toneMapped: false });
  alcoveCeilMat = new THREE.MeshBasicMaterial({ map: wallTex, color: 0x4a3224, toneMapped: false });
  alcoveWallMat = new THREE.MeshBasicMaterial({ map: wallTex, color: 0xf0e2d0, toneMapped: false });
  beamMat = new THREE.MeshBasicMaterial({ map: wallTex, color: 0xb08968, vertexColors: true, toneMapped: false });
  woodMat = new THREE.MeshBasicMaterial({ map: woodTex(), color: 0xffe2c0, toneMapped: false });
  columnMat = new THREE.MeshBasicMaterial({ map: wallTex, color: 0xe7d3ba, toneMapped: false });
  baseMat = new THREE.MeshBasicMaterial({ map: wallTex, color: 0xcbb394, toneMapped: false });

  buildRoute();
  buildWorld();
  scatterTorches();
  dressHalls();
  shadeFloors();
  warmTorches();
  tintSections();
  nearestRoute(S.x, S.z, false);

  const hg = new THREE.PlaneGeometry(1, 1);
  hg.translate(0, 0.5, 0);
  heroMesh = new THREE.Mesh(hg, new THREE.MeshBasicMaterial({ map: heroTexs.back, color: 0xfff6ea, alphaTest: 0.35, side: THREE.DoubleSide, toneMapped: false }));
  scene.add(heroMesh);
  shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.15), new THREE.MeshBasicMaterial({ map: radialShadow(), transparent: true, depthWrite: false, toneMapped: false }));
  shadowMesh.rotation.x = -Math.PI / 2;
  scene.add(shadowMesh);

  await loadTitan();
  bind();
  resize();
  $("at-loading").hidden = true;
  if (TEST) {
    window.__annaTest = S;
    window.__annaCam = () => ({ x: camX, z: camZ, yaw: S.camYaw, dist: Math.hypot(S.x - camX, S.z - camZ), y: camera.position.y, blocked: insideWall(camX, 2.2, camZ, 0.08) });
    window.__annaPath = pathCells.map(([cx, cz]) => worldOf(cx, cz));
    window.__annaWarp = (x, z, yaw = 0) => { S.x = x; S.z = z; S.yaw = yaw; S.camYaw = yaw; camReady = false; };
  }
  requestAnimationFrame(frame);
}

boot().catch((err) => {
  $("at-loading").textContent = "Could not start the corridor test.";
  console.error(err);
});
