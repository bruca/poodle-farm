const test = require("node:test");
const assert = require("node:assert/strict");
const {
  GameRuleError,
  MAX_LOG_ENTRIES,
  applyAction,
  createFarmState,
} = require("../src/game/farmLogic");

test("planting applies exact resource changes without mutating input", () => {
  const initial = createFarmState();
  const next = applyAction(initial, "plant");

  assert.deepEqual(
    { coins: next.coins, crops: next.crops },
    { coins: 130, crops: 7 },
  );
  assert.deepEqual(
    { coins: initial.coins, crops: initial.crops },
    { coins: 140, crops: 4 },
  );
});

test("planting rejects insufficient coins", () => {
  const state = { ...createFarmState(), coins: 9 };
  assert.throws(
    () => applyAction(state, "plant"),
    (error) => {
      assert.ok(error instanceof GameRuleError);
      assert.equal(error.code, "insufficient_coins");
      return true;
    },
  );
});

test("processing consumes one crop and creates two feed", () => {
  const next = applyAction(createFarmState(), "process");
  assert.equal(next.crops, 3);
  assert.equal(next.feed, 4);
});

test("processing rejects an empty crop store", () => {
  assert.throws(
    () => applyAction({ ...createFarmState(), crops: 0 }, "process"),
    (error) => error.code === "insufficient_crops",
  );
});

test("breeding uses an injected stable id and consumes feed", () => {
  const next = applyAction(createFarmState(), "breed", {
    idFactory: () => "hybrid-1",
  });
  assert.equal(next.feed, 1);
  assert.equal(next.animals.length, 3);
  assert.deepEqual(next.animals[2], {
    id: "hybrid-1",
    name: "PoppyMix",
    type: "Purrdoodle",
    mood: "Playful",
    rarity: "rare",
    foundation: false,
  });
});

test("selling removes a non-foundation creature and preserves founders", () => {
  const bred = applyAction(createFarmState(), "breed", {
    idFactory: () => "hybrid-1",
  });
  const sold = applyAction(bred, "sell");
  assert.equal(sold.coins, 180);
  assert.deepEqual(
    sold.animals.map((animal) => animal.id),
    ["poppy", "miso"],
  );
});

test("selling rejects a farm with only foundation animals", () => {
  assert.throws(
    () => applyAction(createFarmState(), "sell"),
    (error) => error.code === "no_sellable_animals",
  );
});

test("unknown actions are rejected and logs remain bounded", () => {
  assert.throws(
    () => applyAction(createFarmState(), "dance"),
    (error) => error.code === "invalid_action",
  );

  let state = createFarmState();
  state.coins = 1_000;
  for (let index = 0; index < MAX_LOG_ENTRIES + 3; index += 1)
    state = applyAction(state, "plant");
  assert.equal(state.log.length, MAX_LOG_ENTRIES);
});
