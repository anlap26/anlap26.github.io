import { buildExtraPages, EXTRA_NAV, codesAnnounceHtml } from "./games-extras.mjs";

const HOST = "https://anlap26.github.io";
let UPDATED = "25 November 2026";
export const TIME_ZONE = "Asia/Nicosia";

// Today in Cyprus time as YYYY-MM-DD.
export function todayIn(timeZone = TIME_ZONE, now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now).map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
const AMAZON_TAG = "cynews24-21";
const AFFILIATE_NOTICE = "Some links are affiliate links. Amazon.de links use affiliate tag cynews24-21. Pages may also link to gaming stores, digital key shops, and game top-up or gift-card partners. If you buy through an affiliate link, Plibli may earn a commission at no extra cost to you. The merchant sets the price. This site does not list wagers. Cover art on calendar pages is generated pattern art, not publisher key art.";
const DISCLOSURE = `Plibli is not affiliated with Sony, Microsoft, Nintendo, or the studios named on these pages. ${AFFILIATE_NOTICE}`;

export const PLATFORMS = {
  ps5: { name: "PlayStation 5", short: "PS5", amazon: "PlayStation 5 console" },
  "xbox-series": { name: "Xbox Series X|S", short: "Xbox Series X|S", amazon: "Xbox Series X console" },
  "switch-2": { name: "Nintendo Switch 2", short: "Switch 2", amazon: "Nintendo Switch 2 console" },
  switch: { name: "Nintendo Switch", short: "Switch", amazon: "Nintendo Switch console" },
  pc: { name: "PC", short: "PC" },
  mobile: { name: "Mobile", short: "Mobile" },
};

export const GENRES = {
  action: { name: "Action", blurb: "Action games dated in this calendar, from character brawlers to arcade combat." },
  "action-adventure": { name: "Action-adventure", blurb: "Story-led action games with exploration, including open-world releases and cinematic adventures." },
  rpg: { name: "Role-playing", blurb: "Role-playing games with a public release date, from party-based RPGs to action hybrids." },
  racing: { name: "Racing", blurb: "Racing games with a dated launch on console or PC." },
  sports: { name: "Sports", blurb: "Sports simulations and arcade sports games, including annual editions." },
  horror: { name: "Horror", blurb: "Horror releases, including survival horror and quieter dread games." },
  shooter: { name: "Shooter", blurb: "First- and third-person shooters with a public date or a stated window." },
  fighting: { name: "Fighting", blurb: "Fighting games scheduled or already released in this calendar." },
  strategy: { name: "Strategy", blurb: "Strategy, tactics and management-leaning games with a public date." },
  simulation: { name: "Simulation", blurb: "Life sims, sandboxes and other simulation games people are waiting on." },
  platformer: { name: "Platformer", blurb: "Platformers and precision action games with a known or windowed date." },
  puzzle: { name: "Puzzle", blurb: "Puzzle and adventure-puzzle games in the notable-release calendar." },
  survival: { name: "Survival", blurb: "Survival and crafting games, including early-access launches." },
};

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const CONFIDENCE = new Set(["confirmed", "scheduled", "window", "tba"]);
const PRECISION = new Set(["day", "month", "year", "none"]);
const KIND = new Set(["release", "port", "early-access", "expansion", "full-release"]);

// Hand-written Plibli pages outside the generated folders (survive rebuilds).
export const MANUAL_PAGES = [
  { path: "/games/path-of-exile-2-release-time/", lastmod: "2026-12-10" },
  { path: "/games/game-awards-2026/", lastmod: "2026-12-11" },
  { path: "/games/play/orbit-gap/", lastmod: "2026-12-12" },
  { path: "/games/play/pava-frost-rush/", lastmod: "2026-12-18" },
  { path: "/games/play/pava-run/", lastmod: "2026-12-17" },
  { path: "/games/play/pavas-ice-rush/", lastmod: "2026-12-16" },
  { path: "/games/play/pava-on-ice/", lastmod: "2026-12-17" },
  { path: "/games/play/dragon-maze/", lastmod: "2026-12-17" },
  { path: "/games/play/anna-and-the-dragon-2/", lastmod: "2027-01-01" },
  { path: "/games/roblox-username-generator/", lastmod: "2026-12-25" },
  { path: "/games/roblox-usernames-for-girls/", lastmod: "2026-12-25" },
  { path: "/games/roblox-usernames-for-boys/", lastmod: "2026-12-25" },
  { path: "/games/aesthetic-roblox-usernames/", lastmod: "2026-12-25" },
  { path: "/games/cute-roblox-usernames/", lastmod: "2026-12-25" },
  { path: "/games/y2k-roblox-usernames/", lastmod: "2026-12-25" },
  { path: "/games/4-letter-roblox-usernames/", lastmod: "2026-12-25" },
  { path: "/games/genshin-wish-calculator/", lastmod: "2026-12-25" },
  { path: "/games/genshin-pity-calculator/", lastmod: "2026-12-25" },
  { path: "/games/genshin-pull-calculator/", lastmod: "2026-12-25" },
  { path: "/games/genshin-primogem-calculator/", lastmod: "2026-12-25" },
];

export const FNATI_GUIDES = [
  { path: "/games/fnati/", lastmod: "2026-12-12", label: "FNATI 2026 release date", blurb: "Remake status, delays and what Radiance Team has confirmed." },
  { path: "/games/fnati/remake/", lastmod: "2026-12-17", label: "FNATI remake: what's new", blurb: "Remake versus the 2020 original, trailer and team." },
  { path: "/games/fnati/characters/", label: "Characters and mechanics", blurb: "How to beat Photo-Negative Mickey, Oswald and The Face." },
  { path: "/games/fnati/endings-secrets/", label: "Walkthrough, ending and secrets", blurb: "Nights 1–6, Pirate Caverns, vault code and a checklist." },
  { path: "/games/fnati/download-pc-android/", label: "Download on PC and Android", blurb: "Official Game Jolt links, requirements and launch errors." },
  { path: "/games/fnati/story-lore/", lastmod: "2026-12-17", label: "Story and lore", blurb: "Discovery Island, Abandoned by Disney and Oblitus Casa." },
  { path: "/games/fnaf-name-generator/", label: "FNaF name generator", blurb: "Animatronic, pizzeria and gamer-tag names for your OC." },
];


export function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function jsonScript(data) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

function abs(path) {
  return `${HOST}${path}`;
}

function utcDate(ymd) {
  const [year, month, day] = ymd.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function addDays(ymd, count) {
  const date = utcDate(ymd);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

export function weekRange(ymd) {
  const date = utcDate(ymd);
  const weekday = date.getUTCDay();
  const mondayOffset = weekday === 0 ? -6 : 1 - weekday;
  const start = addDays(ymd, mondayOffset);
  return { start, end: addDays(start, 6) };
}

function monthKey(ymd) {
  return ymd.slice(0, 7);
}

function yearOf(ymd) {
  return ymd.slice(0, 4);
}

export function formatWhen(release) {
  if (!release || release.precision === "none" || !release.date) return "TBA";
  if (release.precision === "year") return release.date.slice(0, 4);
  if (release.precision === "month") {
    const [year, month] = release.date.split("-");
    return `${MONTHS[Number(month) - 1]} ${year}`;
  }
  const date = utcDate(release.date);
  return `${WEEKDAYS[date.getUTCDay()]} ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

export function formatDay(ymd) {
  const date = utcDate(ymd);
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

export function formatShort(ymd) {
  const date = utcDate(ymd);
  const mon = MONTHS[date.getUTCMonth()].slice(0, 3);
  return `${date.getUTCDate()} ${mon}`;
}

function formatSpan(start, end) {
  const from = utcDate(start);
  const to = utcDate(end);
  if (from.getUTCMonth() === to.getUTCMonth() && from.getUTCFullYear() === to.getUTCFullYear()) {
    return `${from.getUTCDate()}–${to.getUTCDate()} ${MONTHS[to.getUTCMonth()]} ${to.getUTCFullYear()}`;
  }
  return `${formatDay(start)} – ${formatDay(end)}`;
}

function confidenceLabel(confidence) {
  if (confidence === "confirmed") return "Confirmed";
  if (confidence === "scheduled") return "Scheduled";
  if (confidence === "window") return "Window";
  return "TBA";
}

function compareRelease(a, b) {
  const rank = { day: 0, month: 1, year: 2, none: 3 };
  const ad = a.date || "9999-99-99";
  const bd = b.date || "9999-99-99";
  if (ad !== bd) return ad < bd ? -1 : 1;
  return rank[a.precision] - rank[b.precision];
}

function platformNames(ids) {
  return ids.map((id) => PLATFORMS[id].name);
}

function platformShort(ids) {
  return ids.map((id) => PLATFORMS[id].short).join(" · ");
}

export function queryLabel(game) {
  const alias = game.aka?.[0];
  if (alias && alias.length < game.name.length && !/reboot|remake|edition/i.test(alias)) return alias;
  return game.name;
}

function amazonSearch(query) {
  const url = new URL("https://www.amazon.de/s");
  url.searchParams.set("k", query);
  url.searchParams.set("tag", AMAZON_TAG);
  return url.toString();
}

function isHttp(url) {
  return typeof url === "string" && /^https:\/\/[^\s]+$/i.test(url);
}

export function validateReleaseData(data) {
  const errors = [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.asOf || "")) errors.push("asOf must be YYYY-MM-DD");
  if (!Array.isArray(data.games) || data.games.length < 20) errors.push("expected a substantial games list");
  const ids = new Set();
  const names = new Set();
  for (const game of data.games || []) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(game.id || "")) errors.push(`bad id ${game.id}`);
    if (ids.has(game.id)) errors.push(`duplicate id ${game.id}`);
    ids.add(game.id);
    if (!game.name || names.has(game.name)) errors.push(`duplicate or empty name ${game.name}`);
    names.add(game.name);
    if ((game.blurb || "").trim().length < 120) errors.push(`blurb too short ${game.id}`);
    if (/gamespot|gabe gurwin|lorem|todo|placeholder/i.test(game.blurb)) errors.push(`blurb looks copied or unfinished ${game.id}`);
    for (const genre of game.genres || []) {
      if (!GENRES[genre]) errors.push(`unknown genre ${genre} on ${game.id}`);
    }
    if (!game.genres?.length) errors.push(`no genre ${game.id}`);
    if (!Array.isArray(game.releases) || !game.releases.length) errors.push(`no releases ${game.id}`);
    for (const release of game.releases || []) {
      if (!CONFIDENCE.has(release.confidence)) errors.push(`confidence ${game.id}`);
      if (!PRECISION.has(release.precision)) errors.push(`precision ${game.id}`);
      if (!KIND.has(release.kind)) errors.push(`kind ${game.id}`);
      for (const platform of release.platforms || []) {
        if (!PLATFORMS[platform]) errors.push(`platform ${platform} on ${game.id}`);
      }
      if (release.precision === "day" && !/^\d{4}-\d{2}-\d{2}$/.test(release.date || "")) errors.push(`day date ${game.id}`);
      if (release.precision === "month" && !/^\d{4}-\d{2}$/.test(release.date || "")) errors.push(`month date ${game.id}`);
      if (release.precision === "year" && !/^\d{4}$/.test(release.date || "")) errors.push(`year date ${game.id}`);
      if (release.precision === "none" && release.date) errors.push(`tba should not have a date ${game.id}`);
      if ((release.confidence === "tba" || release.confidence === "window") && release.precision === "day") {
        errors.push(`window/tba cannot be a locked day ${game.id}`);
      }
    }
    for (const source of game.sources || []) {
      if (!isHttp(source.url)) errors.push(`bad source url ${game.id}`);
    }
    if (game.official && !isHttp(game.official)) errors.push(`bad official url ${game.id}`);
    if (game.trailer && !isHttp(game.trailer)) errors.push(`bad trailer url ${game.id}`);
  }
  if (errors.length) {
    const error = new Error(errors.slice(0, 12).join("; "));
    error.errors = errors;
    throw error;
  }
}

function normalizedReleases(game) {
  return game.releases.map((release) => ({
    ...release,
    date: release.precision === "month" ? `${release.date}-01` : release.precision === "year" ? `${release.date}-01-01` : release.date || "",
    rawDate: release.date || "",
  }));
}

function headline(game, asOf) {
  const releases = normalizedReleases(game);
  const future = releases
    .filter((release) => release.precision === "day" && release.date >= asOf)
    .sort(compareRelease);
  if (future.length) return future[0];
  const past = releases
    .filter((release) => release.precision === "day" && release.date < asOf)
    .sort((a, b) => compareRelease(b, a));
  if (past.length) return past[0];
  return releases.sort(compareRelease)[0];
}

function statusOf(game, asOf) {
  const lead = headline(game, asOf);
  const futureDay = normalizedReleases(game).some((release) => release.precision === "day" && release.date >= asOf);
  const pastDay = normalizedReleases(game).some((release) => release.precision === "day" && release.date < asOf);
  if (pastDay && futureDay) return { code: "partial", label: "Out, more platforms dated" };
  if (lead.precision !== "day") {
    if (lead.confidence === "tba" || lead.precision === "none") return { code: "tba", label: "TBA" };
    const year = String(lead.rawDate || lead.date || "").slice(0, 4);
    return { code: "window", label: year ? `${year}, no day` : "Window" };
  }
  if (lead.date >= asOf) {
    if (lead.kind === "early-access") return { code: "early", label: "Early access dated" };
    return { code: lead.confidence === "confirmed" ? "upcoming" : "scheduled", label: lead.confidence === "confirmed" ? "Upcoming" : "Scheduled" };
  }
  if (lead.kind === "early-access") return { code: "early", label: "Early access" };
  if (pastDay) return { code: "released", label: "Released" };
  return { code: "scheduled", label: "Scheduled" };
}

function allPlatforms(game) {
  const ids = [];
  for (const release of game.releases) {
    for (const platform of release.platforms || []) {
      if (!ids.includes(platform)) ids.push(platform);
    }
  }
  return ids;
}

function viewGame(game, asOf) {
  const lead = headline(game, asOf);
  const status = statusOf(game, asOf);
  const platforms = allPlatforms(game);
  return {
    ...game,
    lead,
    status,
    platforms,
    when: formatWhen(lead),
    path: `/games/games/${game.id}/`,
    questionPath: `/games/questions/${game.id}-release-date/`,
  };
}

// Query-first title: put the exact day in the title when the date is known to the day,
// so the snippet answers "<game> release date" before the click (GSC: pos ~10, 0% CTR).
function gameTitle(game) {
  const name = game.name;
  const day = game.lead?.precision === "day" && game.when
    ? String(game.when).replace(/^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),?\s+/, "")
    : "";
  const options = day
    ? [`${name} release date: ${day} | Plibli`, `${name} release date: ${day}`]
    : [];
  options.push(`${name} release date and platforms | Plibli`, `${name} release date | Plibli`, `${name} release date`);
  return options.find((t) => t.length <= 72) || trimMeta(`${name} release date`, 72);
}

function trimMeta(text, max = 158) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).replace(/[,:; ][^,:; ]*$/, "")}.`;
}

function crumbsHtml(items) {
  const parts = items.map((item, index) => {
    if (index === items.length - 1) return `<span>${esc(item.label)}</span>`;
    return `<a href="${esc(item.href)}">${esc(item.label)}</a>`;
  });
  return `<nav class="crumbs" aria-label="Breadcrumb">${parts.join('<span aria-hidden="true"> / </span>')}</nav>`;
}

function crumbLd(items) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.label,
      item: abs(item.href),
    })),
  };
}

function faqLd(faqs) {
  return {
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.q,
      acceptedAnswer: { "@type": "Answer", text: faq.a },
    })),
  };
}

function itemListLd(name, games) {
  return {
    "@type": "ItemList",
    name,
    numberOfItems: games.length,
    itemListElement: games.map((game, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: game.name,
      url: abs(game.path),
    })),
  };
}

function hashId(id) {
  let hash = 2166136261;
  for (let index = 0; index < id.length; index += 1) {
    hash ^= id.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function artMarkup(game, suffix) {
  if (game.image) {
    const label = `${game.name} official key art`;
    return `<img class="art" src="${esc(game.image)}" alt="${esc(label)}" width="1280" height="720">`;
  }
  return coverMarkup(game.id, suffix);
}

function coverMarkup(id, suffix) {
  const hash = hashId(`${suffix}:${id}`);
  const hueA = 262 + (hash % 38);
  const hueB = 172 + ((hash >> 8) % 32);
  const gid = `g-${suffix}-${id}`;
  const motif = hash % 4;
  const shapes = [
    `<circle cx="112" cy="36" r="34" fill="hsl(${hueB} 95% 62% / .45)"/>`,
    `<path d="M-8 150 L90 18 L168 78 L30 190 Z" fill="hsl(${hueA} 85% 58% / .42)"/>`,
    `<rect x="18" y="48" width="78" height="78" transform="rotate(${hash % 28} 57 87)" fill="none" stroke="hsl(${hueB} 100% 72% / .75)" stroke-width="7"/>`,
    `<path d="M0 52 H160 M0 96 H160 M0 140 H160" stroke="hsl(${hueA} 90% 70% / .35)" stroke-width="7"/>`,
  ];
  return `<svg class="art" viewBox="0 0 160 200" role="img" aria-hidden="true" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hueA} 78% 38%)"/><stop offset="1" stop-color="hsl(${hueB} 65% 14%)"/></linearGradient></defs><rect width="160" height="200" fill="url(#${gid})"/>${shapes[motif]}${shapes[(motif + 1) % 4]}</svg>`;
}

const PILL = { ps5: "PS5", "xbox-series": "Xbox", "switch-2": "Switch 2", switch: "Switch", pc: "PC", mobile: "Mobile" };

function platformPills(ids) {
  if (!ids.length) return `<span class="pill">TBA</span>`;
  return ids.map((id) => `<a class="pill" href="/games/platforms/${id}/">${esc(PILL[id] || PLATFORMS[id].short)}</a>`).join("");
}

function shopLabel(game, asOf) {
  if (!game.platforms.length || game.lead.precision === "none" || game.lead.precision === "year") return "";
  if (game.lead.precision === "day" && game.lead.date > asOf) return "Pre-order on Amazon";
  return "Buy on Amazon";
}

function shopButton(game, asOf, className = "cta slim") {
  const label = shopLabel(game, asOf);
  if (!label) return `<a class="${className} ghost" href="${esc(game.path)}">View game</a>`;
  const query = `${game.name} ${PLATFORMS[game.platforms[0]].short}`;
  return `<a class="${className}" rel="sponsored nofollow noopener" href="${esc(amazonSearch(query))}">${label}</a>`;
}

function daysUntil(from, to) {
  return Math.round((utcDate(to).getTime() - utcDate(from).getTime()) / 86400000);
}

function countdownBlock(game, asOf) {
  if (game.lead.precision !== "day") {
    return `<p class="count"><span class="count-k">Release day</span><span class="count-n">TBA</span></p>`;
  }
  if (game.lead.date < asOf) return "";
  const days = daysUntil(asOf, game.lead.date);
  const unit = days === 1 ? "day" : "days";
  return `<p class="count" data-date="${esc(game.lead.date)}"><span class="count-k">Releases in</span><span class="count-n" data-days>${days}</span><span class="count-u" data-unit>${unit}</span></p>`;
}

function shell({ title, description, path, jsonld, body, current, keywords, bodyClass }) {
  const nav = [
    ["Release Calendar", "/games/calendar/", "calendar"],
    ["This Week", "/games/this-week/", "week"],
    ["PS5", "/games/platforms/ps5/", "ps5"],
    ["Xbox", "/games/platforms/xbox-series/", "xbox-series"],
    ["Switch 2", "/games/platforms/switch-2/", "switch-2"],
    ["PC", "/games/platforms/pc/", "pc"],
    ["Most Anticipated", "/games/most-anticipated/", "anticipated"],
    ...EXTRA_NAV.map((item) => [item.label, item.path, item.id]),
    ["FNATI", "/games/fnati/", "fnati"],
  ];
  const links = nav.map(([label, href, id]) => {
    const attrs = id === current ? ' aria-current="page"' : "";
    return `<a href="${href}"${attrs}>${label}</a>`;
  }).join("");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${keywords ? `<meta name="keywords" content="${esc(keywords)}">` : ""}
<link rel="canonical" href="${esc(abs(path))}">
<meta name="theme-color" content="#07080f">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(abs(path))}">
<meta property="og:image" content="${HOST}/games/icon-512.png">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<link rel="icon" href="/games/favicon.ico" sizes="16x16 32x32">
<link rel="icon" href="/games/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/games/favicon-48.png" type="image/png" sizes="48x48">
<link rel="apple-touch-icon" href="/games/apple-touch-icon.png">
<link rel="manifest" href="/games/site.webmanifest">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Outfit:wght@420;560;700&family=Oxanium:wght@600;700;800&display=swap" rel="stylesheet">
<script type="application/ld+json">${jsonScript(jsonld)}</script>
<link rel="stylesheet" href="/games/styles.css">
<script data-goatcounter="https://plibli.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>
</head>
<body${bodyClass ? ` class="${esc(bodyClass)}"` : ""}>
<a class="skip" href="#content">Skip to content</a>
<header class="top">
  <div class="shell bar">
    <a class="brand" href="/games/"><picture><source srcset="/games/logo-mark.webp" type="image/webp"><img class="logo-mark" src="/games/logo-mark.png" alt="Plibli" width="52" height="52" decoding="async"></picture></a>
    <nav class="nav" aria-label="Games">${links}</nav>
    <form class="find" action="/games/all/" method="get" role="search">
      <label class="sr" for="site-q">Search games</label>
      <input id="site-q" name="q" type="search" placeholder="Search" autocomplete="off">
      <button type="submit">Search</button>
    </form>
  </div>
</header>
<main id="content" class="shell">
${body}
</main>
<footer class="foot">
  <div class="shell foot-grid">
    <div>
      <p class="brand-name">PLIBLI</p>
      <p>Notable video game release dates, checked against public announcements. Last updated ${UPDATED}.</p>
    </div>
    <nav aria-label="Footer">
      <a href="/games/calendar/">Release calendar</a>
      <a href="/games/this-week/">This week</a>
      <a href="/games/most-anticipated/">Most anticipated</a>
      <a href="/games/free-games-this-week/">Free games this week</a>
      <a href="/games/codes/">Game codes</a>
      <a href="/games/genres/">Genres</a>
      <a href="/games/platforms/switch/">Switch</a>
      <a href="/games/platforms/mobile/">Mobile</a>
      <a href="/games/fnati/">FNATI release date</a>
      <a href="/games/play/pava-frost-rush/">Play Pava Frost Rush</a>
      <a href="/games/play/dragon-maze/">Play Dragon Maze</a>
      <a href="/games/play/anna-and-the-dragon-2/">Play Anna and the Dragon 2</a>
      <a href="/games/play/pava-run/">Play Pava Run</a>
      <a href="/games/faq/">Release date FAQ</a>
      <a href="/games/all/">All games</a>
      <a href="/games/about/">About</a>
      <a href="/games/privacy/">Privacy</a>
      <a href="/games/contact/">Contact</a>
      <a href="/scores/">Live sports scores</a>
      <a href="/">Calculators</a>
    </nav>
    <p class="disclosure">${DISCLOSURE}</p>
  </div>
</footer>
<script>
document.querySelectorAll("[data-date]").forEach((node) => {
  const parts = node.getAttribute("data-date").split("-").map(Number);
  if (parts.length < 3 || parts.some((part) => Number.isNaN(part))) return;
  const target = Date.UTC(parts[0], parts[1] - 1, parts[2]);
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((target - today) / 86400000);
  const slot = node.querySelector("[data-days]");
  const unit = node.querySelector("[data-unit]");
  if (!slot) return;
  if (days > 1) slot.textContent = String(days);
  else if (days === 1) { slot.textContent = "1"; if (unit) unit.textContent = "day"; }
  else if (days === 0) node.textContent = "Releases today";
  else node.textContent = "Out now";
});
(function () {
  // Safety filter: hide anything outside the current week / already past, in the site time zone.
  var MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  var parts = {};
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone: "${TIME_ZONE}", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date()).forEach(function (p) { parts[p.type] = p.value; });
  } catch (e) { return; }
  var today = parts.year + "-" + parts.month + "-" + parts.day;
  function shift(ymd, n) { var a = ymd.split("-").map(Number); return new Date(Date.UTC(a[0], a[1] - 1, a[2] + n)).toISOString().slice(0, 10); }
  function label(ymd) { var a = ymd.split("-").map(Number); return a[2] + " " + MONTHS[a[1] - 1] + " " + a[0]; }
  var a = today.split("-").map(Number);
  var wd = new Date(Date.UTC(a[0], a[1] - 1, a[2])).getUTCDay();
  var start = shift(today, wd === 0 ? -6 : 1 - wd), end = shift(start, 6);
  document.querySelectorAll("[data-week-list]").forEach(function (list) {
    var shown = 0;
    list.querySelectorAll("[data-release]").forEach(function (item) {
      var d = item.getAttribute("data-release"), ok = d >= start && d <= end;
      item.hidden = !ok; if (ok) shown++;
    });
    if (!shown) { list.hidden = true; var box = list.parentNode.querySelector("[data-week-empty]"); if (box) box.hidden = false; }
  });
  var sa = start.split("-").map(Number), ea = end.split("-").map(Number);
  var span = sa[0] === ea[0] && sa[1] === ea[1] ? sa[2] + "–" + ea[2] + " " + MONTHS[ea[1] - 1] + " " + ea[0] : label(start) + " – " + label(end);
  document.querySelectorAll("[data-week-span]").forEach(function (node) { node.textContent = span; });
  document.querySelectorAll("[data-upcoming-list]").forEach(function (list) {
    var n = 0;
    Array.prototype.forEach.call(list.children, function (item) {
      var d = item.getAttribute("data-release");
      var past = !!d && d < today;
      item.hidden = past;
      if (!past) { n++; var num = item.querySelector(".n"); if (num) num.textContent = String(n); }
    });
  });
  var now = Date.now();
  document.querySelectorAll("[data-ends]").forEach(function (item) {
    var t = Date.parse(item.getAttribute("data-ends"));
    if (!isNaN(t) && t < now) item.hidden = true;
  });
  document.querySelectorAll("[data-starts]").forEach(function (item) {
    var t = Date.parse(item.getAttribute("data-starts"));
    var tag = item.querySelector("[data-soon]");
    if (tag && !isNaN(t) && t <= now) tag.hidden = true;
  });
})();
document.querySelectorAll(".month-scroller").forEach((scroller) => {
  const current = scroller.querySelector('[aria-current="true"]');
  if (!current) return;
  scroller.scrollLeft = current.offsetLeft - (scroller.clientWidth / 2) + (current.clientWidth / 2);
});
</script>
</body>
</html>
`;
}

function rowDate(game) {
  if (game.lead.precision === "day") return `${formatShort(game.lead.date)} ${game.lead.date.slice(0, 4)}`;
  return game.when;
}

function gameRow(game) {
  const hay = [game.name, ...(game.aka || []), game.when, ...game.platforms, ...game.genres].join(" ").toLowerCase();
  const platforms = game.platforms.length ? platformShort(game.platforms) : "Platforms TBA";
  const genres = game.genres.map((id) => GENRES[id].name).join(" · ");
  return `<li data-game="${esc(hay)}">
    <a class="row" href="${esc(game.path)}">
      <span class="when"><span class="when-k">${esc(confidenceLabel(game.lead.confidence))}</span><span class="when-d">${esc(rowDate(game))}</span></span>
      <span class="row-copy">
        <span class="row-title">${esc(game.name)}</span>
        <span class="row-meta">${esc(platforms)}${genres ? ` · ${esc(genres)}` : ""}</span>
      </span>
      <span class="badge ${esc(game.status.code)}">${esc(game.status.label)}</span>
    </a>
  </li>`;
}

function coverCard(game, asOf) {
  const hay = [game.name, ...(game.aka || []), game.when, ...game.platforms, ...game.genres].join(" ").toLowerCase();
  const release = game.lead.precision === "day" ? ` data-release="${esc(game.lead.date)}"` : "";
  return `<li class="cover" data-game="${esc(hay)}"${release}>
    <a class="cover-link" href="${esc(game.path)}">
      <span class="chip">${esc(rowDate(game))}</span>
      ${artMarkup(game, "card")}
      <span class="cover-name">${esc(game.name)}</span>
    </a>
    <div class="cover-meta">${platformPills(game.platforms)}${shopButton(game, asOf)}</div>
  </li>`;
}

// Our own free browser games, shown in the "Play free games" section near the top of the homepage.
// This section is independent of the "Coming this week" list, so it stays even in weeks with no releases.
const OUR_GAMES = [
  {
    path: "/games/play/pava-frost-rush/",
    name: "Pava Frost Rush",
    art: "/games/art/pava-frost-rush.webp",
    alt: "Pava Frost Rush key art: Pava the peahen in a Santa hat and red scarf skating a twilight frozen lake toward a glowing ornament",
    kind: "3D skate",
    hook: "Carve a twilight lake, chain combos and light up Aurora Fever.",
    genre: "Sports",
  },
  {
    path: "/games/play/dragon-maze/",
    name: "Anna and the Lost Dragon",
    art: "/games/art/dragon-maze.webp",
    alt: "Anna and the Lost Dragon key art: a white-haired warrior before towering sandstone ruins with a giant stone face, a baby dragon and dragon eggs",
    kind: "3D maze",
    hook: "Run, dodge traps and find dragon eggs in ancient ruins.",
    genre: "Adventure",
  },
  {
    path: "/games/play/anna-and-the-dragon-2/",
    name: "Anna and the Dragon 2",
    art: "/games/art/anna-and-the-dragon-2.webp",
    alt: "Anna and the Dragon 2 key art: Anna with a platinum braid and small gold crown rides a black horse before a sunlit Golden City, with an emerald dragon overhead",
    kind: "2.5D story",
    hook: "Travel four lands with Anna, the black horse and the emerald dragon.",
    genre: "Adventure",
  },
  {
    path: "/games/play/pava-run/",
    name: "Pava Run",
    art: "/games/art/pava-run.webp",
    alt: "Pava Run Christmas edition key art: Pava the peahen in a Santa hat gliding over sea cliffs with Hen and the rooster",
    kind: "Runner",
    hook: "Dash, jump and glide with Pava the peahen in her Santa hat.",
    genre: "Endless runner",
  },
  {
    path: "/games/play/pavas-ice-rush/",
    name: "Pava's Ice Rush",
    art: "/games/art/pavas-ice-rush.webp",
    alt: "Pava's Ice Rush key art: Pava the peahen in a Santa hat and red scarf skating a frozen river through a snowy pine forest",
    kind: "Skating",
    hook: "Skate a frozen river, jump snowmen and collect glass ornaments.",
    genre: "Sports",
  },
  {
    path: "/games/play/pava-on-ice/",
    name: "Pava on Ice",
    art: "/games/art/pava-on-ice.webp",
    alt: "Pava on Ice key art: Pava the peahen in a Santa hat skating on winter ice toward Christmas ornaments",
    kind: "Skating",
    hook: "Five cozy ice levels. Collect ornaments, jump snowmen, avoid cracks.",
    genre: "Sports",
  },
  {
    path: "/games/play/orbit-gap/",
    name: "Orbit Gap",
    art: "/games/art/orbit-gap.webp",
    alt: "Orbit Gap key art: a glowing orb circling between rings with gaps",
    kind: "One-tap",
    hook: "One tap sends your orb through the gaps in spinning rings.",
    genre: "Arcade",
  },
];

function playFreeSection() {
  const cards = OUR_GAMES.map((g) => `<li class="cover orbit-card play-free-card">
    <a class="cover-link" href="${g.path}" aria-label="${esc(g.name)}: play free">
      <span class="chip orbit-free">Free</span>
      <img class="art" src="${g.art}" alt="${esc(g.alt)}" width="1232" height="706">
      <span class="cover-name">${esc(g.name)}</span>
    </a>
    <p class="play-free-hook">${esc(g.hook)}</p>
    <div class="cover-meta"><span class="pill">Browser</span><span class="pill">${esc(g.kind)}</span><a class="cta slim" href="${g.path}">Play free</a></div>
  </li>`).join("");
  return `<section class="play-free" aria-labelledby="play-free-title">
      <header class="section-head"><h2 id="play-free-title">Play free games</h2><span>No download, plays in your browser</span></header>
      <ol class="covers wrap play-free-grid">${cards}</ol>
    </section>
`;
}

function ourGamesLd() {
  return {
    "@type": "ItemList",
    name: "Free browser games on Plibli",
    numberOfItems: OUR_GAMES.length,
    itemListElement: OUR_GAMES.map((g, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: {
        "@type": "VideoGame",
        name: g.name,
        url: abs(g.path),
        image: abs(g.art),
        description: g.hook,
        genre: g.genre,
        gamePlatform: "Web browser",
        applicationCategory: "Game",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD", availability: "https://schema.org/InStock" },
      },
    })),
  };
}

function gameList(games, empty, asOf) {
  if (!games.length) return `<p class="empty">${esc(empty)}</p>`;
  return `<ol class="covers wrap">${games.map((game) => coverCard(game, asOf)).join("")}</ol>`;
}

function rankList(games, { out = false } = {}) {
  return `<ol class="ranks"${out ? "" : " data-upcoming-list"}>${games.map((game, index) => `<li${!out && game.lead.precision === "day" ? ` data-release="${esc(game.lead.date)}"` : ""}><a href="${esc(game.path)}"><span class="n">${index + 1}</span><span><strong>${esc(game.name)}</strong><em>${out ? "Out since " : ""}${esc(rowDate(game))} · ${esc(game.platforms[0] ? (PILL[game.platforms[0]] || PLATFORMS[game.platforms[0]].short) : "TBA")}</em></span>${artMarkup(game, `rank${index}`)}</a></li>`).join("")}</ol>`;
}

function monthTabs(months, activeKey) {
  const index = months.indexOf(activeKey);
  const prev = index > 0 ? months[index - 1] : "";
  const next = index >= 0 && index < months.length - 1 ? months[index + 1] : "";
  let seenYear = "";
  const links = months.map((key) => {
    const [year, month] = key.split("-");
    const label = MONTHS[Number(month) - 1].slice(0, 3).toUpperCase();
    const current = key === activeKey ? ' aria-current="true"' : "";
    const marker = year === seenYear ? "" : `<span class="year-mark">${year}</span>`;
    seenYear = year;
    return `${marker}<a href="${monthPath(key)}"${current}>${label}</a>`;
  }).join("");
  return `<nav class="months" aria-label="Months">${prev ? `<a class="step" href="${monthPath(prev)}" aria-label="Previous month">‹</a>` : `<span class="step" aria-hidden="true"></span>`}<div class="month-scroller">${links}</div>${next ? `<a class="step" href="${monthPath(next)}" aria-label="Next month">›</a>` : `<span class="step" aria-hidden="true"></span>`}</nav>`;
}

function faqHtml(faqs) {
  return `<section class="faq"><h2>Questions</h2>${faqs.map((faq) => `<details><summary>${esc(faq.q)}</summary><p>${esc(faq.a)}</p></details>`).join("")}</section>`;
}

function relatedHtml(games) {
  if (!games.length) return "";
  const links = games.map((game) => `<a href="${esc(game.path)}">${esc(game.name)}</a>`).join("");
  return `<!-- related:start --><section class="related-pages" aria-labelledby="related-h"><h2 id="related-h">Related guides</h2><nav class="related">${links}</nav></section><!-- related:end -->`;
}

function baseCrumbs() {
  return [{ href: "/games/", label: "Plibli" }];
}

function deriveKeywords(spec) {
  if (spec.keywords) return spec.keywords;
  const base = spec.title.replace(/\s*\|\s*Plibli$/, "").replace(/^Plibli:\s*/, "");
  const asked = base.match(/^When does (.+?) come out\?/i);
  if (asked) {
    const name = asked[1];
    return [`${name} release date`, `when does ${name} come out`, `${name} release time`, `is ${name} out`, "Plibli"].join(", ");
  }
  const lower = base.toLowerCase().replace(/\s*[:?].*$/, "");
  const variant = /release/.test(lower) ? lower.replace(/release (schedule|date and platforms)/, "release dates") : `${lower} release dates`;
  return [...new Set([lower, variant, "upcoming games", "video game release dates", "game release calendar", "Plibli"])].join(", ");
}

function page(spec) {
  const description = trimMeta(spec.description);
  const keywords = deriveKeywords(spec);
  const graph = [
    {
      "@type": "WebPage",
      "@id": `${abs(spec.path)}#webpage`,
      url: abs(spec.path),
      name: spec.title,
      description,
      isPartOf: { "@id": `${HOST}/games/#website` },
      breadcrumb: crumbLd(spec.crumbs),
      inLanguage: "en",
      keywords,
    },
    ...(spec.extraLd || []),
  ];
  if (spec.dateModified) graph[0].dateModified = spec.dateModified;
  if (spec.path === "/games/") {
    graph.push({
      "@type": "WebSite",
      "@id": `${HOST}/games/#website`,
      url: `${HOST}/games/`,
      name: "Plibli",
      description: "Notable video game release dates for PlayStation 5, Xbox Series X|S, Switch 2, PC and mobile.",
      inLanguage: "en",
    });
  }
  return {
    path: spec.path,
    title: spec.title,
    description,
    html: shell({
      title: spec.title,
      description,
      path: spec.path,
      current: spec.current,
      keywords,
      bodyClass: spec.bodyClass || "",
      jsonld: { "@context": "https://schema.org", "@graph": graph },
      body: `${crumbsHtml(spec.crumbs)}
${spec.headingHtml || `<h1 class="${esc(spec.h1Class || "")}">${esc(spec.h1)}</h1>`}
${spec.lead ? `${spec.lead}
` : ""}${spec.deferIntro ? "" : spec.intro.map((paragraph) => `<p class="lede">${esc(paragraph)}</p>`).join("")}
${spec.main}
${spec.deferIntro ? `<section class="about">${spec.intro.map((paragraph) => `<p class="lede">${esc(paragraph)}</p>`).join("")}</section>` : ""}`,
    }),
  };
}


const PLATFORM_MONTH_MIN = 3;

function platformMonthList(games, platformId, key) {
  const out = [];
  for (const game of games) {
    const release = game.releases.find((item) => (item.precision === "day" || item.precision === "month")
      && String(item.date).startsWith(key) && (item.platforms || game.platforms || []).includes(platformId));
    if (!release) continue;
    const date = release.precision === "month" ? `${release.date}-01` : release.date;
    const lead = { ...release, date };
    out.push({ ...game, lead, when: formatWhen(lead) });
  }
  return out.sort((a, b) => compareRelease(a.lead, b.lead) || a.name.localeCompare(b.name));
}


// Search-driven month hubs (12 Dec 2026). Data comes only from releases.json.
function hubsRelated(links) {
  return `<!-- related:start --><section class="related-pages" aria-labelledby="related-h"><h2 id="related-h">Related</h2><nav class="related">${links.map(([href, label]) => `<a href="${esc(href)}">${esc(label)}</a>`).join("")}</nav></section><!-- related:end -->`;
}

function hubPlatformLinks(platformMonths, key, except) {
  return platformMonths.filter((item) => item.key === key && item.platformId !== except)
    .map((item) => [platformMonthPath(item.platformId, key), `${PLATFORMS[item.platformId].short} games in ${MONTHS[Number(key.slice(5)) - 1]} ${key.slice(0, 4)}`]);
}

function hubOut(game, asOf) {
  return game.lead.precision === "day" && game.lead.date < asOf;
}

function platformMonthPath(platformId, key) {
  return `/games/calendar/${platformId}/${key}/`;
}


function pcDecemberHub({ list, platformMonths, asOf }) {
  const path = platformMonthPath("pc", "2026-12");
  const label = "December 2026";
  const names = list.map((game) => game.name);
  const out = list.filter((game) => hubOut(game, asOf));
  const coming = list.filter((game) => !hubOut(game, asOf));
  const pcOnly = list.filter((game) => (game.lead.platforms || game.platforms).every((id) => id === "pc"));
  const title = "New PC Games December 2026: Every Release Date | Plibli";
  const description = `New PC games December 2026: every release date for ${list.length} PC releases, from ${names[0]} to ${names[names.length - 1]}.`;
  const rows = list.map((game) => {
    const plats = game.lead.platforms || game.platforms;
    const consoles = plats.filter((id) => id !== "pc");
    return `<tr><td>${esc(game.when)}</td><td><a href="${esc(game.path)}">${esc(game.name)}</a></td><td>${esc(confidenceLabel(game.lead.confidence))}</td><td>${esc(platformShort(plats))}</td><td>${hubOut(game, asOf) ? "Out" : "Coming"}</td></tr>`;
  }).join("");
  const entries = list.map((game) => {
    const plats = game.lead.platforms || game.platforms;
    const consoles = plats.filter((id) => id !== "pc");
    const note = game.lead.note ? ` ${esc(game.lead.note)}` : "";
    return `<article class="entry"><h3><a href="${esc(game.path)}">${esc(game.name)}</a></h3><p>${esc(game.blurb)}</p><p><strong>PC release:</strong> ${esc(game.when)}, ${esc(confidenceLabel(game.lead.confidence).toLowerCase())}.${note} ${consoles.length ? `Also listed for ${esc(platformShort(consoles))}.` : "Listed for PC only."}${hubOut(game, asOf) ? " Already released." : ""}</p></article>`;
  }).join("");
  const faqs = [
    { q: "What new PC games are releasing in December 2026?", a: `${list.length} notable PC games have a December 2026 date in this calendar: ${list.map((game) => `${game.name} (${game.when})`).join("; ")}.` },
    { q: "Which PC games released on 3 December 2026?", a: `${list.filter((game) => game.lead.date === "2026-12-03").map((game) => game.name).join(", ") || "None in this calendar"}.` },
    { q: "Which December 2026 PC games are PC only?", a: pcOnly.length ? `${pcOnly.map((game) => game.name).join(", ")}. The other PC releases in December 2026 also launch on consoles.` : "None. Every December 2026 PC release in this calendar also launches on at least one console." },
    { q: "Which December 2026 PC games are still to come?", a: coming.length ? `${coming.map((game) => `${game.name} (${game.when})`).join(", ")}.` : `None. All ${list.length} PC releases dated for December 2026 are out as of ${formatDay(asOf)}.` },
    { q: "What PC games come out in January 2027?", a: `Danganronpa 2x2 (14 January 2027) and Witchbrook (28 January 2027) are the PC releases dated for January 2027 in this calendar. The January 2027 game releases hub lists every platform.` },
  ];
  const others = hubPlatformLinks(platformMonths, "2026-12", "pc");
  return {
    path,
    current: "pc",
    title,
    description,
    keywords: `new pc games december 2026, pc games releasing in december 2026, pc games december 2026, new pc games december 2026 release dates, upcoming pc games december 2026, pc release dates december 2026, ${names.slice(0, 4).map((n) => `${n} release date`).join(", ")}, Plibli`,
    h1: "New PC games December 2026: every release date",
    crumbs: [...baseCrumbs(), { href: "/games/calendar/", label: "Calendar" }, { href: "/games/platforms/pc/", label: "PC" }, { href: path, label }],
    intro: [
      `New PC games in December 2026: ${list.length} notable PC releases are dated this month, ${names.join(", ")}. ${coming.length ? `${out.length} already out and ${coming.length} still to come` : `all ${list.length} already out`} as of ${formatDay(asOf)}.`,
      "Most December PC launches are multiplatform, so the table shows which consoles get each game on the same day. Each game links to its own page with sources. Confirmed means a publisher page or a cited public release list names the day.",
    ],
    extraLd: [
      { "@type": "CollectionPage", "@id": `${abs(path)}#collection`, name: title.replace(/ \| Plibli$/, ""), url: abs(path), dateModified: asOf, inLanguage: "en" },
      itemListLd("New PC games December 2026", list),
      faqLd(faqs),
    ],
    main: `<section><h2>PC games releasing in December 2026: release dates</h2><div class="table-wrap"><table><thead><tr><th>Date</th><th>Game</th><th>Status</th><th>Platforms</th><th>Out?</th></tr></thead><tbody>${rows}</tbody></table></div></section>
      <section class="entries"><h2>Every PC release in December 2026</h2>${entries}</section>
      <section><h2>December 2026 on other platforms</h2><nav class="related"><a href="/games/calendar/2026/december/">All platforms, December 2026</a>${others.map(([href, l]) => `<a href="${esc(href)}">${esc(l)}</a>`).join("")}</nav></section>
      ${faqHtml(faqs)}
      ${hubsRelated([["/games/calendar/2027/january/", "January 2027 game releases: PC, PS5, Switch 2, Xbox"], ["/games/platforms/pc/", "PC release dates"], ["/games/calendar/pc/2027-02/", "PC games, February 2027"], ["/games/this-month/", "Games releasing this month"], ["/games/free-games-this-week/", "Free games this week"], ["/games/fnati/", "FNATI 2026 release date"]])}`,
  };
}

function januaryHub({ list, platformMonths, asOf, months, monthTabsHtml, pager }) {
  const path = monthPath("2027-01");
  const title = "January 2027 Game Releases: PC, PS5, Switch 2, Xbox | Plibli";
  const names = list.map((game) => game.name);
  const description = trimMeta(`January 2027 game releases on PC, PS5, Switch 2 and Xbox: ${names.join(", ")}. Dates and platforms.`);
  const platsOf = (game) => game.lead.platforms || game.platforms;
  const rows = list.map((game) => `<tr><td>${esc(game.when)}</td><td><a href="${esc(game.path)}">${esc(game.name)}</a></td><td>${esc(platformShort(platsOf(game)))}</td><td>${esc(confidenceLabel(game.lead.confidence))}</td></tr>`).join("");
  const byPlatform = ["pc", "ps5", "switch-2", "xbox-series", "switch"].map((id) => {
    const games = list.filter((game) => platsOf(game).includes(id));
    const cal = platformMonths.find((item) => item.platformId === id && item.key === "2027-01");
    const link = cal ? platformMonthPath(id, "2027-01") : `/games/platforms/${id}/`;
    const linkLabel = cal ? `${PLATFORMS[id].short} games in January 2027` : `${PLATFORMS[id].name} release schedule`;
    return `<article class="entry"><h3>${esc(PLATFORMS[id].name)} in January 2027</h3><p>${games.length ? games.map((game) => `<a href="${esc(game.path)}">${esc(game.name)}</a> (${esc(game.when)})`).join(", ") : "No notable January 2027 release in this calendar."}.</p><p><a href="${esc(link)}">${esc(linkLabel)}</a></p></article>`;
  }).join("");
  const highlights = list.map((game) => `<li><a href="${esc(game.path)}">${esc(game.name)}</a>: ${esc(game.when)}, ${esc(platformShort(platsOf(game)))}.${game.lead.note ? ` ${esc(game.lead.note)}` : ""}</li>`).join("");
  const onPc = list.filter((game) => platsOf(game).includes("pc"));
  const faqs = [
    { q: "What games are coming out in January 2027?", a: `${list.length} notable games have a January 2027 date in this calendar: ${list.map((game) => `${game.name} (${game.when}, ${platformShort(platsOf(game))})`).join("; ")}.` },
    { q: "What PC games come out in January 2027?", a: onPc.length ? `${onPc.map((game) => `${game.name} (${game.when})`).join(", ")}.` : "No notable PC release is dated for January 2027 in this calendar." },
    { q: "When does Forza Horizon 6 come to PS5?", a: (() => { const g = list.find((game) => game.id === "forza-horizon-6"); return g ? `${g.when}${g.lead.note ? `. ${g.lead.note}` : ""}` : "See the Forza Horizon 6 page."; })() },
    { q: "Which games come out on 28 January 2027?", a: `${list.filter((game) => game.lead.date === "2027-01-28").map((game) => `${game.name} (${platformShort(platsOf(game))})`).join(", ") || "None in this calendar"}.` },
    { q: "Can a January 2027 release date change?", a: `Yes. Publishers move dates, sometimes with little notice. Plibli last checked these dates on ${formatDay(asOf)} and labels each one as confirmed, scheduled, a window or TBA.` },
  ];
  return {
    path,
    current: "calendar",
    title,
    description,
    keywords: "january 2027 game releases, games releasing in january 2027, january 2027 video game releases, new games january 2027, pc games january 2027, ps5 games january 2027, switch 2 games january 2027, xbox games january 2027, " + names.map((n) => `${n} release date`).join(", ") + ", Plibli",
    h1: "January 2027 game releases: PC, PS5, Switch 2, Xbox",
    crumbs: [...baseCrumbs(), { href: "/games/calendar/", label: "Calendar" }, { href: "/games/calendar/2027/", label: "2027" }, { href: path, label: "January 2027" }],
    intro: [
      `January 2027 game releases: ${list.length} notable games are dated for January 2027 across PC, PS5, Switch 2, Xbox Series X|S and Switch: ${names.join(", ")}.`,
      "The table lists every January 2027 release in date order with its platforms. Below it, each platform section links to that platform's January calendar where one exists.",
    ],
    extraLd: [
      { "@type": "CollectionPage", "@id": `${abs(path)}#collection`, name: title.replace(/ \| Plibli$/, ""), url: abs(path), dateModified: asOf, inLanguage: "en" },
      itemListLd("January 2027 game releases", list),
      faqLd(faqs),
    ],
    main: `${monthTabsHtml}${pager}
      ${gameList(list, "No notable day-dated release in January 2027.", asOf)}
      <section><h2>January 2027 release dates by platform</h2><div class="table-wrap"><table><thead><tr><th>Date</th><th>Game</th><th>Platforms</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table></div></section>
      <section><h2>January 2027 highlights</h2><ul>${highlights}</ul></section>
      <section class="entries"><h2>January 2027 games by platform</h2>${byPlatform}</section>
      ${faqHtml(faqs)}
      ${hubsRelated([["/games/calendar/pc/2026-12/", "New PC games December 2026"], ["/games/calendar/2026/december/", "December 2026 game releases"], ["/games/calendar/2027/february/", "February 2027 game releases"], ["/games/calendar/2027/", "2027 release calendar"], ["/games/most-anticipated/", "Most anticipated games"], ["/games/fnati/", "FNATI 2026 release date"]])}`,
  };
}

function platformMonthPage({ platformId, key, list, platformMonths, asOf }) {
  if (platformId === "pc" && key === "2026-12") return pcDecemberHub({ list, platformMonths, asOf });
  const platform = PLATFORMS[platformId];
  const [year, monthNumber] = key.split("-");
  const monthName = MONTHS[Number(monthNumber) - 1];
  const label = `${monthName} ${year}`;
  const names = list.map((game) => game.name);
  const confirmed = list.filter((game) => game.lead.confidence === "confirmed");
  const entries = list.map((game) => {
    const note = game.lead.note ? ` ${esc(game.lead.note)}` : "";
    const others = game.platforms.filter((id) => id !== platformId);
    const elsewhere = others.length ? ` Also listed for ${esc(platformShort(others))}.` : ` In this catalogue it is listed for ${esc(platform.short)} only.`;
    return `<article class="entry"><h3><a href="${esc(game.path)}">${esc(game.name)}</a></h3><p>${esc(game.blurb)}</p><p><strong>${esc(platform.short)} release:</strong> ${esc(game.when)}, ${esc(confidenceLabel(game.lead.confidence).toLowerCase())}.${note}${elsewhere}</p></article>`;
  }).join("");
  const faqs = [
    { q: `What ${platform.short} games come out in ${label}?`, a: `Plibli lists ${list.length} notable ${platform.short} releases for ${label}: ${names.join(", ")}. Each has its own page with the date, status and sources.` },
    { q: `Which ${platform.short} releases in ${label} have a confirmed date?`, a: confirmed.length ? `${confirmed.map((game) => `${game.name} (${game.when})`).join(", ")} ${confirmed.length === 1 ? "has" : "have"} a date confirmed by a publisher page or a cited public list. The rest are scheduled or only dated to the month.` : `None is marked confirmed yet. The dates come from public release calendars that agree with each other, and a publisher can still move them.` },
    { q: `Can a ${label} release date change?`, a: `Yes. Publishers move dates, often with a few weeks' notice. Plibli last checked these dates on ${formatDay(asOf)} and labels each one as confirmed, scheduled, a window or TBA.` },
  ];
  const monthLinks = platformMonths.filter((item) => item.platformId === platformId)
    .map((item) => `<a href="${esc(platformMonthPath(platformId, item.key))}">${esc(MONTHS[Number(item.key.slice(5)) - 1])} ${esc(item.key.slice(0, 4))}</a>`).join("");
  return {
    path: platformMonthPath(platformId, key),
    current: platformId,
    title: `${platform.short} games releasing in ${label} | Plibli`,
    description: trimMeta(`${platform.name} games with a ${label} release date: ${names.slice(0, 4).join(", ")}. Dates, status and sources. Updated ${formatDay(asOf)}.`),
    keywords: `${platform.short} games ${label}, ${platform.short} releases ${monthName} ${year}, ${platform.name} new games ${monthName.toLowerCase()} ${year}, upcoming ${platform.short} games, ${platform.short} release dates ${year}, ${names.slice(0, 3).join(", ")} release date`,
    h1: `${platform.short} games releasing in ${label}`,
    crumbs: [...baseCrumbs(), { href: "/games/calendar/", label: "Calendar" }, { href: `/games/platforms/${platformId}/`, label: platform.short }, { href: platformMonthPath(platformId, key), label }],
    intro: [
      `${list.length} notable ${platform.name} games in this catalogue have a ${label} date: ${names.join(", ")}.`,
      `A date counts as confirmed only when a publisher page or a cited public release list names it. Scheduled means public calendars agree, and the day can still move. Entries below follow release order and link to the full page for each game.`,
    ],
    extraLd: [itemListLd(`${platform.short} games releasing in ${label}`, list), faqLd(faqs)],
    main: `<section class="entries">${entries}</section>
      <section><h2>${esc(platform.short)} release calendar by month</h2><nav class="related">${monthLinks}</nav></section>
      <section><h2>More ways to browse ${esc(label)}</h2><nav class="related"><a href="${esc(monthPath(key))}">All platforms, ${esc(label)}</a><a href="/games/platforms/${platformId}/">${esc(platform.name)} release schedule</a><a href="/games/calendar/${year}/">${esc(year)} release calendar</a></nav></section>
      ${faqHtml(faqs)}`,
  };
}

function monthPath(key) {
  const [year, month] = key.split("-");
  return `/games/calendar/${year}/${MONTHS[Number(month) - 1].toLowerCase()}/`;
}

function gamesOnDates(games, predicate) {
  const out = [];
  for (const game of games) {
    const matches = normalizedReleases(game)
      .filter((release) => release.precision === "day" && predicate(release.date))
      .sort(compareRelease);
    if (!matches.length) continue;
    const lead = matches[0];
    out.push({ ...game, lead, when: formatWhen(lead) });
  }
  return out.sort((a, b) => compareRelease(a.lead, b.lead) || a.name.localeCompare(b.name));
}

function appearancesInMonth(games, key) {
  const out = [];
  for (const game of games) {
    const release = game.releases.find((item) => (item.precision === "day" || item.precision === "month") && String(item.date).startsWith(key));
    if (!release) continue;
    const date = release.precision === "month" ? `${release.date}-01` : release.date;
    const lead = { ...release, date };
    out.push({ ...game, lead, when: formatWhen(lead) });
  }
  return out.sort((a, b) => compareRelease(a.lead, b.lead) || a.name.localeCompare(b.name));
}

function byDate(games) {
  return [...games].sort((a, b) => compareRelease(a.lead, b.lead) || a.name.localeCompare(b.name));
}

// Schema.org wants uploadDate as a datetime with a timezone. Date-only values are UTC midnight.
export function withTimeZone(value) {
  if (value == null || value === "") return undefined;
  const text = String(value).trim();
  if (/[zZ]$/.test(text) || /[+-]\d{2}:\d{2}$/.test(text)) return text;
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return `${text}T00:00:00Z`;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(text)) return `${text}:00Z`;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(text)) return `${text}Z`;
  return text;
}

function videoGameLd(game) {
  const node = {
    "@type": "VideoGame",
    name: game.name,
    description: game.blurb,
    url: abs(game.path),
    genre: game.genres.map((id) => GENRES[id].name),
    gamePlatform: platformNames(game.platforms),
  };
  if (game.developer) node.author = { "@type": "Organization", name: game.developer };
  if (game.publisher) node.publisher = { "@type": "Organization", name: game.publisher };
  if (game.image) node.image = abs(game.image);
  if (game.lead.precision === "day" && game.status.code === "released") node.datePublished = game.lead.date;
  if (game.lead.precision === "day") {
    node.additionalProperty = {
      "@type": "PropertyValue",
      name: "Release date",
      value: formatWhen(game.lead),
    };
  }
  if (game.trailer) {
    const id = game.trailer.match(/[?&]v=([^&]+)/)?.[1];
    node.trailer = {
      "@type": "VideoObject",
      name: game.trailerTitle || `${game.name} trailer`,
      description: game.trailerDescription || `${game.trailerTitle || `${game.name} trailer`}, the official video for ${game.name}.`,
      url: game.trailer,
      embedUrl: id ? `https://www.youtube.com/embed/${id}` : undefined,
      thumbnailUrl: id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : undefined,
      uploadDate: withTimeZone(game.trailerUploadDate),
    };
  }
  return node;
}

function gameFaqs(game) {
  const platformText = game.platforms.length
    ? `${game.name} is listed for ${platformNames(game.platforms).join(", ")}.`
    : `A platform list for ${game.name} has not been confirmed.`;
  const delayText = game.delays?.length
    ? game.delays.join(" ")
    : `Plibli does not have a confirmed delay history for ${game.name}.`;
  const dateText = game.lead.precision === "day"
    ? `${game.name} is dated ${formatWhen(game.lead)}. That date is marked ${confidenceLabel(game.lead.confidence).toLowerCase()}.`
    : game.lead.precision === "year" || game.lead.precision === "month"
      ? `${game.name} has a ${formatWhen(game.lead)} window and no locked day. Treat the exact date as TBA.`
      : `${game.name} does not have a public release date. It stays TBA until a publisher names one.`;
  return [
    { q: `When does ${game.name} come out?`, a: dateText },
    { q: `What platforms is ${game.name} on?`, a: platformText },
    { q: `Has ${game.name} been delayed?`, a: delayText },
    { q: `Who is making ${game.name}?`, a: [game.developer && `Developer: ${game.developer}.`, game.publisher && `Publisher: ${game.publisher}.`].filter(Boolean).join(" ") || "A studio credit is not locked on this page." },
  ];
}

function amazonBlock(game, asOf) {
  const label = shopLabel(game, asOf);
  if (!label) return "";
  return `<p>${shopButton(game, asOf, "cta")}</p>`;
}

function releaseTable(game) {
  const rows = game.releases.map((release) => {
    const platforms = release.platforms?.length ? platformShort(release.platforms) : "Platforms TBA";
    const kindLabel = { release: "Launch", port: "Later platform", "early-access": "Early access", expansion: "Expansion", "full-release": "Full release" };
    return `<tr><td>${esc(formatWhen({ ...release, date: release.precision === "month" ? `${release.date}-01` : release.precision === "year" ? `${release.date}-01-01` : release.date }))}</td><td>${esc(confidenceLabel(release.confidence))}</td><td>${esc(platforms)}</td><td>${esc(release.note || kindLabel[release.kind] || "")}</td></tr>`;
  }).join("");
  return `<div class="table-wrap"><table><thead><tr><th>Date</th><th>Status</th><th>Platforms</th><th>Note</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

function sourceList(game) {
  const sources = game.sources || [];
  if (!sources.length && !game.official) return "";
  const links = [
    game.official ? `<li><a href="${esc(game.official)}">Official page</a></li>` : "",
    game.trailer ? `<li><a href="${esc(game.trailer)}">${esc(game.trailerTitle || "Official trailer")}</a></li>` : "",
    ...sources.map((source) => `<li><a href="${esc(source.url)}">${esc(source.name)}</a></li>`),
  ].filter(Boolean);
  return `<section><h2>Sources</h2><ul class="sources">${links.join("")}</ul></section>`;
}

function relatedFor(game, games) {
  const scored = games
    .filter((other) => other.id !== game.id)
    .map((other) => {
      const sharedGenre = other.genres.some((genre) => game.genres.includes(genre)) ? 2 : 0;
      const sharedPlatform = other.platforms.some((platform) => game.platforms.includes(platform)) ? 1 : 0;
      return { other, score: sharedGenre + sharedPlatform + (other.anticipation || 0) / 100 };
    })
    .sort((a, b) => b.score - a.score || a.other.name.localeCompare(b.other.name));
  return scored.slice(0, 6).map((item) => item.other);
}

function monthLinks(keys) {
  return keys.map((key) => {
    const [year, month] = key.split("-");
    const label = `${MONTHS[Number(month) - 1]} ${year}`;
    return `<a href="${monthPath(key)}">${esc(label)}</a>`;
  }).join("");
}

const HOME_FAQ = [
  { q: "What games are coming out in 2026?", a: "Plibli lists the notable 2026 releases for PS5, Xbox Series X|S, Switch 2, PC and mobile by month. Open the 2026 calendar or a month page to see each game with its date and how sure that date is." },
  { q: "Which games already have 2027 release dates?", a: "Several 2027 games already have a fixed day, and others are announced only for a year or a season. The 2027 calendar shows both, and labels windows and TBA dates so they are not mistaken for confirmed days." },
  { q: "What new games come out this month?", a: "The This month page lists every notable release dated in the current month, and This week narrows it to the next seven days." },
  { q: "When does FNATI (Five Nights at Treasure Island) come out?", a: "The FNATI remake has no release date. Plibli's FNATI guide tracks what the developers have said, the delays, and where to download the official builds." },
  { q: "How often is the release calendar updated?", a: "The dates are checked against publisher pages and public release lists. The pages were last updated on DATE." },
];
function homeFaq() {
  return HOME_FAQ.map((faq) => ({ ...faq, a: faq.a.replace("DATE", UPDATED) }));
}

const ISSUE_URL = "https://github.com/anlap26/anlap26.github.io/issues/new";
const POLICY_DATE = "18 December 2026";

function trustPages() {
  const issue = `<a href="${ISSUE_URL}" rel="noopener">open a GitHub issue</a>`;
  return [
    page({
      path: "/games/about/",
      title: "About Plibli | Release dates, codes and browser games",
      description: "What Plibli is: an independent hub for release dates, free games, verified daily redeem codes and original free browser games.",
      keywords: "about Plibli, Plibli editorial policy, game release dates, free games, redeem codes, browser games",
      h1: "About Plibli",
      dateModified: "2026-12-18",
      crumbs: [...baseCrumbs(), { href: "/games/about/", label: "About" }],
      intro: [
        "Plibli is an independent gaming hub. It covers release dates, free games, verified daily redeem codes, and original free browser games.",
        `This page was last updated on ${POLICY_DATE}. Plibli is published by Anna.`,
      ],
      main: `<div class="trust">
        <section>
          <h2>Release dates</h2>
          <p>The <a href="/games/calendar/">release calendar</a> lists notable games for PlayStation 5, Xbox Series X|S, Nintendo Switch, Switch 2, PC and mobile. A date is marked confirmed when a publisher page or a cited public list names the day. Scheduled means public calendars agree and the day can still move. Window and TBA mean there is no locked day. Plibli does not invent a worldwide unlock hour.</p>
        </section>
        <section>
          <h2>Free games</h2>
          <p><a href="/games/free-games-this-week/">Free games this week</a> records giveaways and subscription additions only after they appear on the store's own page or announcement. Epic and Prime Gaming claims, PlayStation Plus and Xbox Game Pass are labelled for what they actually are. A subscription game is not described as a gift you keep.</p>
        </section>
        <section>
          <h2>How game codes are checked</h2>
          <p>A redeem code is listed on <a href="/games/codes/">the codes pages</a> only when at least two independent code trackers showed it as active on the check date. Plibli does not redeem-test codes. Codes that those trackers disagree on are left out. Each game page names the trackers used for that check and links to the official redemption page.</p>
        </section>
        <section>
          <h2>Original browser games</h2>
          <p>Plibli also publishes original free games that run in the browser, including <a href="/games/play/orbit-gap/">Orbit Gap</a>, <a href="/games/play/pava-run/">Pava Run</a>, <a href="/games/play/pava-frost-rush/">Pava Frost Rush</a>, <a href="/games/play/pava-on-ice/">Pava on Ice</a>, <a href="/games/play/pavas-ice-rush/">Pava's Ice Rush</a>, <a href="/games/play/dragon-maze/">Anna and the Lost Dragon</a> and <a href="/games/play/anna-and-the-dragon-2/">Anna and the Dragon 2</a>. They need no download and no account.</p>
        </section>
        <section>
          <h2>Editorial independence</h2>
          <p>Plibli is not affiliated with Sony, Microsoft, Nintendo, or the studios named on the calendar. Affiliate links, including Amazon and links to gaming stores, digital key shops, and game top-up or gift-card partners, do not change a release date, a code list, or a free-game offer. A sponsorship, if one is accepted, is labelled on the page it pays for. Corrections and press enquiries go through the <a href="/games/contact/">contact page</a>. The <a href="/games/privacy/">privacy policy</a> describes analytics, future advertising, and affiliate links.</p>
        </section>
      </div>`,
    }),
    page({
      path: "/games/contact/",
      title: "Contact Plibli | Press, studios and partnerships",
      description: "How to reach Plibli for press, indie studios, sponsorships, partnerships, privacy questions and corrections.",
      keywords: "contact Plibli, Plibli press, game developer contact, sponsorship, privacy corrections",
      h1: "Contact Plibli",
      dateModified: "2026-12-18",
      crumbs: [...baseCrumbs(), { href: "/games/contact/", label: "Contact" }],
      intro: [
        "Plibli does not publish a separate inbox. For anything about https://plibli.com/, open a GitHub issue and put the topic in the title.",
        `This page was last updated on ${POLICY_DATE}.`,
      ],
      main: `<div class="trust">
        <p><a class="cta" href="${ISSUE_URL}" rel="noopener">Open a GitHub issue</a></p>
        <dl class="facts">
          <div><dt>Press</dt><dd>Interviews, citations and reuse of a release date or code list. Name the page you are writing about.</dd></div>
          <div><dt>Studios</dt><dd>Indie developers and publishers can send a release date for the calendar, or a sponsorship enquiry. Include the game, the platforms, the date you want listed, and a public source.</dd></div>
          <div><dt>Partnerships</dt><dd>Gaming stores, digital key shops, and game top-up or gift-card programmes. Say who you represent and what the link would point to.</dd></div>
          <div><dt>Privacy</dt><dd>Questions about analytics, future advertising, or a correction to this site. Read the <a href="/games/privacy/">privacy policy</a> first, then ${issue} with "Privacy" or "Correction" in the title.</dd></div>
        </dl>
        <section>
          <h2>What to include</h2>
          <p>Use a title such as Press, Studio, Sponsorship, Partnership, Privacy, or Correction. For a wrong release date or a bad code, link the Plibli page and the source that shows the correction. Plibli does not offer accounts, a mailing list, or a contact form.</p>
          <p>Read <a href="/games/about/">about Plibli</a> for how dates and codes are checked.</p>
        </section>
      </div>`,
    }),
    page({
      path: "/games/privacy/",
      title: "Privacy and cookie policy | Plibli",
      description: "How Plibli uses cookieless GoatCounter, how future ads ask for consent, and how Amazon and other affiliate links work.",
      keywords: "Plibli privacy policy, Plibli cookie policy, GoatCounter Plibli, Plibli advertising",
      h1: "Privacy and cookie policy",
      dateModified: "2026-12-18",
      crumbs: [...baseCrumbs(), { href: "/games/privacy/", label: "Privacy" }],
      intro: [
        "Plibli is a static site of video game release dates, free-game listings, redeem codes and browser games, published by Anna.",
        `This policy was last updated on ${POLICY_DATE}.`,
      ],
      main: `<div class="trust">
        <section>
          <h2>Cookies</h2>
          <p>Plibli does not set tracking cookies and does not show a cookie banner today. The pages have no accounts and no mailing list.</p>
        </section>
        <section>
          <h2>Analytics</h2>
          <p>The site uses <a href="https://www.goatcounter.com/help/privacy" rel="noopener">GoatCounter</a>, a cookieless visitor counter. It counts page views, referrers and country, including campaign labels such as instagram, threads or youtube. GoatCounter sets no cookies and stores nothing in your browser. It does not follow you across other sites. No other analytics product runs on these pages.</p>
        </section>
        <section>
          <h2>Advertising</h2>
          <p>Plibli does not show ads today. If advertising is turned on later, it will be Google AdSense or a gaming ad network. Before those ads load for visitors in the European Economic Area, the United Kingdom or Switzerland, Plibli will ask for consent with a Google-certified consent management platform. That tool would set its own cookies only after a choice. GoatCounter would stay cookieless either way. Advertising would not change release dates, code lists or free-game offers.</p>
        </section>
        <section>
          <h2>Affiliate partnerships</h2>
          <p>Some pages link to an Amazon.de search using affiliate tag cynews24-21. Pages may also link to gaming stores, digital key shops, and game top-up or gift-card partners. If you use an affiliate link, Plibli may earn a commission at no extra cost to you. The merchant sets the price and may set its own cookies after you leave Plibli. Plibli is not affiliated with Sony, Microsoft, Nintendo, or the studios named on these pages. There are no sportsbook links or wagering offers.</p>
        </section>
        <section>
          <h2>What the pages store</h2>
          <p>Search in the header is an ordinary form. Browser games may save a score, unlocked level or settings in local storage on your device. That data stays in the browser and is not sent to Plibli.</p>
        </section>
        <section>
          <h2>Hosting</h2>
          <p>The files are hosted on GitHub Pages. GitHub processes the request that delivers each file, under GitHub's own terms.</p>
        </section>
        <section>
          <h2>Contact</h2>
          <p>For a privacy question or a correction about <a href="https://plibli.com/">https://plibli.com/</a>, use the <a href="/games/contact/">contact page</a> or ${issue}. See also <a href="/games/about/">about Plibli</a>.</p>
        </section>
      </div>`,
    }),
  ];
}

export function buildGamesSite(data, { today, extras } = {}) {
  validateReleaseData(data);
  // Never build an older week than today in Cyprus time.
  const asOf = today && today > data.asOf ? today : data.asOf;
  UPDATED = formatDay(data.updated || data.asOf);
  const games = data.games.map((game) => viewGame(game, asOf));
  const week = weekRange(asOf);
  const month = asOf.slice(0, 7);
  const thisWeek = gamesOnDates(games, (date) => date >= week.start && date <= week.end);
  const thisMonth = appearancesInMonth(games, month);
  const justOut = gamesOnDates(games, (date) => date >= addDays(asOf, -21) && date <= asOf);
  const coming = gamesOnDates(games, (date) => date > asOf && date <= addDays(asOf, 45));
  const anticipatedAll = [...games].filter((game) => (game.anticipation || 0) >= 50).sort((a, b) => b.anticipation - a.anticipation || a.name.localeCompare(b.name));
  // A game already out (its headline day is in the past) is no longer "anticipated".
  const isOut = (game) => game.lead.precision === "day" && game.lead.date < asOf;
  const anticipated = anticipatedAll.filter((game) => !isOut(game));
  const anticipatedOut = anticipatedAll.filter(isOut);

  const monthKeys = [];
  for (const game of games) {
    for (const release of game.releases) {
      if (release.precision === "day") monthKeys.push(release.date.slice(0, 7));
      if (release.precision === "month") monthKeys.push(release.date.slice(0, 7));
    }
  }
  const months = [...new Set(monthKeys)].sort();
  const years = [...new Set(games.flatMap((game) => game.releases.map((release) => (release.date || "").slice(0, 4))).filter((year) => /^\d{4}$/.test(year)))].sort();

  const pages = [];

  pages.push(page({
    path: "/games/",
    current: "home",
    title: "Video Game Release Calendar 2026 and 2027: Dates by Platform | Plibli",
    description: `Video game release calendar for 2026 and 2027: upcoming PS5, Xbox Series X|S, Switch 2, PC and mobile release dates by month, with confirmed, scheduled and TBA labels. Updated ${UPDATED}.`,
    keywords: "video game release calendar 2026, video game release calendar 2027, upcoming game release dates, new game releases this month, PS5 release dates 2026, Switch 2 release dates, Xbox release dates 2026, PC game release dates, game release schedule, FNATI release date",
    h1: "Video game release dates, with the unsure ones labelled",
    h1Class: "eyebrow",
    deferIntro: true,
    crumbs: baseCrumbs(),
    intro: [
      "Plibli is a calendar of notable games for PlayStation 5, Xbox Series X|S, Switch 2, PC and mobile. It also keeps late 2025 launches and announced 2027 and 2028 windows.",
      "A date is confirmed only when a publisher page or a cited public list says so. Scheduled means several public calendars agree and the day can still move. Window and TBA mean no locked day.",
    ],
    extraLd: [
      faqLd([
        { q: "What does Plibli count as confirmed?", a: "Confirmed means a publisher page or a cited public release list names the date. Scheduled means public calendars agree but Plibli has not opened a publisher page for that day. Window and TBA mean there is no locked day." },
        ...homeFaq(),
      ]),
      itemListLd("Most anticipated upcoming games on Plibli", anticipated.slice(0, 8)),
      ourGamesLd(),
    ],
    main: (() => {
      const featured = [...games]
        .filter((game) => game.lead.precision === "day" && game.lead.date > asOf)
        .sort((a, b) => (b.anticipation || 0) - (a.anticipation || 0) || compareRelease(a.lead, b.lead))[0] || anticipated[0];
      const genre = GENRES[featured.genres[0]].name.toUpperCase();
      const line = featured.blurb.split(/(?<=\.)\s/)[0];
      return `${codesAnnounceHtml(extras?.codes, esc)}${playFreeSection()}<div class="stage">
      <section class="hero">
        <div class="hero-art">${artMarkup(featured, "hero")}</div>
        <div class="hero-copy">
          <p class="kicker">${esc(genre)}</p>
          <p class="hero-title">${esc(featured.name)}</p>
          <p class="tag">${esc(line)}</p>
          ${countdownBlock(featured, asOf)}
          <div class="pills">${platformPills(featured.platforms)}</div>
          <a class="cta" href="${esc(featured.path)}">View game</a>
          ${featured.imageCredit ? `<p class="credit">Image: ${esc(featured.imageCredit)}</p>` : ""}
        </div>
      </section>
      <aside class="rank">
        <header><h2>Most anticipated</h2><a href="/games/most-anticipated/">View all</a></header>
        ${rankList(anticipated.slice(0, 5))}
        <a class="full" href="/games/most-anticipated/">See full ranking</a>
      </aside>
      <section class="week">
        <header class="section-head"><h2>Coming this week</h2><span data-week-span>${esc(formatSpan(week.start, week.end))}</span></header>
        ${monthTabs(months, month)}
        ${thisWeek.length ? `<ol class="covers" data-week-list>${thisWeek.map((game) => coverCard(game, asOf)).join("")}</ol><p class="empty" data-week-empty hidden>No notable release falls in this week. <a href="/games/calendar/">Open the calendar</a>.</p>` : `<p class="empty">No notable release falls in this week.</p>`}
        <p class="more"><a href="/games/this-week/">View full week</a></p>
        <!-- launch-guides:start --><nav class="related" aria-label="Launch guides"><a href="/games/free-games-this-week/">Free games this week: Epic, PS Plus, Game Pass, Prime</a><a href="/games/codes/">Game codes: Genshin, Star Rail, ZZZ, Blox Fruits</a><a href="/games/path-of-exile-2-release-time/">Path of Exile 2 1.0 release time: unlock in your time zone</a><a href="/games/game-awards-2026/">The Game Awards 2026 announcements, release dates and winners</a></nav><!-- launch-guides:end -->
      </section>
    </div>
    <section>
      <div class="section-head"><h2>Recently released</h2><a href="/games/this-month/">This month</a></div>
      ${gameList(justOut.slice(0, 6), "Nothing notable in the past three weeks.", asOf)}
    </section>
    <section>
      <div class="section-head"><h2>Release-date questions</h2></div>
      <nav class="related">${anticipated.slice(0, 6).map((game) => `<a href="${esc(game.questionPath)}">${esc(queryLabel(game))} release date</a>`).join("")}</nav>
    </section>
    <section>
      <div class="section-head"><h2>FNATI remake guides</h2><a href="/games/fnati/">All FNATI pages</a></div>
      <p class="lede">The Five Nights at Treasure Island remake has no release date and will not launch in 2026. These guides cover the status, characters, ending and official downloads.</p>
      <nav class="cards">${FNATI_GUIDES.map((guide) => `<a class="card" href="${esc(guide.path)}"><strong>${esc(guide.label)}</strong><span>${esc(guide.blurb)}</span></a>`).join("")}</nav>
    </section>
    <section>
      <div class="section-head"><h2>Release calendar by month</h2><a href="/games/calendar/">Full calendar</a></div>
      <nav class="related" aria-label="Month guides"><a href="/games/calendar/pc/2026-12/">New PC games December 2026</a><a href="/games/calendar/2027/january/">January 2027 game releases: PC, PS5, Switch 2, Xbox</a><a href="/games/fnati/">FNATI 2026 release date</a></nav>
      <nav class="related">${months.filter((key) => key >= asOf.slice(0, 7)).slice(0, 12).map((key) => `<a href="${esc(monthPath(key))}">${esc(MONTHS[Number(key.slice(5, 7)) - 1])} ${esc(key.slice(0, 4))} releases</a>`).join("")}</nav>
    </section>
    <section>
      <div class="section-head"><h2>Release dates by platform</h2><a href="/games/platforms/">All platforms</a></div>
      <nav class="related"><a href="/games/platforms/ps5/">PS5 release dates</a><a href="/games/platforms/xbox-series/">Xbox Series X|S release dates</a><a href="/games/platforms/switch-2/">Switch 2 release dates</a><a href="/games/platforms/switch/">Switch release dates</a><a href="/games/platforms/pc/">PC release dates</a><a href="/games/platforms/mobile/">Mobile release dates</a></nav>
    </section>
    <section class="status-guide">
      <h2>How to read release-date labels</h2>
      <div class="table-wrap"><table><thead><tr><th>Label</th><th>What it means</th></tr></thead><tbody>
        <tr><td>Confirmed</td><td>A publisher page or a cited public list names the exact day.</td></tr>
        <tr><td>Scheduled</td><td>Public calendars agree on the day, but the publisher has not locked it, so it can still move.</td></tr>
        <tr><td>Window</td><td>Only a month, quarter or season is known.</td></tr>
        <tr><td>TBA</td><td>No date has been announced.</td></tr>
      </tbody></table></div>
      <p>Every game page names its sources and shows the delay history when a date has moved. Plibli does not invent a worldwide unlock hour.</p>
      <h3>Where to go next</h3>
      <nav class="related" aria-label="Plibli sections"><a href="/games/codes/">Active game codes</a><a href="/games/genshin-wish-calculator/">Genshin wish calculator</a><a href="/games/free-games-this-week/">Free games this week</a><a href="/games/play/pava-run/">Free browser games</a><a href="/games/roblox-username-generator/">Roblox username generator</a><a href="/games/about/">How Plibli checks dates and codes</a></nav>
    </section>
    <section class="faq">
      <h2>Video game release calendar FAQ</h2>
      ${homeFaq().map((faq) => `<details><summary>${esc(faq.q)}</summary><p>${esc(faq.a)}</p></details>`).join("")}
    </section>`;
    })(),
  }));

  pages.push(page({
    path: "/games/calendar/",
    current: "calendar",
    title: "Video game release calendar 2025–2028 | Plibli",
    description: `Browse notable game releases by year and month, from late 2025 through announced 2027 and 2028 windows. Updated ${UPDATED}.`,
    h1: "Release calendar",
    crumbs: [...baseCrumbs(), { href: "/games/calendar/", label: "Calendar" }],
    intro: ["Pick a year, then a month. Games without a day sit on the year page instead of a made-up date."],
    extraLd: [],
    main: `<nav class="cards">${years.map((year) => `<a class="card" href="/games/calendar/${year}/"><strong>${esc(year)}</strong><span>Notable releases</span></a>`).join("")}</nav>
    <section><h2>Months with a notable date</h2><nav class="chips">${monthLinks(months)}</nav></section>
    <section><h2>Month guides</h2><nav class="related"><a href="/games/calendar/pc/2026-12/">New PC games December 2026</a><a href="/games/calendar/2027/january/">January 2027 game releases: PC, PS5, Switch 2, Xbox</a><a href="/games/fnati/">FNATI 2026 release date</a></nav></section>`,
  }));

  for (const year of years) {
    const yearGames = games.filter((game) => game.releases.some((release) => (release.date || "").startsWith(year)));
    const yearMonths = months.filter((key) => key.startsWith(year));
    pages.push(page({
      path: `/games/calendar/${year}/`,
      current: "calendar",
      title: `${year} video game release schedule | Plibli`,
      description: trimMeta(`Notable ${year} game releases by month for PS5, Xbox, Switch 2, PC and mobile. ${yearGames.slice(0, 3).map((game) => game.name).join(", ")}.`),
      h1: `${year} game releases`,
      crumbs: [...baseCrumbs(), { href: "/games/calendar/", label: "Calendar" }, { href: `/games/calendar/${year}/`, label: year }],
      intro: [`Notable ${year} releases in this catalogue. Annual sports games and storefront-only indies are not all listed.`],
      extraLd: [itemListLd(`${year} notable releases`, byDate(yearGames))],
      main: `<nav class="chips">${monthLinks(yearMonths)}</nav>
      <section><h2>Everything dated in ${esc(year)}</h2>${gameList(byDate(yearGames), `No notable ${year} release is in the catalogue.`, asOf)}</section>`,
    }));
  }

  const platformMonths = [];
  for (const key of months.filter((m) => m >= asOf.slice(0, 7))) {
    for (const platformId of Object.keys(PLATFORMS)) {
      const list = platformMonthList(games, platformId, key);
      if (list.length >= PLATFORM_MONTH_MIN) platformMonths.push({ platformId, key, list });
    }
  }

  for (const key of months) {
    const [year, monthNumber] = key.split("-");
    const label = `${MONTHS[Number(monthNumber) - 1]} ${year}`;
    const list = appearancesInMonth(games, key);
    const names = list.slice(0, 3).map((game) => game.name).join(", ");
    const index = months.indexOf(key);
    const prev = months[index - 1];
    const next = months[index + 1];
    if (key === "2027-01") {
      pages.push(page(januaryHub({
        list,
        platformMonths,
        asOf,
        months,
        monthTabsHtml: monthTabs(months, key),
        pager: `<nav class="pager">${prev ? `<a href="${monthPath(prev)}">Previous month</a>` : "<span></span>"}<a href="/games/calendar/${year}/">${esc(year)} overview</a>${next ? `<a href="${monthPath(next)}">Next month</a>` : "<span></span>"}</nav>`,
      })));
      continue;
    }
    pages.push(page({
      path: monthPath(key),
      current: "calendar",
      title: `${label} game releases | Plibli`,
      description: trimMeta(`${label} notable releases: ${names || "dates still being added"}. Platforms, status and links to each game.`),
      h1: `${label} game releases`,
      crumbs: [...baseCrumbs(), { href: "/games/calendar/", label: "Calendar" }, { href: `/games/calendar/${year}/`, label: year }, { href: monthPath(key), label }],
      intro: [`Notable games with a ${label} date. Confirmed, scheduled and early-access launches are labelled on each row.`],
      extraLd: [itemListLd(`${label} game releases`, list)],
      main: `${monthTabs(months, key)}
      <nav class="pager">${prev ? `<a href="${monthPath(prev)}">Previous month</a>` : "<span></span>"}<a href="/games/calendar/${year}/">${esc(year)} overview</a>${next ? `<a href="${monthPath(next)}">Next month</a>` : "<span></span>"}</nav>
      ${gameList(list, `No notable day-dated release in ${label}.`, asOf)}
      ${platformMonths.some((item) => item.key === key) ? `<section><h2>${esc(label)} by platform</h2><nav class="related">${platformMonths.filter((item) => item.key === key).map((item) => `<a href="${esc(platformMonthPath(item.platformId, key))}">${esc(PLATFORMS[item.platformId].short)} games in ${esc(label)}</a>`).join("")}</nav></section>` : ""}`,
    }));
  }

  for (const item of platformMonths) pages.push(page(platformMonthPage({ ...item, platformMonths, asOf })));

  pages.push(page({
    path: "/games/this-week/",
    current: "week",
    title: `Games releasing this week (${formatSpan(week.start, week.end)}) | Plibli`,
    description: trimMeta(`Notable games dated ${formatDay(week.start)} to ${formatDay(week.end)}. ${thisWeek.map((game) => game.name).join(", ") || "No flagship falls in this week."}`),
    h1: `Releasing this week, ${formatDay(week.start)} to ${formatDay(week.end)}`,
    crumbs: [...baseCrumbs(), { href: "/games/this-week/", label: "This week" }],
    intro: [
      `The week runs from ${formatDay(week.start)} to ${formatDay(week.end)}, using the catalogue date of ${formatDay(asOf)}.`,
      thisWeek.length
        ? `Notable names dated this week: ${thisWeek.map((game) => game.name).join(", ")}.`
        : "No notable day-dated game in this catalogue falls in the week. The next dated releases are below.",
    ],
    extraLd: [itemListLd("Games releasing this week", thisWeek)],
    main: (thisWeek.length ? `<ol class="covers wrap" data-week-list>${thisWeek.map((game) => coverCard(game, asOf)).join("")}</ol><p class="empty" data-week-empty hidden>This list was built for an earlier week. <a href="/games/calendar/">Open the calendar</a> for current dates.</p>` : gameList(thisWeek, "No notable game in this catalogue is dated for this week.", asOf)) + `<section><div class="section-head"><h2>Just after this week</h2></div>${coming.length ? `<ol class="covers wrap" data-upcoming-list>${coming.slice(0, 8).map((game) => coverCard(game, asOf)).join("")}</ol>` : ""}</section>`,
  }));

  const monthLabel = `${MONTHS[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`;
  pages.push(page({
    path: "/games/this-month/",
    current: "month",
    title: `Games releasing in ${monthLabel} | Plibli`,
    description: trimMeta(`What is releasing in ${monthLabel}: ${thisMonth.slice(0, 4).map((game) => game.name).join(", ")}. Updated ${UPDATED}.`),
    h1: `Releasing in ${monthLabel}`,
    crumbs: [...baseCrumbs(), { href: "/games/this-month/", label: "This month" }],
    intro: [`Every notable ${monthLabel} date in the catalogue, including games that have already shipped this month.`],
    extraLd: [itemListLd(`${monthLabel} releases`, thisMonth)],
    main: `${monthTabs(months, month)}${gameList(thisMonth, `No notable ${monthLabel} release.`, asOf)}<p><a href="${monthPath(month)}">${esc(monthLabel)} on the calendar</a></p>`,
  }));

  pages.push(page({
    path: "/games/platforms/",
    current: "platforms",
    title: "Game releases by platform | Plibli",
    description: `PS5, Xbox Series X|S, Switch 2, Switch, PC and mobile release lists, with dates and TBA windows. Updated ${UPDATED}.`,
    h1: "Releases by platform",
    crumbs: [...baseCrumbs(), { href: "/games/platforms/", label: "Platforms" }],
    intro: ["Open a platform for every notable game that names it. A later port is included even when the original launch was earlier."],
    extraLd: [],
    main: `<nav class="cards">${Object.entries(PLATFORMS).map(([id, platform]) => {
      const count = games.filter((game) => game.platforms.includes(id)).length;
      return `<a class="card" href="/games/platforms/${id}/"><strong>${esc(platform.name)}</strong><span>${count} notable games</span></a>`;
    }).join("")}</nav>`,
  }));

  for (const [id, platform] of Object.entries(PLATFORMS)) {
    const list = byDate(games.filter((game) => game.platforms.includes(id)));
    const amazon = platform.amazon
      ? `<p><a class="cta" rel="sponsored nofollow noopener" href="${esc(amazonSearch(platform.amazon))}">Buy on Amazon</a></p>`
      : "";
    pages.push(page({
      path: `/games/platforms/${id}/`,
      current: id,
      title: `${platform.name} release schedule | Plibli`,
      description: trimMeta(`${platform.name} notable releases for 2025–2028, including ${list.slice(0, 3).map((game) => game.name).join(", ")}.`),
      h1: `${platform.name} release schedule`,
      crumbs: [...baseCrumbs(), { href: "/games/platforms/", label: "Platforms" }, { href: `/games/platforms/${id}/`, label: platform.short }],
      intro: [`Notable games that list ${platform.name}. Dates that are only a year, or not announced, stay marked as a window or TBA.`],
      extraLd: [itemListLd(`${platform.name} releases`, list)],
      main: `${amazon}${gameList(list, `No notable ${platform.name} game is in the catalogue.`, asOf)}${platformMonths.some((item) => item.platformId === id) ? `<section><h2>${esc(platform.short)} releases month by month</h2><nav class="related">${platformMonths.filter((item) => item.platformId === id).map((item) => `<a href="${esc(platformMonthPath(id, item.key))}">${esc(platform.short)} games, ${esc(MONTHS[Number(item.key.slice(5)) - 1])} ${esc(item.key.slice(0, 4))}</a>`).join("")}</nav></section>` : ""}`,
    }));
  }

  pages.push(page({
    path: "/games/genres/",
    current: "genres",
    title: "Game releases by genre | Plibli",
    description: `Horror, RPG, racing, sports, shooter and other notable releases sorted by genre. Updated ${UPDATED}.`,
    h1: "Releases by genre",
    crumbs: [...baseCrumbs(), { href: "/games/genres/", label: "Genres" }],
    intro: ["A game can sit in more than one genre. The lists are a reading aid, not a store category."],
    extraLd: [],
    main: `<nav class="cards">${Object.entries(GENRES).map(([id, genre]) => `<a class="card" href="/games/genres/${id}/"><strong>${esc(genre.name)}</strong><span>${games.filter((game) => game.genres.includes(id)).length} games</span></a>`).join("")}</nav>`,
  }));

  for (const [id, genre] of Object.entries(GENRES)) {
    const list = byDate(games.filter((game) => game.genres.includes(id)));
    pages.push(page({
      path: `/games/genres/${id}/`,
      current: "genres",
      title: `${genre.name} game release dates | Plibli`,
      description: trimMeta(`${genre.blurb} Includes ${list.slice(0, 3).map((game) => game.name).join(", ") || "titles as they are dated"}.`),
      h1: `${genre.name} releases`,
      crumbs: [...baseCrumbs(), { href: "/games/genres/", label: "Genres" }, { href: `/games/genres/${id}/`, label: genre.name }],
      intro: [genre.blurb],
      extraLd: [itemListLd(`${genre.name} releases`, list)],
      main: gameList(list, `No notable ${genre.name.toLowerCase()} game is in the catalogue yet.`, asOf) + (id === "horror" ? `<section><h2>Five Nights at Treasure Island</h2><p>FNATI is a free fan game, so it is not listed among the dated commercial horror releases above. Plibli keeps a separate guide on the remake status, characters and official downloads.</p><nav class="related">${FNATI_GUIDES.map((guide) => `<a href="${esc(guide.path)}">${esc(guide.label)}</a>`).join("")}</nav></section>` : ""),
    }));
  }

  pages.push(page({
    path: "/games/most-anticipated/",
    current: "anticipated",
    title: "Most Anticipated Games 2027: Upcoming Release Dates | Plibli",
    description: trimMeta(`Most anticipated games of 2027 and beyond, with release dates checked against publishers: ${anticipated.slice(0, 4).map((game) => queryLabel(game)).join(", ")} and more.`),
    h1: "Most anticipated games",
    crumbs: [...baseCrumbs(), { href: "/games/most-anticipated/", label: "Most anticipated" }],
    intro: [
      "This order reflects which announced games draw the most public attention in release-date coverage. It is not a poll, a review score, or a sales forecast.",
      "Games that have launched move to the Already out list below. Windows without a day stay marked TBA or with the year only.",
    ],
    extraLd: [itemListLd("Most anticipated upcoming games", anticipated)],
    main: `${rankList(anticipated)}${anticipatedOut.length ? `<section><div class="section-head"><h2>Already out</h2></div><p class="lede">These were on the anticipated list and have now launched.</p>${rankList(anticipatedOut, { out: true })}</section>` : ""}`,
  }));

  const siteFaqs = [
    { q: "What do confirmed, scheduled, window and TBA mean?", a: "Confirmed means a publisher page or a cited public list names the day. Scheduled means public release calendars agree and the day can still move. Window means a year or season has been stated without a day. TBA means no public date." },
    { q: "Does this list every game coming out?", a: "No. Plibli tracks notable releases people search for. It is not a complete Steam or eShop dump." },
    { q: "Which time zone are the dates in?", a: "Dates are calendar dates from the publisher or public list, not a worldwide unlock hour. Plibli does not invent a midnight time." },
    { q: "Is Plibli an official publisher site?", a: "No. Plibli is independent of Sony, Microsoft, Nintendo and the studios named here." },
    { q: "Do you list wagers?", a: "No. There are no sportsbook links or wagering offers on these pages." },
    { q: "Why are there Amazon links?", a: "Some pages link to an Amazon.de search for a game or console using affiliate tag cynews24-21. Pages may also link to gaming stores, digital key shops, and game top-up or gift-card partners. A purchase through an affiliate link can earn Plibli a commission. The merchant sets the price." },
    { q: "When was the calendar last updated?", a: `${UPDATED}. Change the dates in games/data/releases.json and rebuild the pages when a publisher moves a game.` },
    { q: "Is GTA 6 on PC?", a: "Grand Theft Auto VI launched on 19 November 2026 for PlayStation 5 and Xbox Series X|S. Rockstar has not announced a PC date, so the PC version stays TBA." },
  ];
  pages.push(page({
    path: "/games/faq/",
    current: "faq",
    title: "Video game release date FAQ | Plibli",
    description: "How Plibli labels confirmed, scheduled and TBA dates, plus answers on time zones, PC versions and affiliate links.",
    h1: "Release date FAQ",
    crumbs: [...baseCrumbs(), { href: "/games/faq/", label: "FAQ" }],
    intro: ["Short answers to the questions that sit under a release calendar. Each game also has its own date page."],
    extraLd: [faqLd(siteFaqs)],
    main: `${faqHtml(siteFaqs)}<section><h2>Date pages</h2><nav class="related">${anticipatedAll.map((game) => `<a href="${esc(game.questionPath)}">${esc(game.name)}</a>`).join("")}</nav></section>`,
  }));

  const letters = [...games].sort((a, b) => a.name.localeCompare(b.name));
  pages.push(page({
    path: "/games/all/",
    current: "home",
    title: "All notable game release dates | Plibli",
    description: "Every notable game on the Plibli calendar, from late 2025 through announced 2027 and 2028 windows. Search by name.",
    h1: "All notable games",
    crumbs: [...baseCrumbs(), { href: "/games/all/", label: "All games" }],
    intro: ["Search filters this list in the browser. Without JavaScript, the full list is still here."],
    extraLd: [itemListLd("All notable games", letters)],
    main: `<p class="hint" id="results">Showing ${letters.length} games. Use the search box above, or type here.</p>
    <form class="find find-inline" action="/games/all/" method="get">
      <label class="sr" for="filter-q">Filter games</label>
      <input id="filter-q" data-filter name="q" type="search" placeholder="Filter by name">
    </form>
    ${gameList(letters, "No games.", asOf)}
    <script src="/games/filter.js"></script>`,
  }));

  for (const game of games) {
    const faqs = gameFaqs(game);
    const aka = game.aka?.length ? ` Also searched as ${game.aka.join(", ")}.` : "";
    const monthHref = game.lead.precision === "day" || game.lead.precision === "month" ? monthPath(monthKey(game.lead.date)) : "";
    const platformLinks = game.platforms.map((id) => `<a href="/games/platforms/${id}/">${esc(PLATFORMS[id].short)}</a>`).join("");
    const genreLinks = game.genres.map((id) => `<a href="/games/genres/${id}/">${esc(GENRES[id].name)}</a>`).join("");
    pages.push(page({
      path: game.path,
      current: "calendar",
      title: gameTitle(game),
      description: trimMeta(`${game.name} release date: ${game.when} (${confidenceLabel(game.lead.confidence).toLowerCase()}) on ${game.platforms.length ? platformShort(game.platforms) : "unannounced platforms"}.${aka} Updated ${UPDATED}.`),
      h1: `${game.name} release date`,
      crumbs: [...baseCrumbs(), { href: "/games/calendar/", label: "Calendar" }, { href: game.path, label: game.name }],
      intro: [game.blurb],
      extraLd: [videoGameLd(game), faqLd(faqs)],
      main: `<section class="game-hero">
        ${artMarkup(game, "page")}
        <div>
          <p class="kicker">${esc(confidenceLabel(game.lead.confidence))}</p>
          <p class="big-date">${esc(game.when)}</p>
          <p class="badge ${esc(game.status.code)}">${esc(game.status.label)}</p>
          ${countdownBlock(game, asOf)}
          <div class="pills">${platformPills(game.platforms)}</div>
          ${amazonBlock(game, asOf)}
          ${game.imageCredit ? `<p class="credit">Image: ${esc(game.imageCredit)}</p>` : ""}
        </div>
      </section>
      <dl class="facts">
        ${game.developer ? `<div><dt>Developer</dt><dd>${esc(game.developer)}</dd></div>` : ""}
        ${game.publisher ? `<div><dt>Publisher</dt><dd>${esc(game.publisher)}</dd></div>` : ""}
        <div><dt>Platforms</dt><dd>${platformLinks || "Not confirmed"}</dd></div>
        <div><dt>Genre</dt><dd>${genreLinks}</dd></div>
        ${monthHref ? `<div><dt>Month</dt><dd><a href="${monthHref}">${esc(formatWhen({ ...game.lead, precision: "month", date: game.lead.date }))}</a></dd></div>` : ""}
      </dl>
      ${game.facts?.length ? `<section><h2>What is public</h2><ul>${game.facts.map((fact) => `<li>${esc(fact)}</li>`).join("")}</ul></section>` : ""}
      <section><h2>Release dates</h2>${releaseTable(game)}</section>
      ${game.delays?.length ? `<section><h2>Delay history</h2><ol class="delays">${game.delays.map((item) => `<li>${esc(item)}</li>`).join("")}</ol></section>` : ""}
      <p><a href="${esc(game.questionPath)}">When does ${esc(game.name)} come out?</a></p>
      ${faqHtml(faqs)}
      ${sourceList(game)}
      ${relatedHtml(relatedFor(game, games))}`,
    }));

    const queryName = queryLabel(game);
    const compactWhen = game.lead.precision === "day" ? formatShort(game.lead.date) + " " + game.lead.date.slice(0, 4) : game.when;
    pages.push(page({
      path: game.questionPath,
      current: "faq",
      title: trimMeta(`When does ${queryName} come out? ${compactWhen} | Plibli`, 72),
      description: trimMeta(`When does ${game.name} come out? ${faqs[0].a} Updated ${UPDATED}.`),
      h1: `When does ${game.name} come out?`,
      crumbs: [...baseCrumbs(), { href: "/games/faq/", label: "FAQ" }, { href: game.questionPath, label: `${game.name} release date` }],
      intro: [faqs[0].a],
      extraLd: [faqLd(faqs)],
      main: `<section class="game-hero">
        ${artMarkup(game, "ask")}
        <div>
          <p class="big-date">${esc(game.when)}</p>
          <p class="badge ${esc(game.status.code)}">${esc(game.status.label)}</p>
          ${countdownBlock(game, asOf)}
          <div class="pills">${platformPills(game.platforms)}</div>
          ${amazonBlock(game, asOf)}
          ${game.imageCredit ? `<p class="credit">Image: ${esc(game.imageCredit)}</p>` : ""}
        </div>
      </section>
      ${faqHtml(faqs)}
      <p><a href="${esc(game.path)}">Full ${esc(game.name)} page</a>${monthHref ? ` · <a href="${monthHref}">Month calendar</a>` : ""}</p>
      ${relatedHtml(relatedFor(game, games))}`,
    }));
  }

  if (extras) pages.push(...buildExtraPages(extras, { page, esc, formatDay, baseCrumbs, faqLd, asOf }));
  pages.push(...trustPages());

  const titles = new Set();
  const descriptions = new Set();
  for (const built of pages) {
    if (titles.has(built.title)) throw new Error(`duplicate title ${built.title}`);
    if (descriptions.has(built.description)) throw new Error(`duplicate description ${built.description}`);
    const freeCrossYear = built.path === "/games/free-games-this-week/" && /\(Dec \d+, \d{4} – Jan \d+, \d{4}\)/.test(built.title);
    if (built.title.length > (freeCrossYear ? 82 : 75)) throw new Error(`title too long (${built.title.length}) ${built.title}`);
    if (built.description.length < 50 || built.description.length > 170) throw new Error(`description length ${built.description.length} ${built.path}`);
    titles.add(built.title);
    descriptions.add(built.description);
  }

  return { pages, games, week, thisWeek, thisMonth, anticipated };
}

export function gamesSitemap(paths, lastmod) {
  const body = paths.map((path) => `  <url><loc>${esc(abs(path))}</loc><lastmod>${esc(lastmod)}</lastmod></url>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}
