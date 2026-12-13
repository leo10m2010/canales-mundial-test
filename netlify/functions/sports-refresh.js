const blobs = require("./lib/persistent-cache");
const agenda = require("./lib/sports/agenda");
const configuration = require("./lib/sports/config");
const service = require("./lib/sports/service");
const history = require("./lib/sports/history");
const { refreshForecasts } = require("./lib/sports/forecasts");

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
  const [input] = await Promise.all([agenda.loadAgenda(event), refreshForecasts(store, now)]);
  if (!input.primaryAvailable) {
    console.warn("[sports] agenda_unavailable");
    if (settings.enabled.has("sportapi")) {
      await service.refreshSports({ store, events: [], config: settings, now, deadline: now + 24_000,
        includeAnalysisCatalog: true, preserveAgenda: true });
    }
    return empty;
  }
  const previous = await blobs.readRecord(store, history.HISTORY_KEY);
  const recent = history.updateHistory(previous, input.events, now);
  let snapshot;
  if (!settings.enabled.size && !settings.curated.length && !settings.artworkProviders.size) {
    snapshot = { version: 1, updatedAt: now, events: {} };
    await store.setJSON(service.SNAPSHOT_KEY, snapshot);
  } else {
    snapshot = await service.refreshSports({ store, events: recent, config: settings, now, deadline: now + 24_000, includeAnalysisCatalog: true });
  }
  await store.setJSON(history.HISTORY_KEY, { updatedAt: now, events: history.recordFinals(recent, snapshot.events, now) });
  return empty;
};
