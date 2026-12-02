export function ordinal(rank) {
  const value = Number(rank);
  if (!Number.isFinite(value)) return String(rank || "");
  const mod = value % 100;
  const suffix = mod >= 11 && mod <= 13 ? "th" : (["th", "st", "nd", "rd"][value % 10] || "th");
  return `${value}${suffix}`;
}

export function num(value) {
  if (value == null || value === "") return null;
  const parsed = Number(String(value).replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
}

export function teamResults(events, teamId) {
  const wanted = String(teamId || "");
  const rows = [];
  for (const event of events || []) {
    if (!event?.home || !event?.away) continue;
    if (event.state !== "post" && event.bucket !== "finished") continue;
    const homeId = String(event.home.id || "");
    const awayId = String(event.away.id || "");
    if (homeId !== wanted && awayId !== wanted) continue;
    const homeScore = num(event.home.score);
    const awayScore = num(event.away.score);
    if (homeScore == null || awayScore == null) continue;
    let result = "D";
    if (homeScore > awayScore) result = homeId === wanted ? "W" : "L";
    else if (awayScore > homeScore) result = awayId === wanted ? "W" : "L";
    rows.push({
      result,
      start: event.start || "",
      opponent: homeId === wanted ? event.away.name : event.home.name,
      score: `${event.home.score}–${event.away.score}`,
      eventId: String(event.id || event.eventId || ""),
      home: event.home.name,
      away: event.away.name,
    });
  }
  rows.sort((a, b) => (a.start < b.start ? 1 : a.start > b.start ? -1 : 0));
  return rows;
}

/** Most recent first. Only W, D, and L are kept. */
export function formString(results, limit = 5) {
  return (results || []).slice(0, limit).map((row) => row.result).filter((mark) => mark === "W" || mark === "D" || mark === "L").join("");
}

export function currentStreak(results) {
  if (!results?.length) return null;
  const kind = results[0].result;
  let count = 0;
  for (const row of results) {
    if (row.result !== kind) break;
    count += 1;
  }
  return { kind, count };
}

export function findTableRow(tables, teamId, teamName) {
  const id = String(teamId || "");
  const name = String(teamName || "").toLowerCase();
  for (const table of tables || []) {
    for (const row of table.rows || []) {
      if (id && row.teamId === id) return { table, row };
      if (name && String(row.team || "").toLowerCase() === name) return { table, row };
    }
  }
  return null;
}
