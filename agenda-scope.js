(function (root) {
  function channelKey(name) {
    return String(name || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
      .replace(/\+/g, " plus ").replace(/[^a-z0-9]+/g, " ").trim()
      .replace(/\b(?:directv\s*sports|d\s*sports)\b/g, "dsports")
      .replace(/(?:\s+(?:movil|mobile|hd|sd|4k))+$/, "")
      .replace(/^(?:liga\s*1|l\s*1)\s*max(?:\s+(?:op|opcion)\s*\d+)?$/, "l1 max")
      .replace(/^(espn|fox sports|dsports)\s*1$/, "$1");
  }

  const regions = {
    latinoamerica: "latam", latinoamericana: "latam", latam: "latam", argentina: "ar", peru: "pe",
    colombia: "co", mexico: "mx", usa: "us", eeuu: "us", "estados unidos": "us", chile: "cl",
    brasil: "br", brazil: "br", espana: "es", portugal: "pt",
  };

  function channelIdentity(name, region) {
    let key = channelKey(name);
    if (!key) return "";
    const declared = channelKey(region);
    let market = Object.hasOwn(regions, declared) ? regions[declared] : /^[a-z]{2}$/.test(declared) ? declared : "";
    for (const [label, code] of Object.entries(regions)) {
      if (key.endsWith(" " + label)) {
        key = channelKey(key.slice(0, -label.length));
        market = code;
        break;
      }
    }
    market ||= /^l1 max$|^liga 1$|^golperu$/.test(key) ? "pe"
      : /^win sports\b/.test(key) ? "co"
      : /^espn deportes$|^fox deportes$/.test(key) ? "us"
      : /^(?:espn(?: \d)?|dsports(?: \d| plus)?)$/.test(key) ? "latam" : "";
    return market ? key + ":" + market : key;
  }

  function announcedChannelIdentity(channel) {
    if (typeof channel === "string") return channelIdentity(channel);
    return channel?.catalogMatch !== false ? channelIdentity(channel?.name, channel?.region) : "";
  }

  function hasChannel(sources, channelOptions, availableChannels) {
    return Boolean(sources?.length || channelOptions?.some((channel) => availableChannels.has(announcedChannelIdentity(channel))));
  }

  function parseParticipants(title) {
    const parts = String(title || "").split(/\s+(?:vs?\.?|contra|at|@)\s+/i);
    return parts.length === 2 ? parts.map((name) => name.trim()) : [];
  }

  const api = { channelKey, channelIdentity, announcedChannelIdentity, hasChannel, parseParticipants };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.MundialAgendaScope = api;
})(globalThis);
