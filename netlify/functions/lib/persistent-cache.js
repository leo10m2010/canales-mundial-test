const { connectLambda, getStore } = require("@netlify/blobs");

function openStore(event, name) {
  try {
    if (event.blobs) connectLambda(event);
    // Lambda compatibility provides the cached Blobs URL, without the strong-consistency endpoint.
    return getStore({ name });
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
