const animalCatalog = require("../content/animals");
const gamePacks = require("../content/gamePacks");
const farmLogic = require("./farmLogic");
const pizzaLogic = require("./pizzaLogic");

const GAME_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const FARM_SIMPLE_ACTIONS = new Set(["plant", "process", "collectPoop"]);
const PIZZA_SIMPLE_ACTIONS = new Set([
  "collect",
  "prep",
  "bake",
  "serve",
  "collectTips",
  "hire",
  "tick",
]);

function hasExactKeys(body, keys) {
  const actual = Object.keys(body).sort();
  const expected = [...keys].sort();
  return (
    actual.length === expected.length &&
    expected.every((key, index) => key === actual[index])
  );
}

function validObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function validEntityId(value) {
  return typeof value === "string" && /^[a-zA-Z0-9-]{1,80}$/.test(value);
}

function validFarmAction(body) {
  if (
    !validObject(body) ||
    typeof body.action !== "string" ||
    !farmLogic.ACTIONS.includes(body.action)
  ) {
    return false;
  }
  if (FARM_SIMPLE_ACTIONS.has(body.action)) {
    return hasExactKeys(body, ["action"]);
  }
  if (body.action === "feed" || body.action === "sell") {
    return (
      hasExactKeys(body, ["action", "animalId"]) && validEntityId(body.animalId)
    );
  }
  if (body.action === "harvest" || body.action === "fertilize") {
    return (
      hasExactKeys(body, ["action", "plotId"]) && validEntityId(body.plotId)
    );
  }
  if (body.action === "buy") {
    return (
      hasExactKeys(body, ["action", "breedId"]) && validEntityId(body.breedId)
    );
  }
  return (
    body.action === "breed" &&
    hasExactKeys(body, ["action", "parentIds"]) &&
    Array.isArray(body.parentIds) &&
    body.parentIds.length === 2 &&
    body.parentIds.every(validEntityId)
  );
}

function validPizzaAction(body) {
  if (
    !validObject(body) ||
    typeof body.action !== "string" ||
    !pizzaLogic.ACTIONS.includes(body.action)
  ) {
    return false;
  }
  if (PIZZA_SIMPLE_ACTIONS.has(body.action)) {
    return hasExactKeys(body, ["action"]);
  }
  return (
    body.action === "upgrade" &&
    hasExactKeys(body, ["action", "upgradeId"]) &&
    Object.hasOwn(pizzaLogic.UPGRADES, body.upgradeId)
  );
}

const gameRegistry = Object.freeze({
  "poodle-farm": Object.freeze({
    pack: gamePacks["poodle-farm"],
    catalog: animalCatalog,
    createState: farmLogic.createFarmState,
    advanceState: farmLogic.advanceFarmState,
    applyAction: farmLogic.applyAction,
    validAction: validFarmAction,
    isRuleError: (error) => error instanceof farmLogic.GameRuleError,
  }),
  "pizza-shop": Object.freeze({
    pack: gamePacks["pizza-shop"],
    catalog: [],
    createState: pizzaLogic.createPizzaState,
    advanceState: pizzaLogic.advancePizzaState,
    applyAction: pizzaLogic.applyPizzaAction,
    validAction: validPizzaAction,
    isRuleError: (error) => error instanceof pizzaLogic.PizzaRuleError,
  }),
});

function getGameRuntime(gameId) {
  if (!GAME_ID_PATTERN.test(gameId || "")) return undefined;
  return gameRegistry[gameId];
}

module.exports = { GAME_ID_PATTERN, gameRegistry, getGameRuntime };
