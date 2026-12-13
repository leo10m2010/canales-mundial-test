const { publicHttps, describeMedia } = require("./provider-media");
const { policy } = require("./provider-domains");
const { fold } = require("../../../team-identity");

const SITES = ["https://futbollibreshoy.pe/", "https://futbollibreya.pe/"];
const SITE_HOSTS = new Set(SITES.map((site) => new URL(site).hostname));
const AGENDA_URL = "https://agenda18.com/agenda.json";
const LOGO_ORIGIN = "https://img.agenda18.com";
const PERU_OFFSET = "-05:00";
const TIMEOUT_MS = 3000;

function text(value) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

function parseJson(value) {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function publicImageUrl(value) {
  const source = text(value);
  if (!source) return "";
  try {
    const image = new URL(source, LOGO_ORIGIN);
    if (image.origin === LOGO_ORIGIN && !image.username && !image.password
      && /^\/uploads\/[\w.-]+\.(?:webp|png|gif|jpe?g|svg|avif)$/i.test(image.pathname)) {
      return image.origin + image.pathname;
    }
  } catch {
    // A malformed image does not invalidate its event or channel.
  }
  return "";
}

function parseEmbedUrl(value, base) {
  if (!value || /[\s\\\u0000-\u001f\u007f<>]/u.test(value)) return null;
  try {
    const url = new URL(value, base);
    if (url.protocol === "https:" && !url.username && !url.password && !url.port) return url;
  } catch {
    // A malformed link does not invalidate its channel.
  }
  return null;
}

function decodeBase64Url(value) {
  const encoded = value.replace(/-/g, "+").replace(/_/g, "/");
  const bytes = Buffer.from(encoded, "base64");
  const canonical = bytes.toString("base64");
  if (encoded !== canonical && encoded !== canonical.replace(/=+$/, "")) return "";
  const decoded = bytes.toString("utf8");
  return Buffer.from(decoded, "utf8").equals(bytes) ? decoded : "";
}

function getAuthorizedEmbedHosts() {
  const { rejected } = policy("futbol-libre");
  return new Set((process.env.FUTBOL_LIBRE_EMBED_HOSTS || "").toLowerCase().split(/[\s,]+/)
    .filter((host) => publicHttps("https://" + host)?.hostname === host && !rejected.has(host)));
}

function normalizeEmbed(value, authorizedHosts, inventory, expiresAt) {
  if (typeof value !== "string") return null;
  const originalUrl = value.trim();
  const original = parseEmbedUrl(originalUrl, SITES[0]);
  if (!original) return null;

  // URLSearchParams would interpret an unescaped Base64 "+" as a space.
  const tokens = new URLSearchParams(original.search.replace(/\+/g, "%2B")).getAll("r");
  let target = original;
  if (tokens.length) {
    if (tokens.length !== 1
      || (!SITE_HOSTS.has(original.hostname) && !authorizedHosts.has(original.hostname))) return null;
    target = parseEmbedUrl(decodeBase64Url(tokens[0]), original);
  }
  if (!describeMedia(target && publicHttps(target.href), authorizedHosts, inventory)) return null;
  if (expiresAt !== undefined && (!expiresAt || !(new Date(expiresAt).getTime() > Date.now()))) return null;
  return {
    originalUrl,
    decodedUrl: target.href,
    type: /\.m3u8$/i.test(target.pathname) ? "hls" : "embed",
    expiresAt,
  };
}

function normalizeChannelOptions(embeds, authorizedHosts, inventory) {
  if (!Array.isArray(embeds)) return [];
  const options = new Map();
  for (const entry of embeds) {
    const { embed_name: name, idioma: language, embed_iframe: embedUrl } = entry?.attributes || {};
    const label = text(name);
    const id = Number.isSafeInteger(entry?.id) ? String(entry.id) : text(entry?.id);
    if (!id || !label) continue;
    const embed = normalizeEmbed(embedUrl, authorizedHosts, inventory, entry.attributes?.expiresAt);
    const option = { id, name: label, language: text(language) };
    if (embed) option.embed = embed;
    options.set(id, option);
  }
  return [...options.values()];
}

function toStartTime(day, time) {
  const date = text(day);
  const hour = text(time);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)
    || !/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(hour)) return "";

  const calendarDay = new Date(`${date}T00:00:00Z`);
  if (!Number.isFinite(calendarDay.getTime()) || calendarDay.toISOString().slice(0, 10) !== date) return "";

  return new Date(`${date}T${hour}${hour.length === 5 ? ":00" : ""}${PERU_OFFSET}`).toISOString();
}

function normalizeAgenda(payload, inventory) {
  const items = Array.isArray(payload) ? payload : payload?.data;
  if (!Array.isArray(items)) throw new Error("futbol_libre_invalid_agenda");

  const authorizedHosts = getAuthorizedEmbedHosts();
  const events = new Map();
  for (const item of items) {
    const data = item?.attributes || item;
    const id = item?.id;
    const description = text(data?.diary_description);
    const startsAt = toStartTime(data?.date_diary, data?.diary_hour);
    if ((!text(id) && !Number.isSafeInteger(id)) || !description || !startsAt) continue;

    const separator = description.indexOf(": ");
    const title = separator < 0 ? description : description.slice(separator + 2);
    const region = data.country?.data?.attributes;
    if (!title) continue;
    const league = separator < 0 ? text(region?.name) : description.slice(0, separator);
    const regionName = fold(region?.name);
    const artwork = publicImageUrl(region?.image?.data?.attributes?.url);
    const country = /^(?:peru|argentina|portugal|chile|brasil|colombia|mexico|espana|francia|italia|inglaterra|alemania|uruguay|ecuador|paraguay|venezuela|bolivia|usa|estados unidos)$/
      .test(regionName) ? text(region?.name) : "";
    events.set(String(id), {
      id: String(id),
      title,
      league,
      country,
      sport: text(data.deportes),
      startsAt,
      featured: data.destacado === true,
      image: artwork,
      leagueLogo: !country && regionName === fold(league) ? artwork : "",
      countryFlag: country ? artwork : "",
      channelOptions: normalizeChannelOptions(data.embeds?.data, authorizedHosts, inventory),
    });
  }
  if (items.length && !events.size) throw new Error("futbol_libre_invalid_events");
  return [...events.values()];
}

function channelSlug(value, pageUrl) {
  try {
    const url = new URL(value, pageUrl);
    const slug = url.pathname.match(/^\/en-vivo\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/i)?.[1];
    if (url.origin === new URL(pageUrl).origin) return slug?.toLowerCase() || "";
  } catch {
    // A malformed entry should not discard the rest of the catalog.
  }
  return "";
}

function channelFromPath(value, name, pageUrl) {
  const id = channelSlug(value, pageUrl);
  const label = text(name);
  return id && label ? { id, name: label } : null;
}

function addCatalogLogos(html, pageUrl, channels) {
  for (const [, attributes, body] of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)) {
    const href = attributes.match(/\shref\s*=\s*["']([^"']+)["']/i)?.[1];
    const entry = channels.get(channelSlug(href, pageUrl));
    if (!entry || entry.logo) continue;

    const src = body.match(/<img\b[^>]*\ssrc\s*=\s*["']([^"']+)["']/i)?.[1];
    const logo = publicImageUrl(src);
    if (logo) entry.logo = logo;
  }
}

function parseCatalog(html, pageUrl, inventory) {
  const authorizedHosts = getAuthorizedEmbedHosts();
  const configured = new Map();
  const structured = new Map();
  for (const [, attributes, body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    const configJson = body.match(/^\s*window\.SITIO\s*=\s*([\s\S]*?)\s*;?\s*$/)?.[1];
    if (configJson) {
      const config = parseJson(configJson);
      if (!Array.isArray(config?.canales)) continue;

      const player = parseEmbedUrl(text(config.reproductor), pageUrl);
      for (const entry of config.canales) {
        const channel = channelFromPath(entry?.url, entry?.nombre, pageUrl);
        if (!channel) continue;
        const stream = text(entry?.stream);
        if (stream && player?.searchParams.has("stream")) {
          const url = new URL(player);
          url.searchParams.set("stream", stream);
          const embed = normalizeEmbed(url.href, authorizedHosts, inventory);
          if (embed) channel.embed = embed;
        }
        configured.set(channel.id, channel);
      }
    } else if (/\btype\s*=\s*["']application\/ld\+json["']/i.test(attributes)) {
      const data = parseJson(body);
      for (const list of Array.isArray(data?.["@graph"]) ? data["@graph"] : [data]) {
        if (list?.["@type"] !== "ItemList" || !Array.isArray(list.itemListElement)) continue;
        for (const entry of list.itemListElement) {
          const channel = channelFromPath(entry?.url || entry?.item?.url,
            text(entry?.name || entry?.item?.name).replace(/\s+en vivo$/i, ""), pageUrl);
          if (channel) structured.set(channel.id, channel);
        }
      }
    }
  }
  const channels = new Map([...structured, ...configured]);
  if (!channels.size) throw new Error("futbol_libre_catalog_not_found");
  addCatalogLogos(html, pageUrl, channels);
  return [...channels.values()];
}

async function fetchPublicData(url, accept) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    redirect: "error",
    headers: { accept },
  });
  if (!response.ok) throw new Error(`futbol_libre_http_${response.status}`);
  return response;
}

async function fetchAgenda(inventory) {
  const response = await fetchPublicData(AGENDA_URL, "application/json");
  if (!/^application\/json(?:\s*;|\s*$)/i.test(response.headers.get("content-type") || "")) {
    throw new Error("futbol_libre_invalid_content_type");
  }
  return normalizeAgenda(await response.json(), inventory);
}

async function fetchCatalog(inventory) {
  for (const site of SITES) {
    try {
      const response = await fetchPublicData(site, "text/html");
      return parseCatalog(await response.text(), site, inventory);
    } catch {
      // The second site publishes the same catalog and serves as a fallback.
    }
  }
  throw new Error("futbol_libre_catalog_unavailable");
}

module.exports = { fetchAgenda, fetchCatalog, AGENDA_URL, SITES, getAuthorizedEmbedHosts };
