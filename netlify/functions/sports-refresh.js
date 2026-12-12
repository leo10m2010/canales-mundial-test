const blobs = require("./lib/persistent-cache");
const agenda = require("./lib/sports/agenda");
const configuration = require("./lib/sports/config");
const service = require("./lib/sports/service");

async function reserveRefresh(store, now) {
  const key = "refresh-lease";
  const previous = await store.getWithMetadata(key, { type: "json" });
  if (previous?.data?.until > now) return false;
  const condition = previous ? { onlyIfMatch: previous.etag } : { onlyIfNew: true };
  return (await store.setJSON(key, { until: now + 45_000 }, condition)).modified;
}

exports.handler = async (event) => {
  const now = Date.now();
  const store = blobs.openStore(event, service.STORAGE_NAME);
  const empty = { statusCode: 204, body: "" };
  if (!store) throw new Error("sports_storage_unavailable");
  if (!(await reserveRefresh(store, now))) return empty;
  const settings = configuration.loadConfig();
  if (!settings.enabled.size && !settings.curated.length) {
    await store.setJSON(service.SNAPSHOT_KEY, { version: 1, updatedAt: now, events: {} });
    return empty;
  }
  const input = await agenda.loadAgenda();
  if (!input.primaryAvailable) {
    console.warn("[sports] agenda_unavailable");
    return empty;
  }
  await service.refreshSports({ store, events: input.events, config: settings, now, deadline: now + 24_000 });
  return empty;
};
