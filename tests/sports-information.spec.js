const { test, expect } = require("@playwright/test");
const { scopedAgenda, startsAt } = require("../netlify/functions/lib/sports/agenda");
const { match, fixture } = require("../netlify/functions/lib/sports/model");
const { loadConfig } = require("../netlify/functions/lib/sports/config");
const { refreshSports } = require("../netlify/functions/lib/sports/service");
const { adapters, findSportsDbParticipants, statusFor } = require("../netlify/functions/lib/sports/adapters");
const { updateHistory, recordFinals, publicResults } = require("../netlify/functions/lib/sports/history");
const { refreshForecasts, readForecasts, mergeForecasts } = require("../netlify/functions/lib/sports/forecasts");

const stream = "https://streamxhd1.com/live1.php?stream=";
const instant = "2026-12-10T23:30:00Z";
const now = Date.parse(instant);
const names = ["San Jose Sharks", "Los Angeles Kings"];
const dark = (code) => "https://a.espncdn.com/i/teamlogos/nhl/500-dark/" + code + ".png";
const homeLogo = dark("sj");
const awayLogo = dark("la");
const sharks = { id: "18", abbreviation: "SJ", displayName: names[0], logos: [{ href: homeLogo, rel: ["full", "dark"] }] };
const kings = { id: "8", abbreviation: "LA", displayName: names[1], logos: [{ href: awayLogo, rel: ["full", "dark"] }] };
const original = { id: "match-sharks", title: names.join(" vs "), names, sport: "hockey", league: "NHL", time: now };

test("results survive removal from the agenda and expire 24 hours after the finish", () => {
  const day = 86_400_000;
  const end = now + 165 * 60_000;
  const current = updateHistory(null, [{ ...original, provider: "StreamX-HD", sources: [] }], now);
  const archive = recordFinals(current, { [original.id]: {
    status: "finished", provider: "nhl", participants: [{ score: 1 }, { score: 0 }],
  } }, end);
  const reappeared = updateHistory({ events: archive }, [original], end + 60_000);
  const retained = updateHistory({ events: reappeared }, [], end + day - 1);
  const [result] = publicResults({ events: retained }, new Set(["nhl"]), end + day - 1);
  expect(result).toMatchObject({ id: original.id, status: "finished", scores: [1, 0], expiresAt: end + day });
  expect(result).not.toHaveProperty("sources");
  expect(publicResults({ events: retained }, new Set(), end + day - 1)[0]).toMatchObject({ status: "elapsed", scores: [] });
  expect(publicResults({ events: retained }, new Set(["nhl"]), end + day)).toEqual([]);
});

test("OpenLigaDB refreshes a matchday only when it changes and uses the reported live score", async () => {
  const paths = [];
  const job = { provider: "openligadb", scope: "bl1", season: 2026, sport: "soccer" };
  const row = {
    matchID: 15, matchDateTimeUTC: instant, leagueName: "Bundesliga",
    group: { groupOrderID: 8 }, matchIsFinished: false,
    team1: { teamId: 1, teamName: "Augsburg" }, team2: { teamId: 2, teamName: "Werder Bremen" },
    goals: [{ scoreTeam1: 1, scoreTeam2: 0 }],
  };
  const get = async (url) => {
    paths.push(new URL(url).pathname);
    return url.includes("getlastchangedate") ? instant : [row];
  };
  const time = now + 30 * 60_000;
  const initial = await adapters.openligadb.refreshMatchday(job, get, null, time);
  expect(initial.value[0].status).toBe("live");
  expect(initial.value[0].participants.map((team) => team.score)).toEqual([1, 0]);
  const changed = await adapters.openligadb.refreshMatchday(job, get, initial, time);
  const unchanged = await adapters.openligadb.refreshMatchday(job, get, changed, time);
  expect(unchanged).toEqual(changed);
  expect(paths).toEqual(["/getmatchdata/bl1/2026", "/getlastchangedate/bl1/2026/8",
    "/getmatchdata/bl1/2026/8", "/getlastchangedate/bl1/2026/8"]);
});

function nhlScoreboard(status = "STATUS_IN_PROGRESS") {
  function competition(id, teamA = kings, teamB = sharks) {
    return {
      id, date: instant, status: { type: { name: status }, period: 2, displayClock: "08:45" },
      competitors: [{ homeAway: "home", team: teamA, score: "2" }, { homeAway: "away", team: teamB, score: "3" }],
    };
  }
  return { leagues: [{ name: "NHL" }], events: [
    { name: names.slice().reverse().join(" vs "), competitions: [competition("espn-123")] },
    { name: "Oilers vs Kraken", competitions: [competition("outside", { displayName: "Oilers" }, { displayName: "Kraken" })] },
  ] };
}

function memoryStore() {
  const store = new Map();
  return {
    get: async (key) => store.has(key) ? structuredClone(store.get(key)) : null,
    setJSON: async (key, value) => { store.set(key, structuredClone(value)); },
  };
}

test("artwork-only configuration recovers team shields from TheSportsDB and API-Football", async () => {
  const store = memoryStore();
  const settings = loadConfig({
    SPORTS_DATA_PROVIDERS: "", SPORTSDB_PRODUCTION_KEY: "test-data-key", API_FOOTBALL_KEY: "test-football-key",
    SPORTS_DATA_PERMISSIONS: JSON.stringify({ thesportsdb: "test", "api-football": "test" }),
    MUNDIAL_ARTWORK_SOURCE_PERMISSIONS: JSON.stringify({
      thesportsdb: { permission: "test", credit: "TheSportsDB" }, "api-football": { permission: "test", credit: "API-Football" },
    }),
  });
  const home = "https://r2.thesportsdb.com/images/team/porto.svg";
  const away = "https://media.api-sports.io/football/teams/211.svg";
  const paths = [];
  const fetcher = async (value) => {
    const url = new URL(value);
    paths.push(url.pathname);
    if (url.pathname.endsWith("lookupteam.php")) return Response.json({ teams: [{
      idTeam: "30", strTeam: "FC Porto", strSport: "Soccer", strCountry: "Portugal", strBadge: home,
    }] });
    if (url.pathname.endsWith("searchteams.php")) return Response.json({ teams: null });
    if (url.pathname === "/teams") return Response.json({ response: [{ team: {
      id: 211, name: "Benfica", country: "Portugal", logo: away,
    } }] });
    return new Response('<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><circle cx="64" cy="64" r="60"/></svg>',
      { headers: { "content-type": "image/svg+xml" } });
  };
  const input = { id: "portugal", title: "Porto vs Benfica", names: ["Porto", "Benfica"],
    sport: "soccer", country: "Portugal", league: "Primeira Liga", time: now, teamIds: ["30", ""] };
  const refresh = () => refreshSports({ store, events: [input], config: settings, now, fetcher, deadline: Date.now() + 10_000 });
  const result = await refresh();
  expect(result.events.portugal.participants.map(({ images }) => images.map(({ url }) => url))).toEqual([[home], [away]]);
  expect(paths.filter((path) => path === "/teams")).toHaveLength(1);
  await refresh();
  expect(paths).toHaveLength(5);
});

test("forecast feeds join existing games and keep predicted scores separate from results", async () => {
  const time = Date.parse("2026-12-13T19:00:00Z");
  const startsAt = new Date(time).toISOString();
  const store = memoryStore();
  const pick = { id: "reversed", _apfFixtureId: 320, sport: "futbol", home: "Chelsea", away: "Arsenal",
    commenceTs: time, league: "Premier League", probH: 30, probD: 25, probA: 45, _xgH: 1.1, _xgA: 1.8 };
  const fetcher = async (url) => url.includes("gambeta.ai") ? Response.json({ picks: [pick,
    { ...pick, id: "prop", _mkt: "handicap", probH: 0, probD: 0, probA: 0 },
  ] }) : Response.json({ ok: true, sports: { NBA: [{
    gid: "NBA-12", kick: time / 1000, teams: [{ name: "LA Lakers" }, { name: "Boston Celtics" }],
    ml: [51, 49], score: [104, 99],
  }] } });
  await refreshForecasts(store, time, fetcher);
  const fixtures = mergeForecasts([{ id: "999", startsAt, league: "Premier League", status: "live",
    participants: [{ name: "Arsenal", score: 0 }, { name: "Chelsea", score: 0 }] }], await readForecasts(store, time));
  expect(fixtures).toHaveLength(2);
  expect(fixtures[0].participants.map((team) => team.score)).toEqual([0, 0]);
  expect(fixtures[0].forecasts).toEqual([{ provider: "gambeta", id: "320", win: [45, 30], draw: 25, xg: [1.8, 1.1] }]);
  expect(fixtures[1]).toMatchObject({ id: "zcode:NBA-12", forecasts: [{ projected: [104, 99] }],
    participants: [{ name: "LA Lakers" }, { name: "Boston Celtics" }] });
  expect(fixtures[1].participants.some((team) => "score" in team)).toBe(false);
  let retries = 0;
  const failing = async () => { retries++; return new Response(null, { status: 503 }); };
  await refreshForecasts(store, time + 60_000, failing);
  expect(retries).toBe(0);
  await refreshForecasts(store, time + 16 * 60_000, failing);
  expect(retries).toBe(2);
  expect(await readForecasts(store, time + 16 * 60_000)).toHaveLength(3);
});

test("SportAPI analysis is cached, stays scoped to the agenda and follows the displayed team order", async () => {
  const kickoff = "2026-12-12T17:00:00Z";
  const time = Date.parse(kickoff) + 20 * 60_000;
  const agendaEvent = { id: "match", title: "Lecce vs Sassuolo", names: ["Lecce", "Sassuolo"],
    sport: "soccer", league: "Serie A", time: Date.parse(kickoff) };
  const config = loadConfig({ SPORTS_DATA_PROVIDERS: "", SPORTAPI_API_KEY: "test-key" });
  const store = memoryStore();
  const analysisCalls = [];
  const fetcher = async (url, { headers }) => {
    expect(headers["X-Api-Key"]).toBe("test-key");
    const path = new URL(url).pathname;
    if (path.includes("/date/")) return Response.json({ success: true, date: path.split("/").at(-1), data: [
      { id: 11, league_id: 12, league_name: "Italian Serie A", kickoff_utc: kickoff, status: "LIVE", minute: "20",
        home_id: 32, away_id: 57, home_team: "Sassuolo", away_team: "Lecce", home_score: 0, away_score: 1 },
      { id: 22, league_name: "Italian Serie A", kickoff_utc: kickoff, status: "LIVE", minute: "20",
        home_id: 20, away_id: 21, home_team: "Milan", away_team: "Inter", home_score: 1, away_score: 1 },
    ] });
    analysisCalls.push(path);
    if (path.endsWith("/11/stats")) return Response.json({ success: true, fixture_id: 11, available: true,
      data: { home: { shots: 2, shots_on_target: 0, yellow_cards: null }, away: { shots: 5, shots_on_target: 3, yellow_cards: 0 } } });
    if (path.endsWith("/h2h/32/57")) return Response.json({ success: true, team1: 32, team2: 57, data: [
      { id: 9, home_id: 32, away_id: 57, date: "2026-05-01", home_score: 0, away_score: 2, status: "FT" },
      { id: 11, home_id: 32, away_id: 57, date: "2026-12-12", home_score: 0, away_score: 1, status: "LIVE" },
      { id: 8, home_id: 32, away_id: 60, date: "2026-04-01", home_score: 0, away_score: 4, status: "FT" },
    ] });
    if (path.endsWith("/standings/12")) return Response.json({ success: true, league: { id: 12 }, data: [
      { team: { id: 32 }, form: [{ date: "2026-11-29", result: "D" }] },
      { team: { id: 57 }, form: [{ date: "2026-12-04", result: "W" }, { date: "2026-11-29", result: "L" },
        { date: "2026-12-12", result: "W" }] },
    ] });
    throw new Error("unexpected_request");
  };
  const refresh = (clock) => refreshSports({ store, config, now: clock, events: [agendaEvent], fetcher });
  const first = await refresh(time);
  expect(Object.keys(first.events)).toEqual([agendaEvent.id]);
  expect(first.events.match.analysis).toEqual({ provider: "sportapi", statsAt: time,
    stats: [{ key: "shots", values: [5, 2] }, { key: "shots_on_target", values: [3, 0] }],
    history: [{ date: "2026-05-01", scores: [2, 0] }], form: [["L", "W"], ["D"]] });
  const next = await refresh(time + 60_000);
  expect(next.events.match.analysis).toEqual(first.events.match.analysis);
  const saved = await store.get("published/v1");
  expect(saved.events.match.analysis).toEqual(first.events.match.analysis);
  const quotas = await store.get("quotas/v1");
  expect(quotas.used.footballAnalysis).toBe(3);
  expect(analysisCalls.sort()).toEqual(["/api/fixtures/11/stats", "/api/fixtures/h2h/32/57", "/api/standings/12"]);
});

test("the analysis calendar publishes games without a signal and keeps them out of agenda matches", async () => {
  const kickoff = "2026-12-12T16:00:00Z";
  const now = Date.parse("2026-12-12T12:00:00Z");
  const config = loadConfig({ SPORTS_DATA_PROVIDERS: "", SPORTAPI_API_KEY: "test-key" });
  const store = memoryStore();
  const calls = [];
  const fetcher = async (url) => {
    const date = url.split("/").at(-1);
    calls.push(date);
    return Response.json({ success: true, date, data: date === "2026-12-12" ? [
      { id: 33, league_name: "Premier League", kickoff_utc: kickoff, status: "Scheduled", home_team: "Arsenal", away_team: "Fulham" },
      { id: 34, league_name: "Serie A", kickoff_utc: "2026-12-12T03:00:00Z", status: "FT", home_team: "Lazio", away_team: "Milan" },
      { id: 35, league_name: "Ligue 1", kickoff_utc: "2026-12-13T21:00:00Z", status: "Scheduled", home_team: "Lille", away_team: "Nice" },
    ] : [] });
  };
  const refresh = (clock) => refreshSports({ store, config, now: clock, events: [], fetcher, includeAnalysisCatalog: true });
  const snapshot = await refresh(now);
  expect(Object.keys(snapshot.events)).toEqual([]);
  expect(snapshot.analysisCatalog.map((event) => event.id)).toEqual(["33", "35"]);
  expect(snapshot.analysisCatalog[0]).toMatchObject({ league: "Premier League", status: "scheduled",
    participants: [{ name: "Arsenal", score: null }, { name: "Fulham", score: null }] });
  const next = await refresh(now + 60_000);
  expect(next.analysisCatalog).toEqual(snapshot.analysisCatalog);
  expect(calls.sort()).toEqual(["2026-12-12", "2026-12-13", "2026-12-14"]);
});

test("SportAPI shares one request across both leagues and enriches only existing channel-backed fixtures", async () => {
  const day = "2026-12-12";
  const kickoff = day + "T17:00:00Z";
  const current = Date.parse(kickoff) + 50 * 60_000;
  const agendaRow = (id, title, hasChannel = true) => ({
    id, title, time: kickoff, servers: hasChannel ? [{ url: stream + id }] : [],
  });
  const events = scopedAgenda({ stream: { sports: [{ name: "Football", leagues: [
    { name: "Serie A", events: [agendaRow("lecce", "Lecce vs Sassuolo"), agendaRow("unlisted", "Parma vs Napoli", false)] },
    { name: "Ligue 1", events: [agendaRow("lyon", "Olympique Lyon vs Olympique Marsella")] },
    { name: "Serie A Femenina", events: [agendaRow("women", "Lecce vs Sassuolo")] },
  ] }] } }, current);
  const fixtureRow = (id, league_name, league_geo, home_team, away_team, extra = {}) => ({
    id, league_name, league_geo, home_team, away_team, kickoff_utc: kickoff,
    status: "LIVE", minute: "55'", home_score: 0, away_score: 1, ...extra,
  });
  const data = [
    fixtureRow(11, "Italian Serie A", "IT", "US Lecce", "Sassuolo Calcio"),
    fixtureRow(12, "French Ligue 1", "FR", "Olympique de Marseille", "Olympique Lyonnais", { minute: "HT" }),
    fixtureRow(13, "Italian Serie A", "IT", "Parma", "Napoli"),
    fixtureRow(14, "Serie A", "BR", "Lecce", "Sassuolo"),
    fixtureRow(15, "Italian Serie A Women", "IT", "Lecce", "Sassuolo"),
    fixtureRow(16, "Ligue 1", "FR", "US Lecce", "Sassuolo Calcio"),
  ];
  const config = loadConfig({ SPORTS_DATA_PROVIDERS: "", SPORTAPI_API_KEY: "test-key" });
  const store = memoryStore();
  const calls = [];
  async function fetcher(url, options) {
    calls.push(url);
    expect(options.headers["X-Api-Key"]).toBe("test-key");
    return Response.json({ success: true, date: day, data });
  }
  const snapshot = await refreshSports({ store, events, config, now: current, fetcher });
  expect(calls).toEqual(["https://sportapi.ai/api/fixtures/date/" + day]);
  expect(Object.keys(snapshot.events).sort()).toEqual(["lecce", "lyon"]);
  expect(snapshot.events.lecce).toMatchObject({ provider: "sportapi", status: "live", clock: "55′", credit: "SportAPI",
    externalIds: { sportapi: "11" }, participants: [{ score: 0 }, { score: 1 }] });
  expect(snapshot.events.lyon).toMatchObject({ status: "halftime", participants: [{ score: 1 }, { score: 0 }] });
  await refreshSports({ store, events, config, now: current + 15_000, fetcher });
  expect(calls).toHaveLength(1);
});

test("SportAPI uses no requests without an eligible match or when the monthly ceiling is reached", async () => {
  const config = loadConfig({ SPORTS_DATA_PROVIDERS: "", SPORTAPI_API_KEY: "test-key",
    SPORTS_DATA_DAILY_LIMITS: '{"sportapi":2000}' });
  expect(config.enabled.get("sportapi")).toMatchObject({ dailyLimit: 1000, monthlyLimit: 7000 });
  expect(loadConfig({ SPORTS_DATA_PROVIDERS: "" }).enabled.has("sportapi")).toBe(false);
  const event = { id: "lecce", league: "Serie A", country: "Italy", sport: "soccer", time: now,
    title: "Lecce vs Sassuolo", names: ["Lecce", "Sassuolo"] };
  const store = memoryStore();
  const calls = [];
  const fetcher = async (url) => {
    calls.push(url);
    return Response.json({ success: true, date: url.split("/").at(-1), data: [] });
  };
  await refreshSports({ store, events: [{ ...event, time: now + 121 * 60_000 }], config, now, fetcher });
  expect(calls).toHaveLength(0);
  await store.setJSON("quotas/v1", { day: "2026-12-09", month: "2026-12", monthlyUsed: { sportapi: 7000 } });
  await refreshSports({ store, events: [event], config, now, fetcher });
  expect(calls).toHaveLength(0);
  const january = Date.parse("2027-01-01T00:30:00Z");
  await refreshSports({ store, events: [{ ...event, time: january }], config, now: january, fetcher });
  expect(calls).toEqual(["https://sportapi.ai/api/fixtures/date/2027-01-01"]);
});

test("SportAPI updates MLS and NBA agenda fixtures with their own schedules and score formats", async () => {
  const kickoff = "2026-12-13T01:00:00Z";
  const time = Date.parse(kickoff);
  const config = loadConfig({ SPORTS_DATA_PROVIDERS: "", SPORTAPI_API_KEY: "test-key" });
  const calls = [];
  const events = [
    { id: "nba", sport: "basketball", league: "NBA", names: ["Charlotte Hornets", "Washington Wizards"] },
    { id: "nba-outside", sport: "basketball", league: "WNBA", names: ["Charlotte Hornets", "Washington Wizards"] },
    { id: "mls", sport: "soccer", league: "MLS", names: ["Vancouver Whitecaps", "St. Louis City"] },
    { id: "ufc", sport: "mma", league: "UFC", names: ["Charles Oliveira", "Diego Lopes"] },
  ].map((event) => ({ ...event, time, title: event.names.join(" vs ") }));
  const store = memoryStore();
  const fetcher = async (input) => {
    calls.push(input);
    if (input.includes("/basketball/")) return Response.json({ success: true, date: "2026-12-12", data: [
      { id: 24, league: { slug: "nba" }, start: kickoff, status: "Q3", period: 3, clock: "4:12",
        home: { name: "Charlotte Hornets", score: 87 }, away: { name: "Washington Wizards", score: 81 } },
    ] });
    return Response.json({ success: true, date: input.split("/").at(-1), data: [
      { id: 31, league_name: "US Major League Soccer", league_geo: "US", kickoff_utc: kickoff, status: "LIVE",
        minute: "67", home_team: "Vancouver Whitecaps FC", away_team: "St. Louis CITY SC", home_score: 2, away_score: 1 },
    ] });
  };
  const snapshot = await refreshSports({ store, events, config, now: time + 60 * 60_000, fetcher });
  expect(calls.sort()).toEqual([
    "https://sportapi.ai/api/basketball/games/date/2026-12-12?tz=America%2FLima&league=nba",
    "https://sportapi.ai/api/fixtures/date/2026-12-12",
    "https://sportapi.ai/api/fixtures/date/2026-12-13",
  ]);
  expect(snapshot.sportapi).toBe("ready");
  expect(Object.keys(snapshot.events).sort()).toEqual(["mls", "nba"]);
  expect(snapshot.events.nba).toMatchObject({ status: "live", period: "3C", clock: "4:12",
    participants: [{ score: 87 }, { score: 81 }] });
  expect(snapshot.events.mls).toMatchObject({ status: "live", clock: "67′", participants: [{ score: 2 }, { score: 1 }] });
});

test("SportAPI can backfill a recent final and reports an authentication failure without publishing it", async () => {
  const kickoff = "2026-12-12T17:00:00Z";
  const time = Date.parse(kickoff);
  const current = time + 9 * 60 * 60_000;
  const event = { id: "lecce", league: "Serie A", sport: "soccer", time, title: "Lecce vs Sassuolo", names: ["Lecce", "Sassuolo"] };
  const config = loadConfig({ SPORTS_DATA_PROVIDERS: "", SPORTAPI_API_KEY: "test-key" });
  const calls = [];
  const fetcher = async (url) => {
    calls.push(url);
    return Response.json({ success: true, date: "2026-12-12", data: [
      { id: 45, kickoff_utc: kickoff, league_name: "Italian Serie A", status: "FT",
        home_team: "Lecce", away_team: "Sassuolo", home_score: 0, away_score: 1 },
    ] });
  };
  const store = memoryStore();
  const snapshot = await refreshSports({ store, events: [event], config, now: current, fetcher });
  expect(snapshot.events.lecce).toMatchObject({ status: "finished", participants: [{ score: 0 }, { score: 1 }] });
  await refreshSports({ store, events: [event], config, now: current + 120_000, fetcher });
  expect(calls).toHaveLength(1);

  const rejected = await refreshSports({ store: memoryStore(), events: [event], config, now: current,
    fetcher: () => Response.json({ success: false }, { status: 401 }) });
  expect(rejected.sportapi).toBe("credentials_rejected");
  expect(rejected.events).toEqual({});
});

test("football scores use the backup after a quota rejection and return to SportAPI when it recovers", async () => {
  const date = "2026-12-12";
  const kickoff = date + "T17:00:00Z";
  const time = Date.parse(kickoff);
  const clock = time + 45 * 60_000;
  const config = loadConfig({ SPORTS_DATA_PROVIDERS: "", SPORTAPI_API_KEY: "primary-test-key", BIGBALLS_API_KEY: "backup-test-key" });
  const event = { id: "agenda-lecce", league: "Serie A", sport: "soccer", time, title: "Lecce vs Sassuolo", names: ["Lecce", "Sassuolo"] };
  const store = memoryStore();
  const calls = [];
  let capped = false;
  let backupCapped = false;
  let backupScore = 0;
  async function fetcher(url, options) {
    const destination = new URL(url);
    calls.push(destination.hostname + destination.pathname);
    if (destination.hostname === "sportapi.ai") {
      expect(options.headers["X-Api-Key"]).toBe("primary-test-key");
      if (capped) return Response.json({ success: false, scope: "day" }, { status: 429, headers: { "Retry-After": "300" } });
      return Response.json({ success: true, date, data: [{ id: 11, kickoff_utc: kickoff, league_name: "Italian Serie A",
        status: "LIVE", home_team: "Lecce", away_team: "Sassuolo", home_score: 0, away_score: 1 }] });
    }
    expect(options.headers["X-Api-Key"]).toBe("backup-test-key");
    expect(destination.searchParams.get("league")).toBe("seriea");
    if (backupCapped) return Response.json({ error: { code: "rate_limit" } }, { status: 429 });
    if (destination.pathname.endsWith("/matches")) return Response.json({ data: [
      { id: "bbs-match", kickoff_utc: kickoff, league: "Serie A", sport: "football", status: "live",
        home: { name: "Sassuolo" }, away: { name: "Lecce" }, score: { home: 1, away: 0 } },
      { id: "outside", kickoff_utc: kickoff, league: "Serie A", sport: "football", status: "live",
        home: { name: "Milan" }, away: { name: "Napoli" }, score: { home: 2, away: 0 } },
    ] });
    return Response.json({ data: { scores: { value: [
      { match_id: "bbs-match", status: "live", home: 1, away: backupScore, clock: { elapsed_seconds: 3120 } },
      { match_id: "unrelated", status: "live", home: 4, away: 0 },
    ] } } });
  }
  const refresh = (at) => refreshSports({ store, events: [event], config, now: at, fetcher });
  const primary = await refresh(clock);
  expect(primary.events[event.id].provider).toBe("sportapi");
  expect(primary.bigballs).toBe("idle");
  expect(calls).toEqual(["sportapi.ai/api/fixtures/date/" + date]);
  capped = true;
  backupScore = 1;
  const fallback = await refresh(clock + 60_000);
  expect(fallback.bigballs).toBe("ready");
  expect(Object.keys(fallback.events)).toEqual([event.id]);
  expect(fallback.events[event.id]).toMatchObject({ provider: "bigballs", credit: "Big Balls Sports Data",
    clock: "52′", participants: [{ score: 1 }, { score: 1 }] });
  expect(calls.slice(1)).toEqual(["sportapi.ai/api/fixtures/date/" + date, "api.bigballsdata.com/v1/matches",
    "api.bigballsdata.com/v1/scores"]);
  capped = false;
  const recovered = await refresh(clock + 6 * 60_000);
  expect(recovered.events[event.id].provider).toBe("sportapi");
  expect(calls).toHaveLength(5);
  capped = true;
  backupCapped = true;
  const retained = await refresh(clock + 7 * 60_000);
  expect(retained.events[event.id]).toMatchObject({ provider: "sportapi", stale: true,
    participants: [{ score: 0 }, { score: 1 }] });
});

function testConfig(quota = 20) {
  return loadConfig({
    SPORTS_DATA_PROVIDERS: "espn", SPORTS_DATA_PERMISSIONS: '{"espn":"Grant used in tests"}',
    SPORTS_DATA_DAILY_LIMITS: JSON.stringify({ espn: quota }),
    MUNDIAL_TEAM_BADGE_APPROVALS: JSON.stringify(Object.fromEntries([[sharks.id, homeLogo], [kings.id, awayLogo]]
      .map(([id, url]) => ["espn:" + id, { darkUrl: url, credit: "ESPN", permission: "Artwork fixture approval" }]))),
  });
}

test("the base requires an existing signal or a matching published channel and preserves original IDs", () => {
  const scope = scopedAgenda({
    stream: { sports: [{ name: "Football", leagues: [{ name: "Premier League", events: [
      { id: 75, title: "Arsenal vs Chelsea", time: "2026-12-10 18:30", servers: [{ url: stream + "local" }] },
      { id: 76, title: "Everton vs Liverpool", time: "2026-12-10 18:30", servers: [{ url: "https://untrusted.invalid/" }] },
    ] }] }] },
    channels: { channels: [{ id: "espn3", name: "ESPN 3 HD" }, { id: "espn4", name: "ESPN 4", active: false }] },
    futbol: { events: [
      { id: "fl1", title: original.title, league: "NHL", sport: "futbol", startsAt: instant, channelOptions: [{ name: "ESPN 3 móvil" }] },
      { id: "fl2", title: "Unassociated fixture", startsAt: instant, channelOptions: [{ name: "ESPN 4" }] },
    ] },
  }, now);
  expect(scope.map(({ id, sport, time }) => [id, sport, time])).toEqual([["75", "soccer", now], ["futbol-libre:fl1", "hockey", now]]);
  expect(startsAt("2026-07-05 16:00", "Europe/London")).toBe(Date.parse("2026-07-05T15:00:00Z"));
});

test("matching uses identifiers and aliases and rejects ambiguous matches, distinct divisions and other sports", () => {
  const event = { id: "pl", sport: "soccer", country: "Inglaterra", league: "Premier League", time: now,
    title: "Manchester United vs Paris Saint-Germain", names: ["Man Utd", "PSG"] };
  const context = { provider: "espn", scope: "soccer/eng.1" };
  const row = (id, fields = {}) => fixture({ id, time: now, sport: "soccer", country: "England", league: "Premier League",
    participants: [{ id: 1, name: "Paris Saint-Germain", score: 2 }, { id: 2, name: "Manchester United", score: 0 }], ...fields }, context);
  const scopes = new Set(["soccer/eng.1"]);
  const result = match(event, [row("a")], scopes);
  expect(result.order).toEqual([1, 0]);
  expect(result.confidence).toBeGreaterThan(90);
  expect(match(event, [row("a"), row("b")], scopes).state).toBe("ambiguous");
  expect(match({ ...event, externalIds: { espn: "b" } }, [row("a"), row("b")], scopes).confidence).toBe(100);
  for (const fields of [{ sport: "basketball" }, { league: "Premier League Women" }, { title: "Reserve match" }, { country: "Spain" }]) {
    expect(match(event, [row("a", fields)], scopes).state).toBe("unmatched");
  }
  expect(statusFor("STATUS_HALFTIME")).toBe("halftime");
  expect(statusFor("POSTPONED")).toBe("postponed");
  expect(statusFor("STATUS_SUSPENDED")).toBe("suspended");
  expect(statusFor("STATUS_CANCELED")).toBe("canceled");
});

test("refresh publishes a left join, dark artwork and old valid scores during provider outages and limits", async () => {
  const calls = [];
  let bad = false;
  async function fetcher(input) {
    calls.push(input);
    if (input.endsWith(".png")) {
      return new Response('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 500"><path d="M0 0h500v500H0Z"/></svg>',
        { headers: { "content-type": "image/svg+xml" } });
    }
    if (input.endsWith("/teams?limit=500")) {
      return Response.json({ sports: [{ leagues: [{ teams: [{ team: sharks }, { team: kings }] }] }] });
    }
    return bad ? new Response(null, { status: 429, headers: { "retry-after": "600" } }) : Response.json(nhlScoreboard());
  }
  const store = memoryStore();
  const events = [original, { ...original, id: "no-match", names: ["Boston Bruins", "New York Rangers"], title: "Bruins vs Rangers" }];
  const config = testConfig();
  const first = await refreshSports({ store, events, config, now, fetcher });
  expect(Object.keys(first.events)).toEqual(["match-sharks"]);
  const actual = first.events[original.id];
  expect(actual.externalIds).toEqual({ espn: "espn-123" });
  expect(actual).toMatchObject({ originalId: original.id, status: "live", period: "2P", clock: "08:45", stale: false });
  expect(actual.participants.map((team) => [team.name, team.score, team.images[0].url])).toEqual([
    [names[0], 3, homeLogo], [names[1], 2, awayLogo],
  ]);
  const requestCount = calls.length;
  await refreshSports({ store, events, config, now: now + 20_000, fetcher });
  expect(calls).toHaveLength(requestCount);
  bad = true;
  const degraded = await refreshSports({ store, events, config, now: now + 61_000, fetcher });
  expect(degraded.events[original.id]).toMatchObject({ observedAt: now, stale: true });
  const limited = calls.length;
  await refreshSports({ store, events, config, now: now + 125_000, fetcher });
  expect(calls).toHaveLength(limited);
  const lowQuota = await refreshSports({ store: memoryStore(), events, config: testConfig(1), now, fetcher });
  expect(Object.keys(lowQuota.events)).toHaveLength(0);
  expect(calls).toHaveLength(limited + 1);
});

test("tennis and combat keep athlete IDs, sets, periods and unknown scores", async () => {
  const player = (id, name, games) => ({ id, athlete: { fullName: name, headshot: { href: "https://a.espncdn.com/player.png" } },
    linescores: games.map((value) => ({ value })) });
  const fight = { id: "competition", date: instant, status: { type: { state: "in" }, period: 2, displayClock: "4:12" },
    competitors: [player("1", "First Athlete", [6, 2]), player("2", "Second Athlete", [4, 3])] };
  const results = await adapters.espn.getFixtures({ provider: "espn", sport: "tennis", route: "tennis/atp", day: "2026-12-10" },
    async () => ({ events: [{ name: "ATP", groupings: [{ competitions: [fight] }] }] }));
  expect(results[0]).toMatchObject({ period: "Set 2", clock: "4:12", status: "live" });
  expect(results[0].participants[0]).toMatchObject({ kind: "athlete", score: null, id: "1", segments: [6, 2] });
  const combat = await adapters.espn.getFixtures({ provider: "espn", sport: "mma", route: "mma/ufc", day: "2026-12-10" },
    async () => ({ events: [{ name: "UFC", competitions: [fight] }] }));
  expect(combat[0]).toMatchObject({ period: "Round 2", status: "live" });
  const fetchPortraits = async () => ({ player: [
    { idPlayer: "1", strPlayer: "First Athlete", strSport: "Fighting", strTeam: "UFC", strCutout: "https://r2.thesportsdb.com/portrait.png" },
    { idPlayer: "2", strPlayer: "First Athlete", strSport: "Fighting", strTeam: "Boxing", strThumb: "https://r2.thesportsdb.com/other.png" },
  ] });
  const portraits = await findSportsDbParticipants({ name: "First Athlete", sport: "mma" }, fetchPortraits, "test");
  expect(portraits.map((person) => [person.id, person.kind, person.images[0]])).toEqual([
    ["1", "athlete", "https://r2.thesportsdb.com/portrait.png"],
  ]);
});

test("only existing channel-backed cards display sports data and keep the original player signal", async ({ page }, testInfo) => {
  await page.clock.setFixedTime(new Date(instant));
  const made = (id, title, playable) => ({ id, title, time: instant, servers: playable ? [{ name: "Señal original", url: stream + id }] : [] });
  const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a81sAAAAASUVORK5CYII=";
  await page.route("https://a.espncdn.com/**", (route) => route.fulfill({ contentType: "image/png", body: Buffer.from(png, "base64") }));
  await page.route(stream + "**", (route) => route.fulfill({ contentType: "text/html", body: "<title>Signal</title>" }));
  await page.route("**/.netlify/functions/**", (route) => {
    const path = new URL(route.request().url()).pathname.split("/").at(-1);
    if (path === "streamx-events") return route.fulfill({ json: { streamxOrigin: "https://streamxhd1.com", sports: [{ name: "Hockey", leagues: [
      { name: "NHL", events: [made(original.id, original.title, true), made("duplicate", original.title, true),
        made("unmatched", "Canucks vs Kraken", true), made("no-channel", "Blues vs Jets", false)] },
    ] }] } });
    if (path === "streamx-channels") return route.fulfill({ json: { channels: [] } });
    if (path === "sports-information") return route.fulfill({ json: { version: 1, updatedAt: now, events: {
      [original.id]: { originalId: original.id, startsAt: instant, status: "live", period: "2P", clock: "08:45", observedAt: now - 180_000,
        participants: [{ name: names[0], score: 3, images: [{ url: homeLogo }] }, { name: names[1], score: 2, images: [{ url: awayLogo }] }] },
      outside: { originalId: "outside", participants: [{ name: "Rangers" }, { name: "Flames" }] },
    } } });
    return route.fulfill({ json: {} });
  });
  await page.goto("/?mode=" + (testInfo.project.name === "tv" ? "tv" : "pc"));
  await page.getByRole("navigation").getByRole("button", { name: "Agenda" }).click();
  const cards = page.locator("#agendaGrid .event-card");
  await expect(cards).toHaveCount(2);
  const card = cards.filter({ hasText: original.title });
  await expect(card.locator(".is-home img")).toHaveAttribute("src", homeLogo);
  await expect(card.locator(".is-away img")).toHaveAttribute("src", awayLogo);
  await expect(card.locator(".event-scoreline")).toHaveText("3 — 2");
  await expect(card.locator(".event-timing-text")).toContainText("2P · 08:45 · Datos desactualizados");
  await expect(cards.filter({ hasText: "Canucks vs Kraken" })).toHaveCount(1);
  await card.getByRole("button", { name: "Ver partido" }).click();
  await expect(page.locator("#playerStage iframe")).toHaveAttribute("src", stream + original.id);
});
