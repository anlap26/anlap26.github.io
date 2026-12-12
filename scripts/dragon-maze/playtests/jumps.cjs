
// Every column and 1-cell gap in all 10 levels: run at full speed, one jump (no assist), and Anna must land beyond it unhurt.
const { chromium } = require('/workspace/pava-run/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage(); const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.goto('http://127.0.0.1:8932/play/dragon-maze/?q=0', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(3000);
  const res = await p.evaluate(() => {
    const d = window.__dm, S = d.S, CS = 4, out = { ok: 0, fail: [], tested: 0, noJump: [] }, DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    d.save().intro = 1; d.assist(false);
    for (let li = 0; li < 10; li++) {
      d.start(li); S.tut = 0; const L = d.L;
      for (const h of L.hz) {
        if (h.type !== 'column' && h.type !== 'gap') continue;
        for (const sgn of [1, -1]) {
          const dir = h.axis === 0 ? (sgn > 0 ? 2 : 0) : (sgn > 0 ? 1 : 3), before = L.nb(h.c, (dir + 2) % 4), after = L.nb(h.c, dir); if (before < 0 || after < 0) continue;
          for (const mode of ['run', 'stand']) {
            d.start(li); S.tut = 0; S.hearts = 3; S.inv = 0;
            const c = (q) => [((q % L.W) + 0.5) * CS, (((q / L.W) | 0) + 0.5) * CS], [hx, hz] = c(h.c), [bx, bz] = c(before), [ax, az] = c(after);
            const off = h.type === 'gap' ? 2.0 : 1.6; // distance before the hazard centre where the finger swipes up
            S.x = bx; S.z = bz; S.y = d.groundAt(bx, bz); S.vx = S.vz = 0; S.ground = true; S.run.dir = dir; S.run.tgt = h.c; S.run.go = mode === 'run'; S.run.wait = false; S.yaw = S.camYaw = Math.atan2(-DIRS[dir][0], -DIRS[dir][1]);
            const dist = () => Math.hypot(S.x - hx, S.z - hz);
            let jumped = false, n = 0;
            if (mode === 'stand') { // standing jump: she must still travel forward
              S.x = hx - DIRS[dir][0] * off; S.z = hz - DIRS[dir][1] * off; S.y = d.groundAt(S.x, S.z); d.jump(); jumped = true;
            }
            let aft = 0; for (; n < 600 && aft < 66; n++) { if (!jumped && dist() <= off) { d.jump(); jumped = true; } d.sim(1 / 60); if (jumped) aft++; if (S.mode !== 'play') break; }
            const along = (S.x - hx) * DIRS[dir][0] + (S.z - hz) * DIRS[dir][1];
            out.tested++;
            const hurt = S.hits > 0 || S.falls > 0 || S.hearts < 3;
            if (along > 1.2 && !hurt) out.ok++; else out.fail.push({ li: li + 1, type: h.type, mode, along: +along.toFixed(2), hits: S.hits, falls: S.falls, hearts: S.hearts });
          }
        }
      }
    }
    return out;
  });
  console.log(JSON.stringify(res));
  console.log(errs.join(String.fromCharCode(10)) || 'no page errors'); await b.close();
})();
