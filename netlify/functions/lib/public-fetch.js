const dns = require("node:dns");
const ipaddr = require("ipaddr.js");
const { Agent } = require("undici");

function isPublicAddress(address) {
  try {
    return ipaddr.process(address).range() === "unicast";
  } catch {
    return false;
  }
}

const dispatcher = new Agent({ connect: { lookup(host, options, callback) {
  // The verified addresses are the ones the socket uses, including on reconnect.
  dns.lookup(host, { all: true, family: options.family }, (error, records) => {
    if (error) return callback(error);
    if (!records.length || records.some(({ address }) => !isPublicAddress(address))) {
      return callback(new Error("non_public_destination"));
    }
    if (options.all) return callback(null, records);
    callback(null, records[0].address, records[0].family);
  });
} } });

function fetchPublic(url, options) {
  return fetch(url, { ...options, dispatcher, redirect: "error" });
}

module.exports = { fetchPublic, isPublicAddress };
