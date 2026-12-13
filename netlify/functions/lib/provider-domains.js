const { readRecord, writeRecord } = require("./persistent-cache");

const inactiveAfter = 7 * 24 * 60 * 60_000;

function inventory() {
  return { identified: 0, pending: new Set(), hosts: new Map() };
}

function recordHost(hosts, host) {
  if (hosts && (hosts.has(host) || hosts.size < 100)) hosts.set(host, (hosts.get(host) || 0) + 1);
}

function storedDomains(previous, hosts, now) {
  const history = new Map((previous || []).map((row) => [row.host, { ...row, references: 0 }]));
  for (const [host, references] of hosts) {
    history.set(host, { host, references, firstSeenAt: history.get(host)?.firstSeenAt || now, lastSeenAt: now });
  }
  return [...history.values()].sort((a, b) => b.lastSeenAt - a.lastSeenAt || b.references - a.references).slice(0, 100);
}

async function saveDomains(store, provider, kind, hosts, now) {
  const key = "domains/" + provider + "/" + kind;
  const rows = storedDomains(await readRecord(store, key), hosts, now);
  await writeRecord(store, key, rows);
  return rows;
}

function policy(provider) {
  try {
    const data = JSON.parse(process.env.MUNDIAL_PROVIDER_DOMAIN_POLICY || "{}");
    const configured = Object.hasOwn(data, provider) ? data[provider] : {};
    const hosts = (list) => new Set(Array.isArray(list) ? list.filter((host) =>
      typeof host === "string" && /^(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]*$/.test(host)) : []);
    return { approved: hosts(configured?.approved), rejected: hosts(configured?.rejected) };
  } catch {
    return { approved: new Set(), rejected: new Set() };
  }
}

function combineDomains(provider, rows, authorized = [], now = Date.now()) {
  const { approved, rejected } = policy(provider);
  const domains = new Map();
  for (const row of rows.flat()) {
    if (!row?.host) continue;
    const previous = domains.get(row.host);
    const entry = { provider, ...row };
    if (previous) {
      entry.firstSeenAt = Math.min(row.firstSeenAt, previous.firstSeenAt);
      entry.lastSeenAt = Math.max(row.lastSeenAt, previous.lastSeenAt);
      entry.references += previous.references;
    }
    domains.set(entry.host, entry);
  }
  return [...domains.values()].map((row) => ({
    ...row,
    status: rejected.has(row.host) ? "rejected" : now - row.lastSeenAt >= inactiveAfter ? "inactive"
      : approved.has(row.host) || authorized.includes(row.host) ? "approved" : "pending",
  })).sort((a, b) => a.host.localeCompare(b.host));
}

module.exports = { inventory, recordHost, storedDomains, saveDomains, combineDomains, policy };
