const { test, expect } = require("@playwright/test");
const { identity, sameTeam, selectTeam } = require("../team-identity");

test("normalizes accents and aliases while preserving team divisions and ambiguity", () => {
  const soccer = { sport: "Soccer" };
  expect(sameTeam({ name: "Oporto FC", ...soccer }, { name: "Pórto", sport: "Fútbol" })).toBe(true);
  expect(sameTeam({ name: "MAN. UTD", country: "Inglaterra", ...soccer },
    { name: "Manchester United", country: "England", ...soccer })).toBe(true);
  expect(sameTeam({ name: "Porto", competition: "Liga F", ...soccer }, { name: "Porto", ...soccer })).toBe(false);
  expect(sameTeam({ name: "Porto U-20", ...soccer }, { name: "Porto Sub 20", ...soccer })).toBe(true);
  expect(identity("Porto", "Primera B").division).toBe("||");
  expect(identity("Porto B").division).toBe("||reserve");
  expect(identity("Porto Juvenil").division).toBe("|youth|");
  const teams = [
    { id: "1", name: "Nacional", country: "Uruguay", ...soccer },
    { id: "2", name: "Nacional", country: "Colombia", ...soccer },
    { id: "3", name: "Nacional Femenino", country: "Uruguay", ...soccer },
  ];
  expect(selectTeam({ name: "Nacional", ...soccer }, teams)).toEqual({ team: null, pending: true });
  expect(selectTeam({ name: "Nacional", country: "Uruguay", ...soccer }, teams).team.id).toBe("1");
  expect(selectTeam({ name: "Nacional Femenino", id: "1", ...soccer }, teams).team).toBeUndefined();
  expect(selectTeam({ name: "Nac.", id: "2", ...soccer }, teams).team.id).toBe("2");
  expect(selectTeam({ name: "Nacional", sport: "Basketball" }, teams).team).toBeNull();
});

test("configured feeds withhold denied, unknown, and expired sources and keep metadata during an outage", async () => {
  const path = require.resolve("../netlify/functions/providers");
  delete require.cache[path];
  const { handler } = require(path);
  const originalFetch = global.fetch;
  const originalNow = Date.now;
  const env = process.env.MUNDIAL_PROVIDERS;
  const switchValues = [process.env.LA18_ENABLED, process.env.VIVOGOL_ENABLED];
  process.env.LA18_ENABLED = process.env.VIVOGOL_ENABLED = "false";
  const requests = [];
  let now = originalNow();
  let failing = false;
  Date.now = () => now;
  process.env.MUNDIAL_PROVIDERS = JSON.stringify([
    { id: "fixture", name: "Proveedor de prueba", url: "https://feed.example/feed.json", refreshSeconds: 60,
      playbackHosts: ["authorized.example"] },
  ]);
  global.fetch = async (url, options) => {
    requests.push(String(url));
    if (options.method === "HEAD") {
      return new Response(null, { headers: {
        "content-type": "text/html",
        ...(String(url).endsWith("/denied") ? { "content-security-policy": "frame-ancestors 'self'" } : {}),
      } });
    }
    if (failing) return new Response(null, { status: 503 });
    const channel = (id, url, expiresAt) => ({ id, name: id, source: { url, expiresAt } });
    return Response.json({ events: [], channels: [
      channel("known", "https://authorized.example/watch", new Date(now + 30_000).toISOString()),
      channel("blocked", "https://authorized.example/denied"),
      channel("unknown", "https://unreviewed.example/watch"),
      channel("expired", "https://authorized.example/old", new Date(now - 1_000).toISOString()),
      channel("unknown", "https://unreviewed.example/watch"),
    ] });
  };
  try {
    const read = async () => JSON.parse((await handler({ httpMethod: "GET" })).body).feeds[0];
    const first = await read();
    expect(first.channels).toHaveLength(4);
    expect(first.channels.filter((channel) => channel.embed).map((channel) => channel.id)).toEqual(["known"]);
    expect(first.sources.pendingHosts).toEqual(["unreviewed.example"]);
    expect(requests).toEqual(["https://feed.example/feed.json", "https://authorized.example/watch", "https://authorized.example/denied"]);
    now += 31_000;
    expect((await read()).channels.every((channel) => !channel.embed)).toBe(true);
    expect(requests).toHaveLength(3);
    now += 30_000;
    failing = true;
    const stale = await read();
    expect(stale.state).toBe("stale");
    expect(stale.channels).toHaveLength(4);
    expect(stale.channels.every((channel) => !channel.embed)).toBe(true);
  } finally {
    global.fetch = originalFetch;
    Date.now = originalNow;
    if (env === undefined) delete process.env.MUNDIAL_PROVIDERS;
    else process.env.MUNDIAL_PROVIDERS = env;
    ["LA18_ENABLED", "VIVOGOL_ENABLED"].forEach((key, index) => {
      if (switchValues[index] === undefined) delete process.env[key];
      else process.env[key] = switchValues[index];
    });
    delete require.cache[path];
  }
});

test("team lookup uses the reviewed badge URL, caches hits and misses, and reports API errors", async () => {
  const path = require.resolve("../netlify/functions/team-badges");
  delete require.cache[path];
  const { handler } = require(path);
  const originalFetch = global.fetch;
  const originalNow = Date.now;
  const env = process.env.MUNDIAL_TEAM_BADGE_APPROVALS;
  let now = originalNow();
  Date.now = () => now;
  const badge = "https://r2.thesportsdb.com/images/media/team/badge/example.png";
  process.env.MUNDIAL_TEAM_BADGE_APPROVALS = JSON.stringify({
    "thesportsdb:100": { url: badge, permission: "Prueba de permiso", credit: "Escudo de prueba" },
  });
  const calls = [];
  global.fetch = async (value) => {
    const url = new URL(value);
    const id = url.searchParams.get("id");
    calls.push(id);
    expect(url.pathname).toMatch(/\/lookupteam\.php$/);
    if (id === "102") return new Response(null, { status: 500 });
    return Response.json({ teams: id === "100" ? [{
      idTeam: 100, strTeam: "Pórto", strSport: "Soccer", strTeamAlternate: "Oporto",
      strCountry: "Portugal", strLeague: "Primeira Liga", strBadge: badge,
    }] : null });
  };
  const read = async (id) => JSON.parse((await handler({ httpMethod: "POST", body: JSON.stringify({
    teams: [{ id, name: "Oporto", sport: "Soccer", country: "Portugal" }],
  }) })).body).teams[0];
  try {
    expect((await read("100")).team.badge).toMatchObject({ url: badge, credit: "Escudo de prueba" });
    await read("100");
    now += 10_000;
    expect((await read("101")).status).toBe("missing");
    await read("101");
    now += 10_000;
    expect(await read("102")).toMatchObject({ status: "retry", issue: "thesportsdb-error" });
    expect(calls).toEqual(["100", "101", "102"]);
    delete process.env.MUNDIAL_TEAM_BADGE_APPROVALS;
    expect((await read("100")).team.badge).toBeNull();
  } finally {
    global.fetch = originalFetch;
    Date.now = originalNow;
    if (env === undefined) delete process.env.MUNDIAL_TEAM_BADGE_APPROVALS;
    else process.env.MUNDIAL_TEAM_BADGE_APPROVALS = env;
    delete require.cache[path];
  }
});

test("recovers from a broken badge and keeps home and away badges oriented", async ({ page }) => {
  const date = "2026-12-09T20:00:00Z";
  await page.clock.setFixedTime(new Date(date));
  await page.route("**/broken-badge.png", (route) => route.fulfill({ status: 404 }));
  await page.route("**/badge-port.svg", (route) => route.fulfill({ contentType: "image/svg+xml",
    body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="5"/></svg>' }));
  await page.route("**/.netlify/functions/**", (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.split("/").at(-1);
    if (path === "streamx-events") return route.fulfill({ json: { sports: [{ name: "Soccer", leagues: [{
      name: "Primeira Liga", events: [{
        id: "port", title: "FC Porto vs Benfica", homeTeam: "FC Porto", awayTeam: "Benfica", time: date,
        homeLogo: new URL("/broken-badge.png", url).href,
        servers: [{ url: "https://streamxhd1.com/live1.php?stream=port" }],
      }],
    }] }] } });
    if (path === "sports-information") return route.fulfill({ json: { version: 1, events: {
      port: { originalId: "port", participants: [{ name: "Porto", images: [{ url: "https://logos.example/badge-port.svg" }] },
        { name: "Benfica" }] },
    } } });
    return route.fulfill({ json: {} });
  });
  await page.goto("/?mode=pc");
  await page.getByRole("navigation").getByRole("button", { name: "Agenda", exact: true }).click();
  const card = page.locator("#agendaGrid .event-card").filter({ hasText: "FC Porto vs Benfica" });
  await expect(card.locator(".is-home img")).toHaveAttribute("src", /badge-port\.svg$/);
  await expect(card.locator(".is-away .team-badge-fallback")).toBeVisible();
  await expect(card.locator(".is-home")).toHaveClass(/has-image/);
});

test("loads a configured provider into the existing catalog and selector", async ({ page }) => {
  const embedUrl = "https://authorized.example/espn";
  const embed = { originalUrl: embedUrl, decodedUrl: embedUrl, type: "embed" };
  await page.route("**/.netlify/functions/**", (route) => {
    const path = new URL(route.request().url()).pathname.split("/").at(-1);
    if (path === "streamx-events") return route.fulfill({ json: { sports: [] } });
    if (path === "streamx-channels") return route.fulfill({ json: {
      streamxOrigin: "https://streamxhd1.com", channels: [{ id: "espn", name: "ESPN", category: "Deportes" }],
    } });
    if (path === "providers") return route.fulfill({ json: {
      providers: [], feeds: [{ id: "third-party", name: "Proveedor local", refreshSeconds: 60, state: "current",
        events: [], channels: [{ id: "espn-new", name: "ESPN", embed }] }],
    } });
    return route.fulfill({ json: {} });
  });
  await page.route("https://authorized.example/**", (route) => route.fulfill({ contentType: "text/html", body: "<title>Prueba</title>" }));
  await page.route("**/live1.php?stream=espn", (route) => route.fulfill({ contentType: "text/html", body: "<title>Prueba</title>" }));
  await page.goto("/?mode=pc");
  await page.getByRole("navigation").getByRole("button", { name: "Canales", exact: true }).click();
  const filter = page.getByRole("group", { name: "Filtrar canales por proveedor" });
  await filter.getByRole("button", { name: "Proveedor local" }).click();
  const cards = page.locator("#presetGroups .mundial-channel");
  await expect(cards).toHaveCount(1);
  await expect(cards.locator(".mundial-provider-badge")).toHaveText(["StreamX-HD", "Proveedor local"]);
  await cards.click();
  await page.keyboard.press("c");
  const options = page.locator("#channelSwitcher .is-event");
  await options.getByRole("button", { name: /Proveedor local/ }).click();
  await expect(page.locator("#playerStage iframe")).toHaveAttribute("src", embedUrl);
});
