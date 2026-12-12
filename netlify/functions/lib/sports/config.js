const { fold } = require("../../../../team-identity");

const SOCCER = {
  "premier league": "eng.1", laliga: "esp.1", "la liga": "esp.1", "serie a": "ita.1",
  bundesliga: "ger.1", "ligue 1": "fra.1", "liga 1 peru": "per.1", "liga 1": "per.1",
  "liga profesional argentina": "arg.1", brasileirao: "bra.1", "liga mx": "mex.1", mls: "usa.1",
  "champions league": "uefa.champions", "uefa champions league": "uefa.champions",
  "europa league": "uefa.europa", "uefa europa league": "uefa.europa",
  "copa libertadores": "conmebol.libertadores", "copa sudamericana": "conmebol.sudamericana",
  "liga arabia saudita": "ksa.1", "superliga turquia": "tur.1", "2 bundesliga": "ger.2",
  "laliga hypermotion": "esp.2", "la liga hypermotion": "esp.2", championship: "eng.2",
  "liga ecuador": "ecu.1", "liga portugal": "por.1", "liga argentina": "arg.1", "liga mx femenil": "mex.w.1",
};
const ROUTES = {
  hockey: { nhl: "hockey/nhl" }, basketball: { nba: "basketball/nba", "nba cup": "basketball/nba", wnba: "basketball/wnba" },
  baseball: { mlb: "baseball/mlb" }, "american football": { nfl: "football/nfl" },
  tennis: { atp: "tennis/atp", wta: "tennis/wta" }, f1: { f1: "racing/f1", "formula 1": "racing/f1" },
  mma: { ufc: "mma/ufc" },
};
const FOOTBALL_DATA = { "eng.1": "PL", "esp.1": "PD", "ita.1": "SA", "ger.1": "BL1", "fra.1": "FL1",
  "bra.1": "BSA", "uefa.champions": "CL" };
const MODE = { espn: {}, nhl: {}, openligadb: {}, thesportsdb: { key: "SPORTSDB_PRODUCTION_KEY" },
  "api-football": { key: "API_FOOTBALL_KEY" }, "football-data": { key: "FOOTBALL_DATA_API_KEY" },
  "api-rugby": { key: "SPORTS_API_RUGBY_KEY" }, "api-volleyball": { key: "SPORTS_API_VOLLEYBALL_KEY" } };

function json(value) {
  try {
    const result = JSON.parse(value || "{}");
    return result && typeof result === "object" && !Array.isArray(result) ? result : {};
  } catch { return {}; }
}

function boundedNumber(value, defaultValue, max) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? Math.min(number, max) : defaultValue;
}

function loadConfig(env = process.env, warn = console.warn) {
  const permissions = json(env.SPORTS_DATA_PERMISSIONS);
  const limits = json(env.SPORTS_DATA_DAILY_LIMITS);
  const enabled = new Map();
  for (const id of new Set((env.SPORTS_DATA_PROVIDERS ?? "openligadb").toLowerCase().split(/[\s,]+/))) {
    if (!Object.hasOwn(MODE, id)) continue;
    const key = MODE[id].key ? env[MODE[id].key] || (id === "thesportsdb" && env.THESPORTSDB_API_KEY) : "";
    if (id !== "openligadb" && !(typeof permissions[id] === "string" && permissions[id].trim())) {
      warn("[sports] provider_disabled", id, "permission_required");
      continue;
    }
    if (MODE[id].key && (!key || (id === "thesportsdb" && ["123", "3"].includes(key)))) {
      warn("[sports] provider_disabled", id, "production_key_required");
      continue;
    }
    enabled.set(id, { key, dailyLimit: boundedNumber(limits[id], id.startsWith("api-") ? 90 : 1200, 5000) });
  }
  let curated = [];
  try {
    const value = JSON.parse(env.MUNDIAL_TEAM_CATALOG || "[]");
    if (Array.isArray(value)) curated = value.slice(0, 1000);
  } catch { warn("[sports] invalid_curated_catalog"); }
  return { enabled, curated, espnLeagues: json(env.SPORTS_ESPN_LEAGUES),
    apiFootballLeagues: json(env.SPORTS_API_FOOTBALL_LEAGUES), apiRugbyLeagues: json(env.SPORTS_API_RUGBY_LEAGUES),
    apiVolleyballLeagues: json(env.SPORTS_API_VOLLEYBALL_LEAGUES), dbLeagues: json(env.SPORTS_THE_SPORTS_DB_LEAGUES),
    eventAliases: json(env.SPORTS_EVENT_ALIASES), imageApprovals: json(env.MUNDIAL_TEAM_BADGE_APPROVALS) };
}

function espnRoute(event, config) {
  const league = fold(event.league);
  const configured = Object.hasOwn(config.espnLeagues, league) ? config.espnLeagues[league] : "";
  const route = typeof configured === "string" && /^[a-z]+\/[a-z0-9][a-z0-9.-]{0,38}$/.test(configured) ? configured : "";
  if (route) return route;
  if (event.sport === "soccer") return SOCCER[league] ? "soccer/" + SOCCER[league] : "";
  if (Object.hasOwn(ROUTES[event.sport] || {}, league)) return ROUTES[event.sport][league];
  if (event.sport === "tennis" && /\batp\b/.test(league)) return "tennis/atp";
  if (event.sport === "tennis" && /\bwta\b/.test(league)) return "tennis/wta";
  if (event.sport === "mma" && /\bufc\b/.test(league)) return "mma/ufc";
  if (event.sport === "f1") return "racing/f1";
  return "";
}

function sportsDay(time, timeZone = "America/Lima") {
  return new Intl.DateTimeFormat("sv-SE", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(time);
}

const DB_SPORT = { soccer: "Soccer", basketball: "Basketball", hockey: "Ice Hockey", baseball: "Baseball",
  "american football": "American Football", tennis: "Tennis", f1: "Motorsport", motogp: "Motorsport",
  mma: "Fighting", boxing: "Fighting", volleyball: "Volleyball", rugby: "Rugby" };

function scopesFor(event, config) {
  const route = espnRoute(event, config);
  const day = sportsDay(event.time);
  const utcDay = sportsDay(event.time, "UTC");
  const competition = route.startsWith("soccer/") ? route.split("/")[1] : "";
  const year = Number(utcDay.slice(0, 4));
  const season = Number(utcDay.slice(5, 7)) >= 7 ? year : year - 1;
  const apiLeagues = { soccer: ["api-football", config.apiFootballLeagues], rugby: ["api-rugby", config.apiRugbyLeagues],
    volleyball: ["api-volleyball", config.apiVolleyballLeagues] };
  const [apiProvider, apiCompetitions] = apiLeagues[event.sport] || [];
  const apiLeague = apiCompetitions?.[fold(event.league)];
  const jobs = [];
  function add(provider, scope, key, options) {
    if (config.enabled.has(provider)) jobs.push({ provider, scope, key: provider + "/" + key, sport: event.sport, ...options });
  }
  if (route) {
    for (const date of new Set([day, utcDay])) add("espn", route, route + "/" + date, { route, day: date });
  }
  if (event.sport === "hockey" && fold(event.league) === "nhl") {
    for (const date of new Set([sportsDay(event.time, "America/New_York"), day])) {
      add("nhl", "nhl", "nhl/" + date, { day: date });
    }
  }
  if (event.sport === "soccer" && competition === "ger.1" && !/\bwomen\b|\bfemenin/.test(fold(event.league))) {
    add("openligadb", "bl1", "bl1/" + season, { season });
  }
  if (FOOTBALL_DATA[competition]) {
    const league = FOOTBALL_DATA[competition];
    add("football-data", league, league + "/" + utcDay, { league, day: utcDay });
  }
  if (apiProvider && Number.isSafeInteger(apiLeague?.league) && /^\d{4}(?:-\d{4})?$/.test(String(apiLeague.season))) {
    const { league, season: apiSeason } = apiLeague;
    add(apiProvider, String(league), league + "/" + apiSeason + "/" + utcDay,
      { league, season: apiSeason, day: utcDay });
  }
  if (DB_SPORT[event.sport]) {
    const league = String(config.dbLeagues[fold(event.league)] || "");
    const scope = /^\d{1,9}$/.test(league) ? league : "";
    add("thesportsdb", scope, [event.sport, scope, utcDay].join("/"), { day: utcDay, dbSport: DB_SPORT[event.sport] });
  }
  return jobs;
}

module.exports = { loadConfig, scopesFor, sportsDay };
