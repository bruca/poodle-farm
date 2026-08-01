const test = require("node:test");
const assert = require("node:assert/strict");
const { createMemoryFarmStore } = require("../src/server/stateStore");

test("memory store creates isolated state and returns copies", () => {
  const store = createMemoryFarmStore();
  const first = store.get("first");
  const second = store.get("second");
  first.coins = 0;

  assert.equal(second.coins, 140);
  assert.equal(store.get("first").coins, 140);
  assert.equal(store.size, 2);
});

test("memory store copies assigned state", () => {
  const store = createMemoryFarmStore();
  const state = store.get("farm");
  state.coins = 75;
  store.set("farm", state);
  state.coins = 0;

  assert.equal(store.get("farm").coins, 75);
  store.clear();
  assert.equal(store.size, 0);
});
