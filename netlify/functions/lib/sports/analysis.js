const { score, MINUTE } = require("./model");

const METRICS = ["shots", "shots_on_target", "fouls", "total_passes", "pass_accuracy", "saves", "yellow_cards"];
const MATCHED_STATES = new Set(["scheduled", "live", "halftime", "finished"]);

function validCalendarDay(date) {
  const day = typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) ? Date.parse(date) : NaN;
  return Number.isFinite(day) && new Date(day).toISOString().slice(0, 10) === date;
}

function normalizeFootballStats(payload, fixtureId) {
  if (payload?.success !== true || String(payload.fixture_id) !== fixtureId) throw new Error("invalid_schema");
  if (payload.available === false) return [];
  if (payload.available !== true || !payload.data?.home || !payload.data?.away) throw new Error("invalid_schema");
  return METRICS.flatMap((key) => {
    const values = [payload.data.home[key], payload.data.away[key]].map((value) =>
      key === "pass_accuracy" && Number.isFinite(value) && value >= 0 && value <= 100 ? value : score(value));
    return values.every((value) => value !== null && (key !== "pass_accuracy" || value <= 100)) ? [{ key, values }] : [];
  });
}

function normalizeHeadToHead(payload, teamIds) {
  const pair = [String(payload?.team1), String(payload?.team2)].sort();
  if (payload?.success !== true || pair[0] !== teamIds[0] || pair[1] !== teamIds[1] || !Array.isArray(payload.data)) {
    throw new Error("invalid_schema");
  }
  const seen = new Set();
  return payload.data.flatMap((match) => {
    const sides = [String(match?.home_id), String(match?.away_id)];
    const homeIndex = sides.indexOf(teamIds[0]);
    const scores = [score(match?.home_score), score(match?.away_score)];
    const date = match?.date;
    if (!match?.id || seen.has(match.id) || !["FT", "AET", "PENS"].includes(match.status) || homeIndex === -1
      || sides[1 - homeIndex] !== teamIds[1] || !validCalendarDay(date)
      || scores.some((value) => value === null)) return [];
    seen.add(match.id);
    return [{ date, scores: homeIndex === 0 ? scores : scores.reverse() }];
  }).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
}

function normalizeFootballForm(payload, leagueId) {
  if (payload?.success !== true || String(payload.league?.id) !== String(leagueId) || !Array.isArray(payload.data)) {
    throw new Error("invalid_schema");
  }
  return payload.data.flatMap((entry) => {
    const id = String(entry?.team?.id);
    if (!/^\d{1,16}$/.test(id) || !Array.isArray(entry.form)) return [];
    const matches = entry.form.filter((match) => ["W", "D", "L"].includes(match?.result) && validCalendarDay(match.date))
      .map(({ date, result }) => ({ date, result })).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
    return matches.length ? [{ id, matches }] : [];
  });
}

function footballAnalysisJobs(matched, now) {
  const { candidate, order } = matched;
  if (!MATCHED_STATES.has(candidate.status) || now - candidate.time > 6 * 60 * MINUTE || order.length !== 2) return [];
  const participants = order.map((index) => candidate.participants[index]);
  const ids = participants.map((team) => team.id);
  if (!/^\d{1,16}$/.test(candidate.id) || !ids.every((id) => /^\d{1,16}$/.test(id)) || ids[0] === ids[1]
    || !participants.some((team) => team.side === "home") || !participants.some((team) => team.side === "away")) return [];
  const teamIds = [...ids].sort();
  const jobs = [{ type: "history", key: "h2h:" + teamIds.join("/"), teamIds, ttl: 24 * 60 * MINUTE }];
  if (candidate.status !== "scheduled") {
    jobs.unshift({ type: "stats", key: "stats:" + candidate.id, fixtureId: candidate.id,
      ttl: candidate.status === "finished" ? 8 * MINUTE : 10 * MINUTE });
  }
  if (Number.isSafeInteger(candidate.leagueId) && candidate.leagueId > 0) {
    jobs.push({ type: "form", key: "form:" + candidate.leagueId, leagueId: candidate.leagueId, ttl: 4 * 60 * MINUTE });
  }
  return jobs.map((job) => ({ ...job, provider: "sportapi", scope: job.type }));
}

function assembleFootballAnalysis(matched, now, records) {
  const first = matched.candidate.participants[matched.order[0]];
  const cutoff = new Date(matched.candidate.time).toISOString().slice(0, 10);
  const analysis = { provider: "sportapi" };
  for (const job of footballAnalysisJobs(matched, now)) {
    const record = records.get(job.key);
    if (!record?.value?.length) continue;
    if (job.type === "stats") {
      analysis.stats = record.value.map(({ key, values }) => ({ key, values: first.side === "home" ? values : [...values].reverse() }));
      analysis.statsAt = record.updatedAt;
    } else if (job.type === "history") {
      analysis.history = record.value.filter(({ date }) => date < cutoff).slice(0, 5)
        .map(({ date, scores }) => ({ date, scores: first.id === job.teamIds[0] ? scores : [...scores].reverse() }));
    } else {
      const form = matched.order.map((index) => record.value.find(({ id }) => id === matched.candidate.participants[index].id)
        ?.matches.filter(({ date }) => date < cutoff).slice(0, 5).reverse().map(({ result }) => result) || []);
      if (form.some((results) => results.length)) analysis.form = form;
    }
  }
  return analysis.stats?.length || analysis.history?.length || analysis.form?.length ? analysis : undefined;
}

module.exports = { normalizeFootballStats, normalizeHeadToHead, normalizeFootballForm, footballAnalysisJobs, assembleFootballAnalysis };
