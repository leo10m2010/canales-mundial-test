const { createHash } = require("node:crypto");
const { publicHttps, validatePublication, filterAvailableMedia } = require("./lib/provider-media");
const { openStore, readRecord, writeRecord } = require("./lib/persistent-cache");

const builtIn = [
  { id: "streamx", name: "StreamX-HD", directory: "https://streamveri.xyz/", refreshSeconds: 120 },
  { id: "futbol-libre", name: "Fútbol Libre", api: "https://agenda18.com/agenda.json",
    catalog: "https://futbollibreshoy.pe/", mirror: "https://futbollibreya.pe/", refreshSeconds: 60 },
  { id: "thesportsdb", name: "TheSportsDB", api: "https://www.thesportsdb.com/docs_api_guide", refreshSeconds: 300 },
];
const cache = new Map();
const pending = new Map();

function string(value, limit = 180) {
  return typeof value === "string" ? value.trim().slice(0, limit) : Number.isSafeInteger(value) ? String(value) : "";
}

function getConfiguredProviders() {
  const ids = new Set(builtIn.map((provider) => provider.id));
  const names = new Set([...builtIn.map((provider) => provider.name), "Web", "__proto__", "constructor", "prototype"].map((name) => name.toLowerCase()));
  const configured = JSON.parse(process.env.MUNDIAL_PROVIDERS || "[]");
  if (!Array.isArray(configured)) throw new Error("invalid_config");
  return configured.slice(0, 6).flatMap((entry) => {
    const id = string(entry?.id, 50);
    const name = string(entry?.name, 50);
    const url = publicHttps(entry?.url);
    if (!/^[a-z][a-z0-9-]+$/.test(id) || !name || !url || ids.has(id) || names.has(name.toLowerCase()) || entry.enabled === false) return [];
    ids.add(id);
    names.add(name.toLowerCase());
    const hosts = Array.isArray(entry.playbackHosts) ? entry.playbackHosts : [];
    const playbackHosts = new Set(hosts.flatMap((host) => {
      const value = string(host).toLowerCase();
      return publicHttps("https://" + value)?.host === value ? [value] : [];
    }));
    const refreshSeconds = Math.min(3600, Math.max(60, Number(entry.refreshSeconds) || 300));
    return [{ id, name, url: url.href, api: url.origin + url.pathname, refreshSeconds, playbackHosts }];
  });
}

function normalizeFeed(payload, provider) {
  if (!Array.isArray(payload?.events) && !Array.isArray(payload?.channels)) throw new Error("invalid_feed");
  const inventory = { identified: 0, pending: new Set() };
  function source(record) {
    const id = string(record?.id);
    const name = string(record?.name);
    if (!id || !name) return null;
    return { id, name, language: string(record.language), embed: validatePublication(record.source, provider.playbackHosts, inventory) };
  }
  function unique(items, normalize, limit) {
    return [...new Map((Array.isArray(items) ? items.slice(0, limit) : []).map(normalize)
      .filter(Boolean).map((item) => [item.id, item])).values()];
  }
  const events = unique(payload.events, (event) => {
    const id = string(event?.id);
    const title = string(event?.title);
    const time = Date.parse(event?.startsAt);
    if (!id || !title || !Number.isFinite(time)) return null;
    return { id, title, startsAt: new Date(time).toISOString(), sport: string(event.sport),
      league: string(event.league), country: string(event.country), channelOptions: unique(event.channelOptions, source, 12) };
  }, 150);
  const channels = unique(payload.channels, source, 250);
  return { events, channels, sources: { identified: inventory.identified, pendingHosts: [...inventory.pending] } };
}

function usable(result) {
  if (!result) return null;
  // Expired authorizations never become playable through the last-valid cache.
  const option = (entry) => entry.embed?.expiresAt && !(new Date(entry.embed.expiresAt).getTime() > Date.now())
    ? { ...entry, embed: undefined } : entry;
  return { ...result, channels: result.channels.map(option),
    events: result.events.map((event) => ({ ...event, channelOptions: event.channelOptions.map(option) })) };
}

async function loadProvider(provider, store) {
  const key = provider.id + "/" + createHash("sha256").update(JSON.stringify([
    provider.url, ...provider.playbackHosts,
  ])).digest("hex").slice(0, 24);
  let previous = cache.get(key) || await readRecord(store, key);
  if (previous && Date.now() - previous.updatedAt < provider.refreshSeconds * 1000) return usable(previous);
  if (!pending.has(key)) {
    pending.set(key, (async () => {
      try {
        const response = await fetch(provider.url, { redirect: "error", signal: AbortSignal.timeout(3500) });
        if (!response.ok || !/application\/json/i.test(response.headers.get("content-type") || "")) throw new Error("unavailable");
        const result = normalizeFeed(await response.json(), provider);
        result.sources.unavailable = await filterAvailableMedia(result.events, result.channels);
        const latest = { ...result, state: "current", updatedAt: Date.now() };
        cache.set(key, latest);
        await writeRecord(store, key, latest);
        return usable(latest);
      } catch {
        if (previous && Date.now() - previous.updatedAt < 24 * 60 * 60_000) {
          // Metadata can outlive a provider outage. A stale feed cannot confirm playback rights or availability.
          return usable({ ...previous, state: "stale",
            events: previous.events.map((event) => ({ ...event, channelOptions: event.channelOptions.map(({ embed, ...rest }) => rest) })),
            channels: previous.channels.map(({ embed, ...rest }) => rest) });
        }
        return { state: "unavailable", events: [], channels: [], updatedAt: null, sources: { identified: 0, pendingHosts: [] } };
      }
    })().finally(() => pending.delete(key)));
  }
  return pending.get(key);
}

exports.handler = async (event) => {
  const headers = { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=0, s-maxage=60" };
  if (event.httpMethod !== "GET") return { statusCode: 405, headers: { ...headers, allow: "GET" }, body: "{}" };
  let configured = [];
  let configurationError = false;
  try { configured = getConfiguredProviders(); } catch { configurationError = true; }
  const store = configured.length ? openStore(event, "mundial-provider-catalogs") : null;
  const feeds = await Promise.all(configured.map(async ({ url, playbackHosts, ...entry }) => ({
    ...entry, authorizedHosts: [...playbackHosts], ...await loadProvider({ ...entry, url, playbackHosts }, store),
  })));
  const providers = builtIn.map((provider) => provider.id === "futbol-libre"
    ? { ...provider, authorizedHosts: (process.env.FUTBOL_LIBRE_EMBED_HOSTS || "").split(/[\s,]+/).filter((host) =>
      publicHttps("https://" + host)?.host === host) } : provider);
  return { statusCode: 200, headers, body: JSON.stringify({ providers, feeds, configurationError }) };
};
