import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildArticles } from "../scores/articles.js";
import { athleteOverviewUrl, parseAthleteOverview, parseRoster, parseSummary, rosterCoach, rosterUrl, summaryUrl } from "../scores/detail.js";
import { currentStreak, findTableRow, formString, num, ordinal, teamResults } from "../scores/form.js";
import { leagueById } from "../scores/leagues.js";
import { formatKickoff } from "../scores/logic.js";
import { hitRate, syncPredictions } from "../scores/predict.js";
import { slugify } from "../scores/slug.js";
import { leagueMeta } from "./seo-copy.mjs";
import { esc } from "./seo-render.mjs";

const ZONE = "Europe/Nicosia";
const ROOT = process.cwd();
const SUMMARY_CAP = 70;
const PLAYERS_PER_CLUB = 4;

function readJson(file) {
  return readFile(file, "utf8").then((text) => JSON.parse(text)).catch(() => null);
}

async function writeJson(file, value) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(value, null, 2)}\n`);
}

function onDay(match, ymd) {
  return formatKickoff(match.start, ZONE).ymd === ymd;
}

function viewFromRaw(match) {
  const kick = formatKickoff(match.start, ZONE);
  const scheduled = match.bucket === "scheduled" || match.home.score == null;
  return {
    iso: match.start,
    dateLabel: kick.dateLabel,
    timeLabel: kick.timeLabel,
    home: match.home.name,
    away: match.away.name,
    score: scheduled ? "–" : `${match.home.score}–${match.away.score}`,
    status: match.statusLabel,
    venue: match.venue || "",
    state: match.state,
    bucket: match.bucket,
    leagueId: match.leagueId,
    sport: match.sport,
    scoreText: scheduled ? `${kick.dateLabel} ${kick.timeLabel} Europe/Nicosia` : `Score ${match.home.score}–${match.away.score}`,
    matchId: match.id,
    eventId: match.eventId,
    homeId: match.home.id,
    awayId: match.away.id,
    url: matchPath(match),
    href: matchPath(match),
  };
}

function matchPath(match) {
  return `/scores/football/matches/${slugify(match.home.name)}-vs-${slugify(match.away.name)}-${match.eventId}/`;
}

function predictionPath(item) {
  return `/scores/football/predictions/${slugify(item.home)}-vs-${slugify(item.away)}-${item.eventId}/`;
}

function playerPath(player) {
  return `/scores/football/players/${slugify(player.name)}-${player.id}/`;
}

function articlePath(article) {
  return `/scores/football/analysis/${article.slug}/`;
}

function clubPath(sportPath, slug) {
  return `/scores/${sportPath}/teams/${slug}/`;
}

function leaguePath(id) {
  const meta = leagueMeta[id];
  if (!meta) return "";
  return `/scores/${meta.sportPath}/${meta.slug}/`;
}

function crumbs(...items) {
  return [{ href: "/", label: "Home" }, { href: "/scores/", label: "Scores" }, ...items];
}

function paragraph(text) {
  return `<p>${esc(text)}</p>`;
}

function heading(text) {
  return `<h2>${esc(text)}</h2>`;
}

function factList(facts) {
  if (!facts?.length) return "";
  const rows = facts.map((fact) => `<div><dt>${esc(fact.label)}</dt><dd>${esc(fact.value)}</dd></div>`).join("");
  return `<dl class="facts-list">${rows}</dl>`;
}

function linkList(links) {
  return (links || []).filter((link) => link?.href && link.label).map((link) => ({ href: link.href, label: link.label }));
}

function addRelated(page, links) {
  const have = new Set((page.related || []).map((link) => link.href));
  page.related = page.related || [];
  for (const link of links) {
    if (!link?.href || !link.label || have.has(link.href)) continue;
    have.add(link.href);
    page.related.push(link);
  }
}

function formFromSummary(summary, teamId) {
  const block = (summary?.form || []).find((item) => item.teamId === String(teamId));
  if (!block?.results?.length) return "";
  const ordered = [...block.results].sort((a, b) => String(a.date) < String(b.date) ? 1 : -1);
  return ordered.map((row) => row.result).filter((mark) => mark === "W" || mark === "D" || mark === "L").slice(0, 8).join("");
}

function profileFromTable(tables, teamId, teamName, form) {
  const found = findTableRow(tables, teamId, teamName);
  if (!found) return null;
  const stats = found.row.stats || {};
  return {
    id: String(teamId || found.row.teamId || ""),
    name: found.row.team || teamName,
    rank: String(found.row.rank || ""),
    points: num(stats.points),
    played: num(stats.gamesPlayed),
    gf: num(stats.pointsFor),
    ga: num(stats.pointsAgainst),
    wins: num(stats.wins),
    draws: num(stats.ties),
    losses: num(stats.losses),
    form: form || "",
    tableName: found.table.name || "",
  };
}

function positionSentence(profile) {
  if (!profile) return "";
  const bits = [`${profile.name} are ${ordinal(profile.rank) || "listed"} in ${profile.tableName || "the table"}`];
  if (profile.points != null) bits.push(`${profile.points} points`);
  if (profile.played != null) bits.push(`${profile.played} played`);
  if (profile.gf != null) bits.push(`${profile.gf} goals for`);
  if (profile.ga != null) bits.push(`${profile.ga} against`);
  return `${bits.join(", ")}.`;
}

function chooseSplit(splits, leagueName) {
  const words = String(leagueName || "").toLowerCase().split(/\s+/).filter((word) => word.length > 3);
  let best = null;
  let score = 0;
  for (const split of splits || []) {
    const hay = split.name.toLowerCase();
    const hits = words.filter((word) => hay.includes(word)).length;
    if (hits > score) {
      score = hits;
      best = split;
    }
  }
  return best || splits?.[0] || null;
}

function statValue(split, name) {
  const stat = split?.stats?.find((item) => item.name === name);
  return stat ? num(stat.value) : null;
}

function pickPlayers(roster, summaries, teamId) {
  const weight = new Map();
  const mentioned = new Set();
  for (const summary of summaries) {
    for (const event of summary.timeline || []) {
      if (event.teamId && event.teamId !== String(teamId)) continue;
      (event.playerIds || []).forEach((id, index) => {
        if (!id) return;
        const bonus = event.kind === "goal" ? 5 : 1;
        weight.set(id, (weight.get(id) || 0) + bonus);
        mentioned.add(id);
        if (event.players?.[index]) mentioned.add(id);
      });
    }
    for (const side of summary.lineups || []) {
      if (side.teamId !== String(teamId)) continue;
      for (const player of side.starters || []) {
        if (!player.id) continue;
        weight.set(player.id, (weight.get(player.id) || 0) + 3);
        mentioned.add(player.id);
      }
    }
  }
  const ranked = [...weight.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  const chosen = [];
  const seen = new Set();
  for (const id of ranked) {
    if (chosen.length >= PLAYERS_PER_CLUB) break;
    if (!roster.some((player) => player.id === id)) continue;
    chosen.push({ id, reason: "Appeared in a fetched lineup or timeline." });
    seen.add(id);
  }
  if (chosen.length < PLAYERS_PER_CLUB) {
    const order = ["F", "FW", "M", "MF", "D", "DF", "G", "GK"];
    const rest = [...roster].sort((a, b) => order.indexOf(a.abbreviation) - order.indexOf(b.abbreviation));
    for (const player of rest) {
      if (chosen.length >= PLAYERS_PER_CLUB) break;
      if (seen.has(player.id)) continue;
      chosen.push({
        id: player.id,
        reason: "Listed on the current roster. No lineup or timeline mention was in the matches fetched for this build.",
      });
      seen.add(player.id);
    }
  }
  return chosen;
}

function recordBits(profile) {
  if (!profile) return "";
  if (profile.wins != null && profile.draws != null && profile.losses != null) {
    const unit = (count, one, many) => `${count} ${count === 1 ? one : many}`;
    return `${unit(profile.wins, "win", "wins")}, ${unit(profile.draws, "draw", "draws")}, ${unit(profile.losses, "defeat", "defeats")}`;
  }
  if (profile.points != null && profile.played != null) return `${profile.points} points from ${profile.played} matches`;
  return "";
}

export async function addPortalPages({
  pages,
  rawByLeague,
  standings,
  clubSchedules,
  now,
  today,
  fetchedLabel,
  getJson,
  pool,
}) {
  const titles = new Set(pages.map((page) => page.title));
  const uniqueTitle = (title) => {
    if (!titles.has(title)) {
      titles.add(title);
      return title;
    }
    let index = 2;
    while (titles.has(`${title} (${index})`)) index += 1;
    const next = `${title} (${index})`;
    titles.add(next);
    return next;
  };

  const football = [];
  for (const [leagueId, matches] of rawByLeague) {
    const league = leagueById(leagueId);
    if (!league || league.sport !== "football") continue;
    football.push(...matches);
  }
  const listed = football.filter((match) => {
    const ymd = formatKickoff(match.start, ZONE).ymd;
    return Math.abs(Date.parse(`${ymd}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) <= 36 * 60 * 60 * 1000;
  });

  const toSummarise = [...listed].sort((a, b) => {
    const rank = (match) => (match.bucket === "live" ? 0 : match.bucket === "scheduled" ? 1 : 2);
    const byBucket = rank(a) - rank(b);
    if (byBucket) return byBucket;
    return Math.abs(Date.parse(a.start) - now.getTime()) - Math.abs(Date.parse(b.start) - now.getTime());
  }).slice(0, SUMMARY_CAP);

  async function grab(url) {
    try {
      return await getJson(url);
    } catch (error) {
      console.warn("portal", error.message);
      return null;
    }
  }

  const summaries = new Map();
  await pool(toSummarise, 6, async (match) => {
    const league = leagueById(match.leagueId);
    if (!league) return;
    const data = await grab(summaryUrl(league, match.eventId));
    if (!data) return;
    summaries.set(match.id, parseSummary(data));
  });

  const footballClubs = [...clubSchedules.values()].filter((entry) => entry.league?.sport === "football");
  const rosters = new Map();
  await pool(footballClubs, 6, async (entry) => {
    const data = await grab(rosterUrl(entry.league, entry.row.teamId));
    if (!data) return;
    rosters.set(entry.club.slug, { players: parseRoster(data), coach: rosterCoach(data) });
  });

  const summariesByTeam = new Map();
  for (const match of listed) {
    const summary = summaries.get(match.id);
    if (!summary) continue;
    for (const id of [match.home.id, match.away.id]) {
      if (!id) continue;
      const bag = summariesByTeam.get(id) || [];
      bag.push(summary);
      summariesByTeam.set(id, bag);
    }
  }

  const playerJobs = [];
  for (const entry of footballClubs) {
    const roster = rosters.get(entry.club.slug)?.players || [];
    const picked = pickPlayers(roster, summariesByTeam.get(entry.row.teamId) || [], entry.row.teamId);
    for (const pick of picked) {
      const athlete = roster.find((player) => player.id === pick.id);
      if (!athlete) continue;
      playerJobs.push({ entry, athlete, reason: pick.reason });
    }
  }
  const overviews = new Map();
  await pool(playerJobs, 6, async (job) => {
    const data = await grab(athleteOverviewUrl(job.entry.league, job.athlete.id));
    overviews.set(`${job.entry.club.slug}:${job.athlete.id}`, data ? parseAthleteOverview(data) : null);
  });

  const formByTeam = new Map();
  for (const entry of footballClubs) {
    const results = teamResults(entry.schedule?.events || [], entry.row.teamId);
    let form = formString(results, 8);
    if (form.length < 3) {
      const fromSummary = (summariesByTeam.get(entry.row.teamId) || []).map((summary) => formFromSummary(summary, entry.row.teamId)).sort((a, b) => b.length - a.length)[0] || "";
      if (fromSummary.length > form.length) form = fromSummary;
    }
    formByTeam.set(entry.row.teamId, { form, results, entry });
  }
  for (const match of listed) {
    const summary = summaries.get(match.id);
    if (!summary) continue;
    for (const id of [match.home.id, match.away.id]) {
      if (!id || formByTeam.has(id)) continue;
      const form = formFromSummary(summary, id);
      if (form) formByTeam.set(id, { form, results: [], entry: null });
    }
  }

  const formationByTeam = new Map();
  for (const match of listed) {
    const summary = summaries.get(match.id);
    if (!summary) continue;
    for (const side of summary.lineups || []) {
      if (!side.formation || !side.teamId) continue;
      const previous = formationByTeam.get(side.teamId);
      if (!previous || match.start > previous.start) formationByTeam.set(side.teamId, { formation: side.formation, start: match.start, opponent: side.teamId === match.home.id ? match.away.name : match.home.name });
    }
  }

  const existingFile = await readJson(path.join(ROOT, "scores/data/predictions.json"));
  const archiveStarted = existingFile?.archiveStarted && existingFile.archiveStarted <= today ? existingFile.archiveStarted : today;
  const resultsById = new Map();
  for (const match of listed) {
    if (match.bucket !== "finished" || match.home.score == null || match.away.score == null) continue;
    resultsById.set(match.id, { bucket: "finished", homeScore: match.home.score, awayScore: match.away.score });
  }
  for (const item of existingFile?.items || []) {
    if (!item?.id || resultsById.has(item.id)) continue;
    for (const entry of footballClubs) {
      const event = (entry.schedule?.events || []).find((row) => String(row.id) === String(item.eventId) && row.state === "post");
      if (!event || event.home?.score == null || event.away?.score == null) continue;
      resultsById.set(item.id, { state: "post", homeScore: event.home.score, awayScore: event.away.score });
      break;
    }
  }

  const candidates = [];
  for (const match of listed) {
    if (match.bucket !== "scheduled" || Date.parse(match.start) <= now.getTime()) continue;
    const tables = standings.get(match.leagueId) || [];
    const homeForm = formByTeam.get(match.home.id)?.form || formFromSummary(summaries.get(match.id), match.home.id);
    const awayForm = formByTeam.get(match.away.id)?.form || formFromSummary(summaries.get(match.id), match.away.id);
    const home = profileFromTable(tables, match.home.id, match.home.name, homeForm);
    const away = profileFromTable(tables, match.away.id, match.away.name, awayForm);
    if (!home || !away) continue;
    candidates.push({
      eventId: match.eventId,
      leagueId: match.leagueId,
      start: match.start,
      venue: match.venue || summaries.get(match.id)?.venue?.name || "",
      home,
      away,
    });
  }
  const predictions = syncPredictions(existingFile?.items || [], candidates, resultsById, now.toISOString());
  await writeJson(path.join(ROOT, "scores/data/predictions.json"), {
    archiveStarted,
    model: "form-table-v1",
    items: predictions,
  });

  const scoringOrder = ["epl", "laliga", "seriea", "bundesliga", "ligue1", "ucl", "uel", "uecl", "cyp", "elc", "eredivisie", "primeira"];
  const articleLeagues = [];
  for (const [id, tables] of standings) {
    const league = leagueById(id);
    const meta = leagueMeta[id];
    if (!league || league.sport !== "football" || !meta || !tables?.length) continue;
    articleLeagues.push({ id, name: league.name, table: tables[0] });
  }
  articleLeagues.sort((a, b) => {
    const rank = (id) => {
      const index = scoringOrder.indexOf(id);
      return index === -1 ? scoringOrder.length : index;
    };
    return rank(a.id) - rank(b.id) || a.name.localeCompare(b.name);
  });
  const streakInput = footballClubs.map((entry) => ({
    name: entry.row.team,
    slug: entry.club.slug,
    results: formByTeam.get(entry.row.teamId)?.results || [],
  }));
  const previews = [];
  for (const match of listed) {
    if (match.bucket !== "scheduled") continue;
    const tables = standings.get(match.leagueId) || [];
    const home = profileFromTable(tables, match.home.id, match.home.name, formByTeam.get(match.home.id)?.form || "");
    const away = profileFromTable(tables, match.away.id, match.away.name, formByTeam.get(match.away.id)?.form || "");
    if (!home || !away || home.gf == null || away.gf == null) continue;
    const kick = formatKickoff(match.start, ZONE);
    const homeClub = footballClubs.find((entry) => entry.row.teamId === match.home.id);
    const awayClub = footballClubs.find((entry) => entry.row.teamId === match.away.id);
    previews.push({
      home: home.name,
      away: away.name,
      homeSlug: homeClub?.club.slug || slugify(home.name),
      awaySlug: awayClub?.club.slug || slugify(away.name),
      homeRow: home,
      awayRow: away,
      dateLabel: kick.dateLabel,
      timeLabel: kick.timeLabel,
      venue: match.venue || "",
      leagueName: leagueById(match.leagueId)?.name || "this competition",
      leagueId: match.leagueId,
      eventId: match.eventId,
      homeForm: home.form,
      awayForm: away.form,
      iso: match.start,
    });
  }
  const previewOrder = ["epl", "laliga", "seriea", "bundesliga", "ligue1", "ucl", "uel", "uecl", "cyp", "elc"];
  previews.sort((a, b) => {
    const rank = (id) => {
      const index = previewOrder.indexOf(id);
      return index === -1 ? previewOrder.length : index;
    };
    const byLeague = rank(a.leagueId) - rank(b.leagueId);
    if (byLeague) return byLeague;
    return a.iso < b.iso ? -1 : 1;
  });
  const previousArticles = await readJson(path.join(ROOT, "scores/data/articles.json"));
  const firstPublished = new Map((previousArticles?.articles || []).map((article) => [article.slug, article.firstPublished]));
  const articles = buildArticles({ leagues: articleLeagues, streaks: streakInput, previews }).map((article) => ({
    ...article,
    firstPublished: firstPublished.get(article.slug) || today,
    generatedOn: today,
  }));
  await writeJson(path.join(ROOT, "scores/data/articles.json"), {
    generatedOn: today,
    articles: articles.map((article) => ({
      slug: article.slug,
      title: article.title,
      firstPublished: article.firstPublished,
      generatedOn: today,
      facts: article.facts,
      paragraphs: article.paragraphs,
      clubs: article.clubs,
      events: article.events,
    })),
  });

  const predictionByEvent = new Map(predictions.map((item) => [`${item.leagueId}:${item.eventId}`, item]));
  const clubByTeam = new Map(footballClubs.map((entry) => [entry.row.teamId, entry]));

  function clubHref(teamId) {
    const entry = clubByTeam.get(String(teamId || ""));
    if (!entry) return "";
    return clubPath(entry.meta.sportPath, entry.club.slug);
  }

  function playerLinksFor(summary, teamId) {
    const links = [];
    const seen = new Set();
    const consider = (id, name) => {
      if (!id || seen.has(id)) return;
      const job = playerJobs.find((item) => item.athlete.id === id);
      if (!job) return;
      seen.add(id);
      links.push({ href: playerPath(job.athlete), label: name || job.athlete.name });
    };
    for (const side of summary?.lineups || []) {
      if (teamId && side.teamId !== String(teamId)) continue;
      for (const player of [...(side.starters || []), ...(side.bench || [])]) consider(player.id, player.name);
    }
    for (const event of summary?.timeline || []) {
      (event.playerIds || []).forEach((id, index) => consider(id, event.players?.[index]));
    }
    return links.slice(0, 8);
  }

  const matchPages = [];
  for (const match of listed) {
    const league = leagueById(match.leagueId);
    const meta = leagueMeta[match.leagueId];
    if (!league || !meta) continue;
    const summary = summaries.get(match.id) || null;
    const kick = formatKickoff(match.start, ZONE);
    const scheduled = match.bucket === "scheduled";
    const homeProfile = profileFromTable(standings.get(match.leagueId) || [], match.home.id, match.home.name, formByTeam.get(match.home.id)?.form || formFromSummary(summary, match.home.id));
    const awayProfile = profileFromTable(standings.get(match.leagueId) || [], match.away.id, match.away.name, formByTeam.get(match.away.id)?.form || formFromSummary(summary, match.away.id));
    const prediction = predictionByEvent.get(match.id) || null;
    const pathName = matchPath(match);
    const showScore = !scheduled && match.home.score != null && match.away.score != null;
    const scoreLine = showScore ? `${match.home.score}–${match.away.score}` : "–";
    const venueName = summary?.venue?.name || match.venue || "";
    const status = match.statusLabel || (scheduled ? "Scheduled" : "Played");
    const title = scheduled
      ? `${match.home.name} vs ${match.away.name} prediction, head to head and form (${kick.dateLabel})`
      : `${match.home.name} vs ${match.away.name} score, who scored and head to head (${kick.dateLabel})`;
    const goals = (summary?.timeline || []).filter((event) => event.kind === "goal");
    const sections = [];
    sections.push(`<section class="detail-card detail-top" id="score">
      <p class="when"><time datetime="${esc(match.start)}">${esc(kick.longLabel)} · ${esc(kick.timeLabel)} Europe/Nicosia</time></p>
      <p class="detail-scoreline"><strong>${esc(match.home.name)}</strong> ${esc(scoreLine)} <strong>${esc(match.away.name)}</strong></p>
      <p>${esc(status)}${venueName ? ` · ${esc(venueName)}` : ""}${summary?.venue?.city ? `, ${esc(summary.venue.city)}` : ""}</p>
    </section>`);
    const previewBits = [positionSentence(homeProfile), positionSentence(awayProfile)].filter(Boolean);
    if (homeProfile?.form) previewBits.push(`${homeProfile.name} recent results, most recent first: ${homeProfile.form}.`);
    if (awayProfile?.form) previewBits.push(`${awayProfile.name} recent results, most recent first: ${awayProfile.form}.`);
    if (scheduled) {
      sections.push(heading(`${match.home.name} vs ${match.away.name} preview`));
      sections.push(previewBits.length
        ? previewBits.map(paragraph).join("")
        : paragraph("The scoreboard lists this fixture, and the match feed did not add a table position or a form string for either club. No score is shown before kick-off."));
      if (prediction) sections.push(paragraph(`A pre-match call is stored for this fixture. It is dated ${prediction.createdAt.slice(0, 16).replace("T", " ")} UTC and it is not a result.`));
    } else if (previewBits.length) {
      sections.push(heading("Table and form going into the match"));
      sections.push(previewBits.map(paragraph).join(""));
    }
    sections.push(heading("Who scored"));
    if (!goals.length) {
      sections.push(paragraph(scheduled
        ? "No scorer is listed before kick-off. Goals, assists, cards, and substitutions appear here after the match feed posts them."
        : "No goal was posted in the match feed for this fixture."));
    } else {
      sections.push(`<ul class="timeline">${goals.map((goal) => `<li><span class="minute">${esc(goal.minute || "–")}</span> <span>${esc(goal.text || goal.players.join(", "))}</span></li>`).join("")}</ul>`);
    }
    sections.push(heading("Timeline"));
    const timeline = summary?.timeline || [];
    sections.push(timeline.length
      ? `<ol class="timeline">${timeline.map((event) => `<li><span class="minute">${esc(event.minute || "–")}</span> <span class="kind-${esc(event.kind)}">${esc(event.text || event.players.join(" · "))}</span></li>`).join("")}</ol>`
      : paragraph(scheduled ? "The timeline is empty until the match starts." : "No goals, cards, or substitutions were posted for this match."));
    sections.push(heading(`${match.home.name} vs ${match.away.name} head to head`));
    const h2h = summary?.h2h;
    if (!h2h?.events?.length) sections.push(paragraph("No head-to-head list was in the match feed. Nothing is added to fill the gap."));
    else {
      if (h2h.summary) sections.push(paragraph(h2h.summary));
      sections.push(`<ul class="h2h-list">${h2h.events.map((event) => {
        const when = event.date ? formatKickoff(event.date, ZONE) : null;
        const played = event.state === "post" || (event.homeScore != null && event.awayScore != null && event.status && event.status !== "Scheduled");
        const line = played && event.homeScore != null
          ? `${event.home} ${event.homeScore}–${event.awayScore} ${event.away}`
          : `${event.home} – ${event.away}`;
        return `<li>${esc(when ? `${when.dateLabel} ${when.timeLabel}` : "")} ${esc(line)}</li>`;
      }).join("")}</ul>`);
    }
    sections.push(heading("Form"));
    const formBlocks = summary?.form?.length ? summary.form : [];
    if (!formBlocks.length && !homeProfile?.form && !awayProfile?.form) {
      sections.push(paragraph(scheduled ? "Form will show the last results the feed returns. None were posted with this fixture yet." : "No last-five list was posted with this match."));
    } else if (formBlocks.length) {
      sections.push(formBlocks.map((block) => {
        const marks = block.results.map((result) => result.result).filter(Boolean).join(" ");
        const lines = block.results.map((result) => `${result.result || "–"} ${result.atVs === "@" ? "at" : "vs"} ${result.opponent} ${result.score || ""}`.trim());
        return `<section class="detail-card"><h3>${esc(block.name)}</h3><p>${esc(marks)}</p><ul>${lines.map((line) => `<li>${esc(line)}</li>`).join("")}</ul></section>`;
      }).join(""));
    } else {
      sections.push(paragraph([homeProfile?.form ? `${homeProfile.name}: ${homeProfile.form}` : "", awayProfile?.form ? `${awayProfile.name}: ${awayProfile.form}` : ""].filter(Boolean).join(" ")));
    }
    const nextBits = [];
    for (const side of [{ id: match.home.id, name: match.home.name }, { id: match.away.id, name: match.away.name }]) {
      const upcoming = listed
        .filter((item) => item.id !== match.id && item.start > match.start && (item.home.id === side.id || item.away.id === side.id || item.home.name === side.name || item.away.name === side.name))
        .slice(0, 3);
      const fromSchedule = (clubByTeam.get(side.id)?.schedule?.events || [])
        .filter((event) => event.state !== "post" && Date.parse(event.start) > Date.parse(match.start))
        .slice(0, 3);
      if (!upcoming.length && !fromSchedule.length) continue;
      const lines = [
        ...upcoming.map((item) => {
          const itemKick = formatKickoff(item.start, ZONE);
          return `${item.home.name} vs ${item.away.name}, ${itemKick.dateLabel} ${itemKick.timeLabel}`;
        }),
        ...fromSchedule.map((event) => {
          const itemKick = formatKickoff(event.start, ZONE);
          return `${event.home.name} vs ${event.away.name}, ${itemKick.dateLabel} ${itemKick.timeLabel}`;
        }),
      ];
      nextBits.push(`<h3>${esc(side.name)}</h3><ul>${[...new Set(lines)].slice(0, 4).map((line) => `<li>${esc(line)}</li>`).join("")}</ul>`);
    }
    sections.push(heading("Next fixtures"));
    sections.push(nextBits.length ? nextBits.join("") : paragraph("No later fixture for either club was in the fetched scoreboards or club schedules."));
    sections.push(heading("League table positions"));
    const tableCopy = [positionSentence(homeProfile), positionSentence(awayProfile)].filter(Boolean);
    sections.push(tableCopy.length ? tableCopy.map(paragraph).join("") : paragraph("Neither club had a row in the standings fetched for this competition."));
    if (summary?.lineups?.length) {
      sections.push(heading("Lineups"));
      sections.push(summary.lineups.map((side) => {
        const names = [...side.starters.map((player) => `${player.jersey ? `${player.jersey} ` : ""}${player.name}`), ...(side.bench.length ? [`Bench: ${side.bench.map((player) => player.name).join(", ")}`] : [])];
        return `<section class="detail-card"><h3>${esc(side.formation ? `${side.name} · ${side.formation}` : side.name)}</h3><ul>${names.map((name) => `<li>${esc(name)}</li>`).join("")}</ul></section>`;
      }).join(""));
    } else {
      sections.push(heading("Lineups"));
      sections.push(paragraph(scheduled ? "Lineups have not been posted for this fixture." : "No lineup was posted in the match feed."));
    }

    const homeClub = clubHref(match.home.id);
    const awayClub = clubHref(match.away.id);
    const relatedArticles = articles.filter((article) => (article.events || []).some((event) => event.eventId === match.eventId) || (article.clubs || []).some((club) => club.slug && (club.slug === clubByTeam.get(match.home.id)?.club.slug || club.slug === clubByTeam.get(match.away.id)?.club.slug)));
    const rails = [
      { title: "Read also", links: relatedArticles.slice(0, 4).map((article) => ({ href: articlePath(article), label: article.title })) },
      { title: prediction ? "Prediction for this fixture" : "Old prediction for this fixture", links: prediction ? [{ href: predictionPath(prediction), label: `${match.home.name} vs ${match.away.name} prediction` }] : [] },
      { title: "Key players of the match", links: playerLinksFor(summary) },
      { title: "All about the club", links: linkList([{ href: homeClub, label: match.home.name }, { href: awayClub, label: match.away.name }]) },
      { title: "League table", links: [{ href: `${leaguePath(match.leagueId)}table/`, label: `${league.name} table` }] },
    ].filter((rail) => rail.links.length);

    const otherMeetings = listed.filter((item) => item.id !== match.id && ((item.home.name === match.home.name && item.away.name === match.away.name) || (item.home.name === match.away.name && item.away.name === match.home.name)));
    if (otherMeetings.length) {
      rails.push({ title: "Related meetings", links: otherMeetings.map((item) => ({ href: matchPath(item), label: `${item.home.name} vs ${item.away.name}` })) });
    }

    matchPages.push({
      path: pathName,
      title: uniqueTitle(title),
      description: scheduled
        ? `${match.home.name} vs ${match.away.name} on ${kick.longLabel} at ${kick.timeLabel} Europe/Nicosia. Preview, head to head, and form from the match feed. No score is invented.`
        : `${match.home.name} vs ${match.away.name} on ${kick.longLabel}: ${scoreLine}. Who scored, the timeline, and the head to head from the match feed.`,
      h1: scheduled ? `${match.home.name} vs ${match.away.name} preview` : `${match.home.name} ${scoreLine} ${match.away.name}`,
      intro: [
        `${match.home.name} against ${match.away.name} is a ${league.name} fixture on ${kick.longLabel} at ${kick.timeLabel} Europe/Nicosia${venueName ? `, at ${venueName}` : ""}. Status in this snapshot: ${status}.`,
        scheduled
          ? "This page is the pre-match view: table positions, recent results, and head to head when the feed has them. The score stays blank until the match is played."
          : "Scores, scorers, and the timeline are the ones in the match feed. A missing list stays missing.",
      ],
      crumbs: crumbs(
        { href: "/scores/football/", label: "Football" },
        { href: leaguePath(match.leagueId), label: league.name },
        { href: pathName, label: `${match.home.name} vs ${match.away.name}` },
      ),
      fixtures: [viewFromRaw(match)],
      extra: sections.join(""),
      sport: "football",
      league: match.leagueId,
      day: onDay(match, today) ? "today" : (formatKickoff(match.start, ZONE).ymd < today ? "yesterday" : "tomorrow"),
      faqs: [
        { q: `What time is ${match.home.name} vs ${match.away.name}?`, a: `${kick.timeLabel} Europe/Nicosia on ${kick.longLabel}.` },
        { q: `Who scored for ${match.home.name} vs ${match.away.name}?`, a: goals.length ? goals.map((goal) => `${goal.minute || "–"} ${goal.text || goal.players.join(", ")}`).join("; ") : (scheduled ? "No scorer is listed before kick-off." : "No goal was posted in the match feed.") },
      ],
      related: linkList([
        { href: leaguePath(match.leagueId), label: league.name },
        { href: `${leaguePath(match.leagueId)}table/`, label: `${league.name} table` },
        { href: homeClub, label: match.home.name },
        { href: awayClub, label: match.away.name },
        prediction ? { href: predictionPath(prediction), label: "Prediction" } : null,
        { href: "/scores/football/analysis/", label: "Analysis" },
      ]),
      events: [{
        home: match.home.name,
        away: match.away.name,
        iso: match.start,
        state: match.state,
        venue: venueName,
        sportLabel: "Soccer",
        scoreText: showScore ? `Score ${match.home.score}–${match.away.score}` : `${kick.dateLabel} ${kick.timeLabel} Europe/Nicosia`,
        url: pathName,
        matchId: match.id,
      }],
      rails,
      schemas: [
        { "@type": "SportsTeam", name: match.home.name, sport: "Soccer" },
        { "@type": "SportsTeam", name: match.away.name, sport: "Soccer" },
      ],
      kind: "match",
      lastmod: today,
    });
  }

  const playerPages = [];
  for (const job of playerJobs) {
    const overview = overviews.get(`${job.entry.club.slug}:${job.athlete.id}`);
    const leagueName = job.entry.league.name;
    const split = chooseSplit(overview?.splits || [], leagueName);
    const pathName = playerPath(job.athlete);
    const clubHrefPath = clubPath(job.entry.meta.sportPath, job.entry.club.slug);
    const counting = ["totalGoals", "goalAssists", "saves", "cleanSheet", "totalShots", "shotsOnTarget"]
      .map((name) => ({ name, value: statValue(split, name), label: split?.stats?.find((stat) => stat.name === name)?.label || name }))
      .filter((stat) => stat.value != null);
    const strengths = counting.filter((stat) => stat.value > 0).sort((a, b) => b.value - a.value).slice(0, 3);
    const recent = overview?.recent || [];
    const form = recent.map((match) => match.result).filter((mark) => mark === "W" || mark === "D" || mark === "L").join("");
    const bio = [
      `${job.athlete.name} is listed as ${job.athlete.position || "a player"}${job.athlete.jersey ? `, jersey ${job.athlete.jersey}` : ""}${job.athlete.age != null ? `, age ${job.athlete.age}` : ""}, on the ${job.entry.row.team} roster.`,
      job.athlete.citizenship ? `Citizenship on the roster: ${job.athlete.citizenship}.` : "",
      job.reason,
    ].filter(Boolean);
    if (split) bio.push(`The split quoted below is "${split.name}".`);
    else bio.push("No season split was returned for this player.");
    const sections = [heading("Season stats"), split ? factList(split.stats.map((stat) => ({ label: stat.label, value: String(stat.value) }))) : paragraph("No counting stats were returned for this player.")];
    sections.push(heading("Form"));
    sections.push(form ? paragraph(`Results on the fetched match log, in the order returned: ${form}.`) : paragraph("The match log did not include a W, D, or L for this player."));
    sections.push(heading("Strengths on the fetched split"));
    sections.push(strengths.length
      ? paragraph(`The highest counting numbers on ${split.name} are ${strengths.map((stat) => `${stat.label} ${stat.value}`).join(", ")}. That is a sort of the published numbers, not a scout rating.`)
      : paragraph("None of goals, assists, shots, saves, or clean sheets is above zero on the chosen split, so this page does not name a strength."));
    sections.push(heading("Key matches"));
    sections.push(recent.length
      ? `<ul>${recent.map((match) => `<li>${esc([match.date ? formatKickoff(match.date, ZONE).dateLabel : "", match.result, match.atVs === "@" ? "at" : "vs", match.opponent, match.score, match.league].filter(Boolean).join(" "))}</li>`).join("")}</ul>`
      : paragraph("No recent match log was returned for this player."));
    if (overview?.upcoming?.name) {
      const when = overview.upcoming.date ? formatKickoff(overview.upcoming.date, ZONE) : null;
      sections.push(heading("Next on the player feed"));
      sections.push(paragraph(`${overview.upcoming.name}${when ? `, ${when.longLabel} ${when.timeLabel} Europe/Nicosia` : ""}${overview.upcoming.venue ? `, ${overview.upcoming.venue}` : ""}.`));
    }
    const relatedMatches = listed.filter((match) => match.home.id === job.entry.row.teamId || match.away.id === job.entry.row.teamId).slice(0, 4);
    playerPages.push({
      path: pathName,
      title: uniqueTitle(`${job.athlete.name} stats, form and matches`),
      description: `${job.athlete.name}, ${job.athlete.position || "player"} for ${job.entry.row.team}. Stats and recent matches from the roster and player feed.`,
      h1: `${job.athlete.name} player stats`,
      intro: bio,
      crumbs: crumbs(
        { href: "/scores/football/", label: "Football" },
        { href: clubHrefPath, label: job.entry.row.team },
        { href: pathName, label: job.athlete.name },
      ),
      fixtures: relatedMatches.map(viewFromRaw),
      extra: sections.join(""),
      sport: "football",
      league: job.entry.club.league,
      day: "today",
      faqs: [
        { q: `What are ${job.athlete.name}'s stats?`, a: split ? `${split.name}: ${split.stats.slice(0, 6).map((stat) => `${stat.label} ${stat.value}`).join(", ")}.` : "No season split was returned for this player." },
      ],
      related: linkList([
        { href: clubHrefPath, label: `All about ${job.entry.row.team}` },
        { href: leaguePath(job.entry.club.league), label: leagueName },
        { href: "/scores/football/analysis/", label: "Analysis" },
      ]),
      events: [],
      rails: [
        { title: "All about the club", links: [{ href: clubHrefPath, label: job.entry.row.team }] },
        { title: "Read also", links: articles.filter((article) => (article.clubs || []).some((club) => club.slug === job.entry.club.slug)).slice(0, 3).map((article) => ({ href: articlePath(article), label: article.title })) },
        { title: "Related meetings", links: relatedMatches.map((match) => ({ href: matchPath(match), label: `${match.home.name} vs ${match.away.name}` })) },
      ].filter((rail) => rail.links.length),
      schemas: [{
        "@type": "Person",
        name: job.athlete.name,
        jobTitle: job.athlete.position || undefined,
        affiliation: { "@type": "SportsTeam", name: job.entry.row.team, sport: "Soccer" },
      }],
      kind: "player",
      lastmod: today,
    });
  }

  const rate = hitRate(predictions);
  const rateText = rate.settled === 0
    ? `Archive started ${archiveStarted}. ${predictions.length === 0 ? "No pre-match call has been stored yet." : `${predictions.length} pre-match calls are stored.`} None have a full-time result filled in yet, so there is no hit rate.`
    : `Archive started ${archiveStarted}. ${rate.hits} of ${rate.settled} settled calls matched the outcome (${(rate.rate * 100).toFixed(1)}%). Calls that are still blank have not been played, or the result was not in the fetch.`;
  const predictionIndex = {
    path: "/scores/football/predictions/",
    title: uniqueTitle("Football predictions archive: pre-match calls and hit rate"),
    description: `Harbourline predictions archive, started ${archiveStarted}. Calls are written before kick-off and marked after the result.`,
    h1: "Football predictions archive",
    intro: [
      rateText,
      "Each call uses model form-table-v1: season points per game, a recent form string when one was fetched, goal difference per game, and a fixed +0.25 home adjustment. A call is never written after kick-off, and the wording of a stored call is not edited when the result arrives.",
      "This is not a betting tip and the page does not list odds.",
    ],
    crumbs: crumbs({ href: "/scores/football/", label: "Football" }, { href: "/scores/football/predictions/", label: "Predictions" }),
    fixtures: predictions.filter((item) => Date.parse(item.start) >= now.getTime()).slice(0, 12).map((item) => {
      const kick = formatKickoff(item.start, ZONE);
      return {
        iso: item.start,
        dateLabel: kick.dateLabel,
        timeLabel: kick.timeLabel,
        home: item.home,
        away: item.away,
        score: "–",
        status: `Call: ${item.pick === "H" ? "home" : item.pick === "A" ? "away" : "draw"}`,
        venue: item.venue || "",
        state: "pre",
        sport: "football",
        scoreText: item.explanation,
        href: predictionPath(item),
        url: predictionPath(item),
      };
    }),
    extra: `${heading("Hit rate")}${paragraph(rateText)}<ul class="archive-list">${predictions.slice().reverse().map((item) => {
      const kick = formatKickoff(item.start, ZONE);
      const outcome = item.hit == null ? "Not settled" : item.hit ? "Hit" : "Miss";
      const score = item.actual ? `${item.actual.home}–${item.actual.away}` : "–";
      return `<li><a href="${esc(predictionPath(item))}">${esc(item.home)} vs ${esc(item.away)}</a> <span>${esc(kick.dateLabel)} ${esc(kick.timeLabel)} · ${esc(outcome)} · ${esc(score)}</span></li>`;
    }).join("") || "<li>No calls stored.</li>"}</ul>`,
    sport: "football",
    day: "today",
    faqs: [
      { q: "Are old predictions backfilled?", a: `No. The archive starts on ${archiveStarted}. A fixture that has already kicked off does not get a new call.` },
      { q: "What is the hit rate?", a: rate.settled ? `${rate.hits} of ${rate.settled} settled calls matched.` : "There is no hit rate until a stored call has a full-time result." },
    ],
    related: [{ href: "/scores/football/analysis/", label: "Analysis" }, { href: "/scores/football/", label: "Football scores" }],
    events: [],
    rails: [{ title: "Read also", links: articles.slice(0, 4).map((article) => ({ href: articlePath(article), label: article.title })) }],
    kind: "prediction",
    lastmod: today,
  };

  const predictionPages = predictions.map((item) => {
    const kick = formatKickoff(item.start, ZONE);
    const league = leagueById(item.leagueId);
    const pathName = predictionPath(item);
    const matchHref = listed.some((match) => match.id === item.id) ? matchPath({ home: { name: item.home }, away: { name: item.away }, eventId: item.eventId }) : "";
    const call = item.pick === "H" ? `Home win, ${item.home}` : item.pick === "A" ? `Away win, ${item.away}` : "Draw";
    const sections = [
      heading("Pre-match prediction"),
      paragraph(`Stored ${item.createdAt.slice(0, 16).replace("T", " ")} UTC, before the ${kick.longLabel} ${kick.timeLabel} Europe/Nicosia kick-off. Model ${item.model}. Call: ${call}.`),
      paragraph(item.explanation),
      factList([
        { label: "Call", value: call },
        { label: "Edge", value: String(item.edge) },
        { label: `${item.home} strength`, value: String(item.homeStrength) },
        { label: `${item.away} strength`, value: String(item.awayStrength) },
        { label: `${item.home} form`, value: item.homeForm || "none fetched" },
        { label: `${item.away} form`, value: item.awayForm || "none fetched" },
      ]),
      heading("Actual result"),
      paragraph(item.actual ? `Full time ${item.actual.home}–${item.actual.away} (${item.actual.code === "H" ? "home win" : item.actual.code === "A" ? "away win" : "draw"}). Marked ${item.hit ? "hit" : "miss"} at ${String(item.settledAt).slice(0, 16).replace("T", " ")} UTC.` : "No full-time score has been filled in. The scheduled rebuild writes the result after the match, and only if this call's timestamp is before kick-off."),
      heading("What matched, where it was wrong, and why"),
      paragraph(item.review || "This section is filled when the result is settled. The pre-match wording above stays as it was stored."),
    ];
    return {
      path: pathName,
      title: uniqueTitle(`${item.home} vs ${item.away} prediction (${kick.dateLabel})`),
      description: `${item.home} vs ${item.away} pre-match call: ${call}. Written ${item.createdAt.slice(0, 10)}. ${item.actual ? `Result ${item.actual.home}-${item.actual.away}.` : "Result not settled."}`,
      h1: `${item.home} vs ${item.away} prediction`,
      intro: [
        `${item.home} vs ${item.away}${league ? `, ${league.name}` : ""}, ${kick.longLabel} at ${kick.timeLabel} Europe/Nicosia${item.venue ? `, ${item.venue}` : ""}.`,
        "The call below was stored before kick-off. It is a form-and-table model, not a tipster's old note rewritten after the game.",
      ],
      crumbs: crumbs(
        { href: "/scores/football/", label: "Football" },
        { href: "/scores/football/predictions/", label: "Predictions" },
        { href: pathName, label: `${item.home} vs ${item.away}` },
      ),
      fixtures: null,
      extra: sections.join(""),
      sport: "football",
      league: item.leagueId,
      day: "today",
      faqs: [
        { q: `What is the ${item.home} vs ${item.away} prediction?`, a: `${call}. ${item.explanation}` },
        { q: "Did it hit?", a: item.hit == null ? "Not settled yet." : (item.hit ? "The outcome matched the stored call." : "The outcome did not match the stored call.") },
      ],
      related: linkList([
        { href: "/scores/football/predictions/", label: "Predictions archive" },
        { href: matchHref, label: "Match page" },
        { href: clubHref(item.homeId), label: item.home },
        { href: clubHref(item.awayId), label: item.away },
        league ? { href: leaguePath(item.leagueId), label: league.name } : null,
      ]),
      events: [{
        home: item.home,
        away: item.away,
        iso: item.start,
        state: item.actual ? "post" : "pre",
        venue: item.venue,
        sportLabel: "Soccer",
        scoreText: item.actual ? `Score ${item.actual.home}–${item.actual.away}` : `Call stored ${item.createdAt.slice(0, 10)}`,
        url: pathName,
      }],
      rails: [
        { title: "Analysis of this match", links: articles.filter((article) => (article.events || []).some((event) => event.eventId === item.eventId)).map((article) => ({ href: articlePath(article), label: article.title })) },
        { title: "All about the club", links: linkList([{ href: clubHref(item.homeId), label: item.home }, { href: clubHref(item.awayId), label: item.away }]) },
        { title: "Key players of the match", links: playerJobs.filter((job) => job.entry.row.teamId === item.homeId || job.entry.row.teamId === item.awayId).slice(0, 6).map((job) => ({ href: playerPath(job.athlete), label: job.athlete.name })) },
      ].filter((rail) => rail.links.length),
      schemas: [
        { "@type": "SportsTeam", name: item.home, sport: "Soccer" },
        { "@type": "SportsTeam", name: item.away, sport: "Soccer" },
      ],
      kind: "prediction",
      lastmod: today,
    };
  });

  const articlePages = articles.map((article) => {
    const pathName = articlePath(article);
    const clubLinks = (article.clubs || []).map((club) => {
      const entry = footballClubs.find((item) => item.club.slug === club.slug);
      return { href: entry ? clubPath(entry.meta.sportPath, club.slug) : "", label: club.name };
    }).filter((link) => link.href);
    const eventLinks = (article.events || []).map((event) => {
      const match = listed.find((item) => item.eventId === event.eventId && item.leagueId === event.leagueId);
      return match ? { href: matchPath(match), label: event.label || `${match.home.name} vs ${match.away.name}` } : null;
    }).filter(Boolean);
    return {
      path: pathName,
      title: uniqueTitle(article.title),
      description: article.description,
      h1: article.h1,
      intro: article.paragraphs,
      crumbs: crumbs({ href: "/scores/football/", label: "Football" }, { href: "/scores/football/analysis/", label: "Analysis" }, { href: pathName, label: article.h1 }),
      fixtures: eventLinks.length ? listed.filter((match) => (article.events || []).some((event) => event.eventId === match.eventId)).map(viewFromRaw) : null,
      extra: `${heading("Figures")}${factList(article.facts)}<p>First published ${esc(article.firstPublished)}. Regenerated ${esc(article.generatedOn)} from the standings and schedules fetched that day.</p>`,
      sport: "football",
      day: "today",
      faqs: [{ q: article.h1, a: article.paragraphs[0] }],
      related: linkList([...clubLinks, ...eventLinks, { href: "/scores/football/predictions/", label: "Predictions archive" }, { href: "/scores/football/analysis/", label: "All analysis" }]),
      events: [],
      rails: [
        { title: "All about the club", links: clubLinks },
        { title: "Analysis of this match", links: eventLinks },
        { title: "Read also", links: articles.filter((other) => other.slug !== article.slug).slice(0, 4).map((other) => ({ href: articlePath(other), label: other.title })) },
      ].filter((rail) => rail.links.length),
      schemas: [{
        "@type": "Article",
        headline: article.h1,
        datePublished: article.firstPublished,
        dateModified: article.generatedOn,
        description: article.description,
        author: { "@type": "Organization", name: "Harbourline" },
      }],
      kind: "article",
      lastmod: article.generatedOn,
    };
  });

  const articleIndex = {
    path: "/scores/football/analysis/",
    title: uniqueTitle("Football analysis: form, scoring trends and pre-match comparisons"),
    description: "Data-led football analysis from the latest Harbourline standings and schedules. Each piece quotes the figures it uses.",
    h1: "Football analysis",
    intro: [
      articles.length
        ? `${articles.length} pieces were generated from the standings and schedules fetched on ${today}. Each one quotes those figures and links to the clubs or matches it uses.`
        : `No analysis piece could be built on ${today} because the standings fetch did not include enough goals and games played.`,
      "These are not match reports from the ground, and they do not add quotes.",
    ],
    crumbs: crumbs({ href: "/scores/football/", label: "Football" }, { href: "/scores/football/analysis/", label: "Analysis" }),
    fixtures: null,
    extra: `<ul class="archive-list">${articlePages.map((page, index) => `<li><a href="${esc(page.path)}">${esc(articles[index].h1)}</a> <span>${esc(articles[index].description)}</span></li>`).join("")}</ul>`,
    sport: "football",
    day: "today",
    faqs: [{ q: "Where do the analysis numbers come from?", a: "From the ESPN standings and team schedules Harbourline fetches for these pages. A figure that is not in that response is not written in." }],
    related: [{ href: "/scores/football/predictions/", label: "Predictions" }, { href: "/scores/football/clubs/", label: "Clubs" }],
    events: [],
    rails: [{ title: "Read also", links: [{ href: "/scores/football/predictions/", label: "Predictions archive" }] }],
    kind: "article",
    lastmod: today,
  };

  for (const entry of footballClubs) {
    const page = pages.find((item) => item.path === clubPath(entry.meta.sportPath, entry.club.slug));
    if (!page) continue;
    const results = formByTeam.get(entry.row.teamId)?.results || [];
    const streak = currentStreak(results);
    const roster = rosters.get(entry.club.slug);
    const formation = formationByTeam.get(entry.row.teamId);
    const profile = profileFromTable(standings.get(entry.club.league) || [], entry.row.teamId, entry.row.team, formByTeam.get(entry.row.teamId)?.form || "");
    const players = playerJobs.filter((job) => job.entry.club.slug === entry.club.slug);
    const important = [...results].sort((a, b) => {
      const total = (row) => String(row.score).split("–").reduce((sum, part) => sum + (num(part) || 0), 0);
      return total(b) - total(a);
    }).slice(0, 3);
    const record = recordBits(profile);
    const streakText = streak ? `Current run on the fetched schedule, most recent first: ${streak.count} ${streak.kind === "W" ? "win" : streak.kind === "D" ? "draw" : "defeat"}${streak.count === 1 ? "" : "s"}.` : "The fetched schedule has no finished match to measure a streak.";
    const goalText = profile?.gf != null && profile?.ga != null
      ? `${profile.gf} goals for and ${profile.ga} against in the fetched table${profile.played != null ? `, ${profile.played} matches` : ""}.`
      : "Goals for and against were not both on the fetched table.";
    const formationText = formation
      ? `The latest fetched lineup with a formation listed ${entry.row.team} as ${formation.formation}${formation.opponent ? `, against ${formation.opponent}` : ""}.`
      : "No formation was posted on the match feeds fetched for this club.";
    const coachText = roster?.coach ? `The roster feed names ${roster.coach} as coach.` : "";
    page.intro = [
      ...page.intro,
      record ? `Fetched season record: ${record}. ${positionSentence(profile)}` : "No season points row was available to extend this profile.",
      "Harbourline does not add a club history beyond that fetched record.",
    ];
    page.extra = [
      `<nav class="tabs" aria-label="Club sections"><a href="#profile">Profile</a><a href="#fixtures">Fixtures</a><a href="#results">Results</a><a href="#players">Players</a></nav>`,
      `<section id="profile">${heading("Season profile")}${paragraph(record ? `${entry.row.team}: ${record}. ${positionSentence(profile)}` : "No points row was on the fetched table.")}${coachText ? paragraph(coachText) : ""}${heading("Style and formation")}${paragraph(formationText)}${heading("Current streak")}${paragraph(streakText)}${profile?.form ? paragraph(`Recent results, most recent first: ${profile.form}.`) : ""}${heading("Goals for and against")}${paragraph(goalText)}</section>`,
      `<section id="results">${heading("Results")}${results.length ? `<ul>${results.slice(0, 8).map((result) => `<li>${esc(result.result)} ${esc(result.score)} vs ${esc(result.opponent)}</li>`).join("")}</ul>` : paragraph("No finished match was on the fetched schedule.")}</section>`,
      `<section id="important">${heading("Matches with the largest combined score on the fetched schedule")}${important.length ? `<ul>${important.map((result) => `<li>${esc(result.score)} vs ${esc(result.opponent)} (${esc(result.result)})</li>`).join("")}</ul>` : paragraph("No finished score was available to rank.")}</section>`,
      `<section id="players">${heading("Players")}${players.length ? `<ul>${players.map((job) => `<li><a href="${esc(playerPath(job.athlete))}">${esc(job.athlete.name)}</a> <span>${esc(job.athlete.position || "")}</span></li>`).join("")}</ul>` : paragraph("No roster was returned for this club.")}</section>`,
    ].join("");
    page.schemas = [{ "@type": "SportsTeam", name: entry.row.team, sport: "Soccer", memberOf: { "@type": "SportsOrganization", name: entry.league.name } }];
    page.kind = "club";
    const clubArticles = articles.filter((article) => (article.clubs || []).some((club) => club.slug === entry.club.slug) || article.kind === "streak" || article.kind === "scoring" && article.leagueId === entry.club.league);
    page.rails = [
      { title: "Read also", links: clubArticles.slice(0, 4).map((article) => ({ href: articlePath(article), label: article.title })) },
      { title: "Key players", links: players.map((job) => ({ href: playerPath(job.athlete), label: job.athlete.name })) },
      { title: "Related meetings", links: listed.filter((match) => match.home.id === entry.row.teamId || match.away.id === entry.row.teamId).slice(0, 4).map((match) => ({ href: matchPath(match), label: `${match.home.name} vs ${match.away.name}` })) },
    ].filter((rail) => rail.links.length);
    addRelated(page, [
      { href: "/scores/football/clubs/", label: "All clubs" },
      { href: "/scores/football/analysis/", label: "Analysis" },
      { href: "/scores/football/predictions/", label: "Predictions" },
      ...players.map((job) => ({ href: playerPath(job.athlete), label: job.athlete.name })),
    ]);
  }

  const clubIndex = {
    path: "/scores/football/clubs/",
    title: uniqueTitle("Football club pages: form, fixtures and players"),
    description: "Club pages for the football teams Harbourline tracks, with fetched records, streaks, fixtures, and players.",
    h1: "Football clubs",
    intro: ["Each club page repeats the fetched table row, the schedule streak, and players from the roster feed. History beyond that record is not added."],
    crumbs: crumbs({ href: "/scores/football/", label: "Football" }, { href: "/scores/football/clubs/", label: "Clubs" }),
    fixtures: null,
    extra: `<ul class="archive-list">${footballClubs.map((entry) => `<li><a href="${esc(clubPath(entry.meta.sportPath, entry.club.slug))}">${esc(entry.row.team)}</a> <span>${esc(entry.league.name)}</span></li>`).join("")}</ul>`,
    sport: "football",
    day: "today",
    faqs: [],
    related: footballClubs.slice(0, 8).map((entry) => ({ href: clubPath(entry.meta.sportPath, entry.club.slug), label: entry.row.team })),
    events: [],
    rails: [{ title: "Read also", links: [{ href: "/scores/football/analysis/", label: "Analysis" }, { href: "/scores/football/predictions/", label: "Predictions" }] }],
    kind: "club",
    lastmod: today,
  };

  const playerIndex = {
    path: "/scores/football/players/",
    title: uniqueTitle("Football player stats and form"),
    description: "Player pages built from ESPN rosters and season splits for the clubs Harbourline tracks.",
    h1: "Football players",
    intro: [playerPages.length ? `${playerPages.length} players have a page from the latest roster fetch. Stats are the split that best matched the club's league.` : "No player page could be built because the roster feed did not return athletes."],
    crumbs: crumbs({ href: "/scores/football/", label: "Football" }, { href: "/scores/football/players/", label: "Players" }),
    fixtures: null,
    extra: `<ul class="archive-list">${playerPages.map((page) => `<li><a href="${esc(page.path)}">${esc(page.h1.replace(" player stats", ""))}</a></li>`).join("")}</ul>`,
    sport: "football",
    day: "today",
    faqs: [],
    related: [{ href: "/scores/football/clubs/", label: "Clubs" }],
    events: [],
    rails: [],
    kind: "player",
    lastmod: today,
  };

  const portalPages = [predictionIndex, articleIndex, clubIndex, playerIndex, ...matchPages, ...playerPages, ...predictionPages, ...articlePages];
  for (const page of portalPages) pages.push(page);

  const paths = new Map(listed.map((match) => [match.id, matchPath(match)]));
  for (const page of pages) {
    for (const fixture of page.fixtures || []) {
      if (fixture.matchId && paths.has(fixture.matchId)) {
        fixture.href = paths.get(fixture.matchId);
        fixture.url = paths.get(fixture.matchId);
      }
    }
    for (const event of page.events || []) {
      if (event.matchId && paths.has(event.matchId)) event.url = paths.get(event.matchId);
    }
  }

  for (const page of pages) {
    if (page.path === "/scores/" || page.path === "/scores/football/") {
      addRelated(page, [
        { href: "/scores/football/predictions/", label: "Predictions archive" },
        { href: "/scores/football/analysis/", label: "Analysis" },
        { href: "/scores/football/clubs/", label: "Clubs" },
        { href: "/scores/football/players/", label: "Players" },
      ]);
    }
    const metaEntry = Object.entries(leagueMeta).find(([, meta]) => page.path === `/scores/${meta.sportPath}/${meta.slug}/`);
    if (metaEntry && leagueById(metaEntry[0])?.sport === "football") {
      const [id] = metaEntry;
      addRelated(page, [
        ...footballClubs.filter((entry) => entry.club.league === id).map((entry) => ({ href: clubPath(entry.meta.sportPath, entry.club.slug), label: entry.row.team })),
        { href: "/scores/football/predictions/", label: "Predictions" },
        { href: "/scores/football/analysis/", label: "Analysis" },
      ]);
      const leagueArticles = articles.filter((article) => article.leagueId === id || (article.leagueIds || []).includes(id)).slice(0, 3);
      page.rails = [
        ...(page.rails || []),
        { title: "Read also", links: leagueArticles.map((article) => ({ href: articlePath(article), label: article.title })) },
        { title: "Matches", links: listed.filter((match) => match.leagueId === id).slice(0, 6).map((match) => ({ href: matchPath(match), label: `${match.home.name} vs ${match.away.name}` })) },
      ].filter((rail) => rail.links.length);
    }
  }

  const catalog = {
    clubs: footballClubs.map((entry) => ({
      id: entry.row.teamId,
      slug: entry.club.slug,
      name: entry.row.team,
      leagueId: entry.club.league,
      path: clubPath(entry.meta.sportPath, entry.club.slug),
    })),
    players: playerJobs.map((job) => ({
      id: job.athlete.id,
      name: job.athlete.name,
      club: job.entry.row.team,
      clubId: job.entry.row.teamId,
      path: playerPath(job.athlete),
    })),
    matches: listed.filter((match) => leagueMeta[match.leagueId]).map((match) => ({
      eventId: match.eventId,
      leagueId: match.leagueId,
      label: `${match.home.name} vs ${match.away.name}`,
      path: matchPath(match),
    })),
    leagues: Object.entries(leagueMeta).filter(([, meta]) => meta.sportPath === "football").map(([id, meta]) => ({
      id,
      name: leagueById(id)?.name || meta.h1,
      path: leaguePath(id),
    })),
    articles: articles.map((article) => ({
      slug: article.slug,
      title: article.title,
      path: articlePath(article),
      eventIds: (article.events || []).map((event) => event.eventId),
      clubSlugs: (article.clubs || []).map((club) => club.slug),
    })),
    predictions: predictions.map((item) => ({
      eventId: item.eventId,
      leagueId: item.leagueId,
      label: `${item.home} vs ${item.away}`,
      path: predictionPath(item),
    })),
  };
  await writeJson(path.join(ROOT, "scores/catalog.json"), catalog);
  console.log(`Portal: ${matchPages.length} matches, ${playerPages.length} players, ${predictions.length} predictions, ${articles.length} articles`);
}
