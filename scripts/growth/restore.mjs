// Keeps the hand-built growth pages (scripts/growth/*.py) in the games sitemap and restores the
// small-game codes pages if a rebuild of games/codes/ removed them. Runs at the end of build-games.mjs.
import { access, cp, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const GROWTH_PAGES = [
  "/games/honkai-star-rail-pity-calculator/",
  "/games/zenless-zone-zero-pity-calculator/",
  "/games/genshin-resin-calculator/",
  "/games/codes/roblox/",
  "/games/codes/throw-an-egg-into-space-codes/",
  "/games/codes/half-ragdoll-codes/",
  "/games/codes/dont-get-kicked-codes/",
  "/games/codes/pull-a-seed-codes/",
  "/games/codes/throw-powers-for-superheroes-codes/",
  "/games/codes/eat-1-million-cookies-codes/",
  "/games/codes/build-an-army-codes/",
  "/games/which-genshin-character-are-you/",
  "/games/guess-the-game/",
  "/games/links/",
  "/games/gta-6-pc-tracker/",
];
const LASTMOD = "2027-01-01";

// games/codes/ is deleted and regenerated on every build, so keep a copy of the extra codes pages here.
const codesKeep = path.join(root, "scripts/growth/codes-pages");
for (const p of GROWTH_PAGES.filter((p) => p.startsWith("/games/codes/"))) {
  const live = path.join(root, p, "index.html");
  const keep = path.join(codesKeep, p.replace("/games/codes/", ""), "index.html");
  try {
    await access(live);
  } catch {
    await cp(keep, live).catch(() => {});
  }
}

const sitemapPath = path.join(root, "games/sitemap.xml");
let xml = await readFile(sitemapPath, "utf8");
let added = 0;
for (const p of GROWTH_PAGES) {
  try { await access(path.join(root, p, "index.html")); } catch { continue; }
  const loc = `https://anlap26.github.io${p}`;
  if (xml.includes(`<loc>${loc}</loc>`)) continue;
  xml = xml.replace("</urlset>", `  <url><loc>${loc}</loc><lastmod>${LASTMOD}</lastmod></url>\n</urlset>`);
  added++;
}
await writeFile(sitemapPath, xml);
console.log(`Growth pages in sitemap: +${added}`);

// Link the codes hub to the new Roblox codes hub, surviving rebuilds of games/codes/.
{
  const hub = path.join(root, "games/codes/index.html");
  try {
    let html = await readFile(hub, "utf8");
    const anchor = '<a href="/games/codes/blox-fruits-codes/">Blox Fruits codes</a>';
    const add = '<a href="/games/codes/roblox/">Roblox codes for new games</a>';
    const at = html.indexOf("<!-- related:start -->");
    if (at >= 0 && !html.slice(at).includes(add)) {
      const i = html.indexOf(anchor, at);
      if (i >= 0) {
        html = html.slice(0, i + anchor.length) + add + html.slice(i + anchor.length);
        await writeFile(hub, html);
        console.log("Codes hub linked to Roblox codes for new games");
      }
    }
  } catch {}
}

// GTA 6 PC tracker (1 Jan 2027): keep internal links after rebuilds of the generated pages.
{
  const LINK = "/games/gta-6-pc-tracker/";
  const targets = [
    ["games/games/gta-6/index.html", '<a href="/games/gta-6-pc-tracker/">When is GTA 6 coming to PC? PC tracker</a>'],
    ["games/platforms/pc/index.html", '<a href="/games/gta-6-pc-tracker/">GTA 6 PC tracker: when is GTA 6 coming to PC?</a>'],
    ["games/game-awards-2026/index.html", '<a href="/games/gta-6-pc-tracker/">GTA 6 PC tracker: when is GTA 6 coming to PC?</a>'],
  ];
  for (const [file, add] of targets) {
    const fp = path.join(root, file);
    try {
      let html = await readFile(fp, "utf8");
      if (html.includes('href="' + LINK + '"')) continue;
      let at = html.indexOf("<!-- related:start -->");
      if (at < 0) at = html.indexOf("<h2>PC releases month by month</h2>");
      if (at < 0) { console.log("No related block in " + file); continue; }
      const navEnd = html.indexOf("</nav>", at);
      if (navEnd < 0) continue;
      html = html.slice(0, navEnd) + add + html.slice(navEnd);
      await writeFile(fp, html);
      console.log("Linked GTA 6 PC tracker from " + file);
    } catch (e) { console.log("Skip " + file + ": " + e.message); }
  }
}
