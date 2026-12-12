
// Phone playtest with real touch events (CDP): tap to run/stop, swipes to turn, swipe up to jump (barrier + gap), then finish level 1 using only taps and swipes.
const { chromium } = require('/workspace/pava-run/node_modules/playwright-core');
const BASE = process.argv[2] || 'http://127.0.0.1:8932/play/dragon-maze/';
const sizes = [[390, 844], [360, 740]];
const NEXT = String.raw`
(() => {
  const d = window.__dm, S = d.S, L = d.L, r = S.run, CS = 4, ctr = (c) => [((c % L.W) + 0.5) * CS, (((c / L.W) | 0) + 0.5) * CS];
  if (S.mode !== 'play') return { g: 'none', mode: S.mode };
  const [tx, tz] = ctr(r.tgt), atC = Math.hypot(S.x - tx, S.z - tz) < 0.6;
  const items = d.ents().filter((e) => (e.kind === 'egg' || e.kind === 'gold') && !e.got).map((e) => e.c); if (S.eggs.size === L.eggs.length) items.push(L.altar);
  const from = atC && !r.go ? r.tgt : (() => { const i = Math.floor(S.x / CS), j = Math.floor(S.z / CS); return j * L.W + i; })();
  const par = new Int32Array(L.N).fill(-2), q = [from]; par[from] = -1; let goal = -1;
  for (let k = 0; k < q.length && goal < 0; k++) { const c = q[k]; if (items.includes(c)) { goal = c; break; } for (let dd = 0; dd < 4; dd++) { if (!L.isOpen(c, dd)) continue; const n = L.nb(c, dd); if (par[n] === -2) { par[n] = c; q.push(n); } } }
  if (goal < 0) return { g: 'none' };
  const path = []; for (let x = goal; x >= 0; x = par[x]) path.unshift(x);
  if (!r.go) {
    if (!atC) return { g: 'tap' };
    if (path.length < 2) return { g: 'none' };
    let nd = 0; for (let dd = 0; dd < 4; dd++) if (L.isOpen(from, dd) && L.nb(from, dd) === path[1]) nd = dd;
    const rel = (nd - r.dir + 4) & 3; return { g: rel === 0 ? 'tap' : rel === 1 ? 'right' : rel === 3 ? 'left' : 'down' };
  }
  const behind = L.nb(from, (r.dir + 2) & 3); if (path.length > 1 && path[1] === behind && behind >= 0) return { g: 'tap' }; // running the wrong way: stop, then turn round
  return { g: 'none' };
})()
`;
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist'] });
  const results = []; let allOk = true;
  for (const [W, H] of sizes) {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 150)); });
    const cdp = await ctx.newCDPSession(p);
    await p.goto(BASE + '?q=0', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(3500);
    await p.evaluate(() => { document.getElementById('dm-stage').scrollIntoView({ block: 'start' }); });
    const rect = async () => p.evaluate(() => { const r = document.getElementById('dm-stage').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
    const touch = async (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
    const tap = async () => { const r = await rect(), x = r.x + r.w * 0.5, y = r.y + r.h * 0.45; await touch('touchStart', [{ x, y }]); await p.waitForTimeout(40); await touch('touchEnd', []); };
    const swipe = async (dir) => { const r = await rect(), cx = r.x + r.w * 0.5, cy = r.y + r.h * 0.5, v = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[dir]; await touch('touchStart', [{ x: cx, y: cy }]); for (let i = 1; i <= 4; i++) { await touch('touchMove', [{ x: cx + v[0] * 28 * i, y: cy + v[1] * 28 * i }]); await p.waitForTimeout(12); } await touch('touchEnd', []); };
    const st = () => p.evaluate(() => { const S = window.__dm.S; return { x: S.x, z: S.z, y: S.y, go: S.run.go, dir: S.run.dir, hits: S.hits, falls: S.falls, hearts: S.hearts, mode: S.mode, eggs: S.eggs.size, vy: S.vy, ground: S.ground }; });
    const rec = (name, ok, info) => { results.push({ size: W + 'x' + H, name, ok, info }); if (!ok) allOk = false; };
    // 1. tap to run, tap to stop
    await p.evaluate(() => { const d = window.__dm; d.save().intro = 1; d.save().tut = 1; d.start(0); window.__dm.S.tut = 0; window.__dm.assist(true); });
    await p.waitForTimeout(500); let a = await st(); await tap(); await p.waitForTimeout(900); let b2 = await st();
    rec('tap starts running', b2.go && Math.hypot(b2.x - a.x, b2.z - a.z) > 1.5, { moved: +Math.hypot(b2.x - a.x, b2.z - a.z).toFixed(1) });
    await tap(); await p.waitForTimeout(900); let c2 = await st(); await p.waitForTimeout(500); let c3 = await st();
    rec('tap stops running', !c2.go && Math.hypot(c3.x - c2.x, c3.z - c2.z) < 0.3, {});
    // 2. swipe turn: restart, run to the first corner/fork and check the heading changes when swiping at a fork (or auto-follows the corridor)
    await p.evaluate(() => { const d = window.__dm; d.start(1); d.S.tut = 0; });
    await p.waitForTimeout(400); await tap();
    let forkSeen = false, turned = false, guard = 0;
    while (guard++ < 120) { await p.waitForTimeout(120); const s = await st(); if (!s.go) { forkSeen = true; const before = s.dir; const g = await p.evaluate(NEXT); if (g.g === 'left' || g.g === 'right') { await swipe(g.g); await p.waitForTimeout(500); const s2 = await st(); turned = s2.go && s2.dir === ((before + (g.g === 'right' ? 1 : 3)) & 3); break; } else if (g.g === 'tap') { await tap(); } else if (g.g === 'down') { await swipe('down'); } } }
    rec('swipe left/right turns at a fork', forkSeen && turned, { forkSeen, turned });
    // 3. swipe-up jump over the fallen column (no assist) and over a gap, from a running start
    for (const [li, type] of [[2, 'column'], [1, 'gap']]) {  // level 3 column: level 1 no longer has a static column
      const prep = await p.evaluate(([li, type]) => { const d = window.__dm, S = d.S; d.start(li); S.tut = 0; d.assist(false); const L = d.L, CS = 4, h = L.hz.find((x) => x.type === type); const dir = h.axis === 0 ? 2 : 1, ctr = (c) => [((c % L.W) + 0.5) * CS, (((c / L.W) | 0) + 0.5) * CS];
        const cell = L.nb(h.c, (dir + 2) & 3), [x, z] = ctr(cell); d.teleport(x, z); S.run.dir = dir; S.run.tgt = cell; S.yaw = S.camYaw = Math.atan2(-[[0, -1], [1, 0], [0, 1], [-1, 0]][dir][0], -[[0, -1], [1, 0], [0, 1], [-1, 0]][dir][1]);
        window.__hz = { x: ctr(h.c)[0], z: ctr(h.c)[1], dir }; return window.__hz; }, [li, type]);
      await p.waitForTimeout(300); await tap();
      let jumped = false; for (let k = 0; k < 200 && !jumped; k++) { await p.waitForTimeout(25); const d0 = await p.evaluate(() => { const S = window.__dm.S, h = window.__hz; return Math.hypot(S.x - h.x, S.z - h.z); }); if (d0 < (type === 'gap' ? 3.6 : 3.0)) { await swipe('up'); jumped = true; } }
      await p.waitForTimeout(1600); const e = await p.evaluate(() => { const S = window.__dm.S, h = window.__hz, D = [[0, -1], [1, 0], [0, 1], [-1, 0]][h.dir]; return { along: (S.x - h.x) * D[0] + (S.z - h.z) * D[1], hits: S.hits, falls: S.falls }; });
      rec('swipe up clears the ' + type, jumped && e.along > 1.0 && e.hits === 0 && e.falls === 0, e);
    }
    // 4. standing jump still travels forward
    await p.evaluate(() => { const d = window.__dm; d.start(0); d.S.tut = 0; d.assist(true); }); await p.waitForTimeout(400); a = await st(); await swipe('up'); await p.waitForTimeout(1100); b2 = await st();
    rec('swipe up from standing jumps forward', Math.hypot(b2.x - a.x, b2.z - a.z) > 2.5, { moved: +Math.hypot(b2.x - a.x, b2.z - a.z).toFixed(1) });
    // 5. finish level 1 with taps and swipes only
    await p.evaluate(() => { const d = window.__dm; d.start(0); d.S.tut = 0; d.assist(true); }); await p.waitForTimeout(400);
    let g5 = 0, fin = false, gestures = 0; const t0 = Date.now();
    while (Date.now() - t0 < 150000) {
      const s = await st(); if (s.mode !== 'play') { fin = true; break; }
      const g = await p.evaluate(NEXT);
      if (g.g === 'tap') { await tap(); gestures++; } else if (g.g === 'left' || g.g === 'right') { await swipe(g.g); gestures++; } else if (g.g === 'down') { await swipe('down'); gestures++; }
      await p.waitForTimeout(90);
    }
    const sf = await st(); rec('level 1 finished with taps and swipes only', fin || sf.mode !== 'play', { mode: sf.mode, eggs: sf.eggs, gestures, secs: Math.round((Date.now() - t0) / 1000) });
    rec('no page errors', errs.length === 0, { errs: errs.slice(0, 3) });
    await ctx.close();
  }
  for (const r of results) console.log((r.ok ? 'PASS' : 'FAIL') + ' ' + r.size + ' ' + r.name + ' ' + JSON.stringify(r.info));
  console.log(allOk ? 'ALL PASS' : 'SOME FAILED'); await b.close();
})();
