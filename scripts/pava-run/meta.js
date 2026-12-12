// Pava Run v6 meta layer: wallet, missions, daily reward, wardrobe, sound effects and music.
export var SKINS = [
  { id: "santa", name: "Santa hat & cape", price: 0 },
  { id: "elf", name: "Elf hat", price: 150 },
  { id: "scarf", name: "Winter scarf", price: 250 },
  { id: "glasses", name: "Sunglasses", price: 350 },
  { id: "antlers", name: "Reindeer antlers", price: 500 },
  { id: "crown", name: "Golden crown", price: 800 }
];
export var DAILY = [20, 30, 50, 70, 100, 150, 250];
var MT = {
  coins: { t: function (n) { return "Collect " + n + " golden corn coins"; }, b: [30, 60, 100, 150] },
  treats: { t: function (n) { return "Feed Pava " + n + " treats"; }, b: [25, 50, 80, 120] },
  cliffs: { t: function (n) { return "Glide over " + n + " cliffs"; }, b: [3, 5, 8, 12] },
  friends: { t: function (n) { return "Meet Hen or the rooster " + n + " times"; }, b: [2, 3, 5, 8] },
  score: { t: function (n) { return "Score " + n + " points in one run"; }, b: [2000, 5000, 9000, 15000], max: 1 },
  combo: { t: function (n) { return "Reach a x" + n + " combo"; }, b: [3, 4, 5, 5], max: 1 },
  eggs: { t: function (n) { return "Catch " + n + " falling eggs"; }, b: [3, 6, 10, 15] },
  eggstreak: { t: function (n) { return "Catch " + n + " eggs in a row without breaking any"; }, b: [3, 5, 7, 10], streak: 1 },
  golden: { t: function (n) { return "Catch " + n + " golden egg" + (n > 1 ? "s" : ""); }, b: [1, 2, 3, 4] },
  powerups: { t: function (n) { return "Pick up " + n + " power-ups"; }, b: [2, 4, 6, 10] },
  distance: { t: function (n) { return "Run " + n + " m in one run"; }, b: [300, 600, 1000, 1600], max: 1 }
};
var REWARD = [50, 75, 100, 150];
var KEY = "plibli-pava-run-v6";
function today(d) { d = d || new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
function dayDiff(a, b) { var pa = a.split("-"), pb = b.split("-"); return Math.round((Date.UTC(+pb[0], pb[1] - 1, +pb[2]) - Date.UTC(+pa[0], pa[1] - 1, +pa[2])) / 864e5); }

export function createMeta() {
  var S;
  function load() {
    try { S = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { S = null; }
    if (!S || typeof S !== "object") S = {};
    S.coins = S.coins | 0; S.owned = Array.isArray(S.owned) ? S.owned : ["santa"]; if (S.owned.indexOf("santa") < 0) S.owned.push("santa");
    if (!S.skin || S.owned.indexOf(S.skin) < 0) S.skin = "santa";
    S.done = S.done | 0; S.daily = S.daily || { last: "", day: 0 };
    if (!Array.isArray(S.missions) || S.missions.length !== 3) S.missions = [mk("coins", 30), mk("cliffs", 3), mk("eggstreak", 5)];
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function mk(type, target) { var tier = Math.min(3, Math.floor((S ? S.done : 0) / 3)); return { type: type, target: target || MT[type].b[tier], prog: 0, reward: REWARD[tier] + (MT[type].streak ? 25 : 0) }; }
  function newMission() {
    var have = S.missions.map(function (m) { return m && m.type; }), pool = Object.keys(MT).filter(function (k) { return have.indexOf(k) < 0; });
    return mk(pool[Math.floor(Math.random() * pool.length)]);
  }
  var listeners = [];
  // ev: progress missions. kind "add" (amount), "max" (run value), "break" (streak reset)
  function ev(type, v, kind) {
    var out = [];
    S.missions.forEach(function (m, i) {
      if (m.type !== type) return;
      if (kind === "break") { if (MT[type].streak) m.prog = 0; return; }
      if (MT[type].max) m.prog = Math.max(m.prog, v); else m.prog += (v == null ? 1 : v);
      if (m.prog >= m.target) {
        m.prog = m.target; S.coins += m.reward; S.done++;
        out.push({ text: MT[m.type].t(m.target), reward: m.reward });
        S.missions[i] = newMission();
      }
    });
    if (type === "eggs" && kind !== "break") ev("eggstreak", 1);
    if (type === "egg-break") ev("eggstreak", 0, "break");
    save();
    out.forEach(function (o) { listeners.forEach(function (f) { f(o); }); });
    return out;
  }
  function missionList() { return S.missions.map(function (m) { return { text: MT[m.type].t(m.target), prog: m.prog, target: m.target, reward: m.reward, type: m.type }; }); }
  function daily() {
    var t = today(), last = S.daily.last, next;
    if (last === t) return { claimable: false, day: S.daily.day, next: S.daily.day };
    next = last && dayDiff(last, t) === 1 ? (S.daily.day % 7) + 1 : 1;
    return { claimable: true, day: S.daily.day, next: next };
  }
  function claimDaily() { var d = daily(); if (!d.claimable) return 0; var amt = DAILY[d.next - 1]; S.daily = { last: today(), day: d.next }; S.coins += amt; save(); return amt; }
  function buy(id) { var sk = SKINS.filter(function (s) { return s.id === id; })[0]; if (!sk) return false; if (S.owned.indexOf(id) >= 0) return true; if (S.coins < sk.price) return false; S.coins -= sk.price; S.owned.push(id); save(); return true; }
  function equip(id) { if (S.owned.indexOf(id) < 0) return false; S.skin = id; save(); return true; }
  function addCoins(n) { S.coins += n; save(); }
  load();
  return { get state() { return S; }, ev: ev, missionList: missionList, daily: daily, claimDaily: claimDaily, buy: buy, equip: equip, addCoins: addCoins, save: save, reload: load,
    onComplete: function (f) { listeners.push(f); }, _setToday: function (f) { today = f; } };
}

// ---------- sound: synthesised in WebAudio (original, no samples) + looping music
export function createAudio(base, musicFile) {
  var ctx = null, master, sfx, mus, muted = false, musicSrc = null, musicBuf = null, loading = false, wantMusic = false, noiseBuf = null;
  function init() {
    if (ctx) return ctx; var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ctx.destination);
    sfx = ctx.createGain(); sfx.gain.value = .55; sfx.connect(master); mus = ctx.createGain(); mus.gain.value = .42; mus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * .6, ctx.sampleRate); var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }
  function tone(f0, f1, dur, type, vol, delay) {
    if (!ctx || muted) return; var t = ctx.currentTime + (delay || 0), o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || "sine"; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || .3, t + .012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(sfx); o.start(t); o.stop(t + dur + .02);
  }
  function noise(dur, f0, f1, vol, q, delay, type) {
    if (!ctx || muted) return; var t = ctx.currentTime + (delay || 0), s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = type || "bandpass"; f.Q.value = q || 1.2; f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || .3, t + .015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(sfx); s.start(t); s.stop(t + dur + .02);
  }
  var FX = {
    eat: function () { tone(520, 880, .09, "triangle", .25); tone(880, 1180, .07, "sine", .12, .05); },
    coin: function () { tone(1320, 0, .08, "square", .07); tone(1760, 0, .22, "sine", .16, .06); },
    jump: function () { tone(300, 640, .16, "triangle", .2); noise(.16, 900, 2400, .08, .8); },
    flap: function () { noise(.12, 600, 300, .22, .7, 0, "lowpass"); noise(.1, 700, 350, .15, .7, .07, "lowpass"); },
    hit: function () { tone(180, 60, .28, "sawtooth", .22); noise(.22, 900, 200, .25, .6, 0, "lowpass"); },
    powerup: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0, .14, "triangle", .2, i * .06); }); },
    mission: function () { [523, 659, 784].forEach(function (f) { tone(f, 0, .5, "triangle", .14, .0); }); [784, 988, 1175, 1568].forEach(function (f, i) { tone(f, 0, .25, "sine", .14, .12 + i * .08); }); },
    whoosh: function () { noise(.7, 300, 2600, .22, 1.4); },
    land: function () { noise(.12, 400, 120, .2, .7, 0, "lowpass"); },
    egg: function () { tone(1040, 2080, .08, "sine", .2); [1568, 2093, 2637].forEach(function (f, i) { tone(f, 0, .18, "sine", .08, .06 + i * .05); }); },
    goldegg: function () { [1047, 1319, 1568, 2093, 2637].forEach(function (f, i) { tone(f, 0, .22, "triangle", .12, i * .05); }); },
    splat: function () { noise(.25, 1800, 300, .3, .6); tone(220, 90, .18, "square", .06, .02); },
    warn: function () { tone(1600, 700, .9, "sine", .07); },
    shield: function () { tone(880, 220, .3, "triangle", .2); noise(.3, 3000, 800, .12, 2); },
    buy: function () { tone(988, 0, .1, "square", .08); tone(1319, 0, .3, "triangle", .16, .08); },
    click: function () { tone(700, 0, .05, "triangle", .1); }
  };
  function play(n) { try { if (FX[n]) FX[n](); } catch (e) {} }
  function startMusic() {
    wantMusic = true; if (!musicFile || !init() || muted) return;
    if (ctx.state === "suspended") ctx.resume();
    if (musicSrc) return;
    if (musicBuf) { musicSrc = ctx.createBufferSource(); musicSrc.buffer = musicBuf; musicSrc.loop = true; musicSrc.connect(mus); musicSrc.start(); return; }
    if (loading) return; loading = true;
    fetch(base + musicFile).then(function (r) { return r.arrayBuffer(); }).then(function (ab) { return new Promise(function (res, rej) { var p = ctx.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); }); })
      .then(function (buf) { musicBuf = buf; loading = false; if (wantMusic && !muted) startMusic(); }).catch(function () { loading = false; });
  }
  function stopMusic() { wantMusic = false; if (musicSrc) { try { musicSrc.stop(); } catch (e) {} musicSrc.disconnect(); musicSrc = null; } }
  function setMusicLevel(v) { if (mus) mus.gain.setTargetAtTime(v, ctx.currentTime, .3); }
  function setMuted(m) { muted = m; if (ctx) master.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, .02); if (m) { var w = wantMusic; stopMusic(); wantMusic = w; } else if (wantMusic) startMusic(); }
  document.addEventListener("visibilitychange", function () { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (!muted) ctx.resume(); });
  return { init: init, play: play, startMusic: startMusic, stopMusic: stopMusic, setMuted: setMuted, setMusicLevel: setMusicLevel, get musicLoaded() { return !!musicBuf; }, get playing() { return !!musicSrc; } };
}
