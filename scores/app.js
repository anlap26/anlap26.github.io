import { parseSchedule, parseStandings, parseSummary, scheduleUrl, splitSchedule, standingsUrl, summaryUrl } from "./detail.js";
import { PARTNERS, amazonSearch } from "./partners.js";
import { isMine, loadFavs, teamKey, toggleFav } from "./favourites.js";
import { SPORTS, leagueById, leaguesForSport } from "./leagues.js";
import {
  addDaysYmd,
  dedupeMatches,
  describeStatus,
  espnDatesForLocalDay,
  formatKickoff,
  groupMatches,
  normalizeScoreboard,
  onLocalDay,
  resolveTimeZone,
  scoreboardUrl,
  todayYmd,
  zoneLabel,
} from "./logic.js";

(function () {
  var ID = "G-SMGK361R15";
  window.dataLayer = window.dataLayer || [];
  function gtag() { dataLayer.push(arguments); }
  window.gtag = window.gtag || gtag;
  gtag("js", new Date());
  gtag("config", ID);
  var s = document.createElement("script");
  s.async = true;
  s.src = "https://www.googletagmanager.com/gtag/js?id=" + ID;
  document.head.appendChild(s);
})();

const REFRESH_MS = 45000;
const WAKE_BEFORE_MS = 20 * 60 * 1000;
const CACHE_MAX_AGE = 24 * 60 * 60 * 1000;
const CACHE_KEY = "harbourline.v1";
const DAY_OFFSETS = [
  { id: "yesterday", offset: -1, label: "Yesterday" },
  { id: "today", offset: 0, label: "Today" },
  { id: "tomorrow", offset: 1, label: "Tomorrow" },
];
const BUCKETS = [
  { id: "all", label: "All" },
  { id: "live", label: "Live" },
  { id: "finished", label: "Finished" },
  { id: "scheduled", label: "Scheduled" },
  { id: "mine", label: "My games" },
];

function storedZone() {
  try {
    return localStorage.getItem("harbourline.tz") || "";
  } catch {
    return "";
  }
}

function initialZone() {
  const fromQuery = new URLSearchParams(location.search).get("tz");
  if (fromQuery) return { zone: resolveTimeZone(fromQuery), explicit: true };
  const stored = storedZone();
  if (stored) return { zone: resolveTimeZone(stored), explicit: true };
  return { zone: resolveTimeZone(readDetectedZone()), explicit: false };
}

const openingZone = initialZone();
const state = {
  timeZone: openingZone.zone,
  tzExplicit: openingZone.explicit,
  sport: "football",
  dayOffset: 0,
  bucket: "all",
  view: "board",
  leagueId: "",
  eventId: "",
  teamId: "",
  matches: [],
  loading: true,
  updatedAt: null,
  notice: null,
  generation: 0,
  favs: loadFavs(),
  detail: null,
  detailError: "",
  detailLoading: false,
  query: new URLSearchParams(location.search).get("q") || "",
  customYmd: "",
};

let catalog = { clubs: [], players: [], matches: [], leagues: [], articles: [], predictions: [] };
const COLLAPSE_KEY = "harbourline.collapsed.v1";

let activeController = null;
let timer = 0;

const sportsNav = document.querySelector("#sports");
const daysNav = document.querySelector("#days");
const filtersNav = document.querySelector("#filters");
const board = document.querySelector("#board");
const noticeEl = document.querySelector("#notice");
const updatedEl = document.querySelector("#updated");
const tzEl = document.querySelector("#tz-label");
const refreshBtn = document.querySelector("#refresh");

function readDetectedZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return "";
  }
}

function loadCollapsed() {
  try {
    const raw = JSON.parse(localStorage.getItem(COLLAPSE_KEY) || "[]");
    return new Set(Array.isArray(raw) ? raw : []);
  } catch {
    return new Set();
  }
}

function saveCollapsed(ids) {
  try {
    localStorage.setItem(COLLAPSE_KEY, JSON.stringify([...ids]));
  } catch {
    /* A full store should not block the list. */
  }
}

function offsetForYmd(ymd) {
  const today = todayYmd(state.timeZone);
  if (ymd === today) return 0;
  const dir = ymd > today ? 1 : -1;
  for (let step = 1; step <= 370; step += 1) {
    if (addDaysYmd(today, dir * step) === ymd) return dir * step;
  }
  return 0;
}

function clubById(id) {
  return (catalog.clubs || []).find((club) => club.id === String(id)) || null;
}

function playerById(id) {
  return (catalog.players || []).find((player) => player.id === String(id)) || null;
}

function syncAddress({ push = false } = {}) {
  const url = new URL(location.href);
  if (state.query) url.searchParams.set("q", state.query);
  else url.searchParams.delete("q");
  if (state.tzExplicit) url.searchParams.set("tz", state.timeZone);
  else url.searchParams.delete("tz");
  const next = `${url.pathname}${url.search}${boardHash()}`;
  const current = `${location.pathname}${location.search}${location.hash}`;
  if (next === current) return;
  const data = { tz: state.timeZone, tzExplicit: state.tzExplicit, q: state.query };
  if (push) history.pushState(data, "", next);
  else history.replaceState(data, "", next);
}

function selectedYmd() {
  return addDaysYmd(todayYmd(state.timeZone), state.dayOffset);
}

function readRoute() {
  const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  state.customYmd = "";
  if (parts[0] === "match" && parts[1] && parts[2]) {
    state.view = "match";
    state.leagueId = parts[1];
    state.eventId = decodeURIComponent(parts[2]);
    const league = leagueById(parts[1]);
    if (league) state.sport = league.sport;
    return;
  }
  if (parts[0] === "team" && parts[1] && parts[2]) {
    state.view = "team";
    state.leagueId = parts[1];
    state.teamId = decodeURIComponent(parts[2]);
    const league = leagueById(parts[1]);
    if (league) state.sport = league.sport;
    return;
  }
  if (parts[0] === "table" && parts[1]) {
    state.view = "table";
    state.leagueId = parts[1];
    const league = leagueById(parts[1]);
    if (league) state.sport = league.sport;
    return;
  }
  state.view = "board";
  if (SPORTS.some((item) => item.id === parts[0])) state.sport = parts[0];
  const found = DAY_OFFSETS.find((item) => item.id === parts[1]);
  if (found) state.dayOffset = found.offset;
  else if (parts[1] === "date" && /^\d{4}-\d{2}-\d{2}$/.test(parts[2] || "")) {
    state.customYmd = parts[2];
    state.dayOffset = offsetForYmd(parts[2]);
  }
  const bucketPart = [...parts].reverse().find((part) => BUCKETS.some((bucket) => bucket.id === part));
  state.bucket = bucketPart || "all";
}

function writeRoute() {
  syncAddress({ push: false });
}

function readCacheStore() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeCacheStore(store) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(store));
  } catch {
    /* Private mode or a full disk should not block the page. */
  }
}

function cacheMatches(leagueId, espnDate, matches) {
  const store = readCacheStore();
  store[`${leagueId}:${espnDate}`] = { at: Date.now(), matches };
  writeCacheStore(store);
}

function cachedMatches(leagueId, espnDate) {
  const store = readCacheStore();
  const row = store[`${leagueId}:${espnDate}`];
  if (!row || !Array.isArray(row.matches)) return null;
  if (Date.now() - row.at > CACHE_MAX_AGE) return null;
  return { at: row.at, matches: row.matches };
}

async function fetchScoreboard(league, espnDate, signal, fresh) {
  const response = await fetch(scoreboardUrl(league, espnDate), {
    signal,
    cache: fresh ? "reload" : "default",
    headers: { Accept: "application/json" },
  });
  if (response.status === 404) return { leagues: [], events: [] };
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

async function loadLeagueDate(league, espnDate, signal, fresh) {
  try {
    const data = await fetchScoreboard(league, espnDate, signal, fresh);
    const matches = normalizeScoreboard(data, league);
    cacheMatches(league.id, espnDate, matches);
    return { leagueId: league.id, matches, failed: false, staleAt: null };
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    const cached = cachedMatches(league.id, espnDate);
    if (cached) return { leagueId: league.id, matches: cached.matches, failed: true, staleAt: cached.at };
    return { leagueId: league.id, matches: [], failed: true, staleAt: null };
  }
}

async function mapPool(items, limit, fn) {
  const results = new Array(items.length);
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await fn(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return results;
}

function ensureChrome() {
  if (!sportsNav.childElementCount) {
    sportsNav.replaceChildren(...SPORTS.map((sport) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "sport-tab";
      button.dataset.sport = sport.id;
      button.append(document.createTextNode(sport.label));
      const count = document.createElement("span");
      count.className = "sport-count";
      button.append(count);
      return button;
    }));
  }
  if (!daysNav.childElementCount) {
    daysNav.replaceChildren(...DAY_OFFSETS.map((day) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "day";
      button.dataset.offset = String(day.offset);
      const small = document.createElement("small");
      small.textContent = day.label;
      const strong = document.createElement("strong");
      button.append(small, strong);
      return button;
    }));
  }
  if (!filtersNav.childElementCount) {
    filtersNav.replaceChildren(...BUCKETS.map((bucket) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "filter";
      button.dataset.bucket = bucket.id;
      return button;
    }));
  }
}

function renderChrome() {
  ensureChrome();
  tzEl.textContent = zoneLabel(state.timeZone);
  const tzSelect = document.querySelector("#tz-select");
  if (tzSelect && document.activeElement !== tzSelect) tzSelect.value = state.tzExplicit ? state.timeZone : "";
  const calendar = document.querySelector("#day-calendar");
  if (calendar && document.activeElement !== calendar) calendar.value = selectedYmd();
  const search = document.querySelector("#search");
  if (search && document.activeElement !== search && search.value !== state.query) search.value = state.query;
  renderFavPanel();
  renderSearchResults();
  const ymd = selectedYmd();
  for (const sport of SPORTS) {
    const button = sportsNav.querySelector(`button[data-sport="${sport.id}"]`);
    button.setAttribute("aria-pressed", String(sport.id === state.sport));
    const count = button.querySelector(".sport-count");
    if (sport.id === state.sport && !(state.loading && !state.matches.length)) {
      const n = state.matches.filter((match) => match.sport === sport.id && onLocalDay(match, ymd, state.timeZone)).length;
      count.textContent = ` ${n}`;
      count.hidden = false;
    } else {
      count.textContent = "";
      count.hidden = true;
    }
  }
  for (const day of DAY_OFFSETS) {
    const button = daysNav.querySelector(`button[data-offset="${day.offset}"]`);
    const parts = civilLabel(addDaysYmd(todayYmd(state.timeZone), day.offset));
    button.setAttribute("aria-pressed", String(day.offset === state.dayOffset));
    button.setAttribute("aria-label", `${day.label}, ${parts.longLabel}`);
    button.querySelector("strong").textContent = parts.dateLabel;
  }
  const visible = state.matches.filter((match) => match.sport === state.sport && onLocalDay(match, ymd, state.timeZone));
  for (const bucket of BUCKETS) {
    const button = filtersNav.querySelector(`button[data-bucket="${bucket.id}"]`);
    const count = bucket.id === "all"
      ? visible.length
      : bucket.id === "mine"
        ? visible.filter((match) => isMine(match, state.favs)).length
        : visible.filter((match) => match.bucket === bucket.id).length;
    button.setAttribute("aria-pressed", String(bucket.id === state.bucket));
    button.textContent = `${bucket.label} · ${count}`;
  }

  if (state.loading && !dayMatchCount()) {
    updatedEl.textContent = "Loading fixtures…";
  } else if (state.loading) {
    updatedEl.textContent = "Refreshing…";
  } else if (state.updatedAt) {
    const stamp = formatKickoff(new Date(state.updatedAt).toISOString(), state.timeZone);
    const live = visible.some((match) => match.bucket === "live");
    updatedEl.textContent = live
      ? `Updated ${stamp.timeLabel} · refreshing live scores`
      : `Updated ${stamp.timeLabel}`;
  }
}

function civilLabel(ymd) {
  const [year, month, date] = ymd.split("-").map(Number);
  return formatKickoff(new Date(Date.UTC(year, month - 1, date, 12)).toISOString(), "UTC");
}

function dayMatchCount() {
  return state.matches.filter((match) => match.sport === state.sport && onLocalDay(match, selectedYmd(), state.timeZone)).length;
}

function crestNode(side) {
  const allowed = typeof side.logo === "string" && side.logo.startsWith("https://a.espncdn.com/");
  if (!allowed) return initialsNode(side.name);
  const img = document.createElement("img");
  img.className = "crest";
  img.alt = "";
  img.width = 28;
  img.height = 28;
  img.decoding = "async";
  img.referrerPolicy = "no-referrer";
  img.src = side.logo;
  img.addEventListener("error", () => {
    img.replaceWith(initialsNode(side.name));
  });
  return img;
}

function initialsNode(name) {
  const el = document.createElement("span");
  el.className = "initials";
  el.setAttribute("aria-hidden", "true");
  const letters = String(name).split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]).join("").toUpperCase();
  el.textContent = letters || "•";
  return el;
}

function scoreNode(side, tennis) {
  if (tennis && side.sets.length) {
    const wrap = document.createElement("span");
    wrap.className = "sets";
    for (const set of side.sets) {
      const cell = document.createElement("span");
      cell.className = set.won ? "set" : "set lost";
      const value = Number(set.value);
      cell.textContent = Number.isFinite(value) ? String(Math.round(value)) : "–";
      wrap.append(cell);
    }
    return wrap;
  }
  const el = document.createElement("span");
  el.className = "side-score";
  el.textContent = side.score == null || side.score === "" ? "–" : side.score;
  return el;
}

function renderMatch(match) {
  const kick = formatKickoff(match.start, state.timeZone);
  const article = document.createElement("article");
  article.className = `match${match.bucket === "finished" ? " is-final" : ""}`;
  article.dataset.state = match.bucket;
  article.dataset.kickoff = match.start;
  article.dataset.league = match.league;
  if (match.venue) article.title = match.venue;

  const when = document.createElement("div");
  when.className = "when";
  const time = document.createElement("time");
  time.dateTime = match.start;
  time.title = kick.title;
  const date = document.createElement("span");
  date.className = "when-date";
  date.textContent = kick.dateLabel;
  const clock = document.createElement("span");
  clock.className = "when-time";
  clock.textContent = kick.timeLabel;
  time.append(date, clock);
  when.append(time);
  if (match.round) {
    const round = document.createElement("span");
    round.className = "round";
    round.textContent = match.round;
    when.append(round);
  }

  const sides = document.createElement("div");
  sides.className = "sides";
  for (const side of [match.home, match.away]) {
    const row = document.createElement("div");
    const role = match.bucket === "finished" ? (side.winner ? " winner" : " loser") : "";
    row.className = `side${role}`;
    const club = clubById(side.id);
    const name = document.createElement(club || side.id ? "a" : "span");
    name.className = "side-name";
    name.textContent = side.name;
    if (club) name.href = club.path;
    else if (side.id) name.href = `#team/${match.leagueId}/${encodeURIComponent(side.id)}`;
    if (name.tagName === "A") name.addEventListener("click", (event) => event.stopPropagation());
    row.append(crestNode(side), name, scoreNode(side, match.tennis));
    sides.append(row);
  }

  const badge = document.createElement("p");
  badge.className = `badge ${match.bucket === "finished" ? "finished" : match.bucket}`;
  badge.textContent = match.statusLabel;

  const pageLink = (catalog.matches || []).find((item) => item.eventId === match.eventId && item.leagueId === match.leagueId);
  article.append(starButton("matches", match.id, `${match.home.name} vs ${match.away.name}`), when, sides, badge);
  if (pageLink) {
    const open = document.createElement("a");
    open.className = "match-page-link";
    open.href = pageLink.path;
    open.textContent = "Match page";
    open.addEventListener("click", (event) => event.stopPropagation());
    article.append(open);
  }
  article.tabIndex = 0;
  article.addEventListener("click", (event) => {
    if (event.target.closest("button")) return;
    location.hash = `#match/${match.leagueId}/${encodeURIComponent(match.eventId)}`;
  });
  article.addEventListener("keydown", (event) => {
    if (event.key === "Enter") location.hash = `#match/${match.leagueId}/${encodeURIComponent(match.eventId)}`;
  });
  return article;
}

function starButton(kind, id, label) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "star";
  button.dataset.star = kind;
  button.dataset.id = id;
  const on = state.favs[kind]?.has(id);
  button.setAttribute("aria-pressed", String(Boolean(on)));
  button.setAttribute("aria-label", on ? `Remove ${label} from favourites` : `Star ${label}`);
  button.textContent = "★";
  return button;
}

function leagueBlock(name, id, matches, pinned, collapsed = new Set()) {
  const section = document.createElement("section");
  section.className = `league${pinned ? " is-pinned" : ""}${!pinned && collapsed.has(id) ? " is-collapsed" : ""}`;
  const head = document.createElement("div");
  head.className = "league-head";
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "league-toggle";
  toggle.textContent = name;
  toggle.setAttribute("aria-expanded", String(!section.classList.contains("is-collapsed")));
  toggle.addEventListener("click", () => {
    const next = loadCollapsed();
    if (next.has(id)) next.delete(id);
    else next.add(id);
    saveCollapsed(next);
    section.classList.toggle("is-collapsed");
    toggle.setAttribute("aria-expanded", String(!section.classList.contains("is-collapsed")));
  });
  const tools = document.createElement("div");
  tools.className = "league-tools";
  const leaguePage = (catalog.leagues || []).find((league) => league.id === id);
  if (leaguePage) {
    const page = document.createElement("a");
    page.className = "table-link";
    page.href = leaguePage.path;
    page.textContent = "League";
    tools.append(page);
  }
  if (!pinned && id) {
    const table = document.createElement("a");
    table.className = "table-link";
    table.href = `#table/${id}`;
    table.textContent = "Table";
    tools.append(starButton("leagues", id, name), table);
  }
  const count = document.createElement("span");
  count.className = "league-count";
  count.textContent = String(matches.length);
  tools.append(count);
  head.append(toggle, tools);
  section.append(head);
  for (const match of matches) section.append(renderMatch(match));
  return section;
}

function renderFavPanel() {
  const panel = document.querySelector("#fav-panel");
  if (!panel) return;
  const list = document.createElement("ul");
  list.className = "fav-list";
  for (const id of state.favs.leagues) {
    const league = leagueById(id);
    const page = (catalog.leagues || []).find((item) => item.id === id);
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = page?.path || `#table/${id}`;
    a.textContent = league?.name || page?.name || id;
    li.append(a);
    list.append(li);
  }
  for (const key of state.favs.teams) {
    const id = String(key).split(":").pop();
    const club = clubById(id);
    if (!club) continue;
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = club.path;
    a.textContent = club.name;
    li.append(a);
    list.append(li);
  }
  for (const id of state.favs.matches) {
    const match = state.matches.find((item) => item.id === id) || (catalog.matches || []).find((item) => `${item.leagueId}:${item.eventId}` === id);
    if (!match) continue;
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = match.path || `#match/${match.leagueId}/${encodeURIComponent(match.eventId)}`;
    a.textContent = match.label || `${match.home?.name || ""} vs ${match.away?.name || ""}`.trim();
    li.append(a);
    list.append(li);
  }
  panel.replaceChildren(list.childElementCount ? list : panelNote("Star a league, team, or match. Pins stay in this browser."));
}

function renderSearchResults() {
  const box = document.querySelector("#search-results");
  if (!box) return;
  const q = state.query.trim().toLowerCase();
  box.replaceChildren();
  if (q.length < 2) return;
  const hits = [];
  for (const club of catalog.clubs || []) if (club.name.toLowerCase().includes(q)) hits.push(club);
  for (const player of catalog.players || []) if (player.name.toLowerCase().includes(q)) hits.push(player);
  for (const league of catalog.leagues || []) if (league.name.toLowerCase().includes(q)) hits.push(league);
  for (const article of catalog.articles || []) if ((article.title || "").toLowerCase().includes(q)) hits.push({ name: article.title, path: article.path });
  if (!hits.length) return;
  const list = document.createElement("ul");
  list.className = "search-hits";
  for (const hit of hits.slice(0, 8)) {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = hit.path;
    a.textContent = hit.name || hit.title;
    li.append(a);
    list.append(li);
  }
  box.append(list);
}

function renderBoard() {
  const ymd = selectedYmd();
  const headingDate = civilLabel(ymd);
  const sportLabel = SPORTS.find((item) => item.id === state.sport)?.label || "Scores";
  const onlyLeague = document.body?.dataset?.league || "";
  const dayMatches = state.matches.filter((match) => {
    if (match.sport !== state.sport || !onLocalDay(match, ymd, state.timeZone)) return false;
    if (onlyLeague && match.leagueId !== onlyLeague) return false;
    return true;
  });
  const bucketed = state.bucket === "all"
    ? dayMatches
    : state.bucket === "mine"
      ? dayMatches.filter((match) => isMine(match, state.favs))
      : dayMatches.filter((match) => match.bucket === state.bucket);
  const q = state.query.trim().toLowerCase();
  const shown = q
    ? bucketed.filter((match) => `${match.home.name} ${match.away.name} ${match.league} ${match.country}`.toLowerCase().includes(q))
    : bucketed;

  const fragment = document.createDocumentFragment();
  const heading = document.createElement("h2");
  heading.className = "day-heading";
  heading.textContent = `${headingDate.longLabel} · ${sportLabel}`;
  fragment.append(heading);

  if (state.loading && !shown.length) {
    const block = document.createElement("div");
    block.className = "loading-block";
    block.innerHTML = '<div class="sk"></div><div class="sk wide"></div><div class="sk wide"></div><p>Loading fixtures…</p>';
    fragment.append(block);
  } else if (!shown.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    const title = document.createElement("h2");
    const copy = document.createElement("p");
    if (state.bucket === "live") {
      title.textContent = "No live matches";
      copy.textContent = "Nothing in this sport is in play right now. Scheduled and finished matches are on the other filters.";
    } else if (state.bucket === "finished") {
      title.textContent = "No final scores yet";
      copy.textContent = "None of these competitions have a finished match on this day.";
    } else if (state.bucket === "scheduled") {
      title.textContent = "No upcoming kick-offs";
      copy.textContent = "Every match we have for this day has already started or finished.";
    } else if (state.bucket === "mine") {
      title.textContent = "No starred games on this day";
      copy.textContent = "Star a match, a team, or a league. Matches you star, and matches involving a starred team or league, show up here.";
    } else if (state.notice?.kind === "error") {
      title.textContent = "Scores could not be loaded";
      copy.textContent = "The score feed did not respond, and there is no saved copy on this device. Check your connection and try again.";
    } else if (q) {
      title.textContent = "No matches for that search";
      copy.textContent = "Nothing on this day matches the name. Player and club links are listed beside the search when the catalogue has them.";
    } else {
      title.textContent = "No matches on this day";
      copy.textContent = `None of the ${sportLabel.toLowerCase()} competitions Harbourline follows have a fixture on ${headingDate.longLabel}.`;
    }
    empty.append(title, copy);
    fragment.append(empty);
  } else {
    const note = document.createElement("p");
    note.className = "day-note";
    note.textContent = `${shown.length} ${shown.length === 1 ? "match" : "matches"} · ${zoneLabel(state.timeZone)}`;
    fragment.append(note);
    const pinned = shown.filter((match) => isMine(match, state.favs));
    if (pinned.length && state.bucket !== "mine") fragment.append(leagueBlock("Pinned", "pinned", pinned, true));
    const collapsed = loadCollapsed();
    for (const country of groupMatches(shown)) {
      const label = document.createElement("p");
      label.className = "country-label";
      label.textContent = country.country;
      fragment.append(label);
      for (const league of country.leagues) fragment.append(leagueBlock(league.name, league.id, league.matches, false, collapsed));
    }
  }

  board.replaceChildren(fragment);
  setTitle(`${headingDate.longLabel} · Harbourline scores`);
}

function renderNotice() {
  noticeEl.replaceChildren();
  if (!state.notice) return;
  const banner = document.createElement("div");
  banner.className = "banner";
  banner.setAttribute("role", "status");
  const p = document.createElement("p");
  p.textContent = state.notice.text;
  banner.append(p);
  if (state.notice.kind === "error" || state.notice.kind === "stale") {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Try again";
    button.addEventListener("click", () => { void load({ fresh: true }); });
    banner.append(button);
  }
  noticeEl.append(banner);
}

function render() {
  document.body.classList.toggle("is-deep", state.view !== "board");
  renderChrome();
  if (state.view !== "board") noticeEl.replaceChildren();
  else renderNotice();
  if (state.view === "match") renderMatchPage();
  else if (state.view === "team") renderTeamPage();
  else if (state.view === "table") renderTablePage();
  else renderBoard();
}

function applyResults(parts, leagues) {
  const received = new Set(parts.map((part) => part.leagueId));
  const incoming = dedupeMatches(parts.flatMap((part) => part.matches));
  state.matches = dedupeMatches([
    ...state.matches.filter((match) => !received.has(match.leagueId)),
    ...incoming,
  ]);
  const failed = parts.filter((part) => part.failed).length;
  const staleTimes = parts.map((part) => part.staleAt).filter(Boolean);
  state.updatedAt = Date.now();
  if (failed === parts.length && matches.length === 0) {
    state.notice = {
      kind: "error",
      text: "Scores could not be loaded. Check your connection and try again.",
    };
  } else if (failed > 0 && staleTimes.length) {
    const oldest = Math.min(...staleTimes);
    const stamp = formatKickoff(new Date(oldest).toISOString(), state.timeZone);
    state.notice = {
      kind: "stale",
      text: `Live update failed for ${failed} of ${leagues.length} competitions. Showing saved scores from ${stamp.dateLabel} ${stamp.timeLabel}.`,
    };
  } else if (failed > 0) {
    state.notice = {
      kind: "partial",
      text: `${failed} competition${failed === 1 ? "" : "s"} could not be refreshed. The rest of the board is up to date.`,
    };
  } else {
    state.notice = null;
  }
}

async function load({ fresh = false, leagues = null } = {}) {
  const generation = ++state.generation;
  if (activeController) activeController.abort();
  const controller = new AbortController();
  activeController = controller;
  let sportLeagues = leagues || leaguesForSport(state.sport);
  const onlyLeague = document.body?.dataset?.league || "";
  if (!leagues && onlyLeague) {
    const narrowed = sportLeagues.filter((league) => league.id === onlyLeague);
    if (narrowed.length) sportLeagues = narrowed;
  }
  const dates = espnDatesForLocalDay(selectedYmd(), state.timeZone);
  const jobs = sportLeagues.flatMap((league) => dates.map((espnDate) => ({ league, espnDate })));
  state.loading = true;
  render();

  const parts = [];
  try {
    await mapPool(jobs, 6, async (job) => {
      const result = await loadLeagueDate(job.league, job.espnDate, controller.signal, fresh);
      if (generation !== state.generation) return;
      parts.push(result);
      applyResults(parts, sportLeagues);
      state.loading = parts.length < jobs.length;
      render();
    });
  } catch (error) {
    if (error?.name === "AbortError") return;
    state.notice = { kind: "error", text: "Scores could not be loaded. Check your connection and try again." };
  }
  if (generation !== state.generation) return;
  state.loading = false;
  if (!parts.length && jobs.length) {
    state.notice = { kind: "error", text: "Scores could not be loaded. Check your connection and try again." };
  }
  render();
  armTimer();
}

function leaguesDueForRefresh() {
  const now = Date.now();
  const ymd = selectedYmd();
  const ids = new Set();
  for (const match of state.matches) {
    if (match.sport !== state.sport || !onLocalDay(match, ymd, state.timeZone)) continue;
    const start = Date.parse(match.start);
    if (match.bucket === "live") ids.add(match.leagueId);
    if (match.bucket === "scheduled" && start - now <= WAKE_BEFORE_MS && now - start <= 6 * 60 * 60 * 1000) {
      ids.add(match.leagueId);
    }
  }
  return leaguesForSport(state.sport).filter((league) => ids.has(league.id));
}

function refreshDelay() {
  if (state.view === "match") {
    const bucket = state.detail ? describeStatus(state.detail.status).bucket : "live";
    return bucket === "live" || bucket === "scheduled" ? REFRESH_MS : 120000;
  }
  const now = Date.now();
  const ymd = selectedYmd();
  let due = false;
  let next = Infinity;
  for (const match of state.matches) {
    if (match.sport !== state.sport || !onLocalDay(match, ymd, state.timeZone)) continue;
    const start = Date.parse(match.start);
    if (match.bucket === "live") due = true;
    if (match.bucket === "scheduled") {
      const wake = start - WAKE_BEFORE_MS;
      if (wake <= now) due = true;
      else next = Math.min(next, wake - now);
    }
  }
  if (due) return REFRESH_MS;
  if (next < Infinity) return Math.min(next, 10 * 60 * 1000);
  return 10 * 60 * 1000;
}

async function refreshOpenMatch() {
  const league = leagueById(state.leagueId);
  const eventId = state.eventId;
  if (!league || league.kind === "tennis" || state.view !== "match") return;
  try {
    const detail = parseSummary(await fetchJson(summaryUrl(league, eventId)));
    if (state.view !== "match" || state.eventId !== eventId) return;
    state.detail = detail;
    state.detailError = "";
    state.detailLoading = false;
    render();
  } catch {
    /* Keep the detail already on screen. */
  }
}

async function refreshLive() {
  if (document.hidden) {
    armTimer();
    return;
  }
  if (state.view === "match") {
    await refreshOpenMatch();
    armTimer();
    return;
  }
  const due = leaguesDueForRefresh();
  if (!due.length) {
    armTimer();
    return;
  }
  const dates = espnDatesForLocalDay(selectedYmd(), state.timeZone);
  const jobs = due.flatMap((league) => dates.map((espnDate) => ({ league, espnDate })));
  const controller = new AbortController();
  try {
    const parts = await mapPool(jobs, 4, (job) => loadLeagueDate(job.league, job.espnDate, controller.signal, false));
    const blocked = new Set(parts.filter((part) => part.failed && part.matches.length === 0).map((part) => part.leagueId));
    const leagueIds = new Set(due.map((league) => league.id));
    const incoming = dedupeMatches(parts.flatMap((part) => part.matches)).filter((match) => !blocked.has(match.leagueId));
    const kept = state.matches.filter((match) => blocked.has(match.leagueId) || !leagueIds.has(match.leagueId));
    state.matches = dedupeMatches([...kept, ...incoming]);
    state.updatedAt = Date.now();
    const failed = parts.filter((part) => part.failed).length;
    if (failed === parts.length) {
      state.notice = { kind: "stale", text: "Live update failed. Showing the last scores saved on this device." };
    } else if (failed === 0) {
      state.notice = null;
    }
    if (state.view === "board") render();
  } catch (error) {
    if (error?.name !== "AbortError") {
      state.notice = { kind: "stale", text: "Live update failed. Showing the last scores saved on this device." };
      if (state.view === "board") render();
    }
  }
  armTimer();
}

function armTimer() {
  window.clearTimeout(timer);
  timer = window.setTimeout(() => { void refreshLive(); }, refreshDelay());
}

function safeLogo(url) {
  return typeof url === "string" && url.startsWith("https://a.espncdn.com/") ? url : "";
}

function backLink() {
  const p = document.createElement("p");
  p.className = "back";
  const a = document.createElement("a");
  a.href = boardHash();
  a.textContent = "← Scores";
  p.append(a);
  return p;
}

function partnerLink(href, name, hint) {
  const li = document.createElement("li");
  const a = document.createElement("a");
  a.href = href;
  a.rel = "sponsored noopener";
  a.target = "_blank";
  a.append(document.createTextNode(name));
  if (hint) {
    const span = document.createElement("span");
    span.textContent = hint;
    a.append(span);
  }
  li.append(a);
  return li;
}

function travelBlock(gearQuery) {
  const aside = document.createElement("aside");
  aside.className = "partners";
  aside.setAttribute("aria-label", "Partner links");
  const kicker = document.createElement("p");
  kicker.className = "partners-kicker";
  const tag = document.createElement("span");
  tag.className = "ad-tag";
  tag.textContent = "Ad";
  kicker.append(tag, document.createTextNode("Travel to the match"));
  const note = document.createElement("p");
  note.className = "section-note";
  note.textContent = "Flights, a transfer, or an eSIM for the trip. Partner links.";
  const list = document.createElement("ul");
  list.className = "partner-links";
  for (const partner of PARTNERS) list.append(partnerLink(partner.href, partner.name, partner.hint));
  list.append(partnerLink(amazonSearch(gearQuery), "Amazon.de", "Fan gear"));
  aside.append(kicker, note, list);
  return aside;
}

function sectionTitle(text) {
  const h = document.createElement("h3");
  h.className = "section-title";
  h.textContent = text;
  return h;
}

function panelNote(text) {
  const p = document.createElement("p");
  p.className = "section-note";
  p.textContent = text;
  return p;
}

let deepToken = 0;

async function fetchJson(url) {
  const response = await fetch(url, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

async function openDeep() {
  const token = ++deepToken;
  state.detail = null;
  state.detailError = "";
  state.detailLoading = true;
  render();
  const league = leagueById(state.leagueId);
  if (!league) {
    state.detailLoading = false;
    state.detailError = "That competition is not on Harbourline.";
    if (token === deepToken) render();
    return;
  }
  try {
    if (state.view === "match" && league.kind === "tennis") {
      state.detail = { tennis: true, match: state.matches.find((match) => match.leagueId === league.id && match.eventId === state.eventId) || null };
    } else if (state.view === "match") {
      state.detail = parseSummary(await fetchJson(summaryUrl(league, state.eventId)));
    } else if (state.view === "table") {
      state.detail = { tables: parseStandings(await fetchJson(standingsUrl(league))) };
    } else if (state.view === "team") {
      const [scheduleResult, standingsResult] = await Promise.all([
        fetchJson(scheduleUrl(league, state.teamId)).then((data) => parseSchedule(data)).catch(() => null),
        fetchJson(standingsUrl(league)).then((data) => parseStandings(data)).catch(() => []),
      ]);
      if (!scheduleResult) throw new Error("schedule");
      state.detail = { schedule: scheduleResult, tables: standingsResult };
    }
  } catch {
    state.detailError = "This page could not be loaded. The feed did not respond, and there is nothing saved for it.";
  }
  if (token !== deepToken) return;
  state.detailLoading = false;
  render();
}

function loadingBlock(text) {
  const block = document.createElement("div");
  block.className = "loading-block";
  const p = document.createElement("p");
  p.textContent = text;
  block.append(p);
  return block;
}

function renderMatchPage() {
  const league = leagueById(state.leagueId);
  const fragment = document.createDocumentFragment();
  fragment.append(backLink());
  if (state.detailLoading) {
    fragment.append(loadingBlock("Loading match detail…"));
    board.replaceChildren(fragment);
    return;
  }
  if (state.detailError || !state.detail) {
    const empty = document.createElement("div");
    empty.className = "empty";
    const title = document.createElement("h2");
    title.textContent = "Match detail unavailable";
    empty.append(title, panelNote(state.detailError || "Nothing was returned for this match."));
    fragment.append(empty);
    board.replaceChildren(fragment);
    return;
  }
  if (state.detail.tennis) renderTennisDetail(fragment, state.detail.match, league);
  else renderSummaryDetail(fragment, state.detail, league);
  board.replaceChildren(fragment);
}

function renderTennisDetail(fragment, match, league) {
  if (!match) {
    const empty = document.createElement("div");
    empty.className = "empty";
    const title = document.createElement("h2");
    title.textContent = "Open this match from the board";
    empty.append(title, panelNote("Tennis set scores come from the scoreboard. Go back to the list and open the match from there."));
    fragment.append(empty);
    return;
  }
  fragment.append(scoreHeader({
    start: match.start,
    status: { type: { state: match.state, shortDetail: match.statusLabel, name: match.bucket === "finished" ? "STATUS_FINAL" : "STATUS_SCHEDULED" } },
    home: match.home,
    away: match.away,
    venue: { name: match.venue || "" },
    officials: [],
    attendance: null,
    league,
    tennis: true,
  }));
  const card = document.createElement("section");
  card.className = "detail-card";
  card.append(sectionTitle(match.round || "Sets"));
  if (match.home.sets?.length || match.away.sets?.length) {
    card.append(setLine(match.home), setLine(match.away));
  } else {
    card.append(panelNote("Set scores have not been posted yet."));
  }
  fragment.append(card);
  fragment.append(travelBlock(`${match.home.name} ${match.away.name} tennis`));
  setTitle(`${match.home.name} vs ${match.away.name} · Harbourline`);
}

function setLine(side) {
  const row = document.createElement("p");
  row.className = "player-row";
  const name = document.createElement("span");
  name.textContent = side.name;
  const sets = document.createElement("span");
  sets.className = "sets";
  for (const set of side.sets || []) {
    const cell = document.createElement("span");
    cell.className = set.won ? "set" : "set lost";
    cell.textContent = Number.isFinite(Number(set.value)) ? String(Math.round(Number(set.value))) : "–";
    sets.append(cell);
  }
  if (!side.sets?.length) sets.textContent = "–";
  row.append(name, sets);
  return row;
}

function jumpNav(links) {
  const nav = document.createElement("nav");
  nav.className = "jumps";
  nav.setAttribute("aria-label", "Related pages");
  const seen = new Set();
  for (const link of links) {
    if (!link?.href || !link.label || seen.has(link.href)) continue;
    seen.add(link.href);
    const a = document.createElement("a");
    a.href = link.href;
    a.textContent = link.label;
    nav.append(a);
  }
  return nav.childElementCount ? nav : document.createDocumentFragment();
}

function renderSummaryDetail(fragment, detail, league) {
  fragment.append(scoreHeader({ ...detail, league, tennis: false }));
  const jumps = [];
  for (const side of [detail.home, detail.away]) {
    if (!side?.name) continue;
    const club = clubById(side.id);
    jumps.push(club ? { href: club.path, label: `All about ${side.name}` } : (side.id && league ? { href: `#team/${league.id}/${encodeURIComponent(side.id)}`, label: side.name } : null));
  }
  const page = (catalog.matches || []).find((item) => item.eventId === state.eventId && item.leagueId === league?.id);
  if (page) jumps.push({ href: page.path, label: "Match page" });
  const prediction = (catalog.predictions || []).find((item) => item.eventId === state.eventId && item.leagueId === league?.id);
  if (prediction) jumps.push({ href: prediction.path, label: "Prediction for this fixture" });
  for (const article of catalog.articles || []) {
    if ((article.eventIds || []).includes(state.eventId)) jumps.push({ href: article.path, label: article.title });
  }
  for (const side of detail.lineups || []) {
    for (const player of side.starters || []) {
      const known = playerById(player.id);
      if (known) jumps.push({ href: known.path, label: known.name });
    }
  }
  for (const event of detail.h2h?.events || []) {
    const known = (catalog.matches || []).find((item) => item.eventId === event.id);
    if (known) jumps.push({ href: known.path, label: `Related meeting: ${known.label}` });
  }
  fragment.append(jumpNav(jumps));
  const homeName = detail.home?.name || "";
  const awayName = detail.away?.name || "";
  fragment.append(travelBlock(`${homeName} ${awayName} football jersey`.trim()));
  const described = describeStatus(detail.status);
  const soccer = league?.espnSport === "soccer";
  if (soccer) {
  fragment.append(sectionTitle("Timeline"));
  const timeline = document.createElement("section");
  timeline.className = "detail-card";
  if (!detail.timeline.length) {
    timeline.append(panelNote(described.bucket === "scheduled"
      ? "Goals, cards, and substitutions appear here once the match starts."
      : "No goals, cards, or substitutions were posted for this match."));
  } else {
    const list = document.createElement("ol");
    list.className = "timeline";
    for (const item of detail.timeline) {
      const li = document.createElement("li");
      const minute = document.createElement("span");
      minute.className = "minute";
      minute.textContent = item.minute || "–";
      const text = document.createElement("span");
      text.className = `kind-${item.kind}`;
      text.textContent = item.text || item.players.join(" · ") || item.teamName;
      li.append(minute, text);
      list.append(li);
    }
    timeline.append(list);
  }
  fragment.append(timeline);
  }

  if (soccer) {
  fragment.append(sectionTitle("Lineups"));
  const lineups = document.createElement("section");
  lineups.className = "detail-card lineup-grid";
  if (!detail.lineups.length) lineups.append(panelNote("Lineups have not been posted."));
  for (const side of detail.lineups) {
    const block = document.createElement("div");
    const heading = document.createElement("h4");
    heading.textContent = side.formation ? `${side.name} · ${side.formation}` : side.name;
    block.append(heading);
    for (const player of side.starters) block.append(playerRow(player, true));
    if (side.bench.length) {
      const bench = document.createElement("p");
      bench.className = "section-note";
      bench.textContent = "Bench";
      block.append(bench);
      for (const player of side.bench) block.append(playerRow(player, false));
    }
    lineups.append(block);
  }
  fragment.append(lineups);
  }

  if (detail.stats.length) {
    fragment.append(sectionTitle("Match stats"));
    const stats = document.createElement("section");
    stats.className = "detail-card";
    for (const stat of detail.stats) stats.append(statRow(stat));
    fragment.append(stats);
  } else if (!detail.box && league?.espnSport === "soccer") {
    fragment.append(sectionTitle("Match stats"));
    const stats = document.createElement("section");
    stats.className = "detail-card";
    stats.append(panelNote("Possession, shots, and the other team stats have not been posted."));
    fragment.append(stats);
  }

  if (detail.box) {
    fragment.append(sectionTitle("Box score"));
    const wrap = document.createElement("div");
    wrap.className = "box-grid";
    for (const team of detail.box) {
      const card = document.createElement("section");
      card.className = "detail-card";
      const heading = document.createElement("h4");
      heading.textContent = team.name;
      card.append(heading);
      for (const table of team.tables) card.append(boxTable(table));
      wrap.append(card);
    }
    fragment.append(wrap);
  }

  if (detail.form?.length) {
    fragment.append(sectionTitle("Recent form"));
    const grid = document.createElement("div");
    grid.className = "form-grid";
    for (const block of detail.form) {
      const card = document.createElement("section");
      card.className = "detail-card";
      const heading = document.createElement("h4");
      heading.textContent = block.name;
      card.append(heading);
      for (const result of block.results) {
        const row = document.createElement("p");
        row.className = "form-row";
        const kick = result.date ? formatKickoff(result.date, state.timeZone) : null;
        const when = document.createElement("span");
        when.textContent = kick ? `${kick.dateLabel} ${kick.timeLabel}` : "";
        const opp = document.createElement("span");
        opp.textContent = `${result.atVs === "@" ? "at" : "vs"} ${result.opponent} ${result.score}`.trim();
        const pill = document.createElement("span");
        pill.className = `form-pill ${result.result}`;
        pill.textContent = result.result || "–";
        row.append(when, opp, pill);
        card.append(row);
      }
      grid.append(card);
    }
    fragment.append(grid);
  }

  if (detail.h2h?.events?.length) {
    fragment.append(sectionTitle("Head to head"));
    const card = document.createElement("section");
    card.className = "detail-card";
    if (detail.h2h.summary) card.append(panelNote(detail.h2h.summary));
    for (const event of detail.h2h.events) {
      const row = document.createElement("p");
      row.className = "h2h-row";
      const kick = event.date ? formatKickoff(event.date, state.timeZone) : null;
      const when = document.createElement("span");
      when.textContent = kick ? `${kick.dateLabel} ${kick.timeLabel}` : "";
      const played = event.state === "post";
      const score = document.createElement("span");
      score.textContent = played
        ? `${event.home} ${event.homeScore ?? "–"} – ${event.awayScore ?? "–"} ${event.away}`
        : `${event.home} – ${event.away}`;
      row.append(when, score);
      card.append(row);
    }
    fragment.append(card);
  }
  const home = detail.home?.name || "Home";
  const away = detail.away?.name || "Away";
  setTitle(`${home} vs ${away} · Harbourline`);
}

function scoreHeader(detail) {
  const described = describeStatus(detail.status);
  const card = document.createElement("section");
  card.className = "detail-card detail-top";
  const kick = detail.start ? formatKickoff(detail.start, state.timeZone) : null;
  const when = document.createElement("div");
  when.className = "when";
  if (kick) {
    const time = document.createElement("time");
    time.dateTime = detail.start;
    time.title = kick.title;
    const date = document.createElement("span");
    date.className = "when-date";
    date.textContent = kick.dateLabel;
    const clock = document.createElement("span");
    clock.className = "when-time";
    clock.textContent = kick.timeLabel;
    time.append(date, clock);
    when.append(time);
  }
  const teams = document.createElement("div");
  teams.className = "detail-teams";
  const showScore = described.bucket !== "scheduled" && described.label !== "Postponed" && described.label !== "Cancelled";
  for (const side of [detail.home, detail.away]) {
    if (!side) continue;
    teams.append(detailSide(side, showScore, detail.league, detail.tennis));
  }
  const badge = document.createElement("p");
  badge.className = `badge ${described.bucket}`;
  badge.textContent = described.label;
  const main = document.createElement("div");
  main.append(when, teams);
  card.append(main, badge);
  const facts = [];
  if (detail.venue?.name) facts.push([detail.venue.name, detail.venue.city, detail.venue.country].filter(Boolean).join(", "));
  if (detail.officials?.length) facts.push(`Referee ${detail.officials.join(", ")}`);
  else if (!detail.tennis) facts.push("Referee not listed");
  if (detail.attendance) facts.push(`Attendance ${detail.attendance.toLocaleString("en-GB")}`);
  facts.push(zoneLabel(state.timeZone));
  const fact = document.createElement("p");
  fact.className = "facts";
  fact.textContent = facts.join(" · ");
  card.append(fact);
  return card;
}

function detailSide(side, showScore, league, tennis) {
  const row = document.createElement("div");
  row.className = "detail-side";
  const name = document.createElement(side.id && league && !tennis ? "a" : "span");
  name.textContent = side.name;
  if (side.id && league && !tennis) name.href = `#team/${league.id}/${encodeURIComponent(side.id)}`;
  const score = document.createElement("b");
  score.className = "side-score";
  if (tennis && side.sets?.length) {
    score.textContent = side.sets.map((set) => Math.round(Number(set.value))).join(" ");
  } else {
    score.textContent = showScore && side.score != null ? side.score : "–";
  }
  row.append(crestNode({ name: side.name, logo: safeLogo(side.logo) }), name, score);
  if (side.id && !tennis) row.append(starButton("teams", teamKey(league?.sport || state.sport, side.id), side.name));
  return row;
}

function playerRow(player, starter) {
  const row = document.createElement("p");
  row.className = "player-row";
  const left = document.createElement("span");
  const jersey = document.createElement("span");
  jersey.className = "jersey";
  jersey.textContent = player.jersey ? `${player.jersey} ` : "";
  const known = playerById(player.id);
  const name = document.createElement(known ? "a" : "span");
  name.textContent = `${player.name}${player.position ? ` · ${player.position}` : ""}`;
  if (known) name.href = known.path;
  left.append(jersey, name);
  const mark = document.createElement("span");
  mark.textContent = starter ? "XI" : "";
  row.append(left, mark);
  return row;
}

function statNumber(value) {
  const match = String(value).match(/-?\d+(\.\d+)?/);
  return match ? Number(match[0]) : null;
}

function statRow(stat) {
  const wrap = document.createElement("div");
  wrap.className = "stat";
  const home = document.createElement("b");
  home.textContent = stat.home;
  const label = document.createElement("span");
  label.className = "stat-label";
  label.textContent = stat.label;
  const away = document.createElement("b");
  away.textContent = stat.away;
  const homeN = statNumber(stat.home);
  const awayN = statNumber(stat.away);
  let width = 50;
  if (stat.name === "possessionPct" && homeN != null) width = Math.max(0, Math.min(100, homeN));
  else if (homeN != null && awayN != null && homeN + awayN > 0) width = (100 * homeN) / (homeN + awayN);
  const bar = document.createElement("div");
  bar.className = "bar";
  const fill = document.createElement("span");
  fill.style.width = `${width}%`;
  bar.append(fill);
  wrap.append(home, label, away, bar);
  return wrap;
}

function boxTable(table) {
  const wrap = document.createElement("div");
  wrap.className = "table-wrap";
  const heading = document.createElement("p");
  heading.className = "section-note";
  heading.textContent = table.title;
  const el = document.createElement("table");
  el.className = "box";
  const head = document.createElement("tr");
  const player = document.createElement("th");
  player.textContent = "Player";
  head.append(player);
  for (const column of table.columns) {
    const th = document.createElement("th");
    th.textContent = column;
    head.append(th);
  }
  el.append(head);
  for (const row of table.rows) {
    const tr = document.createElement("tr");
    const name = document.createElement("td");
    name.textContent = row.didNotPlay ? `${row.name} · DNP` : `${row.starter ? "● " : ""}${row.name}`;
    tr.append(name);
    if (row.didNotPlay) {
      const td = document.createElement("td");
      td.colSpan = table.columns.length;
      td.textContent = "DNP";
      tr.append(td);
    } else {
      for (const value of row.values) {
        const td = document.createElement("td");
        td.textContent = value || "–";
        tr.append(td);
      }
    }
    el.append(tr);
  }
  wrap.append(heading, el);
  return wrap;
}

function renderTablePage() {
  const league = leagueById(state.leagueId);
  const fragment = document.createDocumentFragment();
  fragment.append(backLink());
  const heading = document.createElement("h2");
  heading.className = "day-heading";
  heading.textContent = league ? `${league.name} table` : "Table";
  fragment.append(heading);
  if (league) fragment.append(starButton("leagues", league.id, league.name));
  fragment.append(travelBlock(`${league?.name || "football"} shirt`));
  if (state.detailLoading) fragment.append(loadingBlock("Loading standings…"));
  else if (state.detailError) fragment.append(panelNote(state.detailError));
  else if (!state.detail?.tables?.length) fragment.append(panelNote("No standings table is published for this competition."));
  else {
    for (const table of state.detail.tables) fragment.append(standingsCard(table, league));
  }
  board.replaceChildren(fragment);
  setTitle(`${league?.name || "Table"} · Harbourline`);
}

function standingsCard(table, league) {
  const card = document.createElement("section");
  card.className = "detail-card";
  if (table.name) {
    const h = document.createElement("h3");
    h.textContent = table.name;
    card.append(h);
  }
  const wrap = document.createElement("div");
  wrap.className = "table-wrap";
  const el = document.createElement("table");
  el.className = "standings";
  const head = document.createElement("tr");
  const teamHead = document.createElement("th");
  teamHead.className = "team-cell";
  teamHead.textContent = "Team";
  head.append(teamHead);
  for (const column of table.columns) {
    const th = document.createElement("th");
    th.textContent = column.label;
    if (column.wide) th.className = "col-wide";
    head.append(th);
  }
  el.append(head);
  for (const row of table.rows) {
    const tr = document.createElement("tr");
    if (row.teamId === state.teamId) tr.className = "is-team";
    const team = document.createElement("td");
    team.className = "team-cell";
    const link = document.createElement("a");
    link.href = `#team/${league.id}/${encodeURIComponent(row.teamId)}`;
    link.textContent = `${row.rank}. ${row.team}`;
    team.append(crestNode({ name: row.team, logo: safeLogo(row.logo) }), link, starButton("teams", teamKey(league.sport, row.teamId), row.team));
    tr.append(team);
    for (const column of table.columns) {
      const td = document.createElement("td");
      td.textContent = row.stats[column.key] || "–";
      if (column.wide) td.className = "col-wide";
      tr.append(td);
    }
    el.append(tr);
  }
  wrap.append(el);
  card.append(wrap);
  return card;
}

function renderTeamPage() {
  const league = leagueById(state.leagueId);
  const fragment = document.createDocumentFragment();
  fragment.append(backLink());
  if (state.detailLoading) {
    fragment.append(loadingBlock("Loading team…"));
    board.replaceChildren(fragment);
    return;
  }
  if (state.detailError || !state.detail?.schedule) {
    const empty = document.createElement("div");
    empty.className = "empty";
    const title = document.createElement("h2");
    title.textContent = "Team page unavailable";
    empty.append(title, panelNote(state.detailError || "Fixtures for this team could not be loaded."));
    fragment.append(empty);
    board.replaceChildren(fragment);
    return;
  }
  const schedule = state.detail.schedule;
  const heading = document.createElement("h2");
  heading.className = "day-heading";
  heading.textContent = schedule.name || "Team";
  const tools = document.createElement("p");
  tools.append(starButton("teams", teamKey(league.sport, state.teamId), schedule.name));
  const tableLink = document.createElement("a");
  tableLink.href = `#table/${league.id}`;
  tableLink.textContent = "Full table";
  tools.append(tableLink);
  const club = clubById(state.teamId);
  if (club) {
    const clubLink = document.createElement("a");
    clubLink.href = club.path;
    clubLink.textContent = "Club page";
    tools.append(clubLink);
  }
  const jumps = [];
  if (club) jumps.push({ href: club.path, label: `All about ${schedule.name}` });
  for (const player of catalog.players || []) {
    if (player.clubId === state.teamId) jumps.push({ href: player.path, label: player.name });
  }
  for (const article of catalog.articles || []) {
    if ((article.clubSlugs || []).includes(club?.slug)) jumps.push({ href: article.path, label: article.title });
  }
  fragment.append(heading, tools, jumpNav(jumps));
  const blurb = standingBlurb(state.detail.tables || [], state.teamId);
  fragment.append(panelNote(blurb || "No standing is published for this team in this competition."));
  fragment.append(travelBlock(`${schedule.name} football jersey`));
  const parts = splitSchedule(schedule.events);
  fragment.append(sectionTitle("Upcoming"));
  fragment.append(fixtureList(parts.upcoming, league, "No upcoming fixtures in this competition."));
  fragment.append(sectionTitle("Recent results"));
  fragment.append(fixtureList(parts.recent, league, "No recent results in this competition."));
  board.replaceChildren(fragment);
  setTitle(`${schedule.name} · Harbourline`);
}

function standingBlurb(tables, teamId) {
  for (const table of tables) {
    const row = table.rows.find((item) => item.teamId === teamId);
    if (!row) continue;
    const bits = [`${row.rank} in ${table.name}`];
    if (row.stats.winPercent) {
      if (row.stats.wins || row.stats.losses) bits.push(`${row.stats.wins || 0}-${row.stats.losses || 0}`);
      bits.push(`pct ${row.stats.winPercent}`);
    } else if (row.stats.points) bits.push(`${row.stats.points} pts`);
    if (row.stats.overall && !row.stats.winPercent) bits.push(row.stats.overall);
    return bits.join(" · ");
  }
  return "";
}

function fixtureList(events, league, emptyText) {
  const card = document.createElement("section");
  card.className = "detail-card";
  if (!events.length) {
    card.append(panelNote(emptyText));
    return card;
  }
  for (const event of events) {
    const known = (catalog.matches || []).find((item) => item.eventId === event.id && item.leagueId === league.id);
    const link = document.createElement("a");
    link.className = "fixture";
    link.href = known?.path || `#match/${league.id}/${encodeURIComponent(event.id)}`;
    const kick = formatKickoff(event.start, state.timeZone);
    const when = document.createElement("div");
    when.className = "when";
    const time = document.createElement("time");
    time.dateTime = event.start;
    const date = document.createElement("span");
    date.className = "when-date";
    date.textContent = kick.dateLabel;
    const clock = document.createElement("span");
    clock.className = "when-time";
    clock.textContent = kick.timeLabel;
    time.append(date, clock);
    when.append(time);
    const sides = document.createElement("div");
    sides.className = "sides";
    for (const side of [event.home, event.away]) {
      const row = document.createElement("div");
      row.className = "fixture-side";
      const name = document.createElement("span");
      name.className = "side-name";
      name.textContent = side.name;
      const score = document.createElement("span");
      score.className = "side-score";
      score.textContent = event.state === "pre" || side.score == null ? "–" : side.score;
      row.append(name, score);
      sides.append(row);
    }
    const badge = document.createElement("p");
    badge.className = `badge ${event.state === "post" ? "finished" : event.state === "in" ? "live" : "scheduled"}`;
    badge.textContent = event.state === "post" ? (event.statusLabel || "FT") : event.state === "in" ? "Live" : "Scheduled";
    link.append(when, sides, badge);
    card.append(link);
  }
  return card;
}

function setTitle(value) {
  if (document.body?.dataset?.keepTitle === "1") return;
  document.title = value;
}

function applyEmbeddedPage() {
  if (location.hash) return;
  const day = document.body?.dataset?.day;
  if (day === "yesterday") state.dayOffset = -1;
  if (day === "tomorrow") state.dayOffset = 1;
  if (day === "today") state.dayOffset = 0;
  const sport = document.body?.dataset?.sport;
  if (SPORTS.some((item) => item.id === sport)) state.sport = sport;
}

function boardHash(sport = state.sport, offset = state.dayOffset, bucket = state.bucket) {
  let base = `#${sport}/${DAY_OFFSETS.find((item) => item.offset === offset)?.id || "today"}`;
  if (state.customYmd && offset === state.dayOffset) base = `#${sport}/date/${state.customYmd}`;
  if (bucket && bucket !== "all") base += `/${bucket}`;
  return base;
}

sportsNav.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-sport]");
  if (!button) return;
  if (button.dataset.sport === state.sport && state.view === "board") return;
  state.bucket = "all";
  state.customYmd = "";
  location.hash = boardHash(button.dataset.sport, state.dayOffset, "all");
});

daysNav.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-offset]");
  if (!button) return;
  const offset = Number(button.dataset.offset);
  if (offset === state.dayOffset && state.view === "board" && !state.customYmd && state.bucket === "all") return;
  state.bucket = "all";
  state.customYmd = "";
  location.hash = boardHash(state.sport, offset, "all");
});

filtersNav.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-bucket]");
  if (!button) return;
  state.bucket = button.dataset.bucket;
  const next = boardHash();
  if (location.hash !== next) location.hash = next;
  else render();
});

document.querySelector("#tz-select")?.addEventListener("change", (event) => {
  const value = event.target.value;
  if (!value) {
    state.tzExplicit = false;
    state.timeZone = resolveTimeZone(readDetectedZone());
    try { localStorage.removeItem("harbourline.tz"); } catch { /* ignore */ }
  } else {
    state.tzExplicit = true;
    state.timeZone = resolveTimeZone(value);
    try { localStorage.setItem("harbourline.tz", state.timeZone); } catch { /* ignore */ }
  }
  if (state.customYmd) state.dayOffset = offsetForYmd(state.customYmd);
  syncAddress({ push: true });
  if (state.view === "board") void load({ fresh: false });
  else render();
});

document.querySelector("#day-calendar")?.addEventListener("change", (event) => {
  const ymd = event.target.value;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return;
  state.customYmd = ymd;
  state.dayOffset = offsetForYmd(ymd);
  state.bucket = "all";
  location.hash = boardHash();
});

document.querySelector(".search-form")?.addEventListener("submit", (event) => {
  event.preventDefault();
  const input = document.querySelector("#search");
  state.query = input?.value || "";
  syncAddress({ push: true });
  if (state.view !== "board") location.hash = boardHash();
  else render();
});

document.querySelector("#search")?.addEventListener("input", (event) => {
  state.query = event.target.value;
  syncAddress({ push: false });
  if (state.view === "board") render();
});

document.body.addEventListener("click", (event) => {
  const button = event.target.closest("button.star");
  if (!button) return;
  event.preventDefault();
  event.stopPropagation();
  toggleFav(state.favs, button.dataset.star, button.dataset.id);
  const y = window.scrollY;
  render();
  window.scrollTo(0, y);
});

refreshBtn.addEventListener("click", () => {
  if (state.view === "board") void load({ fresh: true });
  else void openDeep();
});

document.addEventListener("visibilitychange", () => {
  if (!document.hidden && state.view === "board") void refreshLive();
});

window.addEventListener("hashchange", () => {
  const previous = `${state.view}:${state.sport}:${state.dayOffset}:${state.bucket}`;
  if (!location.hash) applyEmbeddedPage();
  readRoute();
  if (state.view !== "board") {
    void openDeep();
    return;
  }
  const next = `${state.view}:${state.sport}:${state.dayOffset}:${state.bucket}`;
  if (next !== previous) void load({ fresh: false });
  else render();
});

window.addEventListener("popstate", () => {
  const params = new URLSearchParams(location.search);
  const data = history.state || {};
  if (typeof data.tzExplicit === "boolean") {
    state.tzExplicit = data.tzExplicit;
    state.timeZone = data.tzExplicit ? resolveTimeZone(data.tz || params.get("tz") || "") : resolveTimeZone(readDetectedZone());
  } else if (params.get("tz")) {
    state.tzExplicit = true;
    state.timeZone = resolveTimeZone(params.get("tz"));
  }
  state.query = params.get("q") || "";
  if (!location.hash) applyEmbeddedPage();
  readRoute();
  if (state.view === "board") void load({ fresh: false });
  else render();
});

async function loadCatalog() {
  try {
    const response = await fetch("/scores/catalog.json", { headers: { Accept: "application/json" } });
    if (!response.ok) return;
    catalog = await response.json();
    render();
  } catch {
    /* Search still filters the matches on the board. */
  }
}

readRoute();
applyEmbeddedPage();
history.replaceState({ tz: state.timeZone, tzExplicit: state.tzExplicit, q: state.query }, "", location.href);
if (state.view === "board") {
  if (document.body?.dataset?.keepTitle !== "1") writeRoute();
  void load({ fresh: false });
} else {
  void openDeep();
}
void loadCatalog();
