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
        embeds: { data: [{ url: "https://signal.invalid/" }] },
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
      })}</script>`);
    }
    throw new Error(`Unexpected upstream ${url}`);
  };

  try {
    const [first, concurrent] = await Promise.all([handler(request), handler(request)]);
    expect(first.statusCode).toBe(200);
    expect(concurrent.body).toBe(first.body);
    expect(JSON.parse(first.body)).toEqual({
      events: [{ id: "13", title: "Local vs Visitante", league: "Liga", sport: "futbol", startsAt: "2026-12-09T20:00:00.000Z" }],
      eventsUpdatedAt: expect.any(Number),
      channels: [{ id: "espn-1", name: "ESPN" }],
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
        servers: [{ name: "Señal principal", url: `${streamx}/live1.php?stream=partido` }],
      }] }] }],
    } });
    if (path.endsWith("/streamx-channels")) return route.fulfill({ json: { streamxOrigin: streamx, channels: [
      { id: "dsports-1", name: "DSports Plus", category: "Deportes" },
      { id: "dsports-2", name: "DSports+ móvil", category: "Deportes" },
    ] } });
    if (path.endsWith("/futbol-libre")) return route.fulfill({ json: { events: [
      { id: "93", title: "Liverpool vs Oporto", league: "UEFA Champions League", sport: "futbol", startsAt: date.toISOString() },
      { id: "94", title: "Antofagasta vs San Luis", league: "Primera B", sport: "futbol", startsAt: date.toISOString(),
        servers: [{ url: "https://signal.invalid/" }] },
    ], channels: [
      { id: "directv-sports-plus", name: "DSports+" },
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
  await expect(match.getByText("StreamX-HD", { exact: true })).toBeVisible();
  await expect(match.getByText("Fútbol Libre", { exact: true })).toBeVisible();
  const metadata = cards.filter({ hasText: "Antofagasta vs San Luis" });
  await expect(metadata.getByText("PROGRAMADO", { exact: true })).toBeVisible();
  await expect(metadata.getByRole("button", { name: "Solo información" })).toBeDisabled();
  await metadata.getByRole("button", { name: "Antofagasta vs San Luis" }).click();
  await expect(page.locator("#eventDetail").getByText("Fútbol Libre · Solo información")).toBeVisible();
  await expect(page.locator("#eventDetail").getByRole("button", { name: /Ver partido|Ver señal/ })).toHaveCount(0);

  await nav.getByRole("button", { name: "Canales" }).click();
  const catalog = page.locator("#presetGroups");
  await expect(catalog.locator(".mundial-channel")).toHaveCount(2);
  await expect(catalog.getByText("StreamX-HD · Fútbol Libre · 2 señales")).toBeVisible();
  await expect(catalog.getByRole("article").getByText("Canal local")).toBeVisible();
  await expect(catalog.getByRole("button", { name: /Canal local/ })).toHaveCount(0);
  await catalog.getByRole("button", { name: /DSports Plus/ }).click();
  await expect(page.locator("#playerStage iframe")).toHaveAttribute("src", /stream=dsports-1/);
  await page.getByRole("button", { name: "Canales", exact: true }).click();
  await page.locator("#channelSwitcher .is-event").getByRole("button", { name: /DSports\+ móvil/ }).click();
  await expect(page.locator("#playerStage iframe")).toHaveAttribute("src", /stream=dsports-2/);
  expect(origins).toEqual([streamx, streamx]);
});
