// Plibli quality pass (1 Jan 2027, AdSense "Low value content" cleanup).
// Runs at the end of every build (legacyPass in plibli-site.mjs), after pages are generated, so the rules survive rebuilds.
//  1. Repoints links to pages that no longer exist (e.g. /games/calendar/pc/2026-12/, dropped once December 2026 ended).
//  2. Marks near-duplicate /games/questions/* pages and thin listing pages (2 or fewer games) noindex,follow
//     and leaves them out of games/sitemap.xml. Pages stay live for visitors.
//  3. Adds a short "Gear and gift cards" Amazon block (existing tag) to codes pages and Genshin calculators.
// Hand-built growth pages (new tools, quiz, puzzle, small-game codes) are never modified, only skipped.
import { readdir, readFile, writeFile, stat } from "node:fs/promises";
import path from "node:path";

const AMAZON_TAG = "cynews24-21";

// Missing page -> existing page that replaces it, with the link text to use.
const MOVED = {
  "/games/calendar/pc/2026-12/": { to: "/games/calendar/2026/december/", label: "December 2026 game releases" },
};

const exists = async (p) => { try { await stat(p); return true; } catch { return false; } };

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else yield full;
  }
}

function amazonUrl(query) {
  const url = new URL("https://www.amazon.de/s");
  url.searchParams.set("k", query);
  url.searchParams.set("tag", AMAZON_TAG);
  return url.toString().replace(/&/g, "&amp;");
}

const GEAR_LINKS = [
  ["PlayStation Store gift cards", "PlayStation Store Gift Card"],
  ["Xbox gift cards", "Xbox Gift Card"],
  ["Nintendo eShop cards", "Nintendo eShop Card"],
  ["Gaming headsets", "Gaming Headset"],
  ["Controllers", "Gaming Controller"],
];

function gearBlock() {
  const links = GEAR_LINKS.map(([label, q]) => `<a href="${amazonUrl(q)}" rel="sponsored nofollow noopener" target="_blank">${label}</a>`).join("");
  return `<!-- gear:start --><aside class="gear-block" aria-label="Gear and gift cards"><p class="gear-kicker">Gear and gift cards</p><p class="gear-title">Gift cards and gaming gear on Amazon</p><nav class="gear-links">${links}</nav><p class="gear-note">Affiliate links: Plibli may earn a small commission at no extra cost to you. Gift cards are sold by Amazon or the platform holder; check the region and platform before buying.</p></aside><!-- gear:end -->`;
}

const GEAR_CSS = `
/* gear:css:start */
.gear-block{margin:1.25rem 0 .5rem;padding:.9rem 1.1rem;border-radius:1rem;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.04)}
.gear-kicker{margin:0 0 .15rem;font-size:.72rem;font-weight:800;letter-spacing:.14em;text-transform:uppercase;opacity:.75}
.gear-title{margin:0 0 .5rem;font-weight:700}
.gear-links{display:flex;flex-wrap:wrap;gap:.45rem}
.gear-links a{display:inline-block;padding:.35rem .75rem;border-radius:999px;border:1px solid rgba(255,255,255,.22);text-decoration:none}
.gear-note{margin:.55rem 0 0;font-size:.82rem;opacity:.75}
/* gear:css:end */
`;

// Pages that get the gear block. Wish calculator is left to the growth work; new tool pages are not listed.
const GEAR_PAGES = new Set([
  "codes/index.html",
  "codes/genshin-impact-codes/index.html",
  "codes/honkai-star-rail-codes/index.html",
  "codes/zenless-zone-zero-codes/index.html",
  "codes/blox-fruits-codes/index.html",
  "genshin-pity-calculator/index.html",
  "genshin-pull-calculator/index.html",
  "genshin-primogem-calculator/index.html",
]);

function gameCount(html) {
  return new Set([...html.matchAll(/href="\/games\/games\/([a-z0-9-]+)\/"/g)].map((m) => m[1])).size;
}

function shouldNoindex(rel, html) {
  if (/^questions\/[^/]+\/index\.html$/.test(rel)) return true; // near-duplicate of the game's own release-date page
  const listing = /^(calendar\/.+|genres\/[^/]+|platforms\/[^/]+)\/index\.html$/.test(rel);
  if (!listing) return false;
  return gameCount(html) <= 2; // thin listing: two or fewer games
}

function setNoindex(html) {
  if (/<meta name="robots" content="[^"]*noindex/.test(html)) return html;
  if (/<meta name="robots" content="[^"]*">/.test(html)) return html.replace(/<meta name="robots" content="[^"]*">/, '<meta name="robots" content="noindex,follow">');
  return html.replace(/<link rel="canonical"/, '<meta name="robots" content="noindex,follow">\n<link rel="canonical"');
}

function clearNoindex(html) {
  // Only remove the tag this pass adds, so a page that grows past the limit becomes indexable again.
  return html.replace(/<meta name="robots" content="noindex,follow">\n?/, "");
}

export async function qualityPass(root) {
  const src = path.join(root, "games");
  const report = { relinked: 0, noindex: [], gear: 0, sitemapRemoved: 0 };
  const noindexPaths = new Set();
  for await (const file of walk(src)) {
    if (path.extname(file) !== ".html") continue;
    const rel = path.relative(src, file).split(path.sep).join("/");
    if (rel.startsWith("play/portal-builds/") || rel.startsWith("google")) continue;
    let html = await readFile(file, "utf8");
    const before = html;

    for (const [from, { to, label }] of Object.entries(MOVED)) {
      const target = path.join(src, from.replace(/^\/games\//, ""), "index.html");
      if (await exists(target)) continue; // the page is back, keep links to it
      const re = new RegExp(`<a href="${from.replace(/\//g, "\\/")}">[^<]*</a>`, "g");
      html = html.replace(re, () => { report.relinked++; return `<a href="${to}">${label}</a>`; });
      html = html.replaceAll(`"${from}"`, `"${to}"`);
    }

    const isGrowth = /^codes\/(?!index\.html$|genshin-impact-codes\/|honkai-star-rail-codes\/|zenless-zone-zero-codes\/|blox-fruits-codes\/)/.test(rel);
    if (!isGrowth) {
      const want = shouldNoindex(rel, html);
      const had = html.includes('<meta name="robots" content="noindex,follow">');
      if (want) { html = setNoindex(html); report.noindex.push("/" + rel.replace(/index\.html$/, "")); }
      else if (had && !rel.startsWith("questions/")) html = clearNoindex(html);
      if (want) noindexPaths.add("/games/" + rel.replace(/index\.html$/, ""));
    }

    if (GEAR_PAGES.has(rel)) {
      html = html.replace(/<!-- gear:start -->[\s\S]*?<!-- gear:end -->\n?/, "");
      const block = gearBlock();
      if (html.includes('<section class="gw-more"')) html = html.replace('<section class="gw-more"', block + '\n<section class="gw-more"');
      else if (html.includes("<!-- related:start -->")) html = html.replace("<!-- related:start -->", block + "\n        <!-- related:start -->");
      else html = html.replace("</main>", block + "\n</main>");
      report.gear++;
    }

    if (html !== before) await writeFile(file, html);
  }

  const cssFile = path.join(src, "styles.css");
  let css = await readFile(cssFile, "utf8");
  css = css.replace(/\n?\/\* gear:css:start \*\/[\s\S]*?\/\* gear:css:end \*\/\n?/, "\n");
  await writeFile(cssFile, css.trimEnd() + "\n" + GEAR_CSS);

  const smFile = path.join(src, "sitemap.xml");
  const sm = await readFile(smFile, "utf8");
  const kept = sm.split("\n").filter((line) => {
    const m = line.match(/<loc>https:\/\/[^/]+(\/games\/[^<]*)<\/loc>/);
    if (m && noindexPaths.has(m[1])) { report.sitemapRemoved++; return false; }
    return true;
  });
  await writeFile(smFile, kept.join("\n"));
  return report;
}
