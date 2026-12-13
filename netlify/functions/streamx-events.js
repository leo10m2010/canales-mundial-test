const { fetchStreamxJson } = require("./lib/streamx-domain");
const { openStore, readRecord, writeRecord } = require("./lib/persistent-cache");
const { streamxHealth } = require("./lib/streamx-health");

const SOURCE_PATH = "/eventos.json";
const CACHE_MAX_AGE = 60;
const STALE_WHILE_REVALIDATE = 300;
const ERROR_CACHE_CONTROL = "no-store";
const MEMORY_TTL_MS = CACHE_MAX_AGE * 1000;
const REQUEST_TIMEOUT_MS = 8000;
const STALE_REQUEST_TIMEOUT_MS = 3000;
const PERSISTENT_MAX_AGE = 24 * 60 * 60_000;

const BASE_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, OPTIONS",
  "access-control-allow-headers": "Content-Type",
  "content-type": "application/json; charset=utf-8",
};

let cachedBody = "";
let cachedAt = 0;

function makeHeaders(extra = {}) {
  return {
    ...BASE_HEADERS,
    "cache-control": `public, max-age=0, s-maxage=${CACHE_MAX_AGE}, stale-while-revalidate=${STALE_WHILE_REVALIDATE}`,
    ...extra,
  };
}

function makeErrorHeaders(extra = {}) {
  return {
    ...BASE_HEADERS,
    "cache-control": ERROR_CACHE_CONTROL,
    ...extra,
  };
}

function hasForceRefresh(event) {
  return Boolean(event.queryStringParameters?.v || event.queryStringParameters?.refresh);
}

function isMemoryCacheFresh() {
  return cachedBody && Date.now() - cachedAt < MEMORY_TTL_MS;
}

async function fetchSource(timeoutMs, forceRefresh, store) {
  const { data, origin, origins } = await fetchStreamxJson(SOURCE_PATH, {
    timeoutMs,
    forceRefresh,
    isValid: (value) => Array.isArray(value?.sports),
  });
  const list = (value) => Array.isArray(value) ? value : [];
  const events = data.sports.flatMap((sport) => list(sport?.leagues).flatMap((league) => list(league?.events))).filter(Boolean);
  const links = events.flatMap((event) => list(event.servers).map((server) => server?.url).filter(Boolean));
  const health = await streamxHealth(store, "events", origin, origins, links);
  const responseBody = JSON.stringify({ ...data, streamxOrigin: origin, health });
  cachedBody = responseBody;
  cachedAt = Date.now();
  await writeRecord(store, "streamx/events", { body: responseBody, cachedAt });

  return { statusCode: 200, headers: makeHeaders({ "x-cache": "origin" }), body: responseBody };
}

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers: makeHeaders(), body: "" };
  }

  if (event.httpMethod !== "GET") {
    return {
      statusCode: 405,
      headers: makeErrorHeaders({ allow: "GET, OPTIONS" }),
      body: JSON.stringify({ error: "method_not_allowed" }),
    };
  }

  const forceRefresh = hasForceRefresh(event);
  const store = openStore(event, "mundial-provider-catalogs");

  if (!forceRefresh && isMemoryCacheFresh()) {
    return {
      statusCode: 200,
      headers: makeHeaders({
        "x-cache": "memory",
        age: String(Math.floor((Date.now() - cachedAt) / 1000)),
      }),
      body: cachedBody,
    };
  }

  const persisted = await readRecord(store, "streamx/events");
  if (!forceRefresh && persisted?.body && Date.now() - persisted.cachedAt < MEMORY_TTL_MS) {
    return { statusCode: 200, headers: makeHeaders({ "x-cache": "persistent" }), body: persisted.body };
  }

  try {
    const timeoutMs = cachedBody && !forceRefresh ? STALE_REQUEST_TIMEOUT_MS : REQUEST_TIMEOUT_MS;
    return await fetchSource(timeoutMs, forceRefresh, store);
  } catch (error) {
    const saved = cachedBody && cachedAt >= (persisted?.cachedAt || 0) ? { body: cachedBody, cachedAt } : persisted;
    if (saved?.body && Date.now() - saved.cachedAt < PERSISTENT_MAX_AGE) {
      return {
        statusCode: 200,
        headers: makeHeaders({
          "x-cache": "stale",
          age: String(Math.floor((Date.now() - saved.cachedAt) / 1000)),
        }),
        body: JSON.stringify({ ...JSON.parse(saved.body), diagnostics: { events: "stale" } }),
      };
    }

    const timedOut = error.name === "AbortError" || error.name === "TimeoutError";
    return {
      statusCode: timedOut ? 504 : (error.status || 502),
      headers: makeErrorHeaders({ "x-cache": "miss" }),
      body: JSON.stringify({ error: timedOut ? "streamx_events_timeout" : "streamx_events_unreachable" }),
    };
  }
};
