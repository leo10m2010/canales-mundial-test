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
      if (!response.ok) return "http_" + response.status;
      const mime = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
      if (source.type === "hls") {
        if (!["application/vnd.apple.mpegurl", "application/x-mpegurl", "audio/mpegurl"].includes(mime)) return "invalid_media_type";
        const cors = response.headers.get("access-control-allow-origin");
        return cors === "*" || cors === site ? "" : "cors_denied";
      }
      if (!["text/html", "application/xhtml+xml"].includes(mime)) return "invalid_media_type";
      const csp = response.headers.get("content-security-policy") || "";
      const framePolicies = Array.from(csp.matchAll(/(?:^|[;,])\s*frame-ancestors\s+([^;,]+)/gi), (match) => match[1].trim().split(/\s+/));
      const sameOrigin = new URL(key).origin === site;
      const xfo = (response.headers.get("x-frame-options") || "").trim().toLowerCase();
      const frameAllowed = (!xfo || (xfo === "sameorigin" && sameOrigin))
        && framePolicies.every((policy) => policy.includes(site) || policy.includes("*") || (sameOrigin && policy.includes("'self'")));
      return frameAllowed ? "" : "iframe_denied";
    } catch {
      return "media_request_failed";
    }
  })();
  checked.set(key, { until: Date.now() + 120_000, promise });
  if (checked.size > 300) checked.delete(checked.keys().next().value);
  return promise;
}

async function filterAvailableMedia(events, channels, { reportReasons = false } = {}) {
  const options = [...events.flatMap((event) => event.channelOptions), ...channels];
  const candidates = new Map(options.filter((option) => option.embed).map((option) => [option.embed.decodedUrl, option.embed]));
  const results = new Map();
  const recent = [...candidates].filter(([url]) => checked.get(url)?.until > Date.now());
  await Promise.all(recent.map(async ([url]) => {
    const result = checked.get(url)?.promise;
    if (result) results.set(url, await result);
  }));
  const entries = [...candidates].filter(([url]) => !(checked.get(url)?.until > Date.now()))
    .sort(([first], [second]) => (checked.get(first)?.until || 0) - (checked.get(second)?.until || 0)).slice(0, 24);
  for (let index = 0; index < entries.length; index += 12) {
    await Promise.all(entries.slice(index, index + 12).map(async ([url, source]) => {
      results.set(url, await checkAvailability(source));
    }));
  }
  for (const option of options) {
    if (!option.embed) continue;
    const reason = results.get(option.embed.decodedUrl) ?? "not_checked";
    if (!reason) continue;
    if (reportReasons) option.playbackUnavailable = reason;
    delete option.embed;
  }
  return candidates.size - [...results.values()].filter((reason) => reason === "").length;
}

module.exports = { publicHttps, describeMedia, validatePublication, filterAvailableMedia };
