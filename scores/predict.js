import { formString, num } from "./form.js";

export const MODEL_ID = "form-table-v1";
const HOME_ADJUSTMENT = 0.25;
const EDGE = 0.35;

const CALL = { H: "home win", D: "draw", A: "away win" };

export function resultCode(homeScore, awayScore) {
  const home = num(homeScore);
  const away = num(awayScore);
  if (home == null || away == null) return null;
  if (home > away) return "H";
  if (home < away) return "A";
  return "D";
}

export function formPoints(form) {
  let points = 0;
  let played = 0;
  for (const mark of String(form || "")) {
    if (mark === "W") {
      points += 3;
      played += 1;
    } else if (mark === "D") {
      points += 1;
      played += 1;
    } else if (mark === "L") played += 1;
  }
  return { points, played, perGame: played ? points / played : null };
}

function strength(side) {
  const played = num(side?.played);
  const points = num(side?.points);
  if (played == null || played <= 0 || points == null) return null;
  const season = points / played;
  const recent = formPoints(side.form || "");
  const recentPerGame = recent.perGame == null ? season : recent.perGame;
  const goalsFor = num(side.gf);
  const goalsAgainst = num(side.ga);
  const goalDiffPerGame = goalsFor == null || goalsAgainst == null ? 0 : (goalsFor - goalsAgainst) / played;
  return season * 0.6 + recentPerGame * 0.4 + goalDiffPerGame * 0.15;
}

function round2(value) {
  return Math.round(value * 100) / 100;
}

function sideSentence(side, value) {
  const goalsFor = num(side.gf);
  const goalsAgainst = num(side.ga);
  const goals = goalsFor == null || goalsAgainst == null
    ? "Goals for and against were not both on the table, so goal difference per game was treated as 0."
    : `${goalsFor} goals for and ${goalsAgainst} against.`;
  const form = side.form
    ? `Recent form, most recent first: ${side.form}.`
    : "No separate recent-form string was available, so season points per game was used for the form part of the blend as well.";
  return `${side.name}: ${side.points} points from ${side.played} matches. ${goals} ${form} Strength ${round2(value)}.`;
}

/**
 * A pre-match call. Returns null when kick-off is not still in the future,
 * or when the table does not have points and games played for both sides.
 */
export function predictOutcome(input, nowIso) {
  const start = Date.parse(input?.start);
  const now = Date.parse(nowIso);
  if (!Number.isFinite(start) || !Number.isFinite(now) || start <= now) return null;
  if (!input?.eventId || !input?.leagueId || !input?.home?.name || !input?.away?.name) return null;
  const homeStrength = strength(input.home);
  const awayStrength = strength(input.away);
  if (homeStrength == null || awayStrength == null) return null;
  const edge = round2(homeStrength - awayStrength + HOME_ADJUSTMENT);
  let pick = "D";
  if (edge >= EDGE) pick = "H";
  else if (edge <= -EDGE) pick = "A";
  const call = pick === "H" ? `a home win for ${input.home.name}` : pick === "A" ? `an away win for ${input.away.name}` : "a draw";
  return {
    id: `${input.leagueId}:${input.eventId}`,
    eventId: String(input.eventId),
    leagueId: input.leagueId,
    start: new Date(start).toISOString(),
    createdAt: new Date(now).toISOString(),
    model: MODEL_ID,
    home: input.home.name,
    away: input.away.name,
    homeId: input.home.id ? String(input.home.id) : "",
    awayId: input.away.id ? String(input.away.id) : "",
    venue: input.venue || "",
    pick,
    edge,
    homeStrength: round2(homeStrength),
    awayStrength: round2(awayStrength),
    homeForm: formString(input.home.formResults || [], 5) || input.home.form || "",
    awayForm: formString(input.away.formResults || [], 5) || input.away.form || "",
    homePoints: num(input.home.points),
    homePlayed: num(input.home.played),
    awayPoints: num(input.away.points),
    awayPlayed: num(input.away.played),
    explanation: `Model ${MODEL_ID} calls ${call}. ${sideSentence(input.home, homeStrength)} ${sideSentence(input.away, awayStrength)} Edge after a fixed +${HOME_ADJUSTMENT} home adjustment is ${edge}. A home win needs an edge of at least ${EDGE}, an away win needs ${-EDGE} or lower, and the band in between is a draw call.`,
    actual: null,
    hit: null,
    settledAt: null,
    review: null,
  };
}

/**
 * Fill the result only when the stored call was written before kick-off
 * and a full-time score is now known. The pick and explanation stay as stored.
 */
export function settlePrediction(prediction, result, nowIso) {
  if (!prediction || prediction.hit === true || prediction.hit === false) return prediction;
  const created = Date.parse(prediction.createdAt);
  const start = Date.parse(prediction.start);
  if (!Number.isFinite(created) || !Number.isFinite(start) || created >= start) return prediction;
  const finished = result?.bucket === "finished" || result?.state === "post";
  if (!finished) return prediction;
  const code = resultCode(result.homeScore, result.awayScore);
  if (!code) return prediction;
  const hit = code === prediction.pick;
  const score = `${result.homeScore}–${result.awayScore}`;
  const review = hit
    ? `What matched: the pre-match call was a ${CALL[prediction.pick]}, and the match finished ${score}, a ${CALL[code]}. Where it was wrong: nothing in the outcome call. Why: ${MODEL_ID} compared season points per game, the form string stored with the call, goal difference per game, and a fixed +${HOME_ADJUSTMENT} home adjustment. The result was not used to write the call.`
    : `What matched: the scoreline is ${score}, which is a ${CALL[code]}. Where it was wrong: the pre-match call was a ${CALL[prediction.pick]}, and that outcome did not happen. Why: ${MODEL_ID} only compared the pre-match table and form numbers stored with the call, plus a fixed +${HOME_ADJUSTMENT} home adjustment. It is not rewritten after the result.`;
  return {
    ...prediction,
    actual: { home: String(result.homeScore), away: String(result.awayScore), code },
    hit,
    settledAt: new Date(Date.parse(nowIso) || Date.now()).toISOString(),
    review,
  };
}

export function hitRate(items) {
  const settled = (items || []).filter((item) => item.hit === true || item.hit === false);
  const hits = settled.filter((item) => item.hit === true).length;
  return {
    settled: settled.length,
    hits,
    rate: settled.length ? hits / settled.length : null,
  };
}

export function syncPredictions(existing, candidates, resultsById, nowIso) {
  const byId = new Map();
  for (const item of existing || []) {
    if (item?.id) byId.set(item.id, item);
  }
  for (const [id, result] of resultsById || []) {
    if (!byId.has(id)) continue;
    byId.set(id, settlePrediction(byId.get(id), result, nowIso));
  }
  for (const candidate of candidates || []) {
    const id = `${candidate.leagueId}:${candidate.eventId}`;
    if (byId.has(id)) continue;
    const made = predictOutcome(candidate, nowIso);
    if (made) byId.set(made.id, made);
  }
  return [...byId.values()].sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
}
