const DEFAULT_SITE = "https://mundialplus.netlify.app";
const { fetchPublic } = require("./public-fetch");
const { recordHost } = require("./provider-domains");
const checked = new Map();

function publicHttps(value, base) {
  try {
    const url = new URL(value, base);
    if (url.protocol === "https:" && !url.port && !url.username && !url.password
      && /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*$/i.test(url.hostname)
      && !/\.(?:local|localhost|internal|test)$/i.test(url.hostname)) return url;
  } catch {
    // Invalid or private-looking destinations are excluded.
  }
  return null;
}

function describeMedia(url, allowedHosts, inventory) {
  if (!url) return false;
  inventory.identified++;
  recordHost(inventory.hosts, url.hostname);
  if (allowedHosts.has(url.hostname)) return true;
  if (inventory.pending.size < 40) inventory.pending.add(url.hostname);
  return false;
}

function validatePublication(value, allowedHosts, inventory) {
  const raw = typeof value?.url === "string" ? value.url.trim() : "";
  const url = publicHttps(raw);
  if (!describeMedia(url, allowedHosts, inventory)) return null;
  const kind = /\.m3u8$/i.test(url.pathname) ? "hls" : "embed";
  if (value.type && value.type !== kind) return null;
  if (value.expiresAt !== undefined && (!value.expiresAt || !(new Date(value.expiresAt).getTime() > Date.now()))) return null;
  return { originalUrl: raw, decodedUrl: url.href, type: kind, expiresAt: value.expiresAt };
}

async function checkAvailability(source) {
  const key = source.decodedUrl;
  const site = publicHttps(process.env.MUNDIAL_SITE_URL)?.origin || DEFAULT_SITE;
  const previous = checked.get(key);
  if (previous?.until > Date.now()) return previous.promise;
  const promise = (async () => {
    try {
      const options = { redirect: "error", signal: AbortSignal.timeout(2200) };
      let response = await fetchPublic(key, { ...options, method: "HEAD" });
      if (response.status === 405 || response.status === 501) {
        response = await fetchPublic(key, options);
        if (response.body) await response.body.cancel();
      }
      if (!response.ok) return false;
      const mime = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
      if (source.type === "hls") {
        const cors = response.headers.get("access-control-allow-origin");
        return ["application/vnd.apple.mpegurl", "application/x-mpegurl", "audio/mpegurl"].includes(mime)
          && (cors === "*" || cors === site);
      }
      const csp = response.headers.get("content-security-policy") || "";
      const framePolicies = Array.from(csp.matchAll(/(?:^|[;,])\s*frame-ancestors\s+([^;,]+)/gi), (match) => match[1].trim().split(/\s+/));
      const sameOrigin = new URL(key).origin === site;
      const xfo = (response.headers.get("x-frame-options") || "").trim().toLowerCase();
      return ["text/html", "application/xhtml+xml"].includes(mime)
        && (!xfo || (xfo === "sameorigin" && sameOrigin))
        && framePolicies.every((policy) => policy.includes(site) || policy.includes("*") || (sameOrigin && policy.includes("'self'")));
    } catch {
      return false;
    }
  })();
  checked.set(key, { until: Date.now() + 120_000, promise });
  if (checked.size > 300) checked.delete(checked.keys().next().value);
  return promise;
}

async function filterAvailableMedia(events, channels) {
  const options = [...events.flatMap((event) => event.channelOptions), ...channels];
  const candidates = new Map(options.filter((option) => option.embed).map((option) => [option.embed.decodedUrl, option.embed]));
  const approved = new Set();
  const recent = [...candidates].filter(([url]) => checked.get(url)?.until > Date.now());
  await Promise.all(recent.map(async ([url]) => {
    if (await checked.get(url)?.promise) approved.add(url);
  }));
  const entries = [...candidates].filter(([url]) => !(checked.get(url)?.until > Date.now()))
    .sort(([first], [second]) => (checked.get(first)?.until || 0) - (checked.get(second)?.until || 0)).slice(0, 24);
  for (let index = 0; index < entries.length; index += 12) {
    await Promise.all(entries.slice(index, index + 12).map(async ([url, source]) => {
      if (await checkAvailability(source)) approved.add(url);
    }));
  }
  for (const option of options) {
    if (option.embed && !approved.has(option.embed.decodedUrl)) delete option.embed;
  }
  return candidates.size - approved.size;
}

module.exports = { publicHttps, describeMedia, validatePublication, filterAvailableMedia };
