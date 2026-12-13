const { sameTeam } = require("../../../../team-identity");
const { readRecord, writeRecord } = require("../persistent-cache");
const { list, str } = require("./agenda");
const { readBytes } = require("./artwork");
const { score, MINUTE } = require("./model");

const FORECAST_KEY = "forecasts/v1/";
const DAY = 86_400_000;
const GAMBETA_SPORT = { futbol: "soccer", basquet: "basketball", hockey: "hockey", nfl: "american football", tenis: "tennis", beisbol: "baseball" };
const ZCODE_SPORT = { NFL: "american football", NBA: "basketball", NHL: "hockey", NCAAB: "basketball",
  NCAAF: "american football", MLB: "baseball", Soccer: "soccer", WNBA: "basketball" };

function probabilities(win, draw, needsDraw) {
  if (win.length !== 2) return {};
  const values = needsDraw ? [...win, draw] : win;
  if (!values.every((value) => typeof value === "number" && value > 0 && value <= 100)) return {};
  const total = values.reduce((sum, value) => sum + value, 0);
  return total >= 98 && total <= 102 ? { win, ...(needsDraw && { draw }) } : {};
}

function event(provider, id, sport, league, names, time, estimate = {}) {
  const teams = names.map(str);
  if (!str(id) || !sport || teams.length !== 2 || teams.some((name) => !name) || teams[0] === teams[1]
    || !Number.isFinite(time) || time < 0 || time >= 8.64e15) return [];
  return [{ id: provider + ":" + id, provider, sport, league, startsAt: new Date(time).toISOString(),
    participants: teams.map((name) => ({ name })), forecast: { provider, id: str(id), ...estimate } }];
}

function gambeta(payload) {
  if (!Array.isArray(payload?.picks)) throw new Error("invalid_schema");
  return payload.picks.flatMap((pick) => {
    const sport = Object.hasOwn(GAMBETA_SPORT, pick?.sport) && GAMBETA_SPORT[pick.sport];
    const time = Number.isFinite(pick?.commenceTs) ? pick.commenceTs : Date.parse(pick?.date);
    const league = str(pick?.league).replace(/^[^\p{L}\p{N}]+/u, "");
    const estimate = sport === "soccer" && !pick._mkt ? probabilities([pick.probH, pick.probA], pick.probD, true) : {};
    if (sport === "soccer") {
      const xg = [pick._xgH, pick._xgA];
      const valid = (value) => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 20;
      if (xg.every(valid)) estimate.xg = xg;
      else if (valid(pick._xgGoles)) estimate.totalXg = pick._xgGoles;
    }
    return event("gambeta", pick?._apfFixtureId || pick?.id, sport, league, [pick?.home, pick?.away], time, estimate);
  });
}

function zcode(payload) {
  if (payload?.ok !== true || !payload.sports || Array.isArray(payload.sports) || typeof payload.sports !== "object") throw new Error("invalid_schema");
  return Object.entries(payload.sports).flatMap(([league, games]) => list(games).flatMap((game) => {
    const sport = Object.hasOwn(ZCODE_SPORT, league) && ZCODE_SPORT[league];
    const estimate = probabilities(list(game?.ml), game?.pDraw, sport === "soccer");
    const projected = list(game?.score).map(score);
    if (projected.length === 2 && projected.every((value) => value !== null)) estimate.projected = projected;
    return event("zcode", game?.gid, sport, league, list(game?.teams).map((team) => team?.name), Number(game?.kick) * 1000, estimate);
  }));
}

const SOURCES = {
  gambeta: { url: "https://gambeta.ai/api/sb?type=histhome", normalize: gambeta },
  zcode: { url: "https://zcodesystem.com/aipicks/api/games.php", normalize: zcode },
};

function enabledForecastSources(env = process.env) {
  return [...new Set((env.SPORTS_ANALYSIS_FORECASTS ?? "gambeta,zcode").split(/[\s,]+/))].filter((id) => Object.hasOwn(SOURCES, id));
}

async function refreshForecasts(store, now = Date.now(), fetcher = fetch) {
  await Promise.all(enabledForecastSources().map(async (provider) => {
    const { url, normalize } = SOURCES[provider];
    const key = FORECAST_KEY + provider;
    const previous = await readRecord(store, key);
    if (now - previous?.attemptAt < 15 * MINUTE) return;
    try {
      const result = await fetcher(url, { signal: AbortSignal.timeout(4500), redirect: "error" });
      if (!result.ok || !/application\/json\b/i.test(result.headers.get("content-type") || "")) {
        await result.body?.cancel();
        throw new Error("http_" + result.status);
      }
      const raw = JSON.parse((await readBytes(result, 2 * 1024 * 1024)).toString("utf8"));
      const items = normalize(raw).filter(({ startsAt }) => Date.parse(startsAt) >= now - DAY && Date.parse(startsAt) < now + 8 * DAY);
      await writeRecord(store, key, { attemptAt: now, updatedAt: now, items });
    } catch (error) {
      console.warn("[analysis] forecast_unavailable", provider, error.message);
      await writeRecord(store, key, { ...previous, attemptAt: now });
    }
  }));
}

function orientForecast(forecast, reversed) {
  if (!reversed) return forecast;
  const next = { ...forecast };
  for (const key of ["win", "xg", "projected"]) if (next[key]) next[key] = [...next[key]].reverse();
  return next;
}

function mergeForecasts(calendar, forecasts) {
  const rows = calendar.map((row) => ({ ...row, provider: "sportapi", sport: "soccer" }));
  const byId = new Map(rows.map((row) => [row.id, row]));
  for (const { forecast, ...item } of forecasts) {
    const identical = byId.get(item.id);
    const matches = (identical ? [identical] : rows).flatMap((row) => {
      if (item.sport !== row.sport || Math.abs(Date.parse(item.startsAt) - Date.parse(row.startsAt)) > 45 * 60_000) return [];
      const same = (a, b) => sameTeam({ name: item.participants[a].name, competition: item.league },
        { name: row.participants[b].name, competition: row.league });
      if (same(0, 0) && same(1, 1)) return [{ row, reversed: false }];
      if (same(0, 1) && same(1, 0)) return [{ row, reversed: true }];
      return [];
    });
    if (matches.length > 1 || (identical && !matches.length)) continue;
    const row = matches[0]?.row || { ...item, forecasts: [] };
    if (!identical && !matches.length) {
      rows.push(row);
    }
    byId.set(item.id, row);
    row.forecasts ||= [];
    const next = orientForecast(forecast, matches[0]?.reversed);
    const previous = row.forecasts.findIndex((entry) => entry.provider === next.provider);
    if (previous < 0) row.forecasts.push(next);
    else row.forecasts[previous] = { ...next, ...row.forecasts[previous] };
  }
  return rows;
}

async function readForecasts(store, now = Date.now()) {
  const start = Date.parse(new Date(now - 5 * 60 * 60_000).toISOString().slice(0, 10) + "T00:00:00-05:00");
  const records = await Promise.all(enabledForecastSources().map((id) => readRecord(store, FORECAST_KEY + id)));
  return records.flatMap((record) => record && now - record.updatedAt < DAY
    ? list(record.items).filter(({ startsAt }) => Date.parse(startsAt) >= start && Date.parse(startsAt) < start + 8 * DAY) : []);
}

module.exports = { refreshForecasts, readForecasts, mergeForecasts };
