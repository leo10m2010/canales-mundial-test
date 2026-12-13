const { compatible, fold, identity, sameTeam, sportKey } = require("../../../../team-identity");
const { list, str } = require("./agenda");

const SESSION_SPORTS = new Set(["f1", "motogp"]);
const INDIVIDUAL_SPORTS = new Set(["tennis", "mma", "boxing"]);
const STATUSES = new Set(["scheduled", "live", "halftime", "finished", "suspended", "postponed", "canceled"]);
const MINUTE = 60_000;

function score(value) {
  if (value && typeof value === "object") value = value.value ?? value.displayValue;
  if (typeof value !== "number" && !/^\d{1,4}$/.test(String(value))) return null;
  const number = Number(value);
  return Number.isInteger(number) && number >= 0 && number < 10000 ? number : null;
}

function participant(value, sport) {
  if (!str(value?.name)) return null;
  return {
    id: str(value.id), name: str(value.name), aliases: list(value.aliases).map(str).filter(Boolean).slice(0, 8),
    abbreviation: str(value.abbreviation), kind: str(value.kind) || (INDIVIDUAL_SPORTS.has(sport) ? "athlete" : "team"),
    country: str(value.country), logo: str(value.logo), darkLogo: str(value.darkLogo), score: score(value.score),
    points: sport === "tennis" && /^(0|15|30|40|A|AD)$/i.test(str(value.points)) ? str(value.points).toUpperCase() : null,
    teamName: str(value.teamName),
    segments: list(value.segments).slice(0, 12).map(score), side: str(value.side),
  };
}

function fixture(raw, context) {
  const sport = sportKey(raw.sport || context.sport);
  const id = str(raw.id);
  const time = raw.time === null || raw.time === undefined ? NaN : typeof raw.time === "number" ? raw.time : Date.parse(raw.time);
  const participants = list(raw.participants).slice(0, 40).map((entry) => participant(entry, sport)).filter(Boolean);
  if (!sport || !id || !Number.isFinite(time) || time <= 0
    || (participants.length < 2 && !str(raw.title))) return null;
  return {
    id, provider: context.provider, sport, country: str(raw.country), league: str(raw.league || context.league),
    scope: str(raw.scope || context.scope), time, title: str(raw.title), period: str(raw.period), clock: str(raw.clock),
    status: STATUSES.has(raw.status) ? raw.status : null, participants,
    ...(Number.isSafeInteger(raw.leagueId) && raw.leagueId > 0 && { leagueId: raw.leagueId }),
    ...(Number.isInteger(raw.matchday) && { matchday: raw.matchday }),
  };
}

function teamMatches(local, external, event, candidate) {
  const query = { name: local, sport: event.sport, competition: event.league };
  const competition = /(?:tennis\/wta|basketball\/wnba)$/.test(candidate.scope) ? candidate.league + " " + candidate.scope : candidate.league;
  return [external.name, ...external.aliases, external.abbreviation].some((name) =>
    sameTeam(query, { name, sport: candidate.sport, competition }));
}

function rank(event, candidate, scopes) {
  if (event.sport !== candidate.sport || !Number.isFinite(event.time)) return null;
  if (scopes?.size && candidate.scope && !scopes.has(candidate.scope)) return null;
  const timeDifference = Math.abs(event.time - candidate.time);
  const known = event.externalIds?.[candidate.provider];
  const knownId = (Array.isArray(known) ? known : [known]).some((id) => str(id) === candidate.id);
  if ((known && !knownId) || timeDifference > (knownId ? 24 * 60 : 120) * MINUTE) return null;
  const qualifier = /(?:tennis\/wta|basketball\/wnba)$/.test(candidate.scope) ? candidate.scope : "";
  if (!compatible({ name: event.title, competition: event.league, country: event.country },
    { name: candidate.title, competition: [candidate.league, qualifier].join(" "), country: candidate.country })) return null;
  const title = fold(event.title);
  const sameLeague = Boolean(event.league && fold(event.league) === fold(candidate.league));
  let order = [];
  if (event.names.length === 2 && candidate.participants.length === 2) {
    const [a, b] = event.names;
    const [x, y] = candidate.participants;
    const direct = teamMatches(a, x, event, candidate) && teamMatches(b, y, event, candidate);
    const reverse = teamMatches(a, y, event, candidate) && teamMatches(b, x, event, candidate);
    if (direct === reverse) return null;
    order = direct ? [0, 1] : [1, 0];
  } else if (!knownId && (!title || title !== fold(candidate.title) || (!candidate.scope && !sameLeague)
    || (!SESSION_SPORTS.has(event.sport) && !INDIVIDUAL_SPORTS.has(event.sport)))) return null;
  const leaguePoints = sameLeague ? 12 : candidate.scope && scopes?.size ? 8 : 0;
  const confidence = knownId ? 100 : Math.min(99, 77 + leaguePoints + Math.max(0, 10 - Math.floor(timeDifference / (10 * MINUTE))));
  return { candidate, confidence, order };
}

function match(event, candidates, scopes) {
  const unique = new Map();
  for (const candidate of candidates) {
    const current = rank(event, candidate, scopes);
    if (current && current.confidence >= 82 && current.confidence > (unique.get(candidate.id)?.confidence ?? 0)) unique.set(candidate.id, current);
  }
  const found = [...unique.values()].sort((a, b) => b.confidence - a.confidence);
  if (!found.length) return { state: "unmatched" };
  if (found.length > 1 && found[0].confidence - found[1].confidence < 6 && found[0].confidence !== 100) return { state: "ambiguous" };
  if (found[0].confidence === 100 && found[1]?.confidence === 100) return { state: "ambiguous" };
  return { state: "matched", ...found[0] };
}

function catalogKey(sport, name, competition, country) {
  const team = identity(name, competition);
  return [sport, team.name, team.division, fold(country), fold(competition)].join("|");
}

module.exports = { fixture, match, score, catalogKey, MINUTE };
