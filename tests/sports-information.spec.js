const { test, expect } = require("@playwright/test");
const { scopedAgenda, startsAt } = require("../netlify/functions/lib/sports/agenda");
const { match, fixture } = require("../netlify/functions/lib/sports/model");
const { loadConfig } = require("../netlify/functions/lib/sports/config");
const { refreshSports } = require("../netlify/functions/lib/sports/service");
const { adapters, findSportsDbParticipants, statusFor } = require("../netlify/functions/lib/sports/adapters");
const { updateHistory, recordFinals, publicResults } = require("../netlify/functions/lib/sports/history");

const stream = "https://streamxhd1.com/live1.php?stream=";
const instant = "2026-12-10T23:30:00Z";
const now = Date.parse(instant);
const names = ["San Jose Sharks", "Los Angeles Kings"];
const dark = (code) => "https://a.espncdn.com/i/teamlogos/nhl/500-dark/" + code + ".png";
const homeLogo = dark("sj");
const awayLogo = dark("la");
const sharks = { id: "18", abbreviation: "SJ", displayName: names[0], logos: [{ href: homeLogo, rel: ["full", "dark"] }] };
const kings = { id: "8", abbreviation: "LA", displayName: names[1], logos: [{ href: awayLogo, rel: ["full", "dark"] }] };
const original = { id: "match-sharks", title: names.join(" vs "), names, sport: "hockey", league: "NHL", time: now };

test("results survive removal from the agenda and expire 24 hours after the finish", () => {
  const day = 86_400_000;
  const end = now + 165 * 60_000;
  const current = updateHistory(null, [{ ...original, provider: "StreamX-HD", sources: [] }], now);
  const archive = recordFinals(current, { [original.id]: {
    status: "finished", provider: "nhl", participants: [{ score: 1 }, { score: 0 }],
  } }, end);
  const reappeared = updateHistory({ events: archive }, [original], end + 60_000);
  const retained = updateHistory({ events: reappeared }, [], end + day - 1);
  const [result] = publicResults({ events: retained }, new Set(["nhl"]), end + day - 1);
  expect(result).toMatchObject({ id: original.id, status: "finished", scores: [1, 0], expiresAt: end + day });
  expect(result).not.toHaveProperty("sources");
  expect(publicResults({ events: retained }, new Set(), end + day - 1)[0]).toMatchObject({ status: "elapsed", scores: [] });
  expect(publicResults({ events: retained }, new Set(["nhl"]), end + day)).toEqual([]);
});

test("OpenLigaDB refreshes a matchday only when it changes and uses the reported live score", async () => {
  const paths = [];
  const job = { provider: "openligadb", scope: "bl1", season: 2026, sport: "soccer" };
  const row = {
    matchID: 15, matchDateTimeUTC: instant, leagueName: "Bundesliga",
    group: { groupOrderID: 8 }, matchIsFinished: false,
    team1: { teamId: 1, teamName: "Augsburg" }, team2: { teamId: 2, teamName: "Werder Bremen" },
    goals: [{ scoreTeam1: 1, scoreTeam2: 0 }],
  };
  const get = async (url) => {
    paths.push(new URL(url).pathname);
    return url.includes("getlastchangedate") ? instant : [row];
  };
  const time = now + 30 * 60_000;
  const initial = await adapters.openligadb.refreshMatchday(job, get, null, time);
  expect(initial.value[0].status).toBe("live");
  expect(initial.value[0].participants.map((team) => team.score)).toEqual([1, 0]);
  const changed = await adapters.openligadb.refreshMatchday(job, get, initial, time);
  const unchanged = await adapters.openligadb.refreshMatchday(job, get, changed, time);
  expect(unchanged).toEqual(changed);
  expect(paths).toEqual(["/getmatchdata/bl1/2026", "/getlastchangedate/bl1/2026/8",
    "/getmatchdata/bl1/2026/8", "/getlastchangedate/bl1/2026/8"]);
});

function nhlScoreboard(status = "STATUS_IN_PROGRESS") {
  function competition(id, teamA = kings, teamB = sharks) {
    return {
      id, date: instant, status: { type: { name: status }, period: 2, displayClock: "08:45" },
      competitors: [{ homeAway: "home", team: teamA, score: "2" }, { homeAway: "away", team: teamB, score: "3" }],
    };
  }
  return { leagues: [{ name: "NHL" }], events: [
    { name: names.slice().reverse().join(" vs "), competitions: [competition("espn-123")] },
    { name: "Oilers vs Kraken", competitions: [competition("outside", { displayName: "Oilers" }, { displayName: "Kraken" })] },
  ] };
}

function memoryStore() {
  const store = new Map();
  return {
    get: async (key) => store.has(key) ? structuredClone(store.get(key)) : null,
    setJSON: async (key, value) => { store.set(key, structuredClone(value)); },
  };
}

function testConfig(quota = 20) {
  return loadConfig({
    SPORTS_DATA_PROVIDERS: "espn", SPORTS_DATA_PERMISSIONS: '{"espn":"Grant used in tests"}',
    SPORTS_DATA_DAILY_LIMITS: JSON.stringify({ espn: quota }),
    MUNDIAL_TEAM_BADGE_APPROVALS: JSON.stringify(Object.fromEntries([[sharks.id, homeLogo], [kings.id, awayLogo]]
      .map(([id, url]) => ["espn:" + id, { darkUrl: url, credit: "ESPN", permission: "Artwork fixture approval" }]))),
  });
}

test("the base requires an existing signal or a matching published channel and preserves original IDs", () => {
  const scope = scopedAgenda({
    stream: { sports: [{ name: "Football", leagues: [{ name: "Premier League", events: [
      { id: 75, title: "Arsenal vs Chelsea", time: "2026-12-10 18:30", servers: [{ url: stream + "local" }] },
      { id: 76, title: "Everton vs Liverpool", time: "2026-12-10 18:30", servers: [{ url: "https://untrusted.invalid/" }] },
    ] }] }] },
    channels: { channels: [{ id: "espn3", name: "ESPN 3 HD" }, { id: "espn4", name: "ESPN 4", active: false }] },
    futbol: { events: [
      { id: "fl1", title: original.title, league: "NHL", sport: "futbol", startsAt: instant, channelOptions: [{ name: "ESPN 3 móvil" }] },
      { id: "fl2", title: "Unassociated fixture", startsAt: instant, channelOptions: [{ name: "ESPN 4" }] },
    ] },
  }, now);
  expect(scope.map(({ id, sport, time }) => [id, sport, time])).toEqual([["75", "soccer", now], ["futbol-libre:fl1", "hockey", now]]);
  expect(startsAt("2026-07-05 16:00", "Europe/London")).toBe(Date.parse("2026-07-05T15:00:00Z"));
});

test("matching uses identifiers and aliases and rejects ambiguous matches, distinct divisions and other sports", () => {
  const event = { id: "pl", sport: "soccer", country: "Inglaterra", league: "Premier League", time: now,
    title: "Manchester United vs Paris Saint-Germain", names: ["Man Utd", "PSG"] };
  const context = { provider: "espn", scope: "soccer/eng.1" };
  const row = (id, fields = {}) => fixture({ id, time: now, sport: "soccer", country: "England", league: "Premier League",
    participants: [{ id: 1, name: "Paris Saint-Germain", score: 2 }, { id: 2, name: "Manchester United", score: 0 }], ...fields }, context);
  const scopes = new Set(["soccer/eng.1"]);
  const result = match(event, [row("a")], scopes);
  expect(result.order).toEqual([1, 0]);
  expect(result.confidence).toBeGreaterThan(90);
  expect(match(event, [row("a"), row("b")], scopes).state).toBe("ambiguous");
  expect(match({ ...event, externalIds: { espn: "b" } }, [row("a"), row("b")], scopes).confidence).toBe(100);
  for (const fields of [{ sport: "basketball" }, { league: "Premier League Women" }, { title: "Reserve match" }, { country: "Spain" }]) {
    expect(match(event, [row("a", fields)], scopes).state).toBe("unmatched");
  }
  expect(statusFor("STATUS_HALFTIME")).toBe("halftime");
  expect(statusFor("POSTPONED")).toBe("postponed");
  expect(statusFor("STATUS_SUSPENDED")).toBe("suspended");
  expect(statusFor("STATUS_CANCELED")).toBe("canceled");
});

test("refresh publishes a left join, dark artwork and old valid scores during provider outages and limits", async () => {
  const calls = [];
  let bad = false;
  async function fetcher(input) {
    calls.push(input);
    if (input.endsWith(".png")) {
      return new Response('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 500"><path d="M0 0h500v500H0Z"/></svg>',
        { headers: { "content-type": "image/svg+xml" } });
    }
    if (input.endsWith("/teams?limit=500")) {
      return Response.json({ sports: [{ leagues: [{ teams: [{ team: sharks }, { team: kings }] }] }] });
    }
    return bad ? new Response(null, { status: 429, headers: { "retry-after": "600" } }) : Response.json(nhlScoreboard());
  }
  const store = memoryStore();
  const events = [original, { ...original, id: "no-match", names: ["Boston Bruins", "New York Rangers"], title: "Bruins vs Rangers" }];
  const config = testConfig();
  const first = await refreshSports({ store, events, config, now, fetcher });
  expect(Object.keys(first.events)).toEqual(["match-sharks"]);
  const actual = first.events[original.id];
  expect(actual.externalIds).toEqual({ espn: "espn-123" });
  expect(actual).toMatchObject({ originalId: original.id, status: "live", period: "2P", clock: "08:45", stale: false });
  expect(actual.participants.map((team) => [team.name, team.score, team.images[0].url])).toEqual([
    [names[0], 3, homeLogo], [names[1], 2, awayLogo],
  ]);
  const requestCount = calls.length;
  await refreshSports({ store, events, config, now: now + 20_000, fetcher });
  expect(calls).toHaveLength(requestCount);
  bad = true;
  const degraded = await refreshSports({ store, events, config, now: now + 61_000, fetcher });
  expect(degraded.events[original.id]).toMatchObject({ observedAt: now, stale: true });
  const limited = calls.length;
  await refreshSports({ store, events, config, now: now + 125_000, fetcher });
  expect(calls).toHaveLength(limited);
  const lowQuota = await refreshSports({ store: memoryStore(), events, config: testConfig(1), now, fetcher });
  expect(Object.keys(lowQuota.events)).toHaveLength(0);
  expect(calls).toHaveLength(limited + 1);
});

test("tennis and combat keep athlete IDs, sets, periods and unknown scores", async () => {
  const player = (id, name, games) => ({ id, athlete: { fullName: name, headshot: { href: "https://a.espncdn.com/player.png" } },
    linescores: games.map((value) => ({ value })) });
  const fight = { id: "competition", date: instant, status: { type: { state: "in" }, period: 2, displayClock: "4:12" },
    competitors: [player("1", "First Athlete", [6, 2]), player("2", "Second Athlete", [4, 3])] };
  const results = await adapters.espn.getFixtures({ provider: "espn", sport: "tennis", route: "tennis/atp", day: "2026-12-10" },
    async () => ({ events: [{ name: "ATP", groupings: [{ competitions: [fight] }] }] }));
  expect(results[0]).toMatchObject({ period: "Set 2", clock: "4:12", status: "live" });
  expect(results[0].participants[0]).toMatchObject({ kind: "athlete", score: null, id: "1", segments: [6, 2] });
  const combat = await adapters.espn.getFixtures({ provider: "espn", sport: "mma", route: "mma/ufc", day: "2026-12-10" },
    async () => ({ events: [{ name: "UFC", competitions: [fight] }] }));
  expect(combat[0]).toMatchObject({ period: "Round 2", status: "live" });
  const fetchPortraits = async () => ({ player: [
    { idPlayer: "1", strPlayer: "First Athlete", strSport: "Fighting", strTeam: "UFC", strCutout: "https://r2.thesportsdb.com/portrait.png" },
    { idPlayer: "2", strPlayer: "First Athlete", strSport: "Fighting", strTeam: "Boxing", strThumb: "https://r2.thesportsdb.com/other.png" },
  ] });
  const portraits = await findSportsDbParticipants({ name: "First Athlete", sport: "mma" }, fetchPortraits, "test");
  expect(portraits.map((person) => [person.id, person.kind, person.images[0]])).toEqual([
    ["1", "athlete", "https://r2.thesportsdb.com/portrait.png"],
  ]);
});

test("only existing channel-backed cards display sports data and keep the original player signal", async ({ page }, testInfo) => {
  await page.clock.setFixedTime(new Date(instant));
  const made = (id, title, playable) => ({ id, title, time: instant, servers: playable ? [{ name: "Señal original", url: stream + id }] : [] });
  const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a81sAAAAASUVORK5CYII=";
  await page.route("https://a.espncdn.com/**", (route) => route.fulfill({ contentType: "image/png", body: Buffer.from(png, "base64") }));
  await page.route(stream + "**", (route) => route.fulfill({ contentType: "text/html", body: "<title>Signal</title>" }));
  await page.route("**/.netlify/functions/**", (route) => {
    const path = new URL(route.request().url()).pathname.split("/").at(-1);
    if (path === "streamx-events") return route.fulfill({ json: { streamxOrigin: "https://streamxhd1.com", sports: [{ name: "Hockey", leagues: [
      { name: "NHL", events: [made(original.id, original.title, true), made("duplicate", original.title, true),
        made("unmatched", "Canucks vs Kraken", true), made("no-channel", "Blues vs Jets", false)] },
    ] }] } });
    if (path === "streamx-channels") return route.fulfill({ json: { channels: [] } });
    if (path === "sports-information") return route.fulfill({ json: { version: 1, updatedAt: now, events: {
      [original.id]: { originalId: original.id, startsAt: instant, status: "live", period: "2P", clock: "08:45", observedAt: now - 180_000,
        participants: [{ name: names[0], score: 3, images: [{ url: homeLogo }] }, { name: names[1], score: 2, images: [{ url: awayLogo }] }] },
      outside: { originalId: "outside", participants: [{ name: "Rangers" }, { name: "Flames" }] },
    } } });
    return route.fulfill({ json: {} });
  });
  await page.goto("/?mode=" + (testInfo.project.name === "tv" ? "tv" : "pc"));
  await page.getByRole("navigation").getByRole("button", { name: "Agenda" }).click();
  const cards = page.locator("#agendaGrid .event-card");
  await expect(cards).toHaveCount(2);
  const card = cards.filter({ hasText: original.title });
  await expect(card.locator(".is-home img")).toHaveAttribute("src", homeLogo);
  await expect(card.locator(".is-away img")).toHaveAttribute("src", awayLogo);
  await expect(card.locator(".event-scoreline")).toHaveText("3 — 2");
  await expect(card.locator(".event-timing-text")).toContainText("2P · 08:45 · Datos desactualizados");
  await expect(cards.filter({ hasText: "Canucks vs Kraken" })).toHaveCount(1);
  await card.getByRole("button", { name: "Ver partido" }).click();
  await expect(page.locator("#playerStage iframe")).toHaveAttribute("src", stream + original.id);
});
