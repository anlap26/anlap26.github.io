import { currentStreak, num, ordinal } from "./form.js";

function rowsOf(table) {
  const rows = [];
  for (const row of table?.rows || []) {
    const played = num(row.stats?.gamesPlayed);
    const goalsFor = num(row.stats?.pointsFor);
    const goalsAgainst = num(row.stats?.pointsAgainst);
    const points = num(row.stats?.points);
    if (played == null || goalsFor == null || goalsAgainst == null || points == null) continue;
    rows.push({
      team: row.team,
      teamId: row.teamId || "",
      rank: String(row.rank || ""),
      played,
      gf: goalsFor,
      ga: goalsAgainst,
      points,
      wins: num(row.stats?.wins),
      draws: num(row.stats?.ties),
      losses: num(row.stats?.losses),
    });
  }
  return rows;
}

function oneDecimal(value) {
  return (Math.round(value * 10) / 10).toFixed(1);
}

function twoDecimals(value) {
  return (Math.round(value * 100) / 100).toFixed(2);
}

export function scoringArticle(league) {
  const rows = rowsOf(league?.table);
  if (rows.length < 4) return null;
  const goals = rows.reduce((sum, row) => sum + row.gf, 0);
  const playedSlots = rows.reduce((sum, row) => sum + row.played, 0);
  if (playedSlots <= 0 || goals < 0) return null;
  const matches = playedSlots / 2;
  const perMatch = goals / matches;
  const mostGoals = [...rows].sort((a, b) => b.gf - a.gf || a.team.localeCompare(b.team))[0];
  const fewestAgainst = [...rows].sort((a, b) => a.ga - b.ga || a.team.localeCompare(b.team))[0];
  const facts = [
    { label: "League", value: league.name },
    { label: "Clubs with a full goals row", value: String(rows.length) },
    { label: "Goals for, added across those clubs", value: String(goals) },
    { label: "Matches, counting each fixture once", value: oneDecimal(matches) },
    { label: "Goals per match", value: twoDecimals(perMatch) },
    { label: "Most goals for", value: `${mostGoals.team} ${mostGoals.gf}` },
    { label: "Fewest goals against", value: `${fewestAgainst.team} ${fewestAgainst.ga}` },
  ];
  return {
    slug: `${league.id}-scoring`,
    title: `${league.name} scoring trends: goals for and against`,
    description: `${league.name} goals for and against from the latest standings fetch: ${goals} goals across ${oneDecimal(matches)} matches.`,
    h1: `${league.name} scoring from the table`,
    kind: "scoring",
    leagueId: league.id,
    facts,
    paragraphs: [
      `This piece uses the ${league.name} table from the latest Harbourline fetch. ${rows.length} clubs on that table have games played, goals for, goals against, and points filled in.`,
      `Added together, those clubs have ${goals} goals for. Each match is counted in two clubs' games-played figures, so halving the combined games played gives ${oneDecimal(matches)} matches and ${twoDecimals(perMatch)} goals per match.`,
      `${mostGoals.team} have the most goals for on that table, ${mostGoals.gf}. ${fewestAgainst.team} have the fewest goals against, ${fewestAgainst.ga}.`,
      "These are the standings values at fetch time. They are not a forecast.",
    ],
    clubs: [],
    events: [],
    metrics: { goals, perMatch, matches, rows },
  };
}

export function compareScoring(articles) {
  const ready = (articles || []).filter((article) => article?.metrics && article.kind === "scoring");
  if (ready.length < 2) return null;
  const ranked = [...ready].sort((a, b) => b.metrics.perMatch - a.metrics.perMatch || a.title.localeCompare(b.title));
  const lines = ranked.map((article) => {
    const name = article.facts.find((fact) => fact.label === "League").value;
    const perMatch = article.facts.find((fact) => fact.label === "Goals per match").value;
    const goals = article.facts.find((fact) => fact.label === "Goals for, added across those clubs").value;
    return `${name} ${perMatch} goals per match from ${goals} goals`;
  });
  const leader = ranked[0];
  const leaderName = leader.facts.find((fact) => fact.label === "League").value;
  const leaderRate = leader.facts.find((fact) => fact.label === "Goals per match").value;
  return {
    slug: "where-the-goals-are",
    title: "Where the goals are: league scoring compared",
    description: `Goals per match compared across ${ranked.length} league tables from the same fetch. ${leaderName} is highest at ${leaderRate}.`,
    h1: "Which fetched league table has the most goals per match",
    kind: "compare",
    facts: ranked.flatMap((article) => {
      const name = article.facts.find((fact) => fact.label === "League").value;
      return [
        { label: `${name} goals per match`, value: article.facts.find((fact) => fact.label === "Goals per match").value },
        { label: `${name} goals`, value: article.facts.find((fact) => fact.label === "Goals for, added across those clubs").value },
      ];
    }),
    paragraphs: [
      `The same goals-per-match sum was applied to ${ranked.length} league tables in this fetch. Each match is counted once.`,
      `${leaderName} is the highest of this set, at ${leaderRate} goals per match.`,
      lines.join(". ") + ".",
      "A league is missing from this list when its table did not include goals for, goals against, and games played.",
    ],
    clubs: [],
    events: [],
    leagueIds: ranked.map((article) => article.leagueId),
  };
}

export function gapArticle(leagues) {
  const races = [];
  for (const league of leagues || []) {
    const rows = rowsOf(league.table).sort((a, b) => Number(a.rank) - Number(b.rank) || b.points - a.points);
    if (rows.length < 2) continue;
    const gap = rows[0].points - rows[1].points;
    races.push({ league, first: rows[0], second: rows[1], gap });
  }
  if (!races.length) return null;
  races.sort((a, b) => a.gap - b.gap || a.league.name.localeCompare(b.league.name));
  races.splice(8);
  const tightest = races[0];
  const facts = races.flatMap((race) => [
    { label: `${race.league.name} first`, value: `${race.first.team} ${race.first.points}` },
    { label: `${race.league.name} second`, value: `${race.second.team} ${race.second.points}` },
    { label: `${race.league.name} gap`, value: String(race.gap) },
  ]);
  return {
    slug: "tightest-top-of-the-table",
    title: "Tightest top of the table from the fetched standings",
    description: `${tightest.league.name} has the smallest points gap in this fetch: ${tightest.first.team} lead ${tightest.second.team} by ${tightest.gap}.`,
    h1: "Smallest points gap at the top of the fetched tables",
    kind: "gap",
    facts,
    paragraphs: [
      `For each league table that has points, this piece subtracts second place from first place, then keeps the ${races.length} smallest gap${races.length === 1 ? "" : "s"}. The rank column on the table decides who is first and second.`,
      `The smallest gap in this fetch is ${tightest.gap} point${tightest.gap === 1 ? "" : "s"}, in the ${tightest.league.name}: ${tightest.first.team} on ${tightest.first.points}, ${tightest.second.team} on ${tightest.second.points}.`,
      races.map((race) => `${race.league.name}: ${race.first.team} ${race.first.points}, ${race.second.team} ${race.second.points}, gap ${race.gap}`).join(". ") + ".",
      "The gap is points already won. It is not games in hand, and it is not a title prediction.",
    ],
    clubs: [],
    events: [],
  };
}

const STREAK_WORD = { W: "wins", D: "draws", L: "defeats" };

export function streakArticle(clubs) {
  const lines = [];
  for (const club of clubs || []) {
    const streak = currentStreak(club.results || []);
    if (!streak) continue;
    lines.push({ ...club, streak });
  }
  if (!lines.length) return null;
  lines.sort((a, b) => b.streak.count - a.streak.count || a.name.localeCompare(b.name));
  const longest = lines[0];
  return {
    slug: "club-streaks",
    title: "Club streaks from the fetched schedules",
    description: `${longest.name} have the longest current run in the fetched schedules: ${longest.streak.count} ${STREAK_WORD[longest.streak.kind]}.`,
    h1: "Current streaks on the fetched club schedules",
    kind: "streak",
    facts: lines.map((club) => ({
      label: club.name,
      value: `${club.streak.count} ${STREAK_WORD[club.streak.kind]}`,
    })),
    paragraphs: [
      "A streak is the run of the same result at the top of a club's fetched schedule, most recent match first. A win is the club scoring more than the opponent, a defeat is the reverse, and a draw is an equal score. Only matches the schedule marks as finished are counted.",
      `The longest current run in this set is ${longest.name}, ${longest.streak.count} ${STREAK_WORD[longest.streak.kind]}.`,
      lines.map((club) => `${club.name}: ${club.streak.count} ${STREAK_WORD[club.streak.kind]}`).join(". ") + ".",
      "Clubs with no finished match on the fetched schedule are left out.",
    ],
    clubs: lines.map((club) => ({ slug: club.slug, name: club.name })),
    events: [],
  };
}

export function previewArticle(preview) {
  const home = preview?.homeRow;
  const away = preview?.awayRow;
  if (!preview?.home || !preview?.away || !home || !away) return null;
  if (home.points == null || away.points == null || home.played == null || away.played == null) return null;
  const facts = [
    { label: "Match", value: `${preview.home} vs ${preview.away}` },
    { label: "Competition", value: preview.leagueName },
    { label: "Date", value: preview.dateLabel },
    { label: "Kick-off", value: `${preview.timeLabel} Europe/Nicosia` },
    { label: `${preview.home} position`, value: String(home.rank) },
    { label: `${preview.home} points`, value: String(home.points) },
    { label: `${preview.home} played`, value: String(home.played) },
    { label: `${preview.home} goals for`, value: String(home.gf) },
    { label: `${preview.home} goals against`, value: String(home.ga) },
    { label: `${preview.away} position`, value: String(away.rank) },
    { label: `${preview.away} points`, value: String(away.points) },
    { label: `${preview.away} played`, value: String(away.played) },
    { label: `${preview.away} goals for`, value: String(away.gf) },
    { label: `${preview.away} goals against`, value: String(away.ga) },
  ];
  if (preview.venue) facts.push({ label: "Stadium", value: preview.venue });
  if (preview.homeForm) facts.push({ label: `${preview.home} form`, value: preview.homeForm });
  if (preview.awayForm) facts.push({ label: `${preview.away} form`, value: preview.awayForm });
  const paragraphs = [
    `${preview.home} against ${preview.away} is on the ${preview.leagueName} scoreboard for ${preview.dateLabel} at ${preview.timeLabel} Europe/Nicosia${preview.venue ? `, at ${preview.venue}` : ""}.`,
    `${preview.home} are ${ordinal(home.rank)} in the fetched table, with ${home.points} points from ${home.played} matches, ${home.gf} goals for and ${home.ga} against.`,
    `${preview.away} are ${ordinal(away.rank)}, with ${away.points} points from ${away.played} matches, ${away.gf} goals for and ${away.ga} against.`,
  ];
  if (preview.homeForm) paragraphs.push(`Fetched recent results for ${preview.home}, most recent first: ${preview.homeForm}.`);
  if (preview.awayForm) paragraphs.push(`Fetched recent results for ${preview.away}, most recent first: ${preview.awayForm}.`);
  paragraphs.push("This comparison repeats the table and the results already fetched. It does not pick a score. The prediction archive, when it has a call for this fixture, is a separate page.");
  const slugTeams = `${preview.homeSlug || "home"}-${preview.awaySlug || "away"}`;
  return {
    slug: `preview-${slugTeams}-${preview.eventId}`,
    title: `${preview.home} vs ${preview.away} pre-match comparison`,
    description: `${preview.home} (${home.points} points) against ${preview.away} (${away.points} points) in the ${preview.leagueName}, from the fetched table.`,
    h1: `${preview.home} vs ${preview.away}: the table before kick-off`,
    kind: "preview",
    facts,
    paragraphs,
    clubs: [
      preview.homeSlug ? { slug: preview.homeSlug, name: preview.home } : null,
      preview.awaySlug ? { slug: preview.awaySlug, name: preview.away } : null,
    ].filter(Boolean),
    events: [{ eventId: String(preview.eventId), leagueId: preview.leagueId, label: `${preview.home} vs ${preview.away}` }],
  };
}

export function buildArticles(input) {
  const scoring = [];
  for (const league of input?.leagues || []) {
    const article = scoringArticle(league);
    if (article) scoring.push(article);
  }
  const chosenScoring = scoring.slice(0, 6);
  const extras = [compareScoring(chosenScoring), gapArticle(input?.leagues || []), streakArticle(input?.streaks || [])].filter(Boolean);
  const room = Math.max(0, 12 - chosenScoring.length - extras.length);
  const previews = [];
  for (const preview of input?.previews || []) {
    if (previews.length >= room) break;
    const article = previewArticle(preview);
    if (article) previews.push(article);
  }
  return [...chosenScoring, ...extras, ...previews].slice(0, 12);
}
