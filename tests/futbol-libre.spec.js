const { test, expect } = require("@playwright/test");

test("Fútbol Libre uses structured metadata, falls back to the mirror and serves cached data on failure", async () => {
  const path = require.resolve("../netlify/functions/futbol-libre");
  delete require.cache[path];
  const { handler } = require(path);
  const originalFetch = global.fetch;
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
    expect(JSON.parse(first.body)).toEqual({
      events: [{
        id: "13", title: "Local vs Visitante", league: "Liga", sport: "futbol", startsAt: "2026-12-09T20:00:00.000Z",
        featured: true, image: "https://img.agenda18.com/uploads/liga.webp",
        channelOptions: [{ id: "4", name: "ESPN 2", language: "Español" }],
      }],
      eventsUpdatedAt: expect.any(Number),
      channels: [{ id: "espn-1", name: "ESPN", logo: "https://img.agenda18.com/uploads/espn.webp" }],
    });
    expect(calls).toHaveLength(3);
    expect((await handler(request)).body).toBe(first.body);
    expect(calls).toHaveLength(3);

    unavailable = true;
    const stale = await handler({ ...request, queryStringParameters: { refresh: "1" } });
    expect(stale.body).toBe(first.body);
    expect(stale.headers["cache-control"]).toBe("no-store");
    expect(calls).toHaveLength(6);
  } finally {
    global.fetch = originalFetch;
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
  global.fetch = async (url) => {
    if (url === "https://agenda18.com/agenda.json") {
      return Response.json({ data: [{ id: 13, attributes: {
        diary_description: "Liga: Local vs Visitante",
        date_diary: "2026-12-09",
        diary_hour: "15:00",
        embeds: { data: embeds },
      } }] });
    }
    return new Response('<script>window.SITIO = {"canales":[{"nombre":"ESPN","url":"/en-vivo/espn/"}]};</script>');
  };

  try {
    delete process.env.FUTBOL_LIBRE_EMBED_HOSTS;
    const first = await handler(request);
    expect(first.statusCode).toBe(200);
    expect(JSON.parse(first.body).events[0].channelOptions).toEqual(metadata);

    process.env.FUTBOL_LIBRE_EMBED_HOSTS = "PLAYER.EXAMPLE, futbollibreshoy.pe";
    now += 59_999;
    expect((await handler(request)).body).toBe(first.body);

    now++;
    const refreshed = await handler(request);
    expect(refreshed.statusCode).toBe(200);
    expect(JSON.parse(refreshed.body).events[0].channelOptions).toEqual(metadata.map((option, index) =>
      approved[index] ? { ...option, embed: approved[index] } : option));
  } finally {
    global.fetch = originalFetch;
    Date.now = originalNow;
    if (previousHosts === undefined) delete process.env.FUTBOL_LIBRE_EMBED_HOSTS;
    else process.env.FUTBOL_LIBRE_EMBED_HOSTS = previousHosts;
    delete require.cache[path];
  }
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
          embed: { originalUrl: "/embed/eventos.html?r=test", decodedUrl: "https://signal.invalid/", type: "embed" } }] },
      { id: "94", title: "Antofagasta vs San Luis", league: "Primera B", sport: "futbol", startsAt: date.toISOString(),
        servers: [{ url: "https://signal.invalid/" }],
        channelOptions: [{ id: "33", name: "DSports", language: "Español" }] },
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
  await expect(match.locator(".mundial-provider-badge")).toHaveText(["StreamX-HD", "Fútbol Libre"]);
  await expect(match.getByText("1 canal anunciado")).toBeVisible();
  await match.getByRole("button", { name: "Liverpool vs Porto" }).click();
  await expect(page.getByRole("heading", { name: "Canales anunciados por Fútbol Libre" })).toBeVisible();
  await expect(page.locator("#eventDetail").getByText("ESPN 2 · Español")).toBeVisible();
  const detailSignals = page.locator("#eventDetail .mundial-signal-list");
  await expect(detailSignals.getByRole("button")).toHaveCount(2);
  await expect(page.locator("#eventDetail").getByRole("button", { name: "Ver partido" })).toBeVisible();
  await page.locator("#eventDetail").getByRole("button", { name: "Atrás" }).click();
  const metadata = cards.filter({ hasText: "Antofagasta vs San Luis" });
  await expect(metadata.getByText("PROGRAMADO", { exact: true })).toBeVisible();
  await expect(metadata.locator(".mundial-provider-badge")).toHaveText("Fútbol Libre");
  await expect(metadata.getByRole("button", { name: "Solo información" })).toBeDisabled();
  await metadata.getByRole("button", { name: "Antofagasta vs San Luis" }).click();
  await expect(page.locator("#eventDetail").getByText("Fútbol Libre", { exact: true })).toBeVisible();
  await expect(page.locator("#eventDetail").getByText("Solo información")).toBeVisible();
  await expect(page.locator("#eventDetail").getByText("DSports · Español")).toBeVisible();
  await expect(page.locator("#eventDetail").getByRole("button", { name: /Ver partido|Ver señal/ })).toHaveCount(0);

  const switcher = page.locator("#channelSwitcher");
  await nav.getByRole("button", { name: "Agenda" }).click();
  await match.getByRole("button", { name: "Ver transmisión" }).click();
  await expect(page.locator("#playerStage iframe")).toHaveAttribute("src", /stream=partido$/);
  await page.locator("#channelsButton").click();
  await expect(switcher.getByText("Señales del partido", { exact: true })).toBeVisible();
  await expect(switcher.getByText("Señal 1 de 2 · Ventana 1")).toBeVisible();
  const matchSignals = switcher.locator(".is-event");
  await expect(matchSignals.getByRole("button")).toHaveCount(2);
  await matchSignals.getByRole("button", { name: /Señal alternativa/ }).click();
  await expect(page.locator("#playerStage iframe")).toHaveAttribute("src", /stream=partido-alterno$/);
  await page.locator("#channelsButton").click();
  await expect(switcher.getByText("Señal 2 de 2 · Ventana 1")).toBeVisible();
  await page.locator("#closeButton").click();
  await page.locator("#closeButton").click();

  await nav.getByRole("button", { name: "Canales" }).click();
  const catalog = page.locator("#presetGroups");
  await expect(catalog.locator(".mundial-channel")).toHaveCount(3);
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
  await page.getByRole("button", { name: "Canales", exact: true }).click();
  const alternate = switcher.locator(".is-event").getByRole("button", { name: /DSports\+ móvil/ });
  await expect(alternate.locator(".mundial-provider-badge")).toHaveText(["StreamX-HD", "Fútbol Libre"]);
  await expect(switcher.getByRole("button", { name: /ESPN 4/ }).locator(".mundial-provider-badge")).toHaveText("StreamX-HD");
  await expect(switcher.getByRole("button", { name: /Canal local/ })).toHaveCount(0);
  await alternate.click();
  await expect(page.locator("#playerStage iframe")).toHaveAttribute("src", /stream=dsports-2/);
  expect(origins).toEqual([streamx, streamx, streamx, streamx]);
});
