// Free-games and codes pages for Plibli. Data lives in games/data/free-games.json
// and games/data/codes.json; nothing here invents an offer or a code.
const HOST = "https://anlap26.github.io";
const TZ = "Asia/Nicosia";

export const EXTRA_NAV = [
  { label: "Free Games", path: "/games/free-games-this-week/", id: "free" },
  { label: "Codes", path: "/games/codes/", id: "codes" },
  { label: "Play", path: "/games/play/orbit-gap/", id: "play" },
];

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function cyprusTime(iso) {
  const date = new Date(iso);
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(date).map((p) => [p.type, p.value]));
  return `${parts.day} ${parts.month} ${parts.hour}:${parts.minute} Cyprus time`;
}

function dayLabel(ymd) {
  const [y, m, d] = ymd.slice(0, 10).split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

// Calendar day for the codes headline. A date-only value is used as written.
// A timestamp is the calendar day in the site time zone, so a check just after
// local midnight is not labelled with the previous UTC day.
export function codesCheckedYmd(codes) {
  const raw = typeof codes?.checked === "string" ? codes.checked.trim() : "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  if (/^\d{4}-\d{2}-\d{2}T/.test(raw)) {
    const date = new Date(raw);
    if (!Number.isNaN(date.getTime())) {
      const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date).map((p) => [p.type, p.value]));
      return `${parts.year}-${parts.month}-${parts.day}`;
    }
  }
  const announce = typeof codes?.announce?.date === "string" ? codes.announce.date : "";
  return /^\d{4}-\d{2}-\d{2}/.test(announce) ? announce.slice(0, 10) : "";
}

function codesDateScript() {
  return `<script>(function(){var s=document.querySelector(".codes-announce-head strong");if(!s||s.dataset.live==="1")return;s.dataset.live="1";var months=["January","February","March","April","May","June","July","August","September","October","November","December"];var zone=${JSON.stringify(TZ)};fetch("/games/data/codes.json").then(function(r){return r.ok?r.json():null}).then(function(data){if(!data||typeof data.checked!=="string")return;var raw=data.checked.trim();var ymd=/^\\d{4}-\\d{2}-\\d{2}$/.test(raw)?raw:"";if(!ymd){var d=new Date(raw);if(isNaN(d.getTime()))return;var parts={};new Intl.DateTimeFormat("en-GB",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(d).forEach(function(p){parts[p.type]=p.value});ymd=parts.year+"-"+parts.month+"-"+parts.day;}var bits=ymd.split("-");var label=Number(bits[2])+" "+months[Number(bits[1])-1]+" "+bits[0];var announced=data.announce&&typeof data.announce.date==="string"?data.announce.date.slice(0,10):"";s.textContent=(announced===ymd?"New codes · checked ":"Active codes — checked ")+label+":";}).catch(function(){});})();</script>\n`;
}

function when(value, formatDay) {
  if (!value) return "";
  return /T/.test(value) ? cyprusTime(value) : formatDay(value.slice(0, 10));
}

function monthYear(ymd) {
  const [y, m] = ymd.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

// Week shown in the free-games title: the check date through seven days later, e.g. "Dec 17–24, 2026".
function weekRange(ymd) {
  const [y, m, d] = ymd.slice(0, 10).split("-").map(Number);
  const start = new Date(Date.UTC(y, m - 1, d));
  const end = new Date(Date.UTC(y, m - 1, d + 7));
  const sm = MONTHS[start.getUTCMonth()].slice(0, 3);
  const em = MONTHS[end.getUTCMonth()].slice(0, 3);
  if (start.getUTCFullYear() !== end.getUTCFullYear()) return `${sm} ${start.getUTCDate()}, ${start.getUTCFullYear()} – ${em} ${end.getUTCDate()}, ${end.getUTCFullYear()}`;
  if (sm !== em) return `${sm} ${start.getUTCDate()} – ${em} ${end.getUTCDate()}, ${end.getUTCFullYear()}`;
  return `${sm} ${start.getUTCDate()}–${end.getUTCDate()}, ${end.getUTCFullYear()}`;
}

// Quality pass (1 Jan 2027): extra help on the codes pages, kept on every rebuild.
const REDEEM_STEPS = {
  "genshin-impact": [
    "Open the official Genshin Impact redemption page (link below) in a browser, or in the game open the Paimon menu, then Settings, then Account, then Redeem Code.",
    "Log in with the HoYoverse account you play on. Your Adventure Rank must be 10 or higher.",
    "Choose the server your character is on (Europe, America, Asia or TW, HK, MO).",
    "Paste the code exactly as written and confirm. A missing or extra character makes the code invalid.",
    "Open the in-game mail. Rewards arrive by mail and can take a few minutes.",
  ],
  "honkai-star-rail": [
    "Open the official Honkai: Star Rail redemption page (link below). On PC or Android you can also use Phone menu, then the menu icon, then Redemption Code. On iOS, use the website.",
    "Log in with the HoYoverse account you play on. Trailblaze Level 4 or higher is needed.",
    "Pick the server your account is on.",
    "Paste the code and confirm.",
    "Collect the rewards from the in-game mail.",
  ],
  "zenless-zone-zero": [
    "Open the official Zenless Zone Zero redemption page (link below), or in game open Menu, then More, then Redemption Code.",
    "Log in with the HoYoverse account you play on. Inter-Knot Level 5 and the finished prologue are needed.",
    "Pick the server your account is on.",
    "Paste the code and confirm.",
    "Collect the rewards from the in-game mail.",
  ],
  "blox-fruits": [
    "Open Blox Fruits on Roblox and wait until your character has loaded.",
    "Press the settings (gear) icon on the left side of the screen.",
    "Choose Redeem Codes.",
    "Paste the code exactly as written. Blox Fruits codes are case-sensitive.",
    "Press Redeem. The reward is added straight away.",
  ],
};

function redeemStepsHtml(game, esc) {
  const steps = REDEEM_STEPS[game.id];
  if (!steps) return "";
  return `<section class="redeem-steps"><h2>How to redeem ${esc(game.name)} codes, step by step</h2><ol>${steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol></section>`;
}

function codeProblemsHtml(game, checkedLabel, esc) {
  const rows = [
    ["The code has expired", "Codes often end without notice, sometimes on a date the publisher set. Check the expired list below."],
    ["It was already redeemed", "Each code works once per account. If you used it earlier, it will be rejected."],
    ["A typo or a wrong character", "Copy the code with the Copy button instead of typing it. Watch for O and 0, or I and 1."],
    game.id === "blox-fruits"
      ? ["Wrong letter case", "Blox Fruits codes are case-sensitive, so keep capital and small letters as shown."]
      : ["Wrong server", "Pick the server your character is on. A code redeemed on another server does not reach your account."],
    game.id === "blox-fruits"
      ? ["The reward is not visible", "EXP boosts start at once, but a boost does not stack with another boost; the timers add up instead."]
      : ["The reward is not in your bag", "HoYoverse sends code rewards by in-game mail. Open the mail and claim them."],
    ["Level requirement not met", game.id === "blox-fruits" ? "Make sure the game has fully loaded before you open the settings menu." : "The account must meet the level requirement stated in the redemption steps."],
  ];
  return `<section class="code-problems"><h2>Why a ${esc(game.name)} code may not work</h2><div class="table-wrap"><table><thead><tr><th>Problem</th><th>What to check</th></tr></thead><tbody>${rows.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join("")}</tbody></table></div><p class="offer-src">Codes on this page were last checked on ${esc(checkedLabel)}.</p></section>`;
}

function hubGuideHtml(codes, checkedLabel, esc) {
  const rows = codes.games.map((g) => `<tr><td><a href="${esc(codesPath(g))}">${esc(g.name)}</a></td><td>${g.codes.length}</td><td>${esc(g.currency)}</td><td>${esc(g.id === "blox-fruits" ? "In game: settings, then Redeem Codes" : "Official redemption page or the in-game menu")}</td></tr>`).join("");
  return `<section class="codes-guide"><h2>Where to redeem codes for each game</h2><div class="table-wrap"><table><thead><tr><th>Game</th><th>Active codes</th><th>Typical rewards</th><th>Where to redeem</th></tr></thead><tbody>${rows}</tbody></table></div><p>Each game page has step-by-step redemption instructions, the expired codes and a short troubleshooting table. Last checked on ${esc(checkedLabel)}.</p></section>`;
}

function relatedBlock(links, esc) {
  return `<!-- related:start --><section class="related-pages" aria-labelledby="related-h"><h2 id="related-h">Related</h2><nav class="related">${links.map(([href, label]) => `<a href="${esc(href)}">${esc(label)}</a>`).join("")}</nav></section><!-- related:end -->`;
}

function sourceLinks(sources, esc) {
  return sources.map((s) => `<a href="${esc(s.url)}" rel="nofollow noopener" target="_blank">${esc(s.name)}</a>`).join(" · ");
}

function articleLd({ path, headline, description, checked }) {
  return {
    "@type": "Article",
    "@id": `${HOST}${path}#article`,
    headline,
    description,
    datePublished: checked,
    dateModified: checked,
    inLanguage: "en",
    mainEntityOfPage: { "@id": `${HOST}${path}#webpage` },
    author: { "@type": "Organization", name: "Plibli" },
    publisher: { "@type": "Organization", name: "Plibli", logo: { "@type": "ImageObject", url: `${HOST}/games/icon-512.png` } },
    image: `${HOST}/games/icon-512.png`,
  };
}

function faqHtml(faqs, esc) {
  return `<section class="faq"><h2>Questions</h2>${faqs.map((faq) => `<details><summary>${esc(faq.q)}</summary><p>${esc(faq.a)}</p></details>`).join("")}</section>`;
}

const CODE_ART = "/games/art/codes";

// Portrait art for the codes hub and each game page. Keyed by codes.json game id so a
// daily codes update keeps this layout. Crop position lives in styles.css (.codes-art-*).
const CODE_THEMES = {
  "genshin-impact": {
    slug: "genshin",
    file: "genshin.webp",
    width: 704,
    height: 1280,
    altCard: "Genshin Impact 3D character artwork",
    altHero: "3D frost traveler in a cyan and gold coat waving under an aurora",
  },
  "honkai-star-rail": {
    slug: "hsr",
    file: "hsr.webp",
    width: 704,
    height: 1280,
    altCard: "Honkai: Star Rail 3D character artwork",
    altHero: "3D cosmic trailblazer in white, purple, and gold waving among stars",
  },
  "zenless-zone-zero": {
    slug: "zzz",
    file: "zzz.webp",
    width: 704,
    height: 1280,
    altCard: "Zenless Zone Zero 3D character artwork",
    altHero: "3D neon agent with magenta hair and cyan headphones giving a thumbs-up",
  },
  "blox-fruits": {
    slug: "blox",
    file: "blox.webp",
    width: 704,
    height: 1280,
    altCard: "Blox Fruits 3D character artwork",
    altHero: "3D pirate adventurer holding a glowing fruit on a bright sea",
    reward: "2x EXP & stat resets",
  },
};

const CHEST_ART = {
  file: "chest-hero.webp",
  width: 704,
  height: 1280,
  alt: "Glowing golden 3D treasure chest bursting with gems, stars, and coins",
};

function codePill(code, exp, esc) {
  const safe = esc(code);
  const expires = exp ? `<small class="code-expires">expires ${esc(exp)}</small>` : "";
  return `<span class="code-pill"><code>${safe}</code>${expires}<button type="button" class="code-copy" data-copy="${safe}" aria-label="Copy code ${safe}"><span class="code-copy-label">Copy</span></button></span>`;
}

function codesCopyScript() {
  return `<script>(function(){if(window.__plibliCodeCopy)return;window.__plibliCodeCopy=1;function status(){var n=document.getElementById("code-copy-status");if(n)return n;n=document.createElement("div");n.id="code-copy-status";n.className="sr";n.setAttribute("role","status");n.setAttribute("aria-live","polite");document.body.appendChild(n);return n;}function mark(btn,code){var label=btn.querySelector(".code-copy-label");btn.classList.add("is-copied");if(label)label.textContent="Copied!";btn.setAttribute("aria-label","Copied! "+code);status().textContent="Copied "+code;clearTimeout(btn._timer);btn._timer=setTimeout(function(){btn.classList.remove("is-copied");if(label)label.textContent="Copy";btn.setAttribute("aria-label","Copy code "+code);},1600);}function fallback(code){var ta=document.createElement("textarea");ta.value=code;ta.setAttribute("readonly","");ta.style.position="fixed";ta.style.left="-9999px";document.body.appendChild(ta);ta.focus();ta.select();var ok=false;try{ok=document.execCommand("copy");}catch(e){ok=false;}document.body.removeChild(ta);return ok;}document.addEventListener("click",function(e){var btn=e.target&&e.target.closest?e.target.closest(".code-copy"):null;if(!btn)return;var code=btn.getAttribute("data-copy")||"";var done=function(){mark(btn,code);};if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(code).then(done).catch(function(){if(fallback(code))done();});}else if(fallback(code))done();});})();</script>\n`;
}

function codesImg(file, alt, width, height, esc, priority) {
  const load = priority ? ' fetchpriority="high"' : ' loading="lazy"';
  return `<img src="${CODE_ART}/${file}" alt="${esc(alt)}" width="${width}" height="${height}"${load} decoding="async">`;
}

function codesHero({ variant, themeClass, artClass, kicker, h1, stats, image }) {
  return `<section class="codes-hero ${variant}${themeClass ? ` ${themeClass}` : ""}">
  <div class="codes-hero-copy">
    <p class="codes-kicker">${kicker}</p>
    <h1>${h1}</h1>
    <p class="codes-hero-stats">${stats}</p>
  </div>
  ${image ? `<div class="codes-hero-art ${artClass}">${image}</div>` : ""}
</section>\n`;
}

function rewardLabel(game) {
  return CODE_THEMES[game.id]?.reward || game.currency;
}

function codesCard(game, checkedLabel, esc) {
  const theme = CODE_THEMES[game.id];
  const art = theme
    ? `<span class="codes-card-art codes-art-${theme.slug}">${codesImg(theme.file, theme.altCard, theme.width, theme.height, esc, false)}<span class="codes-card-count">${game.codes.length} active</span></span>`
    : `<span class="codes-card-art codes-card-art-empty"><span class="codes-card-count">${game.codes.length} active</span></span>`;
  return `<a class="codes-card${theme ? ` codes-card-${theme.slug}` : ""}" href="${esc(codesPath(game))}">${art}<span class="codes-card-body"><strong>${esc(game.name)} codes</strong><span class="codes-reward">${esc(rewardLabel(game))}</span><span class="codes-checked">Checked ${esc(checkedLabel)}</span><span class="codes-card-cta">View codes</span></span></a>`;
}

const LOOTBAR_URL = "https://www.lootbar.com/a/1mIZ3v";
const LOOTBAR_NOTE = "Affiliate link — Plibli may earn a small commission at no extra cost to you.";
// HoYoverse top-ups only. Blox Fruits uses the official Roblox Gift Card card instead.
const LOOTBAR_GAMES = {
  "genshin-impact": "Primogems",
  "honkai-star-rail": "Stellar Jade",
  "zenless-zone-zero": "Polychrome",
};

// Same Amazon.de search as amazonSearch() in games-render.mjs: tag cynews24-21, no product ASIN.
const AMAZON_TAG = "cynews24-21";
const ROBLOX_GIFT_NOTE = "Affiliate link — we may earn a small commission at no extra cost to you.";

function amazonSearch(query) {
  const url = new URL("https://www.amazon.de/s");
  url.searchParams.set("k", query);
  url.searchParams.set("tag", AMAZON_TAG);
  return url.toString();
}

const ROBLOX_GIFT_CARD_URL = amazonSearch("Roblox Gift Card");

function lootbarCta(label, esc) {
  return `<a class="lootbar-cta" href="${LOOTBAR_URL}" target="_blank" rel="sponsored noopener noreferrer">${esc(label)}</a>`;
}

function lootbarNote(esc) {
  return `<p class="lootbar-note">${esc(LOOTBAR_NOTE)}</p>`;
}

function lootbarHub(esc) {
  return `<aside class="lootbar-banner" aria-label="Top up Primogems, Stellar Jade, or Polychrome"><div class="lootbar-copy"><p class="lootbar-kicker">Top up</p><h2>Need more Primogems, Stellar Jade, or Polychrome?</h2><p>Top up Genshin Impact, Honkai: Star Rail, and Zenless Zone Zero on LootBar.</p>${lootbarCta("Top up on LootBar", esc)}${lootbarNote(esc)}</div></aside>`;
}

function lootbarGame(game, esc) {
  const currency = LOOTBAR_GAMES[game.id];
  if (!currency) return "";
  return `<aside class="lootbar-card" aria-label="Top up ${esc(currency)}"><p class="lootbar-kicker">Top up</p><p class="lootbar-title">Need more ${esc(currency)}?</p><p>Top up ${esc(currency)} for ${esc(game.name)} on LootBar.</p>${lootbarCta(`Top up ${currency}`, esc)}${lootbarNote(esc)}</aside>`;
}

// Same card classes and page position as lootbarGame(), so the Blox Fruits block keeps that look on every codes rebuild.
function robloxGiftCard(game, esc) {
  if (game.id !== "blox-fruits") return "";
  return `<aside class="lootbar-card" aria-label="Official Roblox Gift Cards"><p class="lootbar-kicker">Gift cards</p><p class="lootbar-title">Need Robux for Blox Fruits gamepasses or fruit notifier?</p><p>Grab an official Roblox Gift Card on Amazon and redeem it for Robux.</p><a class="lootbar-cta" href="${esc(ROBLOX_GIFT_CARD_URL)}" target="_blank" rel="sponsored noopener noreferrer">${esc("Get Roblox Gift Cards on Amazon →")}</a><p class="lootbar-note">${esc(ROBLOX_GIFT_NOTE)}</p></aside>`;
}

// Codes announcement strip (home page and /codes/ hub). Driven by codes.json "announce": { date, games: [{ id, codes: [...], note }] }.
// The headline shows the latest check date (codes.json "checked", updated by the daily codes check), so the strip
// never looks stale on days without new codes; the day the announced codes were added is shown separately.
// Wrapped in codes-announce markers so it can be replaced on later days; omitted when there is nothing to show.
export function codesAnnounceHtml(codes, esc, { hub = false } = {}) {
  const a = codes?.announce;
  if (!a || !a.games?.length) return "";
  const byId = new Map(codes.games.map((g) => [g.id, g]));
  // Smaller Roblox games are stored separately; their announcement entries carry the game name.
  for (const x of a.games) {
    if (!byId.has(x.id) && typeof x.name === "string" && /^[a-z0-9-]+$/.test(x.id)) byId.set(x.id, { id: x.id, name: x.name });
  }
  const d = Number(a.date.slice(8, 10));
  const mon = MONTHS[Number(a.date.slice(5, 7)) - 1].slice(0, 3);
  const checkedYmd = codesCheckedYmd(codes);
  if (!checkedYmd) return "";
  const isNewToday = a.date.slice(0, 10) === checkedYmd;
  const head = isNewToday
    ? `<span class="codes-announce-tag">New</span> <strong>New codes · checked ${esc(dayLabel(checkedYmd))}:</strong>`
    : `<span class="codes-announce-tag">Active</span> <strong>Active codes — checked ${esc(dayLabel(checkedYmd))}:</strong>`;
  const items = a.games.filter((x) => byId.has(x.id) && x.codes?.length);
  if (!items.length) return "";
  const summary = items.map((x) => `<a href="${esc(codesPath(byId.get(x.id)))}">${esc(byId.get(x.id).name)} +${x.codes.length}</a>${x.note ? ` <span class="codes-announce-note">(${esc(x.note)})</span>` : ""}`).join(", ");
  const rows = items.map((x) => {
    const g = byId.get(x.id);
    const theme = CODE_THEMES[g.id];
    const list = x.codes.map((c) => {
      const code = typeof c === "string" ? c : c.code;
      const exp = typeof c === "string" ? "" : c.expires;
      return codePill(code, exp, esc);
    }).join(" ");
    const added = isNewToday ? "" : `<small class="codes-announce-added">added ${d} ${mon}</small> `;
    return `<li><a class="codes-announce-game${theme ? ` codes-game-${theme.slug}` : ""}" href="${esc(codesPath(g))}">${esc(g.name)}</a> <span class="codes-announce-codes">${added}${list}</span></li>`;
  }).join("");
  const boxClass = hub ? "codes-announce codes-spotlight" : "codes-announce";
  return `<!-- codes-announce:start -->\n<aside class="${boxClass}" aria-label="Active game codes"><p class="codes-announce-head">${head} ${summary}</p><ul class="codes-announce-list">${rows}</ul>${hub ? "" : `<a class="codes-announce-all" href="/games/codes/">All game codes</a>`}</aside>\n${codesDateScript()}${codesCopyScript()}<!-- codes-announce:end -->\n`;
}

export function codesPath(game) {
  return `/games/codes/${game.id}-codes/`;
}

export function buildExtraPages(extras, { page, esc, formatDay, baseCrumbs, faqLd }) {
  const pages = [];
  const free = extras.freeGames;
  const codes = extras.codes;
  const codeLinks = codes ? codes.games.map((game) => [codesPath(game), `${game.name} codes`]) : [];
  const staticLinks = [
    ["/games/this-week/", "Games releasing this week"],
    ["/games/most-anticipated/", "Most anticipated games"],
    ["/games/calendar/", "Video game release calendar"],
    ["/games/play/pava-frost-rush/", "Pava Frost Rush: free 3D skating game"],
    ["/games/play/dragon-maze/", "Dragon Maze: free browser maze game"],
    ["/games/play/pava-run/", "Pava Run: free browser runner game"],
  ];

  if (free) {
    const checked = free.checked;
    const label = monthYear(checked);
    const shortMonth = MONTHS[Number(checked.slice(5, 7)) - 1].slice(0, 3);
    const path = "/games/free-games-this-week/";
    const all = free.services.flatMap((service) => service.offers.map((offer) => ({ ...offer, service: service.name })));
    const current = all.filter((offer) => !offer.upcoming);
    const epicNow = free.services.find((s) => s.id === "epic")?.offers.filter((o) => !o.upcoming).map((o) => o.title) || [];
    const sections = free.services.map((service) => `<section class="offer-group" id="${esc(service.id)}">
      <div class="section-head"><h2>${esc(service.name)}</h2><span>${esc(service.kind)}</span></div>
      <p class="lede">${esc(service.how)} <a href="${esc(service.link)}" rel="nofollow noopener" target="_blank">Official page</a>.</p>
      <ul class="offers">${service.offers.map((offer) => `<li class="offer"${offer.ends ? ` data-ends="${esc(offer.ends.length === 10 ? `${offer.ends}T23:59:59+02:00` : offer.ends)}"` : ""}${offer.starts ? ` data-starts="${esc(offer.starts.length === 10 ? `${offer.starts}T00:00:00+02:00` : offer.starts)}"` : ""}>
        <p class="offer-title"><strong>${esc(offer.title)}</strong>${offer.upcoming ? ` <span class="badge scheduled" data-soon>Coming soon</span>` : ` <span class="badge upcoming">Available</span>`}</p>
        <p class="offer-meta">${esc(offer.platforms)}${offer.starts ? ` · from ${esc(when(offer.starts, formatDay))}` : ""}${offer.ends ? ` · until ${esc(when(offer.ends, formatDay))}` : ""}</p>
        <p class="offer-meta">${esc(offer.detail)}</p>
        <p class="offer-src">Source: ${sourceLinks(offer.sources, esc)} · checked ${esc(dayLabel(checked))}</p>
      </li>`).join("")}</ul>
      ${service.leaving ? `<p class="hint">${esc(service.leaving)}</p>` : ""}
    </section>`).join("");
    const faqs = [
      { q: "What is free on the Epic Games Store this week?", a: `${epicNow.join(", ") || "See the Epic section"}. Epic's own feed gives the start and end times; Plibli shows them in Cyprus time (UTC+2). Claimed games stay in your Epic library.` },
      { q: "Are PS Plus and Game Pass games really free?", a: "No. They are included with a paid subscription and stay playable only while you subscribe. Epic giveaways and Prime Gaming PC claims are yours to keep once claimed (Prime claims need an Amazon Prime membership)." },
      { q: "When can I add the PS Plus January 2027 games?", a: "PlayStation's blog says Ghost of Yōtei Legends, Kena: Bridge of Spirits, Party Animals and Tails of Iron 2: Whiskers of Winter are available from Tuesday 5 January to Monday 1 February 2027. The December games (Tony Hawk's Pro Skater 3+4, Dragon Ball Xenoverse 2 and Amnesia: The Bunker) can be added until Monday 4 January 2027." },
      { q: "How often is this page checked?", a: `Every offer here was checked on ${dayLabel(checked)} against the service's own page or announcement. Offers whose end time has passed are hidden automatically.` },
    ];
    const week = weekRange(checked);
    // No " | Plibli" suffix: the build rejects titles over 75 characters.
    const title = `Free games this week (${week}): Epic, Prime, PS Plus, Game Pass`;
    const description = `Free games this week (${week}): Epic Games Store giveaway, Prime Gaming PC claims, PS Plus and Game Pass additions, each with source and check date.`;
    pages.push(page({
      path,
      current: "free",
      title,
      description,
      keywords: `free games this week, free epic games this week, epic games free game, ps plus december 2026, ps plus january 2027, ps plus monthly games, game pass december 2026, prime gaming december 2026, free pc games ${label.toLowerCase()}, Plibli`,
      h1: `Free games this week (${week})`,
      crumbs: [...baseCrumbs(), { href: path, label: "Free games this week" }],
      intro: [
        `Real offers only, checked on ${dayLabel(checked)}: the Epic Games Store giveaway, Prime Gaming PC claims, PlayStation Plus and Xbox Game Pass. Each line links to where it was confirmed.`,
        "Epic and Prime Gaming games are free to keep once claimed. PS Plus and Game Pass games are included with a subscription. Times are in Cyprus time (UTC+2).",
      ],
      extraLd: [
        articleLd({ path, headline: title.replace(/ \| Plibli$/, ""), description, checked }),
        {
          "@type": "ItemList",
          name: `Free and included games, ${label}`,
          numberOfItems: current.length,
          itemListElement: current.map((offer, index) => ({ "@type": "ListItem", position: index + 1, name: `${offer.title} (${offer.service})`, url: offer.sources[0].url })),
        },
        faqLd(faqs),
      ],
      main: `<nav class="chips" aria-label="Services">${free.services.map((s) => `<a href="#${esc(s.id)}">${esc(s.name)}</a>`).join("")}</nav>
      ${sections}
      ${faqHtml(faqs, esc)}
      ${relatedBlock([["/games/codes/", "Game codes hub"], ...codeLinks, ...staticLinks], esc)}`,
    }));
  }

  if (codes) {
    const checked = codes.checked;
    const label = monthYear(checked);
    const hubPath = "/games/codes/";
    const hubTitle = `Game Codes ${label}: Genshin, Star Rail, ZZZ, Blox Fruits | Plibli`;
    const hubDescription = `Active game codes for ${label}: ${codes.games.map((g) => g.name).join(", ")}, checked ${dayLabel(checked)} with sources.`;
    const hubFaqs = [
      { q: "How does Plibli check codes?", a: codes.rule },
      { q: "Why did a code not work?", a: "Codes expire without warning, work once per account, can be server-specific and are often case-sensitive. Copy the code exactly and redeem it on the official page or in game." },
    ];
    const checkedLabel = dayLabel(checked);
    const totalActive = codes.games.reduce((sum, game) => sum + game.codes.length, 0);
    pages.push(page({
      path: hubPath,
      current: "codes",
      title: hubTitle,
      description: hubDescription,
      keywords: `game codes ${label.toLowerCase()}, redeem codes, ${codes.games.map((g) => `${g.name.toLowerCase()} codes`).join(", ")}, active codes, Plibli`,
      h1: `Game codes (${label})`,
      headingHtml: codesHero({
        variant: "codes-hero-hub",
        artClass: "codes-art-chest",
        kicker: esc("Free game codes"),
        h1: esc(`Game codes (${label})`),
        stats: `<span class="codes-count">${totalActive} active codes</span> <span class="codes-checked">Checked ${esc(checkedLabel)}</span>`,
        image: codesImg(CHEST_ART.file, CHEST_ART.alt, CHEST_ART.width, CHEST_ART.height, esc, true),
      }),
      bodyClass: "codes-page",
      lead: codesAnnounceHtml(codes, esc, { hub: true }),
      crumbs: [...baseCrumbs(), { href: hubPath, label: "Codes" }],
      intro: [`Active redeem codes for popular games, checked on ${dayLabel(checked)}. ${codes.rule}`],
      extraLd: [
        { "@type": "CollectionPage", "@id": `${HOST}${hubPath}#collection`, name: hubTitle.replace(/ \| Plibli$/, ""), url: `${HOST}${hubPath}`, dateModified: checked },
        { "@type": "ItemList", name: `Game code pages, ${label}`, numberOfItems: codes.games.length, itemListElement: codes.games.map((g, i) => ({ "@type": "ListItem", position: i + 1, name: `${g.name} codes`, url: `${HOST}${codesPath(g)}` })) },
        faqLd(hubFaqs),
      ],
      main: `<section class="codes-games" aria-labelledby="codes-games-h"><div class="section-head"><h2 id="codes-games-h">Pick a game</h2><span>${codes.games.length} games</span></div>
      <nav class="codes-grid">${codes.games.map((g) => codesCard(g, checkedLabel, esc)).join("")}</nav>
      ${lootbarHub(esc)}</section>
      ${hubGuideHtml(codes, checkedLabel, esc)}
      ${faqHtml(hubFaqs, esc)}
      ${relatedBlock([...codeLinks, ["/games/free-games-this-week/", "Free games this week"], ...staticLinks], esc)}`,
    }));

    for (const game of codes.games) {
      const path = codesPath(game);
      const title = `${game.name} Codes ${label}: Active Redeem Codes | Plibli`;
      const shortTitle = title.length > 75 ? `${game.short} Codes ${label}: Active Redeem Codes | Plibli` : title;
      const description = `${game.name} codes ${label}: ${game.codes.length} active redeem codes for ${game.currency}, checked ${dayLabel(checked)} on two trackers. Rewards and how to redeem.`;
      const faqs = [
        { q: `What are the active ${game.name} codes right now?`, a: `As of ${dayLabel(checked)}: ${game.codes.map((c) => c.code).join(", ")}.` },
        { q: `How do I redeem ${game.name} codes?`, a: game.redeemHow },
        { q: `Which ${game.name} codes have expired?`, a: game.expired?.length ? `Recently expired: ${game.expired.join(", ")}. Expired codes are not listed above.` : "Expired codes are removed from the list above." },
      ];
      const ann = codes.announce && codes.announce.date === checked ? codes.announce.games.find((x) => x.id === game.id) : null;
      const newCodes = new Set((ann?.codes || []).map((c) => (typeof c === "string" ? c : c.code)));
      const others = codes.games.filter((g) => g.id !== game.id).map((g) => [codesPath(g), `${g.name} codes`]);
      const theme = CODE_THEMES[game.id];
      const topup = lootbarGame(game, esc) || robloxGiftCard(game, esc);
      pages.push(page({
        path,
        current: "codes",
        title: shortTitle,
        description,
        keywords: `${game.name.toLowerCase()} codes, ${game.name.toLowerCase()} codes ${label.toLowerCase()}, ${game.name.toLowerCase()} redeem codes, ${game.name.toLowerCase()} active codes, free ${game.currency.toLowerCase()}, Plibli`,
        h1: `${game.name} codes (${label})`,
        headingHtml: codesHero({
          variant: "codes-hero-game",
          themeClass: theme ? `codes-theme-${theme.slug}` : "",
          artClass: theme ? `codes-art-${theme.slug}` : "",
          kicker: esc("Active redeem codes"),
          h1: esc(`${game.name} codes (${label})`),
          stats: `<span class="codes-count">${game.codes.length} active</span> <span class="codes-reward">${esc(rewardLabel(game))}</span> <span class="codes-checked">Checked ${esc(dayLabel(checked))}</span>`,
          image: theme ? codesImg(theme.file, theme.altHero, theme.width, theme.height, esc, true) : "",
        }),
        bodyClass: `codes-page${theme ? ` codes-theme-${theme.slug}` : ""}`,
        crumbs: [...baseCrumbs(), { href: hubPath, label: "Codes" }, { href: path, label: game.name }],
        intro: [
          `${game.codes.length} ${game.name} codes listed as active on ${dayLabel(checked)}. ${codes.rule}`,
        ],
        extraLd: [
          articleLd({ path, headline: shortTitle.replace(/ \| Plibli$/, ""), description, checked }),
          { "@type": "ItemList", name: `${game.name} codes, ${label}`, numberOfItems: game.codes.length, itemListElement: game.codes.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.code, description: c.reward })) },
          faqLd(faqs),
        ],
        main: `<section><div class="section-head"><h2>Active codes</h2><span>checked ${esc(dayLabel(checked))}</span></div>
        <ul class="codes">${game.codes.map((c) => `<li${newCodes.has(c.code) ? ' class="is-new"' : ""}><div class="code-line">${codePill(c.code, "", esc)}${newCodes.has(c.code) ? ' <span class="codes-new-badge">NEW</span>' : ""}</div><span class="code-reward">${esc(c.reward)}${c.note ? ` <em>${esc(c.note)}</em>` : ""}</span></li>`).join("")}</ul>
        <p class="offer-src">Sources: ${sourceLinks(game.sources, esc)}. ${game.extraNote ? esc(game.extraNote) : ""}</p>
        </section>
        ${topup ? `${topup}\n        ` : ""}<section><h2>How to redeem</h2><p>${esc(game.redeemHow)}</p><p><a class="cta slim" href="${esc(game.redeem)}" rel="nofollow noopener" target="_blank">${game.redeem.includes("roblox.com") ? "Open Blox Fruits on Roblox" : `Official ${esc(game.name)} redemption page`}</a></p></section>
        ${redeemStepsHtml(game, esc)}
        ${codeProblemsHtml(game, dayLabel(checked), esc)}
        ${faqHtml(faqs, esc)}
        ${relatedBlock([[hubPath, "All game codes"], ...(game.id === "genshin-impact" ? [["/games/genshin-wish-calculator/", "Genshin wish calculator"], ["/games/genshin-pity-calculator/", "Genshin pity calculator"], ["/games/genshin-pull-calculator/", "Genshin pull calculator"], ["/games/genshin-primogem-calculator/", "Genshin Primogem calculator"]] : []), ...others, ["/games/free-games-this-week/", "Free games this week"], ...staticLinks], esc)}
        ${codesCopyScript()}`,
      }));
    }
  }
  return pages;
}
