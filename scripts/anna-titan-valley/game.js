// Anna valley test. Joystick mapping matches the corridor scene.
// Bundle: games/play/anna-titan-valley/anna-valley.js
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
const PLAY = 70;
const HR = 0.52;

const canvas = $("at-c");
const keys = { l: 0, r: 0, u: 0, d: 0 };
const joy = { x: 0, y: 0, active: false };
const S = {
  mode: "menu", x: 0, z: 28, vx: 0, vz: 0, yaw: Math.PI, camYaw: Math.PI, anim: 0, idleT: 0,
  time: 0, alert: 0, runes: 0, won: false, view: "back", frame: 9, hidden: false,
  safeX: 0, safeZ: 28, flash: 0, dragonT: 0,
};

let renderer, scene, camera, heroMesh, shadowMesh, heroTexs = {};
let titan = null, gazeMesh = null, dragonMesh = null;
let trees = [];
let covers = [];
let runeMeshes = [];
let treeMeshes = [];
let camDrag = null;
let camX = 0, camY = 4, camZ = 34, camReady = false;

const RUNES = [
  { x: -22, z: 8 },
  { x: 18, z: -6 },
  { x: -8, z: -28 },
];

function hash(n) { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }

function heightAt(x, z) {
  let h = Math.sin(x * 0.031) * 1.15 + Math.cos(z * 0.027) * 0.95 + Math.sin((x + z) * 0.018) * 0.55;
  const river = Math.exp(-((z + 16) * (z + 16)) / 70);
  h -= river * 1.35;
  const r = Math.hypot(x, z);
  if (r > 66) h -= (r - 66) * 0.85;
  return h;
}

function pathDist(x, z) {
  // Worn path from the start meadow toward the far runes.
  const pts = [[0, 32], [4, 16], [-6, 4], [6, -8], [1, -12], [-1, -21], [-4, -28], [-2, -36]];
  let best = 99;
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0], bz = pts[i + 1][1];
    const vx = bx - ax, vz = bz - az;
    const len2 = vx * vx + vz * vz;
    let t = ((x - ax) * vx + (z - az) * vz) / len2;
    t = clamp(t, 0, 1);
    best = Math.min(best, Math.hypot(x - (ax + vx * t), z - (az + vz * t)));
  }
  return best;
}

function loadImage(name) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = BASE + name + "?v=1";
  });
}

function texFrom(img, repeat) {
  const t = new THREE.Texture(img);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.needsUpdate = true;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function sliceTex(img, n, i) {
  const t = texFrom(img, false);
  t.repeat.set(1 / n, 1);
  t.offset.set(i / n, 0);
  return t;
}

function radialShadow() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  grd.addColorStop(0, "rgba(40,18,8,.62)");
  grd.addColorStop(0.55, "rgba(40,18,8,.28)");
  grd.addColorStop(1, "rgba(40,18,8,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function glowTex() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grd.addColorStop(0, "rgba(255,236,180,1)");
  grd.addColorStop(0.4, "rgba(255,170,60,.55)");
  grd.addColorStop(1, "rgba(255,120,20,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function bakeGround(grass, dirt, water) {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const g = c.getContext("2d");
  const tile = 128;
  for (let y = 0; y < 1024; y += tile) for (let x = 0; x < 1024; x += tile) g.drawImage(grass, x, y, tile, tile);
  const img = g.getImageData(0, 0, 1024, 1024);
  const dcan = document.createElement("canvas");
  dcan.width = dcan.height = 256;
  dcan.getContext("2d").drawImage(dirt, 0, 0, 256, 256);
  const dirtPix = dcan.getContext("2d").getImageData(0, 0, 256, 256).data;
  const wcan = document.createElement("canvas");
  wcan.width = wcan.height = 256;
  wcan.getContext("2d").drawImage(water, 0, 0, 256, 256);
  const waterPix = wcan.getContext("2d").getImageData(0, 0, 256, 256).data;
  for (let py = 0; py < 1024; py++) {
    for (let px = 0; px < 1024; px++) {
      const x = (px / 1024) * 160 - 80;
      const z = (py / 1024) * 160 - 80;
      const i = (py * 1024 + px) * 4;
      const pd = pathDist(x, z);
      if (pd < 2.4) {
        const k = pd < 1.5 ? 1 : 1 - (pd - 1.5) / 0.9;
        const di = (((py * 2) % 256) * 256 + ((px * 2) % 256)) * 4;
        img.data[i] = lerp(img.data[i], dirtPix[di], k);
        img.data[i + 1] = lerp(img.data[i + 1], dirtPix[di + 1], k);
        img.data[i + 2] = lerp(img.data[i + 2], dirtPix[di + 2], k);
      }
      if (Math.abs(z + 16) < 5.5) {
        const k = 1 - Math.abs(z + 16) / 5.5;
        const wi = (((py * 2) % 256) * 256 + ((px * 2) % 256)) * 4;
        img.data[i] = lerp(img.data[i], waterPix[wi], k);
        img.data[i + 1] = lerp(img.data[i + 1], waterPix[wi + 1], k);
        img.data[i + 2] = lerp(img.data[i + 2], waterPix[wi + 2], k);
      }
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function crossedCards(map, w, h) {
  const geo = new THREE.PlaneGeometry(w, h);
  geo.translate(0, h * 0.5, 0);
  const a = geo.clone();
  const b = geo.clone();
  b.rotateY(Math.PI / 2);
  const merged = mergePlanes(a, b);
  return new THREE.MeshBasicMaterial({ map, alphaTest: 0.32, side: THREE.DoubleSide, toneMapped: false });
}

function mergePlanes(a, b) {
  const ga = a.toNonIndexed();
  const gb = b.toNonIndexed();
  const pos = [...ga.attributes.position.array, ...gb.attributes.position.array];
  const uv = [...ga.attributes.uv.array, ...gb.attributes.uv.array];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return geo;
}

function addInstances(geo, mat, list) {
  const mesh = new THREE.InstancedMesh(geo, mat, list.length);
  const dummy = new THREE.Object3D();
  list.forEach((p, i) => {
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, p.yaw || 0, 0);
    dummy.scale.set(p.sx || 1, p.sy || 1, p.sz || 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    if (p.tint) mesh.setColorAt(i, p.tint);
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  scene.add(mesh);
  return mesh;
}

function addGroundRibbon(points, halfW, yOff, mat) {
  const samples = [];
  for (let i = 0; i < points.length - 1; i++) {
    const ax = points[i][0], az = points[i][1], bx = points[i + 1][0], bz = points[i + 1][1];
    const len = Math.hypot(bx - ax, bz - az);
    const steps = Math.max(2, Math.ceil(len / 1.15));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      samples.push([ax + (bx - ax) * t, az + (bz - az) * t]);
    }
  }
  samples.push(points[points.length - 1]);
  const pos = [], uv = [], idx = [];
  for (let i = 0; i < samples.length; i++) {
    const [x, z] = samples[i];
    const prev = samples[Math.max(0, i - 1)];
    const next = samples[Math.min(samples.length - 1, i + 1)];
    let dx = next[0] - prev[0], dz = next[1] - prev[1];
    const len = Math.hypot(dx, dz) || 1;
    dx /= len; dz /= len;
    const px = -dz, pz = dx;
    const y = heightAt(x, z) + yOff;
    pos.push(x + px * halfW, y, z + pz * halfW, x - px * halfW, y, z - pz * halfW);
    const v = (i / Math.max(1, samples.length - 1)) * 7;
    uv.push(0, v, 1, v);
  }
  for (let i = 0; i < samples.length - 1; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  scene.add(new THREE.Mesh(geo, mat));
}

function buildWorld(imgs) {
  const grassMap = texFrom(imgs["tex-grass.webp"], true);
  grassMap.repeat.set(22, 22);
  const geo = new THREE.PlaneGeometry(160, 160, 72, 72);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: grassMap, color: 0xffe6cc, toneMapped: false }));
  scene.add(ground);

  const dirtMap = texFrom(imgs["tex-dirt.webp"], true);
  dirtMap.repeat.set(1, 1);
  const dirtMat = new THREE.MeshBasicMaterial({ map: dirtMap, color: 0xffe0c0, toneMapped: false, side: THREE.DoubleSide });
  addGroundRibbon([[0, 32], [4, 16], [-6, 4], [6, -8], [1, -12]], 1.55, 0.05, dirtMat);
  addGroundRibbon([[-1, -21], [-4, -28], [-2, -36]], 1.45, 0.05, dirtMat);
  const waterMap = texFrom(imgs["tex-water.webp"], true);
  waterMap.repeat.set(1, 8);
  addGroundRibbon([[-74, -16], [-30, -15.2], [0, -16.4], [34, -15.4], [74, -16.2]], 5.2, 0.16, new THREE.MeshBasicMaterial({ map: waterMap, color: 0xffe7c4, toneMapped: false, side: THREE.DoubleSide }));

  const skyMap = texFrom(imgs["sky.webp"], false);
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(240, 32, 20),
    new THREE.MeshBasicMaterial({ map: skyMap, side: THREE.BackSide, toneMapped: false, fog: false }),
  );
  scene.add(sky);

  const mtnMap = texFrom(imgs["mountains.webp"], false);
  const castleMap = texFrom(imgs["castle.webp"], false);
  const cloudMap = texFrom(imgs["clouds.webp"], false);
  for (let ring = 0; ring < 3; ring++) {
    const radius = 108 + ring * 28;
    const count = 8;
    for (let i = 0; i < count; i++) {
      const yaw = (i / count) * Math.PI * 2 + ring * 0.2;
      const card = new THREE.Mesh(
        new THREE.PlaneGeometry(78 - ring * 8, 28 - ring * 3),
        new THREE.MeshBasicMaterial({ map: mtnMap, alphaTest: 0.18, side: THREE.DoubleSide, toneMapped: false, color: ring === 0 ? 0xffe2c8 : ring === 1 ? 0xe8c8b0 : 0xd0b49a, fog: true }),
      );
      card.position.set(Math.sin(yaw) * radius, 16 + ring * 6, Math.cos(yaw) * radius);
      card.lookAt(0, card.position.y, 0);
      scene.add(card);
    }
  }
  for (let i = 0; i < 7; i++) {
    const yaw = 0.35 + i * 0.9;
    const radius = 118;
    const castle = new THREE.Mesh(
      new THREE.PlaneGeometry(26, 34),
      new THREE.MeshBasicMaterial({ map: castleMap, alphaTest: 0.2, side: THREE.DoubleSide, toneMapped: false, color: 0xffe6cc }),
    );
    castle.position.set(Math.sin(yaw) * radius, 24, Math.cos(yaw) * radius);
    castle.lookAt(0, 18, 0);
    scene.add(castle);
  }
  for (let i = 0; i < 16; i++) {
    const yaw = i * 0.4;
    const cloud = new THREE.Mesh(
      new THREE.PlaneGeometry(62, 16),
      new THREE.MeshBasicMaterial({ map: cloudMap, alphaTest: 0.16, side: THREE.DoubleSide, toneMapped: false, transparent: true, opacity: 0.92, depthWrite: false }),
    );
    cloud.position.set(Math.sin(yaw) * (98 + (i % 3) * 10), 5.5 + (i % 3) * 1.6, Math.cos(yaw) * (98 + (i % 3) * 10));
    cloud.lookAt(0, cloud.position.y, 0);
    scene.add(cloud);
  }

  const pineMap = texFrom(imgs["tree-pine.webp"], false);
  const leafMap = texFrom(imgs["tree-leaf.webp"], false);
  const bark = texFrom(imgs["tex-bark.webp"], true);
  bark.repeat.set(1, 2);
  const pineMat = new THREE.MeshBasicMaterial({ map: pineMap, alphaTest: 0.42, side: THREE.DoubleSide, toneMapped: false });
  const leafMat = new THREE.MeshBasicMaterial({ map: leafMap, alphaTest: 0.38, side: THREE.DoubleSide, toneMapped: false });
  const pineGeo = mergePlanes(
    (() => { const g = new THREE.PlaneGeometry(1, 1); g.translate(0, 0.5, 0); return g; })(),
    (() => { const g = new THREE.PlaneGeometry(1, 1); g.translate(0, 0.5, 0); g.rotateY(Math.PI / 2); return g; })(),
  );
  const leafGeo = pineGeo.clone();
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 1, 6);
  trunkGeo.translate(0, 0.5, 0);
  const trunkMat = new THREE.MeshBasicMaterial({ map: bark, color: 0xe8c8a4, toneMapped: false });

  const pines = [], leaves = [], trunks = [];
  let n = 0;
  for (let z = -74; z <= 74; z += 5.2) {
    for (let x = -74; x <= 74; x += 5.2) {
      n++;
      const jx = x + (hash(n) - 0.5) * 3.4;
      const jz = z + (hash(n + 9) - 0.5) * 3.4;
      const r = Math.hypot(jx, jz);
      if (r > 76) continue;
      if (Math.abs(jz + 16) < 6.2) continue;
      if (pathDist(jx, jz) < 2.2 && r < 60) continue;
      if (Math.hypot(jx - 0, jz - 28) < 6) continue;
      const edge = r > 58;
      if (!edge && hash(n + 3) < 0.28) continue;
      const y = heightAt(jx, jz);
      const pine = hash(n + 5) > 0.42;
      const h = (pine ? 9.5 : 8.2) * (0.78 + hash(n + 7) * 0.5) * (edge ? 1.15 : 1);
      const w = h * (pine ? 0.62 : 0.9);
      const item = { x: jx, y, z: jz, yaw: hash(n + 2) * 6.28, sx: w, sy: h, sz: w, tint: new THREE.Color().setHSL(0.08, 0.25, 0.72 + hash(n) * 0.16) };
      (pine ? pines : leaves).push(item);
      trunks.push({ x: jx, y, z: jz, sx: 0.7 + hash(n) * 0.5, sy: h * 0.42, sz: 0.7 + hash(n) * 0.5 });
      trees.push({ x: jx, z: jz, r: 1.15, h });
      covers.push({ x: jx, z: jz, r: 2.4 });
    }
  }
  treeMeshes = [
    { mesh: addInstances(pineGeo, pineMat, pines), list: pines },
    { mesh: addInstances(leafGeo, leafMat, leaves), list: leaves },
    { mesh: addInstances(trunkGeo, trunkMat, trunks), list: trunks },
  ];

  const under = imgs["undergrowth.webp"];
  const bushMap = sliceTex(under, 3, 0);
  const fernMap = sliceTex(under, 3, 1);
  const flowerMap = sliceTex(under, 3, 2);
  const rockMap = texFrom(imgs["boulder.webp"], false);
  const cardGeo = (() => { const g = new THREE.PlaneGeometry(1, 1); g.translate(0, 0.5, 0); return g; })();
  const bushes = [], ferns = [], flowers = [], rocks = [];
  let m = 0;
  for (let z = -72; z <= 72; z += 3.4) {
    for (let x = -72; x <= 72; x += 3.4) {
      m++;
      const jx = x + (hash(m + 20) - 0.5) * 2.2;
      const jz = z + (hash(m + 40) - 0.5) * 2.2;
      if (Math.hypot(jx, jz) > 74) continue;
      if (Math.abs(jz + 16) < 4.4) continue;
      if (pathDist(jx, jz) < 1.3) continue;
      const y = heightAt(jx, jz);
      const kind = hash(m + 11);
      const s = 0.7 + hash(m + 13) * 0.7;
      const item = { x: jx, y, z: jz, yaw: hash(m) * 6.28, sx: s, sy: s, sz: 1 };
      if (kind < 0.34) bushes.push(item);
      else if (kind < 0.62) ferns.push(item);
      else if (kind < 0.86) flowers.push(item);
      else {
        const rs = 1.3 + hash(m + 4) * 1.1;
        rocks.push({ x: jx, y, z: jz, yaw: hash(m + 6) * 6.28, sx: rs, sy: rs * 0.78, sz: 1 });
        covers.push({ x: jx, z: jz, r: rs * 0.7 });
      }
    }
  }
  const bushMesh = addInstances(cardGeo, new THREE.MeshBasicMaterial({ map: bushMap, alphaTest: 0.3, side: THREE.DoubleSide, toneMapped: false }), bushes);
  const fernMesh = addInstances(cardGeo, new THREE.MeshBasicMaterial({ map: fernMap, alphaTest: 0.3, side: THREE.DoubleSide, toneMapped: false }), ferns);
  const flowerMesh = addInstances(cardGeo, new THREE.MeshBasicMaterial({ map: flowerMap, alphaTest: 0.3, side: THREE.DoubleSide, toneMapped: false }), flowers);
  const rockMesh = addInstances(cardGeo, new THREE.MeshBasicMaterial({ map: rockMap, alphaTest: 0.28, side: THREE.DoubleSide, toneMapped: false }), rocks);
  void bushMesh; void fernMesh; void flowerMesh; void rockMesh;

  const glow = glowTex();
  for (const r of RUNES) {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 1.3),
      new THREE.MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide }),
    );
    mesh.position.set(r.x, heightAt(r.x, r.z) + 1.05, r.z);
    scene.add(mesh);
    runeMeshes.push(mesh);
    r.taken = false;
  }

  dragonMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 8),
    new THREE.MeshBasicMaterial({ map: texFrom(imgs["dragon.webp"], false), alphaTest: 0.2, side: THREE.DoubleSide, toneMapped: false }),
  );
  dragonMesh.visible = false;
  scene.add(dragonMesh);
}

function blocked(x, z) {
  if (Math.hypot(x, z) > PLAY) return true;
  for (const t of trees) {
    if (Math.hypot(x - t.x, z - t.z) < t.r + HR * 0.35) return true;
  }
  return false;
}

function losClear(ax, az, bx, bz) {
  for (const c of covers) {
    const dx = bx - ax, dz = bz - az;
    const len = Math.hypot(dx, dz) || 1;
    const t = clamp(((c.x - ax) * dx + (c.z - az) * dz) / (len * len), 0, 1);
    const px = ax + dx * t, pz = az + dz * t;
    if (t > 0.04 && t < 0.96 && Math.hypot(px - c.x, pz - c.z) < c.r) return false;
  }
  return true;
}

function inGaze() {
  if (!titan) return false;
  const dx = S.x - titan.x, dz = S.z - titan.z;
  const dist = Math.hypot(dx, dz);
  if (dist > 46 || dist < 2) return false;
  const yaw = Math.atan2(dx, dz);
  return Math.abs(angDiff(titan.yaw, yaw)) < 0.38;
}

function moveHero(dt) {
  let ax = (keys.r - keys.l) + joy.x;
  let ay = (keys.u - keys.d) - joy.y;
  const mag = Math.hypot(ax, ay);
  if (mag > 1) { ax /= mag; ay /= mag; }
  S.ax = ax; S.ay = ay;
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
    const r = Math.hypot(S.x, S.z);
    if (r > PLAY) { S.x *= PLAY / r; S.z *= PLAY / r; }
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
  const gy = heightAt(S.x, S.z);
  heroMesh.position.set(S.x, gy - pad * UPP - 0.018, S.z);
  heroMesh.rotation.order = "YXZ";
  heroMesh.rotation.y = viewYaw();
  heroMesh.rotation.x = 0.04;
  heroMesh.material.color.set(0xffe2c4);
  shadowMesh.position.set(S.x, gy + 0.03, S.z);
}

function updateCamera(dt) {
  const ax = S.ax || 0, ay = S.ay || 0;
  const mostlyForward = ay > 0.45 && Math.abs(ax) < 0.38;
  if (mostlyForward && Math.hypot(S.vx, S.vz) > 0.4) {
    S.camYaw += Math.sin(angDiff(S.camYaw, S.yaw)) * Math.min(1, dt * 1.15);
  }
  S.camYaw = Math.atan2(Math.sin(S.camYaw), Math.cos(S.camYaw));
  const back = camera.aspect < 0.8 ? 5.4 : 6.2;
  const gy = heightAt(S.x, S.z);
  let dist = back;
  let tx = S.x - Math.sin(S.camYaw) * dist;
  let tz = S.z - Math.cos(S.camYaw) * dist;
  const insideTree = (x, z) => trees.some((t) => Math.hypot(x - t.x, z - t.z) < 1.7);
  for (let i = 0; i < 8 && (insideTree(tx, tz) || (titan && Math.hypot(tx - titan.x, tz - titan.z) < 8)); i++) {
    dist = Math.max(2.4, dist - 0.45);
    tx = S.x - Math.sin(S.camYaw) * dist;
    tz = S.z - Math.cos(S.camYaw) * dist;
  }
  for (const t of trees) {
    const dx = tx - t.x, dz = tz - t.z;
    const d = Math.hypot(dx, dz);
    if (d < 1.8) {
      const push = (1.8 - d) / (d || 1);
      tx += dx * push;
      tz += dz * push;
    }
  }
  let   ty = Math.max(gy + 2.7, heightAt(tx, tz) + 2.1);
  if (!camReady) { camX = tx; camY = ty; camZ = tz; camReady = true; }
  const k = 1 - Math.exp(-dt * 8);
  camX = lerp(camX, tx, k);
  camY = lerp(camY, ty, k);
  camZ = lerp(camZ, tz, k);
  camera.position.set(camX, camY, camZ);
  camera.lookAt(S.x, gy + 1.25, S.z);
  hideOccluders();
}

function hideOccluders() {
  const dummy = new THREE.Object3D();
  for (const group of treeMeshes) {
    group.list.forEach((p, i) => {
      const ax = S.x - camX, az = S.z - camZ;
      const len = Math.hypot(ax, az) || 1;
      const t = clamp(((p.x - camX) * ax + (p.z - camZ) * az) / (len * len), 0, 1);
      const px = camX + ax * t, pz = camZ + az * t;
      const between = t > 0.05 && t < 0.96 && Math.hypot(px - p.x, pz - p.z) < 3.1;
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, p.yaw || 0, 0);
      const s = between ? 0.001 : 1;
      dummy.scale.set((p.sx || 1) * s, (p.sy || 1) * s, (p.sz || 1) * s);
      dummy.updateMatrix();
      group.mesh.setMatrixAt(i, dummy.matrix);
    });
    group.mesh.instanceMatrix.needsUpdate = true;
  }
}

function updatePlay(dt) {
  if (titan) {
    titan.yaw += Math.sin(S.time * 0.18) * dt * 0.22;
    titan.holder.rotation.y = titan.yaw;
    titan.holder.position.y = heightAt(titan.x, titan.z) + Math.sin(S.time * 1.1) * 0.18;
    if (gazeMesh) {
      gazeMesh.position.set(titan.x, heightAt(titan.x, titan.z) + 0.12, titan.z);
      gazeMesh.rotation.y = titan.yaw;
    }
  }
  const seen = inGaze() && titan && losClear(titan.x, titan.z, S.x, S.z);
  S.hidden = !seen;
  if (seen) S.alert = Math.min(1, S.alert + dt * 0.38);
  else S.alert = Math.max(0, S.alert - dt * 0.42);
  if (S.alert >= 1) {
    S.flash = 0.45;
    S.alert = 0;
    S.x = S.safeX; S.z = S.safeZ;
    camReady = false;
  }
  for (const r of RUNES) {
    if (r.taken) continue;
    if (Math.hypot(S.x - r.x, S.z - r.z) < 1.5) {
      r.taken = true;
      S.runes++;
      S.safeX = r.x; S.safeZ = r.z;
    }
  }
  runeMeshes.forEach((mesh, i) => {
    mesh.visible = !RUNES[i].taken;
    mesh.rotation.y = viewYaw();
    mesh.position.y = heightAt(RUNES[i].x, RUNES[i].z) + 1.05 + Math.sin(S.time * 3 + i) * 0.08;
  });
  if (S.runes >= 3 && !S.won) {
    S.won = true;
    S.mode = "win";
    S.dragonT = 0;
    dragonMesh.visible = true;
    $("at-win").hidden = false;
    $("at-touch").classList.remove("on");
  }
  if (S.flash > 0) {
    S.flash -= dt;
    $("at-flash").style.opacity = String(Math.max(0, S.flash * 1.6));
  } else $("at-flash").style.opacity = "0";
  if (dragonMesh.visible) {
    S.dragonT += dt;
    dragonMesh.position.set(-40 + S.dragonT * 16, 28, -10);
    dragonMesh.lookAt(camera.position);
  }
}

function hud() {
  $("at-hud").classList.toggle("on", S.mode === "play" || S.mode === "win");
  $("at-goal").textContent = "Runes " + S.runes + "/3";
  $("at-hide").textContent = S.hidden ? "Hidden" : "Seen";
  $("at-alert").style.width = Math.round(S.alert * 100) + "%";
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

let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  try {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    if (S.mode === "play") {
      S.time += dt;
      moveHero(dt);
      updatePlay(dt);
    } else if (S.mode === "win") {
      S.time += dt;
      updatePlay(dt);
    }
    if (S.mode !== "menu") updateCamera(dt);
    updateHero();
    hud();
    renderer.render(scene, camera);
    if (DIAG) paintDiag();
  } catch (err) {
    diag.errors.push(String(err && err.message || err).slice(0, 180));
    console.error(err);
    fallbackDraw();
  }
}

function resetRun() {
  S.x = 0; S.z = 28; S.yaw = Math.PI; S.camYaw = Math.PI;
  S.vx = 0; S.vz = 0; S.alert = 0; S.runes = 0; S.won = false;
  S.safeX = 0; S.safeZ = 28; S.flash = 0; S.time = 0;
  for (const r of RUNES) r.taken = false;
  if (dragonMesh) dragonMesh.visible = false;
  camReady = false;
}

function start() {
  resetRun();
  S.mode = "play";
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

  canvas.addEventListener("pointerdown", (e) => {
    if (e.clientX < innerWidth * 0.5 && matchMedia("(pointer: coarse)").matches) return;
    camDrag = { id: e.pointerId, x: e.clientX };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!camDrag || camDrag.id !== e.pointerId) return;
    S.camYaw -= (e.clientX - camDrag.x) * 0.005;
    camDrag.x = e.clientX;
  });
  canvas.addEventListener("pointerup", () => { camDrag = null; });
  canvas.addEventListener("pointercancel", () => { camDrag = null; });

  $("at-start").addEventListener("click", start);
  $("at-again").addEventListener("click", start);
  $("at-pause").addEventListener("click", () => {
    if (S.mode === "play") { S.mode = "pause"; $("at-menu").hidden = false; $("at-start").textContent = "Resume"; }
    else if (S.mode === "pause") { S.mode = "play"; $("at-menu").hidden = true; }
  });
  addEventListener("resize", resize);
}

function resize() {
  const w = canvas.clientWidth || innerWidth;
  const h = canvas.clientHeight || innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w / h < 0.8 ? 78 : 58;
  camera.updateProjectionMatrix();
}

async function loadTitan() {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  await MeshoptDecoder.ready;
  const gltf = await loader.loadAsync(BASE + "titan.glb?v=1");
  const root = gltf.scene;
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  box.getSize(size);
  const tall = 40;
  const base = size.y > 0.01 ? tall / size.y : 1;
  root.scale.setScalar(base);
  const box2 = new THREE.Box3().setFromObject(root);
  const c = new THREE.Vector3();
  box2.getCenter(c);
  root.position.x -= c.x;
  root.position.z -= c.z;
  root.position.y -= box2.min.y;
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    const src = Array.isArray(o.material) ? o.material : [o.material];
    const cloned = src.map((m) => {
      if (!m) return m;
      if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshBasicMaterial({ map: m.map || null, color: m.color || 0xffffff, toneMapped: false });
    });
    o.material = Array.isArray(o.material) ? cloned : cloned[0];
  });
  const holder = new THREE.Group();
  holder.add(root);
  const tx = 4, tz = -54;
  holder.position.set(tx, heightAt(tx, tz), tz);
  scene.add(holder);
  titan = { x: tx, z: tz, yaw: 0.15, holder };
  gazeMesh = new THREE.Mesh(
    new THREE.CircleGeometry(42, 28, -0.34, 0.68),
    new THREE.MeshBasicMaterial({ color: 0xffc46a, transparent: true, opacity: 0.46, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide }),
  );
  gazeMesh.rotation.x = -Math.PI / 2;
  scene.add(gazeMesh);
  const eye = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 3.2),
    new THREE.MeshBasicMaterial({ map: glowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
  );
  eye.position.set(0, 34, 4);
  holder.add(eye);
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
  scene.background = new THREE.Color(0xe8a060);
  scene.fog = new THREE.Fog(0xe0a46a, 48, 150);
  camera = new THREE.PerspectiveCamera(78, 1, 0.08, 420);

  const names = [
    "hero-back.webp", "hero-back34.webp", "hero-side.webp", "hero-front34.webp", "hero-front.webp",
    "tex-grass.webp", "tex-dirt.webp", "tex-bark.webp", "tex-water.webp", "sky.webp",
    "tree-pine.webp", "tree-leaf.webp", "undergrowth.webp", "boulder.webp",
    "mountains.webp", "castle.webp", "clouds.webp", "dragon.webp", "titan.glb",
  ];
  const imgs = {};
  await Promise.all(names.filter((n) => !n.endsWith(".glb")).map(async (n) => { imgs[n] = await loadImage(n); }));
  for (const [k, hs] of Object.entries(HSET)) {
    const t = texFrom(imgs[hs.file], false);
    t.repeat.set(1 / 8, 1 / 2);
    hs.foot = footPads(imgs[hs.file], hs.cw, hs.ch);
    heroTexs[k] = t;
  }
  buildWorld(imgs);

  const hg = new THREE.PlaneGeometry(1, 1);
  hg.translate(0, 0.5, 0);
  heroMesh = new THREE.Mesh(hg, new THREE.MeshBasicMaterial({ map: heroTexs.back, color: 0xffe2c4, alphaTest: 0.35, side: THREE.DoubleSide, toneMapped: false }));
  scene.add(heroMesh);
  shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.15), new THREE.MeshBasicMaterial({ map: radialShadow(), transparent: true, depthWrite: false, toneMapped: false }));
  shadowMesh.rotation.x = -Math.PI / 2;
  scene.add(shadowMesh);

  await loadTitan();
  bind();
  resize();
  updateHero();
  updateCamera(0.016);
  $("at-loading").hidden = true;
  if (TEST) {
    window.__valley = S;
    window.__valleyWarp = (x, z, yaw = S.camYaw) => { S.x = x; S.z = z; S.camYaw = yaw; S.yaw = yaw; camReady = false; };
    window.__valleyCovers = covers;
  }
  requestAnimationFrame(frame);
}

boot().catch((err) => {
  $("at-loading").textContent = "Could not start the valley test.";
  console.error(err);
});
