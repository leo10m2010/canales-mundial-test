const blobs = require("./lib/persistent-cache");
const service = require("./lib/sports/service");
const configuration = require("./lib/sports/config");
const artwork = require("./lib/sports/artwork");

exports.handler = async (request) => {
  if (request.httpMethod !== "GET") return { statusCode: 405, headers: { Allow: "GET" }, body: "" };
  const store = blobs.openStore(request, service.STORAGE_NAME);
  const stored = await blobs.readRecord(store, service.SNAPSHOT_KEY);
  const config = configuration.loadConfig(process.env, () => {});
  const events = Object.fromEntries(Object.entries(stored?.events || {}).flatMap(([id, event]) => {
    if (!Array.isArray(event?.participants) || (event.provider !== "catalog" && !config.enabled.has(event.provider))) return [];
    const participants = event.participants.map((team) => ({ ...team,
      images: (team.images || []).filter((image) => artwork.approvedImage(image.provider, image.id, image.url, config.imageApprovals)) }));
    if (event.provider === "catalog" && participants.every((team) => !team.images.length)) return [];
    const externalIds = Object.fromEntries(Object.entries(event.externalIds || {}).filter(([provider]) => config.enabled.has(provider)));
    return [[id, { ...event, participants, externalIds }]];
  }));
  return {
    statusCode: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=30, stale-while-revalidate=30",
      "Netlify-CDN-Cache-Control": "public, durable, s-maxage=30, stale-while-revalidate=30",
    },
    body: JSON.stringify({ version: 1, updatedAt: stored?.updatedAt ?? null, events }),
  };
};
