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
let rocksNear = [];
let runeMeshes = [];
let treeMeshes = [];
let plantMeshes = [];
let farCards = [];
let camDrag = null;
let camX = 0, camY = 4, camZ = 34, camReady = false;

const RUNES = [
  { x: -16, z: -10 },
  { x: 14, z: -22 },
  { x: -6, z: -34 },
];
const PATH = [[0, 44], [0, 32], [4, 16], [-6, 4], [6, -8], [1, -12], [-1, -21], [-4, -28], [-2, -36], [-2, -42]];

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
  const pts = PATH;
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

function cutoutTex(img) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const im = g.getImageData(0, 0, w, h);
  const p = im.data;
  const src = new Uint8ClampedArray(p);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (src[i + 3] >= 240) continue;
      let found = false;
      for (let oy = -2; oy <= 2 && !found; oy++) {
        for (let ox = -2; ox <= 2; ox++) {
          const xx = x + ox, yy = y + oy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          const j = (yy * w + xx) * 4;
          if (src[j + 3] < 240) continue;
          p[i] = src[j];
          p[i + 1] = src[j + 1];
          p[i + 2] = src[j + 2];
          found = true;
          break;
        }
      }
    }
  }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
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

function gazeTex() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d");
  const img = g.createImageData(256, 256);
  const half = 0.52;
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const dx = (x - 128) / 128;
      const dy = (y - 128) / 128;
      const r = Math.hypot(dx, dy);
      const ang = Math.abs(Math.atan2(dx, -dy));
      const radial = r < 0.12 ? 1 : Math.max(0, 1 - (r - 0.12) / 0.88);
      const edge = ang < half * 0.62 ? 1 : Math.max(0, 1 - (ang - half * 0.62) / (half * 0.38));
      const a = radial * radial * edge * edge;
      const i = (y * 256 + x) * 4;
      img.data[i] = 255;
      img.data[i + 1] = 186;
      img.data[i + 2] = 72;
      img.data[i + 3] = Math.round(a * 210);
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function gazeSectorGeo(radius, half, rings, segs) {
  const pos = [0, 0, 0];
  const uv = [0.5, 0.5];
  const idx = [];
  for (let r = 1; r <= rings; r++) {
    const rad = (r / rings) * radius;
    for (let s = 0; s <= segs; s++) {
      const a = -half + (s / segs) * half * 2;
      const x = Math.sin(a) * rad;
      const z = Math.cos(a) * rad;
      pos.push(x, 0, z);
      uv.push(0.5 + x / (radius * 2), 0.5 + z / (radius * 2));
    }
  }
  const stride = segs + 1;
  for (let s = 0; s < segs; s++) idx.push(0, 1 + s, 2 + s);
  for (let r = 1; r < rings; r++) {
    const a0 = 1 + (r - 1) * stride;
    const b0 = 1 + r * stride;
    for (let s = 0; s < segs; s++) {
      idx.push(a0 + s, b0 + s, a0 + s + 1, a0 + s + 1, b0 + s, b0 + s + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

function drapeGaze() {
  if (!gazeMesh) return;
  const pos = gazeMesh.geometry.attributes.position;
  const yaw = gazeMesh.rotation.y;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i), lz = pos.getZ(i);
    const wx = gazeMesh.position.x + lx * c + lz * s;
    const wz = gazeMesh.position.z - lx * s + lz * c;
    pos.setY(i, heightAt(wx, wz) - gazeMesh.position.y + 0.12);
  }
  pos.needsUpdate = true;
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

function mergePlanes(a, b, c) {
  const parts = [a, b, c].filter(Boolean).map((g) => g.toNonIndexed());
  const pos = [];
  const uv = [];
  for (const g of parts) {
    pos.push(...g.attributes.position.array);
    uv.push(...g.attributes.uv.array);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return geo;
}

function volumeCards() {
  const mk = (rot) => {
    const g = new THREE.PlaneGeometry(1, 1);
    g.translate(0, 0.5, 0);
    g.rotateY(rot);
    return g;
  };
  return mergePlanes(mk(0), mk(Math.PI / 3), mk((2 * Math.PI) / 3));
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

function addGroundRibbon(points, halfW, yOff, mat, swapUv) {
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
    const edge = Math.min(i, samples.length - 1 - i);
    const hw = halfW * (edge < 7 ? 0.62 + 0.38 * (edge / 7) : 1);
    pos.push(x + px * hw, y, z + pz * hw, x - px * hw, y, z - pz * hw);
    const v = (i / Math.max(1, samples.length - 1)) * 7;
    if (swapUv) uv.push(v, 0, v, 1);
    else uv.push(0, v, 1, v);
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
  grassMap.repeat.set(28, 28);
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
  addGroundRibbon(PATH, 1.18, 0.045, dirtMat);
  const waterMap = texFrom(imgs["tex-water.webp"], true);
  waterMap.repeat.set(3.4, 1);
  addGroundRibbon([[-74, -16], [-30, -15.2], [0, -16.4], [34, -15.4], [74, -16.2]], 6.1, 0.03, dirtMat);
  addGroundRibbon([[-74, -16], [-30, -15.2], [0, -16.4], [34, -15.4], [74, -16.2]], 4.2, 0.08, new THREE.MeshBasicMaterial({ map: waterMap, color: 0xfff1dc, toneMapped: false, side: THREE.DoubleSide }), true);

  const skyMap = texFrom(imgs["sky.webp"], false);
  skyMap.wrapS = THREE.RepeatWrapping;
  skyMap.wrapT = THREE.ClampToEdgeWrapping;
  skyMap.offset.y = -0.46;
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(240, 32, 20),
    new THREE.MeshBasicMaterial({ map: skyMap, side: THREE.BackSide, toneMapped: false, fog: false }),
  );
  scene.add(sky);

  const mtnMap = cutoutTex(imgs["mountains.webp"]);
  const castleMap = cutoutTex(imgs["castle.webp"]);
  const cloudMap = cutoutTex(imgs["clouds.webp"]);
  for (let ring = 0; ring < 3; ring++) {
    const radius = 108 + ring * 28;
    const count = 8;
    for (let i = 0; i < count; i++) {
      const yaw = (i / count) * Math.PI * 2 + ring * 0.2;
      const card = new THREE.Mesh(
        new THREE.PlaneGeometry(132 - ring * 8, 52 - ring * 4),
        new THREE.MeshBasicMaterial({ map: mtnMap, alphaTest: 0.18, side: THREE.DoubleSide, toneMapped: false, color: ring === 0 ? 0xffe2c8 : ring === 1 ? 0xe8c8b0 : 0xd0b49a, fog: true }),
      );
      card.position.set(Math.sin(yaw) * radius, 22 + ring * 7, Math.cos(yaw) * radius);
      card.lookAt(0, card.position.y, 0);
      scene.add(card);
      farCards.push(card);
    }
  }
  for (let i = 0; i < 10; i++) {
    const yaw = 0.18 + i * (Math.PI * 2 / 10);
    const radius = 122;
    const castle = new THREE.Mesh(
      new THREE.PlaneGeometry(42, 56),
      new THREE.MeshBasicMaterial({ map: castleMap, alphaTest: 0.2, side: THREE.DoubleSide, toneMapped: false, color: 0xffe6cc }),
    );
    castle.position.set(Math.sin(yaw) * radius, 34, Math.cos(yaw) * radius);
    castle.lookAt(0, 18, 0);
    scene.add(castle);
    farCards.push(castle);
  }
  for (let i = 0; i < 16; i++) {
    const yaw = i * 0.393;
    const cloud = new THREE.Mesh(
      new THREE.PlaneGeometry(92, 24),
      new THREE.MeshBasicMaterial({ map: cloudMap, alphaTest: 0.16, side: THREE.DoubleSide, toneMapped: false, depthWrite: false }),
    );
    cloud.position.set(Math.sin(yaw) * (98 + (i % 3) * 6), 18 + (i % 4) * 3.4, Math.cos(yaw) * (98 + (i % 3) * 6));
    cloud.lookAt(0, cloud.position.y, 0);
    scene.add(cloud);
    farCards.push(cloud);
  }
  for (let i = 0; i < 12; i++) {
    const yaw = 0.2 + i * 0.52;
    const cloud = new THREE.Mesh(
      new THREE.PlaneGeometry(58, 8),
      new THREE.MeshBasicMaterial({ map: cloudMap, alphaTest: 0.34, side: THREE.DoubleSide, toneMapped: false, depthWrite: false, color: 0xffe2c4 }),
    );
    cloud.position.set(Math.sin(yaw) * 108, 1.1 + (i % 3) * 0.5, Math.cos(yaw) * 108);
    cloud.lookAt(0, cloud.position.y, 0);
    scene.add(cloud);
    farCards.push(cloud);
  }

  const pineMap = cutoutTex(imgs["tree-pine.webp"]);
  const leafMap = cutoutTex(imgs["tree-leaf.webp"]);
  const bark = texFrom(imgs["tex-bark.webp"], true);
  bark.repeat.set(1, 2);
  const pineMat = new THREE.MeshBasicMaterial({ map: pineMap, alphaTest: 0.42, side: THREE.DoubleSide, toneMapped: false });
  const leafMat = new THREE.MeshBasicMaterial({ map: leafMap, alphaTest: 0.38, side: THREE.DoubleSide, toneMapped: false });
  const pineGeo = volumeCards();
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
      if (Math.hypot(jx - 4, jz + 54) < 11) continue;
      if (jz < -43 && jz > -49 && Math.abs(jx - 4) > 3.2 && Math.abs(jx - 4) < 16) {
        const y = heightAt(jx, jz);
        const h = 10.4 + hash(n + 7) * 1.6;
        const w = h * 0.64;
        pines.push({ x: jx, y, z: jz, yaw: hash(n + 2) * 6.28, sx: w, sy: h, sz: w, tint: new THREE.Color().setHSL(0.08, 0.25, 0.74) });
        trunks.push({ x: jx, y, z: jz, sx: 0.85, sy: h * 0.42, sz: 0.85 });
        trees.push({ x: jx, z: jz, r: 1.15, h });
        covers.push({ x: jx, z: jz, r: 1.45 });
        continue;
      }
      if (Math.abs(jx - 2) < 5.2 && jz < -6 && jz > -50) continue;
      const gazeLane = jz < -4 && jz > -44 && pathDist(jx, jz) < 7.5;
      const edge = r > 58;
      if (gazeLane && hash(n + 3) < 0.72) continue;
      if (!edge && hash(n + 3) < 0.5) continue;
      const y = heightAt(jx, jz);
      const pine = hash(n + 5) > 0.42;
      const h = (pine ? 8.8 : 7.1) * (0.78 + hash(n + 7) * 0.42) * (edge ? 1.18 : 1);
      const w = h * (pine ? 0.62 : 0.9);
      const item = { x: jx, y, z: jz, yaw: hash(n + 2) * 6.28, sx: w, sy: h, sz: w, tint: new THREE.Color().setHSL(0.08, 0.25, 0.72 + hash(n) * 0.16) };
      (pine ? pines : leaves).push(item);
      trunks.push({ x: jx, y, z: jz, sx: 0.7 + hash(n) * 0.5, sy: h * 0.42, sz: 0.7 + hash(n) * 0.5 });
      trees.push({ x: jx, z: jz, r: 1.15, h });
      covers.push({ x: jx, z: jz, r: 1.45 });
    }
  }
  const clumps = [[-11, -13], [12, -18], [-14, -27], [9, -31], [18, -9], [-20, -20]];
  clumps.forEach((c, ci) => {
    for (let k = 0; k < 4; k++) {
      const jx = c[0] + (hash(ci * 9 + k) - 0.5) * 3.2;
      const jz = c[1] + (hash(ci * 9 + k + 4) - 0.5) * 3.2;
      const y = heightAt(jx, jz);
      const h = 9.2 + hash(ci + k) * 2.2;
      const w = h * 0.7;
      const item = { x: jx, y, z: jz, yaw: hash(ci + k + 2) * 6.28, sx: w, sy: h, sz: w, tint: new THREE.Color().setHSL(0.09, 0.28, 0.7) };
      (k % 2 ? pines : leaves).push(item);
      trunks.push({ x: jx, y, z: jz, sx: 0.9, sy: h * 0.42, sz: 0.9 });
      trees.push({ x: jx, z: jz, r: 1.15, h });
      covers.push({ x: jx, z: jz, r: 2.1 });
    }
  });
  treeMeshes = [
    { mesh: addInstances(pineGeo, pineMat, pines), list: pines },
    { mesh: addInstances(leafGeo, leafMat, leaves), list: leaves },
    { mesh: addInstances(trunkGeo, trunkMat, trunks), list: trunks },
  ];

  const under = imgs["undergrowth.webp"];
  const underCut = cutoutTex(under);
  const bushMap = sliceTex(underCut.image, 3, 0);
  const fernMap = sliceTex(underCut.image, 3, 1);
  const flowerMap = sliceTex(underCut.image, 3, 2);
  const rockMap = cutoutTex(imgs["boulder.webp"]);
  const cardGeo = volumeCards();
  const bushes = [], ferns = [], flowers = [], rocks = [];
  let m = 0;
  for (let z = -72; z <= 72; z += 3.4) {
    for (let x = -72; x <= 72; x += 3.4) {
      m++;
      const jx = x + (hash(m + 20) - 0.5) * 2.2;
      const jz = z + (hash(m + 40) - 0.5) * 2.2;
      if (Math.hypot(jx, jz) > 74) continue;
      if (Math.hypot(jx - 4, jz + 54) < 12) continue;
      if (Math.abs(jz + 16) < 4.4) continue;
      if (pathDist(jx, jz) < 1.3) continue;
      const y = heightAt(jx, jz);
      const kind = hash(m + 11);
      const s = 0.7 + hash(m + 13) * 0.7;
      const item = { x: jx, y, z: jz, yaw: hash(m) * 6.28, sx: s, sy: s, sz: s };
      if (kind < 0.34) bushes.push(item);
      else if (kind < 0.62) ferns.push(item);
      else if (kind < 0.86) flowers.push(item);
      else {
        const rs = 1.3 + hash(m + 4) * 1.1;
        rocks.push({ x: jx, y, z: jz, yaw: hash(m + 6) * 6.28, sx: rs, sy: rs * 0.78, sz: rs });
        rocksNear.push({ x: jx, z: jz, r: rs * 0.7 });
        covers.push({ x: jx, z: jz, r: rs * 0.85 });
      }
    }
  }
  plantMeshes = [
    { mesh: addInstances(cardGeo, new THREE.MeshBasicMaterial({ map: bushMap, alphaTest: 0.3, side: THREE.DoubleSide, toneMapped: false }), bushes), list: bushes },
    { mesh: addInstances(cardGeo, new THREE.MeshBasicMaterial({ map: fernMap, alphaTest: 0.3, side: THREE.DoubleSide, toneMapped: false }), ferns), list: ferns },
    { mesh: addInstances(cardGeo, new THREE.MeshBasicMaterial({ map: flowerMap, alphaTest: 0.3, side: THREE.DoubleSide, toneMapped: false }), flowers), list: flowers },
    { mesh: addInstances(cardGeo, new THREE.MeshBasicMaterial({ map: rockMap, alphaTest: 0.28, side: THREE.DoubleSide, toneMapped: false }), rocks), list: rocks },
  ];

  const glow = glowTex();
  const runeMap = cutoutTex(imgs["rune-eye.webp"]);
  for (const r of RUNES) {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.25, 1.25),
      new THREE.MeshBasicMaterial({ map: runeMap, alphaTest: 0.22, side: THREE.DoubleSide, toneMapped: false }),
    );
    const halo = new THREE.Mesh(
      new THREE.PlaneGeometry(1.55, 1.55),
      new THREE.MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide }),
    );
    halo.position.z = -0.02;
    mesh.add(halo);
    mesh.position.set(r.x, heightAt(r.x, r.z) + 1.05, r.z);
    scene.add(mesh);
    runeMeshes.push(mesh);
    r.taken = false;
  }

  dragonMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 8),
    new THREE.MeshBasicMaterial({ map: cutoutTex(imgs["dragon.webp"]), alphaTest: 0.2, side: THREE.DoubleSide, toneMapped: false }),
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
    if (Math.hypot(c.x - ax, c.z - az) < 8) continue;
    if (Math.hypot(bx - c.x, bz - c.z) < c.r + 0.45) return false;
    if (t > 0.04 && t < 0.995 && Math.hypot(px - c.x, pz - c.z) < c.r) return false;
  }
  return true;
}

function inGaze() {
  if (!titan) return false;
  const dx = S.x - titan.x, dz = S.z - titan.z;
  const dist = Math.hypot(dx, dz);
  if (dist > 46 || dist < 2) return false;
  const yaw = Math.atan2(dx, dz);
  return Math.abs(angDiff(titan.yaw, yaw)) < 0.52;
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
  const back = camera.aspect < 0.8 ? 6.3 : 6.8;
  const gy = heightAt(S.x, S.z);
  let dist = back;
  let tx = S.x - Math.sin(S.camYaw) * dist;
  let tz = S.z - Math.cos(S.camYaw) * dist;
  const insideSolid = (x, z) => trees.some((t) => Math.hypot(x - t.x, z - t.z) < 2.8) || rocksNear.some((t) => Math.hypot(x - t.x, z - t.z) < t.r + 0.55);
  for (let i = 0; i < 8 && (insideSolid(tx, tz) || (titan && Math.hypot(tx - titan.x, tz - titan.z) < 8)); i++) {
    dist = Math.max(3.4, dist - 0.38);
    tx = S.x - Math.sin(S.camYaw) * dist;
    tz = S.z - Math.cos(S.camYaw) * dist;
  }
  let ty = Math.max(gy + 5.05, heightAt(tx, tz) + 3.5);
  for (const card of farCards) card.lookAt(camera.position.x, card.position.y, camera.position.z);
  if (!camReady) { camX = tx; camY = ty; camZ = tz; camReady = true; }
  const k = 1 - Math.exp(-dt * 8);
  camX = lerp(camX, tx, k);
  camY = lerp(camY, ty, k);
  camZ = lerp(camZ, tz, k);
  camera.position.set(camX, camY, camZ);
  camera.lookAt(S.x, gy + 4.05, S.z);
  hideOccluders();
}

function hideOccluders() {
  const dummy = new THREE.Object3D();
  const ax = S.x - camX, az = S.z - camZ;
  const len = Math.hypot(ax, az) || 1;
  const hideGroup = (group, radiusOf) => {
    group.list.forEach((p, i) => {
      const radius = radiusOf(p);
      const t = clamp(((p.x - camX) * ax + (p.z - camZ) * az) / (len * len), 0, 1);
      const px = camX + ax * t, pz = camZ + az * t;
      const between = t > 0.02 && t < 0.92 && Math.hypot(px - p.x, pz - p.z) < radius;
      const nearCam = Math.hypot(p.x - camX, p.z - camZ) < radius + 0.8 && camY < (p.y || 0) + (p.sy || 2) + 2.2;
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, p.yaw || 0, 0);
      const s = between || nearCam ? 0.001 : 1;
      dummy.scale.set((p.sx || 1) * s, (p.sy || 1) * s, (p.sz || 1) * s);
      dummy.updateMatrix();
      group.mesh.setMatrixAt(i, dummy.matrix);
    });
    group.mesh.instanceMatrix.needsUpdate = true;
  };
  for (const group of treeMeshes) hideGroup(group, (p) => Math.max(4.6, (p.sx || 1) * 0.78, (p.sy || 1) * 0.42));
  for (const group of plantMeshes) hideGroup(group, (p) => Math.max(1.5, (p.sx || 1) * 0.75));
}

function updatePlay(dt) {
  if (titan) {
    titan.yaw = 0.05 + Math.sin(S.time * 0.28) * 0.62;
    titan.holder.rotation.y = titan.yaw;
    titan.holder.position.y = heightAt(titan.x, titan.z) + Math.sin(S.time * 1.1) * 0.18;
    if (gazeMesh) {
      gazeMesh.position.set(titan.x, 0, titan.z);
      gazeMesh.rotation.y = titan.yaw;
      drapeGaze();
    }
  }
  const beam = inGaze();
  const seen = beam && titan && losClear(titan.x, titan.z, S.x, S.z);
  S.inBeam = beam;
  S.seen = seen;
  S.hidden = beam && !seen;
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
    const fx = Math.sin(S.camYaw), fz = Math.cos(S.camYaw);
    const rx = -Math.cos(S.camYaw), rz = Math.sin(S.camYaw);
    const side = -26 + S.dragonT * 16;
    dragonMesh.position.set(S.x + fx * 34 + rx * side, heightAt(S.x, S.z) + 18, S.z + fz * 34 + rz * side);
    dragonMesh.lookAt(camera.position);
  }
}

function hud() {
  $("at-hud").classList.toggle("on", S.mode === "play" || S.mode === "win");
  $("at-goal").textContent = "Runes " + S.runes + "/3";
  $("at-hide").textContent = S.seen ? "Seen" : S.hidden ? "Hidden" : "Open";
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
      return new THREE.MeshBasicMaterial({ map: m.map || null, color: m.map ? 0xffffff : (m.color || 0xffffff), toneMapped: false });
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
    gazeSectorGeo(46, 0.52, 6, 16),
    new THREE.MeshBasicMaterial({ map: gazeTex(), color: 0xffc878, transparent: true, opacity: 0.72, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, fog: false }),
  );
  gazeMesh.renderOrder = 2;
  scene.add(gazeMesh);
  const eye = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 3.2),
    new THREE.MeshBasicMaterial({ map: glowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
  );
  eye.position.set(0, 34, 4);
  holder.add(eye);
  const ember = new THREE.Mesh(
    new THREE.PlaneGeometry(7, 10),
    new THREE.MeshBasicMaterial({ map: glowTex(), color: 0xff7a28, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
  );
  ember.position.set(0, 20, 3.2);
  holder.add(ember);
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
  scene.background = new THREE.Color(0xf0b56a);
  scene.fog = new THREE.Fog(0xe0a46a, 96, 250);
  camera = new THREE.PerspectiveCamera(78, 1, 0.08, 420);

  const names = [
    "hero-back.webp", "hero-back34.webp", "hero-side.webp", "hero-front34.webp", "hero-front.webp",
    "tex-grass.webp", "tex-dirt.webp", "tex-bark.webp", "tex-water.webp", "sky.webp",
    "tree-pine.webp", "tree-leaf.webp", "undergrowth.webp", "boulder.webp",
    "mountains.webp", "castle.webp", "clouds.webp", "dragon.webp", "rune-eye.webp", "titan.glb",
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
    window.__valleyTitan = () => titan && ({ x: titan.x, z: titan.z, yaw: titan.yaw });
  }
  requestAnimationFrame(frame);
}

boot().catch((err) => {
  $("at-loading").textContent = "Could not start the valley test.";
  console.error(err);
});
