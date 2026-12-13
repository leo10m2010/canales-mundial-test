const { test, expect } = require("@playwright/test");

async function preparePage(page, query = "") {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/.netlify/functions/**", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: "{}",
  }));
  await page.goto(`/${query}`);
  await page.waitForFunction(() => document.fonts.status === "loaded");
  return errors;
}

test("primary view change runs the branded ident", async ({ page }) => {
  const errors = await preparePage(page, "?mode=pc");
  const transitionStarted = await page.evaluate(() => {
    document.querySelector('[data-agenda-view="results"]').click();
    return document.querySelector("#sceneTransition").classList.contains("is-active");
  });
  expect(transitionStarted).toBe(true);
  await expect(page.locator("#sceneTransitionLabel")).toHaveText("Resultados");
  await expect(page.locator("#sceneTransitionDetail")).toHaveText("Marcadores finales");
  await expect(page.locator("#pageTitle")).toHaveText("Resultados");
  expect(errors).toEqual([]);
});

test("player reveals a loaded source and preserves context", async ({ page }) => {
  const errors = await preparePage(page, "?mode=pc");
  await page.evaluate(() => {
    const fixture = `${window.location.origin}/tests/fixture-player.html`;
    openItem({
      sourceName: "Servidor 1",
      sourceUrl: fixture,
      sourceKey: "fixture-1",
      name: "Partido de prueba",
      language: "Español",
      quality: "HD",
      type: "Web",
    }, { playlist: [], playlistTitle: "Prueba" });
  });
  await expect(page.locator("#player")).toBeVisible();
  await expect(page.locator("#playerStage iframe")).toHaveClass(/is-ready/);
  await expect(page.locator("#primaryPlayerPane")).toHaveAttribute("data-player-state", "ready");
  expect(errors).toEqual([]);
});

test("archived results open a compact dialog and restore the originating row", async ({ page }, testInfo) => {
  const errors = await preparePage(page, testInfo.project.name === "tv" ? "?mode=tv" : "?mode=pc");
  await page.evaluate(() => {
    archivedResults = [{
      id: "archive-1", title: "Levante vs Deportivo Alavés", names: ["Levante", "Deportivo Alavés"],
      league: "LaLiga", sport: "soccer", startsAt: new Date(Date.now() - 18 * 60 * 60_000).toISOString(),
      expiresAt: Date.now() + 4 * 60 * 60_000, status: "finished", scores: [1, 0], provider: "StreamX-HD",
    }];
    showHomeView("agenda");
    setAgendaView("results");
  });
  await expect(page.locator("#agendaDateSelect option:checked")).toHaveText("Últimas 24 horas");
  const row = page.locator('[data-event-id="archive-1"]');
  await expect(row.locator(".event-scoreline")).toHaveText("1 — 0");
  await expect(row.locator(".agenda-entry-time")).toHaveText(/\d{1,2}:\d{2} [ap]\. m\./);
  const match = row.getByRole("button", { name: "Levante vs Deportivo Alavés" });
  await match.click();
  const panel = page.getByRole("dialog");
  await expect(panel).toBeVisible();
  await expect(row).toBeVisible();
  await expect(panel.locator(".mundial-detail-score")).toHaveText("1 – 0");
  await expect(panel.getByText("StreamX-HD", { exact: true })).toBeVisible();
  expect((await panel.boundingBox()).height).toBeLessThan(page.viewportSize().height * 0.88);
  await page.evaluate(() => renderAgenda());
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(match).toBeFocused();
  expect(errors).toEqual([]);
});

test("a timed-out source fails over once to the next source", async ({ page }) => {
  const errors = await preparePage(page, "?mode=pc&sourceTimeout=1000");
  await page.evaluate(() => {
    const origin = window.location.origin;
    const sources = [
      { sourceName: "Servidor lento", sourceUrl: `${origin}/tests/hang`, sourceKey: "slow", name: "Prueba", language: "Español", quality: "HD", type: "Web" },
      { sourceName: "Servidor alterno", sourceUrl: `${origin}/tests/fixture-player.html`, sourceKey: "ready", name: "Prueba", language: "Español", quality: "HD", type: "Web" },
    ];
    openItem(sources[0], { playlist: sources, playlistTitle: "Servidores de prueba" });
  });
  await expect(page.locator("#playerStage iframe")).toHaveAttribute("src", /fixture-player\.html/, { timeout: 5000 });
  await expect(page.locator("#primaryPlayerPane")).toHaveAttribute("data-player-state", "ready");
  expect(errors).toEqual([]);
});

test("player controls hide after inactivity and wake on pointer or remote input", async ({ page }, testInfo) => {
  const tv = testInfo.project.name === "tv";
  await page.emulateMedia({ reducedMotion: "reduce" });
  await preparePage(page, tv ? "?mode=tv" : "?mode=pc");
  await page.evaluate((android) => {
    if (android) document.body.classList.add("android-tv-app");
    openItem({
      sourceName: "Servidor", sourceUrl: window.location.origin + "/tests/fixture-player.html",
      sourceKey: "toolbar", name: "Prueba", type: "Web",
    }, { keepFullscreen: android });
  }, tv);
  await expect(page.locator("#playerStage iframe")).toHaveClass(/is-ready/);
  await expect(page.locator("body")).not.toHaveClass(/is-scene-transitioning/);
  const clockStart = new Date();
  await page.clock.install({ time: clockStart });
  await page.clock.pauseAt(new Date(clockStart.getTime() + 1000));
  const toolbar = page.locator(".mundial-toolbar");
  const wakeFromRightEdge = async () => {
    const edge = await page.locator(".mundial-controls-edge").boundingBox();
    const x = edge.x + edge.width - 2;
    const y = edge.y + edge.height / 2;
    if (testInfo.project.name === "mobile") await page.touchscreen.tap(x, y);
    else await page.mouse.move(x, y);
    await expect(toolbar).toBeVisible();
  };
  if (tv) {
    await page.evaluate(() => {
      document.querySelector("#player").classList.add("android-toolbar-open");
      document.querySelector("#channelsButton").classList.add("android-focused");
      focusPlayerToolbar();
    });
  } else {
    await page.evaluate(() => revealControls());
    await page.clock.fastForward(3000);
    await expect(toolbar).toBeHidden();
    await wakeFromRightEdge();
    await expect(page.locator("#channelsButton")).toHaveAttribute("aria-expanded", "false");
    await page.getByRole("button", { name: "Pantalla completa", exact: true }).click();
    await expect(page.locator("#player")).toHaveClass(/is-fullscreen/);
  }

  await page.clock.fastForward(3000);
  await expect(toolbar).toBeHidden();
  await expect(page.locator("#player")).not.toHaveClass(/android-toolbar-open/);

  if (tv) {
    await page.keyboard.press("Enter");
    await expect(page.locator("#channelsButton")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(page.locator("#splitButton")).toBeFocused();
  } else {
    await wakeFromRightEdge();
  }
  await expect(toolbar).toBeVisible();
  await page.getByRole("button", { name: "Opciones" }).click();
  await page.clock.fastForward(3000);
  await expect(toolbar).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#playerOptions")).toBeHidden();
  await page.clock.fastForward(3000);
  await expect(toolbar).toBeHidden();
});

test("the signal's volume receives clicks with tools visible and after they hide", async ({ page }, testInfo) => {
  const tv = testInfo.project.name === "tv";
  await preparePage(page, tv ? "?mode=tv" : "?mode=pc");
  const source = "https://player-fixture.example/audio";
  await page.route(source, (route) => route.fulfill({ contentType: "text/html", body: `<!doctype html>
    <title>Prueba de audio</title>
    <button id="volume" aria-pressed="false" style="position:fixed;right:12px;bottom:5px;width:44px;height:44px">Audio</button>
    <script>document.getElementById('volume').onclick = function () {
      this.setAttribute('aria-pressed', this.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
    }</script>` }));
  await page.evaluate((url) => openItem({
    sourceName: "Audio", name: "Prueba de audio", sourceKey: "audio-check", sourceUrl: url, type: "Web",
  }, { keepFullscreen: true }), source);
  await expect(page.locator("#playerStage iframe")).toHaveClass(/is-ready/);
  await expect(page.locator("body")).not.toHaveClass(/is-scene-transitioning/);
  const toolbar = page.locator(".mundial-toolbar");
  const volume = page.frameLocator("#playerStage iframe").getByRole("button", { name: "Audio" });
  await page.evaluate(() => revealControls());
  await expect(toolbar).toBeVisible();
  await volume.click();
  await expect(volume).toHaveAttribute("aria-pressed", "true");
  await expect(toolbar).toBeHidden();
  await volume.click();
  await expect(volume).toHaveAttribute("aria-pressed", "false");
  if (tv) {
    await page.evaluate(() => revealControls());
    await page.getByRole("button", { name: "Opciones" }).click();
    await page.getByRole("button", { name: "Usar controles de la señal" }).click();
    await expect(page.locator("#playerStage iframe")).toBeFocused();
    await expect(page.locator("#playerOptions")).toBeHidden();
  }
});

test("all failed sources stop on a recoverable error", async ({ page }) => {
  const errors = await preparePage(page, "?mode=pc&sourceTimeout=1000");
  await page.evaluate(() => {
    const hang = `${window.location.origin}/tests/hang`;
    const sources = [
      { sourceName: "Servidor 1", sourceUrl: `${hang}?one`, sourceKey: "failed-1", name: "Prueba", language: "Español", quality: "HD", type: "Web" },
      { sourceName: "Servidor 2", sourceUrl: `${hang}?two`, sourceKey: "failed-2", name: "Prueba", language: "Español", quality: "HD", type: "Web" },
    ];
    openItem(sources[0], { playlist: sources, playlistTitle: "Servidores de prueba" });
  });
  await expect(page.locator("#primaryPlayerPane")).toHaveAttribute("data-player-state", "failed", { timeout: 5000 });
  await expect(page.locator("#playerStage .player-signal-title")).toHaveText("No pudimos abrir esta transmisión");
  await expect(page.locator("#playerStage .player-signal-action")).toHaveCount(2);
  expect(errors).toEqual([]);
});

test("scene ident visual", async ({ page }, testInfo) => {
  await preparePage(page, testInfo.project.name === "tv" ? "?mode=tv" : "?mode=pc");
  await page.evaluate(() => {
    window.clearTimeout(sceneTransitionTimer);
    window.clearTimeout(sceneTransitionCleanupTimer);
    document.body.classList.add("is-scene-transitioning");
    [sceneTransition, sceneTransitionPlayer].forEach((transition) => {
      transition.dataset.variant = "live";
      transition.classList.add("is-active");
    });
    sceneTransitionLabel.textContent = "En vivo";
    sceneTransitionDetail.textContent = "Argentina vs España";
  });
  await expect(page).toHaveScreenshot(`scene-ident-${testInfo.project.name}.png`);
});

test("branded player handoff visual", async ({ page }, testInfo) => {
  await preparePage(page, testInfo.project.name === "tv" ? "?mode=tv" : "?mode=pc");
  await page.evaluate(() => {
    openItem({
      sourceName: "Servidor 1",
      sourceUrl: `${window.location.origin}/tests/hang`,
      sourceKey: "visual-loading",
      name: "Argentina vs España",
      language: "Español",
      quality: "HD",
      type: "Web",
    }, { playlist: [], playlistTitle: "Servidores" });
  });
  await expect(page.locator("#playerStage .player-signal")).toBeVisible();
  await expect(page.locator("#playerGrid")).toHaveScreenshot(`player-handoff-${testInfo.project.name}.png`, {
    maxDiffPixelRatio: 0.03,
  });
});
