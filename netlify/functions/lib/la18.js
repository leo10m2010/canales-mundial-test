const { fold, identity, sportKey } = require("../../../team-identity");
const { channelKey, parseParticipants } = require("../../../agenda-scope");
const { openStore } = require("./persistent-cache");
const { publicHttps } = require("./provider-media");
const { fetchJson, readResource, stableId } = require("./provider-resource");
const { inventory, recordHost, combineDomains } = require("./provider-domains");
const logos = require("./channel-logos.json");

const HOME = "https://la18tv.su";
const DAY = 86_400_000;
const definition = {
  id: "la18", name: "LA18", api: HOME + "/eventos/json/agenda123.json",
  catalog: HOME + "/status.json", categories: HOME + "/eventos/json/categories.json", refreshSeconds: 60,
};
const text = (value) => typeof value === "string" || Number.isSafeInteger(value) ? String(value).trim().slice(0, 240) : "";

function parseTime(day, time) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)
    || !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(time)) return "";
  const check = new Date(day + "T00:00:00Z");
  return Number.isFinite(check.getTime()) && check.toISOString().slice(0, 10) === day
    ? new Date(day + "T" + time + "-05:00").toISOString() : "";
}

const sportHints = [
  ["basketball", /\b(?:nba|wnba|euroleague|liga acb|baloncesto|basketball)\b/],
  ["american football", /\b(?:nfl|super bowl|ncaaf|futbol americano)\b/],
  ["hockey", /\b(?:nhl|ahl|stanley cup|hockey)\b/],
  ["baseball", /\b(?:mlb|lmb|lmp|beisbol|baseball|serie del caribe)\b/],
  ["tennis", /\b(?:atp|wta|tenis|tennis|wimbledon|roland garros|copa davis)\b/],
  ["f1", /\b(?:f1|formula 1|formula one)\b/],
  ["motogp", /\b(?:motogp|moto gp)\b/],
  ["motorsport", /\b(?:nascar|indycar|automovilismo|motorsport)\b/],
  ["mma", /\b(?:ufc|mma|bellator|pfl)\b/],
  ["boxing", /\b(?:boxeo|boxing)\b/],
  ["wrestling", /\b(?:wwe|wrestling|lucha libre)\b/],
  ["rugby", /\b(?:rugby|six nations)\b/],
  ["volleyball", /\b(?:volleyball|voleibol|voley)\b/],
  ["soccer", /\b(?:liga|league|serie [ab]|bundesliga|copa|amistoso|championship|soccer|futbol|ligue)\b/],
];

function classifySport(category, league, title, signal = "") {
  const evidence = fold([league, title].join(" ")) + " " + fold(signal.replace(/^(nba|nfl|nhl|mlb)\d+$/i, "$1"));
  return sportHints.find(([, pattern]) => pattern.test(evidence))?.[0]
    || sportHints.find(([sport]) => sport === sportKey(category))?.[0] || "deportes";
}

function linkOf(value, sources) {
  const url = text(value) ? publicHttps(text(value), HOME) : null;
  if (url) {
    recordHost(sources.hosts, url.hostname);
    sources.identified++;
  }
  return url;
}

function signalCode(url) {
  // Only the public channel identifier is used for metadata matching.
  const code = url?.searchParams.get("stream") || "";
  return /^[\w-]{1,64}$/.test(code) ? code.toLowerCase() : "";
}

const activeStatus = (value) => /^(?:activo|en vivo|online)$/.test(fold(value)) ? "active"
  : /^(?:inactivo|off|offline|caido)$/.test(fold(value)) ? "inactive" : "identified";

function normalizeCatalog(payload, sources = inventory()) {
  if (!payload || Array.isArray(payload) || typeof payload !== "object") throw new Error("invalid_catalog");
  const channels = new Map();
  for (const [region, rows] of Object.entries(payload).slice(0, 40)) {
    if (!Array.isArray(rows) || !fold(region)) continue;
    for (const entry of rows.slice(0, 400)) {
      const name = text(entry?.Canal);
      if (!name || /\b(?:adult|adulto|xxx|playboy|venus)\b/i.test(name)) continue;
      const url = linkOf(entry.Link, sources);
      const sourceId = signalCode(url);
      const id = stableId(channelKey(name), fold(region), sourceId || url?.pathname);
      channels.set(id, {
        id, sourceId, name, region: text(region), announcement: activeStatus(entry.Estado),
        logo: Object.hasOwn(logos, name.toLowerCase()) ? logos[name.toLowerCase()] : "",
      });
    }
  }
  if (!channels.size) throw new Error("invalid_catalog");
  return [...channels.values()];
}

function normalizeAgenda(payload, sources = inventory()) {
  if (!Array.isArray(payload)) throw new Error("invalid_agenda");
  const events = new Map();
  let received = 0;
  for (const row of payload.slice(0, 600)) {
    const label = text(row?.title);
    const startsAt = parseTime(text(row?.date), text(row?.time));
    if (!startsAt || !label) continue;
    received++;
    const separator = label.indexOf(": ");
    const league = separator >= 0 ? label.slice(0, separator) : "";
    const title = separator >= 0 ? label.slice(separator + 2) : label;
    const url = linkOf(row.link, sources);
    const code = signalCode(url);
    const sport = classifySport(row.category, league, title, code);
    const names = parseParticipants(title).map((name) => identity(name, league)).map(({ name, division }) => name + "/" + division);
    const id = stableId(sport, fold(league), names.length === 2 ? names.sort() : fold(title), startsAt);
    const event = events.get(id) || { id, title, league, sport, startsAt, originalIds: [], channelOptions: [] };
    const rowId = text(row.id) || stableId(id, url?.href || "", fold(row.language));
    if (!event.originalIds.includes(rowId)) event.originalIds.push(rowId);
    if (url && !event.channelOptions.some((entry) => entry.id === rowId)) {
      event.channelOptions.push({ id: rowId, sourceId: code, language: text(row.language), announcement: activeStatus(row.status) });
    }
    events.set(id, event);
  }
  if (payload.length && !received) throw new Error("invalid_agenda");
  return { items: [...events.values()], received: payload.length, valid: received };
}

function attachChannelNames(events, channels) {
  const byCode = new Map();
  for (const channel of channels) {
    if (!channel.sourceId) continue;
    byCode.set(channel.sourceId, byCode.has(channel.sourceId) ? null : channel);
  }
  return events.map((event) => ({ ...event, channelOptions: event.channelOptions.map((option, index) => {
    const base = option.sourceId.replace(/_op\d+$/, "");
    const channel = byCode.get(option.sourceId) || byCode.get(base);
    const label = base.match(/^(espn|dsports)(\d*)$/);
    return { ...option, name: channel?.name || (label ? [label[1].toUpperCase(), label[2]].filter(Boolean).join(" ")
      : option.sourceId ? option.sourceId.toUpperCase().replace(/[_-]/g, " ") : "Señal " + (index + 1)),
    region: channel?.region || (label ? "LATINOAMERICA" : ""), catalogMatch: Boolean(channel || label) };
  }) }));
}

async function loadLa18(event) {
  const store = openStore(event, "mundial-provider-catalogs");
  const configured = Number(process.env.LA18_CATALOG_REFRESH_SECONDS) || 300;
  const catalogRefreshSeconds = Math.min(3600, Math.max(60, Math.trunc(configured)));
  const [agenda, channels, categories] = await Promise.all([
    readResource("la18/v1/events", 60_000, 2 * 60 * 60_000, store, async (sources) =>
      normalizeAgenda(await fetchJson(definition.api), sources)),
    readResource("la18/v1/channels", catalogRefreshSeconds * 1000, 7 * DAY, store, async (sources) =>
      ({ items: normalizeCatalog(await fetchJson(definition.catalog), sources) })),
    readResource("la18/v1/categories", DAY, 7 * DAY, store, async () => {
      const list = await fetchJson(definition.categories);
      if (!Array.isArray(list)) throw new Error("invalid_categories");
      return { items: list.slice(0, 100).map((entry) => text(entry?.name)).filter(Boolean) };
    }),
  ]);
  const domains = combineDomains(definition.id, [agenda.domains || [], channels.domains || []]);
  return {
    ...definition, catalogRefreshSeconds, categories: categories.items,
    events: attachChannelNames(agenda.items, channels.items), channels: channels.items,
    state: agenda.state, updatedAt: agenda.updatedAt || null,
    eventsUpdatedAt: agenda.updatedAt || null, channelsUpdatedAt: channels.updatedAt || null,
    checkedAt: Math.max(agenda.checkedAt || 0, channels.checkedAt || 0),
    diagnostics: { events: agenda.state, channels: channels.state, errors: [agenda.error, channels.error, categories.error].filter(Boolean) },
    stats: { received: agenda.received || 0, unique: agenda.items.length, duplicates: Math.max(0, (agenda.valid || 0) - agenda.items.length),
      activeChannels: channels.items.filter((channel) => channel.announcement === "active").length },
    sources: { identified: (agenda.identified || 0) + (channels.identified || 0),
      pendingHosts: domains.filter((domain) => domain.status === "pending").map(({ host }) => host),
      domains },
  };
}

module.exports = { definition, loadLa18, normalizeAgenda, normalizeCatalog, classifySport, parseTime, attachChannelNames };
