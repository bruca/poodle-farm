const test = require("node:test");
const assert = require("node:assert/strict");
const {
  BASE_BAKE_MS,
  CUSTOMER_INTERVAL_MS,
  PizzaRuleError,
  UPGRADES,
  WORKER_INTERVAL_MS,
  advancePizzaState,
  applyPizzaAction,
  createPizzaState,
  isPizzaState,
  pantryCapacity,
  pizzaPrice,
} = require("../src/game/pizzaLogic");

test("pizza service loop stocks, prepares, bakes, serves, and collects cash", () => {
  const initial = createPizzaState({ now: 0 });
  const stocked = applyPizzaAction(initial, "collect", { now: 0 });
  const prepared = applyPizzaAction(stocked, "prep", { now: 0 });
  const baking = applyPizzaAction(prepared, "bake", {
    idFactory: () => "pizza-1",
    now: 0,
  });

  assert.deepEqual(stocked.ingredients, { cheese: 3, dough: 3, tomato: 3 });
  assert.deepEqual(prepared.ingredients, { cheese: 2, dough: 2, tomato: 2 });
  assert.equal(prepared.prepared, 1);
  assert.equal(baking.prepared, 0);
  assert.deepEqual(baking.baking, [{ id: "pizza-1", readyAt: BASE_BAKE_MS }]);
  assert.equal(initial.ingredients.dough, 0);

  const cooked = advancePizzaState(baking, BASE_BAKE_MS);
  const served = applyPizzaAction(cooked, "serve", { now: BASE_BAKE_MS });
  const paid = applyPizzaAction(served, "collectTips", { now: BASE_BAKE_MS });
  assert.equal(cooked.readyPizzas, 1);
  assert.equal(served.customers.length, 2);
  assert.equal(served.tips, 24);
  assert.equal(paid.coins, 84);
  assert.equal(paid.tips, 0);
  assert.equal(paid.served, 1);
});

test("pizza stations reject unmet preconditions with stable codes", () => {
  const initial = createPizzaState({ now: 0 });
  const cases = [
    ["prep", "insufficient_ingredients"],
    ["bake", "no_prepared_pizza"],
    ["serve", "no_ready_pizza"],
    ["collectTips", "no_tips"],
    ["dance", "invalid_action"],
  ];
  for (const [action, code] of cases) {
    assert.throws(
      () => applyPizzaAction(initial, action, { now: 0 }),
      (error) => error instanceof PizzaRuleError && error.code === code,
    );
  }
});

test("restaurant upgrades have exact costs and improve the configured system", () => {
  const funded = { ...createPizzaState({ now: 0 }), coins: 500 };
  const storage = applyPizzaAction(funded, "upgrade", {
    now: 0,
    upgradeId: "storage",
  });
  const stocked = applyPizzaAction(storage, "collect", { now: 0 });
  const menu = applyPizzaAction(storage, "upgrade", {
    now: 0,
    upgradeId: "price",
  });

  assert.equal(storage.coins, 450);
  assert.equal(storage.restaurantLevel, 2);
  assert.equal(pantryCapacity(storage), 12);
  assert.deepEqual(stocked.ingredients, { cheese: 4, dough: 4, tomato: 4 });
  assert.equal(menu.coins, 360);
  assert.equal(pizzaPrice(menu), 32);
  assert.equal(funded.coins, 500);

  const maxed = createPizzaState({ now: 0 });
  maxed.upgrades.oven = UPGRADES.oven.maxLevel;
  assert.throws(
    () => applyPizzaAction(maxed, "upgrade", { now: 0, upgradeId: "oven" }),
    (error) => error.code === "upgrade_maxed",
  );
});

test("a hired chef automatically prepares and bakes stocked pizzas", () => {
  let state = { ...createPizzaState({ now: 0 }), coins: 500 };
  state = applyPizzaAction(state, "collect", { now: 0 });
  state = applyPizzaAction(state, "hire", { now: 0 });
  const worked = advancePizzaState(state, WORKER_INTERVAL_MS + BASE_BAKE_MS);

  assert.equal(state.coins, 360);
  assert.equal(state.workerCount, 1);
  assert.deepEqual(worked.ingredients, { cheese: 2, dough: 2, tomato: 2 });
  assert.equal(worked.readyPizzas, 1);
  assert.equal(worked.baking.length, 0);
});

test("waiting guests replenish over time without exceeding queue capacity", () => {
  const state = createPizzaState({ now: 0 });
  state.customers = [];
  const advanced = advancePizzaState(state, CUSTOMER_INTERVAL_MS * 10);
  assert.equal(advanced.customers.length, 4);
  assert.equal(state.customers.length, 0);
});

test("pizza state validation rejects malformed saves", () => {
  assert.equal(isPizzaState(createPizzaState({ now: 0 })), true);
  assert.equal(
    isPizzaState({ ...createPizzaState({ now: 0 }), coins: -1 }),
    false,
  );
  assert.equal(
    isPizzaState({
      ...createPizzaState({ now: 0 }),
      customers: [{ id: "<script>", color: "red" }],
    }),
    false,
  );
});
