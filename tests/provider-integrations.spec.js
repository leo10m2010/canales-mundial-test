const { test, expect } = require("@playwright/test");
const https = require("node:https");
const { EventEmitter } = require("node:events");
const { Readable } = require("node:stream");
const { normalizeAgenda, normalizeCatalog, classifySport, attachChannelNames } = require("../netlify/functions/lib/la18");
const { normalizeMatch, loadMatches } = require("../netlify/functions/lib/vivogol");
const { inventory, storedDomains, combineDomains } = require("../netlify/functions/lib/provider-domains");
const { getPublicHttps, isPublicAddress } = require("../netlify/functions/lib/public-fetch");
const { filterAvailableMedia } = require("../netlify/functions/lib/provider-media");
const { getAllowedStreamxOrigin } = require("../netlify/functions/lib/streamx-domain");
const { channelIdentity } = require("../agenda-scope");

const kickoff = "2026-12-13T22:00:00.000Z";
const now = Date.parse(kickoff) - 30 * 60_000;
const match = { title: "Liga 1: Alianza Lima vs Universitario", category: "futbol", time: "17:00",
  date: "2026-12-13", language: "Español", status: "Activo", link: "https://example.org/watch?stream=liga1max" };

test("LA18 retains all signal options for a Lima fixture and separates channels by market", () => {
  const sources = inventory();
  const result = normalizeAgenda([{ ...match, id: 41 }, { ...match, id: 42, link: "/watch?stream=liga1max_op2" },
    { ...match, title: "NBA: Brooklyn Nets vs Boston Celtics" },
    { ...match, title: "NFL: Chicago Bears vs Green Bay Packers", date: "2026-12-14", time: "00:15" },
    { ...match, date: "2026-02-30" }], sources);
  const catalog = normalizeCatalog({
    "PERÚ": [{ Canal: "Liga1 MAX", Link: match.link, Estado: "Activo" }],
    LATINOAMERICA: [{ Canal: "ESPN", Estado: "Activo", Link: "/watch?stream=espn" }],
    "MÉXICO": [{ Canal: "ESPN", Estado: "Inactivo", Link: "/watch?stream=espnmx" }],
  });
  const events = attachChannelNames(result.items, catalog);
  expect(events[0]).toMatchObject({ startsAt: kickoff, originalIds: ["41", "42"], channelOptions: [
    { name: "Liga1 MAX", region: "PERÚ", announcement: "active" }, { name: "Liga1 MAX", region: "PERÚ" },
  ] });
  expect(events.map(({ sport }) => sport)).toEqual(["soccer", "basketball", "american football"]);
  expect(events[2].startsAt).toBe("2026-12-14T05:15:00.000Z");
  expect(classifySport("futbol", "NHL", "Rangers vs Flyers")).toBe("hockey");
  expect(classifySport("futbol", "MotoGP", "Gran Premio")).toBe("motogp");
  expect(classifySport("otra", "Especial", "Ceremonia")).toBe("deportes");
  expect(JSON.stringify(events)).not.toMatch(/https?:\/\/|embed/);
  expect(channelIdentity("ESPN", "MÉXICO")).toBe(channelIdentity("ESPN México"));
  expect(channelIdentity("ESPN", "MÉXICO")).not.toBe(channelIdentity("ESPN", "LATINOAMERICA"));
});

test("destination policy records first and last detection and blocks private socket addresses", () => {
  const rows = storedDomains([], new Map([["seen.example.org", 2], ["old.example.org", 3]]), now);
  const next = storedDomains(rows, new Map([["seen.example.org", 5]]), now + 8 * 86_400_000);
  expect(combineDomains("la18", [next], ["seen.example.org"], now + 8 * 86_400_000)).toEqual([
    expect.objectContaining({ host: "old.example.org", status: "inactive", references: 0, firstSeenAt: now }),
    expect.objectContaining({ host: "seen.example.org", status: "approved", references: 5, firstSeenAt: now }),
  ]);
  for (const address of ["127.0.0.1", "10.0.0.2", "169.254.169.254", "100.64.1.1", "::1", "fc00::1",
    "fe80::a", "::ffff:192.168.0.1", "224.0.0.1", "198.18.0.1"]) expect(isPublicAddress(address)).toBe(false);
  expect(isPublicAddress("8.8.8.8")).toBe(true);
  const rule = process.env.MUNDIAL_PROVIDER_DOMAIN_POLICY;
  try {
    const unknown = "https://streamxhd987.example.org";
    expect(getAllowedStreamxOrigin(unknown)).toBe("");
    process.env.MUNDIAL_PROVIDER_DOMAIN_POLICY = JSON.stringify({ streamx: {
      approved: [new URL(unknown).host], rejected: ["streamxhd.st"],
    } });
    expect(getAllowedStreamxOrigin(unknown)).toBe(unknown);
    expect(getAllowedStreamxOrigin("https://streamxhd.st")).toBe("");
  } finally {
    if (rule === undefined) delete process.env.MUNDIAL_PROVIDER_DOMAIN_POLICY;
    else process.env.MUNDIAL_PROVIDER_DOMAIN_POLICY = rule;
  }
});

test("VivoGol checks pagination and drops expired games even when the feed labels them live", async () => {
  const stale = { id: 11, name: "Washington Nationalsvs.Detroit Tigers", category: { name: "Baseball" },
    begin_at: "2026-09-23T17:10:00Z", end_at: "2026-09-23T20:10:00Z", is_live: true,
    streams: [{ url: "https://new.example.org/w", lang: "English" }] };
  const current = { ...stale, id: 12, begin_at: kickoff, end_at: "2026-12-14T01:00:00Z",
    category: { name: "Football", sport_code: "Soccer", image: "https://kora-api.top/uploads/sport.png" },
    logo_team1: "https://kora-api.top/uploads/home.png" };
  expect(normalizeMatch(stale, inventory(), now)).toMatchObject({ title: "Washington Nationals vs Detroit Tigers",
    sport: "baseball", channelOptions: [] });
  expect(normalizeMatch(current, inventory(), now)).toMatchObject({ id: "12", homeLogo: current.logo_team1,
    sportLogo: current.category.image, awayLogo: "", startsAt: kickoff, sport: "soccer",
    channelOptions: [{ language: "English", catalogMatch: false }] });
  const sources = inventory();
  const result = await loadMatches(sources, now, async (url) => ({ total: 3, per_page: 1,
    page: url.includes("page=2") ? 2 : 1, data: [url.includes("page=2") ? current : stale] }));
  expect(result).toMatchObject({ received: 2, expired: 1, lastMatchAt: kickoff, pagination: ["repeated_page"] });
  expect(result.items.map(({ id }) => id)).toEqual(["12"]);
  expect(sources.hosts.get("new.example.org")).toBe(2);
});

test("VivoGol metadata follows at most one HTTPS canonical redirect on the same origin", async () => {
  const originalGet = https.get;
  const { fetchJson } = require("../netlify/functions/lib/provider-resource");
  const endpoint = "https://ws.kora-api.space/api/matches";
  const calls = [];
  let statusCode = 200;
  let location = "https://example.org/alternate?private=redacted";
  https.get = (url, options, receive) => {
    calls.push([url.href, options.agent, typeof options.lookup, options.headers["accept-encoding"]]);
    const response = Object.assign(Readable.from([Buffer.from('{"total":20}')]), {
      statusCode: url.pathname.endsWith("/") ? 200 : statusCode, headers: { "content-type": "application/json", location },
    });
    queueMicrotask(() => receive(response));
    return new EventEmitter();
  };
  try {
    await expect(fetchJson(endpoint, getPublicHttps)).resolves.toEqual({ total: 20 });
    const getMetadata = (value, options) => getPublicHttps(value, { ...options, followCanonicalRedirect: true });
    statusCode = 301;
    await expect(fetchJson(endpoint, getMetadata)).rejects.toMatchObject({
      message: "http_301", redirect: { origin: "https://example.org", sameResource: false },
    });
    location = "http://ws.kora-api.space/api/matches/";
    await expect(fetchJson(endpoint, getMetadata)).rejects.toMatchObject({
      message: "http_301", redirect: { origin: "http://ws.kora-api.space", sameResource: true },
    });
    location = "/api/matches/?page=2";
    await expect(fetchJson(endpoint + "?page=2", getMetadata)).resolves.toEqual({ total: 20 });
    expect(() => getPublicHttps("https://127.0.0.1/private")).toThrow("invalid_destination");
    expect(calls).toEqual([endpoint, endpoint, endpoint, endpoint + "?page=2", endpoint + "/?page=2"]
      .map((url) => [url, false, "function", "identity"]));
  } finally {
    https.get = originalGet;
  }
});

test("denied media stays announced with its reason and is never retried as playback", async () => {
  const originalFetch = global.fetch;
  const requests = [];
  global.fetch = async (url, options) => {
    requests.push([url, options.method]);
    if (url.endsWith("/blocked")) return new Response(null, { status: 403 });
    return new Response(null, { headers: { "content-type": "text/html", "x-frame-options": "DENY" } });
  };
  const blocked = "https://media-diagnostics.example.org/blocked";
  const deniedFrame = "https://media-diagnostics.example.org/frame";
  const event = { channelOptions: [
    { id: "1", name: "Anunciada", embed: { type: "embed", decodedUrl: blocked } },
    { id: "2", name: "Alternativa", embed: { type: "embed", decodedUrl: deniedFrame } },
  ] };
  try {
    await expect(filterAvailableMedia([event], [], { reportReasons: true })).resolves.toBe(2);
    expect(event.channelOptions).toEqual([
      { id: "1", name: "Anunciada", playbackUnavailable: "http_403" },
      { id: "2", name: "Alternativa", playbackUnavailable: "iframe_denied" },
    ]);
    expect(requests).toEqual([[blocked, "HEAD"], [deniedFrame, "HEAD"]]);
  } finally {
    global.fetch = originalFetch;
  }
});

test("LA18 keeps its last valid agenda when that resource alone fails", async () => {
  const path = require.resolve("../netlify/functions/lib/provider-resource");
  const adapter = require.resolve("../netlify/functions/lib/la18");
  delete require.cache[path];
  delete require.cache[adapter];
  const { loadLa18, definition } = require(adapter);
  const fetch = global.fetch;
  const clock = Date.now;
  let time = now;
  const calls = [];
  Date.now = () => time;
  global.fetch = async (url) => {
    calls.push(url);
    if (url === definition.api) return time === now ? Response.json([match]) : new Response(null, { status: 503 });
    if (url === definition.catalog) return Response.json({ "PERÚ": [{ Canal: "Liga1 MAX", Estado: "Activo", Link: match.link }] });
    return Response.json([{ id: 1, name: "futbol" }]);
  };
  try {
    const first = await loadLa18({});
    expect(first.diagnostics).toEqual({ events: "current", channels: "current", errors: [] });
    time += 59_000;
    await loadLa18({});
    expect(calls).toHaveLength(3);
    time += 1_001;
    const fallback = await loadLa18({});
    expect(fallback.diagnostics).toMatchObject({ events: "stale", channels: "current", errors: ["http_503"] });
    expect(fallback.events).toEqual(first.events);
    expect(fallback.channels).toEqual(first.channels);
    expect(calls).toHaveLength(4);
  } finally {
    global.fetch = fetch;
    Date.now = clock;
    delete require.cache[path];
    delete require.cache[adapter];
  }
});

test("a category outage retries after one minute instead of waiting for the daily cache", async () => {
  const { readResource } = require("../netlify/functions/lib/provider-resource");
  const clock = Date.now;
  let time = now;
  let attempts = 0;
  Date.now = () => time;
  const read = () => readResource("test/daily-categories", 86_400_000, 86_400_000, null, async () => {
    if (++attempts === 1) throw new DOMException("Timed out", "TimeoutError");
    return { items: ["Basketball"] };
  });
  try {
    expect(await read()).toMatchObject({ state: "unavailable", error: "connection_timeout" });
    time += 59_999;
    await read();
    expect(attempts).toBe(1);
    time++;
    expect(await read()).toMatchObject({ state: "current", items: ["Basketball"] });
  } finally {
    Date.now = clock;
  }
});

test("four providers share one classic with the original playback source and regional catalogs", async ({ page }) => {
  await page.clock.setFixedTime(new Date(now));
  const classic = { title: "Alianza Lima vs Universitario", league: "Liga 1", sport: "soccer", startsAt: kickoff };
  const knownSignal = "https://streamxhd1.com/live1.php?stream=partido";
  const channelOptions = [{ id: "1", name: "L1 Max", region: "PERÚ" }];
  const provider = (id, name, events, channels = []) => ({ id, name, events, channels, state: "current", refreshSeconds: 60 });
  const la = provider("la18", "LA18", [{ ...classic, id: "la-classic", originalIds: ["a", "b"], channelOptions }],
    [{ id: "la-l1", name: "Liga1 MAX", region: "PERÚ", announcement: "active" },
      { id: "es-mx", name: "ESPN", region: "MÉXICO", announcement: "active" }]);
  const vivo = provider("vivogol", "VivoGol", [{ ...classic, id: "v-classic",
    title: "Universitario de Deportes vs Club Alianza Lima", startsAt: "2026-12-13T22:06:00Z" }]);
  await page.route("**/.netlify/functions/**", (route) => {
    const path = new URL(route.request().url()).pathname.split("/").at(-1);
    if (path === "providers") return route.fulfill({ json: { providers: [], feeds: [la, vivo] } });
    if (path === "futbol-libre") return route.fulfill({ json: { events: [{ ...classic, id: "46084", channelOptions }], channels: [] } });
    if (path === "streamx-events") return route.fulfill({ json: { sports: [{ name: "Football", leagues: [{
      name: "Liga 1", events: [{ id: "local-classic", title: classic.title, time: kickoff, servers: [{ url: knownSignal }] }],
    }] }] } });
    if (path === "streamx-channels") return route.fulfill({ json: { streamxOrigin: "https://streamxhd1.com",
      channels: [{ name: "L1 Max", stream: "liga1max", country: "Perú" }, { name: "ESPN", stream: "espn", country: "Latinoamérica" }] } });
    return route.fulfill({ json: {} });
  });
  await page.goto("/?view=agenda");
  const filters = page.getByRole("group", { name: "Filtrar agenda por proveedor" });
  await expect(filters.getByRole("button", { name: "LA18" })).toBeVisible();
  await expect(filters.getByRole("button", { name: "VivoGol" })).toBeVisible();
  const event = page.locator("#agendaGrid .event-card").filter({ hasText: "Alianza Lima vs Universitario" });
  await expect(event).toHaveCount(1);
  await expect(event.locator(".mundial-provider-badge")).toHaveText(["StreamX-HD", "Fútbol Libre", "LA18", "VivoGol"]);
  expect(await page.evaluate(() => {
    const classic = mergeProviderEvents().find((entry) => entry.id === "local-classic");
    return [classic.providerIds, getEventServerItems(classic).map(({ type }) => type)];
  })).toEqual([{ "StreamX-HD": ["local-classic"], "Fútbol Libre": ["46084"], LA18: ["a", "b"], VivoGol: ["v-classic"] }, ["StreamX-HD"]]);
  await filters.getByRole("button", { name: "LA18" }).click();
  await expect(event).toBeVisible();
  await page.getByRole("navigation").getByRole("button", { name: "Canales" }).click();
  const cards = page.locator("#presetGroups .mundial-channel");
  await expect(cards.filter({ hasText: "ESPN" })).toHaveCount(2);
  await expect(cards.filter({ hasText: "L1 Max" })).toHaveCount(1);
});
