import blobs from "./lib/persistent-cache.js";
import service from "./lib/sports/service.js";
import configuration from "./lib/sports/config.js";
import artwork from "./lib/sports/artwork.js";

export default async function (request) {
  if (request.method !== "GET") return new Response(null, { status: 405, headers: { Allow: "GET" } });
  const store = blobs.openStore({}, service.STORAGE_NAME);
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
  return Response.json({ version: 1, updatedAt: stored?.updatedAt ?? null, events }, {
    headers: {
      "Cache-Control": "public, max-age=0, s-maxage=30, stale-while-revalidate=30",
      "Netlify-CDN-Cache-Control": "public, durable, s-maxage=30, stale-while-revalidate=30",
    },
  });
}
