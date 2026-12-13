const { fetchAgenda, fetchCatalog, getAuthorizedEmbedHosts } = require("./lib/futbol-libre");
const { filterAvailableMedia, publicHttps } = require("./lib/provider-media");
const { openStore, readRecord, writeRecord } = require("./lib/persistent-cache");
const { inventory: createInventory, combineDomains, saveDomains } = require("./lib/provider-domains");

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
  const ttl = refresh ? 15_000 : cache.ttl;
  if (cache.snapshot && Date.now() - cache.snapshot.checkedAt < ttl) return cache.snapshot;

  if (!cache.pending) {
    const key = "futbol-libre/" + kind;
    const inventory = createInventory();
    cache.pending = (async () => {
      const checkedAt = Date.now();
      const saved = await readRecord(store, key);
      if (saved?.checkedAt && checkedAt - saved.checkedAt < ttl) return saved;
      try {
        const value = await cache.load(inventory);
        const unavailable = kind === "events"
          ? await filterAvailableMedia(value, [], { reportReasons: true })
          : await filterAvailableMedia([], value, { reportReasons: true });
        const domains = await saveDomains(store, "futbol-libre", kind, inventory.hosts, checkedAt);
        const sources = { identified: inventory.identified, pendingHosts: [...inventory.pending], unavailable, domains };
        const snapshot = { value, loadedAt: Date.now(), checkedAt, fresh: true, sources };
        await writeRecord(store, key, snapshot);
        return snapshot;
      } catch (error) {
        const previous = cache.snapshot?.loadedAt >= (saved?.loadedAt || 0) ? cache.snapshot : saved;
        const snapshot = { value: previous && checkedAt - previous.loadedAt < cache.maxAge ? previous.value : null,
          loadedAt: previous?.loadedAt, sources: previous?.sources, fresh: false, checkedAt,
          error: /^futbol_libre_\w+$/.test(error.message) ? error.message : "request_failed" };
        await writeRecord(store, key, snapshot);
        return snapshot;
      }
    })().then((snapshot) => (cache.snapshot = snapshot)).finally(() => { cache.pending = null; });
  }
  return cache.pending;
}

function getStatus(result) {
  if (!result.value) return "unavailable";
  return result.fresh ? "current" : "stale";
}

function currentOption(option, fresh, approved) {
  if (!option.embed || (fresh && approved.has(publicHttps(option.embed.decodedUrl)?.hostname)
    && (!option.embed.expiresAt || new Date(option.embed.expiresAt).getTime() > Date.now()))) return option;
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
  const approved = getAuthorizedEmbedHosts();
  const domains = combineDomains("futbol-libre", [events.sources?.domains || [], channels.sources?.domains || []], [...approved]);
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
        channelOptions: event.channelOptions.map((option) => currentOption(option, events.fresh, approved)) })) ?? null,
      eventsUpdatedAt: events.value ? events.loadedAt : null,
      channels: channels.value?.map((option) => currentOption(option, channels.fresh, approved)) ?? null,
      channelsUpdatedAt: channels.value ? channels.loadedAt : null,
      checkedAt: Math.max(events.checkedAt, channels.checkedAt),
      diagnostics: { events: getStatus(events), channels: getStatus(channels), errors: [events.error, channels.error].filter(Boolean) },
      sources: {
        identified: (events.sources?.identified || 0) + (channels.sources?.identified || 0),
        pendingHosts: domains.length ? domains.filter(({ status }) => status === "pending").map(({ host }) => host)
          : [...new Set([...(events.sources?.pendingHosts || []), ...(channels.sources?.pendingHosts || [])])],
        domains,
        unavailable: (events.sources?.unavailable || 0) + (channels.sources?.unavailable || 0),
      },
    }),
  };
};
