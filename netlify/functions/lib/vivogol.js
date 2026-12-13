const { classifySport } = require("./la18");
const { fold, identity } = require("../../../team-identity");
const { parseParticipants } = require("../../../agenda-scope");
const { publicHttps, describeMedia, validatePublication, filterAvailableMedia } = require("./provider-media");
const { fetchJson, readResource, stableId } = require("./provider-resource");
const { getPublicHttps } = require("./public-fetch");
const { policy, combineDomains } = require("./provider-domains");
const { openStore } = require("./persistent-cache");

const definition = {
  id: "vivogol", name: "VivoGol", api: "https://ws.kora-api.space/api/matches",
  categories: "https://ws.kora-api.space/api/categories", refreshSeconds: 60,
};
const DAY = 86_400_000;
const MAX_PAGES = 4;
const text = (value) => typeof value === "string" || Number.isSafeInteger(value) ? String(value).trim().slice(0, 240) : "";
const getMetadata = (url) => fetchJson(url, (value, options) =>
  getPublicHttps(value, { ...options, followCanonicalRedirect: true }), 6500);

function parseInstant(value) {
  const raw = text(value).replace(" ", "T");
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})?$/i.test(raw)) return NaN;
  const day = new Date(raw.slice(0, 10) + "T00:00:00Z");
  if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== raw.slice(0, 10)) return NaN;
  return Date.parse(/(?:Z|[+-]\d{2}:\d{2})$/i.test(raw) ? raw : raw + "Z");
}

function mediaHosts() {
  const { approved, rejected } = policy(definition.id);
  // Rights for this integration are configured separately from domain review.
  if (!process.env.VIVOGOL_PLAYBACK_PERMISSION?.trim()) return new Set();
  return new Set((process.env.VIVOGOL_EMBED_HOSTS || "").toLowerCase().split(/[\s,]+/)
    .filter((host) => approved.has(host) && !rejected.has(host) && publicHttps("https://" + host)?.hostname === host));
}

function artwork(value) {
  const url = text(value) && publicHttps(text(value), "https://kora-api.top");
  if (!url || !["kora-api.top", "ws.kora-api.space", "static.vecteezy.com"].includes(url.hostname)
    || !/\.(?:png|webp|svg|jpe?g|avif)$/i.test(url.pathname)) return "";
  return url.href;
}

function normalizeMatch(row, sources, now) {
  const id = text(row?.id);
  const title = text(row?.name || row?.description).replace(/\s*vs\.\s*|\s+(?:vs|v)\s+/gi, " vs ").trim();
  const time = parseInstant(row?.begin_at);
  const end = parseInstant(row?.end_at);
  if (!id || !title || !Number.isFinite(time)) return null;
  const category = row.category;
  const league = fold(row.game_name) === fold(category?.name) ? "" : text(row.game_name);
  const hints = { football: "american football", soccer: "soccer", basketball: "basketball", baseball: "baseball",
    hockey: "hockey", racing: "motorsport", mma: "mma", boxing: "boxing", wwe: "wrestling" };
  const code = fold(category?.sport_code);
  const names = fold(category?.name);
  const categorySport = Object.hasOwn(hints, code) ? hints[code] : names === "ncaa division" ? "american football"
    : names === "ncaab" ? "basketball" : category?.name;
  const sport = ["american football", "soccer", "basketball", "baseball", "hockey", "boxing", "mma", "wrestling"].includes(categorySport)
    ? categorySport : classifySport(categorySport, league, title);
  const until = end > time ? end : time + 4 * 3_600_000;
  const channelOptions = [];
  const seen = new Set();
  for (const stream of (Array.isArray(row.streams) ? row.streams : []).slice(0, 24)) {
    const url = text(stream?.url) && publicHttps(text(stream.url), definition.api);
    if (!url) continue;
    describeMedia(url, new Set(), sources);
    const optionId = text(stream.id) || stableId(id, url.href, text(stream.lang));
    if (seen.has(optionId) || until <= now) continue;
    seen.add(optionId);
    channelOptions.push({ id: optionId, name: "Señal " + (channelOptions.length + 1),
      language: text(stream.lang), catalogMatch: false, publication: { url: url.href, expiresAt: new Date(until).toISOString() } });
  }
  return { id, title, league, sport, startsAt: new Date(time).toISOString(), endsAt: new Date(until).toISOString(),
    featured: row.popular === true, announcement: row.is_live === true ? "active" : "identified",
    categoryId: text(category?.id), categoryName: text(category?.name), sportLogo: artwork(category?.image),
    homeLogo: artwork(row.logo_team1), awayLogo: artwork(row.logo_team2), channelOptions };
}

async function loadMatches(sources, now, get = getMetadata) {
  const rows = new Map();
  const signatures = new Set();
  const errors = [];
  let received = 0;
  let duplicates = 0;
  let pages = 1;
  for (let page = 1; page <= Math.min(pages, MAX_PAGES); page++) {
    const url = new URL(definition.api);
    if (page !== 1) url.searchParams.set("page", page);
    try {
      const payload = await get(url.href);
      const { total, page: reportedPage, per_page: size, data } = payload || {};
      if (!Array.isArray(data) || !Number.isSafeInteger(total) || total < 0 || !Number.isSafeInteger(size)
        || size < 1 || size > 200 || data.length > size || total < data.length) throw new Error("invalid_pagination");
      const signature = JSON.stringify(data.map((row) => text(row?.id)).sort());
      if (signatures.has(signature)) {
        errors.push("repeated_page");
        break;
      }
      if (reportedPage !== page) throw new Error("invalid_pagination");
      signatures.add(signature);
      if (page === 1) pages = Math.max(1, Math.ceil(total / size));
      if (page < pages && data.length < size) errors.push("incomplete_page");
      received += data.length;
      for (const row of data) {
        const event = normalizeMatch(row, sources, now);
        if (!event) continue;
        if (rows.has(event.id)) {
          duplicates++;
          const previous = rows.get(event.id);
          const options = new Map([...previous.channelOptions, ...event.channelOptions].map((option) => [option.id, option]));
          rows.set(event.id, { ...previous, channelOptions: [...options.values()] });
        } else rows.set(event.id, event);
      }
    } catch (error) {
      if (page === 1) throw error;
      errors.push(error.message === "invalid_pagination" ? error.message : "page_failed");
      break;
    }
  }
  if (pages > MAX_PAGES) errors.push("pagination_limit");
  if (received && !rows.size) throw new Error("invalid_agenda");
  const all = [...rows.values()];
  const expired = all.filter((event) => Date.parse(event.endsAt) <= now).length;
  const current = new Map();
  for (const event of all.filter((event) => Date.parse(event.endsAt) > now)) {
    const names = parseParticipants(event.title).map((name) => {
      const team = identity(name, event.league);
      return team.name + "/" + team.division;
    });
    const key = stableId(event.sport, fold(event.league), names.length === 2 ? names.sort() : fold(event.title), event.startsAt);
    const previous = current.get(key);
    if (!previous) current.set(key, { ...event, originalIds: [event.id] });
    else {
      duplicates++;
      previous.originalIds.push(event.id);
      previous.channelOptions.push(...event.channelOptions);
    }
  }
  return { items: [...current.values()], received, duplicates, expired, pagination: errors,
    lastMatchAt: all.map(({ startsAt }) => startsAt).sort().at(-1) || null };
}

async function loadVivoGol(request) {
  const now = Date.now();
  const store = openStore(request, "mundial-provider-catalogs");
  const [agenda, categories] = await Promise.all([
    readResource("vivogol/v1/events", 60_000, 20 * 60_000, store, (sources) => loadMatches(sources, now)),
    readResource("vivogol/v1/categories", DAY, 7 * DAY, store, async () => {
      const data = await getMetadata(definition.categories);
      const list = Array.isArray(data) ? data : data?.data;
      if (!Array.isArray(list)) throw new Error("invalid_categories");
      return { items: list.slice(0, 100).map((entry) => ({
        id: text(entry?.id), name: text(entry?.name), image: artwork(entry?.image),
      })).filter(({ name }) => name) };
    }),
  ]);
  const authorized = mediaHosts();
  const domains = combineDomains(definition.id, [agenda.domains || []], [...authorized], now);
  const categoryImages = new Map(categories.items.map((entry) => [fold(entry.name), entry.image]));
  const validation = { identified: 0, pending: new Set() };
  const events = agenda.items.filter((event) => Date.parse(event.endsAt) > now).map((event) => ({
    ...event, sportLogo: event.sportLogo || categoryImages.get(fold(event.categoryName)),
    channelOptions: event.channelOptions.map(({ publication, ...option }) => ({
      ...option, ...(agenda.state === "current" && authorized.size && { embed: validatePublication(publication, authorized, validation) || undefined }),
    })),
  }));
  const unavailable = await filterAvailableMedia(events, []);
  const state = agenda.state === "unavailable" || agenda.error ? agenda.state
    : !events.length && agenda.expired ? "outdated" : agenda.pagination?.length || categories.state !== "current" ? "partial" : "current";
  return {
    ...definition, state, events, channels: [], authorizedHosts: [...authorized],
    eventsUpdatedAt: agenda.updatedAt || null, checkedAt: agenda.checkedAt, lastMatchAt: agenda.lastMatchAt,
    diagnostics: { events: state, channels: "not_applicable", api: agenda.error ? "unavailable" : "current",
      errors: [agenda.error, categories.error, ...(agenda.pagination || [])].filter(Boolean),
      metadata: {
        agenda: { checkedAt: agenda.checkedAt, error: agenda.error, redirect: agenda.redirect },
        categories: { checkedAt: categories.checkedAt, error: categories.error, redirect: categories.redirect },
      },
    },
    stats: { received: agenda.received || 0, unique: events.length, duplicates: agenda.duplicates || 0, activeChannels: 0,
      expired: (agenda.expired || 0) + agenda.items.length - events.length, categories: categories.items.length },
    sources: { domains, pendingHosts: domains.filter(({ status }) => status === "pending").map(({ host }) => host),
      identified: agenda.identified || 0, unavailable },
  };
}

module.exports = { definition, loadVivoGol, loadMatches, normalizeMatch };
