import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { buildArticles, scoringArticle } from "../scores/articles.js";
import { parseAthleteOverview, parseRoster } from "../scores/detail.js";
import { currentStreak, formString, teamResults } from "../scores/form.js";
import { MONETISATION } from "../scores/monetisation.js";
import { hitRate, predictOutcome, settlePrediction, syncPredictions } from "../scores/predict.js";
import { bookmakerSlot, renderDocument } from "../scripts/seo-render.mjs";

const future = "2026-12-03T20:00:00.000Z";
const now = "2026-12-02T12:00:00.000Z";

function side(name, extra = {}) {
  return { id: "1", name, points: 20, played: 10, gf: 18, ga: 8, form: "WWDLW", ...extra };
}

test("a prediction is refused once kick-off has passed", () => {
  const late = predictOutcome({
    eventId: "9",
    leagueId: "epl",
    start: "2026-12-02T11:00:00.000Z",
    home: side("Arsenal", { id: "359" }),
    away: side("Chelsea", { id: "363", points: 10, gf: 9, ga: 14, form: "LLDLL" }),
  }, now);
  assert.equal(late, null);
});

test("a future fixture gets one explained call and settlement does not rewrite it", () => {
  const made = predictOutcome({
    eventId: "55",
    leagueId: "epl",
    start: future,
    venue: "Emirates",
    home: side("Arsenal", { id: "359" }),
    away: side("Chelsea", { id: "363", points: 10, gf: 9, ga: 14, form: "LLDLL" }),
  }, now);
  assert.ok(made);
  assert.equal(made.pick, "H");
  assert.match(made.explanation, /20 points from 10/);
  assert.match(made.explanation, /form-table-v1/);
  const settled = settlePrediction(made, { bucket: "finished", homeScore: 1, awayScore: 1 }, "2026-12-03T22:00:00.000Z");
  assert.equal(settled.hit, false);
  assert.equal(settled.pick, made.pick);
  assert.equal(settled.explanation, made.explanation);
  assert.equal(settled.createdAt, made.createdAt);
  assert.match(settled.review, /Where it was wrong/);
  const refused = settlePrediction({ ...made, createdAt: future }, { bucket: "finished", homeScore: 2, awayScore: 0 }, future);
  assert.equal(refused.hit, null);
});

test("sync does not invent a call for a match that already finished", () => {
  const items = syncPredictions([], [{
    eventId: "8",
    leagueId: "epl",
    start: "2026-12-01T15:00:00.000Z",
    home: side("Arsenal"),
    away: side("Chelsea", { points: 10 }),
  }], new Map(), now);
  assert.equal(items.length, 0);
  const stored = predictOutcome({
    eventId: "55",
    leagueId: "epl",
    start: future,
    home: side("Arsenal", { id: "359" }),
    away: side("Chelsea", { id: "363", points: 10, gf: 9, ga: 14, form: "LLDLL" }),
  }, "2026-12-02T08:00:00.000Z");
  const live = syncPredictions([stored], [], new Map([["epl:55", { bucket: "finished", homeScore: 2, awayScore: 0 }]]), "2026-12-03T22:00:00.000Z");
  assert.equal(live.length, 1);
  assert.equal(live[0].hit, true);
  assert.equal(live[0].explanation, stored.explanation);
  assert.equal(hitRate(live).hits, 1);
});

test("scoring copy only repeats the table totals", () => {
  const article = scoringArticle({
    id: "epl",
    name: "Premier League",
    table: {
      rows: [
        { team: "Arsenal", teamId: "359", rank: "1", stats: { gamesPlayed: "10", pointsFor: "20", pointsAgainst: "8", points: "24" } },
        { team: "Chelsea", teamId: "363", rank: "2", stats: { gamesPlayed: "10", pointsFor: "12", pointsAgainst: "10", points: "16" } },
        { team: "Everton", teamId: "368", rank: "3", stats: { gamesPlayed: "10", pointsFor: "9", pointsAgainst: "11", points: "12" } },
        { team: "Fulham", teamId: "370", rank: "4", stats: { gamesPlayed: "10", pointsFor: "8", pointsAgainst: "14", points: "8" } },
      ],
    },
  });
  assert.ok(article);
  assert.match(article.paragraphs.join(" "), /49/);
  assert.equal(article.facts.find((fact) => fact.label === "Goals for, added across those clubs").value, "49");
  assert.doesNotMatch(article.paragraphs.join(" "), /title|champion|quote/i);
});

test("article set stays inside the fetched leagues, streaks, and previews", () => {
  const table = {
    rows: [1, 2, 3, 4].map((rank) => ({
      team: `Club ${rank}`,
      teamId: String(rank),
      rank: String(rank),
      stats: { gamesPlayed: "8", pointsFor: String(20 - rank), pointsAgainst: String(8 + rank), points: String(24 - rank * 3) },
    })),
  };
  const articles = buildArticles({
    leagues: [
      { id: "epl", name: "Premier League", table },
      { id: "laliga", name: "La Liga", table },
    ],
    streaks: [{ name: "Arsenal", slug: "arsenal", results: [{ result: "W" }, { result: "W" }, { result: "L" }] }],
    previews: [{
      home: "Arsenal",
      away: "Chelsea",
      homeSlug: "arsenal",
      awaySlug: "chelsea",
      homeRow: { rank: "1", points: 24, played: 8, gf: 19, ga: 9 },
      awayRow: { rank: "4", points: 12, played: 8, gf: 10, ga: 12 },
      dateLabel: "Wed 03 Dec",
      timeLabel: "22:00",
      venue: "Emirates",
      leagueName: "Premier League",
      leagueId: "epl",
      eventId: "55",
      homeForm: "WW",
      awayForm: "LD",
    }],
  });
  assert.ok(articles.length >= 4);
  assert.ok(articles.length <= 12);
  assert.equal(currentStreak([{ result: "W" }, { result: "W" }, { result: "L" }]).count, 2);
  assert.equal(formString(teamResults([
    { state: "post", start: "2026-12-01T15:00:00Z", home: { id: "359", name: "Arsenal", score: "2" }, away: { id: "363", name: "Chelsea", score: "0" } },
  ], "359")), "W");
});

test("roster and player splits keep only returned fields", () => {
  const roster = parseRoster({
    athletes: [{ id: 10, displayName: "Ada Forward", position: { displayName: "Forward", abbreviation: "F" }, jersey: "9", age: 24, citizenship: "Spain" }],
  });
  assert.equal(roster[0].name, "Ada Forward");
  assert.equal(roster[0].age, 24);
  const overview = parseAthleteOverview({
    statistics: { names: ["totalGoals"], displayNames: ["Total Goals"], splits: [{ displayName: "Premier League", stats: ["4"] }] },
    gameLog: { statistics: [{ names: ["appearances"], displayNames: ["Appearances"], events: [{ eventId: "1", stats: ["Started"] }] }], events: { 1: { gameDate: "2026-11-01T15:00:00Z", atVs: "vs", score: "2-1", gameResult: "W", opponent: { displayName: "Chelsea" } } } },
  });
  assert.equal(overview.splits[0].stats[0].value, "4");
  assert.equal(overview.recent[0].opponent, "Chelsea");
  assert.equal(overview.recent[0].result, "W");
});

test("partner slots are in the template and hidden until configured", () => {
  assert.equal(MONETISATION.ads.enabled, false);
  assert.equal(MONETISATION.bookmaker.enabled, false);
  const slot = bookmakerSlot();
  assert.match(slot, /BOOKMAKER_PARTNER_SLOT/);
  assert.match(slot, /hidden/);
  assert.match(slot, /18\+/);
  assert.doesNotMatch(slot, /href="http/);
  const html = renderDocument({
    path: "/scores/football/predictions/",
    title: "Predictions",
    description: "Archive",
    h1: "Predictions",
    intro: ["Started."],
    crumbs: [{ href: "/scores/", label: "Scores" }],
    fixtures: null,
    kind: "prediction",
    faqs: [],
    related: [],
    events: [],
    fetchedAt: "Wed 02 Dec",
  });
  assert.match(html, /AD_SLOT/);
  assert.match(html, /BOOKMAKER_PARTNER_SLOT/);
  assert.match(html, /BreadcrumbList/);
  assert.equal(html.match(/<h1/g).length, 1);
  assert.match(html, /id="search"/);
  assert.match(html, /id="tz-select"/);
  assert.match(html, /id="day-calendar"/);
  assert.doesNotMatch(html, /window\.open|popup/);
});

test("the Search Console file is still the verification token", () => {
  const text = readFileSync(new URL("../scores/google62249645dc64d12b.html", import.meta.url), "utf8");
  assert.match(text, /google-site-verification/);
});
