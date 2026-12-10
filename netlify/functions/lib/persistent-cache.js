const { connectLambda, getStore } = require("@netlify/blobs");

function openStore(event, name) {
  try {
    if (event.blobs) connectLambda(event);
    return getStore({ name, consistency: "strong" });
  } catch {
    return null;
  }
}

async function readRecord(store, key) {
  try {
    return await store?.get(key, { type: "json" });
  } catch {
    return null;
  }
}

async function writeRecord(store, key, value) {
  try {
    await store?.setJSON(key, value);
  } catch {
    // A storage outage should not invalidate a fresh result.
  }
}

module.exports = { openStore, readRecord, writeRecord };
