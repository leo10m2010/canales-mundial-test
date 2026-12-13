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

async function readResource(key, ttl, maxAge, store, load) {
  const now = Date.now();
  const resource = resources.get(key) || {};
  resources.set(key, resource);
  if (resource.pending) return resource.pending;
  if (resource.last && now - resource.last.checkedAt < ttl) return resourceView(resource.last, now, maxAge);
  resource.pending = (async () => {
    const saved = await readRecord(store, key);
    const previous = (saved?.checkedAt || 0) > (resource.last?.checkedAt || 0) ? saved : resource.last;
    if (previous && now - previous.checkedAt < ttl) {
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
      const message = error.message;
      next = { ...previous, error: /^(?:http_\d{3}|invalid_[a-z_]+)$/.test(message) ? message : "request_failed" };
    }
    resource.last = { ...next, checkedAt: now };
    await writeRecord(store, key, resource.last);
    return resourceView(resource.last, Date.now(), maxAge);
  })().finally(() => { resource.pending = null; });
  return resource.pending;
}

module.exports = { fetchJson, readResource, stableId };
