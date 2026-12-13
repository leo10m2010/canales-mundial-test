const blobs = require("./lib/persistent-cache");
const service = require("./lib/sports/service");
const configuration = require("./lib/sports/config");
const artwork = require("./lib/sports/artwork");
const { HISTORY_KEY, publicResults } = require("./lib/sports/history");
const { readForecasts, mergeForecasts } = require("./lib/sports/forecasts");

exports.handler = async (request) => {
  if (request.httpMethod !== "GET") return { statusCode: 405, headers: { Allow: "GET" }, body: "" };
  const store = blobs.openStore(request, service.STORAGE_NAME);
  const catalogRequested = request.queryStringParameters?.catalog === "analysis";
  const [stored, archive, forecasts] = await Promise.all([
    blobs.readRecord(store, service.SNAPSHOT_KEY), catalogRequested ? null : blobs.readRecord(store, HISTORY_KEY),
    catalogRequested ? readForecasts(store) : null,
  ]);
  const config = configuration.loadConfig(process.env, () => {});
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "public, max-age=0, s-maxage=30, stale-while-revalidate=30",
    "Netlify-CDN-Cache-Control": "public, durable, s-maxage=30, stale-while-revalidate=30",
    "Netlify-Vary": "query=catalog",
  };
  if (catalogRequested) {
    const calendar = config.enabled.has("sportapi") && Array.isArray(stored?.analysisCatalog) ? stored.analysisCatalog : [];
    return { statusCode: 200, headers, body: JSON.stringify({ version: 1,
      events: mergeForecasts(calendar, forecasts) }) };
  }
  const events = Object.fromEntries(Object.entries(stored?.events || {}).flatMap(([id, event]) => {
    if (!Array.isArray(event?.participants) || (event.provider !== "catalog" && !config.enabled.has(event.provider))) return [];
    const participants = event.participants.map((team) => ({ ...team,
      images: (team.images || []).filter((image) => artwork.approvedImage(image.provider, image.id, image.url, config.imageApprovals)) }));
    if (event.provider === "catalog" && participants.every((team) => !team.images.length)) return [];
    const externalIds = Object.fromEntries(Object.entries(event.externalIds || {}).filter(([provider]) => config.enabled.has(provider)));
    const { analysis, ...entry } = event;
    return [[id, { ...entry, participants, externalIds,
      ...(analysis?.provider === "sportapi" && config.enabled.has("sportapi") && { analysis }) }]];
  }));
  return {
    statusCode: 200,
    headers,
    body: JSON.stringify({ version: 1, updatedAt: stored?.updatedAt ?? null, events, artworkDiagnostics: stored?.artworkDiagnostics,
      sportapi: config.enabled.has("sportapi") ? stored?.sportapi || "pending" : "not_configured",
      bigballs: config.enabled.has("bigballs") ? stored?.bigballs || "pending" : "not_configured",
      results: publicResults(archive, config.enabled, Date.now()) }),
  };
};
