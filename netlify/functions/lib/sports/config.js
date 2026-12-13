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
const SPORTAPI_LEAGUES = [
  { scope: "serie-a", backupCode: "seriea", league: "Serie A", country: "Italy", countries: ["italy", "italia", "it", "italie"],
    names: ["serie a", "italian serie a", "serie a enilive"], qualified: "italian serie a" },
  { scope: "ligue-1", backupCode: "ligue1", league: "Ligue 1", country: "France", countries: ["france", "francia", "fr"],
    names: ["ligue 1", "french ligue 1", "ligue 1 mcdonalds", "ligue 1 mcdonald s"], qualified: "french ligue 1" },
  { scope: "mls", backupCode: "mls", league: "MLS", country: "", countries: ["united states", "estados unidos", "us", "usa", "canada", "ca"],
    names: ["mls", "major league soccer", "us major league soccer"], qualified: "us major league soccer" },
];
const MODE = { espn: {}, nhl: {}, openligadb: {}, thesportsdb: { key: "SPORTSDB_PRODUCTION_KEY" },
  "api-football": { key: "API_FOOTBALL_KEY" }, "football-data": { key: "FOOTBALL_DATA_API_KEY" },
  sportapi: { key: "SPORTAPI_API_KEY", dailyLimit: 1000, monthlyLimit: 7000 },
  bigballs: { key: "BIGBALLS_API_KEY", dailyLimit: 1000 },
  "api-rugby": { key: "SPORTS_API_RUGBY_KEY" }, "api-volleyball": { key: "SPORTS_API_VOLLEYBALL_KEY" } };

function sportApiLeague(name, country, upstream = false) {
  const label = fold(name);
  const region = fold(country);
  return SPORTAPI_LEAGUES.find((league) => league.names.includes(label)
    && (region ? league.countries.includes(region) : !upstream || label === league.qualified));
}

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
  const providers = new Set((env.SPORTS_DATA_PROVIDERS ?? "openligadb").toLowerCase().split(/[\s,]+/));
  if (env.SPORTAPI_API_KEY?.trim()) providers.add("sportapi");
  if (env.BIGBALLS_API_KEY?.trim()) providers.add("bigballs");
  for (const id of providers) {
    if (!Object.hasOwn(MODE, id)) continue;
    const mode = MODE[id];
    const key = mode.key ? (env[mode.key] || (id === "thesportsdb" && env.THESPORTSDB_API_KEY) || "").trim() : "";
    if (!["openligadb", "sportapi", "bigballs"].includes(id) && !(typeof permissions[id] === "string" && permissions[id].trim())) {
      warn("[sports] provider_disabled", id, "permission_required");
      continue;
    }
    if (mode.key && (!key || (id === "thesportsdb" && ["123", "3"].includes(key)))) {
      warn("[sports] provider_disabled", id, "production_key_required");
      continue;
    }
    enabled.set(id, { key, dailyLimit: boundedNumber(limits[id], mode.dailyLimit ?? (id.startsWith("api-") ? 90 : 1200), mode.dailyLimit ?? 5000),
      ...(mode.monthlyLimit && { monthlyLimit: mode.monthlyLimit }) });
  }
  let curated = [];
  try {
    const value = JSON.parse(env.MUNDIAL_TEAM_CATALOG || "[]");
    if (Array.isArray(value)) curated = value.slice(0, 1000);
  } catch { warn("[sports] invalid_curated_catalog"); }
  const imageApprovals = json(env.MUNDIAL_TEAM_BADGE_APPROVALS);
  const artworkProviders = new Map();
  const collections = json(env.MUNDIAL_ARTWORK_SOURCE_PERMISSIONS);
  for (const id of ["thesportsdb", "api-football"]) {
    const permission = collections[id];
    if (typeof permission?.permission === "string" && permission.permission.trim() && typeof permission.credit === "string"
      && permission.credit.trim()) imageApprovals[id + ":*"] = { ...permission, collection: true };
    const key = (env[MODE[id].key] || (id === "thesportsdb" && env.THESPORTSDB_API_KEY) || "").trim();
    if (key && !["123", "3"].includes(key) && typeof permissions[id] === "string" && permissions[id].trim()) {
      artworkProviders.set(id, { key, dailyLimit: enabled.get(id)?.dailyLimit
        || boundedNumber(limits[id], id === "api-football" ? 90 : 1200, id === "api-football" ? 90 : 5000) });
    }
  }
  return { enabled, curated, artworkProviders, espnLeagues: json(env.SPORTS_ESPN_LEAGUES),
    apiFootballLeagues: json(env.SPORTS_API_FOOTBALL_LEAGUES), apiRugbyLeagues: json(env.SPORTS_API_RUGBY_LEAGUES),
    apiVolleyballLeagues: json(env.SPORTS_API_VOLLEYBALL_LEAGUES), dbLeagues: json(env.SPORTS_THE_SPORTS_DB_LEAGUES),
    eventAliases: json(env.SPORTS_EVENT_ALIASES), imageApprovals };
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
  const sportApi = event.sport === "soccer" && sportApiLeague(event.league, event.country);
  if (sportApi && event.names?.length === 2) {
    const fixtureDay = sportApi.scope === "mls" ? day : sportsDay(event.time, "Europe/Paris");
    for (const date of new Set([fixtureDay, utcDay])) {
      add("sportapi", sportApi.scope, date, { day: date });
    }
    add("bigballs", sportApi.scope, sportApi.backupCode + "/" + utcDay, { day: utcDay, league: sportApi.backupCode });
  }
  if (event.sport === "basketball" && fold(event.league) === "nba" && event.names?.length === 2) {
    add("sportapi", "nba", "basketball/" + day, { day });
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

module.exports = { loadConfig, scopesFor, sportsDay, sportApiLeague };
