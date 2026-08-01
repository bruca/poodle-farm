import { createFarmGame } from "./game/farmScene.js";

const refs = {
  canvas: document.getElementById("game-canvas"),
  loading: document.getElementById("loading-screen"),
  loadingDetail: document.getElementById("loading-detail"),
  coins: document.getElementById("coins"),
  crops: document.getElementById("crops"),
  feed: document.getElementById("feed"),
  manure: document.getElementById("manure"),
  animalCount: document.getElementById("animal-count"),
  animalList: document.getElementById("animal-list"),
  marketList: document.getElementById("market-list"),
  logList: document.getElementById("log-list"),
  status: document.getElementById("status-message"),
  movementStatus: document.getElementById("movement-status"),
  centerPlayer: document.getElementById("center-player"),
  buttons: [...document.querySelectorAll("[data-action]")],
};

let state = {
  coins: 0,
  crops: 0,
  feed: 0,
  manure: 0,
  poop: 0,
  animals: [],
  plots: [],
  log: [],
};
let catalog = [];
let selectedAnimalId = "poppy";
let selectedMarketBreedId = "apricot-poodle";
let busy = false;
let farmLoaded = false;
let farmSettled = false;
let sceneLoaded = false;
let game;

class ApiError extends Error {
  constructor(message, code, status) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }
}

async function requestJson(url, options) {
  const response = await fetch(url, options);
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      payload?.error?.message || "The farm could not complete that request.",
      payload?.error?.code || "request_failed",
      response.status,
    );
  }
  return payload;
}

function setStatus(message, kind = "info") {
  refs.status.textContent = message;
  refs.status.dataset.kind = kind;
}

function finishLoadingWhenReady() {
  if (!farmSettled || !sceneLoaded) return;
  refs.loading.classList.add("is-hidden");
}

function selectedAnimal() {
  return state.animals.find((animal) => animal.id === selectedAnimalId);
}

function marketBreeds() {
  return catalog.filter((breed) => breed.purchasable);
}

function selectedMarketBreed() {
  return marketBreeds().find((breed) => breed.id === selectedMarketBreedId);
}

function unavailableReason(action) {
  if (!farmLoaded) return "Farm state is still loading.";
  if (action === "plant" && state.coins < 10) return "You need 10 coins.";
  if (
    action === "plant" &&
    !state.plots.some((plot) => plot.status === "empty")
  ) {
    return "Harvest ripe corn first.";
  }
  if (
    action === "process" &&
    state.crops < 1 &&
    !state.plots.some((plot) => plot.status === "ready")
  ) {
    return "Grow one ripe corn plant.";
  }
  if (action === "feed" && state.feed < 1) return "You need one feed.";
  if (action === "feed" && !selectedAnimal()) return "Select a poodle.";
  if (action === "buy") {
    const breed = selectedMarketBreed();
    if (!breed) return "Select a puppy at the market.";
    if (state.animals.some((animal) => animal.breedId === breed.id)) {
      return `${breed.puppyName} already lives here.`;
    }
    if (state.coins < breed.price) return `You need ${breed.price} coins.`;
  }
  if (action === "sell") {
    const animal = selectedAnimal();
    if (!animal) return "Select a poodle.";
    if (animal.ageMonths < 12) return `${animal.name} is still a puppy.`;
    if (state.animals.length <= 1) return "Keep one poodle on the farm.";
  }
  return "";
}

function updateControls() {
  const animal = selectedAnimal();
  const feedButton = refs.buttons.find(
    (button) => button.dataset.action === "feed",
  );
  const feedLabel = feedButton?.querySelector("strong");
  if (feedLabel)
    feedLabel.textContent = animal ? `Feed ${animal.name}` : "Feed puppy";
  const buyButton = refs.buttons.find(
    (button) => button.dataset.action === "buy",
  );
  const marketBreed = selectedMarketBreed();
  if (buyButton) {
    buyButton.querySelector("strong").textContent = marketBreed
      ? `Buy ${marketBreed.puppyName}`
      : "Buy puppy";
    buyButton.querySelector("small").textContent = marketBreed
      ? `${marketBreed.price} coins`
      : "Select at market";
  }
  const sellButton = refs.buttons.find(
    (button) => button.dataset.action === "sell",
  );
  if (sellButton) {
    sellButton.querySelector("strong").textContent = animal
      ? `Sell ${animal.name}`
      : "Sell poodle";
    sellButton.querySelector("small").textContent = animal
      ? `+${animal.salePrice} coins as adult`
      : "Select an adult";
  }

  refs.buttons.forEach((button) => {
    const reason = unavailableReason(button.dataset.action);
    button.disabled = busy || Boolean(reason);
    button.title = reason;
    if (reason) button.setAttribute("aria-describedby", "status-message");
    else button.removeAttribute("aria-describedby");
  });
}

function ageDescription(animal) {
  if (animal.ageMonths < 12) return `${animal.ageMonths} months · puppy`;
  const years = Math.floor(animal.ageMonths / 12);
  return `${years} year${years === 1 ? "" : "s"} · adult`;
}

function createAnimalCard(animal) {
  const card = document.createElement("article");
  card.className = "animal-card";
  if (animal.id === selectedAnimalId) card.classList.add("is-selected");

  const select = document.createElement("button");
  select.className = "animal-select";
  select.type = "button";
  select.setAttribute("aria-pressed", String(animal.id === selectedAnimalId));
  select.setAttribute(
    "aria-label",
    `Select ${animal.name}, ${ageDescription(animal)}`,
  );

  const avatar = document.createElement("span");
  avatar.className = "animal-avatar";
  avatar.setAttribute("aria-hidden", "true");
  avatar.textContent = animal.ageMonths < 12 ? "🐶" : "🐩";

  const details = document.createElement("span");
  const name = document.createElement("strong");
  name.textContent = animal.name;
  const description = document.createElement("span");
  description.textContent = `${animal.breed} · ${ageDescription(animal)}`;
  const rarity = document.createElement("small");
  const family = animal.foundation
    ? "Family poodle"
    : `${animal.rarity} generation ${animal.generation}`;
  rarity.textContent = `${family} · Sells for ${animal.salePrice} coins as adult`;
  details.append(name, description, rarity);
  select.append(avatar, details);
  select.addEventListener("click", () => {
    selectedAnimalId = animal.id;
    game?.selectDog(animal.id);
    render();
    setStatus(`${animal.name} selected.`, "success");
  });
  card.append(select);
  const chosen = selectedAnimal();
  if (
    chosen &&
    chosen.id !== animal.id &&
    chosen.ageMonths >= 12 &&
    animal.ageMonths >= 12
  ) {
    const pair = document.createElement("button");
    pair.className = "animal-pair";
    pair.type = "button";
    pair.textContent = `Pair with ${chosen.name}`;
    pair.addEventListener("click", () =>
      performAction("breed", { parentIds: [chosen.id, animal.id] }),
    );
    card.append(pair);
  }
  return card;
}

function createMarketCard(breed) {
  const button = document.createElement("button");
  button.className = "market-puppy";
  button.type = "button";
  button.dataset.coat = breed.coat;
  button.setAttribute(
    "aria-pressed",
    String(breed.id === selectedMarketBreedId),
  );
  button.setAttribute(
    "aria-label",
    `Select ${breed.puppyName}, a newborn ${breed.name}, for ${breed.price} coins`,
  );
  if (breed.id === selectedMarketBreedId) button.classList.add("is-selected");

  const puppy = document.createElement("span");
  puppy.className = "market-puppy-avatar";
  puppy.setAttribute("aria-hidden", "true");
  puppy.textContent = "🐶";
  const name = document.createElement("strong");
  name.textContent = breed.puppyName;
  const details = document.createElement("small");
  details.textContent = `${breed.name} · ${breed.price} coins`;
  button.append(puppy, name, details);
  button.addEventListener("click", () => {
    selectedMarketBreedId = breed.id;
    render();
    setStatus(`${breed.puppyName} selected at the puppy market.`, "success");
  });
  return button;
}

function render() {
  refs.coins.textContent = state.coins;
  refs.crops.textContent = state.crops;
  refs.feed.textContent = state.feed;
  refs.manure.textContent = state.manure;
  refs.animalCount.textContent = state.animals.length;
  refs.animalList.replaceChildren(...state.animals.map(createAnimalCard));
  refs.marketList.replaceChildren(...marketBreeds().map(createMarketCard));

  const logItems = state.log.map((entry) => {
    const item = document.createElement("li");
    item.textContent = entry;
    return item;
  });
  refs.logList.replaceChildren(...logItems);
  updateControls();
}

function actionRequest(action, details = {}) {
  if (action === "feed") {
    return { action, animalId: details.animalId || selectedAnimalId };
  }
  if (action === "harvest" || action === "fertilize") {
    return { action, plotId: details.plotId };
  }
  if (action === "buy") {
    return {
      action,
      breedId: details.breedId || selectedMarketBreedId,
    };
  }
  if (action === "breed") return { action, parentIds: details.parentIds };
  if (action === "sell") {
    return { action, animalId: details.animalId || selectedAnimalId };
  }
  return { action };
}

function actionContext(action, previousState, details) {
  const previousIds = new Set(previousState.animals.map((animal) => animal.id));
  const context = {
    ...details,
    animalId: details.animalId || selectedAnimalId,
    newAnimalIds: state.animals
      .filter((animal) => !previousIds.has(animal.id))
      .map((animal) => animal.id),
  };
  if (action === "plant") {
    context.plotIds = state.plots
      .filter(
        (plot) =>
          plot.status === "growing" &&
          previousState.plots.find((before) => before.id === plot.id)
            ?.status === "empty",
      )
      .map((plot) => plot.id);
  }
  if (action === "process") {
    context.plotId = previousState.plots.find(
      (plot) =>
        plot.status === "ready" &&
        state.plots.find((after) => after.id === plot.id)?.status === "empty",
    )?.id;
  }
  return context;
}

async function loadState() {
  busy = true;
  updateControls();
  setStatus("Loading your farm…");
  refs.loadingDetail.textContent = "Fetching your poodle family";
  try {
    const payload = await requestJson("/api/farm/state");
    state = payload.state;
    catalog = payload.catalog;
    if (!selectedMarketBreed()) {
      selectedMarketBreedId = marketBreeds()[0]?.id || "";
    }
    selectedAnimalId = state.animals[0]?.id || "";
    farmLoaded = true;
    game?.syncFarmState(state);
    setStatus("Farm ready.", "success");
    render();
  } catch (error) {
    setStatus(
      error.message || "Unable to load the farm. Try refreshing.",
      "error",
    );
    refs.loadingDetail.textContent = "The farm could not load";
  } finally {
    busy = false;
    farmSettled = true;
    updateControls();
    finishLoadingWhenReady();
  }
}

async function performAction(action, details = {}) {
  if (busy || unavailableReason(action)) return;

  busy = true;
  updateControls();
  setStatus("Working…");
  const previousState = state;
  try {
    const payload = await requestJson("/api/farm/actions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(actionRequest(action, details)),
    });
    state = payload.state;
    catalog = payload.catalog;
    const context = actionContext(action, previousState, details);
    if (!state.animals.some((animal) => animal.id === selectedAnimalId)) {
      selectedAnimalId = state.animals[0]?.id || "";
    }
    game?.syncFarmState(state);
    setStatus(state.log[0], "success");
    render();
    await game?.celebrate(action, context);
  } catch (error) {
    setStatus(error.message || "That action could not be completed.", "error");
  } finally {
    busy = false;
    updateControls();
  }
}

async function startScene() {
  refs.loadingDetail.textContent = "Building the sunny meadow";
  try {
    game = await createFarmGame(refs.canvas, {
      onReady() {
        sceneLoaded = true;
        finishLoadingWhenReady();
      },
      onPlayerMovement(activity) {
        refs.movementStatus.textContent =
          activity === "walking"
            ? "Farmer walking to the selected position."
            : "Farmer arrived at the selected position.";
      },
      onDogSelected(animalId) {
        selectedAnimalId = animalId;
        render();
      },
      onDogDragMiss() {
        setStatus("Drag that poodle onto another adult poodle to breed.");
      },
      onBreedPair(parentIds) {
        performAction("breed", { parentIds });
      },
      onCropInteract(action, plotId) {
        if (action === "fertilize" && state.manure < 1) {
          setStatus("That corn is growing. Collect puppy poop to speed it up.");
          return;
        }
        performAction(action, { plotId });
      },
      onPoopCollect() {
        performAction("collectPoop");
      },
    });
    if (farmLoaded) game.syncFarmState(state);
  } catch (error) {
    console.error(error);
    sceneLoaded = true;
    refs.canvas.classList.add("game-unavailable");
    refs.loadingDetail.textContent = "3D graphics are unavailable";
    setStatus(
      "The 3D meadow could not start, but farm actions are still available.",
      "error",
    );
    finishLoadingWhenReady();
  }
}

refs.buttons.forEach((button) => {
  button.addEventListener("click", () =>
    performAction(button.dataset.action, {
      breedId: selectedMarketBreedId,
      animalId: selectedAnimalId,
    }),
  );
});

refs.centerPlayer.addEventListener("click", () => {
  game?.centerPlayer();
  refs.canvas.focus({ preventScroll: true });
});

document.addEventListener("keydown", (event) => {
  const map = { 1: "plant", 2: "process", 3: "feed", 4: "buy", 5: "sell" };
  if (map[event.key] && !event.altKey && !event.ctrlKey && !event.metaKey) {
    event.preventDefault();
    performAction(map[event.key]);
  }
});

window.addEventListener("beforeunload", () => game?.dispose());

startScene();
loadState();
