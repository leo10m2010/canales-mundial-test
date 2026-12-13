const { fixture, score } = require("./model");
const { list, str } = require("./agenda");
const { sportApiLeague } = require("./config");
const { normalizeFootballStats, normalizeHeadToHead, normalizeFootballForm } = require("./analysis");

const ESPN = "https://site.api.espn.com/apis/site/v2/sports/";
const NHL = "https://api-web.nhle.com/v1/score/";
const OPENLIGA = "https://api.openligadb.de/";
const OPENLIGA_HEADERS = { "User-Agent": "MundialPlus/5 (+https://github.com/leo10m2010/canales-mundial-test)" };
const FOOTBALL_DATA = "https://api.football-data.org/v4/competitions/";
const API_FOOTBALL = "https://v3.football.api-sports.io/fixtures";
const SPORTAPI = "https://sportapi.ai/api/";
const BIGBALLS = "https://api.bigballsdata.com/v1/";
const SPORTSDB = "https://www.thesportsdb.com/api/v1/json/";

function requireList(value) {
  if (!Array.isArray(value)) throw new Error("invalid_schema");
  return value;
}

function statusFor(value) {
  const status = str(value).toLowerCase().replace(/^status_/, "").replace(/[\s-]+/g, "_");
  if (/postpon|^(post|pst|ppd)$/.test(status)) return "postponed";
  if (/cancel|^canc$|abandon|^abd$/.test(status)) return "canceled";
  if (/suspend|interrupt|delay|^(susp|int|intr)$/.test(status)) return "suspended";
  if (/halftime|half_time|intermission|^ht$|^bt$|^in_break$|^breaktime$/.test(status)) return "halftime";
  if (/final|completed|finished|full_time|^off$|^(ft|aet|pen|match_finished|aw|awd|wo)$/.test(status)) return "finished";
  if (/^in$|^in_?progress$|^live$|^crit$|^playing$|^paused$|^(1h|2h|et|p|pt|q[1-4]|s[1-5])$/.test(status)) return "live";
  if (/^end_of_period$/.test(status)) return "live";
  if (/schedule|^pre$|^future$|^pregame$|^ns$|^tbd$|^timed$|^not_started$/.test(status)) return "scheduled";
  return null;
}

function displayPeriod(sport, number, kind) {
  if (!Number.isInteger(number) || number < 1) return "";
  if (sport === "basketball" || sport === "american football") return number <= 4 ? String(number) + "C" : "Prórroga " + (number - 4);
  if (sport === "hockey") return number <= 3 ? String(number) + "P" : kind === "SO" ? "Penales" : "Prórroga";
  if (sport === "baseball") return "Entrada " + number;
  if (sport === "tennis" || sport === "volleyball") return "Set " + number;
  if (sport === "mma" || sport === "boxing") return "Round " + number;
  if (sport === "rugby") return number <= 2 ? number + "T" : "Prórroga";
  return "";
}

function espnArtwork(team) {
  const logos = list(team.logos);
  return {
    logo: team.logo || team.headshot?.href || logos.find((logo) => !list(logo.rel).includes("dark"))?.href || team.teamIconUrl,
    darkLogo: team.logoDark || logos.find((logo) => list(logo.rel).includes("dark"))?.href,
  };
}

function espnPerson(row) {
  const entity = row.team || row.athlete || row;
  return {
    id: entity.id || row.id, name: entity.displayName || entity.fullName || entity.name,
    aliases: [entity.shortDisplayName, entity.shortName, entity.alternateName].filter(Boolean),
    abbreviation: entity.abbreviation, country: entity.flag?.alt, ...espnArtwork(entity),
    side: row.homeAway, kind: row.athlete ? "athlete" : row.team ? "team" : undefined,
    score: row.score, segments: list(row.linescores).map((entry) => entry.value),
    points: row.points ?? row.point, teamName: row.athlete?.team?.displayName,
  };
}

function espnFixtures(data, job) {
  return requireList(data?.events).flatMap((event) => {
    const grouped = list(event.groupings).flatMap((group) => list(group.competitions).map((entry) => ({ entry, group })));
    return (grouped.length ? grouped : list(event.competitions).map((entry) => ({ entry }))).map(({ entry, group }) => {
      const state = entry.status || event.status || {};
      const status = statusFor(state.type?.name) || statusFor(state.type?.state);
      const competitors = list(entry.competitors);
      const isRacing = job.sport === "f1" || job.sport === "motogp";
      const period = isRacing ? (entry.type?.text || entry.type?.abbreviation || "")
        : displayPeriod(job.sport, state.period) || (status === "live" && state.period && job.sport === "soccer"
          ? state.period <= 2 ? state.period + "T" : "Prórroga" : "");
      const isCombat = job.sport === "mma" || job.sport === "boxing";
      const league = entry.league?.name || (group ? event.name : data.leagues?.[0]?.name);
      const matchup = competitors.map(espnPerson);
      return {
        id: entry.id || event.id, time: entry.date || event.date, title: isRacing && entry.type?.text
          ? event.name + " " + entry.type.text : group || isCombat ? matchup.map((item) => item.name).join(" vs ") : event.name,
        league, status, period, clock: ["live", "halftime"].includes(status)
          ? isRacing ? (Number.isInteger(state.lap) ? "Vuelta " + state.lap : "")
            : job.sport === "baseball" ? state.type?.shortDetail : state.displayClock : "",
        participants: isRacing ? matchup.map((person) => ({ ...person, kind: "driver" })) : matchup,
      };
    });
  });
}

function nhlFixtures(data) {
  return requireList(data?.games).map((game) => {
    const status = game.clock?.inIntermission && ["LIVE", "CRIT"].includes(game.gameState) ? "halftime" : statusFor(game.gameState);
    return {
      id: game.id, time: game.startTimeUTC, league: "NHL", status,
      period: displayPeriod("hockey", game.periodDescriptor?.number, game.periodDescriptor?.periodType),
      clock: ["live", "halftime"].includes(status) ? game.clock?.timeRemaining : "",
      participants: [["home", game.homeTeam], ["away", game.awayTeam]].map(([side, team]) => ({
        id: team?.id, name: [team?.placeName?.default, team?.commonName?.default].filter(Boolean).join(" ") || team?.name?.default,
        aliases: [team?.commonName?.default, team?.name?.default], abbreviation: team?.abbrev, logo: team?.logo,
        darkLogo: team?.darkLogo, score: team?.score, side,
      })),
    };
  });
}

function openLigaFixtures(data, job) {
  return requireList(data).map((game) => {
    const final = list(game.matchResults).find((entry) => entry.resultTypeID === 2);
    const half = list(game.matchResults).find((entry) => entry.resultTypeID === 1);
    const goalScores = list(game.goals).map((goal) => [score(goal.scoreTeam1), score(goal.scoreTeam2)]);
    const lastGoal = goalScores.filter((scores) => scores.every((value) => value !== null))
      .sort(([a, b], [c, d]) => c + d - a - b)[0];
    const finished = game.matchIsFinished === true;
    const elapsed = (job.now ?? Date.now()) - Date.parse(game.matchDateTimeUTC);
    const live = !finished && elapsed >= 0 && elapsed <= 3 * 60 * 60_000 && Boolean(lastGoal || half);
    const halfGoals = (half?.pointsTeam1 ?? 0) + (half?.pointsTeam2 ?? 0);
    const scores = finished ? [final?.pointsTeam1, final?.pointsTeam2]
      : live && lastGoal && lastGoal[0] + lastGoal[1] > halfGoals ? lastGoal
        : live ? [half?.pointsTeam1, half?.pointsTeam2] : [];
    return {
      id: game.matchID, time: game.matchDateTimeUTC, league: game.leagueName || "Bundesliga", country: "Germany",
      status: finished ? "finished" : live ? "live" : null,
      matchday: game.group?.groupOrderID,
      participants: [[game.team1, scores[0], "home"], [game.team2, scores[1], "away"]].map(([team, score, side]) => ({
        id: team?.teamId, name: team?.teamName, aliases: [team?.shortName], logo: team?.teamIconUrl, score, side,
      })),
    };
  });
}

function footballDataFixtures(data) {
  return requireList(data?.matches).map((game) => ({
    id: game.id, time: game.utcDate, league: game.competition?.name, status: game.status === "PAUSED" ? "halftime" : statusFor(game.status),
    participants: [["home", game.homeTeam], ["away", game.awayTeam]].map(([side, team]) => ({
      id: team?.id, name: team?.name, aliases: [team?.shortName], abbreviation: team?.tla,
      logo: team?.crest, score: game.score?.fullTime?.[side], side,
    })),
  }));
}

function apiFootballFixtures(data) {
  if (Object.values(data?.errors || {}).some(Boolean) || data?.paging?.total > 1) throw new Error("incomplete_api_football");
  return requireList(data?.response).map((game) => {
    const status = statusFor(game.fixture?.status?.short);
    return {
      id: game.fixture?.id, time: game.fixture?.date, league: game.league?.name, status,
      clock: status === "live" && Number.isInteger(game.fixture.status.elapsed) ? game.fixture.status.elapsed + "′" : "",
      participants: ["home", "away"].map((side) => ({
        id: game.teams?.[side]?.id, name: game.teams?.[side]?.name, logo: game.teams?.[side]?.logo,
        score: game.goals?.[side], side,
      })),
    };
  });
}

function sportApiFixtures(data, job) {
  if (data?.success !== true || data.date !== job.day) throw new Error("invalid_schema");
  const rows = requireList(data.data);
  if (job.sport === "basketball") return rows.flatMap((game) => {
    if (game?.league?.slug !== "nba" || !str(game.start).endsWith("Z")) return [];
    const phase = str(game.status).toUpperCase();
    const status = phase === "AOT" ? "finished" : phase === "OT" ? "live" : statusFor(phase);
    const hasScore = ["live", "halftime", "finished"].includes(status);
    return [{
      id: game.id, time: game.start, league: "NBA", scope: "nba", status,
      period: status === "live" ? displayPeriod("basketball", game.period) : "",
      clock: status === "live" ? str(game.clock) : "",
      participants: ["home", "away"].map((side) => {
        const team = game[side];
        return { id: team?.id, name: team?.name, abbreviation: team?.abbreviation, side,
          score: hasScore ? team?.score : null, segments: hasScore ? team?.periods : [] };
      }),
    }];
  });
  return rows.flatMap((game) => {
    const league = sportApiLeague(game?.league_name, game?.league_geo || game?.league_zone, true);
    const time = str(game?.kickoff_utc);
    if (!time.endsWith("Z") || !str(game.league_name) || !str(game.home_team) || !str(game.away_team)) return [];
    const minute = str(game.minute).toUpperCase();
    const status = str(game.status).toUpperCase();
    const phase = status === "PENS" ? "finished"
      : status === "LIVE" && minute === "HT" ? "halftime" : statusFor(status);
    const liveMinute = minute.match(/^(\d{1,3}(?:\s*\+\s*\d{1,2})?)[′']?$/);
    const hasScore = ["live", "halftime", "finished"].includes(phase);
    return [{
      id: game.id, time, ...(league || { league: game.league_name, country: game.league_zone, scope: "analysis-only" }),
      leagueId: game.league_id, status: phase,
      clock: phase === "live" && liveMinute ? liveMinute[1].replace(/\s/g, "") + "′" : "",
      participants: ["home", "away"].map((side) => ({
        id: game[side + "_id"], name: game[side + "_team"], aliases: [game[side + "_short"]],
        score: hasScore ? game[side + "_score"] : null, side,
      })),
    }];
  });
}

function bigBallsFixtures(data, job) {
  if (data?.error) throw new Error("invalid_schema");
  return requireList(data?.data).flatMap((game) => {
    const league = sportApiLeague(game?.league);
    if (game?.sport !== "football" || league?.scope !== job.scope || game.time_precision === "date") return [];
    const status = statusFor(game.status);
    const hasScore = ["live", "halftime", "finished"].includes(status);
    return [{
      id: game.id, time: game.kickoff_utc, league: league.league, country: league.country, status,
      participants: ["home", "away"].map((side) => ({
        id: game[side]?.id, name: game[side]?.name, aliases: [game[side]?.short_name],
        score: hasScore ? game.score?.[side] : null, side,
      })),
    }];
  });
}

function bigBallsUrl(resource, job) {
  return BIGBALLS + resource + "?" + new URLSearchParams({ league: job.league, date: job.day, limit: "50" });
}

function bigBallsHeaders(key) {
  return { "X-Api-Key": key, "Bbs-Version": "2026-11-09" };
}

function apiGamesRequest(host, job, key) {
  const query = new URLSearchParams({ date: job.day, league: job.league, season: job.season, timezone: "UTC" });
  return [host + "/games?" + query, { "x-apisports-key": key }];
}

function apiGamesFixtures(data, job) {
  if (Object.values(data?.errors || {}).some(Boolean)) throw new Error("incomplete_api_games");
  return requireList(data?.response).map((game) => {
    const short = game.status?.short;
    const status = statusFor(short) || statusFor(game.status?.long);
    const set = short?.match(/^S([1-5])$/)?.[1];
    const half = short?.match(/^([12])H$/)?.[1];
    return {
      id: game.id, time: game.date, league: game.league?.name, status,
      period: displayPeriod(job.sport, Number(set || half)),
      clock: job.sport === "rugby" && status === "live" && Number.isInteger(game.status?.timer) ? game.status.timer + "′" : "",
      participants: ["home", "away"].map((side) => ({
        id: game.teams?.[side]?.id, name: game.teams?.[side]?.name, logo: game.teams?.[side]?.logo, side,
        score: game.scores?.[side]?.total ?? game.scores?.[side],
        segments: [1, 2, 3, 4, 5].map((index) => game.periods?.[side]?.["set_" + index]),
      })),
    };
  });
}

function dbFixtures(data, job) {
  const events = data?.events;
  if (events === null) return [];
  return requireList(events).filter((game) => {
    if (game.strSport !== job.dbSport) return false;
    if (["f1", "motogp", "mma", "boxing"].includes(job.sport)) {
      const type = { f1: /formula\s*1\b/i, motogp: /moto\s*gp/i, mma: /\b(ufc|mma|bellator|pfl|one championship)\b/i, boxing: /\bboxing\b/i };
      return type[job.sport].test(game.strLeague);
    }
    return true;
  }).map((game) => ({
    id: game.idEvent, time: game.strTimestamp ? (/(?:Z|[+-]\d{2}:\d{2})$/i.test(game.strTimestamp)
      ? game.strTimestamp : game.strTimestamp + "Z") : game.dateEvent && game.strTime ? game.dateEvent + "T" + game.strTime + "Z" : null,
    title: game.strEvent, league: game.strLeague, status: statusFor(game.strStatus),
    participants: ["Home", "Away"].map((side) => ({
      id: game["id" + side + "Team"], name: game["str" + side + "Team"], logo: game["str" + side + "TeamBadge"],
      score: game["int" + side + "Score"], side: side.toLowerCase(),
    })),
  }));
}

async function findSportsDbParticipants(query, get, key) {
  const base = SPORTSDB + encodeURIComponent(key) + "/";
  const name = encodeURIComponent(query.name);
  if (["tennis", "mma", "boxing", "f1", "motogp"].includes(query.sport)) {
    const data = await get(base + "searchplayers.php?p=" + name);
    if (data?.player === null) return [];
    return requireList(data?.player).flatMap((person) => {
      const description = [person.strTeam, person.strPosition, person.strLeague].map(str).join(" ");
      const valid = {
        tennis: person.strSport === "Tennis",
        mma: person.strSport === "Fighting" && /\b(?:ufc|mma|bellator|pfl|one championship)\b/i.test(description),
        boxing: person.strSport === "Fighting" && /\bbox(?:ing|er)\b/i.test(description),
        f1: person.strSport === "Motorsport" && /\bdriver\b/i.test(description),
        motogp: person.strSport === "Motorsport" && /\b(?:moto\s*gp|rider)\b/i.test(description),
      }[query.sport];
      if (!valid || !str(person.idPlayer) || !str(person.strPlayer)) return [];
      return [{
        id: str(person.idPlayer), name: str(person.strPlayer), sport: query.sport, country: person.strNationality,
        kind: query.sport === "f1" ? "driver" : query.sport === "motogp" ? "rider" : "athlete",
        competition: person.strTeam, aliases: str(person.strPlayerAlternate).split(/[,;|]/).map(str).filter(Boolean),
        images: [person.strCutout, person.strThumb, person.strRender].filter(Boolean),
      }];
    });
  }
    const data = await get(query.id ? base + "lookupteam.php?id=" + encodeURIComponent(query.id) : base + "searchteams.php?t=" + name);
  if (data?.teams === null) return [];
  return requireList(data?.teams).map((team) => ({
    id: str(team.idTeam), name: str(team.strTeam), sport: team.strSport, country: team.strCountry,
    competition: team.strLeague, aliases: str(team.strTeamAlternate).split(/[,;|]/).map(str).filter(Boolean),
    images: [team.strBadge, team.strTeamBadge].filter(Boolean), abbreviation: team.strTeamShort, kind: "team",
  })).filter((team) => team.id && team.name && team.sport);
}

async function findApiFootballTeams(query, get, key) {
  const url = new URL("https://v3.football.api-sports.io/teams");
  url.searchParams.set("search", query.name);
  if (query.country) url.searchParams.set("country", query.country);
  const payload = await get(url.href, { "x-apisports-key": key });
  if (Object.keys(payload?.errors || {}).length) throw new Error("api_football_error");
  return requireList(payload?.response).map(({ team }) => ({
    id: str(team?.id), name: str(team?.name), country: str(team?.country), sport: "soccer",
    images: [team?.logo].filter(Boolean), kind: "team",
  })).filter((team) => team.id && team.name);
}

function adapter(request, normalize, catalogRequest, normalizeCatalog) {
  return {
    async getFixtures(job, get, key) {
      const [url, headers] = request(job, key);
      const rows = normalize(await get(url, headers), job);
      const fixtures = rows.map((row) => fixture(row, job)).filter(Boolean);
      if (rows.length && !fixtures.length) throw new Error("invalid_fixtures");
      return fixtures;
    },
    async getLiveScores(job, get, key) { return this.getFixtures(job, get, key); },
    async getTeams(job, get, fixtures = []) {
      if (!catalogRequest) return [...new Map(fixtures.flatMap(this.getParticipants)
        .filter((team) => team.id).map((team) => [team.id, team])).values()];
      return normalizeCatalog(await get(catalogRequest(job)));
    },
    getTeamLogo(team) { return [team.darkLogo, team.logo].filter(Boolean); },
    getLeagues(fixtures) { return [...new Set(fixtures.map((row) => row.league).filter(Boolean))]; },
    getParticipants(row) { return row.participants; },
    healthCheck(record, now) { return record?.backoffUntil > now ? "backoff" : record?.failures ? "degraded" : record ? "current" : "pending"; },
  };
}

const adapters = {
  espn: adapter((job) => [ESPN + job.route + "/scoreboard?dates=" + job.day.replace(/-/g, "") + "&limit=1000"], espnFixtures,
    (job) => ESPN + job.route + "/teams?limit=500",
    (data) => requireList(data?.sports?.[0]?.leagues?.[0]?.teams).map(espnPerson).filter((team) => team.id)),
  nhl: adapter((job) => [NHL + job.day], nhlFixtures, () => "https://api-web.nhle.com/v1/standings/now",
    (data) => requireList(data?.standings).map((team) => ({
      abbreviation: team.teamAbbrev?.default, name: team.teamName?.default, logo: team.teamLogo,
    }))),
  openligadb: adapter((job) => [OPENLIGA + "getmatchdata/" + job.scope + "/" + job.season, OPENLIGA_HEADERS], openLigaFixtures),
  "football-data": adapter((job, key) => [FOOTBALL_DATA + job.league + "/matches?dateFrom=" + job.day + "&dateTo=" + job.day,
    { "X-Auth-Token": key }], footballDataFixtures),
  "api-football": adapter((job, key) => [API_FOOTBALL + "?season=" + job.season + "&league=" + job.league + "&date=" + job.day,
    { "x-apisports-key": key }], apiFootballFixtures),
  sportapi: adapter((job, key) => {
    const path = job.sport === "basketball"
      ? "basketball/games/date/" + job.day + "?" + new URLSearchParams({ tz: "America/Lima", league: "nba" })
      : "fixtures/date/" + job.day;
    return [SPORTAPI + path, { "X-Api-Key": key }];
  }, sportApiFixtures),
  bigballs: adapter((job, key) => [bigBallsUrl("matches", job), bigBallsHeaders(key)], bigBallsFixtures),
  "api-rugby": adapter((job, key) => apiGamesRequest("https://v1.rugby.api-sports.io", job, key), apiGamesFixtures),
  "api-volleyball": adapter((job, key) => apiGamesRequest("https://v1.volleyball.api-sports.io", job, key), apiGamesFixtures),
  thesportsdb: adapter((job, key) => {
    const query = new URLSearchParams({ d: job.day, s: job.dbSport });
    if (job.scope) query.set("l", job.scope);
    return [SPORTSDB + encodeURIComponent(key) + "/eventsday.php?" + query];
  }, dbFixtures),
};

adapters.sportapi.getMatchAnalysis = async function (job, get, key) {
  const headers = { "X-Api-Key": key };
  if (job.type === "stats") {
    return normalizeFootballStats(await get(SPORTAPI + "fixtures/" + job.fixtureId + "/stats", headers), job.fixtureId);
  }
  if (job.type === "form") {
    return normalizeFootballForm(await get(SPORTAPI + "standings/" + job.leagueId, headers), job.leagueId);
  }
  return normalizeHeadToHead(await get(SPORTAPI + "fixtures/h2h/" + job.teamIds.join("/"), headers), job.teamIds);
};

adapters.bigballs.getLiveScores = async function (job, get, key) {
  const fixtures = await this.getFixtures(job, get, key);
  if (!fixtures.some((row) => row.status !== "finished")) return fixtures;
  const data = await get(bigBallsUrl("scores", job), bigBallsHeaders(key));
  if (data?.error || !data?.data || (data.data.scores !== null && !Array.isArray(data.data.scores?.value))) {
    throw new Error("invalid_schema");
  }
  const updates = new Map(list(data.data.scores?.value).filter((row) => row?.match_id).map((row) => [row.match_id, row]));
  return fixtures.map((row) => {
    const update = updates.get(row.id);
    const status = statusFor(update?.status);
    const scores = [score(update?.home), score(update?.away)];
    if (!["live", "halftime", "finished"].includes(status) || scores.includes(null)
        || (row.status === "finished" && status !== "finished")) return row;
    const elapsed = update.clock?.elapsed_seconds;
    return { ...row, status, clock: status === "live" && Number.isInteger(elapsed) && elapsed >= 0 ? Math.floor(elapsed / 60) + "′" : "",
      participants: row.participants.map((team, index) => ({ ...team, score: scores[index] })) };
  });
};

adapters.openligadb.refreshMatchday = async (job, get, previous, now) => {
  const timedJob = { ...job, now };
  const closest = previous?.value?.reduce((best, row) =>
    !best || Math.abs(row.time - now) < Math.abs(best.time - now) ? row : best, null);
  if (!Number.isInteger(closest?.matchday) || Math.abs(closest.time - now) > 4 * 60 * 60_000) {
    return { value: await adapters.openligadb.getFixtures(timedJob, get) };
  }
  const group = job.scope + "/" + job.season + "/" + closest.matchday;
  const changedAt = await get(OPENLIGA + "getlastchangedate/" + group, OPENLIGA_HEADERS);
  if (typeof changedAt !== "string" || !Number.isFinite(Date.parse(changedAt))) throw new Error("invalid_schema");
  if (previous.group === group && previous.changedAt === changedAt) {
    return { value: previous.value, group, changedAt };
  }
  const rows = openLigaFixtures(await get(OPENLIGA + "getmatchdata/" + group, OPENLIGA_HEADERS), timedJob)
    .map((row) => fixture(row, timedJob)).filter(Boolean);
  if (!rows.length) throw new Error("invalid_fixtures");
  return { value: [...previous.value.filter((row) => row.matchday !== closest.matchday), ...rows], group, changedAt };
};

module.exports = { adapters, statusFor, displayPeriod, espnArtwork, findSportsDbParticipants, findApiFootballTeams };
