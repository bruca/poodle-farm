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

function missingEndpoint() {
  return Promise.resolve(new Response("Not found", { status: 404 }));
}

test("pizza client falls back to a game-scoped browser save", async () => {
  const { STORAGE_KEY, createPizzaClient } =
    await import("../public/game/pizzaClient.mjs");
  const storage = new MemoryStorage();
  const options = {
    apiBase: "https://example.test/api/games/pizza-shop/",
    fetchImpl: missingEndpoint,
    idFactory: () => "pizza-1",
    nowFactory: () => 0,
    storage,
  };
  const client = createPizzaClient(options);
  const initial = await client.load();
  await client.action({ action: "collect" });
  await client.action({ action: "prep" });
  await client.action({ action: "bake" });

  assert.equal(initial.mode, "local");
  assert.ok(storage.getItem(STORAGE_KEY));
  const reloaded = await createPizzaClient(options).load();
  assert.equal(reloaded.state.baking.length, 1);
  assert.equal(reloaded.state.ingredients.dough, 2);
});

test("invalid pizza browser saves recover without affecting farm saves", async () => {
  const { STORAGE_KEY, createPizzaClient } =
    await import("../public/game/pizzaClient.mjs");
  const storage = new MemoryStorage();
  storage.setItem("poodle-farm.save.v1", "farm-data");
  storage.setItem(
    STORAGE_KEY,
    JSON.stringify({ gameId: "pizza-shop", state: { coins: -2 }, version: 1 }),
  );
  const payload = await createPizzaClient({
    apiBase: "https://example.test/api/games/pizza-shop/",
    fetchImpl: missingEndpoint,
    nowFactory: () => 10,
    storage,
  }).load();

  assert.equal(payload.recovered, true);
  assert.equal(payload.state.coins, 60);
  assert.equal(storage.getItem("poodle-farm.save.v1"), "farm-data");
});

test("pizza client rejects malformed remote state instead of rendering it", async () => {
  const { createPizzaClient } = await import("../public/game/pizzaClient.mjs");
  const storage = new MemoryStorage();
  const client = createPizzaClient({
    apiBase: "https://example.test/api/games/pizza-shop/",
    fetchImpl: () =>
      Promise.resolve(Response.json({ state: { coins: -1 } }, { status: 200 })),
    storage,
  });

  await assert.rejects(
    () => client.load(),
    (error) => error.code === "invalid_game_state",
  );
  assert.equal(client.mode, "probing");
  assert.equal(storage.values.size, 0);
});

test("oversized local pizza saves reset within the bounded schema", async () => {
  const { STORAGE_KEY, createPizzaClient } =
    await import("../public/game/pizzaClient.mjs");
  const storage = new MemoryStorage();
  storage.setItem(STORAGE_KEY, "x".repeat(256_001));
  const payload = await createPizzaClient({
    apiBase: "https://example.test/api/games/pizza-shop/",
    fetchImpl: missingEndpoint,
    nowFactory: () => 5,
    storage,
  }).load();

  assert.equal(payload.recovered, true);
  assert.equal(payload.state.coins, 60);
  assert.ok(storage.getItem(STORAGE_KEY).length < 256_000);
});
