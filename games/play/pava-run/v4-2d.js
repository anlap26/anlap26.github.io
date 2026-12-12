
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var cv = $("pr"), ctx = cv.getContext("2d", { alpha: false });
  var box = $("pr-stage"), frame = $("pr-frame");
  var W = 576, H = 1024, SC = cv.width / W;
  var HORY = 440, PY = 930, KY = PY - HORY, KX = 265, CAMH = 1000, DEPTH = 0.8, PZ = CAMH * DEPTH, SEGL = 200, ROADW = 1000, LX = 0.6, DRAW = 115, GRAV = 3800;
  var KEY = "plibli-pava-run-score", MKEY = "plibli-pava-run-muted", SHARE = "https://plibli.com/play/pava-run/";
  // Audio hook: set MUSIC to the Christmas track (for example "/games/play/pava-run/christmas.mp3"). Empty = no music yet.
  var MUSIC = "";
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
    can: { obs: 1, low: 1, name: "watering can" }, hose: { obs: 1, low: 1, name: "garden hose" }, cat: { obs: 1, name: "cat" }
  };
  var GOOD = ["corn", "corn", "melon", "pumpkin", "sunflower", "berry"], BAD = ["choc", "avo", "chips", "can", "hose", "cat"];
  var AT = {"corn": [32, 6, 135, 188], "melon": [206, 27, 188, 167], "pumpkin": [406, 52, 188, 142], "sunflower": [606, 47, 188, 147], "berry": [806, 43, 188, 151], "choc": [1006, 42, 188, 152], "avo": [24, 206, 151, 188], "chips": [207, 206, 186, 188], "can": [406, 229, 188, 165], "hose": [606, 229, 188, 165], "cat": [842, 206, 116, 188], "friends": [1013, 206, 173, 188]};
  var PM = {"cw": 292, "h": 300, "run": 16, "glide": 3};
  var PROPS = {"garden": {"lemon": [0, 0, 200, 250], "olive": [206, 0, 201, 250], "fence": [413, 64, 290, 186], "lavender": [709, 0, 290, 250], "pot": [1005, 0, 177, 250]}, "hills": {"oldolive": [0, 0, 233, 250], "cypress": [239, 0, 60, 250], "wall": [305, 49, 290, 201], "boulder": [601, 0, 246, 250], "grass": [853, 30, 290, 220]}, "sea": {"pine": [0, 0, 257, 250], "cactus": [263, 0, 206, 250], "rock": [475, 0, 255, 250], "whitefence": [736, 13, 290, 237], "agave": [1032, 1, 290, 249]}, "village": {"house": [0, 0, 219, 250], "stonewall": [225, 0, 241, 250], "bougain": [472, 0, 261, 250], "amphora": [739, 0, 164, 250], "cart": [909, 3, 290, 247]}, "xmas": {"xtree": [0, 0, 162, 250], "xpot": [168, 0, 128, 250], "xwall": [302, 0, 242, 250], "wreath": [550, 0, 112, 250], "gifts": [668, 0, 269, 250]}};
  var PH = { lemon: 1250, olive: 1250, fence: 430, lavender: 360, pot: 330, oldolive: 1450, cypress: 1900, wall: 460, boulder: 560, grass: 360, pine: 1700, cactus: 700, rock: 640, whitefence: 430, agave: 480, house: 1500, stonewall: 620, bougain: 900, amphora: 480, cart: 560, xtree: 1500, xpot: 620, xwall: 640, wreath: 700, gifts: 430 };
  var SHEET = {}; Object.keys(PROPS).forEach(function (sh) { Object.keys(PROPS[sh]).forEach(function (n) { SHEET[n] = sh; }); });
  var XL = ["xtree", "xtree", "xtree", "xtree", "xpot", "xpot", "wreath", "gifts", "gifts"];
  var RIV = [[66, 128, 150], [56, 114, 136]];
  var BIOMES = [
    { id: "garden", name: "Lemon garden", props: ["lemon", "lemon", "lemon", "olive", "olive", "fence", "fence", "lavender", "lavender", "pot"], grass: [[112, 174, 64], [100, 160, 56]], road: [[214, 186, 140], [203, 174, 128]], rum: [[255, 255, 255], [205, 45, 45]], face: [[150, 112, 78], [86, 62, 44]], water: RIV },
    { id: "hills", name: "Olive hills", props: ["oldolive", "oldolive", "oldolive", "cypress", "cypress", "cypress", "wall", "wall", "boulder", "grass", "grass"], grass: [[160, 170, 78], [147, 158, 70]], road: [[206, 172, 124], [195, 161, 114]], rum: [[238, 228, 204], [160, 140, 112]], face: [[168, 132, 92], [96, 72, 50]], water: RIV },
    { id: "sea", name: "Seaside cliffs", props: ["pine", "pine", "pine", "cactus", "cactus", "rock", "rock", "whitefence", "whitefence", "agave", "agave"], grass: [[186, 180, 108], [173, 168, 99]], road: [[234, 219, 182], [224, 208, 170]], rum: [[255, 255, 255], [52, 132, 196]], face: [[226, 212, 182], [158, 138, 106]], water: [[32, 118, 178], [26, 104, 162]] },
    { id: "village", name: "Old village", props: ["house", "house", "house", "stonewall", "stonewall", "xwall", "xwall", "bougain", "bougain", "amphora", "cart"], grass: [[138, 164, 76], [126, 152, 68]], road: [[188, 168, 142], [174, 155, 130]], rum: [[242, 234, 216], [205, 45, 45]], face: [[160, 128, 96], [92, 70, 52]], water: RIV }
  ];
  var BLEN = 640, TR = 70;
  var A = location.pathname.replace(/[^\/]*$/, ""), imgs = {};
  function load(n) { if (n in imgs) return; imgs[n] = null; var i = new Image(); i.onload = function () { imgs[n] = i; }; i.src = A + n + ".webp"; }
  ["pava-v4", "items", "friends-v4", "bg-garden", "props-garden", "props-xmas"].forEach(load);
  function lazy() { ["bg-hills", "props-hills", "bg-sea", "props-sea", "bg-village", "props-village"].forEach(load); }
  setTimeout(lazy, 5000);
  function rgb(a) { return "rgb(" + a[0] + "," + a[1] + "," + a[2] + ")"; }
  function mix(a, b, m) { return "rgb(" + Math.round(a[0] + (b[0] - a[0]) * m) + "," + Math.round(a[1] + (b[1] - a[1]) * m) + "," + Math.round(a[2] + (b[2] - a[2]) * m) + ")"; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  var best = 0; try { best = parseInt(localStorage.getItem(KEY) || "0", 10) || 0; } catch (e) {}
  var muted = false; try { muted = localStorage.getItem(MKEY) === "1"; } catch (e) {}
  var st, parts = [], pops = [], seen = {}, tPrev = 0, ft = [], audio = null;

  // ---------- track generator: endless ring of road segments with curves, hills, chasms, streams and drops
  var segs, segBase, GN;
  var SCRIPT = [
    { t: "road", len: 40, c: 0, dy: 0 }, { t: "road", len: 60, c: 2.2, dy: 700 }, { t: "stream" },
    { t: "road", len: 56, c: -2.6, dy: -500 }, { t: "chasm", len: 24 },
    { t: "road", len: 70, c: 3, dy: 1100 }, { t: "drop", len: 44, dy: 2600 }, { t: "road", len: 50, c: -2, dy: 0 }
  ];
  function genReset() { segs = []; segBase = 0; GN = { i: 0, y: 0, b: 0, bEnd: BLEN, next: 30, pend: {}, script: SCRIPT.slice(), since: 0, prevGap: false, chasms: [] }; }
  function seg(i) { if (i < segBase) i = segBase; while (segBase + segs.length <= i) piece(); return segs[i - segBase]; }
  function addAt(i, it) { if (i < GN.i) { var s = segs[i - segBase]; if (s) s.it.push(it); return; } (GN.pend[i] = GN.pend[i] || []).push(it); }
  function push(c, y2, f) {
    f = f || {};
    var i = GN.i++, b = GN.b;
    if (i >= GN.bEnd) { GN.b = b = (b + 1) % 4; GN.bEnd += BLEN; }
    var nb = (b + 1) % 4, m = clamp((i - (GN.bEnd - TR)) / TR, 0, 1), L = Math.floor(i / 3) % 2, B = BIOMES[b], N = BIOMES[nb];
    var s = { i: i, c: c, y1: GN.y, y2: y2, b: m > .5 ? nb : b, gap: !!f.gap, stream: !!f.stream, drop: !!f.drop, noIt: !!f.noIt || !!f.gap || !!f.stream, sp: [], it: GN.pend[i] || [], L: L,
      gc: mix(B.grass[L], N.grass[L], m), rc: mix(B.road[L], N.road[L], m), uc: mix(B.rum[L], N.rum[L], m) };
    delete GN.pend[i];
    if (s.gap) { s.floor = GN.y - 3200; s.cb = s.b; s.wc = rgb(BIOMES[s.b].water[L]); GN.gapFloor = s.floor; GN.gapB = s.b; }
    s.prevGap = GN.prevGap && !s.gap; if (s.prevGap) { s.floor = GN.gapFloor; s.cb = GN.gapB; }
    GN.prevGap = s.gap; GN.y = y2;
    if (!s.gap && !s.stream) {
      if (!f.noIt && i >= GN.next) row(s);
      for (var side = -1; side <= 1; side += 2) if (Math.random() < .27) {
        var bb = Math.random() < m ? nb : b, n = Math.random() < .27 ? pick(XL) : pick(BIOMES[bb].props), mm = PROPS[SHEET[n]][n];
        s.sp.push({ n: n, sh: SHEET[n], off: side * (1.18 + PH[n] * mm[2] / mm[3] / 2 / ROADW + Math.random() * 1.1) });
      }
    }
    segs.push(s);
  }
  function row(s) {
    var i = s.i, t = i / 20, lanes = [-1, 0, 1].sort(function () { return Math.random() - .5; });
    var nBad = Math.random() < Math.min(.85, .35 + t / 90) ? (Math.random() < Math.min(.5, t / 120) ? 2 : 1) : 0;
    for (var j = 0; j < nBad; j++) s.it.push({ lane: lanes[j], k: pick(BAD), h: 0 });
    if (Math.random() < .85) { var k = pick(GOOD); s.it.push({ lane: lanes[nBad], k: k, h: 0 }); addAt(i + 3, { lane: lanes[nBad], k: k, h: 0 }); addAt(i + 6, { lane: lanes[nBad], k: k, h: 0 }); }
    GN.next = i + Math.max(11, Math.round(20 - t * .07));
  }
  function road(len, c, dy, noIt) { var y0 = GN.y; for (var k = 0; k < len; k++) { var u = (k + 1) / len; push(c * 3.2 * Math.sin(Math.PI * u), y0 + dy * (1 - Math.cos(Math.PI * u)) / 2, { noIt: noIt }); } }
  function piece() {
    var p = GN.script.length ? GN.script.shift() : randPiece(), start = GN.i, k;
    if (p.t === "road") road(p.len, p.c, p.dy, p.noIt);
    else if (p.t === "stream") { road(10, 0, 0, 1); for (k = 0; k < 3; k++) push(0, GN.y, { stream: 1 }); road(8, 0, 0, 1); }
    else if (p.t === "chasm") {
      road(30, 0, 0, 1); var g0 = GN.i; GN.chasms.push(g0);
      [.3, .5, .7].forEach(function (f, j) { addAt(g0 + Math.round(p.len * f), { lane: 0, k: j === 1 ? "melon" : "corn", h: 250 - j * 25 }); });
      for (k = 0; k < p.len; k++) push(0, GN.y, { gap: 1 });
      road(14, 0, 0, 1);
    } else if (p.t === "drop") {
      road(12, 0, 0, 1);
      var d0 = GN.i, y0 = GN.y, est = Math.min(9000, 3800 + d0 / 19 * 42);
      for (k = 0; k < p.len; k++) {
        var u = (k + 1) / p.len, yk = y0 - p.dy * (1 - Math.cos(Math.PI * u)) / 2;
        if (k >= 8 && k <= 24 && k % 4 === 0) { var tk = k * SEGL / est, ay = y0 + 100 - 200 * Math.max(0, tk - .24), hh = ay - (y0 - p.dy * (1 - Math.cos(Math.PI * k / p.len)) / 2); if (hh > 40) addAt(GN.i, { lane: 0, k: "corn", h: hh }); }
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

  // ---------- state
  function reset() {
    genReset();
    st = { mode: "ready", lane: 0, x: 0, lean: 0, score: 0, fed: 0, hearts: 3, speed: 0, t: 0, run: 0, pos: 0, py: 0, vy: 0, air: false, glide: false, fall: false, fallT: 0, flaps: 2, flapT: 0, gft: 0, land: 0,
      hold: false, keyHold: false, btnHold: false, ptrHold: false, camRef: 0, pitch: 0, dip: 0, skyX: 0, bgB: 0, bgPrev: 0, bgFade: 0, inv: 0, combo: 0, shake: 0, flash: 0, flashC: "255,60,60",
      ph: 0, dustT: 0, overGap: false, tutDone: false, fr: null, frT: rnd(8, 11), frLast: "rooster", newBest: false, banner: null, prompt: 0, ground: 0, gapUnder: false, hor: HORY, camY: CAMH, camX: 0 };
    parts = []; pops = []; seen = {};
    $("pr-over").hidden = true; hud();
  }
  function mul() { return Math.min(5, 1 + Math.floor(st.combo / 5)); }
  function hud() { $("pr-sc").textContent = st.score; $("pr-best").textContent = best; $("pr-hearts").textContent = "\u2764\uFE0F".repeat(Math.max(0, st.hearts)) + "\uD83E\uDD0D".repeat(Math.max(0, 3 - st.hearts)); }
  function hdrH() { var h = document.querySelector("header.top"); return h && /sticky|fixed/.test(getComputedStyle(h).position) ? h.offsetHeight : 0; }
  function isFull() { return document.fullscreenElement === box || document.webkitFullscreenElement === box || box.classList.contains("pr-full"); }
  function fit() {
    var full = isFull(), wrap = box.parentNode, avail = full ? window.innerWidth : wrap.clientWidth;
    var maxH = full ? window.innerHeight : Math.max(380, window.innerHeight - hdrH() - 16);
    var w = Math.max(220, Math.min(avail, maxH * W / H));
    cv.style.width = w + "px"; frame.style.setProperty("--u", (w / 360).toFixed(3));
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
  function start() { if (st.mode === "ready") { st.mode = "play"; $("pr-start").hidden = true; fit(); focusStage(); lazy(); music(true); } }
  function move(d) { if (st.mode === "ready") { start(); return; } if (st.mode !== "play") return; st.lane = clamp(st.lane + d, -1, 1); }
  function launch(v) { st.air = true; st.vy = v; st.flapT = .3; st.dip = 45; st.gft = 0; burst(pavaX(), PY - 10 - st.pitch, "#d9c096", 6, 1); }
  function jump() {
    if (st.mode === "ready") { start(); return; }
    if (st.mode !== "play" || st.fall) return;
    if (!st.air) launch(1500);
    else if (st.flaps > 0) { st.flaps--; st.vy = Math.max(st.vy, 0) + 720; st.flapT = .35; st.gft = 0; feathers(); }
  }
  function music(on) { if (!MUSIC) return; if (!audio) { audio = new Audio(MUSIC); audio.loop = true; audio.volume = .55; } if (on && !muted) { var p = audio.play(); if (p && p.catch) p.catch(function () {}); } else audio.pause(); }
  function setMute(m) { muted = m; try { localStorage.setItem(MKEY, m ? "1" : "0"); } catch (e) {} var b = $("pr-mute"); b.textContent = m ? "\uD83D\uDD07" : "\uD83D\uDD0A"; b.setAttribute("aria-pressed", m ? "true" : "false"); b.setAttribute("aria-label", m ? "Unmute music" : "Mute music"); music(st && st.mode === "play"); }
  function pavaX() { return W / 2 + (st.x * LX * ROADW - st.camX) * KX / CAMH; }
  function pavaY() { return st.hor + (st.camY - st.py) * KY / CAMH; }
  function burst(x, y, c, n, calm) { for (var i = 0; i < n && parts.length < 180; i++) { var a = Math.random() * 6.28, v = (calm ? 40 : 90) + Math.random() * (calm ? 80 : 260); parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (calm ? 10 : 90), life: 1, c: c, r: calm ? 6 : 4 + Math.random() * 4, g: calm ? 0 : 520 }); } }
  function feathers() { var x = pavaX(), y = pavaY() - 150; for (var i = 0; i < 6; i++) parts.push({ x: x + rnd(-70, 70), y: y + rnd(-20, 20), vx: rnd(-90, 90), vy: rnd(-40, 60), life: 1.2, c: i % 2 ? "#8c7a62" : "#cf2b2b", r: 5, g: 60 }); }
  function pop(t, c, size, y) { pops.push({ t: t, x: pavaX(), y: y || pavaY() - 300, life: 1.1, c: c || "#ffd84e", s: size || 46 }); }
  function eat(it) {
    st.fed++; st.combo++; var m = mul(), pts = 10 * m; st.score += pts; seen[it.k] = 1;
    var x = pavaX(), y = pavaY() - 150;
    burst(x, y, "#ffd84e", 12); burst(x, y, it.k === "melon" ? "#ff5d73" : it.k === "berry" ? "#5b6cff" : "#fff3a8", 6);
    pop("+" + pts + (m > 1 ? "  x" + m : ""), "#ffd84e");
    if (st.combo % 5 === 0 && st.combo <= 20) { pops.push({ t: "Combo x" + m + "!", x: W / 2, y: 250, life: 1.4, c: "#ffffff", s: 40 }); }
    if (st.fed % 15 === 0) st.banner = { t: pick(["Go Pava!", "Yum!", "Merry Christmas, Pava!"]), life: 1.8 };
    if (navigator.vibrate) try { navigator.vibrate(8); } catch (e) {}
    hud();
  }
  function hurt(t) {
    if (st.inv > 0 || st.god || st.mode !== "play") return;
    st.hearts--; st.inv = 1.3; st.flash = 1; st.flashC = "255,60,60"; st.shake = 14; st.combo = 0;
    burst(pavaX(), pavaY() - 150, "#ff5a5a", 18); pop(t, "#ff5a5a");
    if (navigator.vibrate) try { navigator.vibrate(60); } catch (e) {}
    hud(); if (st.hearts <= 0) gameOver();
  }
  function collide(s, it) {
    if (it.dead) return; var K = KINDS[it.k];
    if (Math.abs(st.x - it.lane) > .45) { if (!it.h) seen[it.k] = 1; return; }
    var rel = st.py - (s.y1 + it.h);
    if (K.good) { if (Math.abs(rel) > 170) return; it.dead = 1; eat(it); return; }
    it.dead = 1; seen[it.k] = 1;
    if (K.low && rel > 80) { pop("Hop!", "#bdf7ff", 40); st.score += 5; hud(); return; }
    if (!K.low && rel > 210) { pop("Over!", "#bdf7ff", 40); st.score += 5; hud(); return; }
    hurt(K.bad ? "Yuck!" : "Ouch!");
  }
  function startFall() { st.fall = true; st.air = true; st.fallT = 0; st.vy = Math.min(st.vy, 0); st.combo = 0; pop("Whoa!", "#ffffff", 44); }
  function land(g) {
    st.py = g; st.air = false; st.glide = false; st.vy = 0; st.land = .22; st.flaps = 2; st.dip = -30;
    burst(pavaX(), pavaY() - 4, "#d9c096", 9, 1);
    if (st.overGap) { st.overGap = false; st.tutDone = true; var p = 100 * mul(); st.score += p; st.flash = .8; st.flashC = "255,255,255"; pops.push({ t: "Cliff jump! +" + p, x: W / 2, y: 300, life: 1.6, c: "#ffd84e", s: 48 }); burst(pavaX(), pavaY() - 120, "#ffd84e", 20); hud(); }
  }
  function spawnFriend() {
    var pi = Math.floor((st.pos + PZ) / SEGL), far = pi + 60, i;
    for (i = pi; i <= far + 2; i++) { var s = seg(i); if (s.noIt) { st.frT = 2; return false; } }
    var lane = pick([-1, 0, 1]);
    for (i = far - 25; i <= far; i++) { var q = seg(i); q.it = q.it.filter(function (it) { return it.lane !== lane; }); }
    st.frLast = st.frLast === "hen" ? "rooster" : "hen";
    st.fr = { k: st.frLast, lane: lane, z: far * SEGL, got: false, hopT: -1, side: 0 };
    st.frT = rnd(14, 22); return true;
  }
  function updFriend(dt, pz) {
    var f = st.fr; if (!f) return;
    var prev = f.z; f.z -= 1500 * dt;
    if (!f.got && prev > pz && f.z <= pz) {
      f.got = true;
      if (Math.abs(st.x - f.lane) < .55 && !st.air) {
        st.fed += 5; var p = 50 * mul(); st.score += p; f.hopT = 0; f.side = f.lane > 0 ? 1 : f.lane < 0 ? -1 : (Math.random() < .5 ? -1 : 1);
        pop("+" + p + " \u2665", "#ff7aa8");
        pops.push({ t: pick(["Cluck!", "Hi Pava!", "Merry Christmas!"]), x: pavaX() + f.side * 90, y: pavaY() - 230, life: 1.3, c: "#fff", s: 30, bub: 1 });
        for (var i = 0; i < 9; i++) parts.push({ x: pavaX() + rnd(-40, 40), y: pavaY() - 150, vx: rnd(-60, 60), vy: rnd(-180, -60), life: 1.1, c: "#ff7aa8", r: 7, g: 0 });
        hud();
      }
    }
    if (f.hopT >= 0) f.hopT = Math.min(1, f.hopT + dt * 2.4);
    if (f.z < st.pos + 150) st.fr = null;
  }
  function gameOver() {
    st.mode = "over"; music(false);
    if (st.score > best) { best = st.score; st.newBest = st.score > 0; try { localStorage.setItem(KEY, String(best)); } catch (e) {} }
    hud();
    $("pr-score").textContent = st.score; $("pr-fed2").textContent = st.fed; $("pr-best2").textContent = best;
    $("pr-newbest").hidden = !st.newBest;
    var keys = Object.keys(seen).filter(function (k) { return KINDS[k] && KINDS[k].fact; });
    if (!keys.length) keys = ["corn"];
    var K = KINDS[pick(keys)];
    $("pr-fact").textContent = K.fact; var a = $("pr-factlink"); a.href = K.url; a.textContent = K.link + " \u2192";
    $("pr-copied").hidden = true;
    setTimeout(function () { $("pr-over").hidden = false; focusStage(); $("pr-again").focus({ preventScroll: true }); }, 700);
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

  // ---------- update
  function update(dt) {
    st.run += dt;
    st.x += (st.lane - st.x) * Math.min(1, dt * 11);
    st.lean += (clamp((st.lane - st.x) * .35, -.3, .3) - st.lean) * Math.min(1, dt * 14);
    st.hold = st.keyHold || st.btnHold || st.ptrHold;
    if (st.land > 0) st.land -= dt; if (st.flapT > 0) st.flapT -= dt; if (st.inv > 0) st.inv -= dt;
    if (st.shake > 0) st.shake = Math.max(0, st.shake - dt * 40); if (st.flash > 0) st.flash -= dt * 2.5;
    if (st.mode === "play") { st.t += dt; st.speed = Math.min(9000, 3800 + st.t * 42); }
    else if (st.mode === "ready") st.speed = 1500; else st.speed = Math.max(0, st.speed - 9000 * dt);
    var oldPz = st.pos + PZ; st.pos += st.speed * dt;
    if (st.mode === "ready" && st.pos > 26 * SEGL) st.pos -= 18 * SEGL;
    var pz = st.pos + PZ, pi = Math.floor(pz / SEGL), ps = seg(pi), u = (pz % SEGL) / SEGL, g = ps.y1 + (ps.y2 - ps.y1) * u;
    st.ground = g; st.gapUnder = ps.gap;
    st.ph += dt * (st.mode === "over" ? 0 : st.mode === "ready" ? 22 : 14 + st.speed / 320);
    if (st.mode === "play") {
      for (var ii = Math.floor(oldPz / SEGL) + 1; ii <= pi; ii++) { var cs = seg(ii); for (var j = 0; j < cs.it.length; j++) collide(cs, cs.it[j]); if (cs.stream && !st.fall && st.py - cs.y1 < 60 && st.inv <= 0) { burst(pavaX(), pavaY() - 20, "#7fd0ff", 16); hurt("Splash!"); } }
    }
    if (st.fall) {
      st.vy -= GRAV * dt; st.py += st.vy * dt; st.fallT += dt;
      if (st.fallT > .95 && st.mode === "play") {
        if (!st.god) st.hearts--; st.flash = 1; st.flashC = "255,60,60"; st.shake = 10; hud();
        if (st.hearts <= 0) { gameOver(); }
        else {
          var k = pi; while (seg(k).gap) k++; k += 2;
          st.pos = k * SEGL - PZ; st.py = st.ground = seg(k).y1; st.camRef = st.py; st.fall = st.air = st.overGap = false; st.vy = 0; st.inv = 1.6; st.flaps = 2; st.pitch = 0;
          pop("Try again!", "#ffffff", 40);
        }
      }
    } else if (st.air) {
      st.vy -= GRAV * dt; st.glide = st.vy < 0;
      if (st.glide) { st.vy = Math.max(st.vy, st.hold ? -95 : -210); st.gft += dt; if (st.gft > 1) { st.gft = 0; st.flapT = .35; } }
      st.py += st.vy * dt; if (ps.gap) st.overGap = true;
      if (st.py <= g) { if (ps.gap) { if (st.py < g - 40) startFall(); } else land(g); }
    } else if (st.mode === "play") {
      if (!st.tutDone && (seg(pi + 1).gap || seg(pi + 2).gap)) { st.tutDone = true; launch(1500); pop("Jump!", "#ffffff", 50); }
      else if (ps.gap) startFall();
      else { st.py = g; if (ps.drop && !ps.used) { ps.used = 1; launch(950); pop("Glide!", "#bdf7ff", 48); } }
    } else st.py = g;
    // camera: follows Pava with lag, dips on take-off and landing, pitches down over chasms to show the depth
    var tgt = st.fall ? g : st.air ? Math.max(g, st.py - 230) : g;
    st.camRef += (tgt - st.camRef) * Math.min(1, dt * (st.air ? 5 : 12));
    st.dip *= Math.exp(-dt * 6);
    var near = false; for (var q = 1; q <= 12 && !near; q++) if (seg(pi + q).gap) near = true;
    var pt = (st.air && (ps.gap || near)) || st.fall ? 130 : near ? 70 : st.air ? Math.min(80, Math.max(0, st.py - g) * .2) : 0;
    st.pitch += (pt - st.pitch) * Math.min(1, dt * 3);
    st.prompt = 0;
    if (st.mode === "play" && !st.air) { var la = Math.ceil(st.speed * 1.1 / SEGL); for (q = 1; q <= la; q++) { var sq = seg(pi + q); if (sq.gap || sq.stream) { st.prompt = 1; break; } } }
    st.skyX += ps.c * st.speed * dt * .004;
    if (ps.b !== st.bgB) { st.bgPrev = st.bgB; st.bgB = ps.b; st.bgFade = 1; if (st.mode === "play") st.banner = { t: BIOMES[ps.b].name, life: 2.4 }; }
    if (st.bgFade > 0) st.bgFade = Math.max(0, st.bgFade - dt / 2.2);
    if (st.banner) { st.banner.life -= dt; if (st.banner.life <= 0) st.banner = null; }
    if (st.mode === "play") {
      if (!st.fr) { st.frT -= dt; if (st.frT <= 0) spawnFriend(); } else updFriend(dt, pz);
      st.dustT -= dt; if (st.dustT <= 0 && !st.air && parts.length < 170) { st.dustT = .07; parts.push({ x: pavaX() + rnd(-25, 25), y: pavaY() - 4, vx: rnd(-40, 40), vy: rnd(-50, -20), life: .7, c: "#d9c096", r: 7, g: 0, dust: 1 }); }
    } else if (st.fr) updFriend(dt, pz);
    var keep = Math.floor(st.pos / SEGL) - 5; if (keep - segBase > 400) { segs.splice(0, keep - segBase); segBase = keep; }
    for (var n = 0; n < parts.length; n++) { var p = parts[n]; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.life -= dt * (p.dust ? 1.6 : 1.3); }
    parts = parts.filter(function (p) { return p.life > 0; });
    for (n = 0; n < pops.length; n++) pops[n].life -= dt; pops = pops.filter(function (p) { return p.life > 0; });
  }

  // ---------- render
  function quad(x1, y1, w1, x2, y2, w2, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x1 - w1, y1); ctx.lineTo(x2 - w2, y2); ctx.lineTo(x2 + w2, y2); ctx.lineTo(x1 + w1, y1); ctx.closePath(); ctx.fill(); }
  // background: sky + horizon band of the biome panorama, pre-scaled once into a mirrored tile so each frame is a plain blit
  var BGH = 980, BGW = BGH * 16 / 9, BAND = BGH * .52 + 90, bgc = {};
  function bgTile(b) {
    var id = BIOMES[b].id, im = imgs["bg-" + id]; if (!im) return null;
    if (bgc[id]) return bgc[id];
    var keys = Object.keys(bgc); if (keys.length >= 2) delete bgc[keys[0]];
    var c = document.createElement("canvas"), w = Math.round(BGW * SC); c.width = w * 2; c.height = Math.round(BAND * SC);
    var x = c.getContext("2d"), sh = im.height * BAND / BGH;
    x.drawImage(im, 0, 0, im.width, sh, 0, 0, w, c.height); x.save(); x.translate(w * 2, 0); x.scale(-1, 1); x.drawImage(im, 0, 0, im.width, sh, 0, 0, w, c.height); x.restore();
    return (bgc[id] = c);
  }
  function bgLayer(b, a, ox, oy) {
    var c = bgTile(b); if (!c || a <= 0) return;
    var tw = c.width, top = Math.round((st.hor - BGH * .52 + st.pitch * .3) * SC + oy), off = Math.round((((st.skyX * SC) % tw) + tw) % tw);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = a;
    var dw = cv.width, x0 = off, w1 = Math.min(dw, tw - x0);
    ctx.drawImage(c, x0, 0, w1, c.height, Math.round(ox), top, w1, c.height);
    if (w1 < dw) ctx.drawImage(c, 0, 0, dw - w1, c.height, Math.round(ox) + w1, top, dw - w1, c.height);
    ctx.restore();
  }
  function face(s, top, vis, full) {
    var B = BIOMES[s.cb], h = Math.max(1, full - top), gr = ctx.createLinearGradient(0, top, 0, top + h);
    gr.addColorStop(0, rgb(B.face[0])); gr.addColorStop(.38, rgb(B.face[1])); gr.addColorStop(.7, s.cb === 2 ? "#5d97b4" : "#7a8f96"); gr.addColorStop(.9, s.cb === 2 ? "#1d6a9c" : "#3a5a62"); gr.addColorStop(1, rgb(B.water[1]));
    ctx.fillStyle = gr; ctx.fillRect(0, top, W, vis - top + 1);
    ctx.fillStyle = "rgba(0,0,0,.13)"; for (var k = 1; k < 7; k++) { var yy = top + h * k * .11 * (1 + k * .08); if (yy < vis) ctx.fillRect(0, yy, W, Math.max(1, h * .012)); }
    ctx.fillStyle = "rgba(255,255,255,.18)"; for (k = 0; k < 9; k++) { var xx = ((k * 97 + s.i * 13) % W); ctx.fillRect(xx, top, Math.max(1, h * .006), Math.min(vis - top, h * (.2 + (k % 3) * .12))); }
    ctx.fillStyle = s.gc; ctx.fillRect(0, top - Math.max(1, h * .015), W, Math.max(2, h * .03));
  }
  function render() {
    var pos = st.pos, bi = Math.floor(pos / SEGL), base = seg(bi), pct = (pos % SEGL) / SEGL;
    var hor = HORY - st.pitch, camY = st.camRef + CAMH - st.dip, camX = st.x * LX * ROADW * .55;
    st.hor = hor; st.camY = camY; st.camX = camX;
    ctx.fillStyle = "#7fae55"; ctx.fillRect(0, 0, W, H);
    var ox = st.ox || 0, oy = st.oy || 0; if (st.bgFade > 0) { bgLayer(st.bgPrev, 1, ox, oy); bgLayer(st.bgB, 1 - st.bgFade, ox, oy); } else bgLayer(st.bgB, 1, ox, oy);
    for (var q = 0; q < 8; q++) { var sq = seg(bi + q); if (sq.gap) { var AB = BIOMES[sq.cb], ag = ctx.createLinearGradient(0, hor, 0, H); ag.addColorStop(0, rgb(AB.face[1])); ag.addColorStop(.45, sq.cb === 2 ? "#3d8fb5" : "#6b8796"); ag.addColorStop(1, sq.cb === 2 ? "#135a8c" : "#2c4a52"); ctx.fillStyle = ag; ctx.fillRect(0, hor, W, H - hor); break; } }
    var maxy = H, x = 0, dx = -base.c * pct, n, s;
    for (n = 0; n < DRAW; n++) {
      s = seg(bi + n); s.vis = false;
      var z1 = s.i * SEGL - pos, z2 = z1 + SEGL;
      if (z1 < 20) { x += dx; dx += s.c; continue; }
      var s1 = DEPTH / z1, s2 = DEPTH / z2;
      var X1 = W / 2 + s1 * (x - camX) * KX, X2 = W / 2 + s2 * (x + dx - camX) * KX;
      var Y1 = hor + s1 * (camY - s.y1) * KY, Y2 = hor + s2 * (camY - s.y2) * KY, W1 = s1 * ROADW * KX, W2 = s2 * ROADW * KX;
      s.sx = X1; s.sy = Y1; s.ss = s1; s.clip = maxy; s.vis = true;
      x += dx; dx += s.c;
      if (s.gap) {
        var F1 = hor + s1 * (camY - s.floor) * KY, F2 = hor + s2 * (camY - s.floor) * KY;
        if (F2 < maxy) { var fb = Math.min(F1, maxy); ctx.fillStyle = s.wc; ctx.fillRect(0, F2, W, fb - F2 + 1); if (s.L) { ctx.fillStyle = "rgba(255,255,255,.3)"; ctx.fillRect(0, F2, W, Math.max(1, (fb - F2) * .12)); } ctx.fillStyle = "rgba(200,220,230,.18)"; ctx.fillRect(0, F2, W, fb - F2 + 1); maxy = F2; }
        continue;
      }
      if (s.prevGap && Y1 < maxy) { face(s, Y1, maxy, hor + s1 * (camY - s.floor) * KY); maxy = Y1; }
      if (Y2 >= maxy || Y2 >= Y1) continue;
      var yb = Math.min(Y1, maxy);
      if (s.stream) {
        ctx.fillStyle = s.L ? "#4c9fc4" : "#5fb2d4"; ctx.fillRect(0, Y2, W, yb - Y2 + 1);
        ctx.fillStyle = "rgba(255,255,255,.4)"; ctx.fillRect(0, Y2 + (yb - Y2) * (.3 + .2 * Math.sin(st.run * 6 + s.i)), W, Math.max(1, (yb - Y2) * .12));
      } else {
        ctx.fillStyle = s.gc; ctx.fillRect(0, Y2, W, yb - Y2);
        quad(X1, Y1 + .7, W1 * 1.1, X2, Y2, W2 * 1.1, s.uc);
        quad(X1, Y1 + .7, W1, X2, Y2, W2, s.rc);
        if (s.L) { quad(X1 - W1 * .3, Y1, W1 * .022, X2 - W2 * .3, Y2, W2 * .022, "rgba(255,255,255,.5)"); quad(X1 + W1 * .3, Y1, W1 * .022, X2 + W2 * .3, Y2, W2 * .022, "rgba(255,255,255,.5)"); }
      }
      maxy = Y2;
    }
    var hz = ctx.createLinearGradient(0, hor - 30, 0, hor + 90); hz.addColorStop(0, "rgba(232,240,240,0)"); hz.addColorStop(.35, "rgba(232,240,240,.45)"); hz.addColorStop(1, "rgba(232,240,240,0)");
    ctx.fillStyle = hz; ctx.fillRect(0, hor - 30, W, 120);
    var pIdx = Math.floor((pos + PZ) / SEGL), fz = st.fr ? Math.floor(st.fr.z / SEGL) : -1;
    for (n = DRAW - 1; n >= 0; n--) {
      s = seg(bi + n);
      if (s.i === pIdx) drawPava(s.vis ? s : null);
      if (!s.vis) continue;
      var fade = n > DRAW - 30 ? (DRAW - n) / 30 : 1, k;
      for (k = 0; k < s.sp.length; k++) drawProp(s, s.sp[k], fade);
      for (k = 0; k < s.it.length; k++) drawItem(s, s.it[k], fade);
      if (s.i === fz) drawFriend(s);
    }
  }
  function drawProp(s, sp, fade) {
    var im = imgs["props-" + sp.sh]; if (!im) return; var m = PROPS[sp.sh][sp.n];
    var h = PH[sp.n] * s.ss * KX, w = h * m[2] / m[3], x = s.sx + sp.off * ROADW * s.ss * KX, top = s.sy - h;
    if (h < 5 || x + w / 2 < 0 || x - w / 2 > W || top >= s.clip) return;
    var vis = Math.min(1, (s.clip - top) / h);
    ctx.globalAlpha = fade; ctx.drawImage(im, m[0], m[1], m[2], m[3] * vis, x - w / 2, top, w, h * vis); ctx.globalAlpha = 1;
  }
  function drawItem(s, it, fade) {
    if (it.dead) return; var im = imgs.items; if (!im) return; var m = AT[it.k];
    var pw = s.ss * KX * 2.4, w = m[2] * pw, h = m[3] * pw, x = s.sx + it.lane * LX * ROADW * s.ss * KX, y = s.sy - it.h * s.ss * KY;
    if (it.h) y += Math.sin(st.run * 4 + s.i) * 8 * pw;
    if (w < 2 || y - h >= s.clip) return;
    ctx.globalAlpha = fade;
    if (!it.h) { ctx.fillStyle = "rgba(0,0,0,.2)"; ctx.beginPath(); ctx.ellipse(x, y, w * .42, Math.max(1.5, h * .07), 0, 0, 6.283); ctx.fill(); }
    else { ctx.fillStyle = "rgba(255,240,150,.35)"; ctx.beginPath(); ctx.arc(x, y - h / 2, w * .62, 0, 6.283); ctx.fill(); }
    var vis = Math.min(1, (s.clip - (y - h)) / h);
    ctx.drawImage(im, m[0], m[1], m[2], m[3] * vis, x - w / 2, y - h, w, h * vis); ctx.globalAlpha = 1;
  }
  function drawFriend(s) {
    var f = st.fr, im = imgs["friends-v4"]; if (!f || !im) return;
    var ease = f.hopT < 0 ? 0 : 1 - Math.pow(1 - f.hopT, 2), lane = f.lane + f.side * ease * 1.15, sc = s.ss * KX * 540 / 250;
    var x = s.sx + lane * LX * ROADW * s.ss * KX, hop = Math.abs(Math.sin(st.run * 9)) * 30 * sc + (f.hopT >= 0 ? Math.sin(f.hopT * Math.PI) * 160 * sc : 0), y = s.sy - hop;
    var cell = (f.k === "rooster" ? 3 : 0) + (Math.floor(st.run * 9) % 2), cx = (cell % 3) * 250, cy = Math.floor(cell / 3) * 250;
    if (y - 250 * sc >= s.clip) return;
    ctx.fillStyle = "rgba(0,0,0,.2)"; ctx.beginPath(); ctx.ellipse(x, s.sy, 70 * sc, Math.max(2, 12 * sc), 0, 0, 6.283); ctx.fill();
    ctx.save(); ctx.translate(x, y); if (f.k === "rooster") ctx.rotate(Math.sin(st.run * 9) * .08); if (f.hopT >= 0 && f.side > 0) ctx.scale(-1, 1);
    ctx.drawImage(im, cx, cy, 250, 250, -125 * sc, -250 * sc, 250 * sc, 250 * sc); ctx.restore();
  }
  function drawPava(s) {
    var im = imgs["pava-v4"], cw = PM.cw, ch = PM.h, K = .92, x = pavaX(), y = pavaY(), gy = st.hor + (st.camY - st.ground) * KY / CAMH;
    if (!st.gapUnder && !st.fall) { var alt = Math.max(0, st.py - st.ground), sa = Math.max(.3, 1 - alt / 500); ctx.fillStyle = "rgba(0,0,0," + (.25 * sa) + ")"; ctx.beginPath(); ctx.ellipse(x, gy + 3, 62 * sa + 4, 13 * sa + 2, 0, 0, 6.283); ctx.fill(); }
    if (st.inv > 0 && !st.fall && Math.floor(st.inv * 12) % 2) return;
    var f = st.air ? (st.flapT > 0 ? (st.flapT > .17 ? 16 : 18) : (st.vy > 250 ? 16 : 17)) : Math.floor(st.ph) % 16;
    var bob = st.air || st.mode === "over" ? 0 : Math.abs(Math.sin(st.ph * Math.PI / 8)) * 5, sx = 1, sy = 1;
    if (st.land > 0) { var q = st.land / .22; sx = 1 + .12 * q; sy = 1 - .15 * q; }
    ctx.save();
    if (st.fall && s) { ctx.beginPath(); ctx.rect(0, 0, W, s.clip); ctx.clip(); }
    ctx.translate(x, y - bob); ctx.rotate(st.lean + (st.glide ? Math.sin(st.run * 3) * .05 : 0)); ctx.scale(sx, sy);
    if (im) ctx.drawImage(im, f * cw, 0, cw, ch, -cw * K / 2, -ch * K, cw * K, ch * K); else { ctx.fillStyle = "#8a8172"; ctx.fillRect(-40, -200, 80, 200); }
    ctx.restore();
  }
  function txt(t, x, y, size, color, stroke) { ctx.font = "800 " + size + "px Oxanium, Outfit, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; if (stroke !== false) { ctx.lineWidth = Math.max(3, size * .14); ctx.strokeStyle = "rgba(20,30,10,.55)"; ctx.strokeText(t, x, y); } ctx.fillStyle = color; ctx.fillText(t, x, y); }
  function rr(x, y, w, h, r, c) { ctx.fillStyle = c; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); ctx.fill(); }
  function heart(x, y, on) { ctx.fillStyle = on ? "#ff4d6d" : "rgba(255,255,255,.35)"; ctx.beginPath(); ctx.moveTo(x, y + 12); ctx.bezierCurveTo(x - 20, y - 2, x - 10, y - 18, x, y - 7); ctx.bezierCurveTo(x + 10, y - 18, x + 20, y - 2, x, y + 12); ctx.fill(); }
  function speedLines() {
    if (st.mode !== "play" || st.speed < 6000) return;
    ctx.strokeStyle = "rgba(255,255,255," + Math.min(.5, (st.speed - 6000) / 3000 * .5).toFixed(3) + ")"; ctx.lineWidth = 3; ctx.beginPath();
    for (var i = 0; i < 12; i++) { var a = Math.random() * 6.283, r0 = 330 + Math.random() * 220, len = 70 + Math.random() * 120, cx = W / 2, cy = st.hor + 120; ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 1.3); ctx.lineTo(cx + Math.cos(a) * (r0 + len), cy + Math.sin(a) * (r0 + len) * 1.3); }
    ctx.stroke();
  }
  function draw() {
    var ox = 0, oy = 0; if (st.shake > 0) { ox = (Math.random() - .5) * st.shake * 2; oy = (Math.random() - .5) * st.shake * 2; }
    ctx.setTransform(SC, 0, 0, SC, ox * SC, oy * SC); st.ox = ox * SC; st.oy = oy * SC;
    render(); speedLines();
    for (var i = 0; i < parts.length; i++) { var p = parts[i]; ctx.globalAlpha = Math.max(0, p.life * (p.dust ? .5 : 1)); ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill(); }
    ctx.globalAlpha = 1;
    for (i = 0; i < pops.length; i++) { var o = pops[i]; ctx.globalAlpha = clamp(o.life * 1.5, 0, 1); if (o.bub) { ctx.font = "800 26px Oxanium, Outfit, sans-serif"; var bw = ctx.measureText(o.t).width + 28; rr(o.x - bw / 2, o.y - 22, bw, 42, 16, "#fff"); txt(o.t, o.x, o.y, 26, "#2b6b2b", false); } else txt(o.t, o.x, o.y - (1.1 - o.life) * 70, o.s, o.c); }
    ctx.globalAlpha = 1;
    if (st.prompt && Math.floor(st.run * 6) % 2) txt("JUMP!", pavaX(), pavaY() - 340, 62, "#ffffff");
    if (st.banner) { ctx.globalAlpha = clamp(st.banner.life, 0, 1); txt(st.banner.t, W / 2, 180, 50, "#ffe680"); ctx.globalAlpha = 1; }
    if (st.mode !== "ready") {
      rr(12, 12, 150, 48, 24, "rgba(0,0,0,.32)"); for (var hh = 0; hh < 3; hh++) heart(42 + hh * 40, 37, hh < st.hearts);
      rr(W - 196, 12, 184, 48, 24, "rgba(0,0,0,.32)"); txt(String(st.score), W - 104, 37, 32, "#fff", false);
      var m = mul(), pr = m >= 5 ? 1 : (st.combo % 5) / 5;
      rr(W - 196, 66, 184, 30, 15, "rgba(0,0,0,.32)"); if (pr > 0) rr(W - 192, 70, 120 * pr, 22, 11, m >= 5 ? "#ff7aa8" : "#ffd84e");
      txt("x" + m, W - 40, 81, 22, m > 1 ? "#ffe680" : "#ffffff", false);
    }
    if (st.flash > 0) { ctx.fillStyle = "rgba(" + st.flashC + "," + (st.flash * .3).toFixed(3) + ")"; ctx.fillRect(0, 0, W, H); }
  }
  function loop(t) { if (!tPrev) tPrev = t; var raw = t - tPrev, dt = Math.min(0.05, raw / 1000); tPrev = t; ft.push(raw); if (ft.length > 240) ft.shift(); update(dt); draw(); requestAnimationFrame(loop); }

  // ---------- controls: swipe left/right/up, hold to glide, tap a side, arrows / A D / W / Space, on-screen jump and mute buttons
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
  });
  window.addEventListener("keyup", function (e) { if (JK[e.code]) st.keyHold = false; });
  $("pr-go").addEventListener("click", start);
  $("pr-again").addEventListener("click", function () { reset(); start(); });
  $("pr-share").addEventListener("click", share);
  var jb = $("pr-jump");
  jb.addEventListener("pointerdown", function (e) { e.preventDefault(); e.stopPropagation(); st.btnHold = true; jump(); });
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) { jb.addEventListener(ev, function () { st.btnHold = false; }); });
  window.addEventListener("pointerup", function () { st.btnHold = false; });
  $("pr-mute").addEventListener("click", function () { setMute(!muted); });
  $("pr-fs").addEventListener("click", toggleFull);
  document.addEventListener("fullscreenchange", function () { if (!document.fullscreenElement) pseudoFull(false); setTimeout(fit, 60); });
  document.addEventListener("webkitfullscreenchange", function () { setTimeout(fit, 60); });
  document.addEventListener("visibilitychange", function () { if (document.hidden) music(false); else if (st.mode === "play") music(true); });

  function warp(what) {
    var cur = Math.floor((st.pos + PZ) / SEGL) + 1, found = -1, back = 0;
    for (var i = cur; i < cur + 8000; i++) {
      var s = seg(i), p = seg(i - 1), id = BIOMES[s.b].id;
      if (what === "chasm" && s.gap && !p.gap) { found = i; back = 26; break; }
      if ((what === "seachasm" || what === "villagechasm") && s.gap && !p.gap && what.indexOf(id) === 0) { found = i; back = 26; break; }
      if (what === "drop" && s.drop) { found = i; back = 8; break; }
      if (what === "curve" && Math.abs(s.c) > 2.4) { found = i; back = 8; break; }
      if (what === "hill" && !s.noIt && seg(i + 40).y1 - s.y1 > 800) { var ok = true; for (var j = i; j < i + 40; j++) if (seg(j).noIt) { ok = false; break; } if (ok) { found = i; break; } }
      if (id === what && BIOMES[p.b].id !== what) { found = i + 40; break; }
    }
    if (found < 0) return -1;
    if (back === 0) { for (var tries = 0; tries < 2000; tries++) { var okk = true; for (var j2 = found; j2 < found + 30; j2++) if (seg(j2).gap || seg(j2).stream || seg(j2).drop) { okk = false; break; } if (okk) break; found++; } }
    st.pos = (found - back) * SEGL - PZ; var ps = seg(Math.floor((st.pos + PZ) / SEGL));
    st.py = st.ground = st.camRef = ps.y1; st.air = st.fall = st.overGap = false; st.vy = 0; st.fr = null; st.bgB = st.bgPrev = ps.b; st.bgFade = 0; st.banner = null; st.pitch = 0;
    lazy(); return found;
  }
  window.__pavaRun = {
    get state() { return st; }, move: move, jump: jump, start: start, reset: reset, warp: warp, spawnFriend: spawnFriend, setMute: setMute,
    hold: function (v) { st.keyHold = !!v; },
    spawn: function (lane, k, ahead, h) { var s = seg(Math.floor((st.pos + PZ) / SEGL) + (ahead || 8)); s.it.push({ lane: lane, k: k, h: h || 0 }); return s.i; },
    clearAhead: function (n) { var pi = Math.floor((st.pos + PZ) / SEGL); for (var i = pi; i < pi + (n || 80); i++) seg(i).it = []; st.fr = null; st.frT = 1e6; },
    seg: function (i) { return seg(i); }, chasms: function () { return GN.chasms.slice(); },
    loaded: function () { return Object.keys(imgs).filter(function (k) { return imgs[k]; }); },
    fps: function () { var a = ft.slice(-120); if (!a.length) return 0; var s = a.reduce(function (x, y) { return x + y; }, 0); return { avg: 1000 / (s / a.length), worst: Math.max.apply(null, a) }; }
  };
  fit(); window.addEventListener("resize", fit); window.addEventListener("load", fit); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", fit);
  reset(); setMute(muted); requestAnimationFrame(loop);
})();
