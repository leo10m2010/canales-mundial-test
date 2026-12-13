const { createHash } = require("node:crypto");
const { fold, identity, selectTeam, sameTeam } = require("../../../../team-identity");
const { readRecord, writeRecord } = require("../persistent-cache");
const { match, catalogKey, MINUTE } = require("./model");
const { adapters, findSportsDbParticipants, findApiFootballTeams } = require("./adapters");
const { scopesFor, sportsDay } = require("./config");
const { approvedImage, validateImage, readBytes } = require("./artwork");
const { footballAnalysisJobs, assembleFootballAnalysis } = require("./analysis");

const DAY = 1440 * MINUTE;
const MAX_HOLD = 4 * 60 * MINUTE;
const PROVIDER_ORDER = ["nhl", "espn", "sportapi", "bigballs", "api-football", "api-rugby", "api-volleyball", "football-data", "openligadb", "thesportsdb"];
const SCORE_FEEDS = new Set(["sportapi", "bigballs"]);
const FINISHED = new Set(["finished", "canceled"]);
const STORAGE_NAME = "mundial-sports-information";
const SNAPSHOT_KEY = "published/v1";

function recordKey(prefix, value) {
  return prefix + "/" + createHash("sha256").update(value).digest("hex");
}

function fixtureRecordKey(job) {
  return recordKey(job.provider === "sportapi" && job.sport === "soccer" ? "football-calendar-v2" : "fixtures", job.key);
}

async function inBatches(items, width, task) {
  const results = [];
  for (let index = 0; index < items.length; index += width) {
    results.push(...await Promise.all(items.slice(index, index + width).map(task)));
  }
  return results;
}

function isCurrent(row, now) {
  return row && now - row.updatedAt <= MAX_HOLD;
}

function scoreFeedState(records) {
  if (records.some((row) => ["http_401", "http_403"].includes(row?.failureCode))) return "credentials_rejected";
  if (records.some((row) => row?.updatedAt && !row.failures)) return "ready";
  return records.length ? "pending" : "idle";
}

function requestBudget(config, now, previous, fetcher, deadline) {
  const day = sportsDay(now, "UTC");
  const month = day.slice(0, 7);
  const used = previous?.day === day ? (previous.used || {}) : {};
  const monthlyUsed = previous?.month === month ? (previous.monthlyUsed || {}) : {};
  const blocked = previous?.blocked || {};
  let remaining = 18;
  function consume(provider) {
    if (!remaining || Date.now() >= deadline) throw new Error("request_budget");
    if (blocked[provider] > now) throw new Error("provider_backoff");
    const count = used[provider] || 0;
    const { dailyLimit = 100, monthlyLimit } = config.enabled.get(provider) || config.artworkProviders?.get(provider) || {};
    if (count >= dailyLimit) throw new Error("quota_reached");
    if (monthlyLimit) {
      const monthlyCount = monthlyUsed[provider] || 0;
      if (monthlyCount >= monthlyLimit) {
        const [year, monthNumber] = month.split("-").map(Number);
        throw Object.assign(new Error("quota_reached"), { retryAfter: Date.UTC(year, monthNumber, 1) - now });
      }
      monthlyUsed[provider] = monthlyCount + 1;
    }
    used[provider] = count + 1;
    remaining--;
  }
  return {
    counts: { day, used, blocked, month, monthlyUsed },
    async get(provider, url, headers) {
      consume(provider);
      const response = await fetcher(url, { headers, redirect: "error", signal: AbortSignal.timeout(2500) });
      if (!response.ok) {
        await response.body?.cancel();
        const retry = response.headers.get("retry-after");
        const retryAfter = /^\d+$/.test(retry || "") ? Number(retry) * 1000 : Date.parse(retry) - now;
        if ([401, 403, 429].includes(response.status)) blocked[provider] = now + Math.max(retryAfter || 0, 5 * MINUTE);
        throw Object.assign(new Error("http_" + response.status), { status: response.status, retryAfter });
      }
      const mime = response.headers.get("content-type") || "";
      if (!/application\/(?:[\w.+-]+\+)?json\b/i.test(mime)) {
        await response.body?.cancel();
        throw new Error("invalid_mime");
      }
      return JSON.parse((await readBytes(response, 5 * 1024 * 1024)).toString("utf8"));
    },
    async image(provider, artwork) {
      consume(provider);
      return validateImage(artwork, fetcher);
    },
  };
}

async function cachedQuery({ store, job, ttl, now, budget, config, catalog = false, allowRetry, analysis = false }) {
  const key = analysis || catalog ? recordKey(analysis ? "match-analysis" : "teams", job.key) : fixtureRecordKey(job);
  const previous = await readRecord(store, key);
  if (previous?.backoffUntil > now || now - (previous?.updatedAt ?? -Infinity) < ttl) return previous;
  const adapter = adapters[job.provider];
  const provider = config.enabled.get(job.provider);
  const get = (url, headers) => budget.get(job.provider, url, headers);
  const query = () => analysis ? adapter.getMatchAnalysis(job, get, provider.key)
    : catalog ? adapter.getTeams(job, get)
    : job.active ? adapter.getLiveScores(job, get, provider.key) : adapter.getFixtures(job, get, provider.key);
  try {
    let data;
    if (adapter.refreshMatchday && !catalog) {
      data = await adapter.refreshMatchday(job, get, previous, now);
    } else {
      try { data = { value: await query() }; } catch (error) {
        if (!allowRetry || ![502, 503, 504].includes(error.status) || error.retryAfter > 0) throw error;
        data = { value: await query() };
      }
    }
    const record = { ...data, updatedAt: now, failures: 0 };
    await writeRecord(store, key, record);
    return record;
  } catch (error) {
    const code = /^http_\d{3}$/.test(error.message) ? error.message
      : ["quota_reached", "request_budget", "invalid_schema", "invalid_fixtures", "invalid_mime", "incomplete_api_football", "incomplete_api_games"].includes(error.message)
        ? error.message : error.name === "TimeoutError" ? "timeout" : "upstream_error";
    if (code === "request_budget" || error.message === "provider_backoff") return previous;
    const failures = (previous?.failures || 0) + 1;
    const backoff = code === "quota_reached" ? error.retryAfter ?? (DAY - now % DAY)
      : Math.max(error.retryAfter || 0, code === "http_429" || (error.status >= 401 && error.status <= 403) ? 5 * MINUTE : MINUTE,
        Math.min(60, 2 ** Math.min(failures - 1, 6)) * MINUTE);
    const record = { ...previous, failures, failureCode: code, backoffUntil: now + backoff };
    console.warn("[sports] provider_query_failed", job.provider, job.scope, code);
    await writeRecord(store, key, record);
    return record;
  }
}

function plan(events, previous, config, now) {
  const jobs = new Map();
  const eventJobs = new Map();
  for (const event of events) {
    if (!Number.isFinite(event.time) || event.time < now - DAY || event.time > now + 2 * DAY) continue;
    const prior = previous[event.id];
    const final = FINISHED.has(prior?.status) && Math.abs(Date.parse(prior.startsAt) - event.time) <= 120 * MINUTE;
    if (final && now - (prior.finalizedSeenAt || prior.observedAt) > 10 * MINUTE) continue;
    const distance = Math.abs(event.time - now);
    const active = !final && (["live", "halftime"].includes(prior?.status) || event.time <= now + 15 * MINUTE);
    const sameDayScoreWindow = event.time <= now + 5 * MINUTE;
    const withinLiveWindow = event.time >= now - MAX_HOLD;
    const scopes = scopesFor(event, config).filter((job) =>
      SCORE_FEEDS.has(job.provider)
        ? sameDayScoreWindow || (job.provider === "sportapi" && event.sport === "soccer" && event.time <= now + 2 * 60 * MINUTE)
        : event.time >= now - 2 * MAX_HOLD);
    eventJobs.set(event.id, scopes);
    for (const job of scopes) {
      const existing = jobs.get(job.key);
      const jobActive = active && (!SCORE_FEEDS.has(job.provider) || withinLiveWindow)
        && (job.provider !== "sportapi" || event.sport !== "soccer" || sameDayScoreWindow);
      if (!existing) jobs.set(job.key, { ...job, active: jobActive, distance });
      else {
        existing.active ||= jobActive;
        existing.distance = Math.min(existing.distance, distance);
      }
    }
  }
  return { eventJobs, jobs: [...jobs.values()].sort((a, b) =>
    Number(b.active) - Number(a.active) || a.distance - b.distance
    || PROVIDER_ORDER.indexOf(a.provider) - PROVIDER_ORDER.indexOf(b.provider)) };
}

function referenceTeam(job, participant, teams) {
  const refs = teams.get(job.provider + "/" + job.scope) || [];
  const reference = job.provider === "nhl"
    ? refs.find((entry) => participant.abbreviation && entry.abbreviation === participant.abbreviation)
    : refs.find((entry) => participant.id && entry.id === participant.id);
  if (!reference) return participant;
  return { ...participant, name: job.provider === "nhl" ? reference.name || participant.name : participant.name,
    aliases: [...participant.aliases, ...(reference.aliases || [])], logo: reference.logo || participant.logo,
    darkLogo: reference.darkLogo || participant.darkLogo };
}

function completeScore(candidate) {
  return candidate.participants.length === 2 && candidate.participants.every((team) => Number.isFinite(team.score));
}

function needsFootballBackup(event, jobs, data, now) {
  const primary = jobs.filter((job) => job.provider === "sportapi");
  const candidates = primary.flatMap((job) => {
    const record = data.get(job.key);
    return record?.failures === 0 && now - record.updatedAt <= 2 * MINUTE ? record.value : [];
  });
  const result = match(event, candidates, new Set(primary.map((job) => job.scope)));
  if (result.state !== "matched") return true;
  const { candidate } = result;
  return !completeScore(candidate) && !["postponed", "canceled", "suspended"].includes(candidate.status)
    && (candidate.status !== "scheduled" || event.time <= now);
}

function sportsResult(event, data, jobs, teamRefs, stats, now) {
  const matches = [];
  for (const provider of PROVIDER_ORDER) {
    const providerJobs = jobs.filter((job) => job.provider === provider);
    if (!providerJobs.length) continue;
    const scopes = new Set(providerJobs.map((job) => job.scope).filter(Boolean));
    const records = providerJobs.flatMap((job) => {
      const record = data.get(job.key);
      return isCurrent(record, now) ? (record.value || []).map((row) => ({ ...row, record,
        participants: adapters[provider].getParticipants(row).map((team) => referenceTeam(job, team, teamRefs)) })) : [];
    }).sort((a, b) => b.record.updatedAt - a.record.updatedAt);
    const result = match(event, records, scopes);
    if (result.state === "matched") matches.push(result);
    else if (result.state === "ambiguous") stats.ambiguous++;
  }
  if (!matches.length) return null;
  const hasScore = ({ candidate }) => candidate.participants.some((team) => team.score !== null || team.segments.some(Number.isFinite));
  const stale = ({ candidate }) => Boolean(candidate.record.failures || now - candidate.record.updatedAt > 2 * MINUTE);
  const quality = (entry) => {
    const candidate = entry.candidate;
    const confirmedState = ["postponed", "canceled", "suspended"].includes(candidate.status);
    return 8 * Number(!stale(entry)) + 2 * Number(Boolean(candidate.status)) + Number(hasScore(entry))
      + 10 * Number(completeScore(candidate) || (confirmedState && !stale(entry)))
      + 2 * Number(FINISHED.has(candidate.status));
  };
  const preferred = [...matches].sort((a, b) => quality(b) - quality(a))[0];
  const { candidate, order, confidence } = preferred;
  const participants = order.length ? order.map((index) => candidate.participants[index])
    : candidate.participants.slice(0, 12);
  const observedAt = candidate.record.updatedAt;
  const state = candidate.status;
  const showScore = state !== "scheduled" && (state || hasScore(preferred));
  return {
    matches,
    row: {
      originalId: event.id, externalIds: Object.fromEntries(matches.map(({ candidate: item }) => [item.provider, item.id])),
      sport: event.sport, country: candidate.country || event.country, competition: candidate.league || event.league,
      startsAt: new Date(candidate.time).toISOString(), provider: candidate.provider, confidence, observedAt,
      stale: !FINISHED.has(state) && Boolean(candidate.record.failures
        || (["live", "halftime"].includes(state) && stale(preferred))), status: state,
      period: candidate.period, clock: candidate.clock,
      participants: participants.map((team, index) => ({
        agendaName: order.length ? event.names[index] : undefined,
        name: team.name, kind: team.kind, abbreviation: team.abbreviation, side: order.length ? (index === 0 ? "home" : "away") : team.side,
        score: showScore ? team.score : null, segments: showScore ? team.segments : [],
        points: state === "live" ? team.points : null, teamName: team.teamName || undefined,
      })),
    },
  };
}

function existingArtwork(participant, config, now) {
  return (participant?.images || []).filter((image) => now - image.validatedAt <= 30 * DAY
    && approvedImage(image.provider, image.id, image.url, config.imageApprovals));
}

function addImageTask(tasks, record, config, provider, id, urls) {
  let queued = false;
  for (const url of urls) {
    const image = approvedImage(provider, id, url, config.imageApprovals);
    if (!image || record.images.some((entry) => entry.url === image.url)) continue;
    const key = [provider, id, image.url].join("|");
    const task = tasks.get(key) || { image, records: new Set() };
    task.records.add(record);
    tasks.set(key, task);
    queued = true;
  }
  return queued;
}

async function searchTeamArtwork(queries, tasks, config, budget, now, store) {
  const providers = [
    { id: "thesportsdb", find: findSportsDbParticipants },
    { id: "api-football", find: findApiFootballTeams },
  ].filter(({ id }) => (config.artworkProviders?.has(id) || config.enabled.has(id))
    && Object.keys(config.imageApprovals).some((key) => key.startsWith(id + ":")));
  if (!providers.length) return 0;
  let errors = 0;
  const batch = [...queries.values()].filter(({ record }) => !(record.searchedAt > now - DAY)).slice(0, 2);
  await inBatches(batch, 2, async ({ record, query }) => {
    let failed = false;
    for (const { id: provider, find } of providers) {
      if (provider === "api-football" && (query.sport !== "soccer" || !query.country
        || identity(query.name, query.competition).division !== "||")) continue;
      const settings = config.artworkProviders?.get(provider) || config.enabled.get(provider);
      const byId = provider === "thesportsdb" ? query.sportsDbId : "";
      const request = byId ? { ...query, id: byId } : query;
      try {
        const teams = await find(request, (url, headers) => budget.get(provider, url, headers), settings.key);
        const selection = selectTeam(request, teams.filter((team) => !byId || sameTeam(query, team)));
        const team = selection.team;
        if (!team) continue;
        record.ids[provider] = team.id;
        record.name ||= team.name;
        record.country ||= team.country;
        record.abbreviation ||= team.abbreviation;
        record.source ||= provider;
        record.kind ||= team.kind;
        record.validation = "matched";
        if (team.kind !== "team") record.affiliation ||= team.competition;
        const available = [];
        for (const url of team.images) {
          if (!approvedImage(provider, team.id, url, config.imageApprovals)) continue;
          const previousFailure = await readRecord(store, recordKey("image-failure", provider + "/" + url));
          if (!(previousFailure?.until > now)) available.push(url);
        }
        if (addImageTask(tasks, record, config, provider, team.id, available)) break;
      } catch (error) {
        if (error.message === "request_budget") return;
        failed = true;
        errors++;
        console.warn("[sports] team_lookup_failed", provider, error.status || "upstream_error");
      }
    }
    record.searchedAt = failed ? now - DAY + 10 * MINUTE : now;
  });
  return errors;
}

async function loadAnalysisCatalog({ store, now, budget, config, data }) {
  const day = sportsDay(now);
  const start = Date.parse(day + "T00:00:00-05:00");
  // UTC dates cover both Peru days, including games after 7 p.m. in Lima.
  const dates = [day, sportsDay(now + DAY), sportsDay(now + 2 * DAY)];
  const days = await inBatches(dates, 2, async (date) => {
    const job = { provider: "sportapi", sport: "soccer", scope: "football-calendar", day: date, key: "sportapi/" + date };
    const existing = data.get(job.key);
    if (existing?.value) return existing;
    return cachedQuery({ store, job, ttl: (date === day ? 30 : date === dates[1] ? 90 : 360) * MINUTE, now, budget, config });
  });
  const found = new Map();
  for (const record of days.sort((a, b) => (b?.updatedAt || 0) - (a?.updatedAt || 0))) {
    if (!record?.value || now - record.updatedAt > DAY) continue;
    for (const candidate of record.value) {
      if (found.has(candidate.id) || candidate.time < start || candidate.time >= start + 2 * DAY) continue;
      const [home, away] = candidate.participants;
      if (!home || !away) continue;
      const row = { id: candidate.id, league: candidate.league, startsAt: new Date(candidate.time).toISOString(),
        status: candidate.status, clock: candidate.clock, stale: Boolean(record.failures),
        participants: [home, away].map(({ name, score }) => ({ name, score })) };
      found.set(candidate.id, { row, matched: { candidate, order: [0, 1] } });
    }
  }
  return [...found.values()].sort((a, b) => a.matched.candidate.time - b.matched.candidate.time);
}

async function refreshSports({ store, events, config, now = Date.now(), deadline, fetcher = fetch,
  includeAnalysisCatalog = false, preserveAgenda = false }) {
  const [previous, savedCatalog, counts] = await Promise.all([
    readRecord(store, SNAPSHOT_KEY), readRecord(store, "catalog/v1"), readRecord(store, "quotas/v1"),
  ]);
  const lastEvents = previous?.events || {};
  const catalog = savedCatalog || {};
  const budget = requestBudget(config, now, counts, fetcher, deadline || Date.now() + 20_000);
  const { eventJobs, jobs } = plan(events, lastEvents, config, now);
  const primaryJobs = jobs.filter((job) => job.provider !== "bigballs");
  const overflow = primaryJobs.slice(8);
  const offset = overflow.length ? (Math.floor(now / MINUTE) * 6) % overflow.length : 0;
  const primaryBatch = [...primaryJobs.slice(0, 8), ...[...overflow.slice(offset), ...overflow.slice(0, offset)].slice(0, 6)];
  const populated = await inBatches(primaryBatch, 4, async (job) => [job.key,
    await cachedQuery({ store, job,
      ttl: job.provider === "openligadb" ? (job.active && job.distance <= 3 * 60 * MINUTE ? MINUTE : 6 * 60 * MINUTE)
        : job.provider === "sportapi" ? (job.active ? (job.sport === "basketball" ? 2 * MINUTE : 50_000) : 60 * MINUTE)
        : job.active ? 50_000 : 9 * MINUTE, now, budget, config, allowRetry: job.active })]);
  const pendingJobs = primaryJobs.filter((job) => !primaryBatch.includes(job)).slice(0, 32);
  const cached = await inBatches(pendingJobs, 8, async (job) => [job.key, await readRecord(store, fixtureRecordKey(job))]);
  const data = new Map([...populated, ...cached]);
  if (config.enabled.has("bigballs")) {
    const missing = new Set();
    for (const event of events) {
      const scopes = eventJobs.get(event.id) || [];
      const backups = scopes.filter((job) => job.provider === "bigballs");
      if (backups.length && needsFootballBackup(event, scopes, data, now)) {
        for (const job of backups) missing.add(job.key);
      }
    }
    const backupBatch = jobs.filter((job) => missing.has(job.key)).slice(0, 8);
    const backupRecords = await inBatches(backupBatch, 3, async (job) => [job.key,
      await cachedQuery({ store, job, ttl: (job.active ? 2 : 60) * MINUTE, now, budget, config })]);
    for (const [key, value] of backupRecords) data.set(key, value);
    populated.push(...backupRecords);
  }
  const artConfigured = Object.keys(config.imageApprovals).length > 0;
  const teamJobs = new Map(jobs.filter((job) => (job.provider === "nhl" || (job.provider === "espn" && artConfigured
    && !["mma", "boxing", "tennis", "motogp", "f1"].includes(job.sport))) && data.get(job.key)?.value?.length)
    .map((job) => [job.provider + "/" + job.scope, { ...job, key: job.provider + "/" + job.scope }]));
  const teamRefs = new Map(await inBatches([...teamJobs].slice(0, 4), 3, async ([key, job]) => {
    const result = await cachedQuery({ store, job, ttl: DAY, now, budget, config, catalog: true });
    return [key, result?.value];
  }));

  const stats = { matched: 0, unmatched: 0, ambiguous: 0, withoutArtwork: 0, stale: 0, duplicateIds: 0 };
  const samples = { unmatched: [], ambiguous: [], withoutArtwork: [], stale: [] };
  function note(kind, fields) {
    if (samples[kind].length < 8) samples[kind].push(fields);
  }
  const published = Object.create(null);
  const checkArtwork = new Map();
  const fallbackTeams = new Map();
  const analysisMatches = [];
  const curated = (config.curated || []).flatMap((team) => {
    const id = String(team?.id || "");
    if (!team?.name || !team.sport || (team.aliases && !Array.isArray(team.aliases))
      || !approvedImage(team.provider, id, team.url, config.imageApprovals)) return [];
    return [{ ...team, id: team.provider + ":" + id, externalId: id }];
  });
  const seen = new Set();
  for (const event of events) {
    if (seen.has(event.id)) { stats.duplicateIds++; continue; }
    seen.add(event.id);
    const alias = config.eventAliases[event.sport + ":" + fold(event.title)];
    const queryEvent = typeof alias === "string" && !event.names.length ? { ...event, title: alias.slice(0, 300) } : event;
    const ambiguousBefore = stats.ambiguous;
    const result = sportsResult(queryEvent, data, eventJobs.get(event.id) || [], teamRefs, stats, now);
    if (stats.ambiguous > ambiguousBefore) note("ambiguous", { id: event.id, title: event.title });
    let row;
    if (!result) {
      const last = lastEvents[event.id];
      if (last && config.enabled.has(last.provider) && Math.abs(Date.parse(last.startsAt) - event.time) <= 120 * MINUTE
        && (now - last.observedAt < MAX_HOLD || FINISHED.has(last.status))) {
        published[event.id] = {
          ...last,
          participants: last.participants.map((team) => ({ ...team, images: existingArtwork(team, config, now) })),
          stale: !FINISHED.has(last.status),
        };
        if (published[event.id].stale) {
          stats.stale++;
          note("stale", { id: event.id, provider: last.provider });
        }
        continue;
      }
      if (eventJobs.get(event.id)?.length) {
        stats.unmatched++;
        note("unmatched", { id: event.id, title: event.title });
      }
      if (!event.names.length || !Number.isFinite(event.time)) continue;
      row = { originalId: event.id, sport: event.sport, startsAt: new Date(event.time).toISOString(),
        competition: event.league, country: event.country, observedAt: now, provider: "catalog",
        status: null, participants: event.names.map((name) => ({ name, agendaName: name })) };
    } else {
      row = result.row;
      stats.matched++;
      const sportApiMatch = event.sport === "soccer" && result.matches.find(({ candidate }) => candidate.provider === "sportapi");
      if (sportApiMatch) analysisMatches.push({ row, matched: sportApiMatch });
      if (FINISHED.has(row.status)) row.finalizedSeenAt = lastEvents[event.id]?.finalizedSeenAt || row.observedAt;
      if (row.stale) {
        stats.stale++;
        note("stale", { id: event.id, provider: row.provider });
      }
    }
    published[event.id] = row;
    row.participants.forEach((participant, index) => {
      const localName = event.names[index] || participant.name;
      const key = recordKey("participant", catalogKey(event.sport, localName, event.league, event.country));
      const individual = ["tennis", "mma", "boxing", "f1", "motogp"].includes(event.sport);
      const id = String(event.teamIds?.[index] || "");
      const query = { name: localName, sport: event.sport, competition: event.league, country: individual ? "" : event.country,
        sportsDbId: !individual && /^\d{1,15}$/.test(id) ? id : "" };
      const previousTeam = catalog[key];
      const record = { internalId: key.split("/")[1], name: participant.name, sport: event.sport, competition: row.competition,
        country: row.country, kind: participant.kind || previousTeam?.kind, abbreviation: participant.abbreviation || previousTeam?.abbreviation,
        affiliation: participant.teamName || previousTeam?.affiliation,
        updatedAt: now, searchedAt: previousTeam?.searchedAt,
        source: result?.row.provider || previousTeam?.source, validation: result ? "matched" : previousTeam?.validation || "pending",
        ids: { ...previousTeam?.ids }, aliases: [...new Set([localName, ...(previousTeam?.aliases || [])])].slice(0, 12),
        images: existingArtwork(previousTeam, config, now) };
      catalog[key] = record;
      participant.catalogId = record.internalId;
      let queued = false;
      const seed = selectTeam(query, curated).team;
      if (seed) {
        record.ids[seed.provider] = seed.externalId;
        record.validation = "reviewed";
        queued = addImageTask(checkArtwork, record, config, seed.provider, seed.externalId, [seed.darkUrl, seed.url]);
      }
      for (const { candidate, order } of result?.matches || []) {
        const team = candidate.participants[order.length ? order[index] : candidate.provider === row.provider ? index : -1];
        if (!team?.id) continue;
        record.ids[candidate.provider] = team.id;
        record.aliases = [...new Set([...record.aliases, ...team.aliases])].slice(0, 12);
        record.country ||= team.country;
        const urls = adapters[candidate.provider].getTeamLogo(team);
        if (["athlete", "driver"].includes(team.kind)) {
          // A licensed, manually verified portrait can be keyed to the athlete's upstream ID.
          const grant = config.imageApprovals[candidate.provider + ":" + team.id];
          urls.push(grant?.darkUrl, grant?.url);
        }
        queued = addImageTask(checkArtwork, record, config, candidate.provider, team.id, urls) || queued;
      }
      if (!queued && !record.images.length) {
        fallbackTeams.set(key, { record, query });
      }
      participant.images = record.images;
    });
  }
  const artworkDiagnostics = { apiErrors: await searchTeamArtwork(fallbackTeams, checkArtwork, config, budget, now, store), imageErrors: 0 };
  await inBatches([...checkArtwork.values()].slice(0, 8), 3, async ({ image, records }) => {
    const failureKey = recordKey("image-failure", image.provider + "/" + image.url);
    const failure = await readRecord(store, failureKey);
    if (failure?.until > now) return;
    try {
      const valid = { ...await budget.image(image.provider, image), validatedAt: now };
      for (const record of records) record.images.push(valid);
    } catch (error) {
      if (error.message === "request_budget" || error.message === "provider_backoff") return;
      const quota = error.message === "quota_reached";
      if (!quota) {
        artworkDiagnostics.imageErrors++;
        await writeRecord(store, failureKey, { until: now + 60 * MINUTE });
        for (const record of records) record.searchedAt = undefined;
      }
      console.warn("[sports] artwork_unavailable", image.provider, image.id, quota ? "quota" : "invalid_or_inaccessible");
    }
  });
  for (const [id, row] of Object.entries(published)) {
    // Competing artwork requests can complete out of order. Preserve the authorized dark variant first.
    row.participants = row.participants.map((team) => {
      const person = catalog["participant/" + team.catalogId];
      const images = [...new Map((team.images || []).map((entry) => [entry.url, entry])).values()].sort((a, b) => {
        const dark = (item) => config.imageApprovals[item.provider + ":" + item.id]?.darkUrl === item.url
          || /(?:500-dark|_dark\.)/.test(item.url);
        return Number(dark(b)) - Number(dark(a));
      }).slice(0, 4);
      if (!images.length) {
        stats.withoutArtwork++;
        note("withoutArtwork", { id, participant: team.name });
      }
      return { ...team, kind: team.kind || person?.kind, teamName: team.teamName || person?.affiliation, images };
    });
    if (row.provider === "catalog" && row.participants.every((team) => !team.images.length)) {
      delete published[id];
      continue;
    }
    if (row.provider === "openligadb") row.credit = "OpenLigaDB · ODbL 1.0";
    if (row.provider === "sportapi") row.credit = "SportAPI";
    if (row.provider === "bigballs") row.credit = "Big Balls Sports Data";
    if (row.provider === "football-data") row.credit = "Football data provided by the Football-Data.org API";
  }
  const providers = Object.fromEntries([...config.enabled.keys()].map((provider) => {
    const requested = jobs.filter((job) => job.provider === provider && data.has(job.key));
    const records = requested.map((job) => data.get(job.key));
    const states = records.map((record) => adapters[provider].healthCheck(record, now));
    const leagues = adapters[provider].getLeagues(records.flatMap((record) => record?.value || []));
    return [provider, { scopes: requested.length, leagues: leagues.length, states: [...new Set(states)] }];
  }));

  const calendar = includeAnalysisCatalog && config.enabled.has("sportapi")
    ? await loadAnalysisCatalog({ store, now, budget, config, data }) : [];
  const coveredIds = new Set(analysisMatches.map(({ matched }) => matched.candidate.id));
  const analysisPriority = ({ matched }) => ["live", "halftime"].includes(matched.candidate.status) ? 0
    : matched.candidate.status === "scheduled" ? 1 : 2;
  for (const entry of [...calendar].sort((a, b) => analysisPriority(a) - analysisPriority(b))) {
    const { candidate } = entry.matched;
    if (!coveredIds.has(candidate.id) && candidate.time <= now + 2 * 60 * MINUTE) analysisMatches.push(entry);
  }
  if (analysisMatches.length) {
    const requests = new Map();
    for (const { matched } of analysisMatches) {
      for (const job of footballAnalysisJobs(matched, now)) requests.set(job.key, job);
    }
    let remainingAnalysisRequests = 3;
    const analysisBudget = {
      get(provider, url, headers) {
        const { used, monthlyUsed } = budget.counts;
        if (!remainingAnalysisRequests || (used.footballAnalysis || 0) >= 90
          || (monthlyUsed.footballAnalysis || 0) >= 900) throw new Error("request_budget");
        remainingAnalysisRequests--;
        used.footballAnalysis = (used.footballAnalysis || 0) + 1;
        monthlyUsed.footballAnalysis = (monthlyUsed.footballAnalysis || 0) + 1;
        return budget.get(provider, url, headers);
      },
    };
    const records = new Map(await inBatches([...requests.values()], 4, async (job) => [job.key,
      await cachedQuery({ store, job, ttl: job.ttl, now, budget: analysisBudget, config, analysis: true })]));
    for (const { row, matched } of analysisMatches) {
      const analysis = assembleFootballAnalysis(matched, now, records);
      if (analysis) row.analysis = analysis;
    }
  }
  const sportsApiState = Object.fromEntries([...SCORE_FEEDS].map((provider) => [provider,
    scoreFeedState(jobs.filter((job) => job.provider === provider && data.has(job.key)).map((job) => data.get(job.key)))]));
  const snapshot = { version: 1, updatedAt: now, events: preserveAgenda ? lastEvents : published, artworkDiagnostics,
    ...(preserveAgenda && previous ? { sportapi: previous.sportapi, bigballs: previous.bigballs } : sportsApiState),
    ...(includeAnalysisCatalog && { analysisCatalog: calendar.map(({ row }) => row) }) };
  const retained = Object.fromEntries(Object.entries(catalog).sort(([, a], [, b]) => b.updatedAt - a.updatedAt).slice(0, 3500));
  await Promise.all([store.setJSON("catalog/v1", retained), store.setJSON("quotas/v1", budget.counts)]);
  await store.setJSON(SNAPSHOT_KEY, snapshot);
  console.info("[sports] refresh", JSON.stringify({ eligible: events.length, jobs: populated.length, ...stats, providers, samples }));
  return snapshot;
}

module.exports = { STORAGE_NAME, SNAPSHOT_KEY, refreshSports, plan, MAX_HOLD };
