const DIRECTORY_URL = "https://streamveri.xyz/";
const FALLBACK_ORIGIN = "https://streamxhd.com";
const CACHE_TTL_MS = 5 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 4000;

let cachedOrigin = "";
let cachedAt = 0;

function isAllowedStreamxOrigin(value) {
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();
    return url.protocol === "https:"
      && /^streamx-?hd\.[a-z0-9.-]+$/.test(hostname)
      && !hostname.includes("..");
  } catch (error) {
    return false;
  }
}

function findOnlineOrigin(html) {
  const links = html.matchAll(/<a\s+href=["'](https:\/\/[^"']+)["'][^>]*class=["'][^"']*btn-primary[^"']*["']/gi);

  for (const match of links) {
    if (isAllowedStreamxOrigin(match[1])) {
      return new URL(match[1]).origin;
    }
  }

  return "";
}

async function resolveStreamxOrigin(options = {}) {
  if (!options.forceRefresh && cachedOrigin && Date.now() - cachedAt < CACHE_TTL_MS) {
    return cachedOrigin;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(DIRECTORY_URL, {
      signal: controller.signal,
      headers: {
        accept: "text/html,*/*",
        "user-agent": "Mozilla/5.0 PlayerEmbed/1.0",
      },
    });

    if (response.ok) {
      cachedOrigin = findOnlineOrigin(await response.text()) || cachedOrigin || FALLBACK_ORIGIN;
      cachedAt = Date.now();
    }
  } catch (error) {
    // Keep serving the last verified domain when the directory is temporarily unavailable.
  } finally {
    clearTimeout(timeout);
  }

  return cachedOrigin || FALLBACK_ORIGIN;
}

module.exports = { resolveStreamxOrigin };
