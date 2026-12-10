const imageHosts = {
  thesportsdb: new Set(["www.thesportsdb.com", "r2.thesportsdb.com", "static.thesportsdb.com"]),
  "api-football": new Set(["media.api-sports.io"]),
};

function imageUrl(value, provider) {
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && !url.username && !url.password && !url.port
      && imageHosts[provider]?.has(url.hostname) && /\.(png|webp|svg|jpe?g|avif)$/i.test(url.pathname)) return url.href;
  } catch {
    // Feed records can omit art.
  }
  return "";
}

function readApprovals() {
  try {
    const entries = JSON.parse(process.env.MUNDIAL_TEAM_BADGE_APPROVALS || "{}");
    return new Map(Object.entries(entries).flatMap(([id, entry]) => {
      const url = imageUrl(entry?.url, id.split(":")[0]);
      const credit = typeof entry?.credit === "string" ? entry.credit.trim().slice(0, 180) : "";
      const permission = typeof entry?.permission === "string" ? entry.permission.trim().slice(0, 300) : "";
      return url && credit && permission ? [[id, { url, credit }]] : [];
    }));
  } catch {
    return new Map();
  }
}

function approveArtwork(approvals, provider, id, url) {
  const approval = approvals.get(provider + ":" + id);
  return approval?.url === imageUrl(url, provider) ? approval : null;
}

module.exports = { imageUrl, readApprovals, approveArtwork };
