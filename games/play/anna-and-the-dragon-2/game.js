// Anna and the Dragon 2: cinematic 2.5D chapter adventure.
import {
  CHAPTERS, MUTE_KEY, SAVE_KEY, UPGRADES,
  applyChoice, canEnterChapter, chapterById, collectArtifact, collectClue,
  completeRide, defaultSave, grantUpgrade, readSave, writeSave,
} from "./story.mjs";

const BASE = new URL(".", import.meta.url).href;
const $ = (id) => document.getElementById(id);
const stage = $("ad-stage");
const canvas = $("ad-c");
const ctx = canvas.getContext("2d");

const ASSET_LIST = [
  "menu.webp", "anna.webp", "anna-horse.webp", "anna-dragon.webp", "dragon.webp", "horse.webp",
  "anna-portrait.webp",
  "artifact-1.webp", "artifact-2.webp", "artifact-3.webp", "artifact-4.webp",
  "upgrade-1.webp", "upgrade-2.webp", "upgrade-3.webp",
  "ch1-sky.webp", "ch1-mid.webp", "ch1-near.webp",
  "ch2-sky.webp", "ch2-mid.webp", "ch2-near.webp",
  "ch3-sky.webp", "ch3-mid.webp", "ch3-near.webp",
  "ch4-sky.webp", "ch4-mid.webp", "ch4-near.webp",
  "cut-ch1.webp", "cut-ch2.webp", "cut-ch3.webp", "cut-ch4.webp",
];

const imgs = {};
const keys = new Set();
const pointer = { down: false, x: 0, y: 0 };

let save = readSave(localStorage);
let muted = localStorage.getItem(MUTE_KEY) === "1";
let mode = "boot";
let chapter = 1;
let beat = "cutscene";
let cam = 0;
let camTarget = 0;
let playerX = 0.28;
let walkDir = 0;
let cutT = 0;
let toastT = 0;
let toastMsg = "";
let ride = null;
let last = 0;
let audioCtx = null;
let dpr = 1;
let W = 960;
let H = 540;
let running = true;

function chapterAssets(id) {
  return [
    `ch${id}-sky.webp`, `ch${id}-mid.webp`, `ch${id}-near.webp`, `cut-ch${id}.webp`,
    `artifact-${id}.webp`,
  ];
}

function loadImage(name) {
  if (imgs[name]) return Promise.resolve(imgs[name]);
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.decoding = "async";
    im.onload = () => { imgs[name] = im; resolve(im); };
    im.onerror = () => reject(new Error("Missing " + name));
    im.src = BASE + name;
  });
}

async function loadAll(list, onProgress) {
  let done = 0;
  for (const name of list) {
    await loadImage(name);
    done++;
    if (onProgress) onProgress(done / list.length);
  }
}

function persist() {
  save.chapter = chapter;
  save.beat = beat;
  save = writeSave(localStorage, save);
}

function toast(msg, t = 2.2) {
  toastMsg = msg;
  toastT = t;
  const el = $("ad-toast");
  el.textContent = msg;
  el.classList.add("on");
}

function clearToast() {
  toastT = 0;
  $("ad-toast").classList.remove("on");
}

function beep(freq, dur = 0.12, type = "sine", gain = 0.04) {
  if (muted) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.value = gain;
    o.connect(g); g.connect(audioCtx.destination);
    o.start();
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    o.stop(audioCtx.currentTime + dur);
  } catch {}
}

function resize() {
  const rect = stage.getBoundingClientRect();
  dpr = Math.min(2, window.devicePixelRatio || 1);
  W = Math.max(320, Math.floor(rect.width));
  H = Math.max(180, Math.floor(rect.height));
  canvas.width = Math.floor(W * dpr);
  canvas.height = Math.floor(H * dpr);
  canvas.style.width = W + "px";
  canvas.style.height = H + "px";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const u = Math.max(0.72, Math.min(1.15, W / 920));
  stage.style.setProperty("--u", String(u));
}

function drawCover(im, ox, oy, scale, alpha = 1) {
  if (!im) return;
  const s = Math.max(W / im.width, H / im.height) * scale;
  const dw = im.width * s;
  const dh = im.height * s;
  ctx.globalAlpha = alpha;
  ctx.drawImage(im, (W - dw) / 2 + ox, (H - dh) / 2 + oy, dw, dh);
  ctx.globalAlpha = 1;
}

function drawSprite(im, x, y, h, flip = false) {
  if (!im) return;
  const w = h * (im.width / im.height);
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(im, -w / 2, -h, w, h);
  ctx.restore();
}

function drawScene(id, camX, t, flying) {
  const sky = imgs[`ch${id}-sky.webp`];
  const mid = imgs[`ch${id}-mid.webp`];
  const near = imgs[`ch${id}-near.webp`];
  drawCover(sky, -camX * 18, Math.sin(t * 0.15) * 4, 1.08);
  drawCover(mid, -camX * 46, 8, 1.12);
  drawCover(near, -camX * 86, H * 0.16, 1.18, 1);
  const g = ctx.createLinearGradient(0, H * 0.52, 0, H * 0.7);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, "rgba(20,12,6,.18)");
  ctx.fillStyle = g;
  ctx.fillRect(0, H * 0.52, W, H * 0.2);
  if (flying) {
    ctx.fillStyle = "rgba(255,255,255,.08)";
    for (let i = 0; i < 8; i++) {
      const x = ((i * 140 + t * 40) % (W + 80)) - 40;
      ctx.fillRect(x, 40 + (i % 3) * 28, 50, 2);
    }
  }
}

function hotspotLayout(ch) {
  return [
    { kind: "clue", id: ch.clues[0].id, x: 0.22, label: ch.clues[0].name },
    { kind: "artifact", id: "artifact", x: 0.52, label: ch.artifact },
    { kind: "clue", id: ch.clues[1].id, x: 0.8, label: ch.clues[1].name },
  ];
}

function foundClues(ch) {
  return new Set(save.clues[ch.id] || []);
}

function showCard(id, on) {
  const el = $(id);
  if (el) el.hidden = !on;
}

function hideAllCards() {
  ["ad-menu", "ad-chapters", "ad-pause", "ad-choice", "ad-upgrade", "ad-finale", "ad-ridefail"].forEach((id) => showCard(id, false));
  $("ad-cut").hidden = true;
  $("ad-dialog").hidden = true;
}

function setPlaying(on) {
  stage.classList.toggle("ad-playing", on);
}

function openMenu() {
  mode = "menu";
  hideAllCards();
  showCard("ad-menu", true);
  setPlaying(false);
  $("ad-continue").hidden = !(save.unlocked > 1 || save.artifacts.length || save.beat !== "cutscene" || save.chapter > 1);
}

function openChapters() {
  mode = "chapters";
  hideAllCards();
  showCard("ad-chapters", true);
  const grid = $("ad-chgrid");
  grid.innerHTML = CHAPTERS.map((ch) => {
    const open = canEnterChapter(save, ch.id);
    const done = save.artifacts.includes(ch.id) && (ch.id === 4 ? save.completed : save.unlocked > ch.id);
    return `<button class="ad-ch" type="button" data-ch="${ch.id}" ${open ? "" : "disabled"}>
      <b>${ch.id}</b><span>${ch.name}</span><small>${open ? (done ? "Visited" : "Open") : "Locked"}</small>
    </button>`;
  }).join("");
}

async function startChapter(id, fromBeat) {
  if (!canEnterChapter(save, id) && id !== 1) {
    toast("That land is still sealed");
    return;
  }
  chapter = id;
  $("ad-loading").hidden = false;
  await loadAll(["anna.webp", "anna-horse.webp", "anna-dragon.webp", "dragon.webp", "horse.webp", "anna-portrait.webp", ...chapterAssets(id)]);
  $("ad-loading").hidden = true;
  hideAllCards();
  setPlaying(true);
  cam = 0; camTarget = 0; playerX = 0.28; walkDir = 0;
  const resume = fromBeat || (save.chapter === id ? save.beat : "cutscene");
  if (resume === "choice" && save.artifacts.includes(id)) enterChoice();
  else if (resume === "ride") enterRide();
  else if (resume === "upgrade") enterUpgrade();
  else if (resume === "finale" || (id === 4 && save.completed)) enterFinale();
  else if (resume === "explore") enterExplore();
  else enterCutscene();
}

function enterCutscene() {
  mode = "cutscene";
  beat = "cutscene";
  cutT = 0;
  persist();
  $("ad-cut").hidden = false;
  $("ad-cutimg").src = BASE + `cut-ch${chapter}.webp`;
  $("ad-cutcap").textContent = chapterById(chapter).cutscene[0];
}

function enterExplore() {
  mode = "explore";
  beat = "explore";
  persist();
  hideAllCards();
  setPlaying(true);
  toast(chapterById(chapter).artifactHint, 2.8);
}

function enterChoice() {
  mode = "choice";
  beat = "choice";
  persist();
  clearToast();
  const ch = chapterById(chapter);
  $("ad-choice-prompt").textContent = ch.choice.prompt;
  $("ad-choice-a").textContent = ch.choice.options[0].label;
  $("ad-choice-b").textContent = ch.choice.options[1].label;
  $("ad-choice-a").dataset.opt = ch.choice.options[0].id;
  $("ad-choice-b").dataset.opt = ch.choice.options[1].id;
  showCard("ad-choice", true);
}

function enterRide() {
  mode = "ride";
  beat = "ride";
  persist();
  hideAllCards();
  const ch = chapterById(chapter);
  const flying = ch.ride === "dragon";
  ride = {
    flying,
    t: 0,
    dist: 0,
    y: flying ? 0.5 : 0.78,
    vy: 0,
    hearts: 3,
    got: 0,
    need: 8,
    items: [],
    spawn: 0,
    inv: 0,
    goal: 28,
  };
  toast(ch.rideGoal, 2.6);
}

function enterUpgrade() {
  mode = "upgrade";
  beat = "upgrade";
  persist();
  clearToast();
  const ch = chapterById(chapter);
  const up = UPGRADES[ch.upgrade];
  $("ad-up-img").src = BASE + `upgrade-${ch.id}.webp`;
  $("ad-up-title").textContent = up.name;
  $("ad-up-text").textContent = up.blurb;
  showCard("ad-upgrade", true);
  beep(520, 0.2, "triangle", 0.05);
}

function enterFinale() {
  mode = "finale";
  beat = "finale";
  save = grantUpgrade(save, 4);
  persist();
  clearToast();
  showCard("ad-finale", true);
  beep(660, 0.28, "sine", 0.05);
}

function showDialog(title, text) {
  $("ad-dialog").hidden = false;
  $("ad-dtitle").textContent = title;
  $("ad-dtext").textContent = text;
}

function tryHotspot(ch, spot) {
  if (spot.kind === "clue") {
    save = collectClue(save, ch.id, spot.id);
    persist();
    const clue = ch.clues.find((c) => c.id === spot.id);
    showDialog(clue.name, clue.text);
    beep(440, 0.1);
  } else {
    const have = foundClues(ch);
    if (have.size < 1) {
      toast("Look for a clue first");
      return;
    }
    save = collectArtifact(save, ch.id);
    beat = "choice";
    persist();
    showDialog(ch.artifact, ch.artifactHint + " The artifact is yours.");
    beep(620, 0.16, "triangle");
  }
}

function updateExplore(dt) {
  const left = keys.has("ArrowLeft") || keys.has("a") || keys.has("A") || walkDir < 0;
  const right = keys.has("ArrowRight") || keys.has("d") || keys.has("D") || walkDir > 0;
  if (left) playerX -= dt * 0.28;
  if (right) playerX += dt * 0.28;
  playerX = Math.max(0.08, Math.min(0.92, playerX));
  camTarget = (playerX - 0.5) * 1.4;
  cam += (camTarget - cam) * Math.min(1, dt * 3);
}

function spawnRide() {
  const flying = ride.flying;
  const lane = flying ? 0.22 + Math.random() * 0.56 : 0.62 + Math.random() * 0.2;
  const kind = Math.random() < 0.55 ? "good" : "bad";
  ride.items.push({ kind, x: 1.15, y: kind === "bad" && !flying ? 0.78 : lane, r: kind === "good" ? 0.035 : 0.045 });
}

function updateRide(dt) {
  const ch = chapterById(chapter);
  ride.t += dt;
  ride.dist += dt;
  ride.inv = Math.max(0, ride.inv - dt);
  const up = keys.has("ArrowUp") || keys.has("w") || keys.has("W") || keys.has(" ");
  const down = keys.has("ArrowDown") || keys.has("s") || keys.has("S");
  if (ride.flying) {
    if (up) ride.vy -= dt * 1.8;
    if (down) ride.vy += dt * 1.8;
    ride.vy *= 0.92;
    ride.y += ride.vy * dt;
    ride.y = Math.max(0.18, Math.min(0.82, ride.y));
  } else {
    if (up && ride.y >= 0.77) ride.vy = -0.95;
    ride.vy += dt * 2.4;
    ride.y += ride.vy * dt;
    if (ride.y > 0.78) { ride.y = 0.78; ride.vy = 0; }
  }
  cam = (ride.t * 0.18) % 1;
  ride.spawn -= dt;
  if (ride.spawn <= 0) {
    spawnRide();
    ride.spawn = 0.72 + Math.random() * 0.4;
  }
  const px = 0.22;
  for (const it of ride.items) it.x -= dt * (0.38 + chapter * 0.03);
  ride.items = ride.items.filter((it) => it.x > -0.1);
  for (const it of ride.items) {
    if (it.hit) continue;
    const dy = Math.abs(it.y - ride.y);
    const dx = Math.abs(it.x - px);
    if (dx < 0.07 && dy < (ride.flying ? 0.1 : 0.09)) {
      it.hit = true;
      if (it.kind === "good") {
        ride.got++;
        beep(700, 0.08, "sine", 0.035);
      } else if (ride.inv <= 0) {
        ride.hearts--;
        ride.inv = 1.1;
        beep(140, 0.16, "sawtooth", 0.04);
        if (ride.hearts <= 0) {
          mode = "ridefail";
          showCard("ad-ridefail", true);
          return;
        }
      }
    }
  }
  if (ride.t >= ride.goal && ride.got >= ride.need) {
    save = completeRide(save, chapter);
    beat = save.beat;
    persist();
    if (chapter === 4) enterFinale();
    else enterUpgrade();
  } else if (ride.t >= ride.goal + 8 && ride.got < ride.need) {
    mode = "ridefail";
    showCard("ad-ridefail", true);
  }
}

function drawExplore(t) {
  const ch = chapterById(chapter);
  drawScene(chapter, cam, t, false);
  const bob = Math.sin(t * 6) * 3;
  const x = W * (0.5 + (playerX - 0.5) * 0.72);
  drawSprite(imgs["anna-horse.webp"], x, H * 0.92 + bob, H * 0.42, walkDir < 0);
  drawSprite(imgs["dragon.webp"], W * 0.78 - cam * 30, H * 0.28 + Math.sin(t * 1.4) * 10, H * 0.22);
  const found = foundClues(ch);
  for (const spot of hotspotLayout(ch)) {
    const sx = W * (0.5 + (spot.x - 0.5) * 0.72) - cam * 40;
    const sy = H * 0.62;
    const taken = spot.kind === "artifact" ? save.artifacts.includes(ch.id) : found.has(spot.id);
    ctx.beginPath();
    ctx.fillStyle = taken ? "rgba(180,180,180,.45)" : "rgba(255,214,120,.9)";
    ctx.arc(sx, sy, 11 + Math.sin(t * 4) * 2, 0, Math.PI * 2);
    ctx.fill();
    if (W > 700) {
      ctx.fillStyle = "#fff8e6";
      ctx.font = `700 ${Math.round(12 * (W / 900))}px Outfit, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(taken ? "Found" : spot.label, sx, sy - 18);
    }
  }
}

function drawRide(t) {
  drawScene(chapter, cam, t, ride.flying);
  const sprite = ride.flying ? imgs["anna-dragon.webp"] : imgs["anna-horse.webp"];
  const y = H * ride.y;
  drawSprite(sprite, W * 0.22, y + (ride.flying ? 20 : 40), H * (ride.flying ? 0.34 : 0.38));
  if (save.upgrades.shield && ride.inv > 0) {
    ctx.strokeStyle = "rgba(140,230,255,.8)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(W * 0.22, y - 20, 54, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const it of ride.items) {
    if (it.hit) continue;
    ctx.beginPath();
    ctx.fillStyle = it.kind === "good" ? "#ffe08a" : "#c45a3a";
    ctx.arc(W * it.x, H * it.y - 10, it.kind === "good" ? 10 : 14, 0, Math.PI * 2);
    ctx.fill();
  }
  $("ad-hud-ch").textContent = chapterById(chapter).name;
  $("ad-hud-goal").textContent = `${ride.got}/${ride.need}`;
  $("ad-hearts").textContent = "♥".repeat(Math.max(0, ride.hearts)) + "♡".repeat(Math.max(0, 3 - ride.hearts));
}

function drawCutscene(dt) {
  cutT += dt;
  const im = imgs[`cut-ch${chapter}.webp`];
  const zoom = 1.05 + Math.min(0.12, cutT * 0.012);
  const pan = Math.sin(cutT * 0.18) * 24;
  drawCover(im, pan, -cutT * 2, zoom);
  const lines = chapterById(chapter).cutscene;
  const idx = Math.min(lines.length - 1, Math.floor(cutT / 3.1));
  $("ad-cutcap").textContent = lines[idx];
  if (cutT > lines.length * 3.1 + 0.4) enterExplore();
}

function drawMenu(t) {
  drawCover(imgs["menu.webp"], Math.sin(t * 0.2) * 10, 0, 1.06);
}

function frame(now) {
  if (!running) return;
  const t = now / 1000;
  const dt = Math.min(0.033, last ? (now - last) / 1000 : 0.016);
  last = now;
  ctx.clearRect(0, 0, W, H);
  if (mode === "menu" || mode === "chapters" || mode === "boot") drawMenu(t);
  else if (mode === "cutscene") drawCutscene(dt);
  else if (mode === "explore" || mode === "choice") {
    updateExplore(dt);
    drawExplore(t);
  } else if (mode === "ride") {
    updateRide(dt);
    drawRide(t);
  } else if (mode === "upgrade" || mode === "finale" || mode === "ridefail" || mode === "pause") {
    if (ride && (mode === "ridefail" || mode === "pause")) drawRide(t);
    else drawScene(chapter, cam, t, chapterById(chapter).ride === "dragon");
  }
  if (toastT > 0) {
    toastT -= dt;
    if (toastT <= 0) $("ad-toast").classList.remove("on");
  }
  $("ad-hud").hidden = !(mode === "explore" || mode === "ride");
  $("ad-ctl").hidden = !(mode === "explore" || mode === "ride");
  $("ad-hud-ch").textContent = chapterById(chapter).name;
  if (mode === "explore") {
    $("ad-hud-goal").textContent = save.artifacts.includes(chapter) ? "Artifact found" : "Find the artifact";
    $("ad-hearts").textContent = "";
  }
  requestAnimationFrame(frame);
}

function canvasPoint(ev) {
  const r = canvas.getBoundingClientRect();
  const src = ev.touches ? ev.touches[0] : ev;
  return { x: (src.clientX - r.left) * (W / r.width), y: (src.clientY - r.top) * (H / r.height) };
}

function onTap(ev) {
  if (mode !== "explore") return;
  if (!$("ad-dialog").hidden) return;
  const p = canvasPoint(ev);
  const ch = chapterById(chapter);
  for (const spot of hotspotLayout(ch)) {
    const sx = W * (0.5 + (spot.x - 0.5) * 0.72) - cam * 40;
    const sy = H * 0.62;
    if (Math.hypot(p.x - sx, p.y - sy) < 36) {
      tryHotspot(ch, spot);
      return;
    }
  }
}

function bindHold(id, on, off) {
  const el = $(id);
  const start = (e) => { e.preventDefault(); on(); };
  const end = (e) => { e.preventDefault(); off(); };
  el.addEventListener("pointerdown", start);
  el.addEventListener("pointerup", end);
  el.addEventListener("pointerleave", end);
  el.addEventListener("pointercancel", end);
}

function pauseGame() {
  if (mode !== "explore" && mode !== "ride" && mode !== "cutscene") return;
  stage.dataset.prev = mode;
  mode = "pause";
  showCard("ad-pause", true);
}

function resumeGame() {
  showCard("ad-pause", false);
  mode = stage.dataset.prev || "explore";
}

async function boot() {
  resize();
  window.addEventListener("resize", resize);
  $("ad-loading").hidden = false;
  await loadAll(["menu.webp", "anna-portrait.webp"]);
  $("ad-loading").hidden = true;
  $("ad-mute").setAttribute("aria-pressed", muted ? "true" : "false");
  $("ad-mute").textContent = muted ? "🔇" : "🔊";
  openMenu();
  requestAnimationFrame(frame);

  const params = new URLSearchParams(location.search);
  if (params.get("chapter")) {
    const id = Math.min(4, Math.max(1, Number(params.get("chapter")) || 1));
    save.unlocked = Math.max(save.unlocked, id);
    if (id > 1) {
      if (id >= 2) save.upgrades.wind = true;
      if (id >= 3) save.upgrades.flame = true;
      if (id >= 4) save.upgrades.shield = true;
    }
    await startChapter(id, params.get("beat") || "cutscene");
  }
}

$("ad-play").addEventListener("click", () => startChapter(1, "cutscene"));
$("ad-continue").addEventListener("click", () => startChapter(save.chapter || 1, save.beat));
$("ad-chbtn").addEventListener("click", openChapters);
$("ad-chback").addEventListener("click", openMenu);
$("ad-chgrid").addEventListener("click", (e) => {
  const btn = e.target.closest("[data-ch]");
  if (btn) startChapter(Number(btn.dataset.ch));
});
$("ad-skip").addEventListener("click", enterExplore);
$("ad-dok").addEventListener("click", () => {
  $("ad-dialog").hidden = true;
  if (save.artifacts.includes(chapter) && (beat === "choice" || save.beat === "choice")) enterChoice();
});
function pickChoice(which) {
  const ch = chapterById(chapter);
  const opt = ch.choice.options[which];
  save = applyChoice(save, chapter, opt.id);
  beat = "ride";
  persist();
  showCard("ad-choice", false);
  showDialog("Anna", opt.reply);
  setTimeout(() => { $("ad-dialog").hidden = true; enterRide(); }, 1100);
}
$("ad-choice-a").addEventListener("click", () => pickChoice(0));
$("ad-choice-b").addEventListener("click", () => pickChoice(1));
$("ad-up-ok").addEventListener("click", async () => {
  save = grantUpgrade(save, chapter);
  beat = save.beat;
  persist();
  if (chapter < 4) await startChapter(chapter + 1, "cutscene");
  else enterFinale();
});
$("ad-retry").addEventListener("click", () => { hideAllCards(); enterRide(); });
$("ad-pause").addEventListener("click", pauseGame);
$("ad-resume").addEventListener("click", resumeGame);
$("ad-tomenu").addEventListener("click", openMenu);
$("ad-fin-menu").addEventListener("click", openMenu);
$("ad-mute").addEventListener("click", () => {
  muted = !muted;
  localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
  $("ad-mute").setAttribute("aria-pressed", muted ? "true" : "false");
  $("ad-mute").textContent = muted ? "🔇" : "🔊";
});
$("ad-fs").addEventListener("click", async () => {
  try {
    if (!document.fullscreenElement) await stage.requestFullscreen();
    else await document.exitFullscreen();
  } catch {
    stage.classList.toggle("ad-full");
    document.documentElement.classList.toggle("ad-noscroll");
  }
});
$("ad-reset").addEventListener("click", () => {
  save = defaultSave();
  persist();
  openMenu();
  toast("Journey reset");
});

bindHold("ad-left", () => { walkDir = -1; keys.add("ArrowLeft"); }, () => { walkDir = 0; keys.delete("ArrowLeft"); });
bindHold("ad-right", () => { walkDir = 1; keys.add("ArrowRight"); }, () => { walkDir = 0; keys.delete("ArrowRight"); });
bindHold("ad-up", () => keys.add("ArrowUp"), () => keys.delete("ArrowUp"));
bindHold("ad-down", () => keys.add("ArrowDown"), () => keys.delete("ArrowDown"));

window.addEventListener("keydown", (e) => {
  keys.add(e.key);
  if (e.key === "p" || e.key === "P" || e.key === "Escape") pauseGame();
  if ((e.key === " " || e.key === "Enter") && mode === "cutscene") enterExplore();
});
window.addEventListener("keyup", (e) => keys.delete(e.key));
canvas.addEventListener("pointerdown", onTap);

window.__anna2 = {
  getState: () => ({ mode, chapter, beat, save, ride }),
  startChapter,
  enterExplore,
  enterChoice,
  enterRide,
  enterUpgrade,
  collectAll() {
    const ch = chapterById(chapter);
    save = collectClue(save, chapter, ch.clues[0].id);
    save = collectClue(save, chapter, ch.clues[1].id);
    save = collectArtifact(save, chapter);
    beat = "choice";
    persist();
    showDialog(ch.artifact, ch.artifactHint);
  },
  winRide() {
    if (!ride) enterRide();
    ride.got = ride.need;
    ride.t = ride.goal;
    save = completeRide(save, chapter);
    beat = save.beat;
    persist();
    if (chapter === 4) enterFinale();
    else enterUpgrade();
  },
};

boot();
