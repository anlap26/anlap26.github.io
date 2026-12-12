
const { chromium } = require('/workspace/pava-run/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage(); const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.goto('http://127.0.0.1:8932/play/dragon-maze/?q=0', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(3000);
  for (let l = 0; l < 10; l++) {
    const r = await p.evaluate((l) => { const d = window.__dm; d.save().intro = 1; d.start(l); d.setAuto(true); let res; for (let k = 0; k < 40; k++) { res = d.sim(15); if (res.mode !== 'play') break; } const S = d.S; return Object.assign(res, { x: +S.x.toFixed(1), z: +S.z.toFixed(1), par: d.L.par }); }, l);
    console.log('L' + (l + 1), JSON.stringify(r));
  }
  console.log(errs.join('\n')); await b.close();
})();
