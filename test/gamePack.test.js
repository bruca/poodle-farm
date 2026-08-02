const test = require("node:test");
const assert = require("node:assert/strict");
const gamePacks = require("../src/content/gamePacks");
const { defineGamePack } = require("../src/engine/gamePack");
const { gameRegistry } = require("../src/game/gameRegistry");

test("registered game packs are immutable and match executable runtimes", () => {
  assert.deepEqual(Object.keys(gamePacks), ["poodle-farm", "pizza-shop"]);
  assert.deepEqual(Object.keys(gameRegistry), Object.keys(gamePacks));
  for (const pack of Object.values(gamePacks)) {
    assert.equal(Object.isFrozen(pack), true);
    assert.equal(Object.isFrozen(pack.actions), true);
    assert.equal(
      new Set(pack.actions.map(({ id }) => id)).size,
      pack.actions.length,
    );
    assert.ok(pack.systems.some(({ id }) => id === "movement"));
    assert.ok(pack.systems.some(({ id }) => id === "economy"));
  }
});

test("game pack contract rejects malformed and duplicate definitions", () => {
  assert.throws(
    () =>
      defineGamePack({
        id: "Bad Pack",
        title: "Bad",
        resources: [{ id: "coins" }],
        systems: [{ id: "movement" }],
        actions: [{ id: "move" }],
      }),
    /kebab-case/,
  );
  assert.throws(
    () =>
      defineGamePack({
        id: "duplicate-pack",
        title: "Duplicate",
        resources: [{ id: "coins" }, { id: "coins" }],
        systems: [{ id: "movement" }],
        actions: [{ id: "move" }],
      }),
    /unique/,
  );
});
