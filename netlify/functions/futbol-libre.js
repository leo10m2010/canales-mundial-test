const { fetchAgenda, fetchCatalog } = require("./lib/futbol-libre");

const HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, OPTIONS",
  "content-type": "application/json; charset=utf-8",
};
const CACHE = {
  events: { load: fetchAgenda, ttl: 60_000, maxAge: 20 * 60_000 },
  channels: { load: fetchCatalog, ttl: 5 * 60_000, maxAge: 24 * 60 * 60_000 },
};

async function loadMetadata(cache, refresh) {
  if (!refresh && cache.value && Date.now() - cache.loadedAt < cache.ttl) {
    return { value: cache.value, loadedAt: cache.loadedAt, fresh: true };
  }

  if (!cache.pending) {
    cache.pending = cache.load().then((value) => {
      cache.value = value;
      cache.loadedAt = Date.now();
      return { value, loadedAt: cache.loadedAt, fresh: true };
    }).catch(() => ({
      value: Date.now() - cache.loadedAt < cache.maxAge ? cache.value : null,
      loadedAt: cache.loadedAt,
      fresh: false,
    })).finally(() => { cache.pending = null; });
  }
  return cache.pending;
}

function getStatus(result) {
  if (!result.value) return "unavailable";
  return result.fresh ? "current" : "stale";
}

exports.handler = async (event) => {
  const headers = { ...HEADERS, "cache-control": "no-store" };
  if (event.httpMethod === "OPTIONS") return { statusCode: 204, headers, body: "" };
  if (event.httpMethod !== "GET") {
    return {
      statusCode: 405,
      headers: { ...headers, allow: "GET, OPTIONS" },
      body: JSON.stringify({ error: "method_not_allowed" }),
    };
  }

  const refresh = Boolean(event.queryStringParameters?.v || event.queryStringParameters?.refresh);
  const [events, channels] = await Promise.all([
    loadMetadata(CACHE.events, refresh),
    loadMetadata(CACHE.channels, refresh),
  ]);
  if (!events.value && !channels.value) {
    return {
      statusCode: 502, headers,
      body: JSON.stringify({ error: "futbol_libre_unavailable", diagnostics: { events: "unavailable", channels: "unavailable" } }),
    };
  }
  if (events.fresh && channels.fresh) {
    headers["cache-control"] = "public, max-age=0, s-maxage=60, stale-while-revalidate=120";
  }
  return {
    statusCode: 200,
    headers,
    body: JSON.stringify({
      events: events.value,
      eventsUpdatedAt: events.value ? events.loadedAt : null,
      channels: channels.value,
      diagnostics: { events: getStatus(events), channels: getStatus(channels) },
    }),
  };
};
