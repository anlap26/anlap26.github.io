import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildGamesSite, gamesSitemap, todayIn, FNATI_GUIDES, MANUAL_PAGES } from "./games-render.mjs";
import { sitemapIndex } from "./seo-render.mjs";
import { legacyPass, readConfig } from "./plibli-site.mjs";

const root = process.cwd();
const dataUrl = new URL("../games/data/releases.json", import.meta.url);
const data = JSON.parse(await readFile(dataUrl, "utf8"));
const readJson = async (name) => JSON.parse(await readFile(new URL(`../games/data/${name}`, import.meta.url), "utf8"));
const extras = { freeGames: await readJson("free-games.json"), codes: await readJson("codes.json") };
// The week shown is always the current week in Cyprus time (override with STREETDATE_TODAY=YYYY-MM-DD).
const today = process.env.STREETDATE_TODAY || todayIn("Asia/Nicosia");
const { pages } = buildGamesSite(data, { today, extras });
const generated = [
  "calendar",
  "this-week",
  "this-month",
  "platforms",
  "genres",
  "most-anticipated",
  "faq",
  "all",
  "games",
  "questions",
  "free-games-this-week",
  "codes",
];

await Promise.all(generated.map((dir) => rm(path.join(root, "games", dir), { recursive: true, force: true })));
await rm(path.join(root, "games/index.html"), { force: true });

for (const page of pages) {
  const relative = page.path.replace(/^\//, "");
  const file = path.join(root, relative, "index.html");
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, page.html);
}

const lastmod = today > data.asOf ? today : data.asOf;
const fnatiBlock = FNATI_GUIDES.map((guide) => `  <url><loc>https://anlap26.github.io${guide.path}</loc><lastmod>${guide.lastmod || "2026-12-04"}</lastmod></url>`).join("\n");
const manualBlock = MANUAL_PAGES.map((entry) => `  <url><loc>https://anlap26.github.io${entry.path}</loc><lastmod>${entry.lastmod}</lastmod></url>`).join("\n");
const sitemap = gamesSitemap(pages.map((page) => page.path), lastmod).replace("</urlset>", `${fnatiBlock}\n${manualBlock}\n</urlset>`);
await writeFile(path.join(root, "games/sitemap.xml"), sitemap);
await writeFile(path.join(root, "sitemap.xml"), sitemapIndex());
console.log(`Wrote ${pages.length} Plibli pages`);

// Once plibli.com is live (scripts/plibli-site.json -> live: true) the old anlap26.github.io/games/* pages get a
// canonical + instant redirect to the same path on plibli.com. The deployable plibli.com copy is made by
// scripts/publish-plibli.mjs (run by the anlap26/plibli deploy workflow), not here.
const siteConfig = await readConfig(root);
if (siteConfig.live) console.log(`Legacy pages pointed at ${siteConfig.domain}: ${await legacyPass(root, siteConfig.domain)}`);

// Hand-built growth pages (tools, small-game codes, quiz, daily puzzle, links hub) stay in the sitemap after rebuilds.
await import("./growth/restore.mjs");
