import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { buildGamesSite, esc, FNATI_GUIDES, MANUAL_PAGES } from "../scripts/games-render.mjs";

const data = JSON.parse(await readFile(new URL("../games/data/releases.json", import.meta.url), "utf8"));
const readData = async (name) => JSON.parse(await readFile(new URL(`../games/data/${name}`, import.meta.url), "utf8"));
const extras = { freeGames: await readData("free-games.json"), codes: await readData("codes.json") };
const site = buildGamesSite(data, { extras });
const pages = new Map(site.pages.map((page) => [page.path, page]));

test("streetdate pages are unique, linked, and labelled", () => {
  assert.ok(site.pages.length > 80);
  const hrefs = new Set([...site.pages.map((page) => page.path), ...FNATI_GUIDES.map((guide) => guide.path), ...MANUAL_PAGES.map((entry) => entry.path), "/games/privacy/"]);
  for (const page of site.pages) {
    assert.match(page.html, /rel="canonical" href="https:\/\/anlap26\.github\.io\/games\//);
    assert.match(page.html, /Last updated \d{1,2} [A-Z][a-z]+ \d{4}/);
    assert.doesNotMatch(page.html, /gamespot|gabe gurwin|betting|casino|odds/i);
    assert.equal(page.html.includes("undefined"), false, page.path);
    for (const match of page.html.matchAll(/href="(\/games\/[^"]+)"/g)) {
      const href = match[1].split("?")[0].split("#")[0];
      if (href.endsWith(".css") || href.endsWith(".js") || href.endsWith(".svg") || href.endsWith(".png") || href.endsWith(".xml") || href.endsWith(".ico") || href.endsWith(".webmanifest")) continue;
      assert.ok(hrefs.has(href), `${page.path} -> ${href}`);
    }
  }
});

test("gta, fable, duskbloods and witcher dates stay honest", () => {
  const gta = pages.get("/games/games/gta-6/").html;
  assert.match(gta, /19 November 2026/);
  assert.match(gta, /VideoGame/);
  assert.match(gta, /PC remains unannounced|has not been announced/);
  assert.match(gta, /6 November 2025/);
  assert.match(gta, /tag=cynews24-21/);
  assert.match(gta, /rel="sponsored nofollow noopener"/);

  const fable = pages.get("/games/games/fable/").html;
  assert.match(fable, /23 February 2027/);
  assert.match(fable, /Playground Games/);

  const dusk = pages.get("/games/games/the-duskbloods/").html;
  assert.match(dusk, /2027/);
  assert.match(dusk, /TBA|no day/i);
  assert.match(dusk, /29 October 2026/);

  const witcher = pages.get("/games/questions/the-witcher-4-release-date/").html;
  assert.match(witcher, /FAQPage/);
  assert.match(witcher, /2028/);
  assert.match(witcher, /When does The Witcher 4 come out/);
});

test("week, month and platform routes exist", () => {
  assert.ok(pages.has("/games/this-week/"));
  assert.ok(pages.has("/games/this-month/"));
  assert.ok(pages.has("/games/calendar/2026/november/"));
  assert.ok(pages.has("/games/calendar/2026/december/"));
  assert.ok(pages.has("/games/platforms/ps5/"));
  assert.ok(pages.has("/games/platforms/switch-2/"));
  assert.ok(pages.has("/games/genres/horror/"));
  assert.ok(pages.has("/games/most-anticipated/"));
  assert.match(pages.get("/games/this-week/").html, /Path of Exile 2/);
  assert.match(pages.get("/games/calendar/2026/november/").html, /Grand Theft Auto VI/);
  assert.equal(esc(`A & B < "c"`), "A &amp; B &lt; &quot;c&quot;");
});

test("fnati guides are linked from home, nav, footer and horror", () => {
  const home = pages.get("/games/").html;
  const horror = pages.get("/games/genres/horror/").html;
  assert.match(home, /href="\/games\/fnati\/"/);
  assert.match(home, /FNATI remake guides/);
  assert.match(horror, /href="\/games\/fnati\/"/);
  assert.match(horror, /Five Nights at Treasure Island/);
  assert.match(home, /<nav class="nav"[^>]*>[\s\S]*href="\/games\/fnati\/"/);
  assert.match(home, /FNATI release date/);
  for (const guide of FNATI_GUIDES) {
    assert.match(home, new RegExp(guide.path.replaceAll("/", "\\/")));
    assert.match(horror, new RegExp(guide.path.replaceAll("/", "\\/")));
  }
});

test("week block follows the build date and anticipated list drops released games", () => {
  const later = buildGamesSite(data, { today: "2027-01-27", extras });
  const home = later.pages.find((page) => page.path === "/games/").html;
  assert.match(home, /25–31 January 2027/);
  assert.match(home, /Metroid Ravenous/);
  assert.doesNotMatch(home, /data-release="2026-12-1\d"[^>]*>[\s\S]{0,200}cover-name/);
  const ranks = home.match(/<aside class="rank">[\s\S]*?<\/aside>/)[0];
  assert.doesNotMatch(ranks, /Grand Theft Auto VI/);
  const anticipated = pages.get("/games/most-anticipated/").html;
  assert.match(anticipated, /Already out[\s\S]*Grand Theft Auto VI/);
  assert.match(home, /data-week-list/);
  assert.match(home, /Asia\/Nicosia/);
});

test("free games and codes pages have schema, sources and related links", () => {
  const free = pages.get("/games/free-games-this-week/").html;
  assert.match(free, /<title>Free Games This Week/);
  assert.match(free, /"@type":"Article"/);
  assert.match(free, /"@type":"FAQPage"/);
  assert.match(free, /Skull and Bones/);
  assert.match(free, /blog\.playstation\.com/);
  assert.match(free, /news\.xbox\.com/);
  assert.match(free, /related:start/);
  const hub = pages.get("/games/codes/").html;
  assert.match(hub, /"@type":"CollectionPage"/);
  for (const game of extras.codes.games) {
    const html = pages.get(`/games/codes/${game.id}-codes/`).html;
    assert.match(html, /"@type":"ItemList"/);
    assert.match(html, /checked \d+ December 2026/);
    for (const code of game.codes) assert.ok(html.includes(code.code), `${game.id} ${code.code}`);
    assert.match(html, /related:start/);
  }
});
