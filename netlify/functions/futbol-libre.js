const { fetchAgenda, fetchCatalog } = require("./lib/futbol-libre");
const { filterAvailableMedia } = require("./lib/provider-media");
const { openStore, readRecord, writeRecord } = require("./lib/persistent-cache");

const HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, OPTIONS",
  "content-type": "application/json; charset=utf-8",
};
const CACHE = {
  events: { load: fetchAgenda, ttl: 60_000, maxAge: 20 * 60_000 },
  channels: { load: fetchCatalog, ttl: 5 * 60_000, maxAge: 24 * 60 * 60_000 },
};

async function loadMetadata(cache, refresh, store, kind) {
  if (!refresh && cache.value && Date.now() - cache.loadedAt < cache.ttl) {
    return { value: cache.value, loadedAt: cache.loadedAt, fresh: true, sources: cache.sources };
  }

  if (!cache.pending) {
    const key = "futbol-libre/" + kind;
    const inventory = { identified: 0, pending: new Set() };
    cache.pending = cache.load(inventory).then(async (value) => {
      const unavailable = kind === "events" ? await filterAvailableMedia(value, []) : await filterAvailableMedia([], value);
      const sources = { identified: inventory.identified, pendingHosts: [...inventory.pending], unavailable };
      cache.value = value;
      cache.loadedAt = Date.now();
      cache.sources = sources;
      const snapshot = { value, loadedAt: cache.loadedAt, fresh: true, sources };
      await writeRecord(store, key, snapshot);
      return snapshot;
    }).catch(async () => {
      const saved = cache.value ? cache : await readRecord(store, key);
      return { value: saved && Date.now() - saved.loadedAt < cache.maxAge ? saved.value : null,
        loadedAt: saved?.loadedAt, sources: saved?.sources, fresh: false };
    }).finally(() => { cache.pending = null; });
  }
  return cache.pending;
}

function getStatus(result) {
  if (!result.value) return "unavailable";
  return result.fresh ? "current" : "stale";
}

function currentOption(option, fresh) {
  if (!option.embed || (fresh && (!option.embed.expiresAt || new Date(option.embed.expiresAt).getTime() > Date.now()))) return option;
  const { embed, ...metadata } = option;
  return metadata;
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
  const store = openStore(event, "mundial-provider-catalogs");
  const [events, channels] = await Promise.all([
    loadMetadata(CACHE.events, refresh, store, "events"),
    loadMetadata(CACHE.channels, refresh, store, "channels"),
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
      events: events.value?.map((event) => ({ ...event,
        channelOptions: event.channelOptions.map((option) => currentOption(option, events.fresh)) })) ?? null,
      eventsUpdatedAt: events.value ? events.loadedAt : null,
      channels: channels.value?.map((option) => currentOption(option, channels.fresh)) ?? null,
      diagnostics: { events: getStatus(events), channels: getStatus(channels) },
      sources: {
        identified: (events.sources?.identified || 0) + (channels.sources?.identified || 0),
        pendingHosts: [...new Set([...(events.sources?.pendingHosts || []), ...(channels.sources?.pendingHosts || [])])],
        unavailable: (events.sources?.unavailable || 0) + (channels.sources?.unavailable || 0),
      },
    }),
  };
};
