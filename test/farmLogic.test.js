const test = require("node:test");
const assert = require("node:assert/strict");
const {
  ADULT_AGE_MONTHS,
  ANGRY_AFTER_MS,
  CROP_GROW_MS,
  GameRuleError,
  MAX_LOG_ENTRIES,
  SLEEP_AFTER_MS,
  advanceFarmState,
  applyAction,
  createFarmState,
} = require("../src/game/farmLogic");

test("planting spends coins and starts three empty plots without mutating input", () => {
  const initial = createFarmState();
  const next = applyAction(initial, "plant", { now: 1_000 });

  assert.equal(next.coins, 130);
  assert.equal(next.crops, 0);
  assert.deepEqual(
    next.plots.slice(6, 9).map(({ status, plantedAt, readyAt }) => ({
      status,
      plantedAt,
      readyAt,
    })),
    Array.from({ length: 3 }, () => ({
      status: "growing",
      plantedAt: 1_000,
      readyAt: 1_000 + CROP_GROW_MS,
    })),
  );
  assert.equal(initial.coins, 140);
  assert.equal(initial.plots[6].status, "empty");
});

test("planting rejects insufficient coins and a full garden", () => {
  assert.throws(
    () => applyAction({ ...createFarmState(), coins: 9 }, "plant"),
    (error) => error.code === "insufficient_coins",
  );
  const full = createFarmState();
  full.plots.forEach((plot) => {
    plot.status = "ready";
  });
  assert.throws(
    () => applyAction(full, "plant"),
    (error) => error.code === "no_empty_plots",
  );
});

test("harvesting removes one ripe plant and adds one corn cob", () => {
  const initial = createFarmState();
  const next = applyAction(initial, "harvest", { plotId: "plot-1" });
  assert.equal(next.crops, 1);
  assert.deepEqual(next.plots[0], {
    id: "plot-1",
    status: "empty",
    plantedAt: null,
    readyAt: null,
    fertilized: false,
  });
});

test("growing plots mature with time and reject early harvesting", () => {
  const planted = applyAction(createFarmState(), "plant", { now: 1_000 });
  assert.throws(
    () => applyAction(planted, "harvest", { plotId: "plot-7", now: 2_000 }),
    (error) => error.code === "crop_not_ready",
  );
  const grown = advanceFarmState(planted, 1_000 + CROP_GROW_MS);
  assert.equal(grown.plots[6].status, "ready");
  assert.equal(planted.plots[6].status, "growing");
});

test("manure accelerates a growing plot and cannot be reused", () => {
  const planted = applyAction(createFarmState(), "plant", { now: 1_000 });
  planted.manure = 1;
  const fertilized = applyAction(planted, "fertilize", {
    plotId: "plot-7",
    now: 2_000,
  });
  assert.equal(fertilized.manure, 0);
  assert.equal(fertilized.plots[6].fertilized, true);
  assert.equal(fertilized.plots[6].readyAt, 12_150);
  assert.throws(
    () =>
      applyAction(fertilized, "fertilize", {
        plotId: "plot-7",
        now: 2_100,
      }),
    (error) => error.code === "insufficient_manure",
  );
});

test("processing harvested corn creates two puppy feeds", () => {
  const next = applyAction(createFarmState(), "process");
  assert.equal(next.feed, 4);
  assert.equal(next.plots[0].status, "empty");

  const stored = createFarmState();
  stored.crops = 1;
  stored.plots.forEach((plot) => {
    plot.status = "empty";
  });
  const fromInventory = applyAction(stored, "process");
  assert.equal(fromInventory.crops, 0);
  assert.throws(
    () => applyAction({ ...stored, crops: 0 }, "process"),
    (error) => error.code === "insufficient_crops",
  );
});

test("feeding grows the selected puppy and every second meal creates poop", () => {
  const once = applyAction(createFarmState({ now: 100 }), "feed", {
    animalId: "poppy",
    now: 1_000,
  });
  assert.equal(once.feed, 1);
  assert.equal(once.animals[0].ageMonths, 3);
  assert.equal(once.poop, 0);
  assert.equal(once.animals[0].lastFedAt, 1_000);
  assert.equal(once.animals[0].mood, "Dancing after dinner");
  const twice = applyAction(once, "feed", { animalId: "poppy" });
  assert.equal(twice.animals[0].ageMonths, 6);
  assert.equal(twice.poop, 1);
});

test("an unfed poodle becomes sleepy and then angry", () => {
  const initial = createFarmState({ now: 1_000 });
  const sleepy = advanceFarmState(initial, 1_000 + SLEEP_AFTER_MS);
  assert.equal(sleepy.animals[0].mood, "Sleepy");
  const angry = advanceFarmState(initial, 1_000 + ANGRY_AFTER_MS);
  assert.equal(angry.animals[0].mood, "Angry and hungry");
});

test("feeding validates feed inventory and the selected animal", () => {
  assert.throws(
    () =>
      applyAction({ ...createFarmState(), feed: 0 }, "feed", {
        animalId: "poppy",
      }),
    (error) => error.code === "insufficient_feed",
  );
  assert.throws(
    () => applyAction(createFarmState(), "feed", { animalId: "missing" }),
    (error) => error.code === "animal_not_found",
  );
});

test("poop can be collected as manure and a small coin reward", () => {
  const state = { ...createFarmState(), poop: 1 };
  const next = applyAction(state, "collectPoop");
  assert.deepEqual(
    { coins: next.coins, poop: next.poop, manure: next.manure },
    { coins: 145, poop: 0, manure: 1 },
  );
  assert.throws(
    () => applyAction(createFarmState(), "collectPoop"),
    (error) => error.code === "no_poop",
  );
});

test("buying adds a tiny apricot poodle at the exact price", () => {
  const next = applyAction(createFarmState(), "buy", {
    breedId: "apricot-poodle",
    idFactory: () => "biscuit-1",
  });
  assert.equal(next.coins, 20);
  assert.deepEqual(
    {
      id: next.animals[1].id,
      breed: next.animals[1].breed,
      ageMonths: next.animals[1].ageMonths,
    },
    { id: "biscuit-1", breed: "Apricot Poodle", ageMonths: 0 },
  );
});

test("buying validates catalog breeds and available coins", () => {
  assert.throws(
    () => applyAction(createFarmState(), "buy", { breedId: "unknown" }),
    (error) => error.code === "breed_not_available",
  );
  assert.throws(
    () =>
      applyAction({ ...createFarmState(), coins: 119 }, "buy", {
        breedId: "apricot-poodle",
      }),
    (error) => error.code === "insufficient_coins",
  );
  const bought = applyAction(createFarmState(), "buy", {
    breedId: "apricot-poodle",
    idFactory: () => "biscuit-1",
  });
  assert.throws(
    () => applyAction(bought, "buy", { breedId: "apricot-poodle" }),
    (error) => error.code === "breed_already_owned",
  );
});

function adultPairState() {
  const state = applyAction(createFarmState(), "buy", {
    breedId: "apricot-poodle",
    idFactory: () => "biscuit-1",
  });
  state.animals.forEach((animal) => {
    animal.ageMonths = ADULT_AGE_MONTHS;
  });
  state.feed = 3;
  return state;
}

test("drag-compatible breeding creates a random litter of baby hybrids", () => {
  let id = 0;
  const next = applyAction(adultPairState(), "breed", {
    parentIds: ["poppy", "biscuit-1"],
    random: () => 0.99,
    idFactory: () => `hybrid-${++id}`,
  });
  assert.equal(next.feed, 2);
  assert.equal(next.animals.length, 5);
  assert.deepEqual(
    next.animals
      .slice(2)
      .map(({ ageMonths, rarity }) => ({ ageMonths, rarity })),
    Array.from({ length: 3 }, () => ({ ageMonths: 0, rarity: "rare" })),
  );
});

test("white and chocolate parents can have solid or two-color babies", () => {
  let state = { ...createFarmState(), coins: 500 };
  state = applyAction(state, "buy", {
    breedId: "white-poodle",
    idFactory: () => "mochi-1",
  });
  state = applyAction(state, "buy", {
    breedId: "chocolate-poodle",
    idFactory: () => "truffle-1",
  });
  state.animals.forEach((animal) => {
    animal.ageMonths = ADULT_AGE_MONTHS;
  });
  state.feed = 2;
  const rolls = [0.99, 0.1, 0.5, 0.9];
  let id = 0;
  const bred = applyAction(state, "breed", {
    parentIds: ["mochi-1", "truffle-1"],
    random: () => rolls.shift(),
    idFactory: () => `color-pup-${++id}`,
  });

  assert.deepEqual(
    bred.animals.slice(-3).map(({ coat, coatColors }) => ({
      coat,
      coatColors,
    })),
    [
      { coat: "white", coatColors: ["white"] },
      { coat: "chocolate", coatColors: ["chocolate"] },
      {
        coat: "white-and-chocolate",
        coatColors: ["white", "chocolate"],
      },
    ],
  );
});

test("breeding requires distinct adult poodles from different breeds", () => {
  const young = adultPairState();
  young.animals[0].ageMonths = 9;
  assert.throws(
    () => applyAction(young, "breed", { parentIds: ["poppy", "biscuit-1"] }),
    (error) => error.code === "parents_too_young",
  );
  const sameBreed = adultPairState();
  sameBreed.animals[1].breedId = "toy-poodle";
  assert.throws(
    () =>
      applyAction(sameBreed, "breed", { parentIds: ["poppy", "biscuit-1"] }),
    (error) => error.code === "different_breed_required",
  );
  assert.throws(
    () =>
      applyAction(adultPairState(), "breed", { parentIds: ["poppy", "poppy"] }),
    (error) => error.code === "invalid_parents",
  );
});

test("selling a selected grown poodle earns its adult market value", () => {
  const bred = applyAction(adultPairState(), "breed", {
    parentIds: ["poppy", "biscuit-1"],
    random: () => 0,
    idFactory: () => "hybrid-1",
  });
  assert.throws(
    () => applyAction(bred, "sell", { animalId: "hybrid-1" }),
    (error) => error.code === "animal_too_young_to_sell",
  );
  bred.animals[2].ageMonths = ADULT_AGE_MONTHS;
  const sold = applyAction(bred, "sell", { animalId: "hybrid-1" });
  assert.equal(sold.coins, 210);
  assert.deepEqual(
    sold.animals.map((animal) => animal.id),
    ["poppy", "biscuit-1"],
  );
});

test("the market sells multiple newborn breeds and keeps one farm poodle", () => {
  const funded = { ...createFarmState(), coins: 200 };
  const bought = applyAction(funded, "buy", {
    breedId: "white-poodle",
    idFactory: () => "mochi-1",
  });
  assert.deepEqual(
    {
      coins: bought.coins,
      name: bought.animals[1].name,
      breed: bought.animals[1].breed,
      ageMonths: bought.animals[1].ageMonths,
      salePrice: bought.animals[1].salePrice,
    },
    {
      coins: 55,
      name: "Mochi",
      breed: "White Poodle",
      ageMonths: 0,
      salePrice: 180,
    },
  );

  const onlyPoppy = createFarmState();
  onlyPoppy.animals[0].ageMonths = ADULT_AGE_MONTHS;
  assert.throws(
    () => applyAction(onlyPoppy, "sell", { animalId: "poppy" }),
    (error) => error.code === "last_animal_required",
  );
});

test("unknown actions and plot IDs are rejected and logs stay bounded", () => {
  assert.throws(
    () => applyAction(createFarmState(), "dance"),
    (error) =>
      error instanceof GameRuleError && error.code === "invalid_action",
  );
  assert.throws(
    () => applyAction(createFarmState(), "harvest", { plotId: "missing" }),
    (error) => error.code === "plot_not_found",
  );

  let state = { ...createFarmState(), crops: MAX_LOG_ENTRIES + 3 };
  for (let index = 0; index < MAX_LOG_ENTRIES + 3; index += 1) {
    state = applyAction(state, "process");
  }
  assert.equal(state.log.length, MAX_LOG_ENTRIES);
});
