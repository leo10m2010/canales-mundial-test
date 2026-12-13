const { createHash } = require("node:crypto");
const { fetchPublic } = require("./public-fetch");
const { readRecord, writeRecord } = require("./persistent-cache");
const { inventory, storedDomains } = require("./provider-domains");
const { readBytes } = require("./sports/artwork");

const resources = new Map();

function stableId(...values) {
  return createHash("sha256").update(JSON.stringify(values)).digest("hex").slice(0, 24);
}

async function fetchJson(url) {
  const response = await fetchPublic(url, { signal: AbortSignal.timeout(3800), headers: { accept: "application/json" } });
  if (!response.ok || !/^application\/json\b/i.test(response.headers.get("content-type") || "")) {
    await response.body?.cancel();
    throw new Error(response.ok ? "invalid_content_type" : "http_" + response.status);
  }
  return JSON.parse((await readBytes(response, 1024 * 1024)).toString("utf8"));
}

function resourceView(record, now, maxAge) {
  const usable = record?.updatedAt != null && now - record.updatedAt < maxAge;
  return { ...record, items: usable ? record.items : [], state: usable ? record.error ? "stale" : "current" : "unavailable" };
}

function recentlyChecked(record, now, ttl) {
  return record && now - record.checkedAt < (record.error ? Math.min(ttl, 60_000) : ttl);
}

function errorCode(error) {
  if (/^(?:http_\d{3}|invalid_[a-z_]+)$/.test(error.message)) return error.message;
  if (error.name === "TimeoutError" || error.cause?.code === "UND_ERR_CONNECT_TIMEOUT") return "connection_timeout";
  if (error instanceof SyntaxError) return "invalid_json";
  const code = error.cause?.code;
  if (code === "NON_PUBLIC_DESTINATION") return "destination_rejected";
  if (["ENOTFOUND", "EAI_AGAIN"].includes(code)) return "dns_error";
  return "request_failed";
}

async function readResource(key, ttl, maxAge, store, load) {
  const now = Date.now();
  const resource = resources.get(key) || {};
  resources.set(key, resource);
  if (resource.pending) return resource.pending;
  if (recentlyChecked(resource.last, now, ttl)) return resourceView(resource.last, now, maxAge);
  resource.pending = (async () => {
    const saved = await readRecord(store, key);
    const previous = (saved?.checkedAt || 0) > (resource.last?.checkedAt || 0) ? saved : resource.last;
    if (recentlyChecked(previous, now, ttl)) {
      resource.last = previous;
      return resourceView(previous, now, maxAge);
    }
    const sources = inventory();
    let next;
    try {
      const loaded = await load(sources);
      next = { ...loaded, updatedAt: Date.now(), identified: sources.identified,
        domains: storedDomains(previous?.domains, sources.hosts, now) };
    } catch (error) {
      next = { ...previous, error: errorCode(error) };
    }
    resource.last = { ...next, checkedAt: now };
    await writeRecord(store, key, resource.last);
    return resourceView(resource.last, Date.now(), maxAge);
  })().finally(() => { resource.pending = null; });
  return resource.pending;
}

module.exports = { fetchJson, readResource, stableId };
