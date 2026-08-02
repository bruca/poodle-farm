const ACTIONS = Object.freeze([
  "collect",
  "prep",
  "bake",
  "serve",
  "collectTips",
  "upgrade",
  "hire",
  "tick",
]);
const MAX_LOG_ENTRIES = 8;
const MAX_CUSTOMERS = 4;
const CUSTOMER_INTERVAL_MS = 8_000;
const BASE_BAKE_MS = 2_500;
const MIN_BAKE_MS = 1_200;
const WORKER_INTERVAL_MS = 5_000;
const MAX_WORKERS = 2;
const UPGRADES = Object.freeze({
  oven: Object.freeze({ baseCost: 70, label: "Faster oven", maxLevel: 3 }),
  price: Object.freeze({ baseCost: 90, label: "Better menu", maxLevel: 3 }),
  storage: Object.freeze({ baseCost: 50, label: "Bigger pantry", maxLevel: 3 }),
});

class PizzaRuleError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "PizzaRuleError";
    this.code = code;
  }
}

function createPizzaState(options = {}) {
  const now = options.now ?? Date.now();
  return {
    coins: 60,
    ingredients: { cheese: 0, dough: 0, tomato: 0 },
    prepared: 0,
    baking: [],
    readyPizzas: 0,
    customers: [
      { id: "guest-1", color: "coral" },
      { id: "guest-2", color: "blue" },
      { id: "guest-3", color: "gold" },
    ],
    nextCustomerId: 4,
    tips: 0,
    served: 0,
    restaurantLevel: 1,
    workerCount: 0,
    upgrades: { oven: 0, price: 0, storage: 0 },
    lastCustomerAt: now,
    lastWorkerAt: now,
    log: ["Welcome! Start by picking up a basket of fresh supplies."],
  };
}

function addLogEntry(state, message) {
  state.log.unshift(message);
  state.log = state.log.slice(0, MAX_LOG_ENTRIES);
}

function pizzaPrice(state) {
  return 24 + state.upgrades.price * 8;
}

function bakeDuration(state) {
  return Math.max(MIN_BAKE_MS, BASE_BAKE_MS - state.upgrades.oven * 400);
}

function ovenCapacity(state) {
  return 1 + state.upgrades.oven;
}

function pantryCapacity(state) {
  return 9 + state.upgrades.storage * 3;
}

function finishBaking(state, now) {
  const finished = state.baking.filter((pizza) => pizza.readyAt <= now);
  if (finished.length === 0) return;
  state.baking = state.baking.filter((pizza) => pizza.readyAt > now);
  state.readyPizzas += finished.length;
}

function addCustomers(state, now) {
  const arrivals = Math.min(
    20,
    Math.floor((now - state.lastCustomerAt) / CUSTOMER_INTERVAL_MS),
  );
  if (arrivals <= 0) return;
  const colors = ["coral", "blue", "gold", "green"];
  for (
    let index = 0;
    index < arrivals && state.customers.length < MAX_CUSTOMERS;
    index += 1
  ) {
    state.customers.push({
      id: `guest-${state.nextCustomerId}`,
      color: colors[state.nextCustomerId % colors.length],
    });
    state.nextCustomerId += 1;
  }
  state.lastCustomerAt += arrivals * CUSTOMER_INTERVAL_MS;
}

function consumeIngredients(state) {
  for (const key of ["dough", "tomato", "cheese"]) {
    state.ingredients[key] -= 1;
  }
}

function runWorkers(state, now) {
  if (state.workerCount === 0) {
    state.lastWorkerAt = now;
    return;
  }
  const cycles = Math.min(
    20,
    Math.floor((now - state.lastWorkerAt) / WORKER_INTERVAL_MS),
  );
  for (let index = 0; index < cycles; index += 1) {
    const cycleAt = state.lastWorkerAt + (index + 1) * WORKER_INTERVAL_MS;
    const hasIngredients = Object.values(state.ingredients).every(
      (amount) => amount > 0,
    );
    if (hasIngredients && state.baking.length < ovenCapacity(state)) {
      consumeIngredients(state);
      state.baking.push({
        id: `chef-pizza-${cycleAt}`,
        readyAt: cycleAt + bakeDuration(state),
      });
    }
  }
  if (cycles > 0) state.lastWorkerAt += cycles * WORKER_INTERVAL_MS;
}

function advancePizzaState(state, now = Date.now()) {
  const nextState = structuredClone(state);
  finishBaking(nextState, now);
  addCustomers(nextState, now);
  runWorkers(nextState, now);
  finishBaking(nextState, now);
  return nextState;
}

function applyPizzaAction(state, action, options = {}) {
  if (!ACTIONS.includes(action)) {
    throw new PizzaRuleError(
      "invalid_action",
      "Choose a supported restaurant action.",
    );
  }
  const now = options.now ?? Date.now();
  const nextState = advancePizzaState(state, now);
  const idFactory = options.idFactory || (() => `pizza-${now}`);

  switch (action) {
    case "collect": {
      const capacity = pantryCapacity(nextState);
      if (
        Object.values(nextState.ingredients).every(
          (amount) => amount >= capacity,
        )
      ) {
        throw new PizzaRuleError(
          "pantry_full",
          "The pantry is full. Make some pizzas first.",
        );
      }
      const batch = 3 + nextState.upgrades.storage;
      for (const key of Object.keys(nextState.ingredients)) {
        nextState.ingredients[key] = Math.min(
          capacity,
          nextState.ingredients[key] + batch,
        );
      }
      addLogEntry(nextState, `Picked up ${batch} fresh ingredient sets.`);
      break;
    }
    case "prep":
      if (!Object.values(nextState.ingredients).every((amount) => amount > 0)) {
        throw new PizzaRuleError(
          "insufficient_ingredients",
          "Pick up dough, tomato, and cheese first.",
        );
      }
      consumeIngredients(nextState);
      nextState.prepared += 1;
      addLogEntry(nextState, "Made a fresh pizza and stacked it for the oven.");
      break;
    case "bake":
      if (nextState.prepared < 1) {
        throw new PizzaRuleError(
          "no_prepared_pizza",
          "Make a pizza at the preparation counter first.",
        );
      }
      if (nextState.baking.length >= ovenCapacity(nextState)) {
        throw new PizzaRuleError(
          "oven_full",
          "The oven is full. Give those pizzas a moment to bake.",
        );
      }
      nextState.prepared -= 1;
      nextState.baking.push({
        id: idFactory(),
        readyAt: now + bakeDuration(nextState),
      });
      addLogEntry(nextState, "Put a pizza in the oven. It will be ready soon!");
      break;
    case "serve":
      if (nextState.readyPizzas < 1) {
        throw new PizzaRuleError(
          "no_ready_pizza",
          "Wait for a golden pizza to come out of the oven.",
        );
      }
      if (nextState.customers.length < 1) {
        throw new PizzaRuleError(
          "no_customers",
          "The next guest is on the way.",
        );
      }
      nextState.readyPizzas -= 1;
      nextState.customers.shift();
      nextState.served += 1;
      nextState.tips += pizzaPrice(nextState);
      addLogEntry(
        nextState,
        `Served a happy guest. ${pizzaPrice(nextState)} coins are waiting at the register.`,
      );
      break;
    case "collectTips": {
      if (nextState.tips < 1) {
        throw new PizzaRuleError(
          "no_tips",
          "Serve a guest before collecting the register cash.",
        );
      }
      const collected = nextState.tips;
      nextState.tips = 0;
      nextState.coins += collected;
      addLogEntry(nextState, `Collected ${collected} coins from the register.`);
      break;
    }
    case "upgrade": {
      const upgrade = UPGRADES[options.upgradeId];
      if (!upgrade) {
        throw new PizzaRuleError(
          "upgrade_not_found",
          "Choose an available restaurant upgrade.",
        );
      }
      const level = nextState.upgrades[options.upgradeId];
      if (level >= upgrade.maxLevel) {
        throw new PizzaRuleError(
          "upgrade_maxed",
          `${upgrade.label} is already at its highest level.`,
        );
      }
      const cost = upgrade.baseCost * (level + 1);
      if (nextState.coins < cost) {
        throw new PizzaRuleError(
          "insufficient_coins",
          `You need ${cost} coins for that upgrade.`,
        );
      }
      nextState.coins -= cost;
      nextState.upgrades[options.upgradeId] += 1;
      nextState.restaurantLevel += 1;
      addLogEntry(nextState, `${upgrade.label} reached level ${level + 1}.`);
      break;
    }
    case "hire": {
      if (nextState.workerCount >= MAX_WORKERS) {
        throw new PizzaRuleError(
          "worker_limit",
          "Your kitchen crew is already complete.",
        );
      }
      const cost = 140 + nextState.workerCount * 100;
      if (nextState.coins < cost) {
        throw new PizzaRuleError(
          "insufficient_coins",
          `You need ${cost} coins to hire the next chef.`,
        );
      }
      nextState.coins -= cost;
      nextState.workerCount += 1;
      nextState.restaurantLevel += 1;
      nextState.lastWorkerAt = now;
      addLogEntry(nextState, "A cheerful chef joined your kitchen crew.");
      break;
    }
    case "tick":
      break;
  }

  return nextState;
}

function isSafeCount(value, maximum = 1_000_000_000) {
  return Number.isSafeInteger(value) && value >= 0 && value <= maximum;
}

function isPizzaState(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  if (
    !isSafeCount(value.coins) ||
    !isSafeCount(value.prepared) ||
    !isSafeCount(value.readyPizzas) ||
    !isSafeCount(value.tips) ||
    !isSafeCount(value.served) ||
    !isSafeCount(value.restaurantLevel, 20) ||
    !isSafeCount(value.workerCount, MAX_WORKERS) ||
    !isSafeCount(value.nextCustomerId) ||
    !Number.isFinite(value.lastCustomerAt) ||
    !Number.isFinite(value.lastWorkerAt)
  ) {
    return false;
  }
  if (
    !value.ingredients ||
    !["cheese", "dough", "tomato"].every((key) =>
      isSafeCount(value.ingredients[key], 100),
    )
  ) {
    return false;
  }
  if (
    !value.upgrades ||
    !Object.keys(UPGRADES).every((key) =>
      isSafeCount(value.upgrades[key], UPGRADES[key].maxLevel),
    )
  ) {
    return false;
  }
  return (
    Array.isArray(value.baking) &&
    value.baking.length <= 20 &&
    value.baking.every(
      (pizza) =>
        typeof pizza?.id === "string" &&
        pizza.id.length <= 100 &&
        Number.isFinite(pizza.readyAt),
    ) &&
    Array.isArray(value.customers) &&
    value.customers.length <= MAX_CUSTOMERS &&
    value.customers.every(
      (customer) =>
        /^guest-[0-9]+$/.test(customer?.id) &&
        typeof customer.color === "string" &&
        customer.color.length <= 20,
    ) &&
    Array.isArray(value.log) &&
    value.log.length <= MAX_LOG_ENTRIES &&
    value.log.every((entry) => typeof entry === "string" && entry.length <= 300)
  );
}

module.exports = {
  ACTIONS,
  BASE_BAKE_MS,
  CUSTOMER_INTERVAL_MS,
  MAX_LOG_ENTRIES,
  MAX_WORKERS,
  PizzaRuleError,
  UPGRADES,
  WORKER_INTERVAL_MS,
  advancePizzaState,
  applyPizzaAction,
  bakeDuration,
  createPizzaState,
  isPizzaState,
  ovenCapacity,
  pantryCapacity,
  pizzaPrice,
};
