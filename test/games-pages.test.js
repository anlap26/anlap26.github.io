import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { codesAnnounceHtml, codesCheckedYmd } from "../scripts/games-extras.mjs";
import { buildGamesSite, esc, FNATI_GUIDES, MANUAL_PAGES, withTimeZone } from "../scripts/games-render.mjs";

const data = JSON.parse(await readFile(new URL("../games/data/releases.json", import.meta.url), "utf8"));
const readData = async (name) => JSON.parse(await readFile(new URL(`../games/data/${name}`, import.meta.url), "utf8"));
const extras = { freeGames: await readData("free-games.json"), codes: await readData("codes.json") };
const site = buildGamesSite(data, { extras });
const pages = new Map(site.pages.map((page) => [page.path, page]));
const smallGames = JSON.parse(await readFile(new URL("../scripts/growth/small_codes.json", import.meta.url), "utf8"));

test("header brand is the anime emblem", () => {
  for (const path of ["/games/", "/games/codes/", "/games/games/gta-6/"]) {
    const html = pages.get(path).html;
    assert.match(html, /class="logo-mark"[^>]*alt="Plibli"/);
    assert.match(html, /srcset="\/games\/logo-mark\.webp"/);
    assert.match(html, /src="\/games\/logo-mark\.png"/);
    assert.doesNotMatch(html, /<span class="logo">/);
    assert.match(html, /href="\/games\/favicon\.svg"/);
    assert.match(html, /href="\/games\/apple-touch-icon\.png"/);
  }
});

test("plibli pages are unique, linked, and labelled", () => {
  assert.ok(site.pages.length > 80);
  const hrefs = new Set([...site.pages.map((page) => page.path), ...FNATI_GUIDES.map((guide) => guide.path), ...MANUAL_PAGES.map((entry) => entry.path), ...smallGames.map((game) => `/games/codes/${game.slug}/`), "/games/codes/roblox/", "/games/privacy/"]);
  for (const page of site.pages) {
    assert.match(page.html, /rel="canonical" href="https:\/\/anlap26\.github\.io\/games\//);
    assert.match(page.html, /Last updated \d{1,2} [A-Z][a-z]+ \d{4}/);
    assert.doesNotMatch(page.html, /gamespot|gabe gurwin|betting|casino|odds/i);
    assert.equal(page.html.includes("undefined"), false, page.path);
    for (const match of page.html.matchAll(/href="(\/games\/[^"]+)"/g)) {
      const href = match[1].split("?")[0].split("#")[0];
      if (href.endsWith(".css") || href.endsWith(".js") || href.endsWith(".svg") || href.endsWith(".png") || href.endsWith(".webp") || href.endsWith(".xml") || href.endsWith(".ico") || href.endsWith(".webmanifest")) continue;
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
  assert.match(free, /<title>Free games this week \(/);
  assert.match(free, /"@type":"Article"/);
  assert.match(free, /"@type":"FAQPage"/);
  assert.match(free, /Epic Games Store/);
  assert.match(free, /blog\.playstation\.com/);
  assert.match(free, /news\.xbox\.com/);
  assert.match(free, /related:start/);
  const hub = pages.get("/games/codes/").html;
  assert.match(hub, /"@type":"CollectionPage"/);
  for (const game of extras.codes.games) {
    const html = pages.get(`/games/codes/${game.id}-codes/`).html;
    assert.match(html, /"@type":"ItemList"/);
    const checked = extras.codes.checked;
    const months = ["January","February","March","April","May","June","July","August","September","October","November","December"];
    const [year, month] = checked.split("-");
    assert.match(html, new RegExp(`checked \\d+ ${months[Number(month) - 1]} ${year}`));
    for (const code of game.codes) assert.ok(html.includes(code.code), `${game.id} ${code.code}`);
    assert.match(html, /related:start/);
  }
});

test("codes pages use the colorful 3D layout and one-click copy buttons", () => {
  const hub = pages.get("/games/codes/").html;
  assert.match(hub, /class="codes-page"/);
  assert.match(hub, /codes-hero-hub/);
  assert.match(hub, /codes-hero|codes-grid|codes-card|<main/);
  assert.match(hub, /\/games\/art\/codes\/chest-hero\.webp/);
  assert.match(hub, /alt="Glowing golden 3D treasure chest bursting with gems, stars, and coins"/);
  assert.match(hub, /width="704" height="1280"/);
  const main = (html) => html.slice(html.indexOf("<main"), html.indexOf("</main>"));
  assert.doesNotMatch(main(hub), /Cyprus|Limassol/);
  const art = {
    "genshin-impact": "genshin.webp",
    "honkai-star-rail": "hsr.webp",
    "zenless-zone-zero": "zzz.webp",
    "blox-fruits": "blox.webp",
  };
  for (const game of extras.codes.games) {
    assert.match(hub, new RegExp(`/games/art/codes/${art[game.id]}`));
    const html = pages.get(`/games/codes/${game.id}-codes/`).html;
    assert.match(html, /codes-hero-game/);
    assert.match(html, new RegExp(`/games/art/codes/${art[game.id]}`));
    assert.match(html, /class="code-copy"/);
    assert.equal((html.match(/class="code-copy"/g) || []).length, game.codes.length);
    assert.doesNotMatch(main(html), /Cyprus|Limassol/);
    for (const code of game.codes) assert.match(html, new RegExp(`aria-label="Copy code ${code.code}"`));
  }
});

test("LootBar top-up uses a sponsored link and stays off Blox Fruits", () => {
  const url = "https://www.lootbar.com/a/1mIZ3v";
  const link = `<a class="lootbar-cta" href="${url}" target="_blank" rel="sponsored noopener noreferrer">`;
  const note = "Affiliate link — Plibli may earn a small commission at no extra cost to you.";
  const hub = pages.get("/games/codes/").html;
  assert.match(hub, /class="lootbar-banner"/);
  assert.ok(hub.indexOf("codes-grid") < hub.indexOf("lootbar-banner"));
  assert.ok(hub.indexOf("lootbar-banner") < hub.indexOf('class="faq"'));
  assert.match(hub, /Need more Primogems, Stellar Jade, or Polychrome\?/);
  assert.ok(hub.includes(link));
  assert.ok(hub.includes(note));
  const headings = {
    "genshin-impact": "Need more Primogems?",
    "honkai-star-rail": "Need more Stellar Jade?",
    "zenless-zone-zero": "Need more Polychrome?",
  };
  for (const [id, heading] of Object.entries(headings)) {
    const html = pages.get(`/games/codes/${id}-codes/`).html;
    assert.ok(html.includes(heading), id);
    assert.ok(html.includes(link), id);
    assert.ok(html.includes(note), id);
    assert.match(html, /rel="sponsored noopener noreferrer"/);
    assert.ok(html.indexOf('class="codes"') < html.indexOf("lootbar-card"));
    assert.ok(html.indexOf("lootbar-card") < html.indexOf("How to redeem"));
  }
  const blox = pages.get("/games/codes/blox-fruits-codes/").html;
  assert.doesNotMatch(blox, /lootbar\.com/);
  assert.doesNotMatch(blox, /Cyprus|Limassol/);
});

test("Blox Fruits codes page links to official Roblox Gift Cards on Amazon", () => {
  const html = pages.get("/games/codes/blox-fruits-codes/").html;
  const href = "https://www.amazon.de/s?k=Roblox+Gift+Card&amp;tag=cynews24-21";
  const link = `<a class="lootbar-cta" href="${href}" target="_blank" rel="sponsored noopener noreferrer">Get Roblox Gift Cards on Amazon →</a>`;
  assert.match(html, /class="lootbar-card"/);
  assert.match(html, /Need Robux for Blox Fruits gamepasses or fruit notifier\?/);
  assert.match(html, /official Roblox Gift Card on Amazon/);
  assert.ok(html.includes(link));
  assert.ok(html.includes("Affiliate link — we may earn a small commission at no extra cost to you."));
  assert.ok(html.indexOf('class="codes"') < html.indexOf("lootbar-card"));
  assert.ok(html.indexOf("lootbar-card") < html.indexOf("How to redeem"));
  assert.doesNotMatch(html, /\/dp\/[A-Z0-9]{10}/);
  for (const id of ["genshin-impact", "honkai-star-rail", "zenless-zone-zero"]) {
    assert.doesNotMatch(pages.get(`/games/codes/${id}-codes/`).html, /Roblox Gift Card/);
  }
});

test("codes headline follows the latest check, not the day the codes were added", () => {
  const html = codesAnnounceHtml({
    checked: "2026-12-18",
    announce: { date: "2026-12-14", games: [{ id: "genshin-impact", codes: ["ABC"] }] },
    games: [{ id: "genshin-impact", name: "Genshin Impact" }],
  }, (value) => value);
  assert.match(html, /Active codes — checked 18 December 2026/);
  assert.doesNotMatch(html, /checked 14 December/);
  assert.match(html, /added 14 Dec/);
  assert.match(html, /\/games\/data\/codes\.json/);
  assert.equal(codesCheckedYmd({ checked: "2026-12-14T22:30:00Z" }), "2026-12-15");
  const home = pages.get("/games/").html;
  assert.doesNotMatch(home, /checked 14 December/);
});

test("about, contact and privacy pages are in the footer and the sitemap set", () => {
  for (const path of ["/games/about/", "/games/contact/", "/games/privacy/"]) {
    assert.ok(pages.has(path), path);
    const html = pages.get(path).html;
    assert.match(html, /Last updated 18 December 2026|last updated on 18 December 2026|updated on 18 December 2026/);
    assert.doesNotMatch(html, /Cyprus|Limassol/);
    assert.match(html, /href="\/games\/about\/"/);
    assert.match(html, /href="\/games\/contact\/"/);
    assert.match(html, /gaming stores, digital key shops, and game top-up or gift-card partners/);
  }
  const about = pages.get("/games/about/").html;
  assert.match(about, /independent gaming hub/);
  assert.match(about, /at least two independent code trackers/);
  assert.match(about, /Editorial independence/);
  const contact = pages.get("/games/contact/").html;
  assert.match(contact, /https:\/\/github.com\/anlap26\/anlap26\.github\.io\/issues\/new/);
  assert.match(contact, /Press/);
  assert.match(contact, /sponsorship/i);
  assert.doesNotMatch(contact, /mailto:/);
  const privacy = pages.get("/games/privacy/").html;
  assert.match(privacy, /GoatCounter/);
  assert.match(privacy, /cookieless/i);
  assert.match(privacy, /Google AdSense/);
  assert.match(privacy, /Google-certified consent management platform/);
  assert.match(privacy, /United Kingdom/);
  assert.match(privacy, /Switzerland/);
  const home = pages.get("/games/").html;
  assert.match(home, /href="\/games\/about\/"/);
  assert.match(home, /href="\/games\/contact\/"/);
  assert.match(home, /game top-up or gift-card partners/);
});

test("VideoObject uploadDate always has a timezone offset", () => {
  assert.equal(withTimeZone("2026-12-12"), "2026-12-12T00:00:00Z");
  assert.equal(withTimeZone("2026-12-12T21:41:36"), "2026-12-12T21:41:36Z");
  assert.equal(withTimeZone("2026-05-12T18:00:28-07:00"), "2026-05-12T18:00:28-07:00");
  assert.equal(withTimeZone("2023-12-04T15:07:10-08:00"), "2023-12-04T15:07:10-08:00");
  const gta = pages.get("/games/games/gta-6/").html;
  assert.match(gta, /"uploadDate":"2023-12-04T15:07:10-08:00"/);
  assert.match(gta, /"description":"Grand Theft Auto VI Trailer 1, the official video for Grand Theft Auto VI."/);
});
