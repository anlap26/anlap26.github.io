// Simulated rewarded-ad checks for the portal builds. Does not contact a portal.
import { chromium } from "playwright-core";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve("games/play/portal-builds");
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".mp3": "audio/mpeg", ".jpg": "image/jpeg", ".png": "image/png", ".json": "application/json" };

const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  let file = path.join(root, decodeURIComponent(url.pathname));
  if (url.pathname.endsWith("/")) file = path.join(file, "index.html");
  try {
    const body = await readFile(file);
    res.writeHead(200, { "content-type": mime[path.extname(file)] || "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end("missing");
  }
});
await new Promise((resolve) => server.listen(8777, "127.0.0.1", resolve));

const mocks = {
  crazygames: `window.CrazyGames={SDK:{environment:"local",init:async()=>{},game:{loadingStart(){},loadingStop(){},gameplayStart(){},gameplayStop(){},settings:{},addSettingsChangeListener(){}},ad:{requestAd(type, cb){ window.__adCalls=(window.__adCalls||0)+1; const mode=window.__adMode||"complete"; if(mode==="noad"){ cb.adError({code:"unfilled", message:"No ad available"}); return;} if(mode==="error"){ cb.adError({code:"other", message:"error"}); return;} cb.adStarted(); setTimeout(()=>{ if(mode==="closed") cb.adError({code:"other", message:"closed"}); else cb.adFinished(); }, 30); }}}};`,
  gamepix: `window.GamePix={events:{on(){return ()=>{}}},lifecycle:{loading(){},loaded:async()=>({}),gameStart(){}},ads:{interstitial:async()=>({success:false}),reward:async()=>{ window.__adCalls=(window.__adCalls||0)+1; const mode=window.__adMode||"complete"; if(mode==="complete") return {success:true}; return {success:false, message: mode}; }}};`,
  gamedistribution: `window.gdsdk={preloadAd:async(kind)=>{ if((window.__adMode||"complete")==="noad") throw new Error("no ad"); return kind; }, showAd:async(kind)=>{ window.__adCalls=(window.__adCalls||0)+1; const mode=window.__adMode||"complete"; if(kind!=="rewarded") return; if(window.GD_OPTIONS&&GD_OPTIONS.onEvent){ GD_OPTIONS.onEvent({name:"SDK_GAME_PAUSE"}); if(mode==="complete") GD_OPTIONS.onEvent({name:"SDK_REWARDED_WATCH_COMPLETE"}); GD_OPTIONS.onEvent({name:"SDK_GAME_START"}); } if(mode==="error") throw new Error("error"); }};`,
};

const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=angle", "--ignore-gpu-blocklist"] });
const results = [];

async function open(portal, game, mode) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.addInitScript((m) => { window.__adMode = m; }, mode);
  await page.route("https://sdk.crazygames.com/**", (route) => route.fulfill({ contentType: "text/javascript", body: mocks.crazygames }));
  await page.route("https://integration.gamepix.com/**", (route) => route.fulfill({ contentType: "text/javascript", body: mocks.gamepix }));
  await page.route("https://html5.api.gamedistribution.com/**", (route) => route.fulfill({ contentType: "text/javascript", body: mocks.gamedistribution }));
  await page.goto(`http://127.0.0.1:8777/${portal}/${game}/`, { waitUntil: "load", timeout: 45000 });
  await page.waitForTimeout(900);
  return page;
}

async function lose(page, game) {
  if (game === "pava-frost-rush") {
    await page.click("#fr-go");
    await page.waitForTimeout(300);
    await page.evaluate(() => window.__portalFrost.lose());
    await page.waitForSelector("#fr-over:not([hidden])", { timeout: 5000 });
  } else if (game === "pava-run") {
    await page.click("#pr-go");
    await page.waitForTimeout(300);
    await page.evaluate(() => {
      const api = window.__pavaRun;
      api.state.hearts = 1;
      api.state.inv = 0;
      api.state.score = 42;
      api.spawn(api.state.lane, "cat", 1);
    });
    await page.waitForSelector("#pr-over:not([hidden])", { timeout: 8000 });
  } else {
    await page.click("#dm-play");
    const skip = page.locator("#dm-skip");
    if (await skip.isVisible().catch(() => false)) await skip.click();
    await page.waitForTimeout(400);
    if (await page.locator("#dm-play").isVisible().catch(() => false)) await page.click("#dm-play");
    await page.waitForFunction(() => window.__dm && window.__dm.S && window.__dm.S.mode === "play", null, { timeout: 15000 });
    await page.evaluate(() => window.__dm.loseLast());
    await page.waitForSelector("#portal-continue:not([hidden])", { timeout: 8000 });
  }
}

async function offerVisible(page) {
  return page.locator("#portal-continue").isVisible().catch(() => false);
}

for (const portal of ["crazygames", "gamepix", "gamedistribution"]) {
  for (const game of ["pava-frost-rush", "pava-run", "dragon-maze"]) {
    for (const mode of ["complete", "closed", "noad", "error"]) {
      const page = await open(portal, game, mode);
      let status = "ok";
      try {
        if (mode === "noad" && portal === "gamedistribution") {
          await loseAllowHidden(page, game);
          const shown = await offerVisible(page);
          if (shown) status = "offer shown with no ad";
        } else {
          await lose(page, game);
          const shown = await offerVisible(page);
          if (!shown) status = "offer missing";
          else {
            const before = await scoreOf(page, game);
            await page.click("#portal-continue-btn");
            await page.waitForTimeout(500);
            const continued = await stillLost(page, game);
            if (mode === "complete") {
              if (continued) status = "did not continue";
              const after = await scoreOf(page, game);
              if (game !== "dragon-maze" && after < before) status = "score dropped";
            } else if (!continued && game !== "dragon-maze") status = "continued without reward";
          }
        }
      } catch (err) {
        status = String(err && err.message || err);
      }
      results.push({ portal, game, mode, status });
      console.log(JSON.stringify({ portal, game, mode, status }));
      await page.close();
    }
  }
}

async function loseAllowHidden(page, game) {
  try { await lose(page, game); } catch {
    if (game === "dragon-maze") {
      await page.waitForTimeout(500);
    }
  }
}

async function scoreOf(page, game) {
  return page.evaluate((g) => {
    if (g === "pava-frost-rush") return window.__PAVA_FROST__ ? window.__PAVA_FROST__.score : 0;
    if (g === "pava-run") return window.__pavaRun.state.score;
    return window.__dm.S.eggs.size;
  }, game);
}

async function stillLost(page, game) {
  return page.evaluate((g) => {
    if (g === "pava-frost-rush") return !document.getElementById("fr-over").hidden;
    if (g === "pava-run") return !document.getElementById("pr-over").hidden || window.__pavaRun.state.mode !== "play";
    return !(window.__dm.S.mode === "play" && window.__dm.S.hearts > 0);
  }, game);
}

await browser.close();
server.close();
const bad = results.filter((r) => r.status !== "ok");
console.log("REWARDED_CHECKS", results.length, "bad", bad.length);
if (bad.length) process.exitCode = 1;
