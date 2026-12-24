// Builds self-contained portal copies of three Plibli games.
// Output: games/play/portal-builds/<portal>/<game>/ and a zip beside each folder.
// Does not upload anything and does not register on any portal.
import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const outRoot = path.join(root, "games/play/portal-builds");
const bridge = await readFile(path.join(root, "scripts/portal/bridge.js"), "utf8");

const GAMES = {
  "pava-frost-rush": {
    title: "Pava Frost Rush",
    dir: "games/play/pava-frost-rush",
    script: "pava-frost-rush.js",
    start: '<div class="fr-stage"',
    end: '<p class="fr-tip">',
    bg: "#1a1748",
  },
  "pava-run": {
    title: "Pava Run",
    dir: "games/play/pava-run",
    script: "pava-run-v6.js",
    start: '<div class="pr-hud"',
    end: '<p class="pr-tip">',
    bg: "#1d3a1a",
  },
  "dragon-maze": {
    title: "Dragon Maze",
    dir: "games/play/dragon-maze",
    script: "dragon-maze.js",
    start: '<div class="dm-stage"',
    end: '<p class="dm-tip">',
    bg: "#3a2410",
  },
};

const PORTALS = ["gamedistribution", "gamepix", "crazygames"];

function styleOf(html) {
  const m = html.match(/<style>([\s\S]*?)<\/style>/);
  if (!m) throw new Error("missing style");
  return m[1];
}

function chunkOf(html, start, end) {
  const a = html.indexOf(start);
  const b = html.indexOf(end);
  if (a < 0 || b < 0 || b <= a) throw new Error("missing game markup");
  return html.slice(a, b).trim();
}

function rewritePaths(text, game) {
  return text
    .replaceAll(`/games/play/${game}/`, "")
    .replaceAll(`"/games/play/${game}"`, '""');
}

function patchScript(text, game) {
  let out = text
    .replaceAll("https://plibli.com/play/pava-run/", "")
    .replaceAll("https://plibli.com/play/dragon-maze/", "")
    .replaceAll("https://lemonstudiocy.com/", "")
    .replaceAll("hot Cyprus days", "hot days")
    .replaceAll(':"Free"', ':"Included"')
    .replaceAll(': "Free"', ': "Included"');
  // Bundled builds assign the fact link; keep the node but drop the outbound URL.
  out = out.replace(/\.href = [A-Za-z]+\.url/g, '.removeAttribute("href")');
  out = out.replace(/\.href=[A-Za-z]+\.url/g, '.removeAttribute("href")');
  return out;
}

function mustReplace(text, needle, replacement, label) {
  if (!text.includes(needle)) throw new Error("portal patch missed " + label);
  return text.replace(needle, replacement);
}

function patchPortalContinue(text, game) {
  if (game === "pava-frost-rush") {
    const hook = 'window.__portalFrost={mute:function(m){try{Tt.setMute(!!m||!!Ne.mute)}catch(e){}},lose:function(){zc("over")},continueRun:function(){if(Ae!=="over")return false;for(let i of eh){if(i.live&&i.z>T.z-2&&i.z<T.z+28){i.done=true;i.hit=true;i.live=false;if(i.mesh)i.mesh.visible=false}}if(Q.avalanche)Q.gap=Math.max(Q.gap,14);T.shield=Math.max(T.shield||0,1);jt=Q.speed0||16;Ae="play";Qt("none");try{Tt.resume()}catch(e){}return true}};';
    let out = mustReplace(text, 'de.pause.hidden=Ae!=="play"}function nh()', 'de.pause.hidden=Ae!=="play"}' + hook + "function nh()", "frost continue hook");
    out = mustReplace(out, 'Qt("over"),th("rgba(255,80,90,0.22)")', 'Qt("over"),th("rgba(255,80,90,0.22)"),window.__portalOnLose&&window.__portalOnLose()', "frost lose hook");
    return out;
  }
  if (game === "dragon-maze") {
    let out = mustReplace(
      text,
      'scare:()=>({t:h.scareT,n:ke&&ke.visible})}',
      'scare:()=>({t:h.scareT,n:ke&&ke.visible}),muteAd:i=>{if(xe&&xe.master)xe.master.gain.value=i||me.mute?0:.8},loseLast:()=>{h.hearts=1;h.inv=0;na(h.x+0.2,h.z)}}',
      "maze mute hook",
    );
    out = mustReplace(
      out,
      "af(h.hearts<=0?h.shrine:h.lastSafe),h.hearts<=0?(h.hearts=3,fn(\"Anna rests at the shrine\",2)):fn(\"Careful! Jump the gaps\",1.6)",
      "af(h.hearts<=0?(window.__portalMazeDown?h.lastSafe:h.shrine):h.lastSafe),h.hearts<=0?(window.__portalMazeDown?window.__portalMazeDown(\"fall\"):(h.hearts=3,fn(\"Anna rests at the shrine\",2))):fn(\"Careful! Jump the gaps\",1.6)",
      "maze fall hook",
    );
    out = mustReplace(
      out,
      'h.hearts<=0&&(h.hearts=3,af(h.shrine),fn("Anna rests at the shrine",2))',
      'h.hearts<=0&&(window.__portalMazeDown?window.__portalMazeDown("hit"):(h.hearts=3,af(h.shrine),fn("Anna rests at the shrine",2)))',
      "maze hit hook",
    );
    return out;
  }
  return text;
}

function sdkHead(portal) {
  if (portal === "gamedistribution") {
    return `<script>
window.GD_OPTIONS = {
  gameId: "REPLACE_WITH_GD_GAME_ID",
  onEvent: function (event) {
    if (window.__portalGdEvent) window.__portalGdEvent(event);
  }
};
(function (d, s, id) {
  var js, fjs = d.getElementsByTagName(s)[0];
  if (d.getElementById(id)) return;
  js = d.createElement(s);
  js.id = id;
  js.src = "https://html5.api.gamedistribution.com/main.min.js";
  fjs.parentNode.insertBefore(js, fjs);
})(document, "script", "gamedistribution-jssdk");
</script>`;
  }
  if (portal === "gamepix") {
    return `<script>window.GamePixConfig = { lifecycle: "manual" };</script>
<script src="https://integration.gamepix.com/sdk/v3/gamepix.sdk.js"></script>`;
  }
  return `<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>`;
}

function page(portal, id, spec, css, markup) {
  const hideFs = portal === "crazygames" ? ".fr-fs,#fr-fs,.pr-fs,#pr-fs,#dm-fs{display:none!important}" : "";
  return `<!doctype html>
<html lang="en" data-portal="${portal}" data-game="${id}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no">
<title>${spec.title}</title>
<link rel="icon" href="data:,">
${sdkHead(portal)}
<script src="bridge.js"></script>
<style>
:root { --bg:#07080f; --panel:#10121c; --line:#2c3150; --text:#f5f7ff; --muted:#d5dbe8; --shadow:0 18px 40px rgba(0,0,0,.35); --sans:Outfit,"Segoe UI",sans-serif; --display:Oxanium,Outfit,sans-serif; }
html, body { margin:0; width:100%; height:100%; overflow:hidden; background:${spec.bg}; color:#fff; font-family:var(--sans); user-select:none; -webkit-user-select:none; touch-action:none; }
${css}
.fr-wrap,.pr-wrap,.dm-wrap { max-width:none; margin:0; height:100%; }
.fr-stage,.dm-stage { width:100% !important; height:100% !important; max-height:none !important; aspect-ratio:auto !important; border:0 !important; border-radius:0 !important; }
body:has(.pr-stage) { display:flex; flex-direction:column; align-items:center; }
.pr-hud { display:none !important; }
.pr-stage { margin:0 auto; max-height:calc(100% - 72px); }
#pr-share, #dm-share, #pr-factlink, .pr-fact a { display:none !important; }
${hideFs}
#portal-load { position:fixed; inset:0; z-index:50; display:grid; place-items:center; background:${spec.bg}; color:#fff; font:700 18px/1.3 var(--sans); }
#portal-load[hidden] { display:none; }
#portal-load-track { width:min(240px,70vw); height:8px; margin-top:12px; border-radius:99px; background:rgba(255,255,255,.2); overflow:hidden; }
#portal-load-bar { display:block; height:100%; width:8%; background:#ffe08a; }
#portal-continue { display:flex; flex-direction:column; align-items:center; gap:.45rem; width:min(100%, 22rem); }
#portal-continue[hidden] { display:none; }
#portal-continue button { font:inherit; font-weight:800; border:0; border-radius:999px; padding:.72rem 1.15rem; cursor:pointer; min-width:min(16.5rem, 100%); min-height:44px; }
#portal-continue-btn { background:#fff; color:#1b2430; }
#portal-continue-skip { background:#f2d48a; color:#1b2430; }
#portal-continue button:disabled { opacity:.55; cursor:default; }
.pr-card #portal-continue { width:100%; }
.pr-card #portal-continue button { background:#fff; color:#1d2b12; min-width:calc(var(--u, 1) * 190px); }
.dm-card#portal-continue { position:absolute; inset:0; z-index:8; display:flex; width:auto; max-width:none; align-items:center; justify-content:center; }
.dm-card#portal-continue[hidden] { display:none; }
.fr-pause[hidden], .fr-fs[hidden] { display:none !important; }
</style>
</head>
<body>
<div id="portal-load"><div>${spec.title}<div id="portal-load-track"><i id="portal-load-bar"></i></div></div></div>
${markup}
<script src="${spec.script}" defer></script>
</body>
</html>
`;
}

async function copyGame(srcDir, dest) {
  await mkdir(dest, { recursive: true });
  for (const name of await readdir(srcDir)) {
    if (name === "index.html" || name.startsWith("og-") || name.startsWith("screenshot-") || name === "CREDITS.txt") continue;
    await cp(path.join(srcDir, name), path.join(dest, name));
  }
}

function zipDir(dir, zipPath) {
  const r = spawnSync("python3", ["-c", `
import os, zipfile
root = ${JSON.stringify(dir)}
dest = ${JSON.stringify(zipPath)}
with zipfile.ZipFile(dest, "w", zipfile.ZIP_DEFLATED) as z:
    for base, _, files in os.walk(root):
        for name in files:
            full = os.path.join(base, name)
            z.write(full, os.path.relpath(full, root))
`], { stdio: "inherit" });
  if (r.status !== 0) throw new Error("zip failed for " + dir);
}

await mkdir(outRoot, { recursive: true });
for (const portal of PORTALS) await rm(path.join(outRoot, portal), { recursive: true, force: true });

for (const portal of PORTALS) {
  for (const [id, spec] of Object.entries(GAMES)) {
    const srcDir = path.join(root, spec.dir);
    const html = await readFile(path.join(srcDir, "index.html"), "utf8");
    const dest = path.join(outRoot, portal, id);
    await copyGame(srcDir, dest);
    const css = rewritePaths(styleOf(html), id);
    let markup = rewritePaths(chunkOf(html, spec.start, spec.end), id);
    markup = markup.replace(/<a id="pr-factlink"[^>]*>[\s\S]*?<\/a>/, '<a id="pr-factlink" hidden></a>');
    markup = markup.replace(/\shidden(?=[\s>])/g, (m, offset, s) => m); // keep game hidden flags
    await writeFile(path.join(dest, "index.html"), page(portal, id, spec, css, markup));
    await writeFile(path.join(dest, "bridge.js"), bridge);
    const scriptPath = path.join(dest, spec.script);
    await writeFile(scriptPath, patchPortalContinue(patchScript(await readFile(scriptPath, "utf8"), id), id));
    if (id === "pava-run") {
      const fallback = path.join(dest, "v4-2d.js");
      if (existsSync(fallback)) await writeFile(fallback, patchScript(await readFile(fallback, "utf8"), id));
    }
    zipDir(dest, path.join(outRoot, portal, id + ".zip"));
    console.log("built", portal, id);
  }
}
