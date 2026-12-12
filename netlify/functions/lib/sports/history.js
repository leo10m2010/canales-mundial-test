const { score } = require("./model");
const { statusFor } = require("./adapters");

const HISTORY_KEY = "results/v1";
const DAY = 24 * 60 * 60_000;
const MINUTE = 60_000;
const DURATIONS = { soccer: 130, basketball: 150, hockey: 165, baseball: 230, "american football": 220,
  tennis: 240, boxing: 160, mma: 225, f1: 165, motogp: 120 };

function estimatedEnd(event) {
  const duration = Number(event.duration);
  const extra = Number(event.extraTime);
  const minutes = duration > 0 && duration <= 600 ? duration : DURATIONS[event.sport] || 180;
  return event.time + (minutes + (extra > 0 && extra <= 180 ? extra : 0)) * MINUTE;
}

function updateHistory(previous, current, now) {
  const recent = new Map((previous?.events || []).filter((event) =>
    Number.isFinite(event.time) && (event.finalizedAt || estimatedEnd(event)) + DAY > now).map((event) => [event.id, event]));
  for (const event of current) {
    if (!Number.isFinite(event.time) || event.time > now + DAY || estimatedEnd(event) + DAY <= now) continue;
    const preceding = recent.get(event.id);
    const status = statusFor(event.status);
    if (preceding?.finalizedAt && !["finished", "canceled"].includes(status)) {
      recent.set(event.id, { ...event, status: preceding.status, finalizedAt: preceding.finalizedAt,
        finalProvider: preceding.finalProvider, scores: preceding.scores, seenAt: now });
      continue;
    }
    const finalizedAt = ["finished", "canceled"].includes(status) ? preceding?.finalizedAt || now : undefined;
    recent.set(event.id, { ...event, status, finalizedAt, seenAt: now,
      scores: (event.scores || []).map(score) });
  }
  return [...recent.values()].sort((a, b) => b.time - a.time).slice(0, 450);
}

function recordFinals(events, sports, now) {
  return events.map((event) => {
    const data = sports[event.id];
    if (!["finished", "canceled"].includes(data?.status)) return event;
    return {
      ...event,
      finalizedAt: event.finalizedAt || now,
      status: data.status,
      finalProvider: data.provider,
      scores: data.participants.length === 2 ? data.participants.map((team) => score(team.score)) : [],
    };
  });
}

function publicResults(history, enabled, now) {
  return (history?.events || []).flatMap((event) => {
    const finalAllowed = !event.finalProvider || enabled.has(event.finalProvider);
    const verified = finalAllowed && ["finished", "canceled"].includes(event.status);
    const end = verified ? event.finalizedAt || estimatedEnd(event) : estimatedEnd(event);
    if (event.time > now || end > now || end + DAY <= now) return [];
    if (!verified && ["postponed", "suspended", "scheduled"].includes(event.status)) return [];
    if (!verified && event.status === "live" && now - event.seenAt < 15 * MINUTE) return [];
    return [{
      id: event.id, title: event.title, league: event.league, sport: event.sport, country: event.country,
      startsAt: new Date(event.time).toISOString(), names: event.names, provider: event.provider,
      homeLogo: event.homeLogo, awayLogo: event.awayLogo, expiresAt: end + DAY,
      status: verified ? event.status : "elapsed",
      scoreProvider: verified && event.finalProvider || undefined,
      scores: verified && event.scores?.length === 2 ? event.scores : [],
    }];
  });
}

module.exports = { HISTORY_KEY, updateHistory, recordFinals, publicResults };
