const DIRECTORY_URL = "https://streamveri.xyz/";
const FALLBACK_ORIGINS = ["https://streamxhd1.com", "https://streamxhd.st", "https://streamxhd.click"];
const CACHE_TTL_MS = 5 * 60 * 1000;
const DIRECTORY_TIMEOUT_MS = 4000;
const SOURCE_TIMEOUT_MS = 2500;

let cachedOrigins = [];
let cachedAt = 0;
let pendingLookup;

function getAllowedStreamxOrigin(value) {
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && !url.port && !url.username && !url.password
      && /^(?:www\.)?streamx-?hd\d*(?:\.[a-z0-9-]+)+$/.test(url.hostname)) {
      return url.origin;
    }
  } catch (error) {
    return "";
  }
  return "";
}

function findOnlineOrigins(html) {
  const origins = new Set();
  const links = html.replace(/<!--[\s\S]*?-->/g, "").matchAll(/<a\b([^>]+)>/gi);

  for (const [, attributes] of links) {
    const classes = attributes.match(/\sclass\s*=\s*["']([^"']+)["']/i)?.[1].split(/\s+/);
    if (!classes?.some((name) => name === "action-open" || name === "btn-primary")) continue;

    const href = attributes.match(/\shref\s*=\s*["']([^"']+)["']/i)?.[1];
    const origin = getAllowedStreamxOrigin(href);
    if (origin) origins.add(origin);
  }

  return [...origins];
}

async function refreshDirectory() {
  try {
    const response = await fetch(DIRECTORY_URL, {
      signal: AbortSignal.timeout(DIRECTORY_TIMEOUT_MS),
      headers: {
        accept: "text/html,*/*",
        "user-agent": "Mozilla/5.0 PlayerEmbed/1.0",
      },
    });

    if (response.ok) {
      const origins = findOnlineOrigins(await response.text());
      if (origins.length) {
        cachedOrigins = origins;
        cachedAt = Date.now();
      }
    }
  } catch (error) {
    // Keep the last domain list if the directory is temporarily unavailable.
  }

  return cachedOrigins.length ? cachedOrigins : FALLBACK_ORIGINS;
}

function resolveStreamxOrigins(forceRefresh) {
  if (!forceRefresh && cachedOrigins.length && Date.now() - cachedAt < CACHE_TTL_MS) {
    return cachedOrigins;
  }

  if (!pendingLookup) {
    pendingLookup = refreshDirectory().finally(() => {
      pendingLookup = undefined;
    });
  }

  return pendingLookup;
}

async function fetchStreamxJson(path, { timeoutMs, forceRefresh, isValid }) {
  const deadline = AbortSignal.timeout(timeoutMs);
  const origins = await resolveStreamxOrigins(forceRefresh);
  let firstError;

  for (const origin of origins) {
    try {
      const response = await fetch(`${origin}${path}`, {
        signal: AbortSignal.any([deadline, AbortSignal.timeout(SOURCE_TIMEOUT_MS)]),
        redirect: "error",
        headers: {
          accept: "application/json,text/plain,*/*",
          "user-agent": "Mozilla/5.0 PlayerEmbed/1.0",
        },
      });
      if (!response.ok) {
        throw Object.assign(new Error("streamx_source_failed"), { status: response.status });
      }

      const data = await response.json();
      if (!isValid(data)) throw new Error("streamx_invalid_schema");
      return { data, origin };
    } catch (error) {
      firstError ||= error;
      if (deadline.aborted) break;
    }
  }

  throw firstError;
}

module.exports = { fetchStreamxJson };
