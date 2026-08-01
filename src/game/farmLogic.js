const animalCatalog = require("../content/animals");

const ACTIONS = Object.freeze([
  "plant",
  "harvest",
  "fertilize",
  "process",
  "feed",
  "collectPoop",
  "buy",
  "breed",
  "sell",
]);
const MAX_LOG_ENTRIES = 8;
const PLOT_COUNT = 18;
const STARTING_READY_PLOTS = 6;
const CROP_GROW_MS = 30_000;
const FERTILIZED_GROW_FACTOR = 0.35;
const ADULT_AGE_MONTHS = 12;
const AGE_PER_FEED_MONTHS = 3;
const POOP_COIN_REWARD = 5;
const SLEEP_AFTER_MS = 45_000;
const ANGRY_AFTER_MS = 90_000;
const PURCHASES = Object.freeze(
  Object.fromEntries(
    animalCatalog
      .filter((breed) => breed.purchasable)
      .map((breed) => [
        breed.id,
        Object.freeze({
          breedId: breed.id,
          breed: breed.name,
          name: breed.puppyName,
          price: breed.price,
          salePrice: breed.adultSalePrice,
          rarity: breed.rarity,
          coat: breed.coat,
        }),
      ]),
  ),
);
const SALE_PRICES = Object.freeze(
  Object.fromEntries(
    animalCatalog.map((breed) => [breed.id, breed.adultSalePrice]),
  ),
);

class GameRuleError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "GameRuleError";
    this.code = code;
  }
}

function createRandomId() {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi?.randomUUID) return cryptoApi.randomUUID();
  if (cryptoApi?.getRandomValues) {
    const bytes = cryptoApi.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0"));
    return `${hex.slice(0, 4).join("")}-${hex.slice(4, 6).join("")}-${hex.slice(6, 8).join("")}-${hex.slice(8, 10).join("")}-${hex.slice(10).join("")}`;
  }
  return `animal-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

function createAnimal(overrides) {
  return {
    id: overrides.id,
    name: overrides.name,
    type: overrides.type || "Poodle",
    breedId: overrides.breedId,
    breed: overrides.breed,
    coat: overrides.coat,
    coatColors: overrides.coatColors || [overrides.coat],
    ageMonths: overrides.ageMonths || 0,
    feedings: overrides.feedings || 0,
    mood: overrides.mood || "Tiny and curious",
    rarity: overrides.rarity || "common",
    salePrice: overrides.salePrice || SALE_PRICES[overrides.breedId] || 190,
    foundation: Boolean(overrides.foundation),
    generation: overrides.generation || 0,
    parents: overrides.parents || [],
    lastFedAt: overrides.lastFedAt ?? Date.now(),
  };
}

function createFarmState(options = {}) {
  const now = options.now ?? Date.now();
  return {
    coins: 140,
    crops: 0,
    feed: 2,
    manure: 0,
    poop: 0,
    animals: [
      createAnimal({
        id: "poppy",
        name: "Poppy",
        breedId: "toy-poodle",
        breed: "Toy Poodle",
        coat: "black-silver",
        salePrice: SALE_PRICES["toy-poodle"],
        foundation: true,
        lastFedAt: now,
      }),
    ],
    plots: Array.from({ length: PLOT_COUNT }, (_, index) => ({
      id: `plot-${index + 1}`,
      status: index < STARTING_READY_PLOTS ? "ready" : "empty",
      plantedAt: null,
      readyAt: null,
      fertilized: false,
    })),
    log: ["Welcome! Harvest corn and help baby Poppy grow."],
  };
}

function addLogEntry(state, message) {
  state.log.unshift(message);
  state.log = state.log.slice(0, MAX_LOG_ENTRIES);
}

function advanceFarmState(state, now = Date.now()) {
  const nextState = structuredClone(state);
  for (const plot of nextState.plots || []) {
    if (plot.status === "growing" && plot.readyAt <= now) {
      plot.status = "ready";
    }
  }
  for (const animal of nextState.animals || []) {
    const hungryFor = now - animal.lastFedAt;
    if (hungryFor >= ANGRY_AFTER_MS) animal.mood = "Angry and hungry";
    else if (hungryFor >= SLEEP_AFTER_MS) animal.mood = "Sleepy";
  }
  return nextState;
}

function requireAnimal(state, animalId) {
  const animal = state.animals.find((candidate) => candidate.id === animalId);
  if (!animal) {
    throw new GameRuleError("animal_not_found", "Choose one of your poodles.");
  }
  return animal;
}

function requirePlot(state, plotId) {
  const plot = state.plots.find((candidate) => candidate.id === plotId);
  if (!plot) {
    throw new GameRuleError("plot_not_found", "Choose a valid corn plot.");
  }
  return plot;
}

function applyAction(state, action, options = {}) {
  if (!ACTIONS.includes(action)) {
    throw new GameRuleError(
      "invalid_action",
      "Choose a supported farm action.",
    );
  }

  const now = options.now ?? Date.now();
  const nextState = advanceFarmState(state, now);
  const idFactory = options.idFactory || createRandomId;
  const random = options.random || Math.random;

  switch (action) {
    case "plant": {
      if (nextState.coins < 10) {
        throw new GameRuleError(
          "insufficient_coins",
          "You need 10 coins to plant corn.",
        );
      }
      const emptyPlots = nextState.plots
        .filter((plot) => plot.status === "empty")
        .slice(0, 3);
      if (emptyPlots.length === 0) {
        throw new GameRuleError(
          "no_empty_plots",
          "Harvest some ripe corn before planting again.",
        );
      }
      nextState.coins -= 10;
      for (const plot of emptyPlots) {
        plot.status = "growing";
        plot.plantedAt = now;
        plot.readyAt = now + CROP_GROW_MS;
        plot.fertilized = false;
      }
      addLogEntry(
        nextState,
        `Planted ${emptyPlots.length} corn plant${emptyPlots.length === 1 ? "" : "s"}.`,
      );
      break;
    }
    case "harvest": {
      const plot = requirePlot(nextState, options.plotId);
      if (plot.status !== "ready") {
        throw new GameRuleError(
          "crop_not_ready",
          "That corn is still growing.",
        );
      }
      plot.status = "empty";
      plot.plantedAt = null;
      plot.readyAt = null;
      plot.fertilized = false;
      nextState.crops += 1;
      addLogEntry(nextState, "Picked one ripe corn cob.");
      break;
    }
    case "fertilize": {
      const plot = requirePlot(nextState, options.plotId);
      if (nextState.manure < 1) {
        throw new GameRuleError(
          "insufficient_manure",
          "Collect Poppy's poop before fertilizing corn.",
        );
      }
      if (plot.status !== "growing" || plot.fertilized) {
        throw new GameRuleError(
          "plot_not_fertilizable",
          "Choose an unfertilized growing corn plant.",
        );
      }
      nextState.manure -= 1;
      plot.fertilized = true;
      plot.readyAt =
        now + Math.ceil((plot.readyAt - now) * FERTILIZED_GROW_FACTOR);
      addLogEntry(nextState, "Fertilized corn will grow much faster.");
      break;
    }
    case "process": {
      const ripePlot = nextState.plots.find((plot) => plot.status === "ready");
      if (!ripePlot && nextState.crops < 1) {
        throw new GameRuleError(
          "insufficient_crops",
          "Grow a ripe corn plant before making feed.",
        );
      }
      if (ripePlot) {
        ripePlot.status = "empty";
        ripePlot.plantedAt = null;
        ripePlot.readyAt = null;
        ripePlot.fertilized = false;
      } else {
        nextState.crops -= 1;
      }
      nextState.feed += 2;
      addLogEntry(
        nextState,
        "A ripe corn plant became two puppy feed portions.",
      );
      break;
    }
    case "feed": {
      if (nextState.feed < 1) {
        throw new GameRuleError(
          "insufficient_feed",
          "You need one feed portion for that puppy.",
        );
      }
      const animal = requireAnimal(nextState, options.animalId);
      nextState.feed -= 1;
      animal.feedings += 1;
      animal.ageMonths += AGE_PER_FEED_MONTHS;
      animal.lastFedAt = now;
      animal.mood = "Dancing after dinner";
      if (animal.feedings % 2 === 0) nextState.poop += 1;
      addLogEntry(
        nextState,
        `${animal.name} ate, grew to ${animal.ageMonths} months, and feels loved.`,
      );
      break;
    }
    case "collectPoop":
      if (nextState.poop < 1) {
        throw new GameRuleError(
          "no_poop",
          "There is no puppy poop to collect.",
        );
      }
      nextState.poop -= 1;
      nextState.manure += 1;
      nextState.coins += POOP_COIN_REWARD;
      addLogEntry(
        nextState,
        `Collected manure for the corn garden and earned ${POOP_COIN_REWARD} coins.`,
      );
      break;
    case "buy": {
      const purchase = PURCHASES[options.breedId];
      if (!purchase) {
        throw new GameRuleError(
          "breed_not_available",
          "Choose an available poodle breed.",
        );
      }
      if (
        nextState.animals.some((animal) => animal.breedId === purchase.breedId)
      ) {
        throw new GameRuleError(
          "breed_already_owned",
          `${purchase.name} already lives on this farm.`,
        );
      }
      if (nextState.coins < purchase.price) {
        throw new GameRuleError(
          "insufficient_coins",
          `You need ${purchase.price} coins for this puppy.`,
        );
      }
      nextState.coins -= purchase.price;
      nextState.animals.push(
        createAnimal({
          id: idFactory(),
          name: purchase.name,
          breedId: purchase.breedId,
          breed: purchase.breed,
          coat: purchase.coat,
          rarity: purchase.rarity,
          salePrice: purchase.salePrice,
          foundation: true,
          lastFedAt: now,
        }),
      );
      addLogEntry(
        nextState,
        `${purchase.name} joined the farm as a tiny puppy.`,
      );
      break;
    }
    case "breed": {
      const parentIds = options.parentIds;
      if (
        !Array.isArray(parentIds) ||
        parentIds.length !== 2 ||
        parentIds[0] === parentIds[1]
      ) {
        throw new GameRuleError(
          "invalid_parents",
          "Drag two different adult poodles together.",
        );
      }
      const parents = parentIds.map((id) => requireAnimal(nextState, id));
      if (parents.some((animal) => animal.ageMonths < ADULT_AGE_MONTHS)) {
        throw new GameRuleError(
          "parents_too_young",
          "Both poodles must be at least one year old.",
        );
      }
      if (parents[0].breedId === parents[1].breedId) {
        throw new GameRuleError(
          "different_breed_required",
          "Choose two adult poodles from different breeds.",
        );
      }
      if (nextState.feed < 1) {
        throw new GameRuleError(
          "insufficient_feed",
          "You need one feed portion before breeding.",
        );
      }
      nextState.feed -= 1;
      const litterSize = 1 + Math.floor(random() * 3);
      for (let index = 0; index < litterSize; index += 1) {
        const parentCoats = [parents[0].coat, parents[1].coat];
        const colorRoll = random();
        const coatColors =
          parentCoats[0] === parentCoats[1]
            ? [parentCoats[0]]
            : colorRoll < 1 / 3
              ? [parentCoats[0]]
              : colorRoll < 2 / 3
                ? [parentCoats[1]]
                : parentCoats;
        nextState.animals.push(
          createAnimal({
            id: idFactory(),
            name: `${parents[0].name}-${parents[1].name} pup ${index + 1}`,
            type: "Hybrid Poodle",
            breedId: `hybrid-${parents[0].breedId}-${parents[1].breedId}`,
            breed: `${parents[0].breed} × ${parents[1].breed}`,
            coat: coatColors.join("-and-"),
            coatColors,
            rarity: "rare",
            salePrice: SALE_PRICES["hybrid-poodle"],
            generation:
              Math.max(...parents.map((parent) => parent.generation)) + 1,
            parents: parentIds,
            lastFedAt: now,
          }),
        );
      }
      addLogEntry(
        nextState,
        `${parents[0].name} and ${parents[1].name} welcomed ${litterSize} hybrid ${litterSize === 1 ? "baby" : "babies"}.`,
      );
      break;
    }
    case "sell": {
      const animal = requireAnimal(nextState, options.animalId);
      if (animal.ageMonths < ADULT_AGE_MONTHS) {
        throw new GameRuleError(
          "animal_too_young_to_sell",
          `${animal.name} must be one year old before being sold.`,
        );
      }
      if (nextState.animals.length <= 1) {
        throw new GameRuleError(
          "last_animal_required",
          "Keep at least one poodle on the farm.",
        );
      }
      nextState.animals = nextState.animals.filter(
        (candidate) => candidate.id !== animal.id,
      );
      nextState.coins += animal.salePrice;
      addLogEntry(
        nextState,
        `Sold ${animal.name} for ${animal.salePrice} coins.`,
      );
      break;
    }
  }

  return nextState;
}

const defaultState = createFarmState();

module.exports = {
  ACTIONS,
  ADULT_AGE_MONTHS,
  AGE_PER_FEED_MONTHS,
  ANGRY_AFTER_MS,
  CROP_GROW_MS,
  FERTILIZED_GROW_FACTOR,
  GameRuleError,
  MAX_LOG_ENTRIES,
  PURCHASES,
  POOP_COIN_REWARD,
  SALE_PRICES,
  SLEEP_AFTER_MS,
  advanceFarmState,
  applyAction,
  createFarmState,
  createRandomId,
  defaultState,
};
