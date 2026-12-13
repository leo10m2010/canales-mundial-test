const { publicHttps } = require("./provider-media");
const { recordHost, saveDomains, combineDomains } = require("./provider-domains");
const { getAllowedStreamxOrigin } = require("./streamx-domain");

async function streamxHealth(store, kind, origin, origins, links) {
  const now = Date.now();
  const hosts = new Map();
  for (const value of [...new Set([origin, ...origins]), ...links].slice(0, 4000)) {
    const url = typeof value === "string" && publicHttps(value);
    if (url) recordHost(hosts, url.hostname);
  }
  const domainRows = await saveDomains(store, "streamx", kind, hosts, now);
  const approved = [...hosts.keys()].filter((host) => getAllowedStreamxOrigin("https://" + host));
  const domains = combineDomains("streamx", [domainRows], approved, now);
  return { checkedAt: now, updatedAt: now, authorizedHosts: approved,
    sources: { identified: links.length, domains, pendingHosts: domains.filter(({ status }) => status === "pending").map(({ host }) => host) },
    [kind === "events" ? "api" : "catalog"]: origin + (kind === "events" ? "/eventos.json" : "/canales/canales.json") };
}

module.exports = { streamxHealth };
