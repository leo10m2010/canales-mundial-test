const { test, expect } = require("@playwright/test");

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
  await expect(page.locator("#agendaViewTabs").getByRole("button", { name: "Por fecha" })).toHaveAttribute("aria-pressed", "true");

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

  await nav.getByRole("button", { name: "Favoritos" }).click();
  await page.locator("#savedEvents").getByRole("button", { name: /Lima FC vs Puerto FC/ }).click();
  await page.getByRole("button", { name: "Señal alternativa" }).click();
  await expect(page.locator("#playerStage iframe")).toHaveAttribute("src", /stream=liga-2/);
  if (testInfo.project.name === "tv") await page.mouse.move(4, 4);
  await page.getByRole("button", { name: "Opciones" }).click();
  await expect(page.getByRole("button", { name: "Reintentar fuente" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#playerOptions")).toBeHidden();
  await expect(page.locator("#player")).toBeVisible();
  expect(errors).toEqual([]);
});
