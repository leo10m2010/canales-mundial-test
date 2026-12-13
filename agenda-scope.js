(function (root) {
  function channelKey(name) {
    return String(name || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
      .replace(/\+/g, " plus ").replace(/[^a-z0-9]+/g, " ").trim()
      .replace(/\b(?:directv\s*sports|d\s*sports)\b/g, "dsports")
      .replace(/(?:\s+(?:movil|mobile|hd|sd|4k))+$/, "")
      .replace(/^(?:liga\s*1|l\s*1)\s*max(?:\s+(?:op|opcion)\s*\d+)?$/, "l1 max")
      .replace(/^(espn|fox sports|dsports)\s*1$/, "$1");
  }

  function hasChannel(sources, channelOptions, availableChannels) {
    return Boolean(sources?.length || channelOptions?.some((channel) =>
      availableChannels.has(channelKey(typeof channel === "string" ? channel : channel?.name))));
  }

  function parseParticipants(title) {
    const parts = String(title || "").split(/\s+(?:vs?\.?|contra|at|@)\s+/i);
    return parts.length === 2 ? parts.map((name) => name.trim()) : [];
  }

  const api = { channelKey, hasChannel, parseParticipants };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.MundialAgendaScope = api;
})(globalThis);
