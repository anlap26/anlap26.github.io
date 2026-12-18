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

// Codes announcement strip (home page and /codes/ hub). Driven by codes.json "announce": { date, games: [{ id, codes: [...], note }] }.
// The headline shows the latest check date (codes.json "checked", updated by the daily codes check), so the strip
// never looks stale on days without new codes; the day the announced codes were added is shown separately.
// Wrapped in codes-announce markers so it can be replaced on later days; omitted when there is nothing to show.
export function codesAnnounceHtml(codes, esc, { hub = false } = {}) {
  const a = codes?.announce;
  if (!a || !a.games?.length) return "";
  const byId = new Map(codes.games.map((g) => [g.id, g]));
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
    const list = x.codes.map((c) => {
      const code = typeof c === "string" ? c : c.code;
      const exp = typeof c === "string" ? "" : c.expires;
      return `<code>${esc(code)}</code>${exp ? `<small>expires ${esc(exp)}</small>` : ""}`;
    }).join(" ");
    const added = isNewToday ? "" : `<small class="codes-announce-added">added ${d} ${mon}</small> `;
    return `<li><a class="codes-announce-game" href="${esc(codesPath(g))}">${esc(g.name)}</a> <span class="codes-announce-codes">${added}${list}</span></li>`;
  }).join("");
  return `<!-- codes-announce:start -->\n<aside class="codes-announce" aria-label="Active game codes"><p class="codes-announce-head">${head} ${summary}</p><ul class="codes-announce-list">${rows}</ul>${hub ? "" : `<a class="codes-announce-all" href="/games/codes/">All game codes</a>`}</aside>\n${codesDateScript()}<!-- codes-announce:end -->\n`;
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
      { q: "When do the PS Plus December 2026 games end?", a: "PlayStation's blog says Tony Hawk's Pro Skater 3+4, Dragon Ball Xenoverse 2 and Amnesia: The Bunker can be added from Tuesday 1 December 2026 until Monday 4 January 2027." },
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
      keywords: `free games this week, free epic games this week, epic games free game, ps plus december 2026, ps plus monthly games, game pass december 2026, prime gaming december 2026, free pc games ${label.toLowerCase()}, Plibli`,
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
    pages.push(page({
      path: hubPath,
      current: "codes",
      title: hubTitle,
      description: hubDescription,
      keywords: `game codes ${label.toLowerCase()}, redeem codes, ${codes.games.map((g) => `${g.name.toLowerCase()} codes`).join(", ")}, active codes, Plibli`,
      h1: `Game codes (${label})`,
      lead: codesAnnounceHtml(codes, esc, { hub: true }),
      crumbs: [...baseCrumbs(), { href: hubPath, label: "Codes" }],
      intro: [`Active redeem codes for popular games, checked on ${dayLabel(checked)}. ${codes.rule}`],
      extraLd: [
        { "@type": "CollectionPage", "@id": `${HOST}${hubPath}#collection`, name: hubTitle.replace(/ \| Plibli$/, ""), url: `${HOST}${hubPath}`, dateModified: checked },
        { "@type": "ItemList", name: `Game code pages, ${label}`, numberOfItems: codes.games.length, itemListElement: codes.games.map((g, i) => ({ "@type": "ListItem", position: i + 1, name: `${g.name} codes`, url: `${HOST}${codesPath(g)}` })) },
        faqLd(hubFaqs),
      ],
      main: `<nav class="cards">${codes.games.map((g) => `<a class="card" href="${esc(codesPath(g))}"><strong>${esc(g.name)} codes</strong><span>${g.codes.length} active · ${esc(g.currency)} · checked ${esc(dayLabel(checked))}</span></a>`).join("")}</nav>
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
      pages.push(page({
        path,
        current: "codes",
        title: shortTitle,
        description,
        keywords: `${game.name.toLowerCase()} codes, ${game.name.toLowerCase()} codes ${label.toLowerCase()}, ${game.name.toLowerCase()} redeem codes, ${game.name.toLowerCase()} active codes, free ${game.currency.toLowerCase()}, Plibli`,
        h1: `${game.name} codes (${label})`,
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
        <ul class="codes">${game.codes.map((c) => `<li${newCodes.has(c.code) ? ' class="is-new"' : ""}><code>${esc(c.code)}</code>${newCodes.has(c.code) ? ' <span class="codes-new-badge">NEW</span>' : ""}<span>${esc(c.reward)}${c.note ? ` <em>${esc(c.note)}</em>` : ""}</span></li>`).join("")}</ul>
        <p class="offer-src">Sources: ${sourceLinks(game.sources, esc)}. ${game.extraNote ? esc(game.extraNote) : ""}</p>
        </section>
        <section><h2>How to redeem</h2><p>${esc(game.redeemHow)}</p><p><a class="cta slim" href="${esc(game.redeem)}" rel="nofollow noopener" target="_blank">${game.redeem.includes("roblox.com") ? "Open Blox Fruits on Roblox" : `Official ${esc(game.name)} redemption page`}</a></p></section>
        ${faqHtml(faqs, esc)}
        ${relatedBlock([[hubPath, "All game codes"], ...others, ["/games/free-games-this-week/", "Free games this week"], ...staticLinks], esc)}`,
      }));
    }
  }
  return pages;
}
