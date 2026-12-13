const { test, expect } = require("@playwright/test");

test("centers match details and updates the confirmed live score in the open panel and agenda", async ({ page }, testInfo) => {
  const instant = new Date().toISOString();
  const fixture = (id, title) => ({
    id, title, time: instant, status: "live",
    servers: [{ name: "Principal", url: "https://streamxhd1.com/live1.php?stream=" + id }],
  });
  let rawScore = null;
  let score = null;
  await page.route("**/.netlify/functions/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/streamx-events")) return route.fulfill({ json: {
      sports: [{ name: "Fútbol", leagues: [{ name: "Serie A", events: [
        fixture("feature", "Como vs Bologna"), { ...fixture("live-match", "Lecce vs Sassuolo"), score: rawScore },
      ] }] }],
    } });
    if (path.endsWith("/sports-information")) return route.fulfill({ json: {
      version: 1, updatedAt: Date.now(), events: score === null ? {} : {
        "live-match": {
          originalId: "live-match", provider: "sportapi", credit: "SportAPI", status: "live",
          startsAt: instant, observedAt: Date.now(), clock: "32′",
          participants: [{ name: "Lecce", score }, { name: "Sassuolo", score: 0 }],
        },
      },
    } });
    return route.fulfill({ json: {} });
  });
  await page.goto(`/?mode=${testInfo.project.name === "tv" ? "tv" : "pc"}`);
  await page.locator('.mundial-nav button[data-home-link="agenda"]').click();
  const row = page.locator('.agenda-entry[data-event-id="live-match"]');
  await expect(row.getByText("Sin marcador")).toBeVisible();
  await row.getByRole("button", { name: "Lecce vs Sassuolo" }).click();
  const dialog = page.locator("#eventDetail[open]");
  await expect(dialog.getByText("Marcador pendiente")).toBeVisible();
  const scoreUpdate = dialog.getByRole("status");
  await expect(scoreUpdate).toBeEmpty();
  const box = await dialog.boundingBox();
  expect(Math.abs(box.x + box.width / 2 - page.viewportSize().width / 2)).toBeLessThan(3);

  rawScore = { home: 0, away: 0 };
  await page.evaluate(() => loadStreamxSchedule({ forceRefresh: true }));
  await expect(dialog.locator(".mundial-detail-score.is-confirmed")).toHaveText("0 – 0");
  await expect(row.locator(".agenda-event-link .event-scoreline")).toHaveText("0 — 0");
  await expect(scoreUpdate).toHaveText("Marcador actualizado. Lecce 0, Sassuolo 0.");

  score = 1;
  await page.evaluate(() => {
    sportsInformationAttemptAt = 0;
    return loadSportsInformation();
  });
  await expect(dialog.locator(".mundial-detail-score.is-confirmed")).toHaveText("1 – 0");
  await expect(dialog.getByText(/32′/)).toBeVisible();
  const credit = dialog.getByRole("link", { name: "Datos deportivos · SportAPI" });
  await expect(credit).toHaveAttribute("href", "https://sportapi.ai/");
  await expect(row.locator(".agenda-event-link .event-scoreline")).toHaveText("1 — 0");
  await expect(row.locator(".agenda-entry-outcome .event-scoreline")).toHaveCount(0);
  await credit.focus();
  score = 2;
  await page.evaluate(() => {
    sportsInformationAttemptAt = 0;
    return loadSportsInformation();
  });
  await expect(credit).toBeFocused();
  await expect(scoreUpdate).toHaveText("Marcador actualizado. Lecce 2, Sassuolo 0.");
  await expect(row.locator(".agenda-event-link .event-scoreline")).toHaveText("2 — 0");
  await page.keyboard.press("Escape");
  await expect(row.getByRole("button", { name: "Lecce vs Sassuolo" })).toBeFocused();
});

test("keeps the refresh button focused while the agenda loads", async ({ page }, testInfo) => {
  let releaseRefresh;
  const refreshReady = new Promise((resolve) => { releaseRefresh = resolve; });
  let manualRefreshes = 0;
  await page.route("**/.netlify/functions/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/streamx-events")) {
      if (url.searchParams.has("v")) {
        manualRefreshes += 1;
        await refreshReady;
      }
      return route.fulfill({ json: { sports: [] } });
    }
    return route.fulfill({ json: {} });
  });
  await page.goto(`/?mode=${testInfo.project.name === "tv" ? "tv" : "pc"}`);
  await page.locator('.mundial-nav button[data-home-link="agenda"]').click();
  const refresh = page.getByRole("button", { name: "Actualizar agenda" });
  await expect(refresh).toBeEnabled();
  expect(manualRefreshes).toBe(0);
  try {
    await refresh.focus();
    await page.keyboard.press("Enter");
    await expect(refresh).toHaveAttribute("aria-busy", "true");
    await expect(refresh).toBeDisabled();
    await expect(refresh).toBeFocused();
    await page.keyboard.press("Enter");
  } finally {
    releaseRefresh();
  }
  await expect(refresh).toBeEnabled();
  await expect(refresh).toBeFocused();
  expect(manualRefreshes).toBe(1);
});

test("lists matches without a signal in Análisis and opens an agenda report from the match sheet", async ({ page }, testInfo) => {
  const instant = new Date().toISOString();
  const event = (id, title) => ({ id, title, time: instant, status: "live",
    servers: [{ name: "Principal", url: "https://streamxhd1.com/live1.php?stream=" + id }] });
  let shots = 5;
  const record = (originalId) => ({ originalId, provider: "sportapi", status: "live", externalIds: { sportapi: "11" },
    startsAt: instant, observedAt: Date.now(), participants: [{ name: "Lecce", score: 1 }, { name: "Sassuolo", score: 0 }],
    analysis: { provider: "sportapi", statsAt: Date.parse(instant), stats: [{ key: "shots", values: [shots, 0] }],
      history: [{ date: "2026-05-01", scores: [0, 0] }], form: [["W", "D"], ["L"]] } });
  await page.route("**/.netlify/functions/**", (route) => {
    const { pathname: path, searchParams } = new URL(route.request().url());
    if (path.endsWith("/streamx-events")) return route.fulfill({ json: { sports: [{ name: "Fútbol", leagues: [{ name: "Serie A",
      events: [event("feature", "Parma vs Lazio"), event("report", "Lecce vs Sassuolo")],
    }] }] } });
    if (path.endsWith("/sports-information")) {
      if (searchParams.get("catalog") === "analysis") return route.fulfill({ json: { version: 1, events: [
        { id: "11", league: "Serie A", startsAt: instant, status: "live", participants: [{ name: "Lecce", score: 1 }, { name: "Sassuolo", score: 0 }],
          forecasts: [{ provider: "gambeta", win: [50, 24], draw: 26 }] },
        { id: "91", league: "Premier League", startsAt: instant, status: "scheduled", participants: [{ name: "Arsenal" }, { name: "Fulham" }] },
        { id: "zcode:NBA-12", provider: "zcode", sport: "basketball", league: "NBA", startsAt: instant,
          participants: [{ name: "Boston Celtics" }, { name: "LA Lakers" }], forecasts: [{ provider: "zcode", projected: [101, 99] }] },
      ] } });
      return route.fulfill({ json: { version: 1, updatedAt: Date.now(), events: { report: record("report"), external: record("external") } } });
    }
    return route.fulfill({ json: {} });
  });
  await page.goto(`/?mode=${testInfo.project.name === "tv" ? "tv" : "pc"}`);
  const analysisMenu = page.getByRole("navigation").getByRole("button", { name: "Análisis" });
  await analysisMenu.click();
  await expect(analysisMenu).toHaveAttribute("aria-current", "page");
  const list = page.locator("#analysisMatches");
  await expect(list.locator("details")).toHaveCount(3);
  const zcode = list.locator('details[data-event-id="analysis:zcode:NBA-12"]');
  await zcode.locator("summary").click();
  await expect(zcode.locator("summary")).not.toContainText("101 – 99");
  await expect(zcode.getByRole("heading", { name: "Estimación · ZCode" })).toBeVisible();
  await expect(zcode.getByText("101 – 99")).toBeVisible();
  const external = list.locator('details[data-event-id="analysis:sportapi:91"]');
  await expect(external.locator("summary")).toContainText("Arsenal vs Fulham");
  const search = page.getByRole("searchbox", { name: "Busca partidos de análisis" });
  await search.fill("Fulham");
  await expect(list.locator("details")).toHaveCount(1);
  await expect(external).toBeVisible();
  await search.clear();
  const report = list.locator('details[data-event-id="report"]');
  const summary = report.locator("summary");
  if (testInfo.project.name === "tv") {
    await summary.focus();
    await page.keyboard.press("Enter");
  } else {
    await summary.click();
  }
  await expect(report.getByRole("row", { name: "5 Remates 0" })).toBeVisible();
  await expect(report.getByRole("heading", { name: "Estimación · Gambeta AI" })).toBeVisible();
  await expect(report.getByText("Lecce 0 – 0 Sassuolo")).toBeVisible();
  await expect(report.getByRole("heading", { name: "Forma reciente en liga" })).toBeVisible();
  await expect(report.locator(".match-analysis-form li")).toHaveCount(3);
  await expect(report.getByRole("link", { name: "Fuente del análisis · SportAPI" })).toHaveAttribute("href", "https://sportapi.ai/");
  await summary.focus();
  shots = 7;
  await page.evaluate(() => {
    sportsInformationAttemptAt = 0;
    return loadSportsInformation();
  });
  await expect(summary).toBeFocused();
  await expect(report.getByRole("row", { name: "7 Remates 0" })).toBeVisible();
  await page.getByRole("navigation").getByRole("button", { name: "Agenda" }).click();
  await expect(page.locator("#agendaGrid").getByText(/Arsenal/)).toHaveCount(0);
  await page.locator('#agendaGrid [data-event-id="report"]').getByRole("button", { name: "Lecce vs Sassuolo" }).click();
  await page.getByRole("button", { name: "Ver análisis del partido" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(analysisMenu).toHaveAttribute("aria-current", "page");
  await expect(summary).toBeFocused();
  await expect(report.getByRole("row", { name: "7 Remates 0" })).toBeVisible();
  await page.goto(`/?view=analisis&mode=${testInfo.project.name === "tv" ? "tv" : "pc"}`);
  await expect(analysisMenu).toHaveAttribute("aria-current", "page");
  await expect(external).toBeVisible();
});

test("keeps the agenda and real logo URLs while navigating, searching and opening a signal", async ({ page }, testInfo) => {
  const errors = [];
  const source = "https://streamxhd1.com";
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/live1.php?stream=**", (route) => route.fulfill({
    contentType: "text/html",
    body: "<!doctype html><title>Señal de prueba</title>",
  }));
  await page.route("**/.netlify/functions/**", (route) => {
    const url = new URL(route.request().url());
    const logos = new URL("/icon.svg", url).href;
    if (url.pathname.endsWith("/streamx-events")) {
      return route.fulfill({ json: {
        streamxOrigin: source,
        sports: [{ name: "Fútbol", leagues: [{ name: "Liga local", events: [{
          id: "liga-local-en-vivo",
          title: "Lima FC vs Puerto FC",
          homeTeam: "Lima FC",
          awayTeam: "Puerto FC",
          homeLogo: `${logos}?escudo=lima`,
          awayLogo: `${logos}?escudo=puerto`,
          time: new Date().toISOString(),
          status: "live",
          servers: [
            { name: "Señal principal", url: `${source}/live1.php?stream=liga`, active: true },
            { name: "Señal alternativa", url: `${source}/live1.php?stream=liga-2`, active: true },
          ],
        }] }] }],
      } });
    }
    if (url.pathname.endsWith("/streamx-channels")) {
      return route.fulfill({ json: { streamxOrigin: source, channels: [
        { id: "deportes", name: "Deportes Lima", category: "Deportes", logo: `${logos}?canal=deportes` },
        { id: "noticias", name: "Noticias", category: "Noticias", logo: new URL("/missing-channel-logo.webp", url).href },
      ] } });
    }
    return route.fulfill({ json: {} });
  });

  const mode = testInfo.project.name === "tv" ? "tv" : "pc";
  await page.goto(`/?mode=${mode}`);
  const nav = page.getByRole("navigation", { name: "Navegación principal" });
  await expect(page.locator("#billboard .bb-team img")).toHaveCount(2);
  await expect(page.locator("#billboard .bb-team img").first()).toHaveAttribute("src", /escudo=lima$/);
  await expect(page.locator("#billboard .bb-team img").last()).toHaveAttribute("src", /escudo=puerto$/);

  await nav.getByRole("button", { name: "Agenda" }).click();
  await expect(page.locator("#agendaGrid .event-card")).toHaveCount(1);
  await expect(page.locator("#agendaViewTabs").getByRole("button", { name: "Hoy" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#agendaFeatured .is-home img")).toHaveAttribute("src", /escudo=lima$/);
  await expect(page.locator("#agendaFeatured .is-away img")).toHaveAttribute("src", /escudo=puerto$/);

  await nav.getByRole("button", { name: "Canales" }).click();
  await expect(page.locator("#presetGroups .mundial-channel")).toHaveCount(2);
  const news = page.locator("#presetGroups").getByRole("button", { name: /Noticias/ });
  await expect(news.locator(".mundial-channel-logo")).toHaveCount(0);
  await expect(news.locator(".mundial-channel-placeholder svg")).toBeVisible();
  await page.getByRole("group", { name: "Filtrar canales" }).getByRole("button", { name: "Deportes" }).click();
  await expect(page.locator("#presetGroups .mundial-channel")).toHaveCount(1);
  await expect(page.locator("#presetGroups img")).toHaveAttribute("src", /canal=deportes$/);
  await expect(page.locator("#presetGroups .mundial-channel-placeholder")).toBeHidden();

  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  await page.locator("#globalSearch").fill("lima");
  const search = page.locator("#searchResults");
  await expect(search.getByRole("button", { name: /Deportes Lima/ })).toBeVisible();
  await search.getByRole("button", { name: /Lima FC vs Puerto FC/ }).click();
  await page.getByRole("button", { name: "Guardar en favoritos" }).click();
  await expect(page.getByRole("button", { name: "Quitar de favoritos" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Atrás", exact: true }).click();
  await expect(search.getByRole("button", { name: /Lima FC vs Puerto FC/ })).toBeFocused();
  await page.getByRole("button", { name: "Limpiar búsqueda" }).click();
  await expect(page.locator("#globalSearch")).toHaveValue("");

  await nav.getByRole("button", { name: "Favoritos" }).click();
  await page.locator("#savedEvents").getByRole("button", { name: /Lima FC vs Puerto FC/ }).click();
  await page.getByRole("button", { name: "Señal alternativa" }).click();
  await expect(page.locator("#playerStage iframe")).toHaveAttribute("src", /stream=liga-2/);
  await page.mouse.move(4, 4);
  await page.getByRole("button", { name: "Opciones" }).click();
  await expect(page.getByRole("button", { name: "Reintentar fuente" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#playerOptions")).toBeHidden();
  await expect(page.locator("#player")).toBeVisible();
  expect(errors).toEqual([]);
});

test("groups the compact agenda by competition and selects a date with the TV remote", async ({ page }, testInfo) => {
  const source = "https://streamxhd1.com";
  const today = "2026-12-12T20:00:00Z";
  const tomorrow = "2026-12-13T20:00:00Z";
  const tv = testInfo.project.name === "tv";
  await page.clock.setFixedTime(new Date(today));
  const event = (id, title, time, status) => ({
    id, title, time, status, servers: [{ name: "Principal", url: source + "/live1.php?stream=" + id }],
  });
  await page.route("**/.netlify/functions/**", (route) => {
    if (route.request().url().endsWith("/streamx-events")) return route.fulfill({ json: {
      streamxOrigin: source,
      sports: [{ name: "Fútbol", leagues: [
        { name: "Liga 1 Perú", events: [
          event("live", "Alianza Lima vs Melgar", today, "live"),
          event("today", "Cusco FC vs Sport Boys", today, "upcoming"),
          event("tomorrow", "Cienciano vs Grau", tomorrow, "upcoming"),
        ] },
        { name: "LaLiga", events: [event("league-two", "Real Madrid vs Girona", today, "upcoming")] },
      ] }],
    } });
    if (route.request().url().endsWith("/streamx-channels")) return route.fulfill({ json: { channels: [] } });
    return route.fulfill({ json: {} });
  });
  await page.goto("/?mode=" + (tv ? "tv" : "pc"));
  await page.getByRole("navigation", { name: "Navegación principal" }).getByRole("button", { name: "Agenda" }).click();
  const grid = page.locator("#agendaGrid");
  await expect(grid.locator(".agenda-feature")).toHaveCount(1);
  await expect(grid.locator(".agenda-competition")).toHaveCount(2);
  await expect(grid.locator(".agenda-entry")).toHaveCount(2);
  await expect(grid.getByRole("button", { name: "Alianza Lima vs Melgar" })).toHaveCount(1);

  const date = page.getByLabel("Fecha", { exact: true });
  if (tv) {
    await date.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator(".agenda-tv-picker")).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(page.locator(".agenda-tv-picker")).toHaveCount(0);
    await expect(date).toBeFocused();
  } else await date.selectOption("2026-12-13");
  await expect(grid.locator(".event-card")).toHaveCount(1);
  await expect(grid.getByRole("button", { name: "Cienciano vs Grau", exact: true })).toBeVisible();
  await expect(date).toHaveValue("2026-12-13");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
});
