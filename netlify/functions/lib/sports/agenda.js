const { channelIdentity, hasChannel, parseParticipants } = require("../../../../agenda-scope");
const { fold, sportKey } = require("../../../../team-identity");

const leagueSports = { nhl: "hockey", nba: "basketball", wnba: "basketball", mlb: "baseball", nfl: "american football" };
const list = (value) => Array.isArray(value) ? value : [];
const str = (value) => typeof value === "string" || typeof value === "number" ? String(value).trim().slice(0, 300) : "";

function startsAt(value, timeZone = "America/Lima") {
  let text = str(value).replace(" ", "T");
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(text)) {
    const wallTime = Date.parse(text + "Z");
    if (!Number.isFinite(wallTime)) return null;
    try {
      const clock = new Intl.DateTimeFormat("sv-SE", {
        timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
        second: "2-digit", hourCycle: "h23",
      });
      let instant = wallTime;
      for (let attempt = 0; attempt < 2; attempt++) {
        instant += wallTime - Date.parse(clock.format(instant).replace(" ", "T") + "Z");
      }
      return instant;
    } catch {
      text += "-05:00";
    }
  }
  const time = Date.parse(text);
  return Number.isFinite(time) && text.includes("T") ? time : null;
}

function streamxSource(value) {
  try {
    const url = new URL(value);
    return /^https?:$/.test(url.protocol) && /^(?:www\.)?streamx-?hd\d*(?:\.[a-z0-9-]+)+$/i.test(url.hostname);
  } catch { return false; }
}

function currentSource(option, now) {
  return ["embed", "hls"].includes(option?.embed?.type) && /^https:\/\//.test(option.embed.decodedUrl)
    && (!option.embed.expiresAt || Date.parse(option.embed.expiresAt) > now);
}

function scopedAgenda({ stream, channels, futbol, feeds }, now) {
  const supplemental = [{ id: "futbol-libre", ...futbol }, ...list(feeds?.feeds)];
  const catalog = new Set([
    ...list(channels?.channels).filter((channel) => channel?.active !== false && channel?.status !== "off"
      && !/(?:adulto?|xxx|playboy|venus|\+18|18\+)/i.test([channel?.name, channel?.stream, channel?.url].join(" "))
      && (channel?.stream || channel?.codigo || channel?.code || channel?.id || streamxSource(channel?.url)))
      .map((channel) => ({ name: channel.name || channel.nombre || channel.title, region: channel.country || channel.pais })),
    ...supplemental.flatMap((entry) => list(entry.channels).filter((channel) => currentSource(channel, now))),
  ].filter(({ name }) => !/\b(?:adult|adulto|xxx|playboy|venus)\b/i.test(name || ""))
    .map(({ name, region }) => channelIdentity(name, region)).filter(Boolean));
  const streamEvents = list(stream?.sports).flatMap((sport) => list(sport.leagues).flatMap((league) =>
    list(league.events).filter(Boolean).map((event, index) => {
      const time = event.time || event.datetime || event.date;
      const title = str(event.title || (event.homeTeam && event.awayTeam && [event.homeTeam, event.awayTeam].join(" vs ")));
      const id = event.id || Buffer.from([title, time || "", index].join("|")).toString("base64").replace(/=+$/, "");
      return {
        id: str(id), title, sport: sport.id || sport.name || event.sport, league: event.league || league.name,
        country: event.country || event.leagueCountry || league.country,
        time: startsAt(time, event.timezone || event.tz), home: str(event.homeTeam), away: str(event.awayTeam),
        externalIds: event.sportsIds, provider: "StreamX-HD", status: event.status, duration: event.duration,
        extraTime: event.extraTime, homeLogo: event.homeLogo, awayLogo: event.awayLogo,
        teamIds: [event.idHomeTeam, event.idAwayTeam],
        scores: [event.homeScore ?? event.score?.home, event.awayScore ?? event.score?.away],
        channels: list(event.channelOptions),
        sources: list(event.servers).filter((server) => server?.active !== false && streamxSource(server?.url)),
      };
    })));
  const supplementalEvents = supplemental.flatMap((entry) => list(entry.events).filter(Boolean).map((event) => ({
    id: event.id ? entry.id + ":" + str(event.id) : "", title: str(event.title), sport: event.sport, league: event.league,
    country: event.country, time: startsAt(event.startsAt), channels: list(event.channelOptions),
    provider: entry.name || "Fútbol Libre",
    sources: list(event.channelOptions).filter((option) => currentSource(option, now)),
  })));
  return [...streamEvents, ...supplementalEvents].filter((event) =>
    event.id && event.title && hasChannel(event.sources, event.channels, catalog)).map((event) => ({
    id: event.id, title: event.title, sport: leagueSports[fold(event.league)] || sportKey(event.sport),
    league: str(event.league), country: str(event.country), time: event.time, externalIds: event.externalIds,
    names: event.home && event.away ? [event.home, event.away] : parseParticipants(event.title),
    provider: str(event.provider), status: str(event.status), duration: event.duration, extraTime: event.extraTime,
    homeLogo: str(event.homeLogo), awayLogo: str(event.awayLogo), scores: event.scores, teamIds: event.teamIds,
  }));
}

async function loadAgenda(request = {}) {
  const handlers = {
    stream: require("../../streamx-events"), channels: require("../../streamx-channels"),
    futbol: require("../../futbol-libre"), feeds: require("../../providers"),
  };
  const results = await Promise.all(Object.entries(handlers).map(async ([id, api]) => {
    try {
      const response = await api.handler({ blobs: request.blobs, httpMethod: "GET" });
      return [id, response.statusCode === 200 ? JSON.parse(response.body) : null];
    } catch { return [id, null]; }
  }));
  const payload = Object.fromEntries(results);
  return { events: scopedAgenda(payload, Date.now()), primaryAvailable: Boolean(payload.stream?.sports || payload.futbol?.events
    || payload.feeds?.feeds?.some((feed) => feed.state === "current")) };
}

module.exports = { loadAgenda, scopedAgenda, startsAt, list, str };
