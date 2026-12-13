const dns = require("node:dns");
const https = require("node:https");
const { Readable } = require("node:stream");
const ipaddr = require("ipaddr.js");
const { Agent } = require("undici");

function isPublicAddress(address) {
  try {
    return ipaddr.process(address).range() === "unicast";
  } catch {
    return false;
  }
}

function publicLookup(host, options, callback) {
  // The verified addresses are the ones the socket uses, including on reconnect.
  dns.lookup(host, { all: true, family: options.family }, (error, records) => {
    if (error) return callback(error);
    if (!records.length || records.some(({ address }) => !isPublicAddress(address))) {
      return callback(Object.assign(new Error("non_public_destination"), { code: "NON_PUBLIC_DESTINATION" }));
    }
    records.sort((left, right) => left.family - right.family);
    if (options.all) return callback(null, records);
    callback(null, records[0].address, records[0].family);
  });
}

const dispatcher = new Agent({
  autoSelectFamily: true, connect: { lookup: publicLookup },
});

function fetchPublic(url, options) {
  return fetch(url, { ...options, dispatcher, redirect: "error" });
}

function getPublicHttps(value, { signal, headers } = {}) {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password || url.port
    || !/^(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]*$/i.test(url.hostname)) throw new Error("invalid_destination");
  return new Promise((resolve, reject) => {
    // Keep fixed metadata requests independent of the platform's fetch dispatcher and socket pool.
    const request = https.get(url, { agent: false, lookup: publicLookup, autoSelectFamily: true, signal,
      headers: { ...headers, "accept-encoding": "identity" } }, (incoming) => {
      if (incoming.statusCode !== 200) {
        incoming.destroy();
        return reject(new Error("http_" + incoming.statusCode));
      }
      const metadataHeaders = new Headers();
      for (const name of ["content-type", "content-length"]) {
        if (incoming.headers[name]) metadataHeaders.set(name, incoming.headers[name]);
      }
      resolve(new Response(Readable.toWeb(incoming), { headers: metadataHeaders }));
    });
    request.on("error", reject);
  });
}

module.exports = { fetchPublic, getPublicHttps, isPublicAddress };
