const test = require("node:test");
const assert = require("node:assert/strict");

class MemoryStorage {
  constructor() {
    this.values = new Map();
  }

  getItem(key) {
    return this.values.get(key) ?? null;
  }

  setItem(key, value) {
    this.values.set(key, String(value));
  }
}

async function loadClientModule() {
  return import("../public/game/farmClient.mjs");
}

function missingEndpoint() {
  return Promise.resolve(new Response("Not found", { status: 404 }));
}

test("a missing API falls back to localStorage and persists actions", async () => {
  const { STORAGE_KEY, createFarmClient } = await loadClientModule();
  const storage = new MemoryStorage();
  const options = {
    apiBase: "https://example.test/game/api/farm/",
    fetchImpl: missingEndpoint,
    nowFactory: () => 1_000,
    storage,
  };
  const firstClient = createFarmClient(options);
  const initial = await firstClient.load();
  assert.equal(firstClient.mode, "local");
  assert.equal(initial.state.coins, 140);
  assert.equal(initial.mode, "local");

  const harvested = await firstClient.action({
    action: "harvest",
    plotId: "plot-1",
  });
  assert.equal(harvested.state.crops, 1);
  assert.ok(storage.getItem(STORAGE_KEY));

  const reloaded = await createFarmClient(options).load();
  assert.equal(reloaded.state.crops, 1);
  assert.equal(reloaded.state.plots[0].status, "empty");
});

test("server errors remain visible instead of silently forking a local save", async () => {
  const { createFarmClient } = await loadClientModule();
  const storage = new MemoryStorage();
  const client = createFarmClient({
    apiBase: "https://example.test/api/farm/",
    fetchImpl: () =>
      Promise.resolve(
        Response.json(
          {
            error: {
              code: "farm_unavailable",
              message: "The farm is resting.",
            },
          },
          { status: 503 },
        ),
      ),
    storage,
  });

  await assert.rejects(
    () => client.load(),
    (error) =>
      error.code === "farm_unavailable" &&
      error.message === "The farm is resting.",
  );
  assert.equal(client.mode, "probing");
  assert.equal(storage.values.size, 0);
});

test("an invalid browser save is replaced with a safe fresh farm", async () => {
  const { STORAGE_KEY, createFarmClient } = await loadClientModule();
  const storage = new MemoryStorage();
  storage.setItem(
    STORAGE_KEY,
    JSON.stringify({ version: 1, state: { coins: -1 } }),
  );
  const payload = await createFarmClient({
    apiBase: "https://example.test/api/farm/",
    fetchImpl: missingEndpoint,
    nowFactory: () => 2_000,
    storage,
  }).load();

  assert.equal(payload.recovered, true);
  assert.equal(payload.state.coins, 140);
  assert.equal(payload.state.animals[0].lastFedAt, 2_000);
});
