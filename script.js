const SELECTORS = {
  form: "#embedForm",
  input: "#embedInput",
  setupPanel: "#setupPanel",
  player: "#player",
  playerGrid: "#playerGrid",
  primaryPlayerPane: "#primaryPlayerPane",
  primaryPaneMatch: "#primaryPaneMatch",
  playerStage: "#playerStage",
  secondaryPlayerPane: "#secondaryPlayerPane",
  secondaryPaneMatch: "#secondaryPaneMatch",
  secondaryPlayerStage: "#secondaryPlayerStage",
  closeButton: "#closeButton",
  fullscreenButton: "#fullscreenButton",
  channelsButton: "#channelsButton",
  retrySourceButton: "#retrySourceButton",
  splitButton: "#splitButton",
  closeSplitButton: "#closeSplitButton",
  modeToggleButton: "#modeToggleButton",
  embedSecurityButton: "#embedSecurityButton",
  iframeControlButton: "#iframeControlButton",
  billboard: "#billboard",
  agendaPanel: "#agendaPanel",
  channelsPanel: "#channelsPanel",
  channelsTitle: "#channelsTitle",
  channelFilters: "#channelFilters",
  channelProviderFilters: "#channelProviderFilters",
  favoritesPanel: "#favoritesPanel",
  favoritesTitle: "#favoritesTitle",
  analysisPanel: "#analysisPanel",
  analysisTitle: "#analysisTitle",
  analysisMatches: "#analysisMatches",
  analysisSearch: "#analysisSearch",
  analysisMore: "#analysisMore",
  savedEvents: "#savedEvents",
  searchPanel: "#searchPanel",
  globalSearch: "#globalSearch",
  clearGlobalSearch: "#clearGlobalSearch",
  searchResults: "#searchResults",
  eventDetail: "#eventDetail",
  eventDetailBody: "#eventDetailBody",
  eventDetailScoreUpdate: "#eventDetailScoreUpdate",
  playerOptionsButton: "#playerOptionsButton",
  playerOptions: "#playerOptions",
  playerToolbar: ".mundial-toolbar",
  presetGroups: "#presetGroups",
  channelSwitcher: "#channelSwitcher",
  channelCount: "#channelCount",
  channelToast: "#channelToast",
  channelSearch: "#channelSearch",
  agendaViewTabs: "#agendaViewTabs",
  agendaProviderFilters: "#agendaProviderFilters",
  providerStatus: "#providerStatus",
  pageTitle: "#pageTitle",
  pageSubtitle: "#pageSubtitle",
  highlightsCard: "#highlightsCard",
  agendaRows: "#agendaRows",
  agendaFeatured: "#agendaFeatured",
  agendaListHead: "#agendaListHead",
  agendaLiveFilter: "#agendaLiveFilter",
  agendaDayLabel: "#agendaDayLabel",
  agendaStatus: "#agendaStatus",
  agendaSportSelect: "#agendaSportSelect",
  agendaDateSelect: "#agendaDateSelect",
  agendaCount: "#agendaCount",
  lastUpdated: "#lastUpdated",
  refreshStreamxButton: "#refreshStreamxButton",
  tvOverlay: "#tvOverlay",
  sceneTransition: "#sceneTransition",
  sceneTransitionLabel: "#sceneTransitionLabel",
  sceneTransitionDetail: "#sceneTransitionDetail",
  sceneTransitionPlayer: "#sceneTransitionPlayer",
  sceneTransitionPlayerLabel: "#sceneTransitionPlayerLabel",
  sceneTransitionPlayerDetail: "#sceneTransitionPlayerDetail",
};

const dom = Object.fromEntries(
  Object.entries(SELECTORS).map(([key, selector]) => [key, document.querySelector(selector)])
);

const missingElement = Object.entries(dom).find(([, element]) => !element);

if (missingElement) {
  throw new Error(`Missing required element: ${missingElement[0]}`);
}

const CHANNELS = window.PLAYER_CHANNELS || [];
const LANGUAGES = ["Español", "English"];
const WORLDCUP_CATEGORY = "worldcup";
// Fixed fallback for the World Cup badge when a match has no TheSportsDB
// `strLeagueBadge`. Swap this URL for the exact 2026 emblem if you prefer.
const WORLDCUP_BADGE_FALLBACK = "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f0/FIFA_logo_without_slogan.svg/240px-FIFA_logo_without_slogan.svg.png";
const AGENDA_VIEWS = {
  results: { label: "Resultados", title: "Resultados", subtitle: "Marcadores finales" },
  upcoming: { label: "Próximos", title: "Agenda", subtitle: "Siguientes partidos" },
  all: { label: "Agenda", title: "Agenda", subtitle: "Partidos y resultados" },
};
const DEFAULT_AGENDA_SPORTS = [
  { key: "soccer", label: "Fútbol" },
  { key: "mma", label: "UFC / MMA" },
  { key: "boxing", label: "Boxeo" },
  { key: "combat", label: "Peleas" },
  { key: "baseball", label: "Béisbol" },
  { key: "basketball", label: "Básquet" },
  { key: "tennis", label: "Tenis" },
  { key: "motorsport", label: "Motor" },
  { key: "american-football", label: "NFL" },
  { key: "volleyball", label: "Voleibol" },
  { key: "rugby", label: "Rugby" },
  { key: "hockey", label: "Hockey" },
  { key: "golf", label: "Golf" },
  { key: "cycling", label: "Ciclismo" },
  { key: "wrestling", label: "Lucha" },
  { key: "cricket", label: "Cricket" },
  { key: "esports", label: "eSports" },
];
const AGENDA_SPORT_ICONS = {
  all: "grid",
  [WORLDCUP_CATEGORY]: "cup",
  soccer: "soccer",
  mma: "octagon",
  boxing: "glove",
  combat: "bolt",
  baseball: "baseball",
  basketball: "basketball",
  tennis: "tennis",
  motorsport: "flag",
  "american-football": "football",
  volleyball: "volleyball",
  rugby: "rugby",
  hockey: "stick",
  golf: "golf",
  cycling: "wheel",
  wrestling: "ring",
  cricket: "bat",
  esports: "pad",
};
const INDIVIDUAL_MATCHUP_SPORTS = new Set(["mma", "boxing", "combat", "tennis", "wrestling"]);
const SPORT_PALETTES = {
  soccer: [[38, 166, 91], [218, 176, 54]],
  mma: [[207, 42, 54], [194, 142, 48]],
  boxing: [[211, 48, 57], [48, 92, 190]],
  combat: [[205, 58, 45], [226, 157, 55]],
  baseball: [[44, 92, 176], [207, 50, 63]],
  basketball: [[222, 112, 43], [94, 54, 167]],
  tennis: [[117, 52, 190], [19, 145, 84]],
  motorsport: [[220, 48, 45], [35, 153, 188]],
  "american-football": [[39, 92, 168], [204, 57, 64]],
  volleyball: [[38, 132, 182], [230, 154, 45]],
  rugby: [[28, 137, 82], [181, 50, 55]],
  hockey: [[48, 115, 184], [191, 48, 55]],
  golf: [[28, 139, 79], [193, 159, 54]],
  cycling: [[225, 155, 42], [41, 137, 177]],
  wrestling: [[171, 48, 142], [211, 95, 44]],
  cricket: [[43, 143, 92], [43, 103, 174]],
  esports: [[117, 60, 199], [35, 159, 181]],
  worldcup: [[22, 77, 155], [183, 35, 55]],
  generic: [[115, 65, 184], [24, 139, 93]],
};
const STREAMX_CHANNEL_CATEGORY = "streamx-247";
const FUTBOL_LIBRE_CHANNEL_CATEGORY = "futbol-libre-247";
const EVENT_SOURCE_CATEGORY = "event-source";
const STREAMX_EVENTS_URL = "/.netlify/functions/streamx-events";
const STREAMX_CHANNELS_URL = "/.netlify/functions/streamx-channels";
const FUTBOL_LIBRE_URL = "/.netlify/functions/futbol-libre";
const PROVIDERS_URL = "/.netlify/functions/providers";
const SPORTS_INFORMATION_URL = "/.netlify/functions/sports-information";
const ANALYSIS_PAGE_SIZE = 24;
const SPORT_INFORMATION_PROVIDERS = {
  espn: "ESPN", nhl: "NHL", openligadb: "OpenLigaDB", thesportsdb: "TheSportsDB", "api-football": "API-Football",
  "football-data": "Football-Data", "api-rugby": "API-Rugby", "api-volleyball": "API-Volleyball", sportapi: "SportAPI",
  bigballs: "Big Balls Sports Data",
};
const SPORTS_CREDIT_LINKS = {
  openligadb: "https://openligadb.de/en/license", "football-data": "https://www.football-data.org/", sportapi: "https://sportapi.ai/",
  bigballs: "https://bigballsdata.com/",
};
const FUTBOL_LIBRE_PROVIDER = "Fútbol Libre";
const FUTBOL_LIBRE = { id: "futbol-libre", name: FUTBOL_LIBRE_PROVIDER };
const STREAMX_PROVIDER = "StreamX-HD";
const MEDIA_PROVIDERS = [STREAMX_PROVIDER, FUTBOL_LIBRE_PROVIDER];
const IMAGE_PROXY_URL = "/.netlify/functions/image-proxy";
const EVENT_ARTWORK_URL = "/.netlify/functions/event-artwork";
const OPTIMIZABLE_IMAGE_HOSTS = new Set([
  "r2.thesportsdb.com",
  "www.thesportsdb.com",
  "disney.images.edge.bamgrid.com",
  "a.espncdn.com",
  "static.vecteezy.com",
  "flagcdn.com",
  "upload.wikimedia.org",
]);
const STREAMX_DEFAULT_ORIGIN = "https://streamxhd1.com";
const STREAMX_HOST_PATTERN = /^(?:www\.)?streamx-?hd\d*(?:\.[a-z0-9-]+)+$/;
const PERU_TIME_ZONE = "America/Lima";
const DEFAULT_ALLOW = "autoplay; encrypted-media; fullscreen; picture-in-picture";
const EMBED_SANDBOX = "allow-scripts allow-same-origin allow-forms allow-presentation allow-pointer-lock allow-orientation-lock allow-storage-access-by-user-activation";
const CONTROLS_HIDE_DELAY = 2600;
const TOAST_HIDE_DELAY = 2400;
const SCENE_TRANSITION_HOLD_MS = 380;
const SCENE_TRANSITION_END_MS = 530;
const SOURCE_NAVIGATION_COOLDOWN = 360;
const STREAMX_REFRESH_INTERVAL = 60000;
const FUTBOL_LIBRE_REFRESH_INTERVAL = 60000;
const CHANNELS_REFRESH_INTERVAL = 300000;
const CLIENT_FETCH_TIMEOUT_MS = 10000;
const PLAYER_SOURCE_TIMEOUT = Math.max(
  1000,
  Math.min(12000, Number(new URLSearchParams(window.location.search).get("sourceTimeout")) || 12000)
);
const PLAYER_REVEAL_DELAY = 650;
const WORLDCUP_BILLBOARD_WINDOW = 2 * 60 * 60 * 1000;
const PLAYER_MODES = { PC: "pc", TV: "tv" };
const PLAYER_PANES = { PRIMARY: "primary", SECONDARY: "secondary" };
const REMOTE_DEBUG_ENABLED = new URLSearchParams(window.location.search).has("debugRemote");
const REMOTE_ACTION_BY_KEY = {
  ArrowUp: "up",
  Up: "up",
  ArrowDown: "down",
  Down: "down",
  ArrowLeft: "left",
  Left: "left",
  ArrowRight: "right",
  Right: "right",
  Enter: "ok",
  Accept: "ok",
  Select: "ok",
  " ": "ok",
  Spacebar: "ok",
  Escape: "back",
  Esc: "back",
  Backspace: "back",
  BrowserBack: "back",
  GoBack: "back",
  Back: "back",
  ContextMenu: "menu",
  Menu: "menu",
  PageDown: "next",
  PageUp: "previous",
  ChannelUp: "channelUp",
  ChannelDown: "channelDown",
  MediaTrackNext: "next",
  MediaTrackPrevious: "previous",
  MediaPlayPause: "playPause",
};
const REMOTE_ACTION_BY_CODE = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  Enter: "ok",
  NumpadEnter: "ok",
  Space: "ok",
  Escape: "back",
  Backspace: "back",
  PageDown: "next",
  PageUp: "previous",
};
const REMOTE_ACTION_BY_KEY_CODE = {
  4: "back",
  13: "ok",
  19: "up",
  20: "down",
  21: "left",
  22: "right",
  23: "ok",
  37: "left",
  38: "up",
  39: "right",
  40: "down",
  66: "ok",
  82: "menu",
  85: "playPause",
  87: "next",
  88: "previous",
  92: "previous",
  93: "next",
  111: "back",
  160: "ok",
  166: "channelUp",
  167: "channelDown",
  461: "back",
};
const REMOTE_TV_ACTIVATION_KEY_CODES = new Set([4, 19, 20, 21, 22, 23, 66, 82, 87, 88, 92, 93, 111, 160, 166, 167]);
const REMOTE_TV_ACTIVATION_KEYS = new Set(["Accept", "Select", "GoBack", "BrowserBack", "ChannelUp", "ChannelDown", "MediaTrackNext", "MediaTrackPrevious"]);
const pendingFetches = new Map();
let controlsHideTimer = 0;
let toastHideTimer = 0;
let sceneTransitionTimer = 0;
let sceneTransitionCleanupTimer = 0;
let remoteDebugTimer = 0;
let streamxRefreshTimer = 0;
let futbolLibreRefreshTimer = 0;
let channelsRefreshTimer = 0;
let lastSourceNavigationAt = 0;
let searchTerm = "";
let channelGenre = "";
let channelProvider = "";
let agendaProvider = "";
let playbackProvider = "";
let homeView = "inicio";
let analysisCatalog = [];
let analysisCatalogSignature = "";
let analysisCatalogAttemptAt = 0;
let analysisCatalogState = "loading";
let analysisLimit = ANALYSIS_PAGE_SIZE;
let detailReturn = null;
let detailEvent = null;
let streamxEvents = [];
let streamxChannelItems = [];
let futbolLibreEvents = [];
let futbolLibreChannels = [];
let futbolLibreInventory = null;
let futbolLibreHealth = null;
const streamxHealth = {};
let providerRegistry = [];
let registryError = false;
let pendingRegistry = null;
let lastRegistryAttempt = 0;
const supplementalFeeds = new Map();
const checkedPlayback = new Map();
const brokenBadges = new Map();
let sportsInformation = new Map();
let artworkDiagnostics = null;
let archivedResults = [];
let sportsInformationSignature = "";
let sportsInformationPending;
let sportsInformationUpdatedAt = 0;
let sportsInformationAttemptAt = 0;
let pendingFutbolLibre;
const providerStatus = {
  [STREAMX_PROVIDER]: { events: "pending", channels: "pending" },
  [FUTBOL_LIBRE_PROVIDER]: { events: "pending", channels: "pending" },
};
let hlsLibrary;
let lastFutbolLibreAttemptAt = 0;
let lastFutbolLibreAgendaAt = 0;
let streamxScheduleOrigin = STREAMX_DEFAULT_ORIGIN;
let streamxChannelsOrigin = "";
const imagePaletteCache = new Map();
const eventPaletteCache = new Map();
const eventArtworkCache = new Map();
const preloadedBillboardImages = new Set();
let pagePaletteRequest = 0;
let streamxLoading = false;
let streamxError = "";
let channelsError = "";
let streamxDataLoading = false;
let selectedAgendaDate = "";
let agendaDateManuallySelected = false;
let selectedAgendaSport = "all";
let selectedAgendaView = "all";
let agendaLiveOnly = false;
let agendaTvPicker = null;
let favoriteEventKeys = loadFavoriteEventKeys();
let countdownRefreshTimer = 0;
let lastStreamxLoadedAt = 0;
let lastChannelsLoadedAt = 0;
const playerPaneStates = {
  [PLAYER_PANES.PRIMARY]: createPaneState(),
  [PLAYER_PANES.SECONDARY]: createPaneState(),
};
let activePaneId = PLAYER_PANES.PRIMARY;
let channelSwitcherTargetPaneId = "";
let channelSwitcherView = "";
let tvOverlayLocked = true;
let embedProtectionEnabled = false;
let tvHomeFocusInitialized = false;
let playerHistoryActive = false;
let ignoreNextPopState = false;
let playerReturnFocusElement = null;
let playerMode = getInitialPlayerMode();

function getInitialPlayerMode() {
  const queryMode = new URLSearchParams(window.location.search).get("mode");

  if (queryMode === PLAYER_MODES.TV || queryMode === PLAYER_MODES.PC) {
    return queryMode;
  }

  const savedMode = safeStorageGet("playerMode");

  if (savedMode === PLAYER_MODES.TV || savedMode === PLAYER_MODES.PC) {
    return savedMode;
  }

  return isLikelyTvDevice() ? PLAYER_MODES.TV : PLAYER_MODES.PC;
}

function isLikelyTvDevice() {
  const userAgent = navigator.userAgent || "";
  const normalized = normalizeText(userAgent);
  const explicitTv = /android tv|smart-?tv|tizen|webos|bravia|aft\w*|fire tv|google ?tv|googletv|appletv|crkey|chromecast|hbbtv|mibox|mi box|mitv|xiaomi.*(tv|box)|shield android tv|nexus player|adt-\w+|onn\.? android tv/i.test(userAgent);
  const androidLargeScreen = normalized.includes("android") && !normalized.includes("mobile") && isLargeLandscapeDisplay();
  const coarseLargeScreen = isLargeLandscapeDisplay() && Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);

  return explicitTv || (androidLargeScreen && coarseLargeScreen);
}

function isIosDevice() {
  return /iPad|iPhone|iPod/i.test(navigator.userAgent || "")
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isLargeLandscapeDisplay() {
  const screenWidth = window.screen?.width || window.innerWidth;
  const screenHeight = window.screen?.height || window.innerHeight;
  const largeScreen = Math.max(screenWidth, screenHeight) >= 960 && Math.max(window.innerWidth, window.innerHeight) >= 860;
  const landscape = Boolean(window.matchMedia?.("(orientation: landscape)")?.matches) || window.innerWidth >= window.innerHeight;

  return largeScreen && landscape;
}

function isCompactViewport() {
  return Boolean(window.matchMedia?.("(max-width: 860px)")?.matches) || window.innerWidth <= 860;
}

function isTvMode() {
  return playerMode === PLAYER_MODES.TV;
}

function createPaneState() {
  return {
    item: null,
    match: null,
    playlist: [],
    playlistTitle: "",
    sourceKey: "",
    currentEmbed: "",
    currentTitle: "",
    disposeMedia: null,
    attemptTimer: 0,
    failoverTimer: 0,
    attemptGeneration: 0,
    attemptedSourceKeys: new Set(),
  };
}

function getPaneState(paneId = activePaneId) {
  return playerPaneStates[paneId] || playerPaneStates[PLAYER_PANES.PRIMARY];
}

function getPaneStage(paneId = activePaneId) {
  return paneId === PLAYER_PANES.SECONDARY ? dom.secondaryPlayerStage : dom.playerStage;
}

function getPaneElement(paneId = activePaneId) {
  return paneId === PLAYER_PANES.SECONDARY ? dom.secondaryPlayerPane : dom.primaryPlayerPane;
}

function getPaneMatchElement(paneId = activePaneId) {
  return paneId === PLAYER_PANES.SECONDARY ? dom.secondaryPaneMatch : dom.primaryPaneMatch;
}

function getPaneLabel(paneId = activePaneId) {
  return paneId === PLAYER_PANES.SECONDARY ? "Ventana 2" : "Ventana 1";
}

function getSwitcherPaneId() {
  return channelSwitcherTargetPaneId || activePaneId;
}

function isSplitMode() {
  return !dom.secondaryPlayerPane.hidden;
}

function safeStorageGet(key) {
  try {
    return window.localStorage.getItem(key);
  } catch (error) {
    return null;
  }
}

function safeStorageSet(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch (error) {
    // Storage can be blocked in some embedded TV browsers.
  }
}

function loadFavoriteEventKeys() {
  try {
    const values = JSON.parse(safeStorageGet("favoriteEvents") || "[]");
    return new Set(Array.isArray(values) ? values : []);
  } catch (error) {
    return new Set();
  }
}

function getEventKeyCode(event) {
  return Number(event.keyCode || event.which || event.charCode || 0);
}

function normalizeRemoteAction(event) {
  if (!event) {
    return "";
  }

  const keyCode = getEventKeyCode(event);
  return REMOTE_ACTION_BY_KEY[event.key]
    || REMOTE_ACTION_BY_CODE[event.code]
    || REMOTE_ACTION_BY_KEY_CODE[keyCode]
    || "";
}

function isRemoteLikeEvent(event, action) {
  const keyCode = getEventKeyCode(event);

  return REMOTE_TV_ACTIVATION_KEY_CODES.has(keyCode)
    || REMOTE_TV_ACTIVATION_KEYS.has(event.key)
    || (["up", "down", "left", "right", "ok", "back"].includes(action) && isLikelyTvDevice());
}

function activateTvModeFromRemote(event, action) {
  if (isTvMode() || !action || !isRemoteLikeEvent(event, action)) {
    return;
  }

  tvOverlayLocked = true;
  setPlayerMode(PLAYER_MODES.TV);

  if (!dom.player.hidden) {
    focusTvOverlay();
  }
}

function showRemoteDebug(event, action) {
  if (!REMOTE_DEBUG_ENABLED) {
    return;
  }

  let panel = document.getElementById("remoteDebugPanel");

  if (!panel) {
    panel = createElement("div", "remote-debug");
    panel.id = "remoteDebugPanel";
    document.body.append(panel);
  }

  panel.textContent = `remote key=${event.key || "-"} code=${event.code || "-"} keyCode=${getEventKeyCode(event) || "-"} action=${action || "-"} mode=${playerMode}`;
  panel.classList.add("is-visible");
  window.clearTimeout(remoteDebugTimer);
  remoteDebugTimer = window.setTimeout(() => panel.classList.remove("is-visible"), 6000);
}

function setPlayerMode(mode, options = {}) {
  playerMode = mode === PLAYER_MODES.TV ? PLAYER_MODES.TV : PLAYER_MODES.PC;

  if (options.persist !== false) {
    safeStorageSet("playerMode", playerMode);
  }

  document.body.classList.toggle("is-tv-mode", isTvMode());
  document.body.classList.toggle("is-pc-mode", !isTvMode());
  dom.player.classList.toggle("is-tv-mode", isTvMode());
  dom.player.classList.toggle("is-pc-mode", !isTvMode());

  document.querySelectorAll("[data-player-mode]").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.playerMode === playerMode);
    button.setAttribute("aria-pressed", String(button.dataset.playerMode === playerMode));
  });

  dom.modeToggleButton.classList.toggle("is-active", isTvMode());
  dom.modeToggleButton.setAttribute("aria-pressed", String(isTvMode()));
  dom.modeToggleButton.setAttribute("aria-label", "Modo TV");
  const modeLabel = isTvMode() ? "Cambiar a PC" : "Cambiar a TV";
  dom.modeToggleButton.setAttribute("title", modeLabel + " (T)");
  dom.modeToggleButton.querySelector(".mundial-control-label").textContent = modeLabel;
  dom.iframeControlButton.hidden = !isTvMode();

  syncTvOverlay();

  if (isTvMode() && dom.player.hidden) {
    tvHomeFocusInitialized = false;
    focusTvHomeFirst();
  }
}

async function togglePlayerMode() {
  setPlayerMode(isTvMode() ? PLAYER_MODES.PC : PLAYER_MODES.TV);

  if (!dom.player.hidden && isTvMode()) {
    await enterFullscreen();
    focusTvOverlay();
  }

  if (!isTvMode() && document.fullscreenElement && document.exitFullscreen) {
    await document.exitFullscreen();
  }

  if (!dom.player.hidden) {
    showChannelToast({
      sourceName: isTvMode() ? "Modo TV activo" : "Modo PC activo",
      name: "Player",
      language: isTvMode() ? "Control remoto" : "Computadora",
      quality: isTvMode() ? "Fullscreen auto" : "Sin fullscreen auto",
      sourceUrl: getCurrentSource(),
    });
  }
}

function getStaticPlayableItems() {
  return CHANNELS.flatMap((channel, channelIndex) => {
    if (!Array.isArray(channel.options) || channel.options.length === 0) {
      return [{ ...channel, sourceName: channel.name, sourceUrl: channel.url, sourceKey: `static:${channelIndex}:0` }];
    }

    return channel.options.map((option, index) => ({
      ...channel,
      sourceName: option.name || `Opción ${index + 1}`,
      sourceUrl: option.url,
      sourceKey: `static:${channelIndex}:${index}`,
    }));
  }).map((item) => ({ ...item, sourceUrl: canonicalizeStreamxUrl(item.sourceUrl) }))
    .filter((item) => item.sourceUrl);
}

function getPlayableItems() {
  return [...getStaticPlayableItems(), ...streamxChannelItems, ...getSupplementalChannels().flatMap((channel) => channel.sources)].filter(sourceIsCurrent);
}

function getSupplementalChannels() {
  return [...futbolLibreChannels, ...[...supplementalFeeds.values()].flatMap((feed) => feed.channels)];
}

function getSupplementalEvents() {
  return [...futbolLibreEvents, ...[...supplementalFeeds.values()].flatMap((feed) => feed.events)]
    .filter((event) => !event.endsAt || event.endsAt > Date.now());
}

function getMediaProviderNames() {
  return [...MEDIA_PROVIDERS, ...supplementalFeeds.keys()];
}

function getChannelIdentity(name, region) {
  return MundialAgendaScope.channelIdentity(name, region);
}

function getCatalogItems() {
  const catalog = new Map();
  for (const item of getPlayableItems()) {
    const key = getChannelIdentity(item.name, item.region) || item.sourceKey;
    const previous = catalog.get(key);
    if (previous) {
      if (!previous.sources.some((source) => source.sourceUrl === item.sourceUrl)) previous.sources.push(item);
      if (item.type && !previous.providers.includes(item.type)) previous.providers.push(item.type);
      if (item.providerId) previous.providerIds[item.type] = [...new Set([...(previous.providerIds[item.type] || []), item.providerId])];
      previous.logo ||= item.logo;
    } else {
      catalog.set(key, { ...item, sources: [item], announcements: [], providers: [item.type].filter(Boolean),
        providerIds: item.providerId ? { [item.type]: [item.providerId] } : {} });
    }
  }
  for (const channel of getSupplementalChannels()) {
    const key = getChannelIdentity(channel.name, channel.region);
    if (!key) continue;
    const previous = catalog.get(key);
    if (previous) {
      if (!previous.providers.includes(channel.provider)) previous.providers.push(channel.provider);
      if (channel.id) {
        previous.providerIds[channel.provider] = [...new Set([
          ...(previous.providerIds[channel.provider] || []), channel.id,
        ])];
      }
      previous.logo ||= channel.logo;
      previous.announcements.push(channel);
    } else {
      catalog.set(key, { name: channel.name, logo: channel.logo, genre: "Deportes", sources: [], region: channel.region,
        announcements: [channel],
        providers: [channel.provider], providerIds: { [channel.provider]: [channel.id].filter(Boolean) } });
    }
  }
  return [...catalog.values()];
}

function createSupplementalSource(embed, id, fields, provider) {
  if (!["embed", "hls"].includes(embed?.type) || typeof embed.decodedUrl !== "string") return null;
  if (!sourceIsCurrent(embed)) return null;
  try {
    const url = new URL(embed.decodedUrl);
    if (url.protocol !== "https:" || url.username || url.password || url.port
      || (embed.type === "hls") !== /\.m3u8$/i.test(url.pathname)) return null;
    return {
      ...fields,
      sourceUrl: url.href,
      originalUrl: cleanText(embed.originalUrl),
      sourceKey: provider.id + ":" + id,
      type: provider.name,
      playbackType: embed.type,
      expiresAt: embed.expiresAt,
      country: "world",
    };
  } catch {
    return null;
  }
}

function normalizeSupplementalChannel(record, provider) {
  const name = cleanText(record?.name);
  const logo = firstImageUrl(record?.logo);
  const id = cleanText(record?.id);
  const region = cleanText(record?.region);
  if (!name) return null;
  const source = id ? createSupplementalSource(record.embed, "channel:" + id, {
    name, sourceName: name, logo, region, providerId: id, language: cleanText(record.language),
    genre: "Deportes", category: FUTBOL_LIBRE_CHANNEL_CATEGORY,
  }, provider) : null;
  return { id, name, logo, region, announcement: record.announcement,
    provider: provider.name, sources: source ? [source] : [] };
}

function normalizeSupplementalEvent(record, provider) {
  const title = cleanText(record?.title);
  const id = cleanText(record?.id);
  const parsedDate = new Date(record?.startsAt || "");
  if (!title || !id || !Number.isFinite(parsedDate.getTime())) return null;

  const leagueName = cleanText(record.league);
  const league = normalizeText(leagueName);
  // The feed labels some US league fixtures as fútbol.
  const sportKey = { nhl: "hockey", nba: "basketball", mlb: "baseball", nfl: "american-football" }[league]
    || getSportKey(record.sport);
  const sportName = DEFAULT_AGENDA_SPORTS.find((sport) => sport.key === sportKey)?.label
    || cleanText(record.sport);
  const channels = Array.isArray(record.channelOptions) ? record.channelOptions : [];
  const sources = dedupeSourceItems(channels.map((option, index) => {
    const sourceName = cleanText(option?.name);
    if (!sourceName) return null;
    const sourceId = cleanText(option.id) || String(index);
    return createSupplementalSource(option.embed, `event:${id}:${sourceId}`, {
      name: title, sourceName, providerId: cleanText(option.id), providerEventId: id,
      language: cleanText(option.language), category: EVENT_SOURCE_CATEGORY,
    }, provider);
  }).filter(Boolean));
  return {
    id: provider.id + ":" + id,
    title,
    leagueName,
    sportKey,
    sportName,
    parsedDate,
    endsAt: Date.parse(record.endsAt) || undefined,
    homeLogo: firstImageUrl(record.homeLogo),
    awayLogo: firstImageUrl(record.awayLogo),
    sportLogo: firstImageUrl(record.sportLogo),
    featured: record.featured === true,
    leagueLogo: firstImageUrl(record.leagueLogo),
    countryFlag: firstImageUrl(record.countryFlag),
    country: cleanText(record.country),
    channelOptions: channels.map((option) => ({
      id: cleanText(option?.id), provider: provider.name,
      name: cleanText(option?.name), language: cleanText(option?.language), region: cleanText(option?.region),
      catalogMatch: option.catalogMatch, announcement: option.announcement,
    })).filter(({ name }) => name),
    ...parseTeamsFromTitle(title),
    sources,
    metadataOnly: !sources.length,
    scheduleOnly: true,
    providers: [provider.name],
    providerIds: { [provider.name]: Array.isArray(record.originalIds) && record.originalIds.length ? record.originalIds : [id] },
  };
}

function eventIdentity(event) {
  const fallback = parseTeamsFromTitle(event.title);
  const teams = [event.homeTeam || fallback.homeTeam, event.awayTeam || fallback.awayTeam];
  const names = teams.map((team) => {
    const identity = MundialTeamIdentity.identity(canonicalTeamName(team), event.leagueName);
    return identity.name ? [identity.name === "lask linz" ? "lask" : identity.name, identity.division].join("/") : "";
  });
  const match = names.every(Boolean) ? names.sort().join("|") : normalizeMatchTitle(event.title);
  return [event.sportKey, match].join(":");
}

function mergeProviderEvents() {
  const events = [];
  const identities = [];
  for (const event of [...streamxEvents, ...getSupplementalEvents()]) {
    const provider = event.providers[0];
    const key = eventIdentity(event);
    const matches = [];
    identities.forEach((identity, index) => {
      const existing = events[index];
      if (existing.id === event.id) {
        matches.push({ index, difference: -1 });
        return;
      }
      if (identity !== key || !existing.parsedDate || !event.parsedDate) return;
      if (existing.country && event.country
        && !MundialTeamIdentity.compatible({ country: existing.country }, { country: event.country })) return;
      if (existing.providers.includes(provider) && normalizeText(existing.leagueName) !== normalizeText(event.leagueName)) return;
      const difference = Math.abs(events[index].parsedDate.getTime() - event.parsedDate.getTime());
      const previousLeague = MundialTeamIdentity.fold(existing.leagueName);
      const incomingLeague = MundialTeamIdentity.fold(event.leagueName);
      if (difference <= 30 * 60_000) matches.push({ index, difference,
        leaguePenalty: previousLeague && incomingLeague && previousLeague !== incomingLeague ? 1 : 0 });
    });
    matches.sort((a, b) => (a.leaguePenalty || 0) - (b.leaguePenalty || 0) || a.difference - b.difference);
    if (!matches.length || (matches[0].difference === matches[1]?.difference && matches[0].leaguePenalty === matches[1]?.leaguePenalty)) {
      identities.push(key);
      events.push(event);
      continue;
    }

    const { index } = matches[0];
    const existing = events[index];
    const sources = dedupeSourceItems([...getEventServerItems(existing), ...getEventServerItems(event)]);
    const orientation = MundialTeamIdentity.identity(existing.homeTeam).name === MundialTeamIdentity.identity(event.homeTeam).name;
    const oriented = orientation ? [event.homeLogo, event.awayLogo] : [event.awayLogo, event.homeLogo];
    events[index] = {
      ...existing,
      featured: existing.featured || event.featured,
      image: firstImageUrl(existing.image, event.image),
      leagueLogo: firstImageUrl(existing.leagueLogo, event.leagueLogo),
      countryFlag: firstImageUrl(existing.countryFlag, event.countryFlag),
      homeArt: [...new Set([...(existing.homeArt || []), oriented[0]].filter(Boolean))],
      awayArt: [...new Set([...(existing.awayArt || []), oriented[1]].filter(Boolean))],
      channelOptions: [...new Map([...(existing.channelOptions || []), ...(event.channelOptions || [])].map((option) =>
        [[option.provider, option.id || option.name, option.region, option.language].join("|"), option])).values()],
      sources,
      metadataOnly: !sources.length && existing.metadataOnly,
      providers: [...new Set([...existing.providers, provider])],
      providerIds: { ...existing.providerIds, [provider]: [...new Set([
        ...(existing.providerIds?.[provider] || []), ...event.providerIds[provider],
      ])] },
      alternateIds: [...new Set([...(existing.alternateIds || []), event.id])].filter((id) => id !== existing.id),
    };
  }
  return events;
}

function loadFutbolLibreMetadata(options = {}) {
  if (pendingFutbolLibre) return pendingFutbolLibre;
  if (!options.forceRefresh && !isDataStale(lastFutbolLibreAttemptAt, FUTBOL_LIBRE_REFRESH_INTERVAL)) return;

  lastFutbolLibreAttemptAt = Date.now();
  pendingFutbolLibre = fetchJson(FUTBOL_LIBRE_URL, options).then((data) => {
    futbolLibreInventory = data?.sources ?? futbolLibreInventory;
    futbolLibreHealth = data;
    const status = providerStatus[FUTBOL_LIBRE_PROVIDER];
    status.events = Array.isArray(data?.events) ? (data.diagnostics?.events ?? "current")
      : lastFutbolLibreAgendaAt || futbolLibreEvents.length ? "stale" : "unavailable";
    status.channels = Array.isArray(data?.channels) ? (data.diagnostics?.channels ?? "current")
      : status.channels === "current" || status.channels === "stale" ? "stale" : "unavailable";
    if (Array.isArray(data?.events)) {
      const events = data.events.map((event) => normalizeSupplementalEvent(event, FUTBOL_LIBRE)).filter(Boolean);
      if (Number.isFinite(data.eventsUpdatedAt)) lastFutbolLibreAgendaAt = data.eventsUpdatedAt;
      updateLastUpdatedLabel();
      if (JSON.stringify(events) !== JSON.stringify(futbolLibreEvents)) {
        futbolLibreEvents = events;
        renderAgenda();
        refreshOpenMatchViews();
      }
    }

    if (Array.isArray(data?.channels)) {
      const channels = data.channels.map((channel) => normalizeSupplementalChannel(channel, FUTBOL_LIBRE)).filter(Boolean);
      if (JSON.stringify(channels) !== JSON.stringify(futbolLibreChannels)) {
        futbolLibreChannels = channels;
        renderChannels();
        renderAgenda();
      }
    }
  }).catch(() => {
    const status = providerStatus[FUTBOL_LIBRE_PROVIDER];
    for (const resource of ["events", "channels"]) {
      status[resource] = status[resource] === "current" || status[resource] === "stale" ? "stale" : "unavailable";
    }
  }).finally(() => {
    pendingFutbolLibre = null;
    renderProviderStatus();
  });
  return pendingFutbolLibre;
}

function loadProviderRegistry(options = {}) {
  if (pendingRegistry) return pendingRegistry;
  if (!options.forceRefresh && !isDataStale(lastRegistryAttempt, 60_000)) return;
  lastRegistryAttempt = Date.now();
  pendingRegistry = fetchJson(PROVIDERS_URL, options).then((data) => {
    if (!Array.isArray(data?.providers) || !Array.isArray(data?.feeds)) return;
    registryError = Boolean(data.configurationError);
    providerRegistry = data.providers;
    const feeds = data.feeds.map((feed) => [feed.name, {
      ...feed,
      events: feed.events.map((event) => normalizeSupplementalEvent(event, feed)).filter(Boolean),
      channels: feed.channels.map((channel) => normalizeSupplementalChannel(channel, feed)).filter(Boolean),
    }]);
    const contents = (entries) => JSON.stringify(entries.map(([name, { events, channels }]) => [name, events, channels]));
    const changed = contents(feeds) !== contents([...supplementalFeeds]);
    supplementalFeeds.clear();
    feeds.forEach(([name, feed]) => supplementalFeeds.set(name, feed));
    if (changed) {
      renderAgenda();
      renderChannels();
      refreshOpenMatchViews();
    }
  }).catch(() => {
    registryError = true;
    for (const feed of supplementalFeeds.values()) {
      feed.state = "stale";
      feed.diagnostics = { ...feed.diagnostics, events: "stale", channels: "stale", errors: ["request_failed"] };
      for (const entry of [...feed.events, ...feed.channels]) {
        entry.sources = [];
        if (entry.channelOptions) entry.metadataOnly = true;
      }
    }
    if (supplementalFeeds.size) {
      renderAgenda();
      renderChannels();
    }
  }).finally(() => {
    pendingRegistry = null;
    renderProviderStatus();
  });
  return pendingRegistry;
}

function getWorldCupItems() {
  return getPlayableItems().filter((item) => item.category === WORLDCUP_CATEGORY);
}

function getRegularItems() {
  return getPlayableItems().filter((item) =>
    ![WORLDCUP_CATEGORY, STREAMX_CHANNEL_CATEGORY, FUTBOL_LIBRE_CHANNEL_CATEGORY].includes(item.category));
}

function getStreamxChannelItems() {
  return getPlayableItems().filter((item) => item.category === STREAMX_CHANNEL_CATEGORY);
}

function normalizeText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function itemMatchesSearch(item, term) {
  if (!term) {
    return true;
  }

  const haystack = normalizeText([
    item.sourceName,
    item.name,
    item.language,
    item.quality,
    item.type,
    item.country,
    item.genre,
    ...(item.providers || []),
    item.sourceUrl,
  ].join(" "));

  return haystack.includes(term);
}

function getVisibleItems(items) {
  return items.filter((item) => itemMatchesSearch(item, searchTerm));
}

async function loadStreamxData(options = {}) {
  if (streamxDataLoading) {
    return;
  }

  streamxDataLoading = true;
  setRefreshButtonLoading(true);

  try {
    await Promise.allSettled([
      loadStreamxSchedule({ forceRefresh: options.forceRefresh }),
      loadStreamxChannels({ forceRefresh: options.forceRefresh }),
      loadFutbolLibreMetadata({ forceRefresh: options.forceRefresh }),
      loadProviderRegistry({ forceRefresh: options.forceRefresh }),
      loadSportsInformation(),
    ]);

    focusTvHomeFirst();

    if (options.announce && !streamxError && !channelsError) {
      showChannelToast({
        sourceName: "Agenda actualizada",
        name: "Agenda",
        language: `${buildAgendaEvents().length} eventos`,
        quality: `${getCatalogItems().length} canales 24/7`,
        sourceUrl: getCurrentSource(),
      });
    }
  } finally {
    streamxDataLoading = false;
    setRefreshButtonLoading(false);
  }
}

function setRefreshButtonLoading(isLoading) {
  dom.refreshStreamxButton.setAttribute("aria-disabled", String(isLoading));
  dom.refreshStreamxButton.setAttribute("aria-busy", String(isLoading));
  dom.refreshStreamxButton.querySelector("span").textContent = isLoading ? "Actualizando…" : "Actualizar";
}

function renderProviderStatus(eventsForBadges = buildAgendaEvents()) {
  const labels = { pending: "por consultar", current: "actualizado", stale: "últimos datos disponibles", unavailable: "sin respuesta",
    outdated: "desactualizada", partial: "disponibilidad parcial", not_applicable: "sin catálogo permanente" };
  const counts = {
    [STREAMX_PROVIDER]: { events: streamxEvents.length, channels: streamxChannelItems.length,
      sources: streamxChannelItems.length + streamxEvents.reduce((total, event) => total + event.servers.length, 0) },
    [FUTBOL_LIBRE_PROVIDER]: { events: futbolLibreEvents.length, channels: futbolLibreChannels.length,
      sources: futbolLibreChannels.reduce((total, channel) => total + channel.sources.length, 0)
        + futbolLibreEvents.reduce((total, event) => total + event.sources.length, 0) },
  };
  for (const [name, feed] of supplementalFeeds) {
    counts[name] = { events: feed.events.length, channels: feed.channels.length,
      sources: [...feed.events, ...feed.channels].reduce((total, entry) => total + entry.sources.filter(sourceIsCurrent).length, 0) };
  }
  dom.providerStatus.replaceChildren(...getMediaProviderNames().map((provider) => {
    const { events, channels, sources } = counts[provider];
    const feed = supplementalFeeds.get(provider);
    const health = provider === FUTBOL_LIBRE_PROVIDER ? futbolLibreHealth : feed;
    const status = providerStatus[provider] || { events: feed.diagnostics?.events || feed.state, channels: feed.diagnostics?.channels || feed.state };
    const streamResources = Object.values(streamxHealth);
    const streamDomains = [...new Map(streamResources.flatMap((record) => record.sources?.domains || [])
      .map((row) => [row.host, row])).values()];
    const inventory = provider === FUTBOL_LIBRE_PROVIDER ? futbolLibreInventory : provider === STREAMX_PROVIDER
      ? { domains: streamDomains, identified: streamResources.reduce((count, entry) => count + (entry.sources?.identified || 0), 0),
        pendingHosts: streamDomains.filter(({ status }) => status === "pending").map(({ host }) => host) } : feed?.sources;
    const checked = [...checkedPlayback.values()].filter((name) => name === provider).length;
    const entryInfo = providerRegistry.find((entry) => entry.name === provider) || feed;
    const updatedAt = health?.eventsUpdatedAt || health?.updatedAt || (provider === FUTBOL_LIBRE_PROVIDER
      ? lastFutbolLibreAgendaAt : streamxHealth.events?.updatedAt || lastStreamxLoadedAt);
    const channelsAt = health?.channelsUpdatedAt || (provider === STREAMX_PROVIDER
      ? streamxHealth.channels?.updatedAt || lastChannelsLoadedAt : 0);
    const ownEvents = eventsForBadges.filter((event) => event.providers?.includes(provider));
    const ownBadges = new Map(ownEvents.filter((event) => event.hasTeams).flatMap((event) =>
      [event.homeBadge, event.awayBadge].map((badge) => [badge.key, badge])));
    const foundBadges = [...ownBadges.values()].filter((badge) => badge.options.length).length;
    const entry = createElement("li");
    entry.append(createProviderBadge(provider), createElement("span", "",
      `Agenda: ${events} (${labels[status.events]}) · Catálogo: ${channels} (${labels[status.channels]}) · Fuentes habilitadas: ${sources}`));
    if (entryInfo) entry.append(createElement("span", "", `Actualización cada ${entryInfo.refreshSeconds} s`));
    if (updatedAt) entry.append(createElement("span", "", "Última agenda válida · " + formatPeruTime(new Date(updatedAt))));
    if (channelsAt) entry.append(createElement("span", "", "Último catálogo válido · " + formatPeruTime(new Date(channelsAt))));
    if (health?.checkedAt) entry.append(createElement("span", "", "Última consulta · " + formatPeruTime(new Date(health.checkedAt))));
    if (feed?.stats) {
      const { received, unique, duplicates, activeChannels, expired, categories } = feed.stats;
      entry.append(createElement("span", "", `Eventos recibidos: ${received} · Únicos: ${unique} · Duplicados: ${duplicates}`));
      if (status.channels !== "not_applicable") entry.append(createElement("span", "", "Canales anunciados activos: " + activeChannels));
      if (expired !== undefined) entry.append(createElement("span", "", `Caducados: ${expired} · Categorías: ${categories}`));
    }
    if (health?.diagnostics?.api) entry.append(createElement("span", "", "API: " + labels[health.diagnostics.api]));
    if (health?.lastMatchAt) entry.append(createElement("span", "", "Último evento recibido · "
      + new Date(health.lastMatchAt).toLocaleDateString("es-PE", { timeZone: "America/Lima" })));
    entry.append(createElement("span", "", `Partidos en Mundial+: ${ownEvents.length} · Escudos encontrados: ${foundBadges} · Faltantes: ${ownBadges.size - foundBadges}`));
    const errors = health?.diagnostics?.errors?.length;
    if (errors) entry.append(createElement("span", "", "Consultas con error: " + errors));
    if (inventory) entry.append(createElement("span", "",
      `Fuentes identificadas: ${inventory.identified || 0} · Sin disponibilidad comprobada: ${inventory.unavailable || 0}`));
    if (inventory?.pendingHosts?.length) entry.append(createElement("span", "", `Dominios pendientes: ${inventory.pendingHosts.join(", ")}`));
    if (inventory?.domains?.length) {
      const states = { approved: "aprobado", pending: "pendiente", rejected: "rechazado", inactive: "inactivo" };
      const details = createElement("details");
      details.append(createElement("summary", "", "Dominios detectados · " + inventory.domains.length));
      const list = createElement("ul");
      for (const domain of inventory.domains) list.append(createElement("li", "",
        `${domain.host} · ${states[domain.status]} · ${domain.references} referencias`));
      details.append(list);
      entry.append(details);
    }
    entry.append(createElement("span", "", `Reproducción comprobada en esta sesión: ${checked}`));
    return entry;
  }));
  const teams = new Map();
  for (const event of eventsForBadges) {
    if (!event.hasTeams || event.displayMode !== "teams") continue;
    for (const badge of [event.homeBadge, event.awayBadge]) teams.set(badge.key, badge);
  }
  const badges = [...teams.values()];
  const found = badges.filter((badge) => badge.options.length).length;
  const teamInfo = createElement("li");
  teamInfo.append(createProviderBadge("Escudos"), createElement("span", "",
    "Escudos disponibles: " + found + " de " + teams.size + " · Errores de imágenes en esta sesión: " + brokenBadges.size));
  if (artworkDiagnostics) teamInfo.append(createElement("span", "",
    `Última búsqueda de escudos · Errores de API: ${artworkDiagnostics.apiErrors} · Imágenes inaccesibles: ${artworkDiagnostics.imageErrors}`));
  if (sportsInformationUpdatedAt && sportsInformation.size) teamInfo.append(createElement("span", "",
    "Datos deportivos actualizados " + formatPeruTime(new Date(sportsInformationUpdatedAt))));
  dom.providerStatus.append(teamInfo);
  const credits = [...new Set(badges.map((badge) => badge.credit?.credit).filter(Boolean))];
  if (credits.length) dom.providerStatus.append(createElement("li", "", "Créditos de escudos: " + credits.join(" · ")));
  if (registryError) {
    dom.providerStatus.append(createElement("li", "", "Registro de proveedores sin respuesta o con configuración inválida"));
  }
}

function getCollectionSignature(items) {
  return JSON.stringify((items || []).map((item) => [
    item.id,
    item.title,
    item.status,
    item.parsedDate?.getTime?.() || "",
    item.homeScore,
    item.awayScore,
    item.score?.home,
    item.score?.away,
    item.time_elapsed,
    item.finished,
    (item.servers || []).map((server) => `${server.active !== false}:${server.url}`).join("|"),
  ]));
}

async function loadStreamxSchedule(options = {}) {
  const showLoadingState = !streamxEvents.length;
  let changed = false;
  streamxLoading = true;
  streamxError = "";
  if (showLoadingState) renderAgenda();

  try {
    const data = await fetchJson(STREAMX_EVENTS_URL, {
      forceRefresh: options.forceRefresh,
    });
    if (!Array.isArray(data?.sports)) throw new Error("invalid_streamx_events");
    if (data.health) streamxHealth.events = data.health;
    streamxScheduleOrigin = getStreamxOrigin(data?.streamxOrigin) || streamxScheduleOrigin;
    const nextEvents = normalizeStreamxEvents(data);
    changed = getCollectionSignature(nextEvents) !== getCollectionSignature(streamxEvents);
    streamxEvents = nextEvents;
    providerStatus[STREAMX_PROVIDER].events = data?.diagnostics?.events ?? "current";
    if (providerStatus[STREAMX_PROVIDER].events === "current") lastStreamxLoadedAt = Date.now();
    updateLastUpdatedLabel();
  } catch (error) {
    providerStatus[STREAMX_PROVIDER].events = streamxEvents.length ? "stale" : "unavailable";
    streamxError = streamxEvents.length
      ? "No se pudo actualizar la agenda StreamX-HD. Se mantiene el ultimo dato disponible."
      : "No se pudo cargar la agenda StreamX-HD.";
  }

  streamxLoading = false;
  renderProviderStatus();
  if (changed || showLoadingState) {
    renderAgenda();
    renderChannelSwitcher();
    if (changed) refreshOpenMatchViews();
  }

  if (options.announce && !streamxError) {
    showChannelToast({
      sourceName: "Servidores actualizados",
      name: "StreamX-HD",
      language: `${streamxEvents.length} eventos`,
      quality: "Agenda",
      sourceUrl: getCurrentSource(),
    });
  }
}

async function loadStreamxChannels(options = {}) {
  try {
    channelsError = "";
    const data = await fetchJson(STREAMX_CHANNELS_URL, {
      forceRefresh: options.forceRefresh,
    });
    if (![data, data?.channels, data?.canales].some(Array.isArray)) throw new Error("invalid_streamx_channels");
    if (data.health) streamxHealth.channels = data.health;
    streamxChannelsOrigin = getStreamxOrigin(data?.streamxOrigin) || streamxChannelsOrigin;
    const nextChannels = normalizeStreamxChannels(data);
    const catalogChanged = nextChannels.length !== streamxChannelItems.length || nextChannels.some((item, index) =>
      item.name !== streamxChannelItems[index].name || item.sourceUrl !== streamxChannelItems[index].sourceUrl);
    streamxChannelItems = nextChannels;
    providerStatus[STREAMX_PROVIDER].channels = data?.diagnostics?.channels ?? "current";
    if (providerStatus[STREAMX_PROVIDER].channels === "current") lastChannelsLoadedAt = Date.now();
    renderChannels();
    renderAgenda();
    if (catalogChanged) refreshOpenMatchViews();
  } catch (error) {
    providerStatus[STREAMX_PROVIDER].channels = streamxChannelItems.length ? "stale" : "unavailable";
    channelsError = streamxChannelItems.length
      ? "No se pudieron actualizar los canales 24/7. Se mantiene el ultimo dato disponible."
      : "No se pudieron cargar los canales 24/7.";
    renderChannels();
  } finally {
    renderProviderStatus();
  }

}

function loadSportsInformation() {
  if (sportsInformationPending || !isDataStale(sportsInformationAttemptAt, 50_000)) return sportsInformationPending;
  sportsInformationAttemptAt = Date.now();
  sportsInformationPending = fetchJson(SPORTS_INFORMATION_URL, { timeoutMs: 4000 }).then((payload) => {
    if (payload?.version !== 1 || !payload.events || Array.isArray(payload.events) || typeof payload.events !== "object") return;
    artworkDiagnostics = payload.artworkDiagnostics;
    const next = new Map(Object.entries(payload.events).filter(([id, event]) =>
      event?.originalId === id && Array.isArray(event.participants)));
    archivedResults = Array.isArray(payload.results) ? payload.results : [];
    const signature = JSON.stringify([[...next].map(([id, { observedAt, ...event }]) => [id, event]), archivedResults]);
    sportsInformation = next;
    sportsInformationUpdatedAt = Number(payload.updatedAt) || 0;
    if (signature !== sportsInformationSignature) {
      sportsInformationSignature = signature;
      renderAgenda();
      refreshOpenMatchViews();
    }
  }).catch(() => {
    // Keep the last snapshot. Its live data ages independently of the player.
  }).finally(() => { sportsInformationPending = null; });
  return sportsInformationPending;
}

async function loadAnalysisCatalog() {
  if (!isDataStale(analysisCatalogAttemptAt, 60_000)) return;
  analysisCatalogAttemptAt = Date.now();
  try {
    const payload = await fetchJson(SPORTS_INFORMATION_URL + "?catalog=analysis", { timeoutMs: 4000 });
    if (payload?.version !== 1 || !Array.isArray(payload.events)) throw new Error("invalid_analysis_catalog");
    const next = JSON.stringify(payload.events);
    const changed = next !== analysisCatalogSignature || analysisCatalogState !== "ready";
    analysisCatalog = payload.events.flatMap(normalizeAnalysisCatalogEvent);
    analysisCatalogSignature = next;
    analysisCatalogState = "ready";
    if (changed && homeView === "analisis") renderMatchAnalysis(buildAgendaEvents());
  } catch {
    analysisCatalogState = "unavailable";
    if (homeView === "analisis") renderMatchAnalysis(buildAgendaEvents());
  }
}

function refreshOpenMatchViews() {
  if (!detailEvent && dom.player.hidden) return;
  const events = buildAgendaEvents();
  const findMatch = (list, id) => list.find((event) => event.id === id || event.alternateIds?.includes(id));
  if (detailEvent) {
    const list = detailEvent.archived || selectedAgendaView === "results" ? buildResultsEvents(events) : events;
    const detail = findMatch(list, detailEvent.id);
    if (detail) openEventDetail(detail, { refresh: true });
  }
  for (const paneId of Object.values(PLAYER_PANES)) {
    const state = getPaneState(paneId);
    if (state.match) state.match = findMatch(events, state.match.id) || buildAgendaEvent(state.match, state.match.worldcupGame);
  }
  if (!dom.player.hidden) syncPaneMatchHeaders();
}

async function fetchJson(url, options = {}) {
  const fetchKey = options.forceRefresh ? "" : url;

  if (fetchKey && pendingFetches.has(fetchKey)) {
    return pendingFetches.get(fetchKey);
  }

  const request = fetchJsonOnce(url, options);

  if (fetchKey) {
    pendingFetches.set(fetchKey, request);
  }

  try {
    return await request;
  } finally {
    if (fetchKey) {
      pendingFetches.delete(fetchKey);
    }
  }
}

async function fetchJsonOnce(url, options = {}) {
  const requestUrl = options.forceRefresh ? addCacheBust(url) : url;
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timeout = controller ? window.setTimeout(() => controller.abort(), options.timeoutMs || CLIENT_FETCH_TIMEOUT_MS) : 0;

  try {
    const response = await fetch(requestUrl, {
      cache: options.forceRefresh ? "reload" : "default",
      signal: controller?.signal,
    });

    if (!response.ok) {
      throw new Error(`Fetch failed: ${url}`);
    }

    return response.json();
  } finally {
    if (timeout) {
      window.clearTimeout(timeout);
    }
  }
}

function addCacheBust(url) {
  return `${url}${url.includes("?") ? "&" : "?"}v=${Date.now()}`;
}

function normalizeStreamxEvents(data) {
  const events = [];

  (data?.sports || []).forEach((sport) => {
    (sport.leagues || []).forEach((league) => {
      (league.events || []).forEach((event, index) => {
        const servers = normalizeStreamxEventServers(event);
        const title = event.title || makeTitleFromTeams(event) || "Evento";
        const providerId = cleanText(event.id);
        const parsedDate = parseStreamxDate(event);
        if (!servers.length && (!parsedDate || title === "Evento")) return;
        const leagueLogo = firstImageUrl(league.logo, league.image, league.background);
        const sportLogo = firstImageUrl(sport.logo, sport.image);
        const eventLogo = firstImageUrl(event.logo, event.image, event.background, event.channelLogo, leagueLogo, sportLogo);

        const record = {
          ...event,
          id: event.id || toBase64Id([title, event.time || event.datetime || event.date || "", index].join("|")),
          title,
          sportName: cleanText(sport.name || event.sport || "Deportes"),
          sportKey: getSportKey(sport.id || sport.name || event.sport || ""),
          sportIcon: sport.icon || "",
          leagueName: event.league || league.name || "",
          eventLogo,
          leagueLogo,
          sportLogo,
          parsedDate,
          servers,
          metadataOnly: !servers.length,
          providers: [STREAMX_PROVIDER],
          providerIds: { [STREAMX_PROVIDER]: [providerId].filter(Boolean) },
        };
        record.sources = getEventServerItems(record);
        events.push(record);
      });
    });
  });

  return events.sort((a, b) => {
    const statusRank = { live: 0, upcoming: 1, finished: 2 };
    const aStatus = getStreamxStatus(a).key;
    const bStatus = getStreamxStatus(b).key;
    const rankDiff = statusRank[aStatus] - statusRank[bStatus];

    if (rankDiff) {
      return rankDiff;
    }

    return (a.parsedDate?.getTime() || Number.MAX_SAFE_INTEGER) - (b.parsedDate?.getTime() || Number.MAX_SAFE_INTEGER);
  });
}

function isWorldCupEvent(event, league) {
  const text = normalizeText([
    event?.title,
    event?.code,
    event?.league,
    event?.leagueName,
    event?.competition,
    event?.tournament,
    league?.name,
  ].join(" "));

  return text.includes("mundial") || text.includes("copa del mundo") || text.includes("world cup");
}

function parseNullableScore(value) {
  if (typeof value !== "number" && (typeof value !== "string" || !/^\d+$/.test(value.trim()))) return null;
  const score = Number(value);
  return Number.isSafeInteger(score) && score >= 0 ? score : null;
}

function getOrientedScore(displayHome, displayAway, sourceHome, sourceAway, homeScore, awayScore) {
  const sourceHomeScore = parseNullableScore(homeScore);
  const sourceAwayScore = parseNullableScore(awayScore);

  if (sourceHomeScore === null || sourceAwayScore === null) {
    return { home: null, away: null };
  }

  const displayHomeName = canonicalTeamName(displayHome || "");
  const displayAwayName = canonicalTeamName(displayAway || "");
  const sourceHomeName = canonicalTeamName(sourceHome || "");
  const sourceAwayName = canonicalTeamName(sourceAway || "");

  if (displayHomeName && displayAwayName && sourceHomeName && sourceAwayName
    && displayHomeName === sourceAwayName && displayAwayName === sourceHomeName) {
    return { home: sourceAwayScore, away: sourceHomeScore };
  }

  return { home: sourceHomeScore, away: sourceAwayScore };
}

function canonicalTeamName(value) {
  const normalized = normalizeText(value)
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

  const aliases = {
    argentina: "argentina",
    australia: "australia",
    austria: "austria",
    belgium: "belgium",
    belgica: "belgium",
    bosnia: "bosnia and herzegovina",
    "bosnia and herzegovina": "bosnia and herzegovina",
    "bosnia herzegovina": "bosnia and herzegovina",
    brasil: "brazil",
    brazil: "brazil",
    canada: "canada",
    chile: "chile",
    colombia: "colombia",
    croacia: "croatia",
    croatia: "croatia",
    curacao: "curacao",
    ecuador: "ecuador",
    egypt: "egypt",
    egipto: "egypt",
    england: "england",
    inglaterra: "england",
    espana: "spain",
    france: "france",
    francia: "france",
    germany: "germany",
    ghana: "ghana",
    haiti: "haiti",
    iran: "iran",
    iraq: "iraq",
    japan: "japan",
    japon: "japan",
    mexico: "mexico",
    morocco: "morocco",
    marruecos: "morocco",
    netherlands: "netherlands",
    "paises bajos": "netherlands",
    norway: "norway",
    noruega: "norway",
    paraguay: "paraguay",
    portugal: "portugal",
    qatar: "qatar",
    "republica checa": "czech republic",
    "czech republic": "czech republic",
    czechia: "czech republic",
    "south africa": "south africa",
    sudafrica: "south africa",
    "south korea": "south korea",
    "corea del sur": "south korea",
    scotland: "scotland",
    escocia: "scotland",
    spain: "spain",
    sweden: "sweden",
    suecia: "sweden",
    switzerland: "switzerland",
    suiza: "switzerland",
    tunisia: "tunisia",
    tunez: "tunisia",
    turkey: "turkey",
    turquia: "turkey",
    "united states": "united states",
    usa: "united states",
    "estados unidos": "united states",
    uruguay: "uruguay",
  };

  return aliases[normalized] || normalized;
}

function getSportKey(value) {
  const text = normalizeText(value).replace(/[^a-z0-9]+/g, " ").trim();
  const aliases = {
    futbol: "soccer",
    football: "soccer",
    soccer: "soccer",
    beisbol: "baseball",
    baseball: "baseball",
    basquet: "basketball",
    basquetbol: "basketball",
    basketball: "basketball",
    tenis: "tennis",
    tennis: "tennis",
    ciclismo: "cycling",
    cycling: "cycling",
    box: "boxing",
    boxeo: "boxing",
    boxing: "boxing",
    ufc: "mma",
    mma: "mma",
    "mixed martial arts": "mma",
    "artes marciales mixtas": "mma",
    fight: "combat",
    fights: "combat",
    fighting: "combat",
    pelea: "combat",
    peleas: "combat",
    combat: "combat",
    "combat sports": "combat",
    "deportes de combate": "combat",
    nfl: "american-football",
    "american football": "american-football",
    "futbol americano": "american-football",
    motor: "motorsport",
    motorsport: "motorsport",
    automovilismo: "motorsport",
    f1: "motorsport",
    "formula 1": "motorsport",
    nascar: "motorsport",
    voley: "volleyball",
    volleyball: "volleyball",
    voleibol: "volleyball",
    rugby: "rugby",
    hockey: "hockey",
    "ice hockey": "hockey",
    golf: "golf",
    wrestling: "wrestling",
    lucha: "wrestling",
    "lucha libre": "wrestling",
    cricket: "cricket",
    esports: "esports",
    "e sports": "esports",
  };

  if (aliases[text]) {
    return aliases[text];
  }

  const words = new Set(text.split(" ").filter(Boolean));

  if (words.has("american") && words.has("football")) {
    return "american-football";
  }

  const compoundAliases = [
    ["mma", "mma"],
    ["ufc", "mma"],
    ["boxing", "boxing"],
    ["boxeo", "boxing"],
    ["tennis", "tennis"],
    ["tenis", "tennis"],
    ["cycling", "cycling"],
    ["ciclismo", "cycling"],
    ["motor", "motorsport"],
    ["football", "soccer"],
    ["futbol", "soccer"],
  ];
  const compound = compoundAliases.find(([word]) => words.has(word));
  return compound?.[1] || text.replace(/\s+/g, "-");
}

function normalizeMatchTitle(value) {
  return normalizeText(value)
    .replace(/\bvs\.?\b/g, " vs ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function normalizeStreamxChannels(data) {
  const channels = Array.isArray(data) ? data : (data?.channels || data?.canales || []);

  const origin = streamxChannelsOrigin || streamxScheduleOrigin;
  return channels
    .filter((channel) => channel && channel.active !== false && channel.status !== "off")
    .map((channel, index) => {
      const stream = cleanText(channel.stream || channel.codigo || channel.code || channel.id || extractStreamCode(channel.url));
      const url = stream
        ? `${origin}/live1.php?stream=${encodeURIComponent(stream)}`
        : canonicalizeStreamxUrl(channel.url, origin);
      const name = cleanText(channel.name || channel.nombre || channel.title || `Canal ${index + 1}`);
      const stableKey = stream || extractStreamCode(url) || url || name || String(index);

      return {
        name,
        sourceName: name,
        sourceUrl: url,
        sourceKey: `streamx-channel:${toBase64Id(stableKey).slice(0, 64)}`,
        providerId: cleanText(channel.id || channel.codigo || channel.code || channel.stream),
        region: cleanText(channel.country || channel.pais),
        language: normalizeStreamxLanguage(channel),
        country: countryToFlagCode(channel.country || channel.pais || channel.category || channel.categoria),
        quality: cleanText(channel.quality || channel.calidad || "720p"),
        type: STREAMX_PROVIDER,
        playbackType: "embed",
        genre: cleanText(channel.category || channel.categoria || ""),
        logo: firstImageUrl(channel.logo, channel.image),
        category: STREAMX_CHANNEL_CATEGORY,
      };
    })
    .filter((channel) => channel.sourceUrl && !isBlockedStreamxItem(channel));
}

function normalizeStreamxEventServers(event) {
  const servers = Array.isArray(event?.servers) ? event.servers : [];

  return servers
    .filter((server) => server && server.active !== false && server.url)
    .map((server) => ({ ...server, url: canonicalizeStreamxUrl(server.url, streamxScheduleOrigin) }))
    .filter((server) => server.url);
}

function canonicalizeStreamxUrl(url, origin = streamxChannelsOrigin || streamxScheduleOrigin) {
  const value = cleanText(url);
  if (!value) return "";

  try {
    const parsed = new URL(value);
    if (STREAMX_HOST_PATTERN.test(parsed.hostname) && ["http:", "https:"].includes(parsed.protocol)) {
      return `${origin}${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
  } catch (error) {
    return "";
  }
  return "";
}

function getStreamxOrigin(value) {
  try {
    const parsed = new URL(value);
    if (parsed.protocol === "https:" && !parsed.port && !parsed.username && !parsed.password
      && STREAMX_HOST_PATTERN.test(parsed.hostname)) {
      return parsed.origin;
    }
  } catch (error) {
    return "";
  }
  return "";
}

function extractStreamCode(url) {
  try {
    return new URL(String(url || "")).searchParams.get("stream") || "";
  } catch (error) {
    const match = String(url || "").match(/[?&]stream=([^&]+)/i);
    return match ? decodeURIComponent(match[1]) : "";
  }
}

function isBlockedStreamxItem(item) {
  const text = normalizeText([item.name, item.sourceName, item.sourceUrl, item.type].join(" "));
  return ["adult", "adulto", "xxx", "playboy", "venus", "+18", "18+"].some((word) => text.includes(word));
}

function countryToFlagCode(country) {
  const normalized = normalizeText(country).replace(/[^a-z0-9]+/g, " ").trim();
  const map = {
    argentina: "ar",
    brasil: "br",
    brazil: "br",
    canada: "ca",
    chile: "cl",
    colombia: "co",
    ecuador: "ec",
    espana: "es",
    spain: "es",
    estados: "us",
    "estados unidos": "us",
    mexico: "mx",
    paraguay: "py",
    peru: "pe",
    usa: "us",
  };

  return map[normalized] || "world";
}

function normalizeStreamxLanguage(item) {
  const raw = normalizeText([
    item.language,
    item.lang,
    item.idioma,
    item.customLanguages,
    ...(Array.isArray(item.languages) ? item.languages : []),
  ].join(" "));

  if (raw.includes("english") || raw.includes("ingles")) {
    return "English";
  }

  if (raw.includes("spanish") || raw.includes("espanol")) {
    return "Español";
  }

  return "Español";
}

function buildAgendaEvents() {
  const availableChannels = new Set(getPlayableItems().map((channel) => getChannelIdentity(channel.name, channel.region)).filter(Boolean));
  return mergeProviderEvents()
    .filter((event) => MundialAgendaScope.hasChannel(getEventServerItems(event), event.channelOptions, availableChannels))
    .map((event) => buildAgendaEvent(event)).sort(sortAgendaEvents);
}

function buildResultsEvents(events) {
  const now = Date.now();
  const results = events.filter((event) => {
    const start = (event.sportsDate || event.parsedDate)?.getTime();
    return event.statusInfo.key === "finished" && start + (event.duration + event.extraTime) * 60_000 > now - 86_400_000;
  });
  for (const record of archivedResults) {
    if (!record?.id || !record.title || record.expiresAt <= now) continue;
    const parsedDate = new Date(record.startsAt);
    if (!Number.isFinite(parsedDate.getTime())) continue;
    const [homeTeam, awayTeam] = Array.isArray(record.names) ? record.names : [];
    const [homeScore, awayScore] = Array.isArray(record.scores) ? record.scores : [];
    const event = buildAgendaEvent({
      id: record.id, title: record.title, parsedDate, homeTeam, awayTeam, homeScore, awayScore,
      homeLogo: record.homeLogo, awayLogo: record.awayLogo, leagueName: record.league,
      sportKey: getSportKey(record.sport), sportName: record.sport, country: record.country,
      providers: [record.provider].filter(Boolean), sources: [], metadataOnly: true,
      archived: true, archiveStatus: record.status, scoreProvider: record.scoreProvider,
    });
    const identity = eventIdentity(event);
    const counterpart = (candidate) => candidate.id === event.id || candidate.alternateIds?.includes(event.id)
      || (eventIdentity(candidate) === identity && Math.abs((candidate.parsedDate?.getTime() ?? Infinity) - parsedDate.getTime()) <= 30 * 60_000);
    if (events.some((candidate) => counterpart(candidate) && ["live", "halftime", "postponed", "suspended", "scheduled"].includes(candidate.sports?.status))) continue;
    const index = results.findIndex(counterpart);
    if (index < 0) results.push(event);
    else {
      const existing = results[index];
      const providers = [...new Set([...(existing.providers || []), ...event.providers])];
      const verified = ["FINALIZADO", "CANCELADO"].includes(event.statusInfo.label);
      if (verified && (existing.statusInfo.label === "HORARIO CONCLUIDO" || getAgendaScorePair(existing).includes("-"))) {
        const existingScores = getAgendaScorePair(existing);
        const scores = getAgendaScorePair(event);
        const existingTeams = [existing.homeTeam, existing.awayTeam].map(canonicalTeamName);
        const archivedTeams = [event.homeTeam, event.awayTeam].map(canonicalTeamName);
        if (existingTeams[0] && existingTeams[0] === archivedTeams[1] && existingTeams[1] === archivedTeams[0]) scores.reverse();
        const useArchiveScore = scores.every((value) => value !== "-");
        results[index] = { ...existing, providers, statusInfo: event.statusInfo, scoreProvider: useArchiveScore ? event.scoreProvider : existing.scoreProvider,
          homeScore: useArchiveScore ? scores[0] : existingScores[0], awayScore: useArchiveScore ? scores[1] : existingScores[1] };
      } else results[index] = { ...existing, providers };
    }
  }
  return results.sort(sortAgendaEvents);
}

function isBrokenBadge(url) {
  return (brokenBadges.get(url) || 0) > Date.now();
}

function getEventSportsInformation(source, home, away) {
  for (const id of [source.id, ...(source.alternateIds || [])]) {
    const entry = sportsInformation.get(String(id));
    if (!entry) continue;
    if (id === source.id || entry.participants.length !== 2) return entry;
    const names = entry.participants.map((team) => MundialTeamIdentity.identity(team.agendaName || team.name).name);
    const expected = [home, away].map((name) => MundialTeamIdentity.identity(name).name);
    if (expected.every((name, index) => name && name === names[index])) return entry;
    if (expected.every((name, index) => name && name === names[1 - index])) {
      const analysis = entry.analysis;
      return { ...entry, participants: [...entry.participants].reverse(), analysis: analysis && {
        ...analysis,
        stats: analysis.stats?.map((metric) => ({ ...metric, values: [...metric.values].reverse() })),
        history: analysis.history?.map((match) => ({ ...match, scores: [...match.scores].reverse() })),
        form: analysis.form && [...analysis.form].reverse(),
      } };
    }
  }
  return null;
}

function getEventBadge(supplied, participant, event, name) {
  const images = Array.isArray(participant?.images) ? participant.images.filter((image) => /^https:\/\//i.test(image.url)) : [];
  const options = [...new Set([...supplied.map((value) => firstImageUrl(value)), ...images.map((image) => image.url)].filter(Boolean))]
    .filter((url) => !isBrokenBadge(url));
  return { key: [event.sportKey, event.leagueName, name].join("|"), options, credit: images[0] };
}

function buildAgendaEvent(streamEvent, game) {
  const source = streamEvent || {};
  const title = source.title || game?.title || makeTitleFromTeams(source) || "Evento";
  const parsedDate = source.parsedDate || game?.parsedDate || parseStreamxDate(source);
  const titleTeams = parseTeamsFromTitle(title);
  const sportKey = source.sportKey || getSportKey(source.sportName || source.sport || (game ? "soccer" : ""));
  const sourceHomeTeam = cleanText(source.homeTeam || game?.homeTeam || titleTeams.homeTeam);
  const sourceAwayTeam = cleanText(source.awayTeam || game?.awayTeam || titleTeams.awayTeam);
  const sports = getEventSportsInformation(source, sourceHomeTeam, sourceAwayTeam);
  const leagueName = source.leagueName || source.league || sports?.competition || source.sportName || (game ? "Copa Del Mundo 2026" : "");
  const [home, away] = sports?.participants || [];
  const sportsStartTime = Date.parse(sports?.startsAt);
  const hasTeams = Boolean(sourceHomeTeam && sourceAwayTeam);
  const displayMode = hasTeams
    ? (INDIVIDUAL_MATCHUP_SPORTS.has(sportKey) ? "individual" : "teams")
    : "title";
  const eventLogo = firstImageUrl(source.eventLogo, source.logo, source.image, source.background);
  const leagueLogo = firstImageUrl(source.leagueLogo);
  const contextLogo = firstImageUrl(leagueLogo, source.countryFlag, source.sportLogo);
  const secondaryLogo = contextLogo && contextLogo !== eventLogo ? contextLogo : "";
  const isWorldcup = Boolean(game) || /mundial|world\s*cup|copa del mundo|fifa/i.test(`${leagueName} ${source.sportName || ""}`);
  const leagueBadge = isWorldcup ? WORLDCUP_BADGE_FALLBACK : "";
  const homeBadge = getEventBadge([source.upstreamHomeLogo ?? source.homeLogo, ...(source.homeArt || [])], home, { sportKey, leagueName }, sourceHomeTeam);
  const awayBadge = getEventBadge([source.upstreamAwayLogo ?? source.awayLogo, ...(source.awayArt || [])], away, { sportKey, leagueName }, sourceAwayTeam);
  const worldcupScore = getOrientedScore(sourceHomeTeam, sourceAwayTeam, game?.homeTeam, game?.awayTeam, game?.homeScore, game?.awayScore);
  const event = {
    ...source,
    id: source.id || (game ? `worldcup-${game.id}` : toBase64Id(title)),
    title,
    sportName: source.sportName || (game ? "Mundial" : source.sportName),
    sportKey,
    homeTeam: sourceHomeTeam,
    awayTeam: sourceAwayTeam,
    upstreamHomeLogo: source.upstreamHomeLogo ?? source.homeLogo ?? "",
    upstreamAwayLogo: source.upstreamAwayLogo ?? source.awayLogo ?? "",
    homeBadge,
    awayBadge,
    homeLogo: firstImageUrl(homeBadge.options) || (!hasTeams ? eventLogo : ""),
    awayLogo: firstImageUrl(awayBadge.options) || (!hasTeams ? secondaryLogo : ""),
    eventLogo,
    leagueLogo,
    leagueBadge,
    isWorldcup,
    hasTeams,
    displayMode,
    leagueName,
    parsedDate,
    sportsDate: Number.isFinite(sportsStartTime) ? new Date(sportsStartTime) : null,
    duration: Number(source.duration || 130),
    extraTime: Number(source.extraTime || 0),
    worldcupGame: game || null,
    worldcupScoreHome: worldcupScore.home,
    worldcupScoreAway: worldcupScore.away,
    sports,
  };

  event.servers = Array.isArray(source.servers) ? source.servers : [];
  event.serverItems = getEventServerItems(event);
  event.statusInfo = getAgendaStatus(event);
  return event;
}

function shouldShowWorldcupFallback(game) {
  const status = getWorldcupGameStatus(game);

  if (status.key === "live") {
    return true;
  }

  if (!game.parsedDate) {
    return false;
  }

  const hoursFromNow = (game.parsedDate.getTime() - Date.now()) / 3600000;

  if (status.key === "finished") {
    return hoursFromNow >= -48 && hoursFromNow <= 12;
  }

  return hoursFromNow >= -6 && hoursFromNow <= 168;
}

function sortAgendaEvents(a, b) {
  const statusRank = { live: 0, upcoming: 1, scheduled: 2, finished: 3 };
  const rankDiff = statusRank[a.statusInfo.key] - statusRank[b.statusInfo.key];

  if (rankDiff) {
    return rankDiff;
  }

  return (a.parsedDate?.getTime() || Number.MAX_SAFE_INTEGER) - (b.parsedDate?.getTime() || Number.MAX_SAFE_INTEGER);
}

function getAgendaEventDateKey(event) {
  const date = event.sportsDate || event.parsedDate || event.worldcupGame?.parsedDate;
  return date ? getPeruDateKey(date) : "";
}

function getPeruDateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: PERU_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date).reduce((result, part) => {
    if (part.type !== "literal") {
      result[part.type] = part.value;
    }

    return result;
  }, {});

  return `${parts.year}-${parts.month}-${parts.day}`;
}

function dateFromPeruKey(dateKey) {
  const [year, month, day] = String(dateKey || "").split("-").map(Number);

  if (!year || !month || !day) {
    return null;
  }

  return zonedTimeToDate(year, month, day, 12, 0, 0, PERU_TIME_ZONE);
}

function getAvailableAgendaDates(events) {
  return Array.from(new Set(events.map(getAgendaEventDateKey).filter(Boolean))).sort();
}

function ensureSelectedAgendaDate(events) {
  const dates = getAvailableAgendaDates(events);
  const today = getPeruDateKey();

  if (!dates.length) {
    selectedAgendaDate = "";
    agendaDateManuallySelected = false;
    return dates;
  }

  if (agendaDateManuallySelected && (dates.includes(selectedAgendaDate) || (selectedAgendaView === "results" && !selectedAgendaDate))) {
    return dates;
  }

  selectedAgendaDate = selectedAgendaView === "results" ? "" : dates.includes(today) ? today
    : dates.find((dateKey) => dateKey > today) || dates.at(-1);
  agendaDateManuallySelected = false;

  return dates;
}

function getAgendaEventsForSelectedDate(events) {
  if (!selectedAgendaDate) {
    return events;
  }

  return events.filter((event) => getAgendaEventDateKey(event) === selectedAgendaDate);
}

function formatAgendaDateTabLabel(dateKey) {
  const date = dateFromPeruKey(dateKey);

  if (!date) {
    return "Fecha pendiente";
  }

  const today = getPeruDateKey();
  const yesterday = getPeruDateKey(new Date(dateFromPeruKey(today).getTime() - 86400000));
  const tomorrow = getPeruDateKey(new Date(dateFromPeruKey(today).getTime() + 86400000));
  const formatted = new Intl.DateTimeFormat("es-PE", {
    timeZone: PERU_TIME_ZONE,
    weekday: "short",
    day: "2-digit",
    month: "short",
  }).format(date);

  if (dateKey === today) {
    return `Hoy · ${formatted}`;
  }
  if (dateKey === yesterday) return "Ayer · " + formatted;

  if (dateKey === tomorrow) {
    return `Mañana · ${formatted}`;
  }

  return formatted;
}

function setAgendaOptions(select, options, value) {
  if (select.options.length !== options.length || options.some(([id, text], index) =>
    select.options[index].value !== id || select.options[index].text !== text)) {
    if (agendaTvPicker?.select === select) closeAgendaTvPicker(true);
    select.replaceChildren(...options.map(([id, text]) => new Option(text, id)));
  }
  select.disabled = options.length === 0;
  select.value = value;
}

function closeAgendaTvPicker(restoreFocus = false) {
  if (!agendaTvPicker) return;
  const { select, panel } = agendaTvPicker;
  panel.remove();
  agendaTvPicker = null;
  if (restoreFocus) select.focus({ preventScroll: true });
}

function openAgendaTvPicker(select) {
  closeAgendaTvPicker();
  const panel = createElement("div", "agenda-tv-picker");
  panel.setAttribute("role", "group");
  panel.setAttribute("aria-label", select.getAttribute("aria-label"));
  for (const option of select.options) {
    const button = createElement("button", "", option.text);
    button.type = "button";
    button.setAttribute("aria-pressed", String(option.selected));
    button.addEventListener("click", () => {
      select.value = option.value;
      closeAgendaTvPicker(true);
      select.dispatchEvent(new Event("change"));
    });
    panel.append(button);
  }
  select.closest(".agenda-picker").append(panel);
  agendaTvPicker = { select, panel };
  (panel.querySelector('[aria-pressed="true"]') || panel.firstElementChild)?.focus();
}

function getAgendaSportLabel(event) {
  return cleanText(event.sportName || event.sport || "Deportes");
}

function getAgendaSportIcon(key) {
  return AGENDA_SPORT_ICONS[key] || "generic";
}

function getAgendaSportKey(event) {
  return event.sportKey || getSportKey(getAgendaSportLabel(event)) || "deportes";
}

function getAvailableAgendaSports(events) {
  const map = new Map();
  const defaultOrder = new Map(DEFAULT_AGENDA_SPORTS.map((sport, index) => [sport.key, index]));

  DEFAULT_AGENDA_SPORTS.forEach((sport) => {
    map.set(sport.key, { ...sport, count: 0 });
  });

  events.forEach((event) => {
    const key = getAgendaSportKey(event);

    if (!map.has(key)) {
      map.set(key, { key, label: getAgendaSportLabel(event), count: 0 });
    }

    map.get(key).count += 1;
  });

  return Array.from(map.values()).sort((a, b) => {
    const countDiff = b.count - a.count;

    if (countDiff) {
      return countDiff;
    }

    const orderDiff = (defaultOrder.get(a.key) ?? Number.MAX_SAFE_INTEGER) - (defaultOrder.get(b.key) ?? Number.MAX_SAFE_INTEGER);

    return orderDiff || a.label.localeCompare(b.label);
  });
}

function ensureSelectedAgendaSport(events, worldcupEvents = []) {
  const sports = getAvailableAgendaSports(events);

  if (selectedAgendaSport === WORLDCUP_CATEGORY && worldcupEvents.length) {
    return sports;
  }

  if (!sports.some((sport) => sport.key === selectedAgendaSport)) {
    selectedAgendaSport = "all";
  }

  return sports;
}

function getAgendaEventsForSelectedSport(events) {
  if (selectedAgendaSport === "all" || selectedAgendaSport === WORLDCUP_CATEGORY) {
    return events;
  }

  return events.filter((event) => getAgendaSportKey(event) === selectedAgendaSport);
}

function filterAgendaByView(events, view) {
  if (view === "all") return events;
  const status = view === "results" ? "finished" : "upcoming";
  return events.filter((event) => (event.statusInfo || getAgendaStatus(event)).key === status);
}

function playSceneTransition(label, options = {}) {
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
    return;
  }

  window.clearTimeout(sceneTransitionTimer);
  window.clearTimeout(sceneTransitionCleanupTimer);
  document.body.classList.add("is-scene-transitioning");
  const transitions = [
    [dom.sceneTransition, dom.sceneTransitionLabel, dom.sceneTransitionDetail],
    [dom.sceneTransitionPlayer, dom.sceneTransitionPlayerLabel, dom.sceneTransitionPlayerDetail],
  ];

  transitions.forEach(([transition, transitionLabel, transitionDetail]) => {
    transitionLabel.textContent = cleanText(label);
    transitionDetail.textContent = cleanText(options.detail || "");
    transition.dataset.variant = options.variant || "default";
    transition.classList.remove("is-active", "is-leaving");
    void transition.offsetWidth;
    transition.classList.add("is-active");
  });

  sceneTransitionTimer = window.setTimeout(() => {
    document.body.classList.remove("is-scene-transitioning");
    transitions.forEach(([transition]) => transition.classList.add("is-leaving"));
  }, SCENE_TRANSITION_HOLD_MS);

  sceneTransitionCleanupTimer = window.setTimeout(() => {
    document.body.classList.remove("is-scene-transitioning");
    transitions.forEach(([transition]) => {
      transition.classList.remove("is-active", "is-leaving");
      delete transition.dataset.variant;
    });
  }, SCENE_TRANSITION_END_MS);
}

function getFavoriteEventKey(event) {
  return String(event.id || toBase64Id(`${event.title}|${event.time || event.parsedDate?.toISOString?.() || ""}`));
}

function getFavoriteIds(event) {
  return [getFavoriteEventKey(event), ...(event.alternateIds || [])];
}

function isFavoriteEvent(event) {
  return getFavoriteIds(event).some((id) => favoriteEventKeys.has(id));
}

function toggleFavoriteEvent(event) {
  const saved = isFavoriteEvent(event);
  getFavoriteIds(event).forEach((id) => {
    if (saved) favoriteEventKeys.delete(id);
    else favoriteEventKeys.add(id);
  });
  safeStorageSet("favoriteEvents", JSON.stringify(Array.from(favoriteEventKeys)));
  renderAgenda();
}

function setAgendaView(view) {
  if (!AGENDA_VIEWS[view] || view === selectedAgendaView) {
    return;
  }

  playSceneTransition(AGENDA_VIEWS[view].label, {
    detail: AGENDA_VIEWS[view].subtitle,
    variant: view,
  });
  selectedAgendaView = view;
  agendaLiveOnly = false;
  syncAgendaViewTabs();
  updateAgendaHero();
  renderAgenda();
}

function syncAgendaViewTabs() {
  dom.agendaViewTabs.querySelectorAll("[data-agenda-view]").forEach((button) => {
    const isActive = button.dataset.agendaView === selectedAgendaView;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });
}

function updateAgendaHero() {
  const view = AGENDA_VIEWS[selectedAgendaView] || AGENDA_VIEWS.all;
  dom.pageTitle.textContent = view.title;
  dom.pageSubtitle.textContent = "Hora de Perú";
}

function pickFeaturedAgendaEvent(events) {
  if (!Array.isArray(events) || !events.length) {
    return null;
  }

  const hasServers = (event) => (event.serverItems || getEventServerItems(event)).length > 0;
  const teamEvents = events.filter((event) => event.hasTeams);
  const playableEvents = events.filter(hasServers);
  const playableTeamEvents = teamEvents.filter(hasServers);
  const pool = playableTeamEvents.length
    ? playableTeamEvents
    : (playableEvents.length ? playableEvents : (teamEvents.length ? teamEvents : events));
  const statusOf = (event) => (event.statusInfo || getAgendaStatus(event)).key;
  const isWorldcup = (event) => Boolean(event.worldcupGame || event.isWorldcup || isWorldCupEvent(event, { name: event.leagueName }));
  const startsWithinWorldcupWindow = (event) => {
    const date = event.parsedDate || event.worldcupGame?.parsedDate;
    const distance = date ? date.getTime() - Date.now() : Number.POSITIVE_INFINITY;
    return statusOf(event) === "upcoming" && distance >= 0 && distance <= WORLDCUP_BILLBOARD_WINDOW;
  };

  return pool.find((event) => isWorldcup(event) && statusOf(event) === "live")
    || pool.find((event) => statusOf(event) === "live")
    || pool.find((event) => isWorldcup(event) && startsWithinWorldcupWindow(event))
    || pool.find((event) => event.featured && statusOf(event) === "upcoming")
    || pool.find((event) => statusOf(event) === "upcoming")
    || pool[0];
}

const SVG_NS = "http://www.w3.org/2000/svg";

function svgIcon(...paths) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  paths.forEach((d) => {
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", d);
    svg.append(path);
  });
  return svg;
}

function makeLeagueBadge(url, className = "bb-league-badge") {
  if (!url) {
    return null;
  }

  const img = document.createElement("img");
  img.src = url;
  img.alt = "";
  img.loading = "lazy";
  img.className = className;
  img.onerror = () => img.remove();
  return img;
}

function makeMiniFlag(logo) {
  if (!logo) {
    return null;
  }

  const wrap = createElement("span", "highlights-flag");
  const img = document.createElement("img");
  img.src = logo;
  img.alt = "";
  img.loading = "lazy";
  img.onerror = () => wrap.remove();
  wrap.append(img);
  return wrap;
}

function resolveBillboardArtwork(event) {
  const homeTeam = cleanText(event.worldcupGame?.homeTeam || event.homeTeam || "");
  const awayTeam = cleanText(event.worldcupGame?.awayTeam || event.awayTeam || "");
  const eventDate = event.parsedDate?.toISOString?.() || event.date || "";
  const cacheKey = `${event.id || "event"}|${canonicalTeamName(homeTeam)}|${canonicalTeamName(awayTeam)}|${eventDate}`;

  if (!homeTeam || !awayTeam) {
    return Promise.resolve("");
  }

  if (eventArtworkCache.has(cacheKey)) {
    return eventArtworkCache.get(cacheKey);
  }

  const request = fetchJson(`${EVENT_ARTWORK_URL}?home=${encodeURIComponent(homeTeam)}&away=${encodeURIComponent(awayTeam)}`)
    .then((data) => firstImageUrl(data?.image, data?.alternateImage))
    .catch(() => "");
  eventArtworkCache.set(cacheKey, request);
  return request;
}

function getResponsiveImageUrl(value, width) {
  const url = firstImageUrl(value);
  if (!url) return "";

  try {
    const parsed = new URL(url, window.location.href);
    if (!OPTIMIZABLE_IMAGE_HOSTS.has(parsed.hostname.toLowerCase())) return parsed.href;
    return `/.netlify/images?url=${encodeURIComponent(parsed.href)}&w=${width}&q=78&fit=cover`;
  } catch (error) {
    return url;
  }
}

function preloadBillboardImage(url) {
  if (!url || preloadedBillboardImages.has(url)) return;
  preloadedBillboardImages.add(url);
  const preload = document.createElement("link");
  preload.rel = "preload";
  preload.as = "image";
  preload.href = getResponsiveImageUrl(url, 1280);
  preload.setAttribute("imagesrcset", [640, 960, 1280, 1920]
    .map((width) => `${getResponsiveImageUrl(url, width)} ${width}w`)
    .join(", "));
  preload.setAttribute("imagesizes", "100vw");
  document.head.append(preload);
}

function setBillboardArtwork(thumb, url) {
  if (!url) return;
  preloadBillboardImage(url);
  const image = document.createElement("img");
  image.className = "highlights-artwork";
  image.alt = "";
  image.loading = "eager";
  image.decoding = "async";
  image.fetchPriority = "high";
  image.sizes = "100vw";
  image.srcset = [640, 960, 1280, 1920]
    .map((width) => `${getResponsiveImageUrl(url, width)} ${width}w`)
    .join(", ");
  image.src = getResponsiveImageUrl(url, 1280);
  image.addEventListener("load", () => thumb.classList.remove("is-empty"), { once: true });
  image.addEventListener("error", () => {
    if (image.dataset.rawFallback) {
      image.remove();
      thumb.classList.add("is-empty");
      return;
    }
    image.dataset.rawFallback = "true";
    image.removeAttribute("srcset");
    image.src = url;
  });
  thumb.querySelector(".highlights-artwork")?.remove();
  thumb.prepend(image);
}

let highlightsKey = "";

function updateHighlightsCard(events) {
  const card = dom.highlightsCard;
  const featured = pickFeaturedAgendaEvent(events);
  dom.billboard.querySelector(".billboard-fallback").hidden = Boolean(featured);

  if (!featured) {
    card.hidden = true;
    card.replaceChildren();
    highlightsKey = "";
    applyPagePalette(null);
    return;
  }

  const servers = featured.serverItems;
  const status = featured.statusInfo;
  const isLive = status.key === "live";
  const poster = firstImageUrl(featured.matchThumb, featured.eventLogo, featured.leagueLogo);
  const [homeScore, awayScore] = getAgendaScorePair(featured);
  const key = JSON.stringify([featured.id, status.key, featured.title, featured.homeLogo, featured.awayLogo,
    homeScore, awayScore, featured.sports?.clock, poster, servers.map((server) => server.sourceUrl), featured.providers]);
  card.hidden = false;
  card.dataset.featuredEvent = String(featured.id);
  applyPagePalette(featured);
  if (key === highlightsKey && card.childElementCount) return;

  highlightsKey = key;
  card.classList.toggle("is-live", isLive);
  const thumb = createElement("div", "highlights-thumb is-empty");
  if (poster) {
    setBillboardArtwork(thumb, poster);
  } else {
    resolveBillboardArtwork(featured).then((artwork) => {
      if (artwork && thumb.isConnected) setBillboardArtwork(thumb, artwork);
    });
  }

  const info = createElement("div", "billboard-info");
  info.append(createElement("span", "mundial-hero-status is-" + status.key,
    isLive && !featured.sports?.clock ? "En vivo" : getEventTimingText(featured, status)));

  if (featured.hasTeams) {
    const teams = createElement("h1", "bb-teams");
    teams.append(
      createBillboardTeam(featured.homeTeam, featured.homeLogo, featured.homeBadge, featured.sportKey),
      createElement("span", "bb-vs", homeScore !== "-" && awayScore !== "-" ? homeScore + " – " + awayScore : "vs."),
      createBillboardTeam(featured.awayTeam, featured.awayLogo, featured.awayBadge, featured.sportKey),
    );
    info.append(teams);
  } else {
    info.append(createElement("h1", "bb-title", cleanText(featured.title || "Evento destacado")));
  }

  const league = cleanText(featured.leagueName || featured.sportName);
  if (league) info.append(createElement("p", "mundial-hero-league", league));
  info.append(createAgendaProviders(featured));

  const actions = createElement("div", "bb-actions");
  const play = createElement("button", "bb-play mundial-primary");
  play.type = "button";
  play.dataset.tvFocusKey = "billboard-play";
  play.append(createPlayIcon(), createElement("span", "", isLive && servers.length ? "Ver partido" : "Ver detalle"));
  play.addEventListener("click", () => {
    if (isLive && servers.length) playEventSignal(featured, servers[0]);
    else openEventDetail(featured, { trigger: play });
  });
  const agenda = createElement("button", "mundial-secondary", "Ver agenda");
  agenda.type = "button";
  agenda.dataset.homeLink = "agenda";
  actions.append(play, agenda);
  info.append(actions);
  card.replaceChildren(thumb, info);
}

function appendTeamArtwork(container, logo, badge, sport, onLoad) {
  const options = [...new Set([logo, ...(badge?.options || [])].filter(Boolean))];
  const next = () => {
    const url = options.find((candidate) => !isBrokenBadge(candidate));
    if (!url) {
      const mark = createSportIcon(getAgendaSportIcon(sport || ""));
      mark.classList.add("team-badge-fallback");
      mark.setAttribute("aria-hidden", "true");
      container.append(mark);
      return;
    }
    const image = document.createElement("img");
    image.alt = "";
    image.loading = "lazy";
    image.className = "team-badge-image";
    const credit = badge?.credit;
    if (credit?.url === url) image.title = credit.credit;
    image.onload = () => onLoad?.();
    image.onerror = () => {
      brokenBadges.set(url, Date.now() + 30 * 60_000);
      image.remove();
      next();
    };
    image.src = url;
    container.prepend(image);
  };
  next();
}

function createBillboardTeam(name, logo, badge, sport) {
  const wrap = createElement("span", "bb-team");
  appendTeamArtwork(wrap, logo, badge, sport);
  wrap.append(createElement("span", "bb-team-name", cleanText(name)));
  return wrap;
}

function createPlayIcon() {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", "M8 5v14l11-7z");
  path.setAttribute("fill", "currentColor");
  svg.append(path);
  return svg;
}

function renderAgenda() {
  const allEvents = buildAgendaEvents();
  renderProviderStatus(allEvents);
  const visibleViewEvents = selectedAgendaView === "results" ? buildResultsEvents(allEvents) : allEvents;
  agendaProvider = renderProviderFilters(dom.agendaProviderFilters, visibleViewEvents, agendaProvider, (provider) => {
    agendaProvider = provider;
    agendaDateManuallySelected = false;
    renderAgenda();
  });
  const providerEvents = agendaProvider ? visibleViewEvents.filter((event) => event.providers?.includes(agendaProvider)) : visibleViewEvents;
  const worldcupAgendaEvents = providerEvents.filter((event) => isWorldCupEvent(event, { name: event.leagueName }));
  const availableAgendaSports = ensureSelectedAgendaSport(providerEvents, worldcupAgendaEvents);
  const sourceAgendaEvents = selectedAgendaSport === WORLDCUP_CATEGORY ? worldcupAgendaEvents : providerEvents;
  const sportAgendaEvents = getAgendaEventsForSelectedSport(sourceAgendaEvents);
  const viewEvents = filterAgendaByView(sportAgendaEvents, selectedAgendaView);
  const availableDates = ensureSelectedAgendaDate(viewEvents);
  const agendaEvents = getAgendaEventsForSelectedDate(viewEvents).filter((event) =>
    !agendaLiveOnly || event.statusInfo.key === "live");
  const activeFocusKey = detailEvent ? "" : document.activeElement?.dataset?.tvFocusKey || "";

  dom.agendaRows.replaceChildren();
  dom.agendaFeatured.hidden = true;
  dom.agendaListHead.hidden = true;
  const choices = [["all", "Todos los deportes"], ...availableAgendaSports.map(({ key, label }) => [key, label])];
  if (worldcupAgendaEvents.length) choices.splice(1, 0, [WORLDCUP_CATEGORY, "Mundial"]);
  setAgendaOptions(dom.agendaSportSelect, choices, selectedAgendaSport);
  const dateChoices = availableDates.map((date) => [date, formatAgendaDateTabLabel(date).replace(/^(?:Hoy|Mañana) · /, "")]);
  if (selectedAgendaView === "results") dateChoices.unshift(["", "Últimas 24 horas"]);
  setAgendaOptions(dom.agendaDateSelect, dateChoices.length ? dateChoices : [["", "Fecha"]], selectedAgendaDate);
  dom.agendaDateSelect.disabled = !availableDates.length;
  dom.agendaDayLabel.textContent = selectedAgendaView === "all" && selectedAgendaDate && selectedAgendaDate !== getPeruDateKey()
    ? "Por fecha" : "Hoy";
  dom.agendaLiveFilter.hidden = selectedAgendaView !== "all";
  dom.agendaLiveFilter.setAttribute("aria-pressed", String(agendaLiveOnly));
  updateHighlightsCard(allEvents);
  if (homeView === "favoritos") renderSavedEvents(allEvents);
  if (homeView === "analisis") renderMatchAnalysis(allEvents);
  if (homeView === "buscar") renderGlobalSearch(allEvents);
  dom.agendaCount.textContent = `${agendaEvents.length} evento${agendaEvents.length === 1 ? "" : "s"}`;

  if (streamxLoading && !sourceAgendaEvents.length) {
    setAgendaStatus("Cargando eventos…", false, true);
    renderAgendaSkeletons();
    return;
  }

  if (streamxError && !sourceAgendaEvents.length) {
    setAgendaStatus("No disponible por ahora.", true, true);
    return;
  }

  if (!sourceAgendaEvents.length) {
    setAgendaStatus(selectedAgendaView === "results" ? "Aún no hay resultados recientes." : "No hay eventos disponibles por ahora.", false, true);
    return;
  }

  if (!sportAgendaEvents.length && selectedAgendaSport !== "all" && selectedAgendaSport !== WORLDCUP_CATEGORY) {
    const sportLabel = availableAgendaSports.find((sport) => sport.key === selectedAgendaSport)?.label || "este deporte";
    setAgendaStatus(`No hay eventos de ${sportLabel} por ahora.`, false, true);
    return;
  }

  if (!agendaEvents.length) {
    dom.agendaListHead.hidden = !agendaLiveOnly;
    setAgendaStatus(agendaLiveOnly ? "No hay partidos en vivo para esta fecha." : "No hay partidos con estos filtros.", false, true);
    return;
  }

  setAgendaStatus("", false, false);
  const featured = homeView === "agenda" && agendaEvents.find((event) =>
    event.statusInfo.key === "live" && hasPlayableServers(event));
  const featuredKey = featured ? JSON.stringify([featured.id, featured.statusInfo.label, featured.sports?.clock,
    featured.sports?.period, featured.sports?.stale, featured.homeLogo, featured.awayLogo, featured.title,
    featured.image, featured.matchThumb, isFavoriteEvent(featured), getAgendaScorePair(featured)]) : "";
  if (dom.agendaFeatured.dataset.renderKey !== featuredKey) {
    dom.agendaFeatured.dataset.renderKey = featuredKey;
    dom.agendaFeatured.replaceChildren(...(featured ? [createAgendaFeatured(featured)] : []));
  }
  dom.agendaFeatured.hidden = !featured;
  dom.agendaListHead.hidden = agendaEvents.length === 1 && Boolean(featured) && !agendaLiveOnly;
  const groups = new Map();
  for (const event of agendaEvents) {
    if (event === featured) continue;
    const league = cleanText(event.leagueName || event.sportName || "Eventos");
    const key = [getAgendaSportKey(event), league].join("|");
    if (!groups.has(key)) {
      const group = createElement("section", "agenda-competition");
      const header = createElement("header", "agenda-competition-heading");
      const heading = createElement("h4", "", league);
      const logo = makeLeagueBadge(firstImageUrl(event.leagueLogo, event.countryFlag), "agenda-competition-logo");
      if (logo) heading.prepend(logo);
      header.append(heading, createElement("span", "", getAgendaSportLabel(event)));
      group.append(header);
      dom.agendaRows.append(group);
      groups.set(key, group);
    }
    groups.get(key).append(createAgendaRow(event));
  }
  restoreHomeFocus(activeFocusKey);
}

function setAgendaStatus(message, isError, isProminent) {
  dom.agendaStatus.textContent = message;
  dom.agendaStatus.hidden = !message;
  dom.agendaStatus.classList.toggle("is-error", isError);
  dom.agendaStatus.classList.toggle("is-prominent", isProminent);
}

function renderAgendaSkeletons() {
  for (let index = 0; index < 4; index += 1) {
    const skeleton = createElement("div", "agenda-row-skeleton");
    skeleton.setAttribute("aria-hidden", "true");
    dom.agendaRows.append(skeleton);
  }
}

function hasPlayableServers(event) {
  const servers = event.serverItems || getEventServerItems(event);
  return servers.length > 0;
}

function formatAgendaClock(event) {
  const date = event.sportsDate || event.parsedDate || event.worldcupGame?.parsedDate;
  return date ? formatPeruTime(date) : "—";
}

function createAgendaEventLink(event, withTeams, scorePair = []) {
  const label = getEventDisplayCopy(event).title;
  const button = createElement("button", "agenda-event-link", withTeams && event.hasTeams ? "" : label);
  button.type = "button";
  button.dataset.tvFocusKey = "detail:" + event.id;
  button.setAttribute("aria-label", label);
  if (withTeams && event.hasTeams) {
    const hasScore = scorePair.length === 2 && !scorePair.includes("-");
    if (hasScore) button.setAttribute("aria-description", "Marcador " + scorePair.join(" a "));
    for (const [side, name] of [["home", event.homeTeam], ["away", event.awayTeam]]) {
      if (side === "away") {
        button.append(createElement("span", "agenda-versus" + (hasScore ? " event-scoreline" : ""),
          hasScore ? scorePair.join(" — ") : " vs "));
      }
      const team = createElement("span", "agenda-team");
      team.append(createEventVisualMark(event[side + "Logo"], event[side + "Badge"], event.sportKey, "is-" + side),
        createElement("span", "agenda-team-name", name));
      button.append(team);
    }
  }
  button.addEventListener("click", () => openEventDetail(event, { trigger: button }));
  return button;
}

function createAgendaWatch(event, featured = false) {
  const servers = event.serverItems || getEventServerItems(event);
  const station = !servers.length || event.statusInfo?.key === "upcoming"
    ? getAnnouncedCatalogChannels(event).values().next().value : null;
  const label = station ? "Ver canal " + station.name : servers.length ? (featured ? "Ver partido" : "Ver transmisión")
    : event.archived ? "Solo resultado" : event.metadataOnly ? "Solo información" : "No disponible";
  const button = createElement("button", featured ? "mundial-primary agenda-feature-play" : "agenda-row-watch");
  button.type = "button";
  button.disabled = !station && !servers.length;
  button.dataset.tvFocusKey = "watch:" + event.id;
  button.setAttribute("aria-label", label);
  button.title = label;
  button.append(button.disabled ? svgIcon("M12 11v6m0-10v1", "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z") : createPlayIcon());
  if (featured) button.append(createElement("span", "", label));
  if (!button.disabled) button.addEventListener("click", () => {
    if (station && openAnnouncedChannel(getChannelIdentity(station.name, station.region))) return;
    if (servers.length) playEventSignal(event, servers[0]);
  });
  return button;
}

function getAnnouncedCatalogChannels(event) {
  const channels = new Map();
  const status = event.statusInfo || getAgendaStatus(event);
  if (status.key === "finished" || ["SUSPENDIDO", "APLAZADO"].includes(status.label) || !event.channelOptions?.length) return channels;
  const announced = new Set(event.channelOptions.map(MundialAgendaScope.announcedChannelIdentity).filter(Boolean));
  for (const item of getPlayableItems()) {
    const key = getChannelIdentity(item.name, item.region);
    if (announced.has(key) && !channels.has(key)) channels.set(key, item);
  }
  return channels;
}

function openAnnouncedChannel(key) {
  const station = getPlayableItems().find((item) => getChannelIdentity(item.name, item.region) === key);
  if (!station) return false;
  if (detailEvent) closeEventDetail();
  openLiveChannel(station);
  return true;
}

function createAgendaProviders(event) {
  const providers = createElement("span", "agenda-entry-providers");
  for (const provider of new Set(event.providers || [])) {
    const badge = createProviderBadge(provider);
    if (!event.serverItems?.some((source) => source.type === provider)) badge.title = "Agenda de " + provider;
    providers.append(badge);
  }
  return providers;
}

function createAgendaRow(event) {
  const row = createElement("article", "event-card agenda-entry");
  row.dataset.eventId = event.id;
  const status = event.statusInfo;
  const time = createElement("div", "agenda-entry-time", formatAgendaClock(event));
  if (status.key === "live" && event.sports?.clock) {
    time.classList.add("is-live");
    time.textContent = [event.sports.period, event.sports.clock].filter(Boolean).join(" · ");
  }
  const [homeScore, awayScore] = getAgendaScorePair(event);
  const hasScore = homeScore !== "-" && awayScore !== "-";
  const eventLink = createAgendaEventLink(event, true, [homeScore, awayScore]);
  const labels = createElement("div", "agenda-entry-labels");
  labels.append(eventLink, createAgendaProviders(event));
  const announced = new Map();
  for (const option of event.channelOptions || []) {
    const key = MundialAgendaScope.announcedChannelIdentity(option) || option.provider + ":" + option.name;
    if (key && !announced.has(key)) announced.set(key, MundialAgendaScope.channelKey(option.name) === "l1 max" ? "L1 Max" : option.name);
  }
  if (announced.size && status.key !== "finished") {
    const names = [...announced.values()];
    const summary = createElement("span", "agenda-announced-channel");
    summary.title = names.join(", ");
    summary.append(createElement("span", "", names.length === 1 ? "Canal anunciado" : "Canales anunciados"),
      createElement("strong", "", names[0] + (names.length > 1 ? " +" + (names.length - 1) : "")));
    labels.append(summary);
  }
  const outcome = createElement("div", "agenda-entry-outcome");
  const sets = getAgendaSets(event);
  if (hasScore && !event.hasTeams) outcome.append(createElement("strong", "event-scoreline", homeScore + " — " + awayScore));
  if (!hasScore && !sets && ["live", "finished"].includes(status.key) && status.label !== "CANCELADO") {
    outcome.append(createElement("span", "agenda-score-pending", "Sin marcador"));
  }
  if (sets) outcome.append(createElement("span", "agenda-sets", sets));
  outcome.append(createElement("span", "agenda-entry-status" + (status.key === "live" ? " is-live" : ""), status.label));
  if (event.sports?.stale) outcome.append(createElement("span", "agenda-entry-status", "Dato anterior"));
  const scoreProvider = event.sports?.provider || event.scoreProvider;
  if (scoreProvider === "openligadb" && homeScore !== "-" && awayScore !== "-") {
    const credit = createElement("small", "agenda-score-credit", "OpenLigaDB · ODbL");
    credit.title = "Datos de OpenLigaDB bajo ODbL 1.0";
    outcome.append(credit);
  }
  const buttons = createElement("div", "agenda-entry-actions");
  const favorite = createSaveButton(event, true);
  const detail = createElement("span", "agenda-row-more");
  detail.setAttribute("aria-hidden", "true");
  detail.append(svgIcon("m9 5 7 7-7 7"));
  buttons.append(createAgendaWatch(event), favorite, detail);
  row.append(time, labels, outcome, buttons);
  return row;
}

function createAgendaFeatured(event) {
  const article = createElement("article", "event-card agenda-feature");
  article.dataset.eventId = event.id;
  const art = createElement("div", "agenda-feature-art");
  const showArtwork = (url) => {
    if (url && art.isConnected && !art.childElementCount) {
      const image = makeLeagueBadge(url, "agenda-feature-image");
      if (image) art.append(image);
    }
  };
  const poster = firstImageUrl(event.matchThumb, event.image, event.background);
  if (poster) {
    const image = makeLeagueBadge(poster, "agenda-feature-image");
    if (image) art.append(image);
  } else if (event.hasTeams && !event.scheduleOnly) {
    resolveBillboardArtwork(event).then(showArtwork);
  }
  const content = createElement("div", "agenda-feature-content");
  const line = createElement("div", "agenda-feature-line");
  const timing = createElement("span", "event-timing-text", event.sports?.status ? getEventTimingText(event, event.statusInfo) : "En vivo");
  if (event.sports?.originalId) timing.dataset.sportsRecord = event.sports.originalId;
  line.append(timing, createElement("span", "", cleanText(event.leagueName || event.sportName)));
  const title = createElement("h4", "agenda-feature-title");
  title.append(createAgendaEventLink(event, false));
  const [home, away] = getAgendaScorePair(event);
  const score = createElement("div", "agenda-feature-score");
  if (event.hasTeams) {
    score.append(createEventVisualMark(event.homeLogo, event.homeBadge, event.sportKey, "is-home"));
  }
  if (home !== "-" && away !== "-") score.append(createElement("strong", "event-scoreline", home + " — " + away));
  else score.append(createElement("span", "agenda-score-pending", "Marcador pendiente"));
  if (event.hasTeams) {
    score.append(createEventVisualMark(event.awayLogo, event.awayBadge, event.sportKey, "is-away"));
  }
  const bottom = createElement("div", "agenda-feature-bottom");
  bottom.append(score, createAgendaWatch(event, true));
  content.append(line, title, bottom, createAgendaProviders(event));
  article.append(art, content);
  return article;
}

function getEventDisplayCopy(event) {
  if (event.hasTeams) {
    return {
      title: `${event.homeTeam} vs ${event.awayTeam}`,
      context: "",
    };
  }

  const rawTitle = cleanText(event.title || "Evento");
  const league = cleanText(event.leagueName || event.sportName || "");
  const separator = rawTitle.includes(" - ") ? " - " : (rawTitle.includes(": ") ? ": " : "");

  if (!separator) {
    return { title: rawTitle, context: "" };
  }

  const parts = rawTitle.split(separator).map(cleanText).filter(Boolean);
  const title = parts.pop() || rawTitle;
  let context = parts.join(separator);

  if (league && normalizeText(context).startsWith(normalizeText(league))) {
    context = cleanText(context.slice(league.length)).replace(/^[-·:]+\s*/, "");
  }

  return { title, context };
}

function getEventTimingText(event, status = event.statusInfo || getAgendaStatus(event)) {
  const sports = event.sports;
  if (sports?.status && sports.status !== "scheduled") {
    const stale = sports.stale || (["live", "halftime"].includes(sports.status) && Date.now() - sports.observedAt > 120_000);
    return [status.label === "EN VIVO" ? "En vivo" : status.label.charAt(0) + status.label.slice(1).toLowerCase(),
      sports.period, sports.clock, stale ? "Datos desactualizados" : ""].filter(Boolean).join(" · ");
  }
  if (status.key === "live") return "Ahora en juego";
  if (status.key === "finished") return status.label === "HORARIO CONCLUIDO" ? "Horario concluido"
    : status.label === "CANCELADO" ? "Cancelado" : "Evento finalizado";
  const date = event.sportsDate || event.parsedDate || event.worldcupGame?.parsedDate;
  if (!date) return "Horario por confirmar";
  if (sports?.stale) return formatAgendaTime(event) + " · " + formatAgendaDayShort(event) + " · Datos desactualizados";
  const remaining = date.getTime() - Date.now();
  if (remaining > 0 && remaining <= 24 * 60 * 60 * 1000) {
    const minutes = Math.max(1, Math.ceil(remaining / 60000));
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return hours ? `Comienza en ${hours} h${rest ? ` ${rest} min` : ""}` : `Comienza en ${minutes} min`;
  }
  return `${formatAgendaTime(event)} · ${formatAgendaDayShort(event)}`;
}

function updateCountdownLabels() {
  document.querySelectorAll("[data-sports-record]").forEach((label) => {
    const record = sportsInformation.get(label.dataset.sportsRecord);
    if (!record) return;
    const stale = Boolean(record.stale || Date.now() - record.observedAt > 120_000);
    const suffix = " · Datos desactualizados";
    if (stale && !label.textContent.endsWith(suffix)) label.textContent += suffix;
    if (!stale && label.textContent.endsWith(suffix)) label.textContent = label.textContent.slice(0, -suffix.length);
  });
  document.querySelectorAll(".event-timing-text[data-event-start]").forEach((label) => {
    const date = new Date(Number(label.dataset.eventStart));
    const pseudoEvent = {
      parsedDate: date,
      duration: Number(label.dataset.eventDuration || 130),
      scheduleOnly: label.dataset.scheduleOnly === "true",
    };
    const status = getAgendaStatus(pseudoEvent);
    label.textContent = getEventTimingText(pseudoEvent, status);
    const timing = label.closest(".event-timing");
    if (timing) {
      timing.classList.remove("is-live", "is-upcoming", "is-scheduled", "is-finished");
      timing.classList.add(`is-${status.key}`);
    }
  });
  updateLastUpdatedLabel();
}

function updateLastUpdatedLabel() {
  const lastUpdate = Math.max(lastStreamxLoadedAt, lastFutbolLibreAgendaAt,
    ...[...supplementalFeeds.values()].filter((feed) => feed.state === "current").map((feed) => feed.eventsUpdatedAt || feed.updatedAt || 0));
  if (!lastUpdate) return;
  const seconds = Math.max(0, Math.floor((Date.now() - lastUpdate) / 1000));
  dom.lastUpdated.textContent = seconds < 10 ? "Actualizado ahora" : `Actualizado hace ${seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min`}`;
}

function createEventVisualMark(logo, badge, sport, className) {
  const mark = createElement("span", `event-visual-mark ${className}`);
  appendTeamArtwork(mark, logo, badge, sport, () => mark.classList.add("has-image"));
  return mark;
}

function getAgendaStatus(event) {
  if (event.archived) {
    const label = { finished: "FINALIZADO", canceled: "CANCELADO", elapsed: "HORARIO CONCLUIDO" }[event.archiveStatus];
    if (label) return { key: "finished", label };
  }
  switch (event.sports?.status) {
    case "live": return { key: "live", label: "EN VIVO" };
    case "halftime": return { key: "live", label: "DESCANSO" };
    case "finished": return { key: "finished", label: "FINALIZADO" };
    case "suspended": return { key: "scheduled", label: "SUSPENDIDO" };
    case "postponed": return { key: "scheduled", label: "APLAZADO" };
    case "canceled": return { key: "finished", label: "CANCELADO" };
    case "scheduled": return { key: (event.sportsDate || event.parsedDate)?.getTime() > Date.now() ? "upcoming" : "scheduled", label: "PROGRAMADO" };
  }
  if (event.worldcupGame) {
    return getWorldcupGameStatus(event.worldcupGame);
  }
  if (event.scheduleOnly) {
    return { key: event.parsedDate?.getTime() > Date.now() ? "upcoming" : "scheduled", label: "PROGRAMADO" };
  }
  return getStreamxStatus(event);
}

function getWorldcupGameStatus(game) {
  const finished = normalizeText(game.finished) === "true" || normalizeText(game.time_elapsed) === "finished";
  const elapsed = normalizeText(game.time_elapsed);

  if (finished) {
    return { key: "finished", label: "FINALIZADO" };
  }

  if (elapsed.includes("live") || elapsed.includes("playing")) {
    return { key: "live", label: "EN VIVO" };
  }

  return { key: "upcoming", label: "PRONTO" };
}

function formatAgendaEndTime(event) {
  const start = event.parsedDate || event.worldcupGame?.parsedDate;

  if (!start) {
    return "hora pendiente";
  }

  const duration = Number(event.duration || 130) + Number(event.extraTime || 0);
  const end = new Date(start.getTime() + duration * 60000);

  return formatPeruTime(end);
}

function formatAgendaTime(event) {
  const date = event.sportsDate || event.parsedDate || event.worldcupGame?.parsedDate;

  if (!date) {
    return "Horario pendiente";
  }

  return formatPeruTime(date);
}

function formatAgendaDate(event) {
  const date = event.sportsDate || event.parsedDate || event.worldcupGame?.parsedDate;

  if (!date) {
    return "Hora Peru";
  }

  return `${new Intl.DateTimeFormat("es-PE", {
    timeZone: PERU_TIME_ZONE,
    weekday: "short",
    day: "2-digit",
    month: "short",
  }).format(date)} · Hora Peru`;
}

function restoreHomeFocus(activeFocusKey) {
  if (!activeFocusKey || detailEvent || !dom.player.hidden) return;
  const target = Array.from(dom.setupPanel.querySelectorAll("[data-tv-focus-key]"))
    .find((element) => element.dataset.tvFocusKey === activeFocusKey && isElementVisible(element));
  target?.focus({ preventScroll: true });
}

function getAgendaScorePair(event) {
  if (event.sports && event.sports.status !== "scheduled" && event.sports.participants.length === 2) {
    const values = event.sports.participants.map((team) => Number.isFinite(team.score) ? String(team.score) : "-");
    if (values.every((value) => value !== "-")) return values;
  }
  const game = event.worldcupGame;

  if (game) {
    const status = getWorldcupGameStatus(game);
    if (status.key === "upcoming" && !game.homeScore && !game.awayScore) {
      return ["-", "-"];
    }
    return [
      String(event.worldcupScoreHome ?? game.homeScore ?? "-"),
      String(event.worldcupScoreAway ?? game.awayScore ?? "-"),
    ];
  }

  if (["live", "finished"].includes((event.statusInfo || getAgendaStatus(event)).key)) {
    const scores = [event.homeScore ?? event.score?.home, event.awayScore ?? event.score?.away]
      .map(parseNullableScore);
    if (scores.every((value) => Number.isSafeInteger(value) && value >= 0)) return scores.map(String);
  }
  return ["-", "-"];
}

function getAgendaSets(event) {
  if (!["tennis", "volleyball"].includes(event.sportKey) || event.sports?.participants.length !== 2) return "";
  const [home, away] = event.sports.participants.map((team) => team.segments || []);
  const sets = home.flatMap((value, index) => Number.isFinite(value) && Number.isFinite(away[index]) ? [value + "–" + away[index]] : []);
  const points = event.sports.participants.map((team) => team.points);
  return [sets.length && ("Sets " + sets.join(" · ")), points.every(Boolean) && ("Puntos " + points.join("–"))].filter(Boolean).join(" · ");
}

function formatAgendaDayShort(event) {
  const date = event.sportsDate || event.parsedDate || event.worldcupGame?.parsedDate;

  if (!date) {
    return "Por definir";
  }

  const key = getPeruDateKey(date);
  const today = getPeruDateKey();
  const tomorrow = getPeruDateKey(new Date(dateFromPeruKey(today).getTime() + 86400000));

  if (key === today) return "Hoy";
  if (key === tomorrow) return "Mañana";

  return new Intl.DateTimeFormat("es-PE", {
    timeZone: PERU_TIME_ZONE,
    weekday: "short",
    day: "2-digit",
    month: "short",
  }).format(date);
}

function getEventServerItems(event) {
  if (Array.isArray(event.sources)) return event.sources.filter(sourceIsCurrent);
  const servers = Array.isArray(event.servers) ? event.servers : [];

  const streamxSources = servers
    .filter((server) => server && server.active !== false && server.url)
    .map((server, index) => ({
      sourceName: cleanText(server.name || "Servidor"),
      sourceUrl: server.url,
      sourceKey: `streamx-event:${event.id}:${index}`,
      providerId: cleanText(server.id || server.stream || server.code),
      providerEventId: event.providerIds?.[STREAMX_PROVIDER]?.[0] || "",
      name: event.title || "Evento",
      language: normalizeStreamxLanguage(server),
      country: "world",
      quality: cleanText(server.quality || "HD"),
      type: STREAMX_PROVIDER,
      playbackType: "embed",
      category: EVENT_SOURCE_CATEGORY,
    }));

  return dedupeSourceItems(streamxSources);
}

function getStreamxStatus(event) {
  const explicit = normalizeText(event.status);

  if (explicit === "live") {
    return { key: "live", label: "EN VIVO" };
  }

  if (explicit === "finished") {
    return { key: "finished", label: "FINALIZADO" };
  }

  if (explicit === "upcoming") {
    return { key: "upcoming", label: "PRONTO" };
  }

  const start = event.parsedDate || parseStreamxDate(event);

  if (!start) {
    return { key: "upcoming", label: "PRONTO" };
  }

  const now = new Date();
  const duration = Number(event.duration || 130) + Number(event.extraTime || 0);
  const end = new Date(start.getTime() + duration * 60000);

  if (now >= start && now <= end) {
    return { key: "live", label: "EN VIVO" };
  }

  if (now > end) {
    return { key: "finished", label: "HORARIO CONCLUIDO" };
  }

  return { key: "upcoming", label: "PRONTO" };
}

function parseStreamxDate(event) {
  const value = event.time || event.datetime || event.date;
  const sourceTimeZone = event.timezone || event.tz || PERU_TIME_ZONE;

  if (!value) {
    return null;
  }

  const text = String(value).trim();

  if (/[zZ]$|[+-]\d{2}:\d{2}$/.test(text)) {
    const direct = new Date(text);
    return Number.isNaN(direct.getTime()) ? null : direct;
  }

  const match = text.replace("T", " ").match(/^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})(?::(\d{2}))?/);

  if (!match) {
    const fallback = new Date(text);
    return Number.isNaN(fallback.getTime()) ? null : fallback;
  }

  return safeZonedTimeToDate(
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
    Number(match[4]),
    Number(match[5]),
    Number(match[6] || 0),
    sourceTimeZone
  );
}

function safeZonedTimeToDate(year, month, day, hour, minute, second, timeZone) {
  try {
    return zonedTimeToDate(year, month, day, hour, minute, second, timeZone || PERU_TIME_ZONE);
  } catch (error) {
    if (timeZone && timeZone !== PERU_TIME_ZONE) {
      try {
        return zonedTimeToDate(year, month, day, hour, minute, second, PERU_TIME_ZONE);
      } catch (fallbackError) {
        return null;
      }
    }

    return null;
  }
}

function zonedTimeToDate(year, month, day, hour, minute, second, timeZone) {
  const utcGuess = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  const parts = getZoneParts(utcGuess, timeZone);
  const asUTC = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  const wantedUTC = Date.UTC(year, month - 1, day, hour, minute, second);

  return new Date(utcGuess.getTime() - (asUTC - wantedUTC));
}

function getZoneParts(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const result = {};

  parts.forEach((part) => {
    if (part.type !== "literal") {
      result[part.type] = Number(part.value);
    }
  });

  return result;
}

function formatStreamxTime(event) {
  const date = event.parsedDate || parseStreamxDate(event);

  if (!date) {
    return "Horario pendiente";
  }

  return formatPeruTime(date);
}

const peruClockFormat = new Intl.DateTimeFormat("es-PE", {
  timeZone: PERU_TIME_ZONE, hour: "numeric", minute: "2-digit", hourCycle: "h12",
});

function formatPeruTime(date) {
  return peruClockFormat.format(date).replace(/\u00a0/g, " ");
}

function formatStreamxDate(event) {
  const date = event.parsedDate || parseStreamxDate(event);

  if (!date) {
    return "Hora Peru";
  }

  return `${new Intl.DateTimeFormat("es-PE", {
    timeZone: PERU_TIME_ZONE,
    weekday: "short",
    day: "2-digit",
    month: "short",
  }).format(date)} · Hora Peru`;
}

function makeTitleFromTeams(event) {
  return event.homeTeam && event.awayTeam ? `${event.homeTeam} vs ${event.awayTeam}` : "";
}

function parseTeamsFromTitle(value) {
  const parts = MundialAgendaScope.parseParticipants(cleanText(value));

  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { homeTeam: "", awayTeam: "" };
  }

  return { homeTeam: cleanText(parts[0]), awayTeam: cleanText(parts[1]) };
}

function formatCompactMatchTitle(event) {
  const home = cleanText(event.homeTeam || "");
  const away = cleanText(event.awayTeam || "");
  return home && away ? `${home} vs ${away}` : cleanText(event.title || "otro evento");
}

function firstImageUrl(...values) {
  return values
    .flatMap((value) => Array.isArray(value) ? value : [value])
    .map(cleanText)
    .find(isUrl) || "";
}

function getSportPalette(sportKey) {
  return SPORT_PALETTES[sportKey] || SPORT_PALETTES.generic;
}

function getEventPaletteSources(event) {
  if (event.hasTeams) {
    return [
      firstImageUrl(event.homeLogo, event.eventLogo, event.leagueLogo),
      firstImageUrl(event.awayLogo, event.leagueLogo, event.eventLogo),
    ].filter(Boolean);
  }

  return [firstImageUrl(event.eventLogo, event.leagueLogo, event.sportLogo)].filter(Boolean);
}

function colorDistance(first, second) {
  return Math.hypot(first[0] - second[0], first[1] - second[1], first[2] - second[2]);
}

function getColorSaturation([red, green, blue]) {
  const max = Math.max(red, green, blue) / 255;
  const min = Math.min(red, green, blue) / 255;
  const lightness = (max + min) / 2;
  return max === min ? 0 : (max - min) / (1 - Math.abs(2 * lightness - 1));
}

function extractImagePalette(url) {
  if (!url) {
    return Promise.resolve([]);
  }

  if (imagePaletteCache.has(url)) {
    return imagePaletteCache.get(url);
  }

  const request = new Promise((resolve) => {
    const image = new Image();
    const timeout = window.setTimeout(() => resolve([]), 6000);

    image.crossOrigin = "anonymous";
    image.referrerPolicy = "no-referrer";
    image.onload = () => {
      window.clearTimeout(timeout);

      try {
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d", { willReadFrequently: true });
        const size = 48;
        canvas.width = size;
        canvas.height = size;
        context.drawImage(image, 0, 0, size, size);
        const pixels = context.getImageData(0, 0, size, size).data;
        const buckets = new Map();

        for (let index = 0; index < pixels.length; index += 16) {
          const alpha = pixels[index + 3];
          if (alpha < 160) continue;

          const color = [pixels[index], pixels[index + 1], pixels[index + 2]];
          const lightness = (Math.max(...color) + Math.min(...color)) / 510;
          const saturation = getColorSaturation(color);
          if (lightness < 0.14 || lightness > 0.88 || saturation < 0.2) continue;

          const quantized = color.map((channel) => Math.round(channel / 32) * 32);
          const key = quantized.join(",");
          const current = buckets.get(key) || { color: quantized, weight: 0 };
          current.weight += 1 + saturation * 2;
          buckets.set(key, current);
        }

        const ranked = Array.from(buckets.values()).sort((a, b) => b.weight - a.weight);
        const palette = [];
        ranked.forEach(({ color }) => {
          if (palette.length < 2 && palette.every((selected) => colorDistance(selected, color) > 72)) {
            palette.push(color.map((channel) => Math.max(24, Math.min(232, channel))));
          }
        });
        resolve(palette);
      } catch (error) {
        resolve([]);
      }
    };
    image.onerror = () => {
      window.clearTimeout(timeout);
      resolve([]);
    };
    image.src = `${IMAGE_PROXY_URL}?url=${encodeURIComponent(url)}`;
  });

  imagePaletteCache.set(url, request);
  return request;
}

async function resolveEventPalette(event) {
  const sources = getEventPaletteSources(event);
  const cacheKey = `${event.id}|${sources.join("|")}`;

  if (eventPaletteCache.has(cacheKey)) {
    return eventPaletteCache.get(cacheKey);
  }

  const request = (async () => {
    const fallback = getSportPalette(getAgendaSportKey(event));
    const palettes = await Promise.all(sources.map(extractImagePalette));

    if (event.hasTeams && palettes.length > 1) {
      return [palettes[0][0] || fallback[0], palettes[1][0] || fallback[1]];
    }

    const extracted = palettes[0] || [];
    return [extracted[0] || fallback[0], extracted[1] || fallback[1]];
  })();

  eventPaletteCache.set(cacheKey, request);
  return request;
}

function setPaletteVariables(element, palette, prefix = "event") {
  const [first, second] = palette;
  const setColor = (name, color) => {
    element.style.setProperty(`--${prefix}-${name}`, `rgb(${color.join(", ")})`);
    element.style.setProperty(`--${prefix}-${name}-soft`, `rgba(${color.join(", ")}, 0.16)`);
    element.style.setProperty(`--${prefix}-${name}-glow`, `rgba(${color.join(", ")}, 0.32)`);
  };
  setColor("a", first);
  setColor("b", second);
}

function applyEventPalette(element, event) {
  const fallback = getSportPalette(getAgendaSportKey(event));
  setPaletteVariables(element, fallback);
  resolveEventPalette(event).then((palette) => {
    if (element.isConnected) {
      setPaletteVariables(element, palette);
    }
  });
}

function applyPagePalette(event) {
  const requestId = ++pagePaletteRequest;
  const fallback = getSportPalette(event ? getAgendaSportKey(event) : "generic");
  setPaletteVariables(document.documentElement, fallback, "page");

  if (!event) return;
  resolveEventPalette(event).then((palette) => {
    if (requestId === pagePaletteRequest) {
      setPaletteVariables(document.documentElement, palette, "page");
    }
  });
}

function cleanText(value) {
  return String(value ?? "").trim().replace(/\s+/g, " ");
}

function toBase64Id(value) {
  return btoa(unescape(encodeURIComponent(value))).replace(/=/g, "");
}

function escapeAttribute(value) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function isUrl(value) {
  return /^https?:\/\//i.test(value);
}

function normalizeUrl(value) {
  const text = cleanText(value);

  if (!isUrl(text)) {
    return "";
  }

  try {
    const parsed = new URL(text);
    return ["http:", "https:"].includes(parsed.protocol) ? parsed.href : "";
  } catch (error) {
    return "";
  }
}

function extractIframeSrc(value) {
  const match = value.match(/<iframe\b[^>]*\bsrc=(['"])(.*?)\1/i);
  return match ? match[2] : "";
}

function extractIframeTitle(value) {
  const match = String(value || "").match(/<iframe\b[^>]*\btitle=(['"])(.*?)\1/i);
  return match ? cleanText(match[2]) : "";
}

function buildIframe(src, title = "Player embed") {
  const sandbox = embedProtectionEnabled ? ` sandbox="${EMBED_SANDBOX}"` : "";
  return `<iframe src="${escapeAttribute(src)}" title="${escapeAttribute(title)}" width="100%" height="100%" frameborder="0" scrolling="no" allow="${DEFAULT_ALLOW}"${sandbox} webkitallowfullscreen></iframe>`;
}

function normalizeEmbed(value) {
  const trimmed = String(value || "").trim();

  if (!trimmed) {
    return "";
  }

  const iframeSrc = extractIframeSrc(trimmed);

  if (iframeSrc) {
    return normalizeUrl(iframeSrc);
  }

  return normalizeUrl(trimmed);
}

function getEmbedSrc(value) {
  return normalizeEmbed(value);
}

function createEmbedFrame(src, title = "Player embed", options = {}) {
  const frame = document.createElement("iframe");
  frame.title = cleanText(title) || "Player embed";
  frame.width = "100%";
  frame.height = "100%";
  frame.frameBorder = "0";
  frame.scrolling = "no";
  frame.allow = DEFAULT_ALLOW;
  if (embedProtectionEnabled) {
    frame.setAttribute("sandbox", EMBED_SANDBOX);
  }
  frame.setAttribute("webkitallowfullscreen", "true");
  frame.setAttribute("allowtransparency", "true");
  frame.setAttribute("playsinline", "true");
  frame.referrerPolicy = "no-referrer";
  if (!options.deferSrc) {
    frame.src = src;
  }
  return frame;
}

function prepareEmbeds(container) {
  const frames = container.tagName === "IFRAME" ? [container] : Array.from(container.querySelectorAll("iframe"));

  frames.forEach((frame) => {
    const currentAllow = frame.getAttribute("allow") || "";
    const permissions = new Set(
      `${currentAllow}; ${DEFAULT_ALLOW}`
        .split(";")
        .map((permission) => permission.trim())
        .filter(Boolean)
    );

    frame.setAttribute("allow", Array.from(permissions).join("; "));
    frame.setAttribute("title", frame.getAttribute("title") || "Player embed");
    if (embedProtectionEnabled) {
      frame.setAttribute("sandbox", EMBED_SANDBOX);
    } else {
      frame.removeAttribute("sandbox");
    }
    frame.setAttribute("webkitallowfullscreen", "true");
    frame.setAttribute("playsinline", "true");
    frame.setAttribute("referrerpolicy", "no-referrer");
  });
}

function createIosPlaybackHint() {
  const hint = createElement("div", "ios-playback-hint");
  hint.append(
    createPlayIcon(),
    createElement("span", "", "Toca el reproductor para iniciar el video")
  );
  return hint;
}

function getPlayerSignalContext(paneId = activePaneId) {
  const paneState = getPaneState(paneId);
  const items = getNavigationItems(paneId);
  const index = items.findIndex((item) => getItemKey(item) === paneState.sourceKey);
  const title = paneState.match
    ? formatCompactMatchTitle(paneState.match)
    : cleanText(paneState.item?.name || paneState.item?.sourceName || "Transmisión en vivo");
  const source = cleanText(paneState.item?.sourceName || "Señal principal");
  const position = items.length > 1 && index >= 0 ? ` · Fuente ${index + 1} de ${items.length}` : "";

  return { title, detail: `${source}${position}` };
}

function createPlayerSignalOverlay(paneId = activePaneId) {
  const context = getPlayerSignalContext(paneId);
  const overlay = createElement("div", "player-signal is-loading");
  overlay.dataset.playerState = "loading";
  overlay.setAttribute("role", "status");
  overlay.setAttribute("aria-live", "polite");

  const identity = createElement("div", "player-signal-identity");
  identity.append(
    createElement("span", "player-signal-monogram", "M+"),
    createElement("span", "player-signal-kicker", "Preparando señal")
  );
  const title = createElement("strong", "player-signal-title", context.title);
  const detail = createElement("span", "player-signal-detail", context.detail);
  const progress = createElement("span", "player-signal-progress");
  progress.setAttribute("aria-hidden", "true");

  const actions = createElement("div", "player-signal-actions");
  const retry = createElement("button", "player-signal-action is-primary", "Reintentar");
  const next = createElement("button", "player-signal-action", "Otra fuente");
  retry.type = "button";
  next.type = "button";
  retry.addEventListener("click", () => retryCurrentSource(paneId));
  next.addEventListener("click", () => openItemByOffset(1, paneId));
  actions.append(retry, next);
  overlay.append(identity, title, detail, progress, actions);
  return overlay;
}

function setPlayerSignalState(paneId, state, title, detail) {
  const pane = getPaneElement(paneId);
  const overlay = getPaneStage(paneId).querySelector(".player-signal");
  if (!overlay) return;

  overlay.className = `player-signal is-${state}`;
  overlay.dataset.playerState = state;
  pane.dataset.playerState = state;
  pane.setAttribute("aria-busy", String(state === "loading" || state === "switching"));
  const kicker = overlay.querySelector(".player-signal-kicker");
  const titleNode = overlay.querySelector(".player-signal-title");
  const detailNode = overlay.querySelector(".player-signal-detail");
  if (kicker) kicker.textContent = state === "failed" ? "Señal no disponible" : state === "switching" ? "Buscando otra señal" : state === "ready" ? "Señal abierta" : "Preparando señal";
  if (titleNode && title) titleNode.textContent = cleanText(title);
  if (detailNode && detail) detailNode.textContent = cleanText(detail);
}

function createElement(tagName, className, text) {
  const element = document.createElement(tagName);

  if (className) {
    element.className = className;
  }

  if (text) {
    element.textContent = text;
  }

  return element;
}

function createProviderBadge(provider) {
  const badge = createElement("span", "mundial-provider-badge", provider);
  if (provider === STREAMX_PROVIDER) badge.classList.add("is-streamx");
  if (provider === FUTBOL_LIBRE_PROVIDER) badge.classList.add("is-futbol-libre");
  if (provider === "LA18") badge.classList.add("is-la18");
  if (provider === "VivoGol") badge.classList.add("is-vivogol");
  return badge;
}

function renderProviderFilters(container, items, selected, onSelect, allLabel = "Todos los proveedores") {
  const available = getMediaProviderNames().filter((provider) =>
    (container === dom.agendaProviderFilters && supplementalFeeds.has(provider))
    || items.some((item) => item.providers?.includes(provider)));
  const focused = container.contains(document.activeElement) ? document.activeElement.dataset.provider : undefined;
  const active = available.includes(selected) && available.length > 1 ? selected : "";
  container.replaceChildren();
  container.hidden = available.length < 2;
  if (container.hidden) return active;

  for (const provider of ["", ...available]) {
    const button = createElement("button", "", provider || allLabel);
    button.type = "button";
    button.dataset.provider = provider;
    button.setAttribute("aria-pressed", String(provider === active));
    button.addEventListener("click", () => onSelect(provider));
    container.append(button);
    if (provider === focused) button.focus({ preventScroll: true });
  }
  return active;
}

function createSportIcon(iconName) {
  const safeIconName = String(iconName || "generic").replace(/[^a-z0-9-]/gi, "") || "generic";
  const wrapper = createElement("span", `sport-icon sport-icon--${safeIconName}`);
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");

  wrapper.setAttribute("aria-hidden", "true");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("focusable", "false");

  const add = (tagName, attributes) => {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tagName);

    Object.entries(attributes).forEach(([name, value]) => {
      node.setAttribute(name, value);
    });

    svg.append(node);
  };

  switch (safeIconName) {
    case "grid":
      [[5, 5], [14, 5], [5, 14], [14, 14]].forEach(([x, y]) => add("rect", { x, y, width: 5, height: 5, rx: 1.4 }));
      break;
    case "cup":
      add("path", { d: "M8 4h8v3a4 4 0 0 1-8 0V4Z" });
      add("path", { d: "M8 6H5.5A2.5 2.5 0 0 0 8 9" });
      add("path", { d: "M16 6h2.5A2.5 2.5 0 0 1 16 9" });
      add("path", { d: "M12 11v5" });
      add("path", { d: "M8.5 20h7" });
      add("path", { d: "M10 16h4l1 4H9l1-4Z" });
      break;
    case "soccer":
      add("circle", { cx: 12, cy: 12, r: 8 });
      add("path", { d: "m12 7.5 3.2 2.3-1.2 3.8h-4l-1.2-3.8L12 7.5Z" });
      add("path", { d: "M9.1 9.8 6.6 8.7M14.9 9.8l2.5-1.1M10 13.6l-1.2 3M14 13.6l1.2 3" });
      break;
    case "octagon":
    case "ring":
      add("path", { d: "M8.5 4h7L20 8.5v7L15.5 20h-7L4 15.5v-7L8.5 4Z" });
      add("path", { d: "M8 12h8" });
      break;
    case "glove":
      add("path", { d: "M8.5 5.5h5.2a4.2 4.2 0 0 1 4.2 4.2v1.7a5.6 5.6 0 0 1-5.6 5.6H8.5A4.5 4.5 0 0 1 4 12.5V10a4.5 4.5 0 0 1 4.5-4.5Z" });
      add("path", { d: "M7 16.5V20h7v-3" });
      add("path", { d: "M10 6v6" });
      add("path", { d: "M13 6v5" });
      break;
    case "bolt":
      add("path", { d: "M13 2 5 13h6l-1 9 9-13h-6l1-7Z", fill: "currentColor", stroke: "none" });
      break;
    case "baseball":
      add("circle", { cx: 12, cy: 12, r: 8 });
      add("path", { d: "M8.2 5.1c2.3 2.2 2.3 11.6 0 13.8" });
      add("path", { d: "M15.8 5.1c-2.3 2.2-2.3 11.6 0 13.8" });
      break;
    case "basketball":
      add("circle", { cx: 12, cy: 12, r: 8 });
      add("path", { d: "M4 12h16" });
      add("path", { d: "M12 4v16" });
      add("path", { d: "M6.6 6.2c3.1 2.1 3.1 9.5 0 11.6" });
      add("path", { d: "M17.4 6.2c-3.1 2.1-3.1 9.5 0 11.6" });
      break;
    case "tennis":
      add("circle", { cx: 12, cy: 12, r: 8 });
      add("path", { d: "M5.8 7.2c4.8.7 10.3 6.2 11 11" });
      add("path", { d: "M18.2 6.1c-4.6.8-10.8 7-11.4 11.7" });
      break;
    case "flag":
      add("path", { d: "M6 21V4" });
      add("path", { d: "M6 5h11l-2 4 2 4H6" });
      break;
    case "football":
    case "rugby":
      add("ellipse", { cx: 12, cy: 12, rx: 8, ry: 5, transform: "rotate(-22 12 12)" });
      add("path", { d: "M8.3 13.6 15.7 10.4" });
      add("path", { d: "m10.6 11.3.8 1.8M12.7 10.4l.8 1.8" });
      break;
    case "volleyball":
      add("circle", { cx: 12, cy: 12, r: 8 });
      add("path", { d: "M12 4c.3 3.5-1.1 6-4.8 7.2" });
      add("path", { d: "M19.2 8.6c-3.3-.6-6.2.4-8.7 3" });
      add("path", { d: "M8.5 19.1c1.1-3.3 3.4-5.4 7-6.3" });
      break;
    case "stick":
      add("path", { d: "M15 4 8 17" });
      add("path", { d: "M8 17h7.5c1.3 0 2.5.9 2.8 2.2" });
      add("path", { d: "M6 20h4" });
      break;
    case "golf":
      add("path", { d: "M7 4v16" });
      add("path", { d: "M7 4h8l-1.4 2L15 8H7" });
      add("circle", { cx: 16, cy: 19, r: 1.5 });
      break;
    case "wheel":
      add("circle", { cx: 12, cy: 12, r: 8 });
      add("circle", { cx: 12, cy: 12, r: 2 });
      add("path", { d: "M12 4v16M4 12h16M6.4 6.4l11.2 11.2M17.6 6.4 6.4 17.6" });
      break;
    case "bat":
      add("path", { d: "M5 19 16.5 7.5" });
      add("path", { d: "M14.5 5.5 18.5 9.5" });
      add("path", { d: "M4 20l3-3" });
      add("circle", { cx: 18.5, cy: 5.5, r: 1.4 });
      break;
    case "pad":
      add("rect", { x: 4, y: 8, width: 16, height: 9, rx: 4 });
      add("path", { d: "M8 12h4M10 10v4" });
      add("circle", { cx: 15.5, cy: 11, r: 0.8, fill: "currentColor", stroke: "none" });
      add("circle", { cx: 17.5, cy: 14, r: 0.8, fill: "currentColor", stroke: "none" });
      break;
    default:
      add("path", { d: "M12 4 20 12 12 20 4 12 12 4Z" });
      add("path", { d: "M12 8v8M8 12h8" });
  }

  wrapper.append(svg);
  return wrapper;
}

function createPaneTeam(teamName, logo, badge, sport) {
  const team = createElement("span", "pane-team");
  const flag = createElement("span", "pane-flag");
  appendTeamArtwork(flag, logo, badge, sport);
  team.append(flag, createElement("strong", "", teamName));
  return team;
}

function createPaneMatchHeader(paneState, paneId) {
  const header = createElement("div", "pane-match-inner");
  const match = paneState.match;

  if (match) {
    const status = match.statusInfo || getAgendaStatus(match);
    const timing = [match.sports?.period, match.sports?.clock].filter(Boolean).join(" · ");
    const meta = createElement("span", "pane-match-state" + (status.key === "live" ? " is-live" : ""), status.label);
    const [homeScore, awayScore] = getAgendaScorePair(match);
    if (match.hasTeams) {
      const teams = createElement("span", "pane-match-teams");
      teams.append(createPaneTeam(match.homeTeam, match.homeLogo, match.homeBadge, match.sportKey),
        createElement("strong", "pane-versus", homeScore !== "-" && awayScore !== "-" ? homeScore + " – " + awayScore : "vs"),
        createPaneTeam(match.awayTeam, match.awayLogo, match.awayBadge, match.sportKey));
      header.append(teams);
    } else header.append(createElement("strong", "pane-source-title", getEventDisplayCopy(match).title));
    if (timing) header.append(createElement("span", "pane-match-clock", timing));
    header.append(meta);
    if (match.sports?.stale) header.title = "Marcador desactualizado";
    return header;
  }

  const item = paneState.item;
  const sourceName = item?.sourceName || getPaneLabel(paneId);
  const label = item ? `${item.name || item.language || "Canal"}` : "Sin canal seleccionado";

  header.append(
    createElement("span", "pane-match-meta", getPaneLabel(paneId)),
    createElement("strong", "pane-source-title", sourceName),
    createElement("span", "pane-source-subtitle", label)
  );
  return header;
}

function syncPaneMatchHeaders() {
  Object.values(PLAYER_PANES).forEach((paneId) => {
    const paneState = getPaneState(paneId);
    const pane = paneId === PLAYER_PANES.SECONDARY ? dom.secondaryPlayerPane : dom.primaryPlayerPane;
    const target = getPaneMatchElement(paneId);
    const title = paneState.match ? formatCompactMatchTitle(paneState.match) : paneState.item?.sourceName || getPaneLabel(paneId);

    target.replaceChildren(createPaneMatchHeader(paneState, paneId));
    const hasTeams = Boolean(paneState.match?.hasTeams);
    target.classList.toggle("has-teams", hasTeams);
    target.classList.toggle("has-match", Boolean(paneState.match));
    target.setAttribute("aria-hidden", String(!isSplitMode() && !paneState.match));
    pane.setAttribute("aria-label", `${getPaneLabel(paneId)}: ${title}`);
  });
}

function getLiveEventForChannel(item) {
  if (item.category === EVENT_SOURCE_CATEGORY) {
    return null;
  }

  const sourceUrl = canonicalizeStreamxUrl(item.sourceUrl, streamxScheduleOrigin);
  if (!sourceUrl) return null;
  const streamCode = extractStreamCode(sourceUrl);

  return streamxEvents.find((event) => {
    if (getStreamxStatus(event).key !== "live") {
      return false;
    }

    return event.servers.some((server) => {
      const serverCode = extractStreamCode(server.url);
      return server.url === sourceUrl || Boolean(streamCode && serverCode === streamCode);
    });
  }) || null;
}

function createChannelButton(item, playlist = null, playlistTitle = "", showLiveEvent = false) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.src = item.sourceUrl;
  button.dataset.sourceKey = getItemKey(item);

  const top = createElement("div", "channel-card-top");
  const state = createElement("span", "source-active-label");
  state.title = "En uso";
  state.append(svgIcon("m5 12 4 4L19 6"));
  const name = createElement("strong", "", item.sourceName);
  const logo = firstImageUrl(item.logo);
  if (logo) {
    const artwork = makeLeagueBadge(logo, "switcher-channel-logo");
    if (artwork) top.append(artwork);
  }
  top.append(name, state);

  const meta = createElement("div", "meta-row");
  const hasProviderBadge = getMediaProviderNames().includes(item.type);
  if (hasProviderBadge) meta.append(createProviderBadge(item.type));
  [item.language, item.quality, hasProviderBadge ? "" : item.type].filter(Boolean).forEach((label) => {
    meta.append(createElement("span", "pill", label));
  });

  if (item.sourceName !== item.name && item.category !== EVENT_SOURCE_CATEGORY) {
    meta.append(createElement("span", "pill", item.name));
  }

  button.append(top, meta);

  const liveEvent = showLiveEvent ? getLiveEventForChannel(item) : null;
  if (liveEvent) {
    const nowPlaying = createElement("div", "channel-now-playing");
    nowPlaying.append(
      createElement("span", "channel-now-playing-label", "Transmitiendo ahora"),
      createElement("strong", "channel-now-playing-title", liveEvent.title || "Evento en vivo")
    );
    button.append(nowPlaying);
  }

  button.addEventListener("click", () => {
    if (playlist) openItem(item, { playlist, playlistTitle, keepPlaylist: true });
    else openLiveChannel(item);
  });
  return button;
}

function createSwitcherSection(title, items, modifier = "", playlist = null) {
  const section = createElement("section", modifier ? "switcher-group " + modifier : "switcher-group");
  section.append(createElement("span", modifier === "is-event" ? "sr-only" : "switcher-label", title));
  items.forEach((item) => section.append(createChannelButton(item, playlist, title, true)));
  return section;
}

function renderChannels() {
  const channels = getCatalogItems();
  channelProvider = renderProviderFilters(dom.channelProviderFilters, channels, channelProvider, (provider) => {
    channelProvider = provider;
    renderChannels();
  });
  const providerChannels = channelProvider ? channels.filter((item) => item.providers.includes(channelProvider)) : channels;
  const genres = new Map(providerChannels.filter((item) => item.genre)
    .map((item) => [normalizeText(item.genre), item.genre]));
  if (!genres.has(channelGenre)) channelGenre = "";
  const focusedGenre = document.activeElement?.dataset?.channelGenre;
  dom.channelFilters.hidden = genres.size < 2;
  if (dom.channelFilters.hidden) channelGenre = "";
  dom.channelFilters.replaceChildren();
  if (!dom.channelFilters.hidden) {
    [["", "Todos"], ...genres].forEach(([value, label]) => {
      const button = createElement("button", "", label);
      button.type = "button";
      button.dataset.channelGenre = value;
      button.setAttribute("aria-pressed", String(channelGenre === value));
      button.addEventListener("click", () => {
        channelGenre = value;
        renderChannels();
      });
      dom.channelFilters.append(button);
      if (focusedGenre === value) button.focus({ preventScroll: true });
    });
  }

  const visible = getVisibleItems(providerChannels).filter((item) => !channelGenre || normalizeText(item.genre) === channelGenre);
  dom.channelCount.textContent = visible.length + " de " + channels.length + " canales";
  const activeKey = document.activeElement?.dataset?.tvFocusKey;
  dom.presetGroups.replaceChildren();
  visible.forEach((item) => {
    const tile = createCatalogTile(item);
    dom.presetGroups.append(tile);
    if (activeKey && tile.dataset.tvFocusKey === activeKey) tile.focus({ preventScroll: true });
  });
  if (!visible.length) {
    dom.presetGroups.append(createElement("p", "mundial-empty", channelsError
      || (channels.length ? "No encontramos canales para esa búsqueda." : lastChannelsLoadedAt ? "Todavía no hay canales disponibles." : "Cargando canales…")));
  }
  if (homeView === "buscar") renderGlobalSearch();
  if (dom.channelSwitcher.classList.contains("is-open")) renderChannelSwitcher();
}

function setActivePane(paneId, options = {}) {
  const nextPaneId = paneId === PLAYER_PANES.SECONDARY && !dom.secondaryPlayerPane.hidden
    ? PLAYER_PANES.SECONDARY
    : PLAYER_PANES.PRIMARY;

  activePaneId = nextPaneId;
  channelSwitcherTargetPaneId = "";
  syncSplitMode();
  updateActiveChannel(getCurrentSource(activePaneId), getPaneState(activePaneId).sourceKey, activePaneId);

  if (dom.channelSwitcher.classList.contains("is-open")) {
    renderChannelSwitcher();
  }

  if (!options.silent && isSplitMode()) {
    showChannelToast({
      sourceName: `${getPaneLabel(activePaneId)} activa`,
      name: "Vista doble",
      language: "El selector y las flechas controlan esta ventana",
      quality: "Split",
      sourceUrl: getCurrentSource(activePaneId),
    }, activePaneId);
  }
}

function syncSplitMode() {
  const splitActive = !dom.secondaryPlayerPane.hidden;
  dom.player.classList.toggle("is-split", splitActive);
  dom.primaryPlayerPane.classList.toggle("is-active", activePaneId === PLAYER_PANES.PRIMARY);
  dom.secondaryPlayerPane.classList.toggle("is-active", activePaneId === PLAYER_PANES.SECONDARY);
  syncPaneMatchHeaders();
  dom.splitButton.classList.toggle("is-active", splitActive);
  dom.splitButton.setAttribute("aria-label", splitActive ? "Cambiar ventana activa" : "Agregar segunda pantalla");
  dom.splitButton.setAttribute("title", splitActive ? "Cambiar ventana activa (V)" : "Agregar segunda pantalla (D)");
  dom.closeSplitButton.hidden = !splitActive;
  document.querySelectorAll("[data-activate-pane]").forEach((button) => {
    const isActivePaneButton = button.dataset.activatePane === activePaneId;
    button.tabIndex = splitActive ? 0 : -1;
    button.setAttribute("aria-hidden", String(!splitActive));
    button.setAttribute("aria-pressed", String(splitActive && isActivePaneButton));
  });
}

function closeSecondaryPane(options = {}) {
  if (dom.secondaryPlayerPane.hidden && !getPaneState(PLAYER_PANES.SECONDARY).sourceKey) {
    return;
  }

  cancelPaneAttempt(PLAYER_PANES.SECONDARY);
  dom.secondaryPlayerStage.replaceChildren();
  delete dom.secondaryPlayerPane.dataset.playerState;
  dom.secondaryPlayerPane.removeAttribute("aria-busy");
  dom.secondaryPlayerPane.hidden = true;
  playerPaneStates[PLAYER_PANES.SECONDARY] = createPaneState();
  activePaneId = PLAYER_PANES.PRIMARY;
  channelSwitcherTargetPaneId = "";
  syncSplitMode();
  renderChannelSwitcher();

  if (!options.silent) {
    showChannelToast({
      sourceName: "Vista doble cerrada",
      name: "Ventana 1",
      language: "Reproductor unico",
      quality: "PC/TV",
      sourceUrl: getCurrentSource(PLAYER_PANES.PRIMARY),
    }, PLAYER_PANES.PRIMARY);
  }
}

function toggleActivePane() {
  if (!isSplitMode()) {
    toggleChannelSwitcher(true, { focus: true, paneId: PLAYER_PANES.SECONDARY });
    showChannelToast({
      sourceName: "Elige la segunda pantalla",
      name: "Vista doble",
      language: "Selecciona un canal para Ventana 2",
      quality: "Split",
      sourceUrl: getCurrentSource(PLAYER_PANES.PRIMARY),
    }, PLAYER_PANES.PRIMARY);
    return;
  }

  setActivePane(activePaneId === PLAYER_PANES.PRIMARY ? PLAYER_PANES.SECONDARY : PLAYER_PANES.PRIMARY);
}

function renderChannelSwitcher() {
  const paneId = getSwitcherPaneId();
  const paneState = getPaneState(paneId);
  const items = getPlayableItems();
  const focus = dom.channelSwitcher.contains(document.activeElement) ? { ...document.activeElement.dataset } : {};
  const hasSignals = Boolean(paneState.match) || paneState.playlistTitle.startsWith("Señales de ");
  const showSignals = hasSignals && channelSwitcherView !== "channels";
  const sourceProviders = [...new Set((showSignals ? paneState.playlist : items).map((source) => source.type))];
  const filters = createElement("div", "mundial-filters mundial-playback-filters");
  filters.setAttribute("role", "group");
  filters.setAttribute("aria-label", "Filtrar fuentes de reproducción por proveedor");
  playbackProvider = renderProviderFilters(filters, [{ providers: sourceProviders }], playbackProvider, (provider) => {
    playbackProvider = provider;
    renderChannelSwitcher();
  }, "Todas las fuentes");
  const matchesProvider = (source) => !playbackProvider || source.type === playbackProvider;
  const visibleItems = items.filter(matchesProvider);
  const worldCupItems = getWorldCupItems().filter(matchesProvider);
  const streamxItems = getStreamxChannelItems().filter(matchesProvider);
  const supplementalItems = visibleItems.filter((item) => item.category === FUTBOL_LIBRE_CHANNEL_CATEGORY);
  const regularItems = getRegularItems().filter(matchesProvider);
  const currentSourceIndex = paneState.playlist.findIndex((item) => getItemKey(item) === paneState.sourceKey);
  const paneLabel = getPaneLabel(paneId);
  const sourceLabel = paneState.match ? "Señal" : "Fuente";
  const headerSubtitle = paneState.playlist.length
    ? `${currentSourceIndex >= 0 ? `${sourceLabel} ${currentSourceIndex + 1} de ` : ""}${paneState.playlist.length} · ${paneLabel}`
    : `${visibleItems.length} fuentes visibles`;

  dom.channelSwitcher.replaceChildren();

  const switcherHeader = createElement("div", "switcher-header");
  const switcherTitle = createElement("div");
  const title = hasSignals ? "Cambiar señal" : "Canales";
  switcherTitle.append(createElement("strong", "", title), createElement("span", "", headerSubtitle));
  const close = createElement("button", "switcher-close");
  close.type = "button";
  close.setAttribute("aria-label", "Cerrar selector");
  close.append(svgIcon("m6 6 12 12M18 6 6 18"));
  close.addEventListener("click", () => toggleChannelSwitcher(false));
  switcherHeader.append(switcherTitle, close);
  dom.channelSwitcher.append(switcherHeader);
  if (hasSignals) {
    const tabs = createElement("div", "switcher-tabs");
    tabs.setAttribute("role", "group");
    tabs.setAttribute("aria-label", "Vista del selector");
    for (const [view, label] of [["signals", "Señales"], ["channels", "Canales 24/7"]]) {
      const button = createElement("button", "", label);
      button.type = "button";
      button.dataset.switcherTab = view;
      button.setAttribute("aria-pressed", String(showSignals === (view === "signals")));
      button.addEventListener("click", () => {
        channelSwitcherView = view;
        renderChannelSwitcher();
        dom.channelSwitcher.querySelector('[data-switcher-tab="' + view + '"]').focus({ preventScroll: true });
      });
      tabs.append(button);
    }
    dom.channelSwitcher.append(tabs);
  }
  if (!filters.hidden) dom.channelSwitcher.append(filters);

  const visiblePlaylist = paneState.playlist.filter(matchesProvider);
  if (showSignals && visiblePlaylist.length) {
    const playlistSection = createSwitcherSection(paneState.match ? "Señales del partido" : paneState.playlistTitle,
      visiblePlaylist, "is-event", paneState.playlist);
    dom.channelSwitcher.append(playlistSection);
  }
  if (showSignals && !visiblePlaylist.length) {
    dom.channelSwitcher.append(createElement("p", "switcher-empty", "Este proveedor no tiene señales para el partido."));
  }
  if (!showSignals && streamxItems.length) {
    dom.channelSwitcher.append(createSwitcherSection("StreamX-HD 24/7", streamxItems, "is-streamx"));
  }

  for (const provider of showSignals ? [] : getMediaProviderNames()) {
    const channels = supplementalItems.filter((source) => source.type === provider);
    if (channels.length) dom.channelSwitcher.append(createSwitcherSection(provider + " 24/7", channels, "is-futbol-libre"));
  }

  if (!showSignals && worldCupItems.length) {
    dom.channelSwitcher.append(createSwitcherSection("Mundial 2026", worldCupItems, "is-worldcup"));
  }

  if (!showSignals) LANGUAGES.forEach((language) => {
    const languageItems = regularItems.filter((item) => item.language === language);

    if (languageItems.length) {
      dom.channelSwitcher.append(createSwitcherSection(language, languageItems));
    }
  });

  updateActiveChannel(getCurrentSource(paneId), paneState.sourceKey, paneId);
  syncChannelSwitcherAccessibility();
  if (dom.channelSwitcher.classList.contains("is-open")) {
    const [key, value] = Object.entries(focus).find(([name]) => ["provider", "sourceKey", "switcherTab"].includes(name)) || [];
    if (key) Array.from(dom.channelSwitcher.querySelectorAll("button")).find((button) =>
      button.dataset[key] === value)?.focus({ preventScroll: true });
  }
}

function toggleChannelSwitcher(force, options = {}) {
  if (force !== false) togglePlayerOptions(false);
  const activeElement = document.activeElement;
  const wasOpen = dom.channelSwitcher.classList.contains("is-open");

  if (options.paneId) {
    channelSwitcherTargetPaneId = options.paneId;
  }

  const isOpen = typeof force === "boolean"
    ? dom.channelSwitcher.classList.toggle("is-open", force)
    : dom.channelSwitcher.classList.toggle("is-open");

  if (isOpen && (!wasOpen || options.paneId)) {
    channelSwitcherView = "";
    renderChannelSwitcher();
  }

  dom.channelsButton.setAttribute("aria-expanded", String(isOpen));
  syncChannelSwitcherAccessibility(isOpen);

  if (isOpen && (options.focus || isCompactViewport())) {
    focusActiveSwitcherItem();
  }

  if (!isOpen) {
    channelSwitcherTargetPaneId = "";
  }

  if (!isOpen && isTvMode()) {
    focusTvOverlay();
  } else if (!isOpen && activeElement instanceof HTMLElement && dom.channelSwitcher.contains(activeElement)) {
    dom.channelsButton.focus({ preventScroll: true });
  }

  if (isOpen !== wasOpen) revealControls();

  return isOpen;
}

function syncChannelSwitcherAccessibility(isOpen = dom.channelSwitcher.classList.contains("is-open")) {
  dom.channelSwitcher.setAttribute("aria-hidden", String(!isOpen));

  if ("inert" in dom.channelSwitcher) {
    dom.channelSwitcher.inert = !isOpen;
  }

  dom.channelSwitcher.toggleAttribute("inert", !isOpen);
  dom.channelSwitcher.querySelectorAll("button").forEach((button) => {
    if (isOpen) {
      button.removeAttribute("tabindex");
    } else {
      button.tabIndex = -1;
    }
  });
}

function focusActiveSwitcherItem() {
  if (!dom.channelSwitcher.classList.contains("is-open")) {
    return;
  }

  window.setTimeout(() => {
    const target = dom.channelSwitcher.querySelector("button[data-source-key].is-active")
      || dom.channelSwitcher.querySelector("[data-source-key], .switcher-close") || dom.channelSwitcher;
    target.focus({ preventScroll: false });
  }, 0);
}

function updateActiveChannel(src, sourceKey = "") {
  document.querySelectorAll("[data-src]").forEach((button) => {
    const isActive = sourceKey
      ? button.dataset.sourceKey === sourceKey
      : button.dataset.src === src;

    button.classList.toggle("is-active", isActive);

    if (isActive) {
      button.setAttribute("aria-current", "true");
    } else {
      button.removeAttribute("aria-current");
    }
  });
}

function getCurrentSource(paneId = activePaneId) {
  return getPaneState(paneId).currentEmbed;
}

function getCurrentSourceIndex(paneId = activePaneId) {
  const paneState = getPaneState(paneId);
  const currentSource = getCurrentSource(paneId);
  const items = getNavigationItems(paneId);

  if (paneState.sourceKey) {
    const keyIndex = items.findIndex((item) => getItemKey(item) === paneState.sourceKey);

    if (keyIndex !== -1) {
      return keyIndex;
    }
  }

  return items.findIndex((item) => item.sourceUrl === currentSource);
}

function getNavigationItems(paneId = activePaneId) {
  const paneState = getPaneState(paneId);
  return (paneState.playlist.length ? paneState.playlist : getPlayableItems()).filter(sourceIsCurrent);
}

function sourceIsCurrent(source) {
  return !source.expiresAt || new Date(source.expiresAt).getTime() > Date.now();
}

function getItemKey(item) {
  return item?.sourceKey || item?.sourceUrl || "";
}

function dedupeSourceItems(items) {
  const seen = new Set();
  return (Array.isArray(items) ? items : []).filter((item) => {
    const key = item?.sourceUrl || getItemKey(item);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function cancelPaneAttempt(paneId = activePaneId) {
  const paneState = getPaneState(paneId);
  window.clearTimeout(paneState.attemptTimer);
  window.clearTimeout(paneState.failoverTimer);
  paneState.attemptTimer = 0;
  paneState.failoverTimer = 0;
  paneState.attemptGeneration += 1;
  paneState.disposeMedia?.();
  paneState.disposeMedia = null;
}

function getNextUnattemptedSource(paneId = activePaneId) {
  const paneState = getPaneState(paneId);
  const items = dedupeSourceItems(getNavigationItems(paneId));
  if (!items.length) return null;
  const currentIndex = Math.max(0, items.findIndex((item) => getItemKey(item) === paneState.sourceKey));

  for (let step = 1; step <= items.length; step += 1) {
    const candidate = items[(currentIndex + step) % items.length];
    if (!paneState.attemptedSourceKeys.has(getItemKey(candidate))) {
      return candidate;
    }
  }

  return null;
}

function handlePlayerSourceFailure(paneId, generation, reason = "La fuente tardó demasiado") {
  const paneState = getPaneState(paneId);
  if (generation !== paneState.attemptGeneration || dom.player.hidden) return;

  window.clearTimeout(paneState.attemptTimer);
  paneState.attemptTimer = 0;
  paneState.attemptedSourceKeys.add(paneState.sourceKey || paneState.item?.sourceUrl || "");
  const nextSource = getNextUnattemptedSource(paneId);

  if (nextSource) {
    const items = getNavigationItems(paneId);
    const nextIndex = items.findIndex((item) => getItemKey(item) === getItemKey(nextSource));
    setPlayerSignalState(paneId, "switching", "Buscando otra señal", `Probando fuente ${nextIndex + 1} de ${items.length}`);
    playSceneTransition("Buscando señal", {
      detail: `Fuente ${nextIndex + 1} de ${items.length}`,
      variant: "switching",
    });
    showChannelToast({ ...nextSource, sourceName: "Cambio automático de señal" }, paneId);
    paneState.failoverTimer = window.setTimeout(() => {
      if (generation !== paneState.attemptGeneration || dom.player.hidden) return;
      paneState.failoverTimer = 0;
      openItem(nextSource, {
        paneId,
        automaticFailover: true,
        keepPlaylist: true,
        keepSplit: true,
        keepFullscreen: true,
        silentToast: true,
      });
    }, 120);
    return;
  }

  const provider = paneState.item?.type;
  const identity = provider && getMediaProviderNames().includes(provider) ? provider + " · " : "";
  setPlayerSignalState(paneId, "failed", "No pudimos abrir esta transmisión", `${identity}${reason}. Reintenta o elige otra fuente.`);
  if (isTvMode()) {
    tvOverlayLocked = false;
    syncTvOverlay();
    window.setTimeout(() => getPaneStage(paneId).querySelector(".player-signal-action")?.focus({ preventScroll: true }), 0);
  }
}

function openItemByOffset(offset, paneId = activePaneId) {
  const items = getNavigationItems(paneId);

  if (!items.length) {
    return;
  }

  const currentIndex = getCurrentSourceIndex(paneId);
  const safeIndex = currentIndex === -1 ? (offset > 0 ? -1 : 0) : currentIndex;
  const nextIndex = (safeIndex + offset + items.length) % items.length;
  openItem(items[nextIndex], { paneId, keepFullscreen: true, keepSplit: true, announce: true, playlist: items, keepPlaylist: true });
}

function retryCurrentSource(paneId = activePaneId) {
  const paneState = getPaneState(paneId);
  if (!paneState.item?.sourceUrl) return;
  showChannelToast({ ...paneState.item, sourceName: `Reintentando ${paneState.item.sourceName}` }, paneId);
  openItem(paneState.item, {
    paneId,
    keepPlaylist: true,
    keepSplit: true,
    keepFullscreen: true,
    silentToast: true,
  });
}

function canRunSourceNavigation(event) {
  if (event?.repeat) {
    return false;
  }

  const now = performance.now();

  if (lastSourceNavigationAt && now - lastSourceNavigationAt < SOURCE_NAVIGATION_COOLDOWN) {
    return false;
  }

  lastSourceNavigationAt = now;
  return true;
}

function isTvOverlayActive() {
  return isTvMode() && tvOverlayLocked && !dom.player.hidden;
}

function syncTvOverlay() {
  const active = isTvOverlayActive();

  dom.tvOverlay.classList.toggle("is-active", active);
  dom.tvOverlay.setAttribute("tabindex", active ? "0" : "-1");
  dom.player.classList.toggle("is-tv-overlay-active", active);
  dom.iframeControlButton.classList.toggle("is-active", active);
  dom.iframeControlButton.hidden = !isTvMode();
  const label = active ? "Usar controles de la señal" : "Recuperar control TV";
  dom.iframeControlButton.setAttribute("aria-label", label);
  dom.iframeControlButton.setAttribute("title", label + " (I)");
  dom.iframeControlButton.querySelector(".mundial-control-label").textContent = label;
}

function focusTvOverlay() {
  if (!isTvOverlayActive()) {
    return;
  }

  window.setTimeout(() => {
    dom.tvOverlay.focus({ preventScroll: true });
  }, 0);
}

function toggleIframeControl({ focus = true } = {}) {
  if (!isTvMode()) {
    return;
  }

  tvOverlayLocked = !tvOverlayLocked;
  syncTvOverlay();

  showChannelToast({
    sourceName: tvOverlayLocked ? "Control TV recuperado" : "Iframe liberado",
    name: "Modo TV",
    language: tvOverlayLocked ? "Flechas activas" : "El reproductor recibe el control",
    quality: "TV",
    sourceUrl: getCurrentSource(),
  });

  if (tvOverlayLocked) {
    if (focus) focusTvOverlay();
  } else getPaneStage().querySelector(".player-frame")?.focus({ preventScroll: true });
}

function syncEmbedSecurityButton() {
  const label = embedProtectionEnabled
    ? "Protección anti-popup activa"
    : "Modo compatible: los popups pueden abrirse";
  dom.embedSecurityButton.classList.toggle("is-active", embedProtectionEnabled);
  dom.embedSecurityButton.classList.toggle("is-unsafe", !embedProtectionEnabled);
  dom.embedSecurityButton.setAttribute("aria-pressed", String(embedProtectionEnabled));
  dom.embedSecurityButton.setAttribute("aria-label", label);
  dom.embedSecurityButton.setAttribute("title", `${label} (S)`);
}

function reloadPlayerFramesForSecurityMode() {
  Object.values(PLAYER_PANES).forEach((paneId) => {
    const paneState = getPaneState(paneId);
    if (!paneState.currentEmbed) return;
    openPlayer(paneState.currentEmbed, {
      paneId,
      title: paneState.currentTitle,
      sourceKey: paneState.sourceKey,
      keepPlaylist: true,
      keepSplit: true,
      keepFullscreen: true,
    });
  });
}

function toggleEmbedProtection() {
  embedProtectionEnabled = !embedProtectionEnabled;
  syncEmbedSecurityButton();
  reloadPlayerFramesForSecurityMode();
  showChannelToast({
    sourceName: embedProtectionEnabled ? "Protección anti-popup" : "Modo compatible",
    name: embedProtectionEnabled ? "Sandbox activado" : "Sandbox desactivado",
    language: embedProtectionEnabled ? "Ventanas bloqueadas" : "El proveedor puede abrir publicidad",
    quality: embedProtectionEnabled ? "Protegido" : "Precaución",
    sourceUrl: getCurrentSource(),
  });
  revealControls();
}

async function enterFullscreen() {
  if (isIosDevice()) {
    dom.player.classList.add("is-ios-expanded");
    syncFullscreenButton();
    return;
  }

  const fullscreenElement = document.fullscreenElement || document.webkitFullscreenElement;
  const requestFullscreen = dom.player.requestFullscreen || dom.player.webkitRequestFullscreen;

  if (fullscreenElement || !requestFullscreen) {
    return;
  }

  try {
    await requestFullscreen.call(dom.player);
  } catch (error) {
    // Browsers can reject fullscreen unless the user gesture is direct.
  }
}

async function toggleFullscreen() {
  if (isIosDevice()) {
    dom.player.classList.toggle("is-ios-expanded");
    syncFullscreenButton();
    return;
  }

  const fullscreenElement = document.fullscreenElement || document.webkitFullscreenElement;
  const exitFullscreen = document.exitFullscreen || document.webkitExitFullscreen;

  if (fullscreenElement) {
    if (exitFullscreen) {
      await exitFullscreen.call(document);
    }

    return;
  }

  const requestFullscreen = dom.player.requestFullscreen || dom.player.webkitRequestFullscreen;

  if (!requestFullscreen) {
    return;
  }

  try {
    await requestFullscreen.call(dom.player);
  } catch (error) {
    // Browsers can reject fullscreen unless the user gesture is direct.
  }
}

function syncFullscreenButton() {
  const nativeFullscreen = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  const isExpanded = nativeFullscreen || dom.player.classList.contains("is-ios-expanded");
  const label = isExpanded ? "Salir de pantalla completa" : "Pantalla completa";
  const title = `${label} (F)`;

  dom.fullscreenButton.setAttribute("aria-label", label);
  dom.fullscreenButton.setAttribute("title", title);
  dom.fullscreenButton.querySelector(".mundial-control-label").textContent = label;
  dom.fullscreenButton.classList.toggle("is-active", isExpanded);
  dom.player.classList.toggle("is-fullscreen", isExpanded);

  revealControls();
}

function shouldAutoHideControls() {
  return !dom.player.hidden
    && dom.playerOptions.hidden && !dom.channelSwitcher.classList.contains("is-open");
}

function revealControls() {
  dom.player.classList.remove("is-idle", "android-controls-hidden");
  window.clearTimeout(controlsHideTimer);
  if (!shouldAutoHideControls()) return;

  controlsHideTimer = window.setTimeout(() => {
    if (!shouldAutoHideControls()) return;
    if (dom.playerToolbar.contains(document.activeElement) || document.activeElement === dom.closeButton) {
      const target = isTvOverlayActive() ? dom.tvOverlay : getPaneElement();
      target.focus({ preventScroll: true });
    }
    dom.player.classList.remove("android-toolbar-open");
    dom.playerToolbar.querySelector(".android-focused")?.classList.remove("android-focused");
    dom.player.classList.add("is-idle");
  }, CONTROLS_HIDE_DELAY);
}

function focusPlayerToolbar() {
  revealControls();
  dom.channelsButton.focus({ preventScroll: true });
}

function showChannelToast(item, paneId = activePaneId) {
  if (!item) {
    return;
  }

  const items = getNavigationItems(paneId);
  const itemKey = getItemKey(item);
  const itemIndex = items.findIndex((source) => getItemKey(source) === itemKey);
  const panePrefix = isSplitMode() ? `${getPaneLabel(paneId)} · ` : "";
  const position = itemIndex === -1 ? panePrefix : `${panePrefix}Fuente ${itemIndex + 1}/${items.length} · `;

  window.clearTimeout(toastHideTimer);

  dom.channelToast.replaceChildren();
  dom.channelToast.append(
    createElement("strong", "", item.sourceName),
    createElement("span", "", `${position}${item.sourceName === item.name ? `${item.language} / ${item.quality}` : `${item.name} / ${item.language}`}`)
  );
  dom.channelToast.classList.add("is-visible");

  toastHideTimer = window.setTimeout(() => {
    dom.channelToast.classList.remove("is-visible");
  }, TOAST_HIDE_DELAY);
}

function rememberPlayerReturnFocus() {
  if (!dom.player.hidden || !(document.activeElement instanceof HTMLElement)) {
    return;
  }

  playerReturnFocusElement = document.activeElement;
}

function restorePlayerReturnFocus() {
  const previous = playerReturnFocusElement;
  playerReturnFocusElement = null;
  const key = previous?.dataset.tvFocusKey;
  const target = previous?.isConnected ? previous : Array.from(dom.setupPanel.querySelectorAll("[data-tv-focus-key]"))
    .find((element) => element.dataset.tvFocusKey === key && isElementVisible(element));

  if (target && isElementVisible(target)) {
    window.setTimeout(() => target.focus({ preventScroll: false }), 0);
  }
}

function pushPlayerHistoryState() {
  if (playerHistoryActive || !window.history?.pushState) {
    return;
  }

  window.history.pushState({ playerEmbed: "player" }, "", window.location.href);
  playerHistoryActive = true;
}

function syncPlayerHistoryAfterClose(options = {}) {
  if (!playerHistoryActive || options.fromPopState || options.keepHistory) {
    playerHistoryActive = false;
    return;
  }

  if (window.history?.state?.playerEmbed === "player") {
    ignoreNextPopState = true;
    window.history.back();
  }

  playerHistoryActive = false;
}

function handlePlayerPopState() {
  if (ignoreNextPopState) {
    ignoreNextPopState = false;
    return;
  }

  if (dom.player.hidden) {
    playerHistoryActive = false;
    return;
  }

  if (dom.channelSwitcher.classList.contains("is-open")) {
    playerHistoryActive = false;
    toggleChannelSwitcher(false);
    pushPlayerHistoryState();
    revealControls();
    return;
  }

  if (isSplitMode()) {
    playerHistoryActive = false;
    closeSecondaryPane();
    pushPlayerHistoryState();
    revealControls();
    return;
  }

  playerHistoryActive = false;
  closePlayer({ fromPopState: true });
}

async function openPlayer(embed, options = {}) {
  const embedSrc = normalizeEmbed(embed);
  const paneId = options.paneId || activePaneId;
  const paneState = getPaneState(paneId);
  const paneStage = getPaneStage(paneId);
  const wasHidden = dom.player.hidden;
  const wasSwitcherOpen = dom.channelSwitcher.classList.contains("is-open");

  if (!embedSrc) {
    return;
  }

  rememberPlayerReturnFocus();

  if (paneId === PLAYER_PANES.PRIMARY && !options.keepSplit) {
    closeSecondaryPane({ silent: true });
  }

  cancelPaneAttempt(paneId);
  if (!options.automaticFailover) {
    paneState.attemptedSourceKeys.clear();
  }
  const frameTitle = cleanText(options.title || extractIframeTitle(embed) || "Transmisión en vivo");
  if (!options.sourceKey) {
    const directItem = {
      sourceName: frameTitle,
      sourceUrl: embedSrc,
      sourceKey: embedSrc,
      name: frameTitle,
      language: "",
      quality: "",
      type: "Web",
    };
    paneState.item = directItem;
    paneState.match = null;
    paneState.playlist = [directItem];
    paneState.playlistTitle = "Transmisión actual";
  }
  paneState.sourceKey = options.sourceKey || embedSrc;
  paneState.currentEmbed = embedSrc;
  paneState.currentTitle = frameTitle;
  const generation = ++paneState.attemptGeneration;
  const sceneContext = getPlayerSignalContext(paneId);

  if (wasHidden) {
    playSceneTransition("En vivo", {
      detail: sceneContext.title,
      variant: "live",
    });
  }

  const isHls = paneState.item?.playbackType === "hls";
  const media = isHls ? createElement("video", "") : createEmbedFrame(embedSrc, frameTitle, { deferSrc: true });
  media.classList.add("player-frame");
  if (isHls) {
    media.controls = true;
    media.playsInline = true;
    media.crossOrigin = "anonymous";
    media.setAttribute("aria-label", frameTitle);
    media.addEventListener("timeupdate", () => {
      if (media.currentTime > 0 && generation === paneState.attemptGeneration && !checkedPlayback.has(paneState.sourceKey)) {
        checkedPlayback.set(paneState.sourceKey, paneState.item.type);
        if (checkedPlayback.size > 300) checkedPlayback.delete(checkedPlayback.keys().next().value);
        renderProviderStatus();
      }
    });
  } else prepareEmbeds(media);
  const posterMatch = paneState.match;
  const posterUrl = firstImageUrl(posterMatch?.matchThumb, posterMatch?.eventLogo, posterMatch?.leagueBadge);
  const iosHint = !isHls && isIosDevice() ? createIosPlaybackHint() : null;
  const signalOverlay = createPlayerSignalOverlay(paneId);

  media.addEventListener(isHls ? "loadeddata" : "load", () => {
    if (generation !== paneState.attemptGeneration) return;
    window.clearTimeout(paneState.attemptTimer);
    paneState.attemptTimer = 0;
    paneState.attemptedSourceKeys.clear();
    setPlayerSignalState(paneId, "ready", sceneContext.title, isHls ? "Video listo" : "Reproductor abierto");
    media.classList.add("is-ready");
    if (iosHint) iosHint.classList.add("is-ready");
    window.setTimeout(() => {
      if (generation === paneState.attemptGeneration) signalOverlay.classList.add("is-hidden");
    }, PLAYER_REVEAL_DELAY);
  }, { once: true });
  media.addEventListener("error", () => handlePlayerSourceFailure(paneId, generation,
    isHls ? "No se pudo cargar el video HLS" : "La fuente rechazó la conexión"), { once: true });

  paneStage.style.backgroundImage = posterUrl ? `url("${posterUrl}")` : "";
  if (!isHls) media.src = embedSrc;
  paneStage.replaceChildren(...[media, signalOverlay, iosHint].filter(Boolean));
  paneState.attemptTimer = window.setTimeout(
    () => handlePlayerSourceFailure(paneId, generation),
    PLAYER_SOURCE_TIMEOUT
  );
  if (posterMatch) {
    applyEventPalette(paneStage, posterMatch);
  }

  if (paneId === PLAYER_PANES.SECONDARY) {
    dom.secondaryPlayerPane.hidden = false;
  }

  setActivePane(paneId, { silent: true });
  syncSplitMode();
  updateActiveChannel(embedSrc, paneState.sourceKey, paneId);
  toggleChannelSwitcher(false);
  dom.setupPanel.hidden = true;
  dom.player.hidden = false;

  if (isTvMode()) {
    tvOverlayLocked = true;
  }

  syncTvOverlay();
  if (isHls) startHlsPlayback(media, embedSrc, paneId, generation);
  if (wasHidden) {
    pushPlayerHistoryState();
  }

  if (!options.keepFullscreen && (isTvMode() || options.forceFullscreen)) {
    await enterFullscreen();
  }

  if (isTvMode()) {
    focusTvOverlay();
  } else if (wasHidden || wasSwitcherOpen) {
    window.setTimeout(() => dom.closeButton.focus({ preventScroll: true }), 0);
  }

  revealControls();
}

function loadHlsLibrary() {
  if (!hlsLibrary) {
    hlsLibrary = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "/assets/vendor/hls.light.min.js";
      script.onload = () => resolve(window.Hls);
      script.onerror = () => {
        script.remove();
        reject(new Error("hls_library_unavailable"));
      };
      document.head.append(script);
    }).catch((error) => {
      hlsLibrary = null;
      throw error;
    });
  }
  return hlsLibrary;
}

async function startHlsPlayback(video, url, paneId, generation) {
  const paneState = getPaneState(paneId);
  let hls;
  paneState.disposeMedia = () => {
    hls?.destroy();
    video.pause();
    video.removeAttribute("src");
    video.load();
  };
  try {
    if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = url;
    } else {
      const Hls = await loadHlsLibrary();
      if (generation !== paneState.attemptGeneration) return;
      if (!Hls?.isSupported()) {
        handlePlayerSourceFailure(paneId, generation, "Este dispositivo no puede reproducir HLS");
        return;
      }
      hls = new Hls();
      hls.on(Hls.Events.ERROR, (_event, error) => {
        if (!error.fatal) return;
        hls.stopLoad();
        handlePlayerSourceFailure(paneId, generation, "No se pudo cargar la señal HLS");
      });
      hls.loadSource(url);
      hls.attachMedia(video);
    }
    video.play().catch(() => { /* Los controles nativos permiten iniciar el video. */ });
  } catch {
    handlePlayerSourceFailure(paneId, generation, "No se pudo iniciar el reproductor HLS");
  }
}

function openItem(item, options = {}) {
  if (!sourceIsCurrent(item)) {
    showChannelToast({ ...item, sourceName: "La señal ha caducado" });
    loadProviderRegistry({ forceRefresh: true });
    loadFutbolLibreMetadata({ forceRefresh: true });
    return;
  }
  const paneId = options.paneId || channelSwitcherTargetPaneId || activePaneId;
  const paneState = getPaneState(paneId);
  const hasMatchOption = Object.prototype.hasOwnProperty.call(options, "match");
  const keepSplit = options.keepSplit ?? isSplitMode();

  if (Array.isArray(options.playlist)) {
    paneState.playlist = dedupeSourceItems(options.playlist);
    paneState.playlistTitle = options.playlistTitle || paneState.playlistTitle || "Canales disponibles";
  } else if (!options.keepPlaylist) {
    paneState.playlist = dedupeSourceItems(getPlayableItems());
    paneState.playlistTitle = options.playlistTitle || "Biblioteca en vivo";
  }

  if (hasMatchOption) {
    paneState.match = options.match || null;
  } else if (!options.keepPlaylist) {
    paneState.match = null;
  }

  paneState.item = item;
  renderChannelSwitcher();

  const embed = item.playbackType === "hls" ? item.sourceUrl : buildIframe(item.sourceUrl, `${item.sourceName} - ${item.name || "Player"}`);
  dom.input.value = embed;
  openPlayer(embed, { ...options, paneId, keepSplit, sourceKey: getItemKey(item), title: `${item.sourceName} - ${item.name || "Player"}` });

  if (!options.silentToast && (options.announce || !dom.player.hidden)) {
    showChannelToast(item, paneId);
  }
}

function openSplitEvents(primaryEvent, secondaryEvent) {
  const primaryServers = primaryEvent.serverItems || getEventServerItems(primaryEvent);
  const secondaryServers = secondaryEvent.serverItems || getEventServerItems(secondaryEvent);

  if (!primaryServers.length || !secondaryServers.length) {
    return;
  }

  openSplitItems(primaryServers[0], secondaryServers[0], {
    primaryPlaylist: primaryServers,
    primaryPlaylistTitle: `Servidores de ${primaryEvent.title}`,
    primaryMatch: primaryEvent,
    secondaryPlaylist: secondaryServers,
    secondaryPlaylistTitle: `Servidores de ${secondaryEvent.title}`,
    secondaryMatch: secondaryEvent,
  });
}

function openSplitItems(primaryItem, secondaryItem, options = {}) {
  const wasHidden = dom.player.hidden;

  openItem(primaryItem, {
    paneId: PLAYER_PANES.PRIMARY,
    playlist: options.primaryPlaylist || [primaryItem],
    playlistTitle: options.primaryPlaylistTitle || "Ventana 1",
    match: options.primaryMatch || null,
    keepSplit: true,
    keepFullscreen: !wasHidden,
    silentToast: true,
  });

  openItem(secondaryItem, {
    paneId: PLAYER_PANES.SECONDARY,
    playlist: options.secondaryPlaylist || [secondaryItem],
    playlistTitle: options.secondaryPlaylistTitle || "Ventana 2",
    match: options.secondaryMatch || null,
    keepSplit: true,
    keepFullscreen: true,
    silentToast: true,
  });

  setActivePane(PLAYER_PANES.PRIMARY, { silent: true });
  showChannelToast({
    sourceName: "Vista doble activa",
    name: "Dos eventos al mismo tiempo",
    language: getPaneState(PLAYER_PANES.PRIMARY).item?.name || "Ventana 1",
    quality: getPaneState(PLAYER_PANES.SECONDARY).item?.name || "Ventana 2",
    sourceUrl: getCurrentSource(PLAYER_PANES.PRIMARY),
  }, PLAYER_PANES.PRIMARY);
}

async function closePlayer(options = {}) {
  const fullscreenElement = document.fullscreenElement || document.webkitFullscreenElement;
  const exitFullscreen = document.exitFullscreen || document.webkitExitFullscreen;

  if (fullscreenElement && exitFullscreen) {
    try {
      await exitFullscreen.call(document);
    } catch (error) {
      // Continue closing the player even if the browser rejects fullscreen exit.
    }
  }

  playSceneTransition(AGENDA_VIEWS[selectedAgendaView]?.label || "Inicio", {
    detail: "Volviendo a la agenda",
    variant: selectedAgendaView,
  });
  cancelPaneAttempt(PLAYER_PANES.PRIMARY);
  cancelPaneAttempt(PLAYER_PANES.SECONDARY);
  togglePlayerOptions(false);
  toggleChannelSwitcher(false);
  dom.player.hidden = true;
  dom.setupPanel.hidden = false;
  renderAgenda();
  dom.playerStage.replaceChildren();
  dom.secondaryPlayerStage.replaceChildren();
  delete dom.primaryPlayerPane.dataset.playerState;
  delete dom.secondaryPlayerPane.dataset.playerState;
  dom.primaryPlayerPane.removeAttribute("aria-busy");
  dom.secondaryPlayerPane.removeAttribute("aria-busy");
  dom.playerStage.style.backgroundImage = "";
  dom.secondaryPlayerStage.style.backgroundImage = "";
  dom.secondaryPlayerPane.hidden = true;
  dom.player.classList.remove("is-idle", "is-fullscreen", "is-ios-expanded");
  syncFullscreenButton();
  dom.channelToast.classList.remove("is-visible");
  playerPaneStates[PLAYER_PANES.PRIMARY] = createPaneState();
  playerPaneStates[PLAYER_PANES.SECONDARY] = createPaneState();
  activePaneId = PLAYER_PANES.PRIMARY;
  channelSwitcherTargetPaneId = "";
  syncSplitMode();
  renderChannelSwitcher();
  syncTvOverlay();
  window.clearTimeout(toastHideTimer);
  syncPlayerHistoryAfterClose(options);
  restorePlayerReturnFocus();
}

async function handleBackNavigation() {
  if (dom.player.hidden) {
    if (detailEvent) closeEventDetail();
    return;
  }
  if (!dom.playerOptions.hidden) {
    togglePlayerOptions(false, { focus: true });
    return;
  }

  if (dom.channelSwitcher.classList.contains("is-open")) {
    toggleChannelSwitcher(false);
    revealControls();
    return;
  }

  if (isSplitMode()) {
    closeSecondaryPane();
    revealControls();
    return;
  }

  await closePlayer();
}

function isTypingTarget(element) {
  if (!element) {
    return false;
  }

  const tagName = element.tagName?.toLowerCase();
  return element.isContentEditable || ["input", "textarea", "select"].includes(tagName);
}

function isElementVisible(element) {
  if (!element || element.disabled || element.getAttribute("aria-hidden") === "true") {
    return false;
  }

  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function getElementCenter(element) {
  const rect = element.getBoundingClientRect();
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
  };
}

function focusElement(element) {
  if (!element) {
    return;
  }

  element.focus({ preventScroll: false });
  element.scrollIntoView({ block: "nearest", inline: "nearest" });
}

function rangesOverlap(startA, endA, startB, endB) {
  return Math.max(startA, startB) <= Math.min(endA, endB);
}

function findSpatialTarget(elements, current, direction) {
  if (!current || !elements.includes(current)) {
    return elements[0] || null;
  }

  const currentRect = current.getBoundingClientRect();
  const currentCenter = getElementCenter(current);
  const candidates = elements
    .filter((element) => element !== current)
    .map((element) => {
      const rect = element.getBoundingClientRect();
      const center = getElementCenter(element);
      const dx = center.x - currentCenter.x;
      const dy = center.y - currentCenter.y;
      const primary = direction === "right" ? dx
        : direction === "left" ? -dx
          : direction === "down" ? dy
            : -dy;
      const secondary = direction === "right" || direction === "left" ? Math.abs(dy) : Math.abs(dx);
      const aligned = direction === "right" || direction === "left"
        ? rangesOverlap(currentRect.top, currentRect.bottom, rect.top, rect.bottom)
        : rangesOverlap(currentRect.left, currentRect.right, rect.left, rect.right);
      const score = (aligned ? 0 : 10000) + primary + secondary * (aligned ? 0.25 : 2.5);

      return { element, primary, secondary, aligned, score };
    })
    .filter((candidate) => candidate.primary > 4)
    .sort((a, b) => a.score - b.score);

  return candidates[0]?.element || null;
}

function moveSpatialFocus(elements, direction) {
  const visibleElements = elements.filter(isElementVisible);

  if (!visibleElements.length) {
    return;
  }

  const target = findSpatialTarget(visibleElements, document.activeElement, direction);

  if (target) {
    focusElement(target);
  }
}

function clickFocusedButton() {
  const target = document.activeElement;

  if (target && typeof target.click === "function" && !target.disabled) {
    target.click();
    return true;
  }

  return false;
}

function moveSwitcherFocus(direction) {
  const buttons = Array.from(dom.channelSwitcher.querySelectorAll("button"));

  if (!buttons.length) {
    return;
  }

  moveSpatialFocus(buttons, direction);
}

function getTvHomeFocusables() {
  return Array.from(new Set(Array.from(document.querySelectorAll([
    ".mundial-nav button",
    ".billboard button",
    "#agendaPanel button",
    "#agendaPanel select",
    ".mundial-provider-status summary",
    ".mundial-section button",
    ".mundial-section input",
    "#analysisMatches summary",
    "#analysisPanel a[href]",
    ".custom-embed summary",
  ].join(","))))).filter(isElementVisible);
}

function focusTvHomeFirst() {
  if (!isTvMode() || !dom.player.hidden || tvHomeFocusInitialized) {
    return;
  }

  window.setTimeout(() => {
    const target = (homeView === "analisis" ? dom.analysisTitle : document.querySelector(".bb-play"))
      || document.querySelector(".mundial-nav [aria-current]")
      || dom.agendaRows.querySelector(".agenda-row-watch:not(:disabled)")
      || dom.presetGroups.querySelector("button");

    if (target) {
      tvHomeFocusInitialized = true;
      target.focus({ preventScroll: false });
      target.scrollIntoView({ block: "center", inline: "nearest" });
    }
  }, 0);
}

function moveTvHomeFocus(direction) {
  const focusables = getTvHomeFocusables();

  if (!focusables.length) {
    return;
  }

  moveSpatialFocus(focusables, direction);
}

function handleHomeRemoteAction(event, action) {
  if (detailEvent) {
    if (action === "back") {
      event.preventDefault();
      closeEventDetail();
      return true;
    }
    if (isTvMode() && ["up", "down", "left", "right"].includes(action)) {
      event.preventDefault();
      moveSpatialFocus(getEventDetailControls(), action);
      return true;
    }
    if (isTvMode() && action === "ok") {
      event.preventDefault();
      clickFocusedButton();
      return true;
    }
    return false;
  }
  if (agendaTvPicker) {
    if (action === "back") {
      event.preventDefault();
      closeAgendaTvPicker(true);
      return true;
    }
    if (agendaTvPicker.panel.contains(event.target) && ["up", "down"].includes(action)) {
      event.preventDefault();
      moveSpatialFocus(Array.from(agendaTvPicker.panel.children), action);
      return true;
    }
    if (agendaTvPicker.panel.contains(event.target) && ["left", "right"].includes(action)) {
      event.preventDefault();
      closeAgendaTvPicker(true);
      moveTvHomeFocus(action);
      return true;
    }
  }
  if (!isTvMode()) {
    return false;
  }

  if (["up", "down", "left", "right"].includes(action)) {
    event.preventDefault();
    moveTvHomeFocus(action);
    return true;
  }

  if (action === "ok") {
    event.preventDefault();

    if (!clickFocusedButton()) {
      focusTvHomeFirst();
    }

    return true;
  }

  if (action === "menu") {
    event.preventDefault();
    focusTvHomeFirst();
    return true;
  }

  return false;
}

function handleSwitcherRemoteAction(event, action) {
  if (!["up", "down", "left", "right", "ok", "back", "menu"].includes(action)) {
    return false;
  }

  event.preventDefault();

  if (["up", "down", "left", "right"].includes(action)) {
    moveSwitcherFocus(action);
    return true;
  }

  if (action === "ok") {
    clickFocusedButton();
    return true;
  }

  toggleChannelSwitcher(false);
  revealControls();
  return true;
}

function handlePlayerRemoteAction(event, action) {
  if (!action) {
    return false;
  }

  if (dom.channelSwitcher.classList.contains("is-open") && handleSwitcherRemoteAction(event, action)) {
    return true;
  }

  if (action === "back") {
    event.preventDefault();
    handleBackNavigation();
    return true;
  }

  if (action === "menu") {
    event.preventDefault();
    toggleChannelSwitcher(undefined, { focus: true, paneId: activePaneId });
    revealControls();
    return true;
  }

  if (isTvMode() && dom.player.classList.contains("is-idle")
      && ["up", "down", "left", "right", "ok"].includes(action)) {
    event.preventDefault();
    focusPlayerToolbar();
    return true;
  }

  if (isTvMode() && (dom.playerToolbar.contains(document.activeElement) || document.activeElement === dom.closeButton)) {
    if (action === "ok") {
      event.preventDefault();
      clickFocusedButton();
      revealControls();
      return true;
    }
    if (["up", "down", "left", "right"].includes(action)) {
      event.preventDefault();
      const controls = Array.from(dom.playerToolbar.querySelectorAll("button")).filter(isElementVisible);
      moveSpatialFocus(controls, action);
      revealControls();
      return true;
    }
  }

  if (action === "ok" && isTvMode()) {
    event.preventDefault();
    toggleChannelSwitcher(true, { focus: true, paneId: activePaneId });
    revealControls();
    return true;
  }

  if (["up", "down"].includes(action) && isTvMode()) {
    event.preventDefault();

    if (isSplitMode()) {
      setActivePane(activePaneId === PLAYER_PANES.PRIMARY ? PLAYER_PANES.SECONDARY : PLAYER_PANES.PRIMARY);
    } else {
      toggleChannelSwitcher(true, { focus: true, paneId: activePaneId });
    }

    revealControls();
    return true;
  }

  if (["right", "next", "channelUp"].includes(action)) {
    event.preventDefault();

    if (canRunSourceNavigation(event)) {
      openItemByOffset(1, dom.channelSwitcher.classList.contains("is-open") ? getSwitcherPaneId() : activePaneId);
    }

    revealControls();
    return true;
  }

  if (["left", "previous", "channelDown"].includes(action)) {
    event.preventDefault();

    if (canRunSourceNavigation(event)) {
      openItemByOffset(-1, dom.channelSwitcher.classList.contains("is-open") ? getSwitcherPaneId() : activePaneId);
    }

    revealControls();
    return true;
  }

  return false;
}

function handleRemoteAction(event, action) {
  if (!action) {
    return false;
  }

  activateTvModeFromRemote(event, action);

  if (dom.player.hidden) {
    return handleHomeRemoteAction(event, action);
  }

  return handlePlayerRemoteAction(event, action);
}

function isDataStale(lastLoadedAt, maxAge) {
  return !lastLoadedAt || Date.now() - lastLoadedAt >= maxAge;
}

function startAutoRefresh() {
  window.clearInterval(streamxRefreshTimer);
  window.clearInterval(futbolLibreRefreshTimer);
  window.clearInterval(channelsRefreshTimer);
  window.clearInterval(countdownRefreshTimer);

  streamxRefreshTimer = window.setInterval(() => {
    if (!document.hidden) {
      loadStreamxSchedule();
    }
  }, STREAMX_REFRESH_INTERVAL);

  futbolLibreRefreshTimer = window.setInterval(() => {
    if (!document.hidden) {
      loadFutbolLibreMetadata();
      loadProviderRegistry();
      loadSportsInformation();
      if (homeView === "analisis") loadAnalysisCatalog();
    }
  }, FUTBOL_LIBRE_REFRESH_INTERVAL);

  channelsRefreshTimer = window.setInterval(() => {
    if (!document.hidden) {
      loadStreamxChannels();
    }
  }, CHANNELS_REFRESH_INTERVAL);

  countdownRefreshTimer = window.setInterval(updateCountdownLabels, 30000);

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      if (isDataStale(lastStreamxLoadedAt, STREAMX_REFRESH_INTERVAL)) {
        loadStreamxSchedule();
      }

      loadFutbolLibreMetadata();
      loadProviderRegistry();
      loadSportsInformation();
      if (homeView === "analisis") loadAnalysisCatalog();
      if (isDataStale(lastChannelsLoadedAt, CHANNELS_REFRESH_INTERVAL)) {
        loadStreamxChannels();
      }
    }
  });
}


function showHomeView(view, { focus = true, scroll = true, analysisEventId } = {}) {
  closeAgendaTvPicker();
  if (detailEvent) closeEventDetail();
  const previousView = homeView;
  homeView = view;
  dom.setupPanel.dataset.homeView = view;
  dom.billboard.hidden = view !== "inicio";
  dom.agendaPanel.hidden = !["inicio", "agenda"].includes(view);
  dom.channelsPanel.hidden = !["inicio", "canales"].includes(view);
  dom.favoritesPanel.hidden = view !== "favoritos";
  dom.analysisPanel.hidden = view !== "analisis";
  dom.searchPanel.hidden = view !== "buscar";
  dom.form.hidden = view !== "canales";

  dom.setupPanel.querySelectorAll(".mundial-nav [data-home-link]:not(.mundial-wordmark)").forEach((button) => {
    if (button.dataset.homeLink === view) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  if (view === "favoritos") renderSavedEvents();
  const selectedAnalysis = view === "analisis" ? renderMatchAnalysis(buildAgendaEvents(), analysisEventId) : null;
  if (view === "analisis") loadAnalysisCatalog();
  if (view === "buscar") renderGlobalSearch();
  if (["agenda", "inicio"].includes(view) && previousView !== view) renderAgenda();
  if (scroll) window.scrollTo(0, 0);

  if (focus) {
    const target = {
      inicio: dom.billboard.querySelector(".bb-play, .billboard-fallback:not([hidden]) button"),
      agenda: dom.pageTitle,
      canales: dom.channelsTitle,
      favoritos: dom.favoritesTitle,
      analisis: selectedAnalysis || dom.analysisTitle,
      buscar: dom.globalSearch,
    }[view];
    target?.focus({ preventScroll: true });
    selectedAnalysis?.scrollIntoView({ block: "nearest" });
  }
}

function openLiveChannel(item, catalogSources) {
  const library = getPlayableItems();
  const channelKey = getChannelIdentity(item.name, item.region);
  const sources = catalogSources || dedupeSourceItems(library.filter((source) =>
    channelKey && getChannelIdentity(source.name, source.region) === channelKey));
  const hasAlternatives = sources.length > 1;
  openItem(item, {
    playlist: hasAlternatives ? sources : library,
    playlistTitle: hasAlternatives ? "Señales de " + item.name : "Canales 24/7",
  });
}

function createCatalogTile(item) {
  const playable = Boolean(item.sourceUrl);
  const tile = createElement(playable ? "button" : "article", "mundial-channel" + (playable ? "" : " is-informational"));
  if (playable) {
    tile.type = "button";
    tile.dataset.sourceKey = getItemKey(item);
    tile.dataset.tvFocusKey = "channel:" + tile.dataset.sourceKey;
  }

  const logo = firstImageUrl(item.logo);
  const art = createElement("span", "mundial-channel-art");
  const fallback = createElement("span", "mundial-channel-placeholder");
  fallback.append(svgIcon("M3 5h18v12H3z", "M8 21h8m-4-4v4"));
  art.append(fallback);
  if (logo) {
    const image = makeLeagueBadge(logo, "mundial-channel-logo");
    image.addEventListener("load", () => { fallback.hidden = true; }, { once: true });
    art.append(image);
  }
  if (playable) {
    const play = createElement("span", "mundial-channel-play");
    play.append(createPlayIcon());
    art.append(play);
    tile.addEventListener("click", () => openLiveChannel(item, item.sources));
  }
  const name = item.sources?.length > 1 ? item.name : item.sourceName || item.name;
  tile.append(art, createElement("span", "mundial-channel-name", name));
  if (item.region && !normalizeText(name).includes(normalizeText(item.region))) {
    tile.append(createElement("span", "mundial-provider-note", item.region));
  }
  const providers = createElement("span", "mundial-provider-badges");
  const providerNames = item.providers || [...new Set((item.sources || []).map((source) => source.type).filter(Boolean))];
  providers.append(...providerNames.map((provider) => {
    const badge = createProviderBadge(provider);
    badge.title = item.sources?.some((source) => source.type === provider) ? "Señal de " + provider : "Catálogo de " + provider;
    return badge;
  }));
  if (!playable) {
    const announced = item.announcements?.map(({ announcement }) => announcement);
    const label = announced?.includes("active") ? "Anunciado activo"
      : announced?.includes("inactive") ? "Anunciado inactivo" : "Solo información";
    providers.append(createElement("span", "mundial-provider-note", label));
  }
  else if (item.sources?.length > 1) {
    providers.append(createElement("span", "mundial-provider-note", item.sources.length + " señales"));
  }
  if (providers.childElementCount) tile.append(providers);
  return tile;
}

function createSearchEventResult(event, includeArtwork) {
  const result = createElement("button", "mundial-search-event");
  result.type = "button";
  result.dataset.tvFocusKey = "search-event:" + event.id;
  const title = getEventDisplayCopy(event).title;
  result.setAttribute("aria-label", title);
  const visual = createElement("span", "mundial-search-event-art");
  const poster = includeArtwork && firstImageUrl(event.matchThumb, event.image, event.background);
  if (poster) {
    const image = makeLeagueBadge(poster, "mundial-search-poster");
    if (image) visual.append(image);
  }
  if (event.hasTeams) {
    visual.append(createEventVisualMark(event.homeLogo, event.homeBadge, event.sportKey, "is-home"),
      createEventVisualMark(event.awayLogo, event.awayBadge, event.sportKey, "is-away"));
  } else visual.append(createSportIcon(getAgendaSportIcon(getAgendaSportKey(event))));
  result.classList.toggle("has-artwork", Boolean(poster));
  const copy = createElement("span", "mundial-search-copy");
  copy.append(createElement("strong", "", title), createElement("small", "", cleanText(event.leagueName || event.sportName)));
  copy.append(createAgendaProviders(event));
  const status = event.statusInfo;
  const aside = createElement("span", "mundial-search-summary");
  aside.append(createElement("span", status.key === "live" ? "is-live" : "",
    ["upcoming", "scheduled"].includes(status.key) && !["APLAZADO", "SUSPENDIDO"].includes(status.label)
      ? formatAgendaClock(event) : status.label));
  const [home, away] = getAgendaScorePair(event);
  if (home !== "-" && away !== "-") aside.append(createElement("strong", "", home + " – " + away));
  else if (status.key === "live") aside.append(createElement("small", "", "Sin marcador"));
  result.append(visual, copy, aside);
  result.addEventListener("click", () => openEventDetail(event, { trigger: result }));
  return result;
}

function createSearchChannelResult(item) {
  const tile = createCatalogTile(item);
  tile.classList.add("mundial-search-channel");
  tile.classList.toggle("is-dark-emblem", getChannelIdentity(item.name) === "dazn laliga");
  if (tile instanceof HTMLButtonElement) tile.append(svgIcon("m9 5 7 7-7 7"));
  return tile;
}

function createEventTile(event) {
  const tile = createElement("button", "mundial-event-tile");
  tile.type = "button";
  tile.dataset.tvFocusKey = "tile:" + getFavoriteEventKey(event);

  const art = createElement("span", "mundial-event-art");
  const poster = firstImageUrl(event.matchThumb, event.image, event.background);
  if (poster) art.append(makeLeagueBadge(poster, "mundial-event-poster"));
  if (event.hasTeams) {
    const emblems = createElement("span", "mundial-event-emblems" + (poster ? " has-poster" : ""));
    for (const [logo, badge] of [[event.homeLogo, event.homeBadge], [event.awayLogo, event.awayBadge]]) {
      const slot = createElement("span");
      appendTeamArtwork(slot, logo, badge, event.sportKey);
      emblems.append(slot);
    }
    art.append(emblems);
  }

  const state = event.statusInfo || getAgendaStatus(event);
  if (state.key === "live") art.append(createElement("span", "mundial-live-label", "En vivo"));
  const caption = createElement("span", "mundial-event-caption");
  caption.append(createElement("strong", "", getEventDisplayCopy(event).title));
  caption.append(createElement("span", "", state.key === "upcoming"
    ? getEventTimingText(event, state)
    : cleanText(event.leagueName || event.sportName)));
  if (event.providers?.length) {
    const providers = createElement("span", "mundial-provider-badges");
    providers.append(...event.providers.map(createProviderBadge));
    caption.append(providers);
  }
  tile.append(art, caption);
  tile.addEventListener("click", () => openEventDetail(event, { trigger: tile }));
  return tile;
}

function createSaveButton(event, compact = false) {
  const saved = isFavoriteEvent(event);
  const button = createElement("button", compact ? "mundial-saved-toggle" : "mundial-secondary");
  button.type = "button";
  button.dataset.tvFocusKey = "save:" + getFavoriteEventKey(event);
  button.setAttribute("aria-pressed", String(saved));
  button.setAttribute("aria-label", saved ? "Quitar de favoritos" : "Guardar en favoritos");
  button.append(svgIcon("m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2-4.5-4.4 6.2-.9Z"));
  if (!compact) button.append(createElement("span", "", saved ? "Guardado" : "Guardar"));
  button.addEventListener("click", () => {
    toggleFavoriteEvent(event);
    if (!compact) {
      const next = createSaveButton(event);
      button.replaceWith(next);
      next.focus({ preventScroll: true });
    } else if (!button.isConnected && homeView === "favoritos") {
      (dom.savedEvents.querySelector("button") || dom.favoritesTitle).focus({ preventScroll: true });
    }
  });
  return button;
}

function renderSavedEvents(events = buildAgendaEvents()) {
  const saved = events.filter((event) => isFavoriteEvent(event));
  const activeKey = document.activeElement?.dataset?.tvFocusKey;
  dom.savedEvents.replaceChildren();
  saved.forEach((event) => {
    const card = createElement("article", "mundial-saved");
    card.append(createEventTile(event), createSaveButton(event, true));
    dom.savedEvents.append(card);
  });
  if (!saved.length) {
    const empty = createElement("div", "mundial-empty");
    empty.append(createElement("p", "", "Guarda un evento para encontrarlo aquí."));
    const browse = createElement("button", "mundial-secondary", "Ver agenda");
    browse.type = "button";
    browse.dataset.homeLink = "agenda";
    empty.append(browse);
    dom.savedEvents.append(empty);
  }
  Array.from(dom.savedEvents.querySelectorAll("[data-tv-focus-key]"))
    .find((button) => button.dataset.tvFocusKey === activeKey)?.focus({ preventScroll: true });
}

function renderGlobalSearch(events = buildAgendaEvents()) {
  const term = normalizeText(dom.globalSearch.value.trim());
  const active = dom.searchResults.contains(document.activeElement) ? document.activeElement.dataset.tvFocusKey : "";
  dom.clearGlobalSearch.hidden = !dom.globalSearch.value;
  dom.searchResults.replaceChildren();
  if (!term) return;

  const words = term.split(/\s+/).filter(Boolean);
  const matches = events.filter((event) => {
    const searchText = normalizeText([event.title, event.homeTeam, event.awayTeam, event.leagueName, event.sportName,
      ...(event.sports?.participants || []).map((person) => person.name)].join(" "));
    return words.every((word) => searchText.includes(word));
  });
  const channels = getCatalogItems().filter((item) => words.every((word) => itemMatchesSearch(item, word)));
  for (const [title, results, render] of [
    ["Eventos", matches, (event, index) => createSearchEventResult(event, index === 0)],
    ["Canales", channels, createSearchChannelResult],
  ]) {
    const group = createElement("section", "mundial-search-group");
    group.append(createElement("h3", "", title));
    if (results.length) results.forEach((item, index) => group.append(render(item, index)));
    else group.append(createElement("p", "mundial-empty", "No encontramos " + title.toLowerCase() + "."));
    dom.searchResults.append(group);
  }
  if (active) Array.from(dom.searchResults.querySelectorAll("[data-tv-focus-key]"))
    .find((button) => button.dataset.tvFocusKey === active)?.focus({ preventScroll: true });
}

function playEventSignal(event, signal) {
  const current = mergeProviderEvents().find((item) => item.id === event.id || item.alternateIds?.includes(event.id));
  const playlist = current ? getEventServerItems(current) : event.serverItems || getEventServerItems(event);
  const source = playlist.find((item) => item.sourceUrl === signal.sourceUrl)
    || playlist.find((item) => item.sourceKey === signal.sourceKey) || playlist[0];
  if (!source) return;
  if (detailEvent) closeEventDetail();
  openItem(source, { playlist, playlistTitle: "Señales de " + event.title, match: event });
}

const FOOTBALL_STAT_LABELS = {
  shots: "Remates", shots_on_target: "Al arco", fouls: "Faltas", total_passes: "Pases",
  pass_accuracy: "Precisión de pase", saves: "Atajadas", yellow_cards: "Amarillas",
};
const matchAnalysisDateFormat = new Intl.DateTimeFormat("es-PE", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
const analysisKickoffDate = new Intl.DateTimeFormat("es-PE", { timeZone: PERU_TIME_ZONE, weekday: "short", day: "numeric", month: "short" });
const MATCH_FORM = { W: ["G", "Victoria"], D: ["E", "Empate"], L: ["P", "Derrota"] };
const FORECAST_SOURCES = { gambeta: "Gambeta AI", zcode: "ZCode" };
const expectedGoalsFormat = new Intl.NumberFormat("es-PE", { maximumFractionDigits: 2 });

function hasMatchAnalysis(event) {
  const analysis = event.sports?.analysis;
  return event.hasTeams && analysis?.provider === "sportapi"
    && Boolean(analysis.stats?.length || analysis.history?.length || analysis.form?.some((matches) => matches?.length));
}

function normalizeAnalysisCatalogEvent(row) {
  if (typeof row?.id !== "string" || !row.id || !Array.isArray(row.participants) || row.participants.length !== 2) return [];
  const parsedDate = new Date(row.startsAt || "");
  const [homeTeam, awayTeam] = row.participants.map((participant) => cleanText(participant?.name));
  if (!homeTeam || !awayTeam || !Number.isFinite(parsedDate.getTime())) return [];
  const provider = row.provider || "sportapi";
  const event = { id: "analysis:" + (provider === "sportapi" ? "sportapi:" : "") + row.id,
    externalId: row.id, analysisProvider: provider, forecasts: Array.isArray(row.forecasts) ? row.forecasts : [],
    homeTeam, awayTeam, hasTeams: true, parsedDate, title: `${homeTeam} vs ${awayTeam}`,
    sportKey: row.sport || "soccer", leagueName: cleanText(row.league), metadataOnly: true,
    sports: { status: row.status, clock: row.clock, stale: row.stale, participants: row.participants, analysis: row.analysis } };
  event.statusInfo = row.status ? getAgendaStatus(event)
    : parsedDate.getTime() > Date.now() ? { key: "upcoming", label: "PROGRAMADO" }
      : { key: "scheduled", label: "ESTADO POR CONFIRMAR" };
  return [event];
}

function appendMatchForecasts(details, event) {
  for (const estimate of event.forecasts || []) {
    const source = FORECAST_SOURCES[estimate.provider];
    if (!source) continue;
    const metrics = createElement("dl", "match-forecast-metrics");
    const append = (name, value) => metrics.append(createElement("dt", "", name), createElement("dd", "", value));
    if (estimate.win?.length === 2) {
      append(event.homeTeam, estimate.win[0] + "%");
      if (Number.isFinite(estimate.draw)) append("Empate", estimate.draw + "%");
      append(event.awayTeam, estimate.win[1] + "%");
    }
    if (estimate.projected?.length === 2) {
      append("Marcador estimado", estimate.projected.join(" – "));
    }
    if (estimate.xg?.length === 2) {
      append("Goles esperados por equipo", estimate.xg.map((value) => expectedGoalsFormat.format(value)).join(" – "));
    } else if (Number.isFinite(estimate.totalXg)) {
      append("Goles esperados en total", expectedGoalsFormat.format(estimate.totalXg));
    }
    if (metrics.childElementCount) details.append(createElement("h3", "", "Estimación · " + source), metrics);
  }
}

function createEventAnalysis(event, expanded) {
  const analysis = hasMatchAnalysis(event) ? event.sports.analysis : {};
  const metrics = (analysis.stats || []).filter(({ key, values }) => Object.prototype.hasOwnProperty.call(FOOTBALL_STAT_LABELS, key)
    && values?.length === 2 && values.every(Number.isFinite));
  const history = (analysis.history || []).filter(({ date, scores }) => Number.isFinite(Date.parse(date))
    && scores?.length === 2 && scores.every(Number.isFinite));
  const form = [0, 1].map((index) => (analysis.form?.[index] || []).filter((result) => ["W", "D", "L"].includes(result)));
  const hasData = Boolean(metrics.length || history.length || form.some((matches) => matches.length));
  if (!hasData && !event.externalId && !event.sports?.externalIds?.sportapi) return null;

  const details = createElement("details", "mundial-match-analysis");
  details.dataset.eventId = event.id;
  const summary = createElement("summary");
  summary.dataset.tvFocusKey = "analysis:" + event.id;
  if (event.homeLogo || event.awayLogo) {
    const marks = createElement("span", "match-analysis-marks");
    marks.append(createEventVisualMark(event.homeLogo, event.homeBadge, event.sportKey, "is-home"),
      createEventVisualMark(event.awayLogo, event.awayBadge, event.sportKey, "is-away"));
    summary.append(marks);
  }
  const copy = createElement("span", "match-analysis-copy");
  const scores = getAgendaScorePair(event);
  const date = event.sportsDate || event.parsedDate;
  const kickoff = date ? `${analysisKickoffDate.format(date)}, ${formatPeruTime(date)}` : "";
  const sources = [...new Set((event.forecasts || []).map(({ provider }) => FORECAST_SOURCES[provider]).filter(Boolean))];
  copy.append(createElement("strong", "", getEventDisplayCopy(event).title),
    createElement("small", "", [event.leagueName, kickoff, event.statusInfo?.label, event.sports?.stale && "Último dato disponible",
      ["live", "finished"].includes(event.statusInfo?.key) && !scores.includes("-") && scores.join(" – "), ...sources].filter(Boolean).join(" · ")));
  summary.append(copy);
  details.open = expanded;
  details.append(summary);

  if (metrics.length) {
    const table = createElement("table", "match-analysis-table");
    const caption = createElement("caption", "", "Estadísticas del partido");
    const header = table.createTHead().insertRow();
    for (const label of [event.homeTeam, "Estadística", event.awayTeam]) {
      const column = createElement("th", "", label);
      column.scope = "col";
      header.append(column);
    }
    table.prepend(caption);
    const body = table.createTBody();
    for (const { key, values: [home, away] } of metrics) {
      const unit = key === "pass_accuracy" ? "%" : "";
      const label = createElement("th", "", FOOTBALL_STAT_LABELS[key]);
      label.scope = "row";
      body.insertRow().append(createElement("td", "", home + unit), label, createElement("td", "", away + unit));
    }
    details.append(table);
    if (Number.isFinite(analysis.statsAt)) {
      const message = event.sports.status === "finished" ? "Datos consultados a las " : "Última lectura a las ";
      details.append(createElement("p", "match-analysis-note", message + formatPeruTime(new Date(analysis.statsAt))));
    }
  }
  if (history.length) {
    const head = createElement("h3", "", "Enfrentamientos anteriores");
    const homeWins = history.filter(({ scores }) => scores[0] > scores[1]).length;
    const awayWins = history.filter(({ scores }) => scores[1] > scores[0]).length;
    const draws = history.length - homeWins - awayWins;
    const balance = createElement("p", "match-analysis-note",
      `${event.homeTeam} ganó ${homeWins}, ${event.awayTeam} ganó ${awayWins} y empataron ${draws}.`);
    const list = createElement("ul", "match-analysis-history");
    for (const { date, scores: [home, away] } of history) {
      const item = createElement("li");
      const day = createElement("time", "", matchAnalysisDateFormat.format(new Date(date)));
      day.dateTime = date;
      item.append(day, createElement("span", "", `${event.homeTeam} ${home} – ${away} ${event.awayTeam}`));
      list.append(item);
    }
    details.append(head, balance, list);
  }
  if (form.some((matches) => matches.length)) {
    details.append(createElement("h3", "", "Forma reciente en liga"));
    for (const [index, name] of [event.homeTeam, event.awayTeam].entries()) {
      if (!form[index].length) continue;
      const row = createElement("div", "match-analysis-form");
      const streak = createElement("ol", "", "");
      streak.setAttribute("aria-label", "Del partido más antiguo al más reciente");
      for (const match of form[index]) {
        const [code, label] = MATCH_FORM[match];
        const item = createElement("li", "is-" + match.toLowerCase());
        const visible = createElement("span", "", code);
        visible.setAttribute("aria-hidden", "true");
        item.title = label;
        item.append(visible, createElement("span", "sr-only", label));
        streak.append(item);
      }
      row.append(createElement("span", "", name), streak);
      details.append(row);
    }
  }
  if (hasData || !event.analysisProvider || event.analysisProvider === "sportapi") {
    if (!hasData && !sources.length) details.append(createElement("p", "match-analysis-note", "Estadísticas aún no disponibles para este partido."));
    const source = createElement("a", "mundial-provider-note", hasData ? "Fuente del análisis · SportAPI" : "Datos del partido · SportAPI");
    source.href = SPORTS_CREDIT_LINKS.sportapi;
    source.target = "_blank";
    source.rel = "noopener noreferrer";
    source.dataset.tvFocusKey = "analysis-credit:" + event.id;
    details.append(source);
  }
  const count = details.childElementCount;
  appendMatchForecasts(details, event);
  if (sources.length && details.childElementCount === count && !hasData) {
    details.append(createElement("p", "match-analysis-note", "Estimación disponible en el sitio del proveedor."));
  }
  return details;
}

function forecastsForAgendaEvent(event, item) {
  const same = (a, b) => MundialTeamIdentity.sameTeam({ name: a }, { name: b });
  if (same(event.homeTeam, item.homeTeam) && same(event.awayTeam, item.awayTeam)) return item.forecasts;
  if (!same(event.homeTeam, item.awayTeam) || !same(event.awayTeam, item.homeTeam)) return [];
  return item.forecasts.map((estimate) => ({ ...estimate,
    win: estimate.win && [...estimate.win].reverse(),
    projected: estimate.projected && [...estimate.projected].reverse(),
    xg: estimate.xg && [...estimate.xg].reverse(),
  }));
}

function renderMatchAnalysis(events, selectedId) {
  const panel = dom.analysisMatches;
  const openIds = new Set([...panel.querySelectorAll("details[open]")].map(({ dataset }) => dataset.eventId));
  const activeKey = panel.contains(document.activeElement) ? document.activeElement.dataset.tvFocusKey : "";
  const byId = new Map(buildResultsEvents(events).map((event) => [event.id, event]));
  for (const event of events) byId.set(event.id, event);
  const local = [...byId.values()];
  const linkedIds = new Set(local.map((event) => event.sports?.externalIds?.sportapi).filter(Boolean));
  const calendarById = new Map(analysisCatalog.map((event) => [event.externalId, event]));
  if (selectedId) dom.analysisSearch.value = "";
  const words = normalizeText(dom.analysisSearch.value).trim().split(/\s+/).filter(Boolean);
  const groups = [
    ...local.flatMap((event) => {
      const item = calendarById.get(event.sports?.externalIds?.sportapi);
      return item ? [{ ...event, forecasts: forecastsForAgendaEvent(event, item) }] : hasMatchAnalysis(event) ? [event] : [];
    }),
    ...analysisCatalog.filter(({ externalId }) => !linkedIds.has(externalId)),
  ].filter((event) => {
    const label = normalizeText([event.homeTeam, event.awayTeam, event.leagueName,
      ...(event.forecasts || []).map(({ provider }) => FORECAST_SOURCES[provider])].filter(Boolean).join(" "));
    return words.every((word) => label.includes(word));
  }).sort(sortAgendaEvents);
  const selectedIndex = selectedId ? groups.findIndex((event) => event.id === selectedId || event.alternateIds?.includes(selectedId)) : -1;
  if (selectedIndex >= analysisLimit) analysisLimit = Math.ceil((selectedIndex + 1) / ANALYSIS_PAGE_SIZE) * ANALYSIS_PAGE_SIZE;
  let selected;
  const rows = groups.slice(0, analysisLimit).flatMap((event, index) => {
    const isSelected = selectedIndex === index;
    const row = createEventAnalysis(event, Boolean(isSelected || openIds.has(event.id)));
    if (!row) return [];
    if (isSelected) selected = row.querySelector("summary");
    return [row];
  });
  dom.analysisMore.hidden = groups.length <= analysisLimit;
  if (!rows.length) {
    const empty = createElement("div", "mundial-empty");
    const message = words.length ? "No encontramos partidos con esa búsqueda." : {
      loading: "Cargando partidos…", unavailable: "El catálogo de análisis está temporalmente fuera de servicio.",
      ready: "Por ahora no hay partidos disponibles en Análisis.",
    }[analysisCatalogState];
    empty.append(createElement("p", "", message));
    rows.push(empty);
  }
  panel.replaceChildren(...rows);
  if (activeKey && !selected) {
    const control = [...panel.querySelectorAll("[data-tv-focus-key]")].find((entry) => entry.dataset.tvFocusKey === activeKey);
    (control || dom.analysisTitle).focus({ preventScroll: true });
  }
  return selected;
}

function openEventDetail(event, { refresh = false, trigger = document.activeElement } = {}) {
  if (!event) return;
  const focus = refresh ? document.activeElement?.dataset?.tvFocusKey : "";
  const scroll = refresh ? dom.eventDetail.scrollTop : 0;
  const previousScore = dom.eventDetailBody.querySelector(".mundial-detail-score.is-confirmed")?.textContent;
  if (!refresh) {
    closeAgendaTvPicker();
    detailReturn = trigger;
  }
  detailEvent = event;
  const status = event.statusInfo || getAgendaStatus(event);
  const servers = event.serverItems || getEventServerItems(event);
  const catalog = getAnnouncedCatalogChannels(event);
  const station = !servers.length || status.key === "upcoming" ? catalog.values().next().value : null;

  const back = createElement("button", "mundial-secondary mundial-detail-back");
  back.type = "button";
  back.dataset.tvFocusKey = "event-close";
  back.setAttribute("aria-label", "Atrás");
  back.title = "Cerrar ficha";
  back.append(svgIcon("m6 6 12 12M18 6 6 18"));
  back.addEventListener("click", closeEventDetail);

  const hero = createElement("div", "mundial-detail-hero");
  const content = createElement("div", "mundial-detail-content");
  content.append(createElement("p", "mundial-hero-league", cleanText(event.leagueName || event.sportName)));
  const timing = createElement("span", "mundial-hero-status is-" + status.key,
    !event.sports?.status && status.key === "live" ? "En vivo" : getEventTimingText(event, status));
  if (["live", "halftime"].includes(event.sports?.status) && event.sports.originalId) {
    timing.dataset.sportsRecord = event.sports.originalId;
  }
  content.append(timing);
  const title = createElement("h2", "mundial-detail-title");
  title.id = "eventDetailTitle";
  title.tabIndex = -1;
  const [homeScore, awayScore] = getAgendaScorePair(event);
  const hasScore = homeScore !== "-" && awayScore !== "-" && status.key !== "upcoming";
  const scoreText = hasScore ? homeScore + " – " + awayScore : "vs.";
  if (event.hasTeams) {
    title.append(createBillboardTeam(event.homeTeam, event.homeLogo, event.homeBadge, event.sportKey),
      createElement("span", "mundial-detail-score" + (hasScore ? " is-confirmed" : ""), scoreText),
      createBillboardTeam(event.awayTeam, event.awayLogo, event.awayBadge, event.sportKey));
  } else {
    title.textContent = getEventDisplayCopy(event).title;
  }
  content.append(title);
  if (event.hasTeams && ["live", "finished"].includes(status.key) && status.label !== "CANCELADO"
      && !hasScore) {
    content.append(createElement("p", "mundial-provider-note", "Marcador pendiente"));
  }
  const sets = getAgendaSets(event);
  if (sets) content.append(createElement("p", "mundial-provider-note", sets));
  const scoreProvider = event.sports?.provider || event.scoreProvider;
  const sportsProvider = SPORT_INFORMATION_PROVIDERS[scoreProvider];
  if (sportsProvider) {
    const credit = event.sports?.credit || (scoreProvider === "openligadb" && "OpenLigaDB · ODbL")
      || (["sportapi", "bigballs"].includes(scoreProvider) && sportsProvider);
    const creditLink = credit && SPORTS_CREDIT_LINKS[scoreProvider];
    const source = createElement(creditLink ? "a" : "p", "mundial-provider-note",
      "Datos deportivos · " + (credit || sportsProvider));
    if (creditLink) {
      source.href = creditLink;
      source.target = "_blank";
      source.rel = "noopener noreferrer";
      source.dataset.tvFocusKey = "event-score-credit";
    }
    content.append(source);
  }
  if (!event.hasTeams && event.sports?.participants?.length) {
    const participants = event.sports.participants.map((person) =>
      person.teamName ? person.name + " (" + person.teamName + ")" : person.name).filter(Boolean);
    if (participants.length) content.append(createElement("p", "mundial-provider-note", participants.join(" · ")));
  }
  if (event.providers?.length) {
    applyEventPalette(hero, event);
    const providers = createAgendaProviders(event);
    if (event.metadataOnly && !event.archived && !station) providers.append(createElement("span", "mundial-provider-note", "Solo información"));
    content.append(providers);
  }
  const actions = createElement("div", "bb-actions");
  if (servers.length || station) {
    const play = createElement("button", "mundial-primary");
    play.type = "button";
    play.dataset.tvFocusKey = "event-play";
    play.append(createPlayIcon(), createElement("span", "",
      station ? "Abrir " + station.name : status.key === "live" ? "Ver partido" : "Ver señal"));
    play.addEventListener("click", () => {
      if (station && openAnnouncedChannel(getChannelIdentity(station.name, station.region))) return;
      if (servers.length) playEventSignal(event, servers[0]);
    });
    actions.append(play);
  }
  actions.append(createSaveButton(event));
  const l1MaxAnnouncements = (event.channelOptions || []).filter((option) =>
    MundialAgendaScope.announcedChannelIdentity(option) === "l1 max:pe");
  if (l1MaxAnnouncements.length && status.key !== "finished" && !["SUSPENDIDO", "APLAZADO"].includes(status.label)
    && !servers.some((signal) => getChannelIdentity(signal.sourceName) === "l1 max:pe"
      && l1MaxAnnouncements.some((option) => option.provider === signal.type))) {
    const officialWatch = createElement("a", "mundial-secondary mundial-official-watch", "Abrir L1 MAX oficial");
    officialWatch.href = "https://watch.l1max.com/";
    officialWatch.target = "_blank";
    officialWatch.rel = "noopener noreferrer";
    officialWatch.dataset.tvFocusKey = "event-official-l1max";
    actions.append(officialWatch);
  }
  content.append(actions);
  hero.append(back, content);
  const sections = [hero];

  if (servers.length > 1 || (servers.length && event.providers?.length > 1)) {
    const signals = createElement("section", "mundial-signals");
    signals.append(createElement("h3", "", "Señales disponibles"));
    const list = createElement("div", "mundial-signal-list");
    servers.forEach((signal, index) => {
      const label = signal.sourceName === "Servidor" ? "Señal " + (index + 1) : signal.sourceName;
      const option = createElement("button", "mundial-secondary", label);
      option.type = "button";
      option.dataset.tvFocusKey = "event-signal:" + (signal.sourceKey || index);
      option.append(createProviderBadge(signal.type));
      option.addEventListener("click", () => playEventSignal(event, signal));
      list.append(option);
    });
    signals.append(list);
    sections.push(signals);
  }
  if (event.channelOptions?.length) for (const provider of [...new Set(event.channelOptions.map((option) => option.provider))]) {
    const channels = createElement("section", "mundial-signals");
    channels.append(createElement("h3", "", "Canales anunciados por " + provider));
    if (!servers.some((signal) => signal.type === provider) && status.key !== "finished") {
      channels.append(createElement("p", "announcement-availability", "La señal de " + provider + " no está disponible en Mundial+."));
    }
    const list = createElement("ul", "mundial-announced-channels");
    const shown = new Set();
    for (const option of event.channelOptions.filter((option) => option.provider === provider)) {
      const label = [option.name, option.region, option.language].filter(Boolean).join(" · ");
      if (shown.has(label)) continue;
      shown.add(label);
      const row = createElement("li");
      row.append(createElement("span", "", label));
      const key = MundialAgendaScope.announcedChannelIdentity(option);
      const available = catalog.get(key);
      if (available) {
        catalog.delete(key);
        const watch = createElement("button", "mundial-secondary", "Ver canal");
        watch.type = "button";
        watch.setAttribute("aria-label", "Ver canal " + available.name);
        watch.setAttribute("aria-description", "Señal de " + available.type);
        watch.dataset.tvFocusKey = "event-channel:" + key;
        watch.append(createProviderBadge(available.type));
        watch.addEventListener("click", () => openAnnouncedChannel(key));
        row.append(watch);
      }
      list.append(row);
    }
    channels.append(list);
    sections.push(channels);
  }
  if (hasMatchAnalysis(event)) {
    const section = createElement("section", "mundial-signals");
    const button = createElement("button", "mundial-secondary", "Ver análisis del partido");
    button.type = "button";
    button.dataset.tvFocusKey = "event-analysis";
    button.addEventListener("click", () => showHomeView("analisis", { analysisEventId: event.id }));
    section.append(button);
    sections.push(section);
  }
  dom.eventDetailBody.replaceChildren(...sections);
  if (!dom.eventDetail.open && !dom.eventDetail.hasAttribute("open")) {
    if (typeof dom.eventDetail.showModal === "function") dom.eventDetail.showModal();
    else {
      dom.eventDetail.setAttribute("role", "dialog");
      dom.eventDetail.setAttribute("aria-modal", "true");
      dom.eventDetail.setAttribute("open", "");
    }
    document.body.classList.add("has-event-detail");
  }
  dom.eventDetail.scrollTop = scroll;
  const target = getEventDetailControls().find((button) => button.dataset.tvFocusKey === focus);
  (target || (isTvMode() && actions.querySelector("button")) || title).focus({ preventScroll: true });
  if (!refresh || !event.hasTeams || !hasScore) {
    dom.eventDetailScoreUpdate.textContent = "";
  } else if (scoreText !== previousScore) {
    dom.eventDetailScoreUpdate.textContent = `Marcador actualizado. ${event.homeTeam} ${homeScore}, ${event.awayTeam} ${awayScore}.`;
  }
}

function getEventDetailControls() {
  return Array.from(dom.eventDetail.querySelectorAll("button:not([disabled]), a[href]")).filter(isElementVisible);
}

function closeEventDetail() {
  const previous = detailReturn;
  detailReturn = null;
  detailEvent = null;
  document.body.classList.remove("has-event-detail");
  if (dom.eventDetail.open && typeof dom.eventDetail.close === "function") dom.eventDetail.close();
  else dom.eventDetail.removeAttribute("open");
  const replacement = previous?.dataset?.tvFocusKey;
  const target = previous?.isConnected && isElementVisible(previous) ? previous
    : Array.from(dom.setupPanel.querySelectorAll("[data-tv-focus-key]"))
      .find((element) => !dom.eventDetail.contains(element) && element.dataset.tvFocusKey === replacement && isElementVisible(element));
  (target || dom.setupPanel.querySelector(".mundial-nav [aria-current]"))?.focus({ preventScroll: true });
}

function togglePlayerOptions(force, { focus = false } = {}) {
  const open = force ?? dom.playerOptions.hidden;
  dom.playerOptions.hidden = !open;
  dom.playerOptionsButton.setAttribute("aria-expanded", String(open));
  if (open) {
    if (dom.channelSwitcher.classList.contains("is-open")) toggleChannelSwitcher(false);
    revealControls();
    if (focus) dom.playerOptions.querySelector("button")?.focus({ preventScroll: true });
  } else if (focus) {
    dom.playerOptionsButton.focus({ preventScroll: true });
    revealControls();
  }
}

function bindMundialNavigation() {
  dom.setupPanel.addEventListener("click", (event) => {
    const link = event.target.closest("[data-home-link]");
    if (link) showHomeView(link.dataset.homeLink);
  });
  dom.globalSearch.addEventListener("input", () => renderGlobalSearch());
  dom.analysisSearch.addEventListener("input", () => {
    analysisLimit = ANALYSIS_PAGE_SIZE;
    renderMatchAnalysis(buildAgendaEvents());
  });
  dom.analysisMore.addEventListener("click", () => {
    const firstNewIndex = analysisLimit;
    analysisLimit += ANALYSIS_PAGE_SIZE;
    renderMatchAnalysis(buildAgendaEvents());
    dom.analysisMatches.querySelectorAll("summary")[firstNewIndex]?.focus();
  });
  dom.eventDetail.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeEventDetail();
  });
  dom.eventDetail.addEventListener("click", (event) => {
    if (event.target !== dom.eventDetail) return;
    const { left, right, top, bottom } = dom.eventDetail.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) closeEventDetail();
  });
  dom.eventDetail.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") return;
    const controls = getEventDetailControls();
    const current = document.activeElement;
    const edge = event.shiftKey ? controls[0] : controls[controls.length - 1];
    if (current === edge || !controls.includes(current)) {
      event.preventDefault();
      (event.shiftKey ? controls[controls.length - 1] : controls[0])?.focus();
    }
  });
  dom.clearGlobalSearch.addEventListener("click", () => {
    dom.globalSearch.value = "";
    renderGlobalSearch();
    dom.globalSearch.focus();
  });
  dom.playerOptionsButton.addEventListener("click", () => togglePlayerOptions(undefined, { focus: true }));
  dom.playerOptions.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button || dom.playerOptions.hidden) return;
    const signalControls = button === dom.iframeControlButton;
    togglePlayerOptions(false, { focus: !signalControls });
    if (signalControls) revealControls();
  });
}

function bindEvents() {
  dom.form.addEventListener("submit", (event) => {
    event.preventDefault();
    openPlayer(dom.input.value);
  });

  document.querySelectorAll("[data-player-mode]").forEach((button) => {
    button.addEventListener("click", () => setPlayerMode(button.dataset.playerMode));
  });

  bindMundialNavigation();
  dom.refreshStreamxButton.addEventListener("click", () => {
    loadStreamxData({ announce: true, forceRefresh: true });
  });
  dom.agendaViewTabs.querySelectorAll("[data-agenda-view]").forEach((button) => {
    button.dataset.tvFocusKey = `agenda-view:${button.dataset.agendaView}`;
    button.addEventListener("click", () => setAgendaView(button.dataset.agendaView));
  });
  syncAgendaViewTabs();
  updateAgendaHero();

  dom.agendaDateSelect.addEventListener("change", () => {
    selectedAgendaDate = dom.agendaDateSelect.value;
    agendaDateManuallySelected = true;
    renderAgenda();
  });
  dom.agendaSportSelect.addEventListener("change", () => {
    selectedAgendaSport = dom.agendaSportSelect.value;
    agendaDateManuallySelected = false;
    renderAgenda();
  });
  dom.agendaLiveFilter.addEventListener("click", () => {
    agendaLiveOnly = !agendaLiveOnly;
    renderAgenda();
  });
  document.addEventListener("click", (event) => {
    if (agendaTvPicker && !agendaTvPicker.select.closest(".agenda-picker").contains(event.target)) closeAgendaTvPicker();
  });

  dom.fullscreenButton.addEventListener("click", toggleFullscreen);
  dom.retrySourceButton.addEventListener("click", () => retryCurrentSource());
  dom.splitButton.addEventListener("click", () => {
    toggleActivePane();
    revealControls();
  });
  dom.closeSplitButton.addEventListener("click", () => {
    closeSecondaryPane();
    revealControls();
  });
  dom.modeToggleButton.addEventListener("click", togglePlayerMode);
  dom.embedSecurityButton.addEventListener("click", toggleEmbedProtection);
  dom.iframeControlButton.addEventListener("click", toggleIframeControl);
  dom.closeButton.addEventListener("click", handleBackNavigation);
  dom.channelsButton.addEventListener("click", () => {
    toggleChannelSwitcher(undefined, { focus: isTvMode(), paneId: activePaneId });
    revealControls();
  });
  document.querySelectorAll("[data-activate-pane]").forEach((button) => {
    button.addEventListener("click", () => {
      setActivePane(button.dataset.activatePane);
      revealControls();
    });
  });
  let searchDebounce = 0;
  dom.channelSearch.addEventListener("input", () => {
    window.clearTimeout(searchDebounce);
    searchDebounce = window.setTimeout(() => {
      searchTerm = normalizeText(dom.channelSearch.value.trim());
      renderChannels();
    }, 160);
  });
  dom.player.addEventListener("pointermove", revealControls);
  dom.player.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch" && event.target.closest(".mundial-controls-edge")) return;
    revealControls();
  });
  dom.player.addEventListener("touchstart", (event) => {
    // The first tap on the edge only reveals the controls underneath it.
    if (event.target.closest(".mundial-controls-edge")) event.preventDefault();
    revealControls();
  }, { passive: false });
  dom.tvOverlay.addEventListener("click", () => {
    toggleChannelSwitcher(true, { focus: true, paneId: activePaneId });
    revealControls();
  });
  dom.channelSwitcher.addEventListener("keydown", (event) => {
    const action = normalizeRemoteAction(event);
    showRemoteDebug(event, action);

    if (handleSwitcherRemoteAction(event, action)) {
      event.stopPropagation();
    }
  });
  document.addEventListener("fullscreenchange", syncFullscreenButton);
  document.addEventListener("webkitfullscreenchange", syncFullscreenButton);
  window.addEventListener("popstate", handlePlayerPopState);

  document.addEventListener("keydown", (event) => {
    const remoteAction = normalizeRemoteAction(event);
    showRemoteDebug(event, remoteAction);

    if (event.key === "Tab" && !dom.player.hidden) revealControls();

    if (event.target === dom.globalSearch && isTvMode() && remoteAction === "down") {
      const result = dom.searchResults.querySelector("button") || (!dom.clearGlobalSearch.hidden && dom.clearGlobalSearch);
      if (result) {
        event.preventDefault();
        result.focus();
        return;
      }
    }
    if (event.target instanceof HTMLSelectElement && dom.agendaPanel.contains(event.target) && isTvMode()) {
      if (remoteAction === "ok") {
        event.preventDefault();
        openAgendaTvPicker(event.target);
        return;
      }
      if (["left", "right", "up", "down"].includes(remoteAction)) {
        handleHomeRemoteAction(event, remoteAction);
        return;
      }
    }
    if (isTypingTarget(event.target) && !["back"].includes(remoteAction)) {
      return;
    }

    if (event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }

    if (handleRemoteAction(event, remoteAction)) {
      return;
    }

    if (["t", "T"].includes(event.key)) {
      event.preventDefault();
      togglePlayerMode();
      revealControls();
      return;
    }

    if (dom.player.hidden) {
      return;
    }

    if (["i", "I"].includes(event.key)) {
      event.preventDefault();
      toggleIframeControl();
      revealControls();
      return;
    }

    if (["s", "S"].includes(event.key)) {
      event.preventDefault();
      toggleEmbedProtection();
      return;
    }

    if (["r", "R"].includes(event.key)) {
      event.preventDefault();
      retryCurrentSource();
      return;
    }

    if (["c", "C"].includes(event.key)) {
      event.preventDefault();
      toggleChannelSwitcher(undefined, { focus: isTvMode(), paneId: activePaneId });
      revealControls();
      return;
    }

    if (["d", "D"].includes(event.key)) {
      event.preventDefault();
      toggleActivePane();
      revealControls();
      return;
    }

    if (["v", "V"].includes(event.key) && isSplitMode()) {
      event.preventDefault();
      toggleActivePane();
      revealControls();
      return;
    }

    if (["f", "F"].includes(event.key)) {
      event.preventDefault();
      toggleFullscreen();
      revealControls();
      return;
    }

    if (["e", "E"].includes(event.key)) {
      event.preventDefault();
      handleBackNavigation();
      return;
    }

    if (["ArrowRight", "PageDown", "n", "N"].includes(event.key)) {
      event.preventDefault();
      if (canRunSourceNavigation(event)) {
        openItemByOffset(1, dom.channelSwitcher.classList.contains("is-open") ? getSwitcherPaneId() : activePaneId);
      }
      revealControls();
      return;
    }

    if (["ArrowLeft", "PageUp", "p", "P"].includes(event.key)) {
      event.preventDefault();
      if (canRunSourceNavigation(event)) {
        openItemByOffset(-1, dom.channelSwitcher.classList.contains("is-open") ? getSwitcherPaneId() : activePaneId);
      }
      revealControls();
      return;
    }

    if (["Escape", "Backspace", "BrowserBack", "GoBack"].includes(event.key)) {
      event.preventDefault();
      handleBackNavigation();
    }
  });
}

setPlayerMode(playerMode, { persist: false });
syncEmbedSecurityButton();
renderAgenda();
renderChannels();
bindEvents();
if (new URLSearchParams(window.location.search).get("view") === "analisis") showHomeView("analisis", { focus: false, scroll: false });
syncSplitMode();
syncFullscreenButton();
loadStreamxData();
startAutoRefresh();
