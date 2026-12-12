import blobs from "./lib/persistent-cache.js";
import agenda from "./lib/sports/agenda.js";
import configuration from "./lib/sports/config.js";
import service from "./lib/sports/service.js";

export const config = { schedule: "* * * * *" };

async function reserveRefresh(store, now) {
  const key = "refresh-lease";
  const previous = await store.getWithMetadata(key, { type: "json" });
  if (previous?.data?.until > now) return false;
  const condition = previous ? { onlyIfMatch: previous.etag } : { onlyIfNew: true };
  return (await store.setJSON(key, { until: now + 45_000 }, condition)).modified;
}

export default async function () {
  const now = Date.now();
  const store = blobs.openStore({}, service.STORAGE_NAME);
  if (!store) throw new Error("sports_storage_unavailable");
  if (!(await reserveRefresh(store, now))) return new Response(null, { status: 204 });
  const settings = configuration.loadConfig();
  if (!settings.enabled.size && !settings.curated.length) {
    await store.setJSON(service.SNAPSHOT_KEY, { version: 1, updatedAt: now, events: {} });
    return new Response(null, { status: 204 });
  }
  const input = await agenda.loadAgenda();
  if (!input.primaryAvailable) {
    console.warn("[sports] agenda_unavailable");
    return new Response(null, { status: 204 });
  }
  await service.refreshSports({ store, events: input.events, config: settings, now, deadline: now + 24_000 });
  return new Response(null, { status: 204 });
}
