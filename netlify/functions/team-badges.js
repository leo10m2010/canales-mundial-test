const { createHash } = require("node:crypto");
const { fold, identity, selectTeam, sportKey } = require("../../team-identity");
const { openStore, readRecord, writeRecord } = require("./lib/persistent-cache");
const { imageUrl, readApprovals, approveArtwork } = require("./lib/team-artwork");

const CACHE_LIMIT = 500;
const POSITIVE_TTL = 30 * 24 * 60 * 60_000;
const NEGATIVE_TTL = 24 * 60 * 60_000;
const RETRY_TTL = 2 * 60_000;
const MAX_TEAMS = 12;
const cache = new Map();
const requests = new Map();
const localSlots = new Map();

function text(value, limit = 180) {
  return typeof value === "string" || Number.isSafeInteger(value) ? String(value).trim().slice(0, limit) : "";
}

function getQuery(item) {
  const name = text(item?.name, 100);
  const sport = sportKey(text(item?.sport, 50));
  const id = text(item?.id, 20);
  if (!name || !sport || (id && !/^\d{1,15}$/.test(id))) return null;
  if (!identity(name).name) return null;
  return { name, sport, id, country: text(item.country, 80), competition: text(item.competition, 100) };
}

function cacheKey(query) {
  const team = identity(query.name, query.competition);
  const key = [query.id, team.name, team.division, query.sport, fold(query.country), fold(query.competition)];
  return "v1/" + createHash("sha256").update(JSON.stringify(key)).digest("hex");
}

function remember(key, result) {
  cache.delete(key);
  cache.set(key, result);
  if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value);
}

async function reserveRequest(store, provider) {
  const slot = Math.floor(Date.now() / 10_000);
  if (localSlots.get(provider) === slot) return false;
  localSlots.set(provider, slot);
  if (!store) return true;
  try {
    // Six slots recur each minute. Expired slots are replaced atomically.
    const lock = "quota/" + provider + "/" + (slot % 6);
    const previous = await store.getWithMetadata(lock, { type: "json" });
    if (previous?.data?.slot === slot) return false;
    const options = previous ? { onlyIfMatch: previous.etag } : { onlyIfNew: true };
    const result = await store.setJSON(lock, { slot }, options);
    return result.modified;
  } catch {
    return false;
  }
}

async function requestJson(url, headers) {
  const response = await fetch(url, { headers, redirect: "error", signal: AbortSignal.timeout(2800) });
  if (!response.ok) throw new Error(response.status === 429 ? "rate-limited" : "api-error");
  return response.json();
}

function sportsDbTeam(team) {
  return {
    id: text(team?.idTeam), name: text(team?.strTeam), sport: sportKey(team?.strSport),
    aliases: text(team?.strTeamAlternate, 500).split(/[,;|]/).map((name) => name.trim()).filter(Boolean),
    country: text(team?.strCountry), competition: text(team?.strLeague),
    url: imageUrl(team?.strBadge || team?.strTeamBadge, "thesportsdb"),
    provider: "thesportsdb", updatedAt: Date.now(),
  };
}

function apiFootballTeam(entry, country) {
  const team = entry?.team;
  return {
    id: text(team?.id), name: text(team?.name), sport: "soccer", aliases: [text(team?.code)].filter(Boolean),
    country: text(team?.country || country), competition: "", url: imageUrl(team?.logo, "api-football"),
    provider: "api-football", updatedAt: Date.now(),
  };
}

function withApprovedArt(team, approvals) {
  if (!team) return null;
  const badge = approveArtwork(approvals, team.provider, team.id, team.url);
  const { url, ...identity } = team;
  return { ...identity, badge };
}

function getCatalogTeam(query, approvals) {
  try {
    const entries = JSON.parse(process.env.MUNDIAL_TEAM_CATALOG || "[]");
    const teams = entries.slice(0, 1000).flatMap((entry) => {
      const provider = text(entry?.provider);
      const record = getQuery(entry);
      if (!record || !record.id || !(entry?.updatedAt > 0)) return [];
      const url = imageUrl(entry.url, provider);
      const team = { ...record, provider, url, updatedAt: entry.updatedAt,
        aliases: Array.isArray(entry.aliases) ? entry.aliases.map((alias) => text(alias, 100)).slice(0, 20) : [] };
      if (!withApprovedArt(team, approvals)?.badge) return [];
      if (query.id && provider !== "thesportsdb") return [];
      return [team];
    });
    return selectTeam(query, teams).team;
  } catch {
    return null;
  }
}

async function resolveTeam(query, cached, approvals, store) {
  let selected = null;
  let pending = false;
  let issue = "";
  const sportsKey = process.env.THESPORTSDB_API_KEY || "123";
  // The public key supports IDs but arbitrary name searches require a plan key.
  if (query.id || sportsKey !== "123") {
    if (await reserveRequest(store, "thesportsdb")) {
      try {
        const endpoint = query.id ? "lookupteam.php" : "searchteams.php";
        const url = new URL("https://www.thesportsdb.com/api/v1/json/" + encodeURIComponent(sportsKey) + "/" + endpoint);
        url.searchParams.set(query.id ? "id" : "t", query.id || identity(query.name).name);
        const data = await requestJson(url);
        if (data?.teams !== null && !Array.isArray(data?.teams)) throw new Error("api-error");
        const result = selectTeam(query, (data.teams || []).map(sportsDbTeam).filter((team) => team.id && team.name));
        selected = result.team;
        pending = result.pending;
      } catch (error) {
        issue = error.message === "rate-limited" ? "rate-limited" : "thesportsdb-error";
      }
    } else issue = "rate-limited";
  }

  const footballKey = process.env.API_FOOTBALL_KEY;
  if (!withApprovedArt(selected, approvals)?.badge && footballKey && query.sport === "soccer"
    && identity(query.name, query.competition).division === "||" && query.country) {
    if (await reserveRequest(store, "api-football")) {
      try {
        const url = new URL("https://v3.football.api-sports.io/teams");
        url.searchParams.set("search", identity(query.name).name);
        url.searchParams.set("country", query.country);
        const data = await requestJson(url, { "x-apisports-key": footballKey });
        if (!Array.isArray(data?.response) || Object.keys(data.errors || {}).length) throw new Error("api-error");
        const result = selectTeam({ ...query, id: "" }, data.response.map((team) => apiFootballTeam(team, query.country))
          .filter((team) => team.id && team.name));
        if (withApprovedArt(result.team, approvals)?.badge || !selected) selected = result.team;
        pending ||= result.pending;
      } catch (error) {
        issue ||= error.message === "rate-limited" ? "rate-limited" : "api-football-error";
      }
    } else issue ||= "rate-limited";
  }

  if (!withApprovedArt(selected, approvals)?.badge && withApprovedArt(cached?.team, approvals)?.badge) {
    return { team: cached.team, status: "stale", issue, expiresAt: Date.now() + RETRY_TTL };
  }
  if (!withApprovedArt(selected, approvals)?.badge) selected = getCatalogTeam(query, approvals) || selected;
  return {
    team: selected || cached?.team || null,
    status: issue ? "retry" : pending ? "review" : selected ? "identified" : "missing",
    issue,
    expiresAt: Date.now() + (issue ? RETRY_TTL : selected ? POSITIVE_TTL : NEGATIVE_TTL),
  };
}

async function lookup(query, approvals, store) {
  const key = cacheKey(query);
  let result = cache.get(key);
  if (!result) result = await readRecord(store, key);
  if (result?.expiresAt > Date.now()) {
    remember(key, result);
    return result;
  }
  if (!requests.has(key)) {
    requests.set(key, resolveTeam(query, result, approvals, store).then(async (next) => {
      remember(key, next);
      if (next.status !== "retry" || next.team) await writeRecord(store, key, next);
      return next;
    }).finally(() => requests.delete(key)));
  }
  return requests.get(key);
}

exports.handler = async (event) => {
  const headers = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
  if (event.httpMethod !== "POST") return { statusCode: 405, headers: { ...headers, allow: "POST" }, body: "{}" };
  if (!event.body || event.body.length > 12_000) return { statusCode: 400, headers, body: "{}" };
  let items;
  try { items = JSON.parse(event.body)?.teams; } catch {}
  if (!Array.isArray(items) || items.length > MAX_TEAMS) return { statusCode: 400, headers, body: "{}" };
  const approvals = readApprovals();
  const store = openStore(event, "mundial-team-badges");
  const teams = await Promise.all(items.map(async (item) => {
    const query = getQuery(item);
    if (!query) return { status: "missing" };
    const result = await lookup(query, approvals, store);
    return { ...result, team: withApprovedArt(result.team, approvals) };
  }));
  return { statusCode: 200, headers, body: JSON.stringify({ teams, updatedAt: Date.now() }) };
};
