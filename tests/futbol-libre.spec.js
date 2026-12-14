const { test, expect } = require("@playwright/test");

test("Fútbol Libre uses structured metadata, falls back to the mirror and serves cached data on failure", async () => {
  const path = require.resolve("../netlify/functions/futbol-libre");
  delete require.cache[path];
  const { handler } = require(path);
  const originalFetch = global.fetch;
  const originalNow = Date.now;
  let now = originalNow();
  Date.now = () => now;
  const calls = [];
  const request = { httpMethod: "GET" };
  let unavailable = false;

  global.fetch = async (url, options) => {
    calls.push(url);
    expect(options.redirect).toBe("error");
    if (unavailable) return new Response("Offline", { status: 503 });
    if (url === "https://agenda18.com/agenda.json") {
      return Response.json({ data: [{ id: 13, attributes: {
        diary_description: "Liga: Local vs Visitante",
        date_diary: "2026-12-09",
        diary_hour: "15:00:00",
        deportes: "futbol",
        destacado: true,
        country: { data: { attributes: { image: { data: { attributes: { url: "/uploads/liga.webp" } } } } } },
        embeds: { data: [
          { id: 4, attributes: { embed_name: " ESPN 2 ", idioma: "Español", embed_iframe: "https://signal.invalid/" } },
          { id: 4, attributes: { embed_name: "ESPN 2", idioma: "Español" } },
          { id: 5, attributes: { embed_iframe: "https://signal.invalid/" } },
        ] },
      } }, { id: 14, attributes: {
        diary_description: "Fecha inválida",
        date_diary: "2026-02-30",
        diary_hour: "15:00",
      } }] });
    }
    if (url === "https://futbollibreshoy.pe/") {
      return new Response('<script>window.SITIO = {"canales":[{"nombre":"Fuera","url":"https://signal.invalid/en-vivo/espn/"}]};</script>');
    }
    if (url === "https://futbollibreya.pe/") {
      return new Response(`<script type='application/ld+json'>${JSON.stringify({
        "@type": "ItemList",
        itemListElement: [{ name: "ESPN en vivo", url: "/en-vivo/espn-1/" }],
      })}</script>
      <a href='/en-vivo/espn-1/'><img src='https://signal.invalid/uploads/espn.webp'></a>
      <a href='/en-vivo/espn-1/'><img loading='lazy' src='https://img.agenda18.com/uploads/espn.webp'></a>`);
    }
    throw new Error(`Unexpected upstream ${url}`);
  };

  try {
    const [first, concurrent] = await Promise.all([handler(request), handler(request)]);
    expect(first.statusCode).toBe(200);
    expect(concurrent.body).toBe(first.body);
    expect(JSON.parse(first.body)).toMatchObject({
      events: [expect.objectContaining({
        id: "13", title: "Local vs Visitante", league: "Liga", sport: "futbol", startsAt: "2026-12-09T20:00:00.000Z",
        featured: true, image: "https://img.agenda18.com/uploads/liga.webp",
        channelOptions: [{ id: "4", name: "ESPN 2", language: "Español" }],
      })],
      eventsUpdatedAt: expect.any(Number),
      channels: [{ id: "espn-1", name: "ESPN", logo: "https://img.agenda18.com/uploads/espn.webp" }],
      diagnostics: { events: "current", channels: "current" },
      sources: { identified: 1, pendingHosts: ["signal.invalid"], unavailable: 0 },
    });
    expect(calls).toHaveLength(3);
    expect((await handler(request)).body).toBe(first.body);
    expect(calls).toHaveLength(3);

    unavailable = true;
    now += 15_000;
    const stale = await handler({ ...request, queryStringParameters: { refresh: "1" } });
    expect(JSON.parse(stale.body)).toMatchObject({ events: JSON.parse(first.body).events, channels: JSON.parse(first.body).channels,
      diagnostics: { events: "stale", channels: "stale" } });
    expect(stale.headers["cache-control"]).toBe("no-store");
    expect(calls).toHaveLength(6);
  } finally {
    global.fetch = originalFetch;
    Date.now = originalNow;
    delete require.cache[path];
  }
});

test("validates and decodes Fútbol Libre embeds during agenda refresh", async () => {
  const path = require.resolve("../netlify/functions/futbol-libre");
  delete require.cache[path];
  const { handler } = require(path);
  const originalFetch = global.fetch;
  const originalNow = Date.now;
  const previousHosts = process.env.FUTBOL_LIBRE_EMBED_HOSTS;
  const request = { httpMethod: "GET" };
  let now = originalNow();

  const encode = (url, format = "base64") => Buffer.from(url).toString(format);
  const wrap = (token) => "/embed/eventos.html?r=" + token;
  const html = "https://player.example/watch.html?label=~~~";
  const playlist = "https://player.example/live/primary.M3U8?session=1";
  expect(encode(html)).toContain("+");
  const approved = [
    { originalUrl: wrap(encode(html)), decodedUrl: html, type: "embed" },
    { originalUrl: wrap(encodeURIComponent(encode(html))), decodedUrl: html, type: "embed" },
    {
      originalUrl: "https://futbollibreya.pe/embed/eventos.html?r=" + encode(html, "base64url"),
      decodedUrl: html, type: "embed",
    },
    { originalUrl: wrap(encode(playlist)), decodedUrl: playlist, type: "hls" },
    { originalUrl: "//player.example/direct", decodedUrl: "https://player.example/direct", type: "embed" },
    { originalUrl: playlist, decodedUrl: playlist, type: "hls" },
    {
      originalUrl: "players/signal.html", decodedUrl: "https://futbollibreshoy.pe/players/signal.html", type: "embed",
    },
    {
      originalUrl: wrap(encode("../player.html")), decodedUrl: "https://futbollibreshoy.pe/player.html", type: "embed",
    },
  ];
  const rejected = [
    wrap(""),
    wrap("YWJj$"),
    wrap("%20" + encode(html)),
    wrap(encode(html) + "="),
    wrap(Buffer.from([255]).toString("base64")),
    wrap(encode(html)) + "&r=" + encode(html),
    wrap(encode("http://player.example/watch")),
    wrap(encode("javascript:alert(1)")),
    wrap(encode("https://player.example.other.invalid/watch")),
    wrap(encode("https://player.example@other.invalid/watch")),
    wrap(encode("https://guest@player.example/watch")),
    wrap(encode("https://player.example:8443/watch")),
    "https://other.invalid" + wrap(encode(html)),
    "http://futbollibreshoy.pe" + wrap(encode(html)),
    "https://other.invalid/watch",
    "http://player.example/watch",
    null,
  ];
  const embeds = [...approved.map(({ originalUrl }) => originalUrl), ...rejected].map((url, index) => ({
    id: index + 1, attributes: { embed_name: "Canal " + (index + 1), idioma: "Español", embed_iframe: url },
  }));
  const metadata = embeds.map(({ id, attributes }) => ({
    id: String(id), name: attributes.embed_name, language: attributes.idioma,
  }));

  Date.now = () => now;
  global.fetch = async (url, options) => {
    if (options.method === "HEAD") return new Response(null, { headers: {
      "content-type": new URL(url).pathname.toLowerCase().endsWith(".m3u8") ? "application/vnd.apple.mpegurl" : "text/html",
      "access-control-allow-origin": "*",
    } });
    if (url === "https://agenda18.com/agenda.json") {
      return Response.json({ data: [{ id: 13, attributes: {
        diary_description: "Liga: Local vs Visitante",
        date_diary: "2026-12-09",
        diary_hour: "15:00",
        embeds: { data: embeds },
      } }] });
    }
    return new Response('<script>window.SITIO = {"reproductor":"https://player.example/channel?stream=","canales":[{"nombre":"ESPN","url":"/en-vivo/espn/","stream":"espn"}]};</script>');
  };

  try {
    delete process.env.FUTBOL_LIBRE_EMBED_HOSTS;
    const first = await handler(request);
    expect(first.statusCode).toBe(200);
    expect(JSON.parse(first.body).events[0].channelOptions).toEqual(metadata);
    expect(JSON.parse(first.body).channels).toEqual([{ id: "espn", name: "ESPN" }]);

    process.env.FUTBOL_LIBRE_EMBED_HOSTS = "PLAYER.EXAMPLE, futbollibreshoy.pe";
    now += 59_999;
    const cached = JSON.parse((await handler(request)).body);
    expect(cached.events).toEqual(JSON.parse(first.body).events);
    expect(cached.eventsUpdatedAt).toBe(JSON.parse(first.body).eventsUpdatedAt);

    now++;
    const refreshed = await handler(request);
    expect(refreshed.statusCode).toBe(200);
    expect(JSON.parse(refreshed.body).events[0].channelOptions).toEqual(metadata.map((option, index) =>
      approved[index] ? { ...option, embed: approved[index] } : option));

    const reloaded = await handler({ ...request, queryStringParameters: { refresh: "1" } });
    const catalogUrl = "https://player.example/channel?stream=espn";
    expect(JSON.parse(reloaded.body).channels).toEqual([{
      id: "espn", name: "ESPN", embed: { originalUrl: catalogUrl, decodedUrl: catalogUrl, type: "embed" },
    }]);
  } finally {
    global.fetch = originalFetch;
    Date.now = originalNow;
    if (previousHosts === undefined) delete process.env.FUTBOL_LIBRE_EMBED_HOSTS;
    else process.env.FUTBOL_LIBRE_EMBED_HOSTS = previousHosts;
    delete require.cache[path];
  }
});

test("plays the announced L1 Max channel before the classic and prefers the event signal at kickoff", async ({ page }, testInfo) => {
  const kickoff = new Date("2026-12-13T22:00:00Z");
  const streamx = "https://streamxhd1.com";
  let kickoffReached = false;
  let matchSignalAvailable = true;
  await page.clock.setFixedTime(new Date(kickoff.getTime() - 60 * 60_000));
  await page.route("**/live1.php?stream=**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Canal de prueba</title>" }));
  await page.route("https://approved.example/espn2", (route) =>
    route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Canal de prueba</title>" }));
  await page.route("**/.netlify/functions/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/streamx-events")) return route.fulfill({ json: {
      streamxOrigin: streamx,
      sports: [{ name: "Fútbol", leagues: [{ name: "Liga 1", events: [
        { id: "clasico-peru", title: "Alianza Lima vs Universitario", time: kickoff.toISOString(), status: kickoffReached ? "live" : "upcoming",
          servers: kickoffReached && matchSignalAvailable ? [{ name: "L1 Max", url: streamx + "/live1.php?stream=clasico-prueba" }] : [] },
      ] }] }],
    } });
    if (path.endsWith("/streamx-channels")) return route.fulfill({ json: {
      streamxOrigin: streamx, channels: [
        { id: "l1max-prueba", name: "L1 Max", category: "Deportes" },
        { id: "espn2-prueba", name: "ESPN 2", category: "Deportes" },
        { id: "espn3-prueba", name: "ESPN 3", category: "Deportes" },
      ],
    } });
    if (path.endsWith("/futbol-libre")) return route.fulfill({ json: { events: [
      { id: "46084", title: "Alianza Lima vs Universitario", league: "Liga 1", sport: "futbol", startsAt: kickoff.toISOString(),
        channelOptions: [{ name: "Liga1max" }, { name: "Liga1max OP2" }, { name: "ESPN 2" }] },
    ], channels: [{ id: "espn2-alt", name: "ESPN 2", embed: { type: "embed", decodedUrl: "https://approved.example/espn2" } }] } });
    return route.fulfill({ json: {} });
  });
  await page.goto(`/?mode=${testInfo.project.name === "tv" ? "tv" : "pc"}`);
  await page.getByRole("navigation", { name: "Navegación principal" }).getByRole("button", { name: "Agenda" }).click();
  const match = page.locator("#agendaGrid .event-card").filter({ hasText: "Alianza Lima vs Universitario" });
  await expect(match).toHaveCount(1);
  await expect(match.locator(".agenda-announced-channel")).toHaveText(/Canales anunciados.*L1 Max/);
  await expect(match.getByRole("button", { name: "Ver canal L1 Max" })).toBeEnabled();
  await match.getByRole("button", { name: "Alianza Lima vs Universitario" }).click();
  const detail = page.locator("#eventDetail");
  await expect(detail.getByText("Liga1max OP2")).toBeVisible();
  await expect(detail.getByRole("button", { name: "Ver canal ESPN 2 · Fútbol Libre" })).toBeVisible();
  await expect(detail.getByRole("button", { name: "Ver canal ESPN 2 · StreamX-HD" })).toBeVisible();
  await detail.getByRole("button", { name: "Ver canal L1 Max" }).click();
  await expect(page.locator("#playerStage iframe")).toHaveAttribute("src", /stream=l1max-prueba$/);
  await expect(page.locator("#primaryPaneMatch")).toHaveAttribute("aria-hidden", "true");
  await page.keyboard.press("c");
  const alternatives = page.locator("#channelSwitcher .is-event");
  await expect(alternatives.getByRole("button")).toHaveCount(3);
  await expect(alternatives.getByText("ESPN 3", { exact: true })).toHaveCount(0);
  await alternatives.getByRole("button", { name: /ESPN 2.*Fútbol Libre/ }).click();
  await expect(page.locator("#playerStage iframe")).toHaveAttribute("src", "https://approved.example/espn2");
  await expect(page.locator("#primaryPaneMatch")).toHaveAttribute("aria-hidden", "true");
  await page.getByRole("button", { name: "Atrás", exact: true }).click();
  kickoffReached = true;
  await page.clock.setFixedTime(new Date(kickoff.getTime() + 60_000));
  await page.evaluate(() => loadStreamxSchedule({ forceRefresh: true }));
  const liveMatch = page.locator("#agendaGrid .event-card").filter({ hasText: "Alianza Lima vs Universitario" });
  await liveMatch.getByRole("button", { name: "Ver partido" }).click();
  await expect(page.locator("#playerStage iframe")).toHaveAttribute("src", /stream=clasico-prueba$/);
  await page.getByRole("button", { name: "Atrás", exact: true }).click();
  matchSignalAvailable = false;
  await page.evaluate(() => loadStreamxSchedule({ forceRefresh: true }));
  await liveMatch.getByRole("button", { name: "Ver canal L1 Max" }).click();
  await expect(page.locator("#playerStage iframe")).toHaveAttribute("src", /stream=l1max-prueba$/);
  await expect(page.locator("#primaryPaneMatch")).toHaveAttribute("aria-hidden", "true");
});

test("unifies metadata and keeps playback inside the existing provider", async ({ page }, testInfo) => {
  const date = new Date("2026-12-09T20:00:00Z");
  const origins = [];
  const streamx = "https://streamxhd1.com";
  await page.clock.setFixedTime(date);
  await page.route("**/live1.php?stream=**", (route) => {
    origins.push(new URL(route.request().url()).origin);
    return route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Señal de prueba</title>" });
  });
  await page.route("**/.netlify/functions/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/streamx-events")) return route.fulfill({ json: {
      streamxOrigin: streamx,
      sports: [{ name: "Fútbol", leagues: [{ name: "Champions League", events: [{
        id: "match-44", title: "Liverpool vs Porto", homeTeam: "Liverpool", awayTeam: "Porto",
        status: "live", time: date.toISOString(),
        servers: [
          { name: "Señal principal", url: `${streamx}/live1.php?stream=partido` },
          { name: "Señal alternativa", url: `${streamx}/live1.php?stream=partido-alterno` },
        ],
      }] }] }],
    } });
    if (path.endsWith("/streamx-channels")) return route.fulfill({ json: { streamxOrigin: streamx, channels: [
      { id: "dsports-1", name: "DSports Plus", category: "Deportes" },
      { id: "dsports-2", name: "DSports+ móvil", category: "Deportes" },
      { id: "espn-4", name: "ESPN 4", category: "Deportes" },
    ] } });
    if (path.endsWith("/futbol-libre")) return route.fulfill({ json: { events: [
      { id: "93", title: "Liverpool vs Oporto", league: "UEFA Champions League", sport: "futbol", startsAt: date.toISOString(),
        channelOptions: [{ id: "32", name: "ESPN 2", language: "Español",
          embed: { originalUrl: "/embed/eventos.html?r=test", decodedUrl: "https://signal.invalid/video.m3u8", type: "embed" } }] },
      { id: "94", title: "Antofagasta vs San Luis", league: "Primera B", sport: "futbol", startsAt: date.toISOString(),
        servers: [{ url: "https://signal.invalid/" }],
        channelOptions: [{ id: "33", name: "DSports Plus", language: "Español" }] },
    ], channels: [
      { id: "directv-sports-plus", name: "DSports+", logo: new URL("/icon.svg", route.request().url()).href },
      { id: "canal-local", name: "Canal local", sourceUrl: "https://signal.invalid/" },
    ] } });
    return route.fulfill({ json: {} });
  });

  await page.goto(`/?mode=${testInfo.project.name === "tv" ? "tv" : "pc"}`);
  const nav = page.getByRole("navigation", { name: "Navegación principal" });
  await nav.getByRole("button", { name: "Agenda" }).click();
  const cards = page.locator("#agendaGrid .event-card");
  await expect(cards).toHaveCount(2);
  const match = cards.filter({ hasText: "Liverpool vs Porto" });
  const agendaFilters = page.getByRole("group", { name: "Filtrar agenda por proveedor" });
  await agendaFilters.getByRole("button", { name: "StreamX-HD", exact: true }).click();
  await expect(cards).toHaveCount(1);
  await agendaFilters.getByRole("button", { name: "Fútbol Libre", exact: true }).click();
  await expect(cards).toHaveCount(2);
  await page.getByText("Estado de los proveedores", { exact: true }).click();
  await expect(page.locator("#providerStatus li").filter({ hasText: "Fútbol Libre" })).toContainText("Fuentes habilitadas: 0");
  await expect(match.locator(".mundial-provider-badge")).toHaveText(["StreamX-HD", "Fútbol Libre"]);
  await match.getByRole("button", { name: "Liverpool vs Porto" }).click();
  await expect(page.getByRole("heading", { name: "Canales anunciados por Fútbol Libre" })).toBeVisible();
  await expect(page.locator("#eventDetail").getByText("La señal de Fútbol Libre no está disponible en Mundial+.")).toBeVisible();
  await expect(page.locator("#eventDetail").getByText("ESPN 2 · Español")).toBeVisible();
  const detailSignals = page.locator("#eventDetail .mundial-signals")
    .filter({ has: page.getByRole("heading", { name: "Señales disponibles", exact: true }) });
  await expect(detailSignals.getByRole("button")).toHaveCount(2);
  await expect(page.locator("#eventDetail").getByRole("button", { name: "Ver partido" })).toBeVisible();
  await page.locator("#eventDetail").getByRole("button", { name: "Atrás" }).click();
  const metadata = cards.filter({ hasText: "Antofagasta vs San Luis" });
  await expect(metadata.getByText("PROGRAMADO", { exact: true })).toBeVisible();
  await expect(metadata.locator(".mundial-provider-badge")).toHaveText("Fútbol Libre");
  await expect(metadata.getByRole("button", { name: "Ver canal DSports Plus" })).toBeEnabled();
  await metadata.getByRole("button", { name: "Antofagasta vs San Luis" }).click();
  await expect(page.locator("#eventDetail").getByText("Fútbol Libre", { exact: true })).toBeVisible();
  await expect(page.locator("#eventDetail").getByText("DSports Plus · Español")).toBeVisible();
  const alternative = page.locator("#eventDetail").getByRole("button", { name: "Ver canal DSports Plus" });
  await expect(alternative.getByText("StreamX-HD", { exact: true })).toBeVisible();
  await expect(page.locator("#eventDetail").getByRole("button", { name: /Ver partido|Ver señal/ })).toHaveCount(0);

  const switcher = page.locator("#channelSwitcher");
  await page.locator("#eventDetail").getByRole("button", { name: "Atrás" }).click();
  await expect(metadata.getByRole("button", { name: "Antofagasta vs San Luis" })).toBeFocused();
  await match.getByRole("button", { name: "Ver partido" }).click();
  await expect(page.locator("#playerStage iframe")).toHaveAttribute("src", /stream=partido$/);
  await page.keyboard.press("c");
  await expect(switcher.getByText("Señales del partido", { exact: true })).toBeVisible();
  await expect(switcher.getByText("Señal 1 de 2 · Ventana 1")).toBeVisible();
  const matchSignals = switcher.locator(".is-event");
  await expect(matchSignals.getByRole("button")).toHaveCount(2);
  await matchSignals.getByRole("button", { name: /Señal alternativa/ }).click();
  await expect(page.locator("#playerStage iframe")).toHaveAttribute("src", /stream=partido-alterno$/);
  await page.keyboard.press("c");
  await expect(switcher.getByText("Señal 2 de 2 · Ventana 1")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");

  await nav.getByRole("button", { name: "Canales" }).click();
  const catalog = page.locator("#presetGroups");
  await expect(catalog.locator(".mundial-channel")).toHaveCount(3);
  const channelProviderFilters = page.getByRole("group", { name: "Filtrar canales por proveedor" });
  await channelProviderFilters.getByRole("button", { name: "Fútbol Libre", exact: true }).click();
  await expect(catalog.locator(".mundial-channel")).toHaveCount(2);
  await channelProviderFilters.getByRole("button", { name: "Todos los proveedores" }).click();
  const sharedChannel = catalog.getByRole("button", { name: /DSports Plus/ });
  await expect(sharedChannel.locator(".mundial-provider-badge")).toHaveText(["StreamX-HD", "Fútbol Libre"]);
  await expect(sharedChannel.getByText("2 señales")).toBeVisible();
  await expect(sharedChannel.locator("img")).toHaveAttribute("src", /\/icon\.svg$/);
  const catalogOnly = catalog.getByRole("article").filter({ hasText: "Canal local" });
  await expect(catalogOnly.locator(".mundial-provider-badge")).toHaveText("Fútbol Libre");
  await expect(catalogOnly.getByText("Solo información")).toBeVisible();
  await expect(catalog.getByRole("article").locator(".mundial-channel-placeholder svg")).toBeVisible();
  await expect(catalog.getByRole("button", { name: /Canal local/ })).toHaveCount(0);
  await sharedChannel.click();
  await expect(page.locator("#playerStage iframe")).toHaveAttribute("src", /stream=dsports-1/);
  await page.keyboard.press("c");
  const alternate = switcher.locator(".is-event").getByRole("button", { name: /DSports\+ móvil/ });
  await expect(alternate.locator(".mundial-provider-badge")).toHaveText("StreamX-HD");
  await expect(switcher.locator(".mundial-provider-badge.is-futbol-libre")).toHaveCount(0);
  await switcher.getByRole("button", { name: "Canales 24/7", exact: true }).click();
  await expect(switcher.getByRole("button", { name: /ESPN 4/ }).locator(".mundial-provider-badge")).toHaveText("StreamX-HD");
  await expect(switcher.getByRole("button", { name: /Canal local/ })).toHaveCount(0);
  await switcher.getByRole("button", { name: "Señales", exact: true }).click();
  await alternate.click();
  await expect(page.locator("#playerStage iframe")).toHaveAttribute("src", /stream=dsports-2/);
  expect(origins).toEqual([streamx, streamx, streamx, streamx]);
});

test("switches between approved providers for the same channel and match", async ({ page }, testInfo) => {
  const date = new Date("2026-12-09T20:00:00Z");
  const streamx = "https://streamxhd1.com";
  const player = "https://player.example";
  const channelUrl = player + "/channel/espn";
  const matchUrl = player + "/event/espn";
  const embed = (url) => ({ originalUrl: url, decodedUrl: url, type: "embed" });
  const playerPage = (route) => route.fulfill({ contentType: "text/html", body: "<title>Reproductor de prueba</title>" });
  await page.clock.setFixedTime(date);
  await page.route(`${player}/**`, playerPage);
  await page.route("**/live1.php?stream=**", playerPage);
  await page.route("**/.netlify/functions/**", (route) => {
    const path = new URL(route.request().url()).pathname.split("/").at(-1);
    if (path === "streamx-events") return route.fulfill({ json: {
      streamxOrigin: streamx,
      sports: [{ name: "Fútbol", leagues: [{ name: "Champions League", events: [{
        id: "match", title: "Liverpool vs Porto", homeTeam: "Liverpool", awayTeam: "Porto",
        status: "live", time: date.toISOString(),
        servers: [{ name: "ESPN", url: streamx + "/live1.php?stream=match" }],
      }] }] }],
    } });
    if (path === "streamx-channels") return route.fulfill({ json: {
      streamxOrigin: streamx, channels: [{ id: "espn", name: "ESPN", category: "Deportes" }],
    } });
    if (path === "futbol-libre") return route.fulfill({ json: {
      events: [{
        id: "match-fl", title: "Liverpool vs Oporto", league: "Champions League", sport: "futbol",
        startsAt: date.toISOString(),
        channelOptions: [{ id: "espn-fl", name: "ESPN", language: "Español", embed: embed(matchUrl) }],
      }],
      channels: [{ id: "espn-1", name: "ESPN", embed: embed(channelUrl) }],
    } });
    return route.fulfill({ json: {} });
  });

  await page.goto(`/?mode=${testInfo.project.name === "tv" ? "tv" : "pc"}`);
  const nav = page.getByRole("navigation", { name: "Navegación principal" });
  const frame = page.locator("#playerStage iframe");
  const switcher = page.locator("#channelSwitcher");
  const currentPlaylist = switcher.locator(".is-event");
  const openSwitcher = () => page.keyboard.press("c");

  await nav.getByRole("button", { name: "Canales" }).click();
  const channels = page.locator("#presetGroups .mundial-channel");
  await expect(channels).toHaveCount(1);
  await expect(channels.locator(".mundial-provider-badge")).toHaveText(["StreamX-HD", "Fútbol Libre"]);
  expect(await page.evaluate(() => getCatalogItems()[0].providerIds)).toEqual({
    "StreamX-HD": ["espn"], "Fútbol Libre": ["espn-1"],
  });
  await channels.click();
  await expect(frame).toHaveAttribute("src", /stream=espn$/);
  await openSwitcher();
  await switcher.getByRole("button", { name: "Canales 24/7", exact: true }).click();
  await expect(switcher.getByText("Fútbol Libre 24/7")).toBeVisible();
  await switcher.getByRole("button", { name: "Señales", exact: true }).click();
  await expect(currentPlaylist.getByRole("button")).toHaveCount(2);
  const playbackFilters = switcher.getByRole("group", { name: "Filtrar fuentes de reproducción por proveedor" });
  await playbackFilters.getByRole("button", { name: "Fútbol Libre", exact: true }).click();
  await expect(currentPlaylist.getByRole("button")).toHaveCount(1);
  await playbackFilters.getByRole("button", { name: "Todas las fuentes" }).click();
  await expect(currentPlaylist.getByRole("button")).toHaveCount(2);
  await currentPlaylist.getByRole("button", { name: /Fútbol Libre/ }).click();
  await expect(frame).toHaveAttribute("src", channelUrl);
  await openSwitcher();
  await currentPlaylist.getByRole("button", { name: /StreamX-HD/ }).click();
  await expect(frame).toHaveAttribute("src", /stream=espn$/);
  await page.keyboard.press("Escape");

  await nav.getByRole("button", { name: "Agenda" }).click();
  const cards = page.locator("#agendaGrid .event-card");
  await expect(cards).toHaveCount(1);
  expect(await page.evaluate(() => mergeProviderEvents()[0].providerIds)).toEqual({
    "StreamX-HD": ["match"], "Fútbol Libre": ["match-fl"],
  });
  await cards.getByRole("button", { name: "Liverpool vs Porto" }).click();
  const matchSignals = page.locator("#eventDetail .mundial-signals")
    .filter({ has: page.getByRole("heading", { name: "Señales disponibles", exact: true }) });
  await expect(matchSignals.getByRole("button")).toHaveCount(2);
  await matchSignals.getByRole("button", { name: /Fútbol Libre/ }).click();
  await expect(frame).toHaveAttribute("src", matchUrl);
  await openSwitcher();
  await expect(currentPlaylist.getByRole("button")).toHaveCount(2);
  await currentPlaylist.getByRole("button", { name: /StreamX-HD/ }).click();
  await expect(frame).toHaveAttribute("src", /stream=match$/);
});
