const HOSTS = {
  espn: ["a.espncdn.com"],
  nhl: ["assets.nhle.com"],
  openligadb: ["upload.wikimedia.org", "i.imgur.com", "www.openligadb.de"],
  thesportsdb: ["r2.thesportsdb.com", "www.thesportsdb.com", "static.thesportsdb.com"],
  "api-football": ["media.api-sports.io"],
  "api-rugby": ["media.api-sports.io"],
  "api-volleyball": ["media.api-sports.io"],
  "football-data": ["crests.football-data.org"],
};
const MAX_IMAGE_BYTES = 1024 * 1024;

function approvedImage(provider, id, value, approvals) {
  if (!id || !value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.port || url.username || url.password || url.search || url.hash
      || !HOSTS[provider]?.includes(url.hostname)) return null;
    const individual = approvals[provider + ":" + id];
    const collection = ["thesportsdb", "api-football"].includes(provider) ? approvals[provider + ":*"] : null;
    const grant = individual || collection;
    const allowed = individual ? [grant.url, grant.darkUrl].includes(url.href)
      : collection?.collection && /\.(?:png|svg|webp|jpe?g)$/i.test(url.pathname);
    if (!allowed || typeof grant.permission !== "string" || !grant.permission.trim()
      || typeof grant.credit !== "string" || !grant.credit.trim()) return null;
    return { url: url.href, credit: grant.credit.trim().slice(0, 180), provider, id };
  } catch { return null; }
}

function dimensions(type, data) {
  if (type === "image/png" && data.length > 44 && data.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))
    && data.toString("ascii", 12, 16) === "IHDR" && data.toString("ascii", data.length - 8, data.length - 4) === "IEND") {
    return [data.readUInt32BE(16), data.readUInt32BE(20)];
  }
  if (type === "image/webp" && data.length > 29 && data.toString("ascii", 0, 4) === "RIFF"
    && data.readUInt32LE(4) + 8 === data.length && data.toString("ascii", 8, 12) === "WEBP") {
    const tag = data.toString("ascii", 12, 16);
    if (tag === "VP8X") return [1 + data.readUIntLE(24, 3), 1 + data.readUIntLE(27, 3)];
    if (tag === "VP8L" && data[20] === 0x2f) {
      const packed = data.readUInt32LE(21);
      return [1 + (packed & 0x3fff), 1 + ((packed >>> 14) & 0x3fff)];
    }
    if (tag === "VP8 " && data.subarray(23, 26).equals(Buffer.from("9d012a", "hex"))) {
      return [data.readUInt16LE(26) & 0x3fff, data.readUInt16LE(28) & 0x3fff];
    }
  }
  if (type === "image/jpeg" && data[0] === 0xff && data[1] === 0xd8 && data.readUInt16BE(data.length - 2) === 0xffd9) {
    let offset = 2;
    while (offset + 9 < data.length && data[offset] === 0xff) {
      const marker = data[offset + 1];
      if ([0xc0, 0xc1, 0xc2, 0xc3].includes(marker)) return [data.readUInt16BE(offset + 7), data.readUInt16BE(offset + 5)];
      if (marker === 0xda) break;
      const length = data.readUInt16BE(offset + 2);
      if (length < 2) break;
      offset += 2 + length;
    }
  }
  if (type === "image/svg+xml") {
    const svg = data.toString("utf8");
    if (/<(?:script|foreignObject|iframe)\b|<!DOCTYPE|<!ENTITY|\son\w+\s*=/i.test(svg) || !/<\/svg>\s*$/i.test(svg)) return null;
    const tag = svg.match(/<svg\b[^>]*>/i)?.[0] || "";
    const viewBox = tag.match(/\bviewBox=["'][-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)["']/i);
    if (viewBox) return [Number(viewBox[1]), Number(viewBox[2])];
    return ["width", "height"].map((attr) => Number(tag.match(new RegExp("\\b" + attr + "=[\"']([\\d.]+)(?:px)?[\"']", "i"))?.[1]));
  }
  return null;
}

async function validateImage(artwork, fetcher = fetch) {
  const result = await fetcher(artwork.url, { redirect: "error", signal: AbortSignal.timeout(2600) });
  if (!result.ok) {
    await result.body?.cancel();
    throw new Error("image_http_" + result.status);
  }
  const type = result.headers.get("content-type")?.split(";")[0].trim();
  if (!["image/png", "image/svg+xml", "image/webp", "image/jpeg"].includes(type)) {
    await result.body?.cancel();
    throw new Error("invalid_image_mime");
  }
  const data = await readBytes(result, MAX_IMAGE_BYTES);
  const size = dimensions(type, data);
  if (!size || size.some((edge) => !Number.isFinite(edge) || edge < 16 || edge > 8192)) throw new Error("invalid_image");
  return { ...artwork, width: size[0], height: size[1] };
}

async function readBytes(response, max) {
  if (Number(response.headers.get("content-length")) > max) {
    await response.body?.cancel();
    throw new Error("response_too_large");
  }
  if (!response.body) return Buffer.alloc(0);
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > max) throw new Error("response_too_large");
      chunks.push(value);
    }
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  } finally { reader.releaseLock(); }
  return Buffer.concat(chunks, size);
}

module.exports = { approvedImage, validateImage, dimensions, readBytes };
