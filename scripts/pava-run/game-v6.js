import * as THREE from "three";
import { createMeta, createAudio, SKINS, DAILY } from "./meta.js";
(function boot() {
  function hasGL() { try { var c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); } catch (e) { return false; } }
  if (!hasGL() || /[?&]mode=2d\b/.test(location.search)) { var s = document.createElement("script"); s.src = location.pathname.replace(/[^\/]*$/, "") + "v4-2d.js"; document.body.appendChild(s); return; }
  try { game(); } catch (e) { console.warn("Pava Run 3D failed, using 2D", e); var oc = document.getElementById("pr"), nc = oc.cloneNode(false); oc.parentNode.replaceChild(nc, oc); var s2 = document.createElement("script"); s2.src = location.pathname.replace(/[^\/]*$/, "") + "v4-2d.js"; document.body.appendChild(s2); }
})();

function game() {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var cv = $("pr"), ui = $("pr-ui"), g2 = ui.getContext("2d"), box = $("pr-stage"), frame = $("pr-frame");
  var W = 576, H = 1024, USC = ui.width / W, K = 0.001;
  var SEGL = 200, ROADW = 1000, LX = 0.6, GRAV = 3800, YSC = 2.5, CURV = 0.0016, CH = 80, NCH = 9, TW = 42000;
  var KEY = "plibli-pava-run-score", MKEY = "plibli-pava-run-muted", TKEY = "plibli-pava-run-tut", SHARE = "https://plibli.com/play/pava-run/";
  // Audio hook: set MUSIC to the Christmas track (for example "christmas.mp3" next to this file). Empty = no music yet.
  // Music: Christmas track from Pixabay (Pixabay Content License), cut into a 96 s seamless loop. Set to "" to switch music off.
  var MUSIC = "pava-run-music.mp3";
  var meta = createMeta(), sfx = createAudio(location.pathname.replace(/[^\/]*$/, ""), MUSIC);
  var PU_DUR = { magnet: 8, shield: 15, x2: 10, feather: 4 }, PU_NAME = { magnet: "Magnet!", shield: "Shield!", x2: "2x score!", feather: "Super flap!" }, PU_COL = { magnet: "#ff5a5a", shield: "#6fd3ff", x2: "#ffd84e", feather: "#b48cff" };
  var A = location.pathname.replace(/[^\/]*$/, "");
  var G = "https://lemonstudiocy.com/";
  var KINDS = {
    corn: { good: 1, name: "corn", fact: "Corn is a classic treat for peafowl and chickens: cracked or whole corn is a normal scratch grain. Just never feed mouldy corn.", url: G + "can-chickens-and-peacocks-eat-corn/", link: "Can peacocks eat corn?" },
    melon: { good: 1, name: "watermelon", fact: "Peafowl can eat watermelon: the flesh, seeds and rind. It is a cool treat on hot Cyprus days, not a meal.", url: G + "can-chickens-and-peacocks-eat-watermelon/", link: "Can peacocks eat watermelon?" },
    pumpkin: { good: 1, name: "pumpkin seeds", fact: "Raw pumpkin seeds are a crunchy treat for peafowl. Salted snack seeds are not.", url: G + "can-chickens-and-peacocks-eat-pumpkin-seeds/", link: "Can peacocks eat pumpkin seeds?" },
    sunflower: { good: 1, name: "sunflower seeds", fact: "Sunflower seeds are fine raw and unsalted, in small amounts. They are high in fat, so they stay a treat.", url: G + "can-chickens-and-peacocks-eat-sunflower-seeds/", link: "Can peacocks eat sunflower seeds?" },
    berry: { good: 1, name: "blueberries", fact: "A few fresh blueberries make a healthy snack for peafowl and chickens.", url: G + "can-chickens-and-peacocks-eat-blueberries/", link: "Can peacocks eat blueberries?" },
    choc: { bad: 1, name: "chocolate", fact: "Never give birds chocolate: theobromine and caffeine are poisonous to them. Good dodge!", url: G + "can-chickens-and-peacocks-eat-chocolate/", link: "Can peacocks eat chocolate?" },
    avo: { bad: 1, name: "avocado", fact: "Avocado is a no for birds: it contains persin, which can damage a bird's heart.", url: G + "can-chickens-and-peacocks-eat-avocado/", link: "Can peacocks eat avocado?" },
    chips: { bad: 1, name: "salty chips", fact: "Salty snacks like chips are not bird food. Not sure about a food? Check it in the bird food checker.", url: G + "feeding/", link: "Can my bird eat this? Food checker" },
    coin: { coin: 1, name: "golden corn coin" }, magnet: { pu: 1, name: "magnet" }, shield: { pu: 1, name: "shield" }, x2: { pu: 1, name: "2x score" }, feather: { pu: 1, name: "super flap feather" },
    can: { obs: 1, low: 1, name: "watering can" }, hose: { obs: 1, low: 1, name: "garden hose" }, cat: { obs: 1, name: "cat" }
  };
  var GOOD = ["corn", "corn", "melon", "pumpkin", "sunflower", "berry"], BAD = ["choc", "avo", "chips", "can", "hose", "cat"];
  var AT = {"corn": [32, 6, 135, 188], "melon": [206, 27, 188, 167], "pumpkin": [406, 52, 188, 142], "sunflower": [606, 47, 188, 147], "berry": [806, 43, 188, 151], "choc": [1006, 42, 188, 152], "avo": [24, 206, 151, 188], "chips": [207, 206, 186, 188], "can": [406, 229, 188, 165], "hose": [606, 229, 188, 165], "cat": [842, 206, 116, 188], "friends": [1013, 206, 173, 188]};
  var PROPS = {"garden": {"lemon": [0, 0, 200, 250], "olive": [206, 0, 201, 250], "fence": [413, 64, 290, 186], "lavender": [709, 0, 290, 250], "pot": [1005, 0, 177, 250]}, "hills": {"oldolive": [0, 0, 233, 250], "cypress": [239, 0, 60, 250], "wall": [305, 49, 290, 201], "boulder": [601, 0, 246, 250], "grass": [853, 30, 290, 220]}, "sea": {"pine": [0, 0, 257, 250], "cactus": [263, 0, 206, 250], "rock": [475, 0, 255, 250], "whitefence": [736, 13, 290, 237], "agave": [1032, 1, 290, 249]}, "village": {"house": [0, 0, 219, 250], "stonewall": [225, 0, 241, 250], "bougain": [472, 0, 261, 250], "amphora": [739, 0, 164, 250], "cart": [909, 3, 290, 247]}, "xmas": {"xtree": [0, 0, 162, 250], "xpot": [168, 0, 128, 250], "xwall": [302, 0, 242, 250], "wreath": [550, 0, 112, 250], "gifts": [668, 0, 269, 250]}};
  var PM = { cw: 292, ch: 340, cols: 10, rows: 2 };
  var PHM = { lemon: 3.2, olive: 3.8, fence: 1.0, lavender: .75, pot: .6, oldolive: 4.6, cypress: 9, wall: 1.1, boulder: 1.3, grass: .7, pine: 8, cactus: 1.9, rock: 1.8, whitefence: 1.0, agave: 1.1, house: 5.5, stonewall: 1.5, bougain: 2.6, amphora: .9, cart: 1.4, xtree: 3.4, xpot: 1.3, xwall: 1.5, wreath: 1.7, gifts: .6 };
  var SHEET = {}; Object.keys(PROPS).forEach(function (sh) { Object.keys(PROPS[sh]).forEach(function (n) { SHEET[n] = sh; }); });
  var BIOMES = [
    { id: "garden", name: "Lemon garden", grass: "tex-grass-garden", path: "tex-path-earth", pathTint: 0xffffff, fog: 0xcbd9dc, bank: 1800, rough: 700, sea: 0,
      near: ["lavender", "lavender", "pot", "fence", "xpot", "gifts"], mid: ["lemon", "lemon", "olive", "xtree", "lemon", "fence"], far: ["lemon", "olive", "olive", "xtree", "cypress"] },
    { id: "hills", name: "Olive hills", grass: "tex-grass-hills", path: "tex-path-earth", pathTint: 0xf0dcc0, fog: 0xd8d3c2, bank: 9000, rough: 2600, sea: 0,
      near: ["grass", "grass", "boulder", "wall", "xpot"], mid: ["oldolive", "oldolive", "cypress", "wall", "xtree", "boulder"], far: ["oldolive", "cypress", "cypress", "oldolive", "xtree"] },
    { id: "sea", name: "Seaside cliffs", grass: "tex-grass-sea", path: "tex-path-lime", pathTint: 0xffffff, fog: 0xc6d8e6, bank: 3500, rough: 900, sea: 1,
      near: ["agave", "agave", "rock", "whitefence", "cactus", "gifts"], mid: ["pine", "pine", "cactus", "rock", "xtree"], far: ["pine", "pine", "xtree", "rock"] },
    { id: "village", name: "Old village", grass: "tex-grass-garden", path: "tex-path-cobble", pathTint: 0xffffff, fog: 0xdcd6c9, bank: 3000, rough: 800, sea: 0,
      near: ["amphora", "xwall", "stonewall", "xpot", "gifts", "cart"], mid: ["house", "house", "xwall", "bougain", "stonewall", "xtree"], far: ["house", "cypress", "house", "olive"] }
  ];
  var BLEN = 640, TR = 70;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  var best = 0; try { best = parseInt(localStorage.getItem(KEY) || "0", 10) || 0; } catch (e) {}
  var muted = false; try { muted = localStorage.getItem(MKEY) === "1"; } catch (e) {}
  var tutSeen = false; try { tutSeen = localStorage.getItem(TKEY) === "1"; } catch (e) {}
  var st, parts = [], pops = [], seen = {}, tPrev = 0, ft = [], audio = null;

  // ---------- renderer, scene, quality tiers (2 = shadows + AA, 1 = no shadows, 0 = low resolution)
  var Q = /[?&]q=0/.test(location.search) ? 0 : /[?&]q=1/.test(location.search) ? 1 : 2;
  var renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: Q >= 2, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  var scene = new THREE.Scene();
  var fogC = new THREE.Color(BIOMES[0].fog); scene.fog = new THREE.Fog(fogC.clone(), 30, 150); scene.background = fogC.clone();
  var camera = new THREE.PerspectiveCamera(60, W / H, 0.1, 700);
  var hemi = new THREE.HemisphereLight(0xdfeaff, 0x7a6a48, 1.15); scene.add(hemi);
  var sun = new THREE.DirectionalLight(0xffd6a6, 2.1); sun.castShadow = Q >= 2;
  sun.shadow.mapSize.set(1024, 1024); var sc = sun.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.near = 1; sc.far = 120; sun.shadow.bias = -0.0015; sun.shadow.normalBias = 0.02;
  scene.add(sun); scene.add(sun.target);
  var cssW = 360;
  function applyQ() {
    var dpr = window.devicePixelRatio || 1, pr = Q >= 2 ? Math.min(dpr, 1.6) : Q === 1 ? Math.min(dpr, 1.1) : 0.7;
    renderer.setPixelRatio(pr); renderer.setSize(cssW, cssW * H / W, false);
    sun.castShadow = Q >= 2; scene.fog.far = Q === 0 ? 110 : 150;
  }
  var onFit = function (w) { cssW = Math.round(w); applyQ(); };

  // ---------- textures and materials (per biome, lazy-loaded)
  var tl = new THREE.TextureLoader(), tex = {};
  function T(name, rep) {
    if (tex[name]) return tex[name];
    var t = tl.load(A + name + ".webp", function () { t.ready = true; (t.cbs || []).forEach(function (f) { f(); }); t.cbs = null; }); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
    return (tex[name] = t);
  }
  var rockT = T("tex-rock", 1);
  // terrain: grass texture with rock blended in on steep slopes (cliffs, hill sides)
  function terrainMat(gname) {
    var m = new THREE.MeshLambertMaterial({ map: T(gname, 1), vertexColors: true });
    m.onBeforeCompile = function (sh) {
      sh.uniforms.rockMap = { value: rockT };
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying float vSlope; varying vec2 vRockUv;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSlope = normal.y; vRockUv = vec2((position.x + position.z) * 0.18, position.y * 0.18);");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D rockMap; varying float vSlope; varying vec2 vRockUv;")
        .replace("#include <map_fragment>", "vec4 gC = texture2D(map, vMapUv); vec4 rC = texture2D(rockMap, vRockUv); float rk = smoothstep(0.82, 0.55, vSlope); diffuseColor *= mix(gC, rC, rk);");
    };
    return m;
  }
  var mats = { terrain: [], road: [], props: {}, propDepth: {} };
  function biomeMats(b) {
    var B = BIOMES[b];
    if (!mats.terrain[b]) mats.terrain[b] = terrainMat(B.grass);
    if (!mats.road[b]) {
      var pt = T(B.path, 1);
      mats.road[b] = new THREE.MeshLambertMaterial({ map: pt, color: B.pathTint, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    }
  }
  function propMat(sh) {
    if (!mats.props[sh]) {
      var t = T("props-" + sh);
      mats.props[sh] = new THREE.MeshLambertMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, emissive: 0x302820, emissiveIntensity: 0.0 });
      mats.props[sh].onBeforeCompile = function (s) { s.fragmentShader = s.fragmentShader.replace("#include <fog_fragment>", THREE.ShaderChunk.fog_fragment.replace("fogColor, fogFactor )", "fogColor, min( fogFactor, 0.5 ) )")); };
      var pm = mats.props[sh]; if (!t.ready) { pm.visible = false; (t.cbs = t.cbs || []).push(function () { pm.visible = true; }); }
      mats.propDepth[sh] = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: t, alphaTest: 0.5, side: THREE.DoubleSide });
    }
    return mats.props[sh];
  }
  for (var bi0 = 0; bi0 < 4; bi0++) biomeMats(bi0);
  ["garden", "xmas"].forEach(propMat);
  var lazyDone = false;
  function lazy() { if (lazyDone) return; lazyDone = true; ["hills", "sea", "village"].forEach(propMat); ["tex-water"].forEach(function (n) { T(n, 1); }); }
  setTimeout(lazy, 4000);
  // blob (contact) shadow texture
  var blobC = document.createElement("canvas"); blobC.width = blobC.height = 64; var bx = blobC.getContext("2d"), bgr = bx.createRadialGradient(32, 32, 2, 32, 32, 31); bgr.addColorStop(0, "rgba(0,0,0,.55)"); bgr.addColorStop(.6, "rgba(0,0,0,.25)"); bgr.addColorStop(1, "rgba(0,0,0,0)"); bx.fillStyle = bgr; bx.fillRect(0, 0, 64, 64);
  var blobT = new THREE.CanvasTexture(blobC);
  var blobMat = new THREE.MeshBasicMaterial({ map: blobT, side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  var glowC = document.createElement("canvas"); glowC.width = glowC.height = 64; var gx = glowC.getContext("2d"), ggr = gx.createRadialGradient(32, 32, 3, 32, 32, 31); ggr.addColorStop(0, "rgba(255,236,150,.85)"); ggr.addColorStop(.45, "rgba(255,214,90,.32)"); ggr.addColorStop(1, "rgba(255,200,60,0)"); gx.fillStyle = ggr; gx.fillRect(0, 0, 64, 64);
  var glowT = new THREE.CanvasTexture(glowC), glowMat = new THREE.MeshBasicMaterial({ map: glowT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), glowGeo = new THREE.PlaneGeometry(1, 1);
  function ringTex(col) { var c = document.createElement("canvas"); c.width = c.height = 128; var x = c.getContext("2d"); x.strokeStyle = col; x.lineWidth = 10; x.setLineDash([18, 10]); x.beginPath(); x.arc(64, 64, 52, 0, 6.283); x.stroke(); x.setLineDash([]); x.fillStyle = col.replace("1)", ".28)"); x.beginPath(); x.arc(64, 64, 34, 0, 6.283); x.fill(); return new THREE.CanvasTexture(c); }
  var ringMatW = new THREE.MeshBasicMaterial({ map: ringTex("rgba(255,255,255,1)"), transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -6 });
  var ringMatG = new THREE.MeshBasicMaterial({ map: ringTex("rgba(255,214,60,1)"), transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -6 });
  var splC = document.createElement("canvas"); splC.width = splC.height = 128; (function () { var x = splC.getContext("2d"); x.fillStyle = "rgba(255,250,235,.95)"; for (var i = 0; i < 14; i++) { var a = i / 14 * 6.283, r = 30 + Math.random() * 26; x.beginPath(); x.arc(64 + Math.cos(a) * r * .8, 64 + Math.sin(a) * r * .8, 8 + Math.random() * 10, 0, 6.283); x.fill(); } x.beginPath(); x.arc(64, 64, 34, 0, 6.283); x.fill(); x.fillStyle = "#ffc21a"; x.beginPath(); x.arc(60, 66, 17, 0, 6.283); x.fill(); x.fillStyle = "rgba(255,255,255,.7)"; x.beginPath(); x.arc(55, 60, 5, 0, 6.283); x.fill(); })();
  var splMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(splC), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6 });
  var bubMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 } },
    vertexShader: "varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }",
    fragmentShader: "uniform float uT; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.2); vec3 c = mix(vec3(0.45,0.85,1.0), vec3(0.9,0.75,1.0), 0.5 + 0.5*sin(uT*2.0 + vN.y*4.0)); gl_FragColor = vec4(c * (0.12 + f * 0.9), 1.0); }" });
  var waterT = null;
  function waterMat(dark) {
    if (!waterT) { waterT = T("tex-water", 1); }
    return new THREE.MeshPhongMaterial({ map: waterT, color: dark ? 0x6f9a8e : 0xffffff, shininess: 80, specular: 0x9fc6e0 });
  }
  var seaMat = null, riverMat = null, rockMat = new THREE.MeshLambertMaterial({ map: rockT, side: THREE.DoubleSide }), rockMat1 = new THREE.MeshLambertMaterial({ map: rockT, vertexColors: true });

  // ---------- sky: painted biome panoramas on a big cylinder (mirrored repeat), cross-faded on biome change
  var SKYR = 420, SKYH = (2 * Math.PI * SKYR / 4) * 9 / 16;
  function skyMesh(b) {
    var t = T("bg-" + BIOMES[b].id); t.wrapS = THREE.MirroredRepeatWrapping; t.repeat.set(4, 1);
    var m = new THREE.Mesh(new THREE.CylinderGeometry(SKYR, SKYR, SKYH, 48, 1, true), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false, transparent: true, opacity: 1 }));
    m.renderOrder = -10; m.frustumCulled = false; return m;
  }
  var skies = [], skyCur = 0;
  function sky(b) { if (!skies[b]) { skies[b] = skyMesh(b); skies[b].visible = false; scene.add(skies[b]); } return skies[b]; }
  sky(0).visible = true;
  var seaPlane = null;

  // ---------- Pava, friends, items as camera-facing billboards with contact shadows
  var pavaT = T("pava-skin-" + meta.state.skin); pavaT.repeat.set(1 / PM.cols, 1 / PM.rows);
  var PAVH = 1.08 * 340 / 300, PAVW = PAVH * PM.cw / PM.ch;
  var pavaG = new THREE.Group(), pavaGeo = new THREE.PlaneGeometry(PAVW, PAVH); pavaGeo.translate(0, PAVH / 2, 0);
  var pavaMesh = new THREE.Mesh(pavaGeo, new THREE.MeshBasicMaterial({ map: pavaT, alphaTest: 0.45, side: THREE.DoubleSide }));
  pavaMesh.castShadow = true; pavaMesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: pavaT, alphaTest: 0.5 });
  pavaG.add(pavaMesh); scene.add(pavaG);
  var bubble = new THREE.Mesh(new THREE.SphereGeometry(.64, 24, 16), bubMat); bubble.position.y = .6; bubble.visible = false; pavaG.add(bubble);
  var blobGeo = new THREE.PlaneGeometry(1, 1); blobGeo.rotateX(-Math.PI / 2);
  var pavaBlob = new THREE.Mesh(blobGeo, blobMat); pavaBlob.renderOrder = 2; scene.add(pavaBlob);
  function setSkin(id) {
    var t = T("pava-skin-" + id); t.repeat.set(1 / PM.cols, 1 / PM.rows); pavaT = t;
    pavaMesh.material.map = t; pavaMesh.material.needsUpdate = true; pavaMesh.customDepthMaterial.map = t; pavaMesh.customDepthMaterial.needsUpdate = true;
  }
  function setPavaFrame(f) { pavaT.offset.set((f % PM.cols) / PM.cols, 1 - (Math.floor(f / PM.cols) + 1) / PM.rows); }
  var frT = T("friends-v4"), friendTex = [], friendMeshes = {};
  for (var fc = 0; fc < 6; fc++) { var ft0 = frT.clone(); ft0.repeat.set(1 / 3, 1 / 2); ft0.offset.set((fc % 3) / 3, fc < 3 ? .5 : 0); ft0.needsUpdate = true; friendTex.push(ft0); }
  var frG = new THREE.Group(), frGeo = new THREE.PlaneGeometry(.8, .8); frGeo.translate(0, .4, 0);
  var frMesh = new THREE.Mesh(frGeo, new THREE.MeshBasicMaterial({ map: friendTex[0], alphaTest: 0.45, side: THREE.DoubleSide })); frMesh.castShadow = true;
  frG.add(frMesh); var frBlob = new THREE.Mesh(blobGeo, blobMat); frBlob.renderOrder = 2; scene.add(frG); scene.add(frBlob); frG.visible = frBlob.visible = false;
  var itemsT = T("items"), itemMat = new THREE.MeshBasicMaterial({ map: itemsT, alphaTest: 0.45, side: THREE.DoubleSide }), itemGeo = {};
  var IW = 1200, IH = 400;
  var PK = { coin: [12, 6, 168, 180], magnet: [204, 6, 167, 180], shield: [391, 6, 178, 180], x2: [582, 7, 180, 179], feather: [832, 6, 64, 180], egg: [989, 6, 133, 180], goldegg: [1181, 6, 134, 180] }, PKW = 1344, PKH = 192;
  var pkT = T("pickups-v6"), pkMat = new THREE.MeshBasicMaterial({ map: pkT, alphaTest: 0.4, side: THREE.DoubleSide });
  var pkImg = new Image(); pkImg.src = A + "pickups-v6.webp";
  function matFor(k) { return PK[k] ? pkMat : itemMat; }
  function itemGeom(k) {
    if (itemGeo[k]) return itemGeo[k];
    if (PK[k]) { var pm = PK[k], ps = k === "coin" ? 0.0021 : k === "egg" || k === "goldegg" ? 0.0022 : 0.003, ph = pm[3] * ps, pw = pm[2] * ps, pg = new THREE.PlaneGeometry(pw, ph); pg.translate(0, ph / 2, 0);
      var puv = pg.attributes.uv, a0 = pm[0] / PKW, a1 = (pm[0] + pm[2]) / PKW, b0 = 1 - (pm[1] + pm[3]) / PKH, b1 = 1 - pm[1] / PKH;
      puv.setXY(0, a0, b1); puv.setXY(1, a1, b1); puv.setXY(2, a0, b0); puv.setXY(3, a1, b0); puv.needsUpdate = true; return (itemGeo[k] = pg); }
    var m = AT[k], h = m[3] * 0.0028, w = m[2] * 0.0028, g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2, 0);
    var uv = g.attributes.uv; var u0 = m[0] / IW, u1 = (m[0] + m[2]) / IW, v0 = 1 - (m[1] + m[3]) / IH, v1 = 1 - m[1] / IH;
    uv.setXY(0, u0, v1); uv.setXY(1, u1, v1); uv.setXY(2, u0, v0); uv.setXY(3, u1, v0); uv.needsUpdate = true;
    return (itemGeo[k] = g);
  }

  var eggG = new THREE.Group(), eggMesh = new THREE.Mesh(itemGeom("egg"), pkMat), eggBlob = new THREE.Mesh(blobGeo, blobMat), ringM = new THREE.Mesh(blobGeo, ringMatW), splM = new THREE.Mesh(blobGeo, splMat);
  eggG.add(eggMesh); scene.add(eggG); scene.add(eggBlob); scene.add(ringM); scene.add(splM); eggG.visible = eggBlob.visible = ringM.visible = splM.visible = false; ringM.renderOrder = 4; splM.renderOrder = 3;
  // ---------- track generator (same rules as v4: curves, hills, chasms, streams, drops) with real 3D heading
  var segs, segBase, GN;
  var SCRIPT = [
    { t: "road", len: 40, c: 0, dy: 0 }, { t: "road", len: 60, c: 2.2, dy: 700 }, { t: "stream" },
    { t: "road", len: 56, c: -2.6, dy: -500 }, { t: "chasm", len: 24 },
    { t: "road", len: 70, c: 3, dy: 1100 }, { t: "drop", len: 44, dy: 2600 }, { t: "road", len: 50, c: -2, dy: 0 }
  ];
  function genReset() { segs = []; segBase = 0; GN = { i: 0, y: 0, b: 0, bEnd: BLEN, next: 30, pend: {}, script: SCRIPT.slice(), since: 0, prevGap: false, chasms: [], th: 0, px: 0, pz: 0 }; }
  function seg(i) { if (i < segBase) i = segBase; while (segBase + segs.length <= i) piece(); return segs[i - segBase]; }
  function addAt(i, it) { if (i < GN.i) { var s = segs[i - segBase]; if (s) s.it.push(it); return; } (GN.pend[i] = GN.pend[i] || []).push(it); }
  function push(c, y2, f) {
    f = f || {};
    var i = GN.i++, b = GN.b;
    if (i >= GN.bEnd) { GN.b = b = (b + 1) % 4; GN.bEnd += BLEN; }
    var nb = (b + 1) % 4, m = clamp((i - (GN.bEnd - TR)) / TR, 0, 1), B = BIOMES[b], N = BIOMES[nb];
    var s = { i: i, c: c, y1: GN.y, y2: y2, b: m > .5 ? nb : b, b0: b, nb: nb, m: m, gap: !!f.gap, stream: !!f.stream, drop: !!f.drop, noIt: !!f.noIt || !!f.gap || !!f.stream, it: GN.pend[i] || [],
      th: GN.th, px: GN.px, pz: GN.pz, bank: lerp(B.bank, N.bank, m), rough: lerp(B.rough, N.rough, m), sea: lerp(B.sea, N.sea, m) };
    delete GN.pend[i];
    if (s.gap) { s.floor = GN.y - (s.b === 2 ? 22000 : 16000); GN.gapFloor = s.floor; GN.gapB = s.b; }
    s.prevGap = GN.prevGap && !s.gap; if (s.prevGap) { s.floor = GN.gapFloor; s.cb = GN.gapB; }
    GN.prevGap = s.gap; GN.y = y2;
    GN.th += c * CURV; GN.px += Math.sin(GN.th) * SEGL; GN.pz += Math.cos(GN.th) * SEGL;
    if (!s.gap && !s.stream && !f.noIt && i >= GN.next) row(s);
    segs.push(s);
  }
  function row(s) {
    var i = s.i, t = i / 20, lanes = [-1, 0, 1].sort(function () { return Math.random() - .5; });
    var nBad = Math.random() < Math.min(.85, .35 + t / 90) ? (Math.random() < Math.min(.5, t / 120) ? 2 : 1) : 0;
    for (var j = 0; j < nBad; j++) s.it.push({ lane: lanes[j], k: pick(BAD), h: 0 });
    var goodLane = null;
    if (Math.random() < .85) { var k = pick(GOOD); goodLane = lanes[nBad]; s.it.push({ lane: lanes[nBad], k: k, h: 0 }); addAt(i + 3, { lane: lanes[nBad], k: k, h: 0 }); addAt(i + 6, { lane: lanes[nBad], k: k, h: 0 }); }
    var free = nBad < 2 ? lanes[2] : null; if (free === goodLane) free = null;
    if (free !== null && i >= (GN.nextPU || 350)) { s.it.push({ lane: free, k: pick(["magnet", "shield", "x2", "feather"]), h: 0 }); GN.nextPU = i + 700 + Math.floor(Math.random() * 400); free = null; }
    if (free !== null && Math.random() < .5) { var arc = Math.random() < .35; for (var q = 0; q < 6; q++) addAt(i + 1 + q * 2, { lane: free, k: "coin", h: arc ? Math.round(Math.sin(Math.PI * (q + .5) / 6) * 260) : 0 }); }
    GN.next = i + Math.max(11, Math.round(20 - t * .07));
  }
  function road(len, c, dy, noIt) { var y0 = GN.y; dy *= YSC; for (var k = 0; k < len; k++) { var u = (k + 1) / len; push(c * 3.2 * Math.sin(Math.PI * u), y0 + dy * (1 - Math.cos(Math.PI * u)) / 2, { noIt: noIt }); } }
  function piece() {
    var p = GN.script.length ? GN.script.shift() : randPiece(), start = GN.i, k;
    if (p.t === "road") road(p.len, p.c, p.dy, p.noIt);
    else if (p.t === "stream") { road(10, 0, 0, 1); for (k = 0; k < 3; k++) push(0, GN.y, { stream: 1 }); road(8, 0, 0, 1); }
    else if (p.t === "chasm") {
      road(30, 0, 0, 1); var g0 = GN.i; GN.chasms.push(g0);
      [.3, .5, .7].forEach(function (f, j) { addAt(g0 + Math.round(p.len * f), { lane: 0, k: j === 1 ? "melon" : "corn", h: 250 - j * 25 }); });
      var cl = Math.random() < .5 ? -1 : 1;
      for (k = -8; k <= p.len + 6; k += 2) { var cu = (k + 8) / (p.len + 14); addAt(g0 + k, { lane: cl, k: "coin", h: Math.round(80 + Math.sin(Math.PI * cu) * 300) }); }
      for (k = 0; k < p.len; k++) push(0, GN.y, { gap: 1 });
      road(14, 0, 0, 1);
    } else if (p.t === "drop") {
      road(12, 0, 0, 1);
      var d0 = GN.i, y0 = GN.y, est = Math.min(9000, 3800 + d0 / 19 * 42), D = p.dy * YSC;
      for (k = 0; k < p.len; k++) {
        var u = (k + 1) / p.len, yk = y0 - D * (1 - Math.cos(Math.PI * u)) / 2;
        if (k >= 8 && k <= 24 && k % 4 === 0) { var tk = k * SEGL / est, ay = y0 + 100 - 200 * Math.max(0, tk - .24), hh = ay - (y0 - D * (1 - Math.cos(Math.PI * k / p.len)) / 2); if (hh > 40) addAt(GN.i, { lane: 0, k: "corn", h: hh }); }
        push(0, yk, { drop: k === 0, noIt: 1 });
      }
      road(12, 0, 0, 1);
    }
    if (p.t === "road") GN.since += GN.i - start; else GN.since = 0;
  }
  function randPiece() {
    if (GN.since > 230 + Math.random() * 150) { var r = Math.random(); return r < .55 ? { t: "chasm", len: 20 + Math.floor(Math.random() * 8) } : r < .8 ? { t: "drop", len: 40 + Math.floor(Math.random() * 10), dy: 2000 + Math.random() * 1200 } : { t: "stream" }; }
    var b = GN.b, cs = b === 3 ? [-3.5, -2.5, 2.5, 3.5, 0] : b === 2 ? [-2, 2, 0, 0, -3, 3] : [-3, -2, 0, 0, 2, 3];
    var dys = b === 1 ? [-1300, -800, 0, 800, 1300] : b === 2 ? [-500, 0, 0, 500] : [-700, -400, 0, 0, 400, 700];
    return { t: "road", len: 40 + Math.floor(Math.random() * 50), c: pick(cs), dy: pick(dys) };
  }
  // world helpers: track distance + lateral offset (units) -> three.js position (metres)
  function noise(x, z) { return Math.sin(x * 0.00021 + z * 0.00013) * .6 + Math.sin(x * 0.00057 - z * 0.00041 + 1.3) * .3 + Math.sin(x * 0.0013 + z * 0.0011 + 2.1) * .12; }
  function wx(s, off, along) { return s.px + Math.sin(s.th) * along + Math.cos(s.th) * off; }
  function wz(s, off, along) { return s.pz + Math.cos(s.th) * along - Math.sin(s.th) * off; }
  function terrH(s, off, x, z) {
    var a = Math.abs(off); if (a < 1250) return s.y1 - 30;
    var t = a - 1250, h = s.bank * (1 - Math.exp(-t / 14000)) + s.rough * noise(x, z) * Math.min(1, t / 5000) + 160 * Math.sin(x * 0.004 + z * 0.003) * Math.min(1, t / 2000);
    if (s.sea > 0 && off > 0) { var c = clamp((a - 6500) / 2600, 0, 1); c = c * c * (3 - 2 * c); h = h * (1 - c * s.sea) - 26000 * c * s.sea; }
    return s.y1 - 30 + h;
  }
  var tp = { x: 0, y: 0, z: 0, th: 0, g: 0 };
  function trackAt(dist, off) {
    var i = Math.floor(dist / SEGL), u = dist / SEGL - i, s = seg(i), n = seg(i + 1), th = s.th + (n.th - s.th) * u;
    var cx = s.px + (n.px - s.px) * u, cz = s.pz + (n.pz - s.pz) * u;
    tp.x = (cx + Math.cos(th) * off) * K; tp.z = -(cz - Math.sin(th) * off) * K; tp.th = th; tp.g = s.y1 + (s.y2 - s.y1) * u; tp.y = tp.g * K; tp.s = s;
    return tp;
  }

  // ---------- chunk meshes: terrain (with gaps cut out), road, cliff faces, ravine floors, streams, props, contact shadows, items
  var chunks = {};
  var OFFS = [-TW, -26000, -16000, -9500, -5500, -3200, -1900, -1250, -600, 0, 600, 1250, 1900, 3200, 5500, 9500, 16000, 26000, TW];
  var ROFF = [-1150, -575, 0, 575, 1150];
  function grid(rows, cols, fn) { var pos = new Float32Array(rows * cols * 3), uv = new Float32Array(rows * cols * 2), col = new Float32Array(rows * cols * 3); for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) fn(r, c, pos, uv, col, (r * cols + c)); return { pos: pos, uv: uv, col: col }; }
  function buildChunk(ci) {
    var i0 = ci * CH, rows = CH + 1, grp = new THREE.Group(), j, s;
    for (j = 0; j <= CH; j++) seg(i0 + j + 1);
    // terrain
    var nc = OFFS.length, gd = grid(rows, nc, function (r, c, pos, uv, col, k) {
      var s = seg(i0 + r), off = OFFS[c], x = wx(s, off, 0), z = wz(s, off, 0), y = terrH(s, off, x, z);
      pos[k * 3] = x * K; pos[k * 3 + 1] = y * K; pos[k * 3 + 2] = -z * K; uv[k * 2] = x * K / 3.2; uv[k * 2 + 1] = z * K / 3.2;
      var v = .9 + .12 * noise(z * 3.1, x * 2.7) - (Math.abs(off) < 1700 ? .08 : 0); col[k * 3] = v; col[k * 3 + 1] = v; col[k * 3 + 2] = v * .97;
    });
    var tg = new THREE.BufferGeometry(); tg.setAttribute("position", new THREE.BufferAttribute(gd.pos, 3)); tg.setAttribute("uv", new THREE.BufferAttribute(gd.uv, 2)); tg.setAttribute("color", new THREE.BufferAttribute(gd.col, 3));
    var byB = [[], [], [], []];
    for (j = 0; j < CH; j++) { s = seg(i0 + j); if (s.gap) continue; var L = byB[s.b]; for (var c = 0; c < nc - 1; c++) { var a = j * nc + c, b = a + 1, d = a + nc, e = d + 1; L.push(a, b, d, b, e, d); } }
    var idx = [], tmats = []; byB.forEach(function (L, b) { if (!L.length) return; tg.addGroup(idx.length, L.length, tmats.length); tmats.push(mats.terrain[b]); for (var q = 0; q < L.length; q++) idx.push(L[q]); });
    if (idx.length) { tg.setIndex(idx); tg.computeVertexNormals(); var tm = new THREE.Mesh(tg, tmats); tm.receiveShadow = true; grp.add(tm); } else tg.dispose();
    // road (soft-edged textured path, no curbs, no painted lines)
    var rg = grid(rows, 5, function (r, c, pos, uv, col, k) {
      var s = seg(i0 + r), off = ROFF[c], x = wx(s, off, 0), z = wz(s, off, 0);
      pos[k * 3] = x * K; pos[k * 3 + 1] = (s.y1 - 8) * K; pos[k * 3 + 2] = -z * K; uv[k * 2] = (off + 1150) / 2300; uv[k * 2 + 1] = s.i * SEGL / 2300; col[k * 3] = col[k * 3 + 1] = col[k * 3 + 2] = 1;
    });
    var rgeo = new THREE.BufferGeometry(); rgeo.setAttribute("position", new THREE.BufferAttribute(rg.pos, 3)); rgeo.setAttribute("uv", new THREE.BufferAttribute(rg.uv, 2));
    var rbB = [[], [], [], []];
    for (j = 0; j < CH; j++) { s = seg(i0 + j); if (s.gap || s.stream) continue; for (c = 0; c < 4; c++) { a = j * 5 + c; b = a + 1; d = a + 5; e = d + 1; rbB[s.b].push(a, b, d, b, e, d); } }
    var ridx = [], rmats = []; rbB.forEach(function (L, b) { if (!L.length) return; rgeo.addGroup(ridx.length, L.length, rmats.length); rmats.push(mats.road[b]); for (var q = 0; q < L.length; q++) ridx.push(L[q]); });
    if (ridx.length) { rgeo.setIndex(ridx); rgeo.computeVertexNormals(); var rm = new THREE.Mesh(rgeo, rmats); rm.receiveShadow = true; rm.renderOrder = 1; grp.add(rm); } else rgeo.dispose();
    // cliff faces at chasm landings, ravine floors, streams
    for (j = 0; j < CH; j++) {
      s = seg(i0 + j);
      if (s.prevGap) grp.add(cliffFace(s));
      if (s.gap && !seg(s.i - 1).gap) { grp.add(nearFace(s)); if (s.b !== 2) grp.add(ravine(s)); }
      if (s.stream && !seg(s.i - 1).stream) grp.add(stream(s));
    }
    // props in three depth layers + contact shadows
    var quads = {}, blobs = [];
    function addProp(s, n, off, scale) {
      var sh = SHEET[n], m = PROPS[sh][n], h = PHM[n] * scale, w = h * m[2] / m[3];
      if (Math.abs(off) < 1150 + w * 500 + 150) off = Math.sign(off) * (1150 + w * 500 + 150);
      var x = wx(s, off, 0), z = wz(s, off, 0), y = terrH(s, off, x, z);
      (quads[sh] = quads[sh] || []).push({ x: x * K, y: y * K - .05, z: -z * K, th: s.th, w: w, h: h, m: m });
      blobs.push({ x: x * K, y: y * K + .03, z: -z * K, th: s.th, w: w * .75, d: Math.min(w * .5, 2.5) });
    }
    for (j = 0; j < CH; j += 2) {
      s = seg(i0 + j); if (s.gap || s.stream) continue;
      var bb = Math.random() < s.m ? s.nb : s.b0, B = BIOMES[bb];
      for (var side = -1; side <= 1; side += 2) {
        if (Math.random() < .2) addProp(s, pick(B.near), side * rnd(1300, 2600), rnd(.8, 1.2));
        if (Math.random() < (bb === 3 ? .1 : .16)) addProp(s, pick(B.mid), side * rnd(2600, 9000), rnd(.85, 1.25));
        if (Math.random() < .14 && !(B.sea && side > 0)) addProp(s, pick(B.far), side * rnd(9000, 30000), rnd(1, 1.5));
      }
      if (s.prevGap || (seg(s.i + 1).gap && !s.gap)) for (var q = 0; q < 6; q++) addProp(s, pick(["rock", "boulder"]), (q % 2 ? 1 : -1) * rnd(1700, 9000), rnd(.8, 1.6));
    }
    Object.keys(quads).forEach(function (sh) { propMat(sh); var mesh = billboardMesh(quads[sh], sh); mesh.castShadow = true; mesh.customDepthMaterial = mats.propDepth[sh]; grp.add(mesh); });
    if (blobs.length) grp.add(blobMesh(blobs));
    // items
    var items = [];
    for (j = 0; j < CH; j++) { s = seg(i0 + j); for (q = 0; q < s.it.length; q++) { var it = s.it[q]; if (it.dead) continue; var mm = new THREE.Mesh(itemGeom(it.k), matFor(it.k)); placeItem(mm, s, it); it.mesh = mm; grp.add(mm); items.push(it); } }
    scene.add(grp);
    chunks[ci] = { g: grp, items: items };
  }
  function placeItem(mm, s, it) { it.si = s.i;
    var off = it.lane * LX * ROADW, x = wx(s, off, 0), z = wz(s, off, 0);
    mm.position.set(x * K, (s.y1 + it.h) * K, -z * K); mm.rotation.y = -s.th; mm.renderOrder = 3;
    if (!it.h) { var bl = new THREE.Mesh(blobGeo, blobMat); bl.scale.set(.8, 1, .42); bl.position.set(0, .02, 0); mm.add(bl); }
    var KK = KINDS[it.k];
    if (KK && (KK.good || KK.coin || KK.pu)) { var gl = new THREE.Mesh(glowGeo, glowMat); var gm0 = PK[it.k] || AT[it.k], gsc = PK[it.k] ? (KK.coin ? 0.0021 / 0.0028 : 0.003 / 0.0028) * (KK.pu ? 1.25 : 1) : 1, gm = [0, 0, gm0[2] * gsc, gm0[3] * gsc]; gl.scale.set(gm[2] * 0.0028 * 1.6, gm[3] * 0.0028 * 1.5, 1); gl.position.set(0, gm[3] * 0.0028 * .5, -.02); gl.renderOrder = 2; mm.add(gl); }
  }
  function billboardMesh(list, sh) {
    var n = list.length, pos = new Float32Array(n * 12), uv = new Float32Array(n * 8), nor = new Float32Array(n * 12), idx = [];
    var tex = PROPS[sh], aw = 0, ah = 250; Object.keys(tex).forEach(function (k) { aw = Math.max(aw, tex[k][0] + tex[k][2]); });
    var img = mats.props[sh].map.image, AW = img && img.width ? img.width : aw + 6, AH = img && img.height ? img.height : ah;
    for (var i = 0; i < n; i++) {
      var p = list[i], cx = Math.cos(p.th) * p.w / 2, cz = Math.sin(p.th) * p.w / 2, o = i * 12;
      var P = [p.x - cx, p.y, p.z - cz, p.x + cx, p.y, p.z + cz, p.x - cx, p.y + p.h, p.z - cz, p.x + cx, p.y + p.h, p.z + cz];
      for (var k = 0; k < 12; k++) pos[o + k] = P[k];
      for (k = 0; k < 4; k++) { nor[o + k * 3] = -Math.sin(p.th); nor[o + k * 3 + 1] = .35; nor[o + k * 3 + 2] = Math.cos(p.th); }
      var m = p.m, u0 = (m[0] + .5) / AW, u1 = (m[0] + m[2] - .5) / AW, v0 = 1 - (m[1] + m[3]) / AH, v1 = 1 - (m[1] + .5) / AH, u = i * 8;
      uv[u] = u0; uv[u + 1] = v0; uv[u + 2] = u1; uv[u + 3] = v0; uv[u + 4] = u0; uv[u + 5] = v1; uv[u + 6] = u1; uv[u + 7] = v1;
      var b = i * 4; idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
    }
    var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.setIndex(idx);
    return new THREE.Mesh(g, mats.props[sh]);
  }
  function blobMesh(list) {
    var n = list.length, pos = new Float32Array(n * 12), uv = new Float32Array(n * 8), idx = [];
    for (var i = 0; i < n; i++) {
      var p = list[i], rx = Math.cos(p.th) * p.w / 2, rz = Math.sin(p.th) * p.w / 2, fx = Math.sin(p.th) * p.d / 2, fz = -Math.cos(p.th) * p.d / 2, o = i * 12;
      var P = [p.x - rx - fx, p.y, p.z - rz - fz, p.x + rx - fx, p.y, p.z + rz - fz, p.x - rx + fx, p.y, p.z - rz + fz, p.x + rx + fx, p.y, p.z + rz + fz];
      for (var k = 0; k < 12; k++) pos[o + k] = P[k];
      uv.set([0, 0, 1, 0, 0, 1, 1, 1], i * 8); var b = i * 4; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    }
    var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    var m = new THREE.Mesh(g, blobMat); m.renderOrder = 2; return m;
  }
  function faceGeo(s, along, top, bottom, facing) {
    // irregular rock wall across the whole terrain width, displaced for a real 3D cliff
    var cols = 30, rows = 12, pos = [], uv = [], idx = [], col = [];
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
      var off = -TW + 2 * TW * c / (cols - 1), t = r / (rows - 1), y = lerp(top, bottom, t * t * t);
      var d = (r === 0 ? 0 : 1) * (Math.sin(off * 0.0009 + r * 1.7) * 700 + Math.sin(off * 0.0031 + r * 3.1) * 350 + (r === rows - 1 ? 0 : 0)) * facing;
      var x = wx(s, off, along + d), z = wz(s, off, along + d), yt = r === 0 ? terrH(s, off, x, z) + 10 : y;
      pos.push(x * K, yt * K, -z * K); uv.push(off * K / 6, yt * K / 6);
      var dep = (top - y) * K, sh = (r === 0 ? 1.15 : Math.max(0.07, Math.exp(-dep / 1.3))) * (0.9 + 0.1 * Math.sin(off * 0.002 + r)); col.push(sh, sh * 0.97, sh * 0.93);
    }
    for (r = 0; r < rows - 1; r++) for (c = 0; c < cols - 1; c++) { var a = r * cols + c, b = a + 1, e = a + cols, f = e + 1; if (facing > 0) idx.push(a, e, b, b, e, f); else idx.push(a, b, e, b, f, e); }
    var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    var m = new THREE.Mesh(g, rockMat1); m.receiveShadow = true; return m;
  }
  function cliffFace(s) { return faceGeo(s, 0, s.y1, s.floor - 3000, 1); }
  function nearFace(s) { return faceGeo(s, 0, s.y1, s.floor - 3000, -1); }
  function ravine(s) {
    var n = 0; while (seg(s.i + n).gap) n++;
    if (!riverMat) riverMat = waterMat(true);
    var len = (n + 6) * SEGL * K, g = new THREE.PlaneGeometry(TW * 2 * K, len, 1, 1); g.rotateX(-Math.PI / 2);
    var m = new THREE.Mesh(g, riverMat), mid = seg(s.i + Math.floor(n / 2));
    m.position.set(wx(mid, 0, 0) * K, (s.floor + 200) * K, -wz(mid, 0, 0) * K); m.rotation.y = -mid.th;
    var uvA = g.attributes.uv; for (var i = 0; i < uvA.count; i++) uvA.setXY(i, uvA.getX(i) * 14, uvA.getY(i) * len / 6); return m;
  }
  function stream(s) {
    if (!riverMat) riverMat = waterMat(true);
    var len = 3 * SEGL * K, g = new THREE.PlaneGeometry(TW * 2 * K, len + .3); g.rotateX(-Math.PI / 2);
    var m = new THREE.Mesh(g, riverMat), mid = seg(s.i + 1); m.position.set(wx(mid, 0, SEGL / 2) * K, (s.y1 - 5) * K, -wz(mid, 0, SEGL / 2) * K); m.rotation.y = -mid.th; m.renderOrder = 1;
    var uvA = g.attributes.uv; for (var i = 0; i < uvA.count; i++) uvA.setXY(i, uvA.getX(i) * 14, uvA.getY(i) * .3); return m;
  }
  function freeChunk(ci) {
    var c = chunks[ci]; if (!c) return;
    c.g.traverse(function (o) { if (o.geometry && o.geometry !== blobGeo && !isItemGeo(o.geometry)) o.geometry.dispose(); });
    scene.remove(c.g); delete chunks[ci];
  }
  function isItemGeo(g) { for (var k in itemGeo) if (itemGeo[k] === g) return true; return false; }
  function updChunks(force) {
    var cur = Math.floor(st.pos / SEGL / CH), built = 0;
    for (var ci = cur - 1; ci <= cur + NCH; ci++) if (ci >= 0 && !chunks[ci]) { buildChunk(ci); if (++built >= (force ? 99 : 1)) break; }
    Object.keys(chunks).forEach(function (k) { k = +k; if (k < cur - 1 || k > cur + NCH + 1) freeChunk(k); });
  }
  function clearChunks() { Object.keys(chunks).forEach(function (k) { freeChunk(+k); }); }

  // ---------- game state
  function reset() {
    if (segs) clearChunks();
    genReset();
    st = { mode: "ready", lane: 0, x: 0, lean: 0, score: 0, shown: 0, fed: 0, hearts: 3, speed: 0, t: 0, run: 0, pos: 0, py: 0, vy: 0, air: false, glide: false, fall: false, fallT: 0, flaps: 2, flapT: 0, gft: 0, land: 0,
      hold: false, keyHold: false, btnHold: false, ptrHold: false, camRef: 0, pitch: 0, dip: 0, bgB: 0, bgPrev: 0, bgFade: 0, inv: 0, combo: 0, shake: 0, flash: 0, flashC: "255,60,60",
      ph: 0, dustT: 0, overGap: false, tutDone: false, fr: null, frT: rnd(8, 11), frLast: "rooster", newBest: false, banner: null, prompt: 0, ground: 0, gapUnder: false, sx: W / 2, sy: 930, hy: 700, camTh: 0, fov: 60, tut: 0,
      coins: 0, pu: { magnet: 0, shield: 0, x2: 0, feather: 0 }, egg: null, eggT: rnd(8, 12), splat: null, eggs: 0, eggsBroken: 0, toasts: [], evT: 0, paused: false, overT: -1, cliffs: 0, pus: 0, maxMul: 1 };
    parts = []; pops = []; seen = {};
    $("pr-over").hidden = true; hud(); updChunks(true);
  }
  function mul() { return Math.min(5, 1 + Math.floor(st.combo / 5)); }
  function hud() { $("pr-sc").textContent = st.score; $("pr-best").textContent = best; $("pr-hearts").textContent = "\u2764\uFE0F".repeat(Math.max(0, st.hearts)) + "\uD83E\uDD0D".repeat(Math.max(0, 3 - st.hearts)); }
  function hdrH() { var h = document.querySelector("header.top"); return h && /sticky|fixed/.test(getComputedStyle(h).position) ? h.offsetHeight : 0; }
  function isFull() { return document.fullscreenElement === box || document.webkitFullscreenElement === box || box.classList.contains("pr-full"); }
  function fit() {
    var full = isFull(), wrap = box.parentNode, avail = full ? window.innerWidth : wrap.clientWidth;
    var maxH = full ? window.innerHeight : Math.max(380, window.innerHeight - hdrH() - 16);
    var w = Math.max(220, Math.min(avail, maxH * W / H));
    cv.style.width = w + "px"; frame.style.setProperty("--u", (w / 360).toFixed(3)); onFit(w);
  }
  function pseudoFull(on) { box.classList.toggle("pr-full", on); document.documentElement.classList.toggle("pr-noscroll", on); }
  function toggleFull() {
    if (isFull()) {
      if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen();
      else if (document.webkitFullscreenElement && document.webkitExitFullscreen) document.webkitExitFullscreen();
      pseudoFull(false);
    } else {
      var rq = box.requestFullscreen || box.webkitRequestFullscreen;
      if (rq) { try { var p = rq.call(box); if (p && p.catch) p.catch(function () { pseudoFull(true); fit(); }); } catch (e) { pseudoFull(true); } } else pseudoFull(true);
    }
    setTimeout(fit, 60); setTimeout(fit, 350);
  }
  function focusStage() { if (isFull()) return; var y = box.getBoundingClientRect().top + window.scrollY - hdrH() - 6; if (Math.abs(window.scrollY - y) > 4) window.scrollTo(0, y); }
  function start() {
    if (st.mode !== "ready") return; st.mode = "play"; sfx.init(); ["pr-start", "pr-missions", "pr-wardrobe", "pr-daily"].forEach(function (id) { $(id).hidden = true; }); $("pr-pause").hidden = false; fit(); focusStage(); lazy(); music(true);
    if (!tutSeen) { st.tut = 1; st.banner = { t: "Swipe \u2190 \u2192 to switch lanes", life: 2.8, s: 34 }; }
  }
  function gapNeed(pi, pz) {
    var look = Math.ceil(st.speed * 0.5 / SEGL) + 1, kk = -1, q;
    for (q = 0; q <= look; q++) if (seg(pi + q).gap) { kk = pi + q; break; }
    if (kk < 0) return 0;
    var e = kk; while (seg(e).gap && e < kk + 60) e++;
    return (e * SEGL - pz) / Math.max(1500, st.speed) + .4;
  }
  function move(d) { if (st.mode === "ready") { start(); return; } if (st.mode !== "play") return; st.lane = clamp(st.lane + d, -1, 1); }
  function launch(v, cap) { st.air = true; st.airT = 0; st.airCap = cap || 1.2; st.airMax = st.airCap + .3; st.vy = v; st.flapT = .3; st.dip = 45; st.gft = 0; burst(st.sx, st.sy - 10, "#d9c096", 6, 1); }
  function jump() {
    if (st.mode === "ready") { start(); return; }
    if (st.mode !== "play" || st.fall) return;
    if (st.pu.feather > 0) return;
    if (!st.air) { launch(1500); sfx.play("jump"); }
    else if (st.flaps > 0) { sfx.play("flap"); st.flaps--; st.vy = Math.max(st.vy, 0) + 720; st.airCap = Math.min(st.airMax, st.airCap + .15); st.flapT = .35; st.gft = 0; feathers(); }
  }
  function music(on) { if (!MUSIC) return; if (on && !muted) sfx.startMusic(); sfx.setMusicLevel(on ? .42 : .22); }
  function setMute(m) { muted = m; try { localStorage.setItem(MKEY, m ? "1" : "0"); } catch (e) {} sfx.setMuted(m); var lab = m ? "Sound off" : "Sound on", ic = m ? "\uD83D\uDD07" : "\uD83D\uDD0A"; var b = $("pr-mute"); b.textContent = ic; b.setAttribute("aria-pressed", m ? "true" : "false"); b.setAttribute("aria-label", m ? "Unmute music and sounds" : "Mute music and sounds"); var mb = $("pr-m-sound"); if (mb) { mb.firstChild.textContent = ic; mb.lastChild.textContent = lab; } if (!m && st && st.mode === "play") music(true); }
  function burst(x, y, c, n, calm) { for (var i = 0; i < n && parts.length < 180; i++) { var a = Math.random() * 6.28, v = (calm ? 40 : 90) + Math.random() * (calm ? 80 : 260); parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (calm ? 10 : 90), life: 1, c: c, r: calm ? 6 : 4 + Math.random() * 4, g: calm ? 0 : 520 }); } }
  function feathers() { var x = st.sx, y = st.hy + 60; for (var i = 0; i < 6; i++) parts.push({ x: x + rnd(-70, 70), y: y + rnd(-20, 20), vx: rnd(-90, 90), vy: rnd(-40, 60), life: 1.2, c: i % 2 ? "#8c7a62" : "#cf2b2b", r: 5, g: 60 }); }
  function pop(t, c, size, y) { pops.push({ t: t, x: st.sx, y: y || st.hy - 70, life: 1.1, c: c || "#ffd84e", s: size || 46 }); }
  function xm() { return st.pu.x2 > 0 ? 2 : 1; }
  function getCoin(it) {
    st.coins++; meta.addCoins(1); var p = 5 * xm(); st.score += p; sfx.play("coin"); meta.ev("coins", 1);
    for (var i = 0; i < 6; i++) parts.push({ x: st.sx + rnd(-30, 30), y: st.hy + 40 + rnd(-20, 20), vx: rnd(-80, 80), vy: rnd(-200, -80), life: .8, c: i % 2 ? "#ffd84e" : "#fff6c0", r: 5, g: 300 });
    hud();
  }
  function getPU(k) {
    st.pu[k] = PU_DUR[k]; st.pus++; sfx.play("powerup"); meta.ev("powerups", 1);
    pops.push({ t: PU_NAME[k], x: W / 2, y: 260, life: 1.5, c: PU_COL[k], s: 50 }); burst(st.sx, st.hy + 40, PU_COL[k], 22);
    if (k === "feather") { st.fall = false; st.air = true; st.vy = 0; st.airT = 0; st.overGap = false; sfx.play("flap"); }
  }
  function eat(it) {
    st.fed++; st.combo++; var m = mul(), pts = 10 * m * xm(); st.score += pts; sfx.play("eat"); meta.ev("treats", 1); st.maxMul = Math.max(st.maxMul, m); seen[it.k] = 1; if (it.mesh) it.mesh.visible = false;
    var x = st.sx, y = (st.sy + st.hy) / 2;
    burst(x, y, "#ffd84e", 12); burst(x, y, it.k === "melon" ? "#ff5d73" : it.k === "berry" ? "#5b6cff" : "#fff3a8", 6);
    pop("+" + pts + (m > 1 ? "  x" + m : ""), "#ffd84e");
    if (st.combo % 5 === 0 && st.combo <= 20) pops.push({ t: "Combo x" + m + "!", x: W / 2, y: 250, life: 1.4, c: "#ffffff", s: 40 });
    if (st.fed % 15 === 0) st.banner = { t: pick(["Go Pava!", "Yum!", "Merry Christmas, Pava!"]), life: 1.8 };
    if (navigator.vibrate) try { navigator.vibrate(8); } catch (e) {}
    hud();
  }
  function hurt(t) {
    if (st.inv > 0 || st.god || st.mode !== "play" || st.pu.feather > 0) return;
    if (st.pu.shield > 0) { st.pu.shield = 0; st.inv = 1; st.shake = 6; sfx.play("shield"); pop("Shield saved you!", "#6fd3ff", 40); burst(st.sx, (st.sy + st.hy) / 2, "#9fe3ff", 24); return; }
    sfx.play("hit");
    st.hearts--; st.inv = 1.3; st.flash = 1; st.flashC = "255,60,60"; st.shake = 14; st.combo = 0;
    burst(st.sx, (st.sy + st.hy) / 2, "#ff5a5a", 18); pop(t, "#ff5a5a");
    if (navigator.vibrate) try { navigator.vibrate(60); } catch (e) {}
    hud(); if (st.hearts <= 0) gameOver();
  }
  function collide(s, it) {
    if (it.dead) return; var Kd = KINDS[it.k], mag = st.pu.magnet > 0 || st.pu.feather > 0, rel = st.py - (s.y1 + it.h);
    if (Kd.coin || Kd.pu) {
      if (Math.abs(st.x - it.lane) > (mag ? 2 : .5)) return;
      if (!mag && Math.abs(rel) > 200) return;
      it.dead = 1; if (it.mesh) it.mesh.visible = false; if (Kd.coin) getCoin(it); else getPU(it.k); return;
    }
    if (Math.abs(st.x - it.lane) > (mag && Kd.good ? 2 : .45)) { if (!it.h) seen[it.k] = 1; return; }
    if (Kd.good) { if (!mag && Math.abs(rel) > 170) return; it.dead = 1; eat(it); return; }
    if (st.pu.feather > 0) { it.dead = 1; return; }
    it.dead = 1; seen[it.k] = 1;
    if (Kd.low && rel > 80) { pop("Hop!", "#bdf7ff", 40); st.score += 5; hud(); return; }
    if (!Kd.low && rel > 210) { pop("Over!", "#bdf7ff", 40); st.score += 5; hud(); return; }
    if (it.mesh) it.mesh.visible = false;
    hurt(Kd.bad ? "Yuck!" : "Ouch!");
  }
  function startFall() { st.fall = true; st.air = true; st.fallT = 0; st.vy = Math.min(st.vy, 0); st.combo = 0; pop("Whoa!", "#ffffff", 44); }
  function land(g) {
    st.py = g; st.air = false; st.glide = false; st.vy = 0; st.land = .22; st.flaps = 2; st.dip = -30;
    burst(st.sx, st.sy - 4, "#d9c096", 9, 1); sfx.play("land");
    if (st.overGap) { st.overGap = false; st.tutDone = true; st.cliffs++; meta.ev("cliffs", 1); var p = 100 * mul(); st.score += p; st.flash = .8; st.flashC = "255,255,255"; pops.push({ t: "Cliff jump! +" + p, x: W / 2, y: 300, life: 1.6, c: "#ffd84e", s: 48 }); burst(st.sx, st.hy + 40, "#ffd84e", 20); hud(); }
  }
  function spawnFriend() {
    var pi = Math.floor(st.pos / SEGL), far = pi + 60, i;
    for (i = pi; i <= far + 2; i++) { var s = seg(i); if (s.noIt) { st.frT = 2; return false; } }
    var lane = pick([-1, 0, 1]);
    for (i = far - 25; i <= far; i++) { var q = seg(i); q.it.forEach(function (it) { if (it.lane === lane && !it.dead) { it.dead = 1; if (it.mesh) it.mesh.visible = false; } }); }
    st.frLast = st.frLast === "hen" ? "rooster" : "hen";
    st.fr = { k: st.frLast, lane: lane, z: far * SEGL, got: false, hopT: -1, side: 0 };
    st.frT = rnd(14, 22); return true;
  }
  function updFriend(dt) {
    var f = st.fr; if (!f) return;
    var prev = f.z, pz = st.pos; f.z -= 1500 * dt;
    if (!f.got && prev > pz && f.z <= pz) {
      f.got = true;
      if (Math.abs(st.x - f.lane) < .55 && !st.air) {
        st.fed += 5; var p = 50 * mul(); st.score += p; f.hopT = 0; f.side = f.lane > 0 ? 1 : f.lane < 0 ? -1 : (Math.random() < .5 ? -1 : 1);
        pop("+" + p + " \u2665", "#ff7aa8"); meta.ev("friends", 1); sfx.play("egg");
        pops.push({ t: pick(["Cluck!", "Hi Pava!", "Merry Christmas!"]), x: st.sx + f.side * 90, y: st.hy - 20, life: 1.3, c: "#fff", s: 30, bub: 1 });
        for (var i = 0; i < 9; i++) parts.push({ x: st.sx + rnd(-40, 40), y: st.hy + 60, vx: rnd(-60, 60), vy: rnd(-180, -60), life: 1.1, c: "#ff7aa8", r: 7, g: 0 });
        hud();
      }
    }
    if (f.hopT >= 0) f.hopT = Math.min(1, f.hopT + dt * 2.4);
    if (f.z < st.pos - 2500) st.fr = null;
  }
  function gameOver() {
    st.mode = "over"; music(false);
    if (st.score > best) { best = st.score; st.newBest = st.score > 0; try { localStorage.setItem(KEY, String(best)); } catch (e) {} }
    hud();
    meta.ev("score", st.score); meta.ev("distance", Math.round(st.pos * K)); $("pr-pause").hidden = true;
    $("pr-score").textContent = "0"; $("pr-fed2").textContent = st.fed; $("pr-best2").textContent = best; $("pr-coins2").textContent = st.coins; $("pr-runcoins").hidden = false;
    renderMissions($("pr-mlist2"), true); $("pr-mlist2").hidden = false; $("pr-menu2").hidden = false; st.egg = null;
    $("pr-newbest").hidden = !st.newBest;
    var keys = Object.keys(seen).filter(function (k) { return KINDS[k] && KINDS[k].fact; });
    if (!keys.length) keys = ["corn"];
    var Kd = KINDS[pick(keys)];
    $("pr-fact").textContent = Kd.fact; var a = $("pr-factlink"); a.href = Kd.url; a.textContent = Kd.link + " \u2192";
    $("pr-copied").hidden = true;
    setTimeout(function () { $("pr-over").hidden = false; st.overT = 0; focusStage(); $("pr-again").focus({ preventScroll: true }); }, 700);
  }
  function shareText() { return "I scored " + st.score + " in Pava Run and fed Pava " + st.fed + (st.fed === 1 ? " time" : " times") + "! Can you beat me? " + SHARE; }
  function share() {
    var text = shareText();
    if (navigator.share) { navigator.share({ title: "Pava Run", text: text }).catch(function () {}); return; }
    var done = function () { $("pr-copied").hidden = false; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
    else { fallbackCopy(text); done(); }
  }
  function fallbackCopy(text) { var t = document.createElement("textarea"); t.value = text; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0"; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); } catch (e) {} document.body.removeChild(t); }

  // ---------- falling eggs: one at a time, a target marker on the lane about 1.7 s before it lands
  function eggClear(a, b) { for (var i = a; i <= b; i++) { var s = seg(i); if (s.gap || s.stream || s.drop || s.noIt) return false; } return true; }
  function spawnEgg(lane, gold) {
    if (st.egg || st.mode !== "play") return false;
    var T0 = 1.7, sp = Math.max(3800, st.speed), z = st.pos + sp * T0, pi = Math.floor(st.pos / SEGL), li = Math.floor(z / SEGL);
    if (!eggClear(pi, li + 4) || st.pu.feather > 0) return false;
    st.egg = { lane: lane == null ? pick([-1, 0, 1]) : lane, z0: st.pos, z: z, gold: gold == null ? Math.random() < .18 : !!gold, p: 0 };
    sfx.play("warn"); pops.push({ t: st.egg.gold ? "Golden egg!" : "Egg incoming!", x: W / 2, y: 330, life: 1.3, c: st.egg.gold ? "#ffd84e" : "#ffffff", s: 36 });
    return true;
  }
  function updEgg(dt, pi, g) {
    if (st.splat) { st.splat.t -= dt; if (st.splat.t <= 0) st.splat = null; }
    var e = st.egg;
    if (!e) { st.eggT -= dt; if (st.eggT <= 0) { if (!spawnEgg()) st.eggT = .8; } return; }
    e.p = clamp((st.pos - e.z0) / (e.z - e.z0), 0, 1);
    if (e.p < 1) return;
    var alt = st.py - g, caught = (Math.abs(st.x - e.lane) < .55 && alt < 1400 && !st.fall) || st.pu.feather > 0 || st.pu.magnet > 0 && Math.abs(st.x - e.lane) < 1.6;
    if (caught) {
      var pts = (e.gold ? 150 : 30) * xm(), cn = e.gold ? 10 : 2; st.score += pts; st.coins += cn; meta.addCoins(cn); st.eggs++;
      sfx.play(e.gold ? "goldegg" : "egg"); meta.ev("eggs", 1); if (e.gold) meta.ev("golden", 1);
      pops.push({ t: (e.gold ? "Golden catch! +" : "Caught! +") + pts, x: W / 2, y: 290, life: 1.4, c: e.gold ? "#ffd84e" : "#ffffff", s: 44 });
      burst(st.sx, st.hy + 30, e.gold ? "#ffd84e" : "#fffbe8", 20); burst(st.sx, st.hy + 30, "#ffe680", 8, 1);
    } else {
      st.splat = { lane: e.lane, z: e.z, t: 2.2, gold: e.gold }; st.combo = 0; st.eggsBroken++; sfx.play("splat"); meta.ev("egg-break");
      pops.push({ t: "Splat! Combo lost", x: W / 2, y: 290, life: 1.3, c: "#ffb36b", s: 38 });
    }
    st.egg = null; st.eggT = rnd(9, 15); hud();
  }
  // ---------- update (game rules identical to v4)
  function update(dt) {
    st.run += dt;
    st.x += (st.lane - st.x) * Math.min(1, dt * 11);
    st.lean += (clamp((st.lane - st.x) * .35, -.3, .3) - st.lean) * Math.min(1, dt * 14);
    st.hold = st.keyHold || st.btnHold || st.ptrHold;
    if (st.hold) st.holdT = (st.holdT || 0) + dt; else st.holdT = 0;
    if (st.holdT > 2.5) st.keyHold = st.btnHold = st.ptrHold = st.hold = false; // a hold can never last forever (lost pointerup)
    if (st.land > 0) st.land -= dt; if (st.flapT > 0) st.flapT -= dt; if (st.inv > 0) st.inv -= dt;
    if (st.shake > 0) st.shake = Math.max(0, st.shake - dt * 40); if (st.flash > 0) st.flash -= dt * 2.5;
    if (st.mode === "play") { st.t += dt; st.speed = Math.min(9000, 3800 + st.t * 42); }
    else if (st.mode === "ready") st.speed = 1500; else st.speed = Math.max(0, st.speed - 9000 * dt);
    var oldPz = st.pos; st.pos += st.speed * dt;
    if (st.mode === "ready" && st.pos > 26 * SEGL) st.pos -= 18 * SEGL;
    var pz = st.pos, pi = Math.floor(pz / SEGL), ps = seg(pi), u = (pz % SEGL) / SEGL, g = ps.y1 + (ps.y2 - ps.y1) * u;
    st.ground = g; st.gapUnder = ps.gap;
    st.ph += dt * (st.mode === "over" ? 0 : st.mode === "ready" ? 22 : 14 + st.speed / 320);
    if (st.mode === "play") {
      for (var ii = Math.floor(oldPz / SEGL) + 1; ii <= pi; ii++) { var cs = seg(ii); for (var j = 0; j < cs.it.length; j++) collide(cs, cs.it[j]); if (cs.stream && !st.fall && st.py - cs.y1 < 60 && st.inv <= 0) { burst(st.sx, st.sy - 20, "#7fd0ff", 16); hurt("Splash!"); } }
    }
    if (st.fall) {
      st.vy -= GRAV * dt; st.py += st.vy * dt; st.fallT += dt;
      if (st.fallT > .95 && st.mode === "play") {
        if (!st.god) st.hearts--; st.flash = 1; st.flashC = "255,60,60"; st.shake = 10; hud();
        if (st.hearts <= 0) gameOver();
        else {
          var k = pi; while (seg(k).gap) k++; k += 2;
          st.pos = k * SEGL; st.py = st.ground = seg(k).y1; st.camRef = st.py; st.fall = st.air = st.overGap = false; st.vy = 0; st.inv = 1.6; st.flaps = 2; st.pitch = 0;
          pop("Try again!", "#ffffff", 40);
        }
      }
    } else if (st.air && st.pu.feather > 0) {
      // super flap: a short safe flight that collects everything; never ends over a gap
      var needF = gapNeed(pi, pz); st.pu.feather -= dt; if (st.pu.feather <= 0 && (needF > 0 || ps.gap) && (st.featherX = (st.featherX || 0) + dt) < 2.5) st.pu.feather = 0.01;
      var fy = g + 520; st.py += (fy - st.py) * Math.min(1, dt * 4); st.vy = 0; st.glide = true; st.airT = 0; st.overGap = false;
      if (st.pu.feather <= 0) { st.pu.feather = 0; st.featherX = 0; st.airT = 0; st.airCap = .5; st.airMax = .5; st.vy = 0; }
      if (Math.random() < dt * 30) parts.push({ x: st.sx + rnd(-60, 60), y: st.hy + rnd(20, 90), vx: rnd(-30, 30), vy: rnd(60, 160), life: .7, c: Math.random() < .5 ? "#ffe680" : "#c9a6ff", r: 4, g: 0 });
    } else if (st.air) {
      st.airT = (st.airT || 0) + dt;
      if (ps.gap && !st.overGap) sfx.play("whoosh");
      var need = gapNeed(pi, pz), forced = (st.airT > st.airCap && need <= 0) || st.airT > 3.5;
      st.vy -= GRAV * dt; st.glide = st.vy < 0 && !forced;
      if (forced) st.vy = Math.min(st.vy, -1800);
      else if (st.glide) { st.vy = Math.max(st.vy, st.hold ? -95 : -210); st.gft += dt; if (st.gft > 1) { st.gft = 0; st.flapT = .35; } }
      st.py += st.vy * dt; if (ps.gap) st.overGap = true;
      if (need <= 0 && !ps.gap) { var lim = forced ? Math.max(0, 650 - 3500 * Math.max(0, st.airT - st.airCap)) : 650; if (st.py > g + lim) st.py = g + lim; } // stay close to the terrain (downhill never leaves her high above the road)
      if (st.py <= g) { if (ps.gap) { if (st.py < g - 40) startFall(); } else land(g); }
    } else if (st.mode === "play") {
      if (!st.tutDone && (seg(pi + 1).gap || seg(pi + 2).gap)) { st.tutDone = true; launch(1500); pop("Jump!", "#ffffff", 50); }
      else if (ps.gap) startFall();
      else { st.py = g; if (ps.drop && !ps.used) { ps.used = 1; launch(950, 2.0); pop("Glide!", "#bdf7ff", 48); } }
    } else st.py = g;
    if (st.mode === "play") {
      ["magnet", "shield", "x2"].forEach(function (k) { if (st.pu[k] > 0) st.pu[k] = Math.max(0, st.pu[k] - dt); });
      if (st.pu.magnet > 0 && Math.random() < dt * 14) parts.push({ x: st.sx + rnd(-160, 160), y: st.hy + rnd(-40, 140), vx: 0, vy: 0, life: .5, c: "#ff9a9a", r: 3, g: 0, to: 1 });
      updEgg(dt, pi, g);
      st.evT -= dt; if (st.evT <= 0) { st.evT = .5; meta.ev("score", st.score); meta.ev("combo", mul()); meta.ev("distance", Math.round(st.pos * K)); }
    }
    for (var ti = st.toasts.length - 1; ti >= 0; ti--) { st.toasts[ti].life -= dt; if (st.toasts[ti].life <= 0) st.toasts.splice(ti, 1); }
    var tgt = st.fall ? g : st.air ? Math.max(g, st.py - 230) : g;
    st.camRef += (tgt - st.camRef) * Math.min(1, dt * (st.air ? 5 : 12));
    st.dip *= Math.exp(-dt * 6);
    var near = false; for (var q = 1; q <= 14 && !near; q++) if (seg(pi + q).gap) near = true;
    var pt = (st.air && (ps.gap || near)) || st.fall ? 130 : near ? 60 : st.air ? Math.min(80, Math.max(0, st.py - g) * .2) : 0;
    st.pitch += (pt - st.pitch) * Math.min(1, dt * 3);
    st.prompt = 0;
    if (st.mode === "play" && !st.air) { var la = Math.ceil(st.speed * 1.1 / SEGL); for (q = 1; q <= la; q++) { var sq = seg(pi + q); if (sq.gap || sq.stream) { st.prompt = 1; break; } } }
    if (ps.b !== st.bgB) { st.bgPrev = st.bgB; st.bgB = ps.b; st.bgFade = 1; if (st.mode === "play") st.banner = { t: BIOMES[ps.b].name, life: 2.4 }; }
    if (st.bgFade > 0) st.bgFade = Math.max(0, st.bgFade - dt / 2.2);
    if (st.banner) { st.banner.life -= dt; if (st.banner.life <= 0) { st.banner = null; if (st.tut === 1) { st.tut = 2; st.banner = { t: "Swipe \u2191 or tap \u2B06 to jump", life: 2.8, s: 34 }; } else if (st.tut === 2) { st.tut = 3; st.banner = { t: "Tap again to flap, hold to glide", life: 2.6, s: 32 }; } else if (st.tut === 3) { st.tut = 0; tutSeen = true; try { localStorage.setItem(TKEY, "1"); } catch (e) {} } } }
    if (st.mode === "play") {
      if (!st.fr) { st.frT -= dt; if (st.frT <= 0) spawnFriend(); } else updFriend(dt);
      st.dustT -= dt; if (st.dustT <= 0 && !st.air && parts.length < 170) { st.dustT = .07; parts.push({ x: st.sx + rnd(-25, 25), y: st.sy - 4, vx: rnd(-40, 40), vy: rnd(-50, -20), life: .7, c: "#d9c096", r: 7, g: 0, dust: 1 }); }
    } else if (st.fr) updFriend(dt);
    var keep = Math.floor(st.pos / SEGL) - CH * 2 - 10; if (keep - segBase > 400) { segs.splice(0, keep - segBase); segBase = keep; }
    for (var n = 0; n < parts.length; n++) { var p = parts[n]; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.life -= dt * (p.dust ? 1.6 : 1.3); }
    parts = parts.filter(function (p) { return p.life > 0; });
    for (n = 0; n < pops.length; n++) pops[n].life -= dt; pops = pops.filter(function (p) { return p.life > 0; });
    st.shown += (st.score - st.shown) * Math.min(1, dt * 10); if (Math.abs(st.score - st.shown) < .5) st.shown = st.score;
  }

  // ---------- 3D scene update + render
  var vtmp = new THREE.Vector3(), look = new THREE.Vector3();
  function render3d(dt) {
    updChunks(false);
    var px = trackAt(st.pos, st.x * LX * ROADW), pX = px.x, pZ = px.z, pTh = px.th;
    // camera: low chase camera behind Pava, follows her height, dips on jumps, pitches down over chasms, leans on lane changes, FOV kicks with speed
    var cd = Math.max(0, st.pos - 3300), c = trackAt(cd, st.x * LX * ROADW * .55), camG = c.g;
    var camY = Math.max(st.camRef + 2050 - st.dip, camG + 900);
    var shx = st.shake ? (Math.random() - .5) * st.shake * .004 : 0, shy = st.shake ? (Math.random() - .5) * st.shake * .004 : 0;
    camera.position.set(c.x + shx, camY * K + shy, c.z);
    var t2 = trackAt(st.pos + 6500, st.x * LX * ROADW * .35);
    look.set(t2.x, (st.camRef + 150) * K - st.pitch * .03, t2.z);
    camera.lookAt(look); camera.rotateZ(-st.lean * .12);
    var fov = 70 + clamp((st.speed - 3800) / 5200, 0, 1) * 10 + (st.air ? 3 : 0) + (st.mode === "play" ? 0 : -2);
    st.fov += (fov - st.fov) * Math.min(1, dt * 3); if (Math.abs(camera.fov - st.fov) > .05) { camera.fov = st.fov; camera.updateProjectionMatrix(); }
    st.camTh = pTh;
    // Pava billboard: yaw towards the camera, lean, squash on landing, run cycle / glide frames
    pavaG.position.set(pX, st.py * K, pZ);
    pavaG.rotation.set(0, Math.atan2(camera.position.x - pX, camera.position.z - pZ), 0);
    var f = st.air ? (st.flapT > 0 ? (st.flapT > .17 ? 16 : 18) : (st.vy > 250 ? 16 : 17)) : Math.floor(st.ph) % 16; setPavaFrame(f);
    var bob = st.air || st.mode === "over" ? 0 : Math.abs(Math.sin(st.ph * Math.PI / 8)) * .025, sx = 1, sy = 1;
    if (st.land > 0) { var qq = st.land / .22; sx = 1 + .12 * qq; sy = 1 - .15 * qq; }
    pavaMesh.position.y = bob; pavaMesh.rotation.z = -st.lean - (st.glide ? Math.sin(st.run * 3) * .05 : 0); pavaMesh.scale.set(sx, sy, 1);
    pavaMesh.visible = !(st.inv > 0 && !st.fall && Math.floor(st.inv * 12) % 2);
    var alt = Math.max(0, st.py - st.ground); pavaBlob.visible = !st.gapUnder && !st.fall; var bs = Math.max(.35, 1 - alt / 700);
    pavaBlob.position.set(pX, st.ground * K + .025, pZ); pavaBlob.scale.set(.75 * bs, 1, .42 * bs); pavaBlob.rotation.y = -pTh;
    // friend
    var fr = st.fr; frG.visible = frBlob.visible = !!fr;
    if (fr) {
      var ease = fr.hopT < 0 ? 0 : 1 - Math.pow(1 - fr.hopT, 2), lane = fr.lane + fr.side * ease * 1.15, ft = trackAt(fr.z, lane * LX * ROADW);
      var hop = Math.abs(Math.sin(st.run * 9)) * .05 + (fr.hopT >= 0 ? Math.sin(fr.hopT * Math.PI) * .35 : 0);
      frG.position.set(ft.x, ft.y + hop, ft.z); frG.rotation.y = Math.atan2(camera.position.x - ft.x, camera.position.z - ft.z);
      frMesh.material.map = friendTex[(fr.k === "rooster" ? 3 : 0) + (Math.floor(st.run * 9) % 2)]; frMesh.scale.set(fr.hopT >= 0 && fr.side > 0 ? -1 : 1, fr.k === "rooster" ? 1.1 : 1, 1);
      frBlob.position.set(ft.x, ft.y + .02, ft.z); frBlob.scale.set(.5, 1, .3); frBlob.rotation.y = -ft.th;
    }
    // falling egg + landing marker, splat decal, shield bubble
    var e = st.egg; eggG.visible = eggBlob.visible = ringM.visible = !!e;
    if (e) {
      var et = trackAt(e.z, e.lane * LX * ROADW), hh2 = 7.5 * (1 - e.p * e.p);
      eggMesh.geometry = itemGeom(e.gold ? "goldegg" : "egg"); eggG.position.set(et.x, et.y + hh2, et.z); eggG.rotation.set(0, Math.atan2(camera.position.x - et.x, camera.position.z - et.z), Math.sin(st.run * 9) * .25);
      var pul = 1 + Math.sin(st.run * 14) * .08; ringM.material = e.gold ? ringMatG : ringMatW; ringM.position.set(et.x, et.y + .04, et.z); ringM.rotation.y = -et.th; ringM.scale.set(1.0 * pul, 1, 1.0 * pul);
      eggBlob.position.set(et.x, et.y + .03, et.z); eggBlob.rotation.y = -et.th; var bsz = .15 + .3 * e.p; eggBlob.scale.set(bsz, 1, bsz * .7);
      vtmp.set(et.x, et.y + .1, et.z).project(camera); st.eggSX = (vtmp.x + 1) / 2 * W; st.eggSY = (1 - vtmp.y) / 2 * H;
    }
    splM.visible = !!st.splat;
    if (st.splat) { var spt = trackAt(st.splat.z, st.splat.lane * LX * ROADW); splM.position.set(spt.x, spt.y + .035, spt.z); splM.rotation.y = -spt.th; var ss2 = .7 + Math.min(1, (2.2 - st.splat.t) * 6) * .3; splM.scale.set(ss2, 1, ss2 * .8); splM.material.opacity = Math.min(1, st.splat.t); }
    bubble.visible = st.pu.shield > 0 && !(st.pu.shield < 2 && Math.floor(st.pu.shield * 8) % 2); bubMat.uniforms.uT.value = st.run;
    // items in the air bob gently
    // sun follows Pava (shadow map stays sharp) and the track heading (light always from behind-left)
    var sa = pTh + 0.6; sun.position.set(pX - Math.cos(sa) * 18 + Math.sin(pTh) * -10, st.py * K + 22, pZ + Math.sin(sa) * 18 * -1 + Math.cos(pTh) * 18);
    sun.target.position.set(pX + Math.sin(pTh) * 6, st.py * K, pZ - Math.cos(pTh) * 6);
    // sky cylinders + fog colour cross-fade
    var cur = sky(st.bgB); cur.visible = true; cur.position.set(camera.position.x, camera.position.y + SKYH * 0.02 + 6, camera.position.z);
    if (st.bgFade > 0) { var pv = sky(st.bgPrev); pv.visible = true; pv.position.copy(cur.position); pv.material.opacity = 1; pv.renderOrder = -11; cur.material.opacity = 1 - st.bgFade; }
    else { cur.material.opacity = 1; skies.forEach(function (sk, i) { if (sk && i !== st.bgB) sk.visible = false; }); }
    fogC.set(BIOMES[st.bgB].fog); if (st.bgFade > 0) fogC.lerp(new THREE.Color(BIOMES[st.bgPrev].fog), st.bgFade); scene.fog.color.copy(fogC); scene.background.copy(fogC);
    // sea plane for the seaside biome
    var wantSea = st.bgB === 2 || (st.bgFade > 0 && st.bgPrev === 2) || seg(Math.floor(st.pos / SEGL) + 300).b === 2;
    if (wantSea && !seaPlane) { seaMat = waterMat(false); var sg = new THREE.PlaneGeometry(1400, 1400); sg.rotateX(-Math.PI / 2); var uvA = sg.attributes.uv; for (var i = 0; i < uvA.count; i++) uvA.setXY(i, uvA.getX(i) * 180, uvA.getY(i) * 180); seaPlane = new THREE.Mesh(sg, seaMat); seaPlane.receiveShadow = false; scene.add(seaPlane); }
    if (seaPlane) { seaPlane.visible = wantSea; seaPlane.position.set(camera.position.x, (st.camRef - 22000) * K, camera.position.z); }
    if (waterT) { waterT.offset.x = (st.run * .012) % 1; waterT.offset.y = (st.run * .02) % 1; }
    var piC = Math.floor(st.pos / SEGL); Object.keys(chunks).forEach(function (k) { var c = chunks[k]; if (!c.items) return; for (var n = 0; n < c.items.length; n++) { var it = c.items[n]; if (it.mesh) { it.mesh.visible = !it.dead && it.si > piC - 25 && it.si < piC + 420;
      if (it.mesh.visible && it.k === "coin") it.mesh.scale.x = Math.max(.25, Math.abs(Math.cos(st.run * 4 + it.si * .3)));
      if (it.mesh.visible && (st.pu.magnet > 0 || st.pu.feather > 0) && !it.h0 && (KINDS[it.k].coin || KINDS[it.k].good || KINDS[it.k].pu) && it.si > piC && it.si < piC + 28) { var sgm = seg(it.si), tl2 = clamp(1 - (it.si - piC) / 28, 0, 1), ln2 = lerp(it.lane, st.x, tl2), pp = trackAt(it.si * SEGL, ln2 * LX * ROADW); it.mesh.position.set(pp.x, (sgm.y1 + it.h) * K + tl2 * Math.max(0, st.py - sgm.y1 - it.h) * K, pp.z); }
    } } });
    renderer.render(scene, camera);
    // screen positions for 2D effects (logical 576x1024)
    vtmp.set(pX, st.py * K, pZ).project(camera); st.sx = (vtmp.x + 1) / 2 * W; st.sy = (1 - vtmp.y) / 2 * H;
    vtmp.set(pX, st.py * K + PAVH, pZ).project(camera); st.hy = (1 - vtmp.y) / 2 * H;
  }
  function txt(t, x, y, size, color, stroke) { g2.font = "800 " + size + "px Oxanium, Outfit, sans-serif"; g2.textAlign = "center"; g2.textBaseline = "middle"; if (stroke !== false) { g2.lineWidth = Math.max(3, size * .14); g2.strokeStyle = "rgba(20,30,10,.55)"; g2.strokeText(t, x, y); } g2.fillStyle = color; g2.fillText(t, x, y); }
  function rr(x, y, w, h, r, c) { g2.fillStyle = c; g2.beginPath(); if (g2.roundRect) g2.roundRect(x, y, w, h, r); else g2.rect(x, y, w, h); g2.fill(); }
  function heart(x, y, on) { g2.fillStyle = on ? "#ff4d6d" : "rgba(255,255,255,.35)"; g2.beginPath(); g2.moveTo(x, y + 12); g2.bezierCurveTo(x - 20, y - 2, x - 10, y - 18, x, y - 7); g2.bezierCurveTo(x + 10, y - 18, x + 20, y - 2, x, y + 12); g2.fill(); }
  function drawUI() {
    for (var pi3 = 0; pi3 < parts.length; pi3++) { var pp3 = parts[pi3]; if (pp3.to) { pp3.x += (st.sx - pp3.x) * .12; pp3.y += (st.hy + 60 - pp3.y) * .12; } }
    g2.setTransform(USC, 0, 0, USC, 0, 0); g2.clearRect(0, 0, W, H);
    if (st.mode === "play" && st.speed > 5600) {
      g2.strokeStyle = "rgba(255,255,255," + Math.min(.45, (st.speed - 5600) / 3400 * .45).toFixed(3) + ")"; g2.lineWidth = 2.5; g2.beginPath();
      for (var i = 0; i < 12; i++) { var a = Math.random() * 6.283, r0 = 330 + Math.random() * 200, len = 70 + Math.random() * 120, cx = W / 2, cy = 470; g2.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 1.3); g2.lineTo(cx + Math.cos(a) * (r0 + len), cy + Math.sin(a) * (r0 + len) * 1.3); }
      g2.stroke();
    }
    // egg landing warning on the lane
    if (st.egg && st.mode === "play") { var ex = st.eggSX, ey = st.eggSY, pr2 = st.egg.p, pulse = .6 + .4 * Math.sin(st.run * 16);
      g2.globalAlpha = .9; g2.lineWidth = 5; g2.strokeStyle = st.egg.gold ? "#ffd84e" : "#ffffff"; g2.beginPath(); g2.arc(ex, ey - 6, 34 + 26 * (1 - pr2), 0, 6.283); g2.stroke();
      if (pr2 < .92) { rr(ex - 22, ey - 118 - 10 * pulse, 44, 44, 22, st.egg.gold ? "rgba(255,200,40,.92)" : "rgba(255,255,255,.92)"); txt("!", ex, ey - 96 - 10 * pulse, 34, "#c0392b", false); }
      g2.globalAlpha = 1; }
    for (i = 0; i < parts.length; i++) { var p = parts[i]; g2.globalAlpha = Math.max(0, p.life * (p.dust ? .45 : 1)); g2.fillStyle = p.c; g2.beginPath(); g2.arc(p.x, p.y, p.r, 0, 6.283); g2.fill(); }
    g2.globalAlpha = 1;
    for (i = 0; i < pops.length; i++) { var o = pops[i]; g2.globalAlpha = clamp(o.life * 1.5, 0, 1); if (o.bub) { g2.font = "800 26px Oxanium, Outfit, sans-serif"; var bw = g2.measureText(o.t).width + 28; rr(o.x - bw / 2, o.y - 22, bw, 42, 16, "#fff"); txt(o.t, o.x, o.y, 26, "#2b6b2b", false); } else txt(o.t, o.x, o.y - (1.1 - o.life) * 70, o.s, o.c); }
    g2.globalAlpha = 1;
    if (st.prompt && Math.floor(st.run * 6) % 2) txt("JUMP!", st.sx, Math.max(120, st.hy - 70), 62, "#ffffff");
    if (st.banner) { g2.globalAlpha = clamp(st.banner.life, 0, 1); txt(st.banner.t, W / 2, 180, st.banner.s || 50, "#ffe680"); g2.globalAlpha = 1; }
    if (st.mode === "play") {
      rr(12, 12, 150, 48, 24, "rgba(0,0,0,.32)"); for (var hh = 0; hh < 3; hh++) heart(42 + hh * 40, 37, hh < st.hearts);
      rr(W - 196, 12, 184, 48, 24, "rgba(0,0,0,.32)"); txt(String(Math.round(st.shown)), W - 104, 37, 32, "#fff", false);
      var m = mul(), pr = m >= 5 ? 1 : (st.combo % 5) / 5;
      rr(W - 196, 66, 184, 30, 15, "rgba(0,0,0,.32)"); if (pr > 0) rr(W - 192, 70, 120 * pr, 22, 11, m >= 5 ? "#ff7aa8" : "#ffd84e");
      txt("x" + m, W - 40, 81, 22, m > 1 ? "#ffe680" : "#ffffff", false);
      // coins this run
      rr(12, 66, 150, 34, 17, "rgba(0,0,0,.32)"); if (pkImg.complete && pkImg.naturalWidth) g2.drawImage(pkImg, 12, 6, 168, 180, 18, 69, 26, 28); txt(String(st.coins), 96, 84, 24, "#ffe680", false);
      // active power-ups with timer rings
      var pk = ["magnet", "shield", "x2", "feather"], n2 = 0;
      for (var q = 0; q < pk.length; q++) { var k = pk[q], tl = st.pu[k]; if (!(tl > 0)) continue; var cx = 42 + n2 * 64, cy = 140; n2++;
        g2.fillStyle = "rgba(0,0,0,.45)"; g2.beginPath(); g2.arc(cx, cy, 27, 0, 6.283); g2.fill();
        var src = PK[k]; if (pkImg.complete && pkImg.naturalWidth) { var sc = 38 / Math.max(src[2], src[3]); g2.drawImage(pkImg, src[0], src[1], src[2], src[3], cx - src[2] * sc / 2, cy - src[3] * sc / 2, src[2] * sc, src[3] * sc); }
        g2.strokeStyle = PU_COL[k]; g2.lineWidth = 5; g2.beginPath(); g2.arc(cx, cy, 27, -Math.PI / 2, -Math.PI / 2 + 6.283 * Math.min(1, tl / PU_DUR[k])); g2.stroke(); }
    }
    // mission toasts
    for (var ti = 0; ti < (st.mode === "play" ? st.toasts.length : 0); ti++) { var to = st.toasts[ti], age = 3.2 - to.life, slide = Math.min(1, age * 5, to.life * 4), ty = 180 + ti * 92 - (1 - slide) * 60;
      g2.globalAlpha = clamp(slide, 0, 1); rr(40, ty, W - 80, 80, 20, "rgba(20,50,25,.9)"); g2.strokeStyle = "#ffd84e"; g2.lineWidth = 3; g2.stroke();
      txt("\u2714 Mission complete!", W / 2, ty + 24, 26, "#ffd84e", false); g2.font = "700 19px Outfit, sans-serif"; var mt = to.text.length > 40 ? to.text.slice(0, 39) + "\u2026" : to.text; txt(mt + "  +" + to.reward, W / 2, ty + 56, 19, "#ffffff", false); g2.globalAlpha = 1; }
    if (st.flash > 0) { g2.fillStyle = "rgba(" + st.flashC + "," + (st.flash * .3).toFixed(3) + ")"; g2.fillRect(0, 0, W, H); }
  }
  // adaptive quality: drop a tier when the frame rate stays low
  var qT = 0, qN = 0, qS = 0, qLock = /[?&]q=/.test(location.search);
  function adapt(raw) {
    if (qLock || st.mode !== "play" || document.hidden) return;
    qT += raw; qN++; if (qT < 2500) return;
    var fps = 1000 / (qT / qN); qT = 0; qN = 0;
    if (fps < 45 && Q > 0) { Q--; applyQ(); console.info("Pava Run quality ->", Q); }
  }
  function tick(dt) { dt = Math.min(0.05, Math.max(0, dt)); var n = Math.max(1, Math.ceil(dt / 0.0167)); for (var i = 0; i < n; i++) update(dt / n); }
  var frozen = false;
  function loop(t) { if (!tPrev) tPrev = t; var raw = t - tPrev, dt = Math.min(0.05, raw / 1000); tPrev = t; ft.push(raw); if (ft.length > 240) ft.shift(); if (!frozen) tick(dt); render3d(dt); drawUI(); uiFrame(raw); adapt(raw); requestAnimationFrame(loop); }

  // ---------- menus: start, missions, wardrobe, daily reward, pause, end screen
  var skImg = {}, wSel = meta.state.skin, prevF = 0, prevT = 0;
  function skinImg(id) { if (!skImg[id]) { skImg[id] = new Image(); skImg[id].src = A + "pava-skin-" + id + ".webp"; } return skImg[id]; }
  function drawPrev(cnv, id, f) { var im = skinImg(id), c = cnv.getContext("2d"); c.clearRect(0, 0, cnv.width, cnv.height); if (!im.complete || !im.naturalWidth) return; c.drawImage(im, (f % 10) * 292, Math.floor(f / 10) * 340, 292, 340, 0, 0, cnv.width, cnv.height); }
  function uiFrame(raw) {
    prevT += raw; if (prevT > 70) { prevT = 0; prevF = (prevF + 1) % 16;
      if (!$("pr-start").hidden) drawPrev($("pr-prev"), meta.state.skin, prevF);
      if (!$("pr-wardrobe").hidden) drawPrev($("pr-wprev"), wSel, prevF); }
    if (st.overT >= 0 && !$("pr-over").hidden) { st.overT += raw / 1000; var k = Math.min(1, st.overT / 1.1), ee = 1 - Math.pow(1 - k, 3); $("pr-score").textContent = Math.round(st.score * ee); if (k >= 1) st.overT = -1; }
  }
  function coinsUI() { var c = meta.state.coins; if ($("pr-mlist0")) renderMissions($("pr-mlist0"), true); Array.prototype.forEach.call(document.querySelectorAll(".pr-coinsv"), function (e) { e.textContent = c; }); $("pr-best3").textContent = best; $("pr-dailydot").hidden = !meta.daily().claimable; }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function renderMissions(ul, compact) {
    ul.innerHTML = meta.missionList().map(function (m) { var p = Math.min(1, m.prog / m.target); return '<li><span class="pr-mt">' + esc(m.text) + '</span><span class="pr-mbar"><i style="width:' + Math.round(p * 100) + '%"></i></span><span class="pr-mr">' + (m.type === "score" || m.type === "distance" || m.type === "combo" ? "" : Math.min(m.prog, m.target) + "/" + m.target + " \u00b7 ") + '<span class="pr-coin"></span>' + m.reward + "</span></li>"; }).join("");
  }
  function renderWardrobe() {
    var S = meta.state, box2 = $("pr-skins");
    box2.innerHTML = SKINS.map(function (s, i) { var own = S.owned.indexOf(s.id) >= 0; return '<button type="button" class="pr-skin' + (s.id === wSel ? " sel" : "") + (s.id === S.skin ? " eq" : "") + '" data-id="' + s.id + '" aria-label="' + esc(s.name) + '"><i style="background-position:' + (i * 20) + '% 0"></i><span>' + (own ? (s.id === S.skin ? "Wearing" : "Owned") : '<span class="pr-coin"></span>' + s.price) + "</span></button>"; }).join("");
    var sk = SKINS.filter(function (s) { return s.id === wSel; })[0], own = S.owned.indexOf(wSel) >= 0, b = $("pr-wbuy");
    $("pr-wname").textContent = sk.name; b.disabled = false; b.classList.remove("alt");
    if (own) { b.textContent = wSel === S.skin ? "Wearing it \u2713" : "Wear it"; b.disabled = wSel === S.skin; }
    else if (S.coins >= sk.price) b.textContent = "Buy for " + sk.price + " coins";
    else { b.textContent = "Need " + (sk.price - S.coins) + " more coins"; b.disabled = true; }
    drawPrev($("pr-wprev"), wSel, prevF); coinsUI();
  }
  function renderDaily() {
    var d = meta.daily(), html = "";
    for (var i = 1; i <= 7; i++) { var cls = d.claimable ? (i < d.next ? "got" : i === d.next ? "next" : "") : (i <= d.day ? "got" : i === (d.day % 7) + 1 ? "tom" : ""); html += '<div class="pr-day ' + cls + '"><b>Day ' + i + '</b><span class="pr-coin"></span><span>' + DAILY[i - 1] + "</span></div>"; }
    $("pr-days").innerHTML = html; var b = $("pr-dclaim");
    if (d.claimable) { b.disabled = false; b.textContent = "Claim " + DAILY[d.next - 1] + " coins"; } else { b.disabled = true; b.textContent = "Come back tomorrow"; }
    coinsUI();
  }
  function showPanel(id) { ["pr-start", "pr-missions", "pr-wardrobe", "pr-daily"].forEach(function (x) { $(x).hidden = x !== id; }); if (id === "pr-missions") renderMissions($("pr-mlist")); if (id === "pr-wardrobe") { wSel = meta.state.skin; renderWardrobe(); } if (id === "pr-daily") renderDaily(); coinsUI(); sfx.init(); }
  function pause(on) {
    if (on && st.mode !== "play") return; st.paused = on; frozen = on; tPrev = 0; $("pr-pausec").hidden = !on; music(!on); releaseHolds();
  }
  ["pr-menu", "pr-stats", "pr-prev", "pr-mlist0"].forEach(function (id) { $(id).hidden = false; }); var infoEl = document.querySelector("#pr-start .pr-info"); if (infoEl) infoEl.classList.add("pr-v6"); var heroImg = $("pr-hero"); if (heroImg) heroImg.hidden = true;
  $("pr-m-missions").addEventListener("click", function () { sfx.play("click"); showPanel("pr-missions"); });
  $("pr-m-wardrobe").addEventListener("click", function () { sfx.play("click"); showPanel("pr-wardrobe"); });
  $("pr-m-daily").addEventListener("click", function () { sfx.play("click"); showPanel("pr-daily"); });
  $("pr-m-sound").addEventListener("click", function () { sfx.init(); setMute(!muted); });
  Array.prototype.forEach.call(document.querySelectorAll(".pr-back"), function (b) { b.addEventListener("click", function () { sfx.play("click"); showPanel("pr-start"); }); });
  $("pr-skins").addEventListener("click", function (e) { var b = e.target.closest(".pr-skin"); if (!b) return; wSel = b.getAttribute("data-id"); sfx.play("click"); renderWardrobe(); });
  $("pr-wbuy").addEventListener("click", function () { var S = meta.state; if (S.owned.indexOf(wSel) < 0) { if (!meta.buy(wSel)) return; sfx.play("buy"); } meta.equip(wSel); setSkin(wSel); renderWardrobe(); });
  $("pr-dclaim").addEventListener("click", function () { var amt = meta.claimDaily(); if (amt) { sfx.play("buy"); $("pr-dmsg").textContent = "+" + amt + " coins! See you tomorrow."; } renderDaily(); });
  $("pr-pause").addEventListener("click", function () { pause(true); });
  $("pr-resume").addEventListener("click", function () { pause(false); });
  $("pr-quit").addEventListener("click", function () { pause(false); $("pr-pause").hidden = true; reset(); showPanel("pr-start"); });
  $("pr-menu2").addEventListener("click", function () { reset(); showPanel("pr-start"); });
  meta.onComplete(function (o) { if (st) { st.toasts.push({ text: o.text, reward: o.reward, life: 3.2 }); if (st.toasts.length > 2) st.toasts.shift(); } sfx.play("mission"); coinsUI(); });
  document.addEventListener("visibilitychange", function () { if (document.hidden && st && st.mode === "play" && !st.paused) pause(true); });
  frame.addEventListener("pointerdown", function () { sfx.init(); }, true);
  // ---------- controls (same as v4)
  var sx0 = null, sy0 = 0, swiped = false;
  frame.addEventListener("pointerdown", function (e) { if (e.target.closest("button,a")) return; sx0 = e.clientX; sy0 = e.clientY; swiped = false; });
  frame.addEventListener("pointermove", function (e) {
    if (sx0 === null || swiped) return; var dx = e.clientX - sx0, dy = e.clientY - sy0;
    if (dy < -34 && Math.abs(dy) > Math.abs(dx)) { jump(); swiped = true; st.ptrHold = true; }
    else if (Math.abs(dx) > 28 && Math.abs(dx) > Math.abs(dy)) { move(dx > 0 ? 1 : -1); swiped = true; }
  });
  frame.addEventListener("pointerup", function (e) {
    st.ptrHold = false; if (sx0 === null) return;
    if (!swiped) { if (st.mode === "ready") start(); else { var r = cv.getBoundingClientRect(); move(e.clientX - r.left < r.width / 2 ? -1 : 1); } }
    sx0 = null;
  });
  frame.addEventListener("pointercancel", function () { sx0 = null; st.ptrHold = false; });
  var JK = { ArrowUp: 1, KeyW: 1, Space: 1 };
  window.addEventListener("keydown", function (e) {
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    var c = e.code;
    if (c === "ArrowLeft" || c === "KeyA") { e.preventDefault(); if (!e.repeat) move(-1); }
    else if (c === "ArrowRight" || c === "KeyD") { e.preventDefault(); if (!e.repeat) move(1); }
    else if (JK[c]) { if (e.target && e.target.tagName === "BUTTON" && c === "Space" && st.mode !== "play") return; e.preventDefault(); st.keyHold = true; if (!e.repeat) jump(); }
    else if (c === "Enter" && st.mode === "ready") { e.preventDefault(); start(); }
    else if ((c === "Escape" || c === "KeyP") && st.mode === "play") { e.preventDefault(); pause(!st.paused); }
  });
  window.addEventListener("keyup", function (e) { if (JK[e.code]) st.keyHold = false; });
  $("pr-go").addEventListener("click", start);
  $("pr-again").addEventListener("click", function () { reset(); start(); });
  $("pr-share").addEventListener("click", share);
  var jb = $("pr-jump");
  jb.addEventListener("pointerdown", function (e) { e.preventDefault(); e.stopPropagation(); st.btnHold = true; jump(); });
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) { jb.addEventListener(ev, function () { st.btnHold = false; }); });
  function releaseHolds() { st.btnHold = false; st.ptrHold = false; st.keyHold = false; st.hold = false; sx0 = null; }
  ["pointerup", "pointercancel", "touchend", "touchcancel", "blur"].forEach(function (ev) { window.addEventListener(ev, function () { if (ev === "pointerup" || ev === "touchend") { st.btnHold = false; st.ptrHold = false; } else releaseHolds(); }); });
  document.addEventListener("visibilitychange", releaseHolds);
  $("pr-mute").addEventListener("click", function () { setMute(!muted); });
  $("pr-fs").addEventListener("click", toggleFull);
  document.addEventListener("fullscreenchange", function () { if (!document.fullscreenElement) pseudoFull(false); setTimeout(fit, 60); });
  document.addEventListener("webkitfullscreenchange", function () { setTimeout(fit, 60); });
  document.addEventListener("visibilitychange", function () { if (document.hidden) music(false); else if (st.mode === "play") music(true); });

  function warp(what) {
    var cur = Math.floor(st.pos / SEGL) + 1, found = -1, back = 0;
    for (var i = cur; i < cur + 8000; i++) {
      var s = seg(i), p = seg(i - 1), id = BIOMES[s.b].id;
      if (what === "chasm" && s.gap && !p.gap) { found = i; back = 26; break; }
      if ((what === "seachasm" || what === "villagechasm") && s.gap && !p.gap && what.indexOf(id) === 0) { found = i; back = 26; break; }
      if (what === "downhill" && !s.noIt && seg(i + 60).y1 - s.y1 < -2500) { var ok2 = true; for (var j3 = i; j3 < i + 60; j3++) if (seg(j3).gap || seg(j3).stream) { ok2 = false; break; } if (ok2) { found = i; break; } }
      if (what === "drop" && s.drop) { found = i; back = 8; break; }
      if (what === "curve" && Math.abs(s.c) > 7.5 && !s.noIt) { found = i; back = 12; break; }
      if (what === "hill" && !s.noIt && seg(i + 60).y1 - s.y1 > 2000) { var ok = true; for (var j = i; j < i + 60; j++) if (seg(j).noIt) { ok = false; break; } if (ok) { found = i; break; } }
      if (BIOMES[s.b0].id === what && BIOMES[p.b0].id !== what) { found = i + 60; break; }
    }
    if (found < 0) return -1;
    if (back === 0) { for (var tries = 0; tries < 2000; tries++) { var okk = true; for (var j2 = found; j2 < found + 30; j2++) if (seg(j2).gap || seg(j2).stream || seg(j2).drop) { okk = false; break; } if (okk) break; found++; } }
    st.pos = (found - back) * SEGL; var ps = seg(Math.floor(st.pos / SEGL));
    st.py = st.ground = st.camRef = ps.y1; st.air = st.fall = st.overGap = false; st.vy = 0; st.fr = null; st.bgB = st.bgPrev = ps.b; st.bgFade = 0; st.banner = null; st.pitch = 0;
    lazy(); clearChunks(); updChunks(true); return found;
  }
  window.__pavaRun = {
    get state() { return st; }, meta: meta, sfx: sfx, spawnEgg: spawnEgg, givePU: getPU, setSkin: setSkin, showPanel: showPanel, pause: pause, version: 6,
    move: move, jump: jump, start: start, reset: reset, warp: warp, spawnFriend: spawnFriend, setMute: setMute, renderer: "webgl",
    get quality() { return Q; }, setQuality: function (q) { Q = q; applyQ(); },
    freeze: function (b) { frozen = !!b; }, sim: function (dt, n) { for (var i = 0; i < n; i++) tick(dt); },
    hold: function (v) { st.keyHold = !!v; st.holdT = 0; },
    spawn: function (lane, k, ahead, h) { var s = seg(Math.floor(st.pos / SEGL) + (ahead || 8)); var it = { lane: lane, k: k, h: h || 0 }; s.it.push(it); var ci = Math.floor(s.i / CH); if (chunks[ci]) { var mm = new THREE.Mesh(itemGeom(k), matFor(k)); placeItem(mm, s, it); it.mesh = mm; chunks[ci].g.add(mm); } return s.i; },
    clearAhead: function (n) { var pi = Math.floor(st.pos / SEGL); for (var i = pi; i < pi + (n || 80); i++) seg(i).it.forEach(function (it) { it.dead = 1; if (it.mesh) it.mesh.visible = false; }); st.fr = null; st.frT = 1e6; },
    seg: function (i) { return seg(i); }, chasms: function () { return GN.chasms.slice(); },
    loaded: function () { return Object.keys(tex).filter(function (k) { return tex[k].image && tex[k].image.complete !== false && tex[k].image.width; }); },
    fps: function () { var a = ft.slice(-120); if (!a.length) return 0; var s = a.reduce(function (x, y) { return x + y; }, 0); return { avg: 1000 / (s / a.length), worst: Math.max.apply(null, a) }; },
    info: function () { return renderer.info.render; }
  };
  fit(); window.addEventListener("resize", fit); window.addEventListener("load", fit); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", fit);
  reset(); setMute(muted); coinsUI(); requestAnimationFrame(loop);
}




















