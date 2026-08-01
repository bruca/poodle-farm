const refs = {
  coins: document.getElementById("coins"),
  crops: document.getElementById("crops"),
  feed: document.getElementById("feed"),
  animalList: document.getElementById("animal-list"),
  logList: document.getElementById("log-list"),
  status: document.getElementById("status-message"),
  buttons: [...document.querySelectorAll("[data-action]")],
};

let state = {
  coins: 0,
  crops: 0,
  feed: 0,
  animals: [],
  log: [],
};
let busy = false;
let loaded = false;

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

function unavailableReason(action) {
  if (!loaded) return "Farm state is still loading.";
  if (action === "plant" && state.coins < 10) return "You need 10 coins.";
  if (action === "process" && state.crops < 1) return "You need one crop.";
  if (action === "breed" && state.animals.length < 2)
    return "You need two animals.";
  if (action === "breed" && state.feed < 1) return "You need one feed.";
  if (
    action === "sell" &&
    !state.animals.some((animal) => !animal.foundation)
  ) {
    return "Breed a creature before selling.";
  }
  return "";
}

function updateControls() {
  refs.buttons.forEach((button) => {
    const reason = unavailableReason(button.dataset.action);
    button.disabled = busy || Boolean(reason);
    button.title = reason;
  });
}

function createAnimalCard(animal) {
  const card = document.createElement("article");
  card.className = "animal-card";

  const name = document.createElement("strong");
  name.textContent = animal.name;
  card.appendChild(name);

  for (const value of [
    animal.type,
    `Mood: ${animal.mood}`,
    `Rarity: ${animal.rarity}`,
  ]) {
    const detail = document.createElement("div");
    detail.textContent = value;
    card.appendChild(detail);
  }

  return card;
}

function render() {
  refs.coins.textContent = state.coins;
  refs.crops.textContent = state.crops;
  refs.feed.textContent = state.feed;
  refs.animalList.replaceChildren(...state.animals.map(createAnimalCard));

  const logItems = state.log.map((entry) => {
    const item = document.createElement("li");
    item.textContent = entry;
    return item;
  });
  refs.logList.replaceChildren(...logItems);
  updateControls();
}

async function loadState() {
  busy = true;
  updateControls();
  setStatus("Loading your farm…");
  try {
    const payload = await requestJson("/api/farm/state");
    state = payload.state;
    loaded = true;
    setStatus("Farm ready.", "success");
    render();
  } catch (error) {
    setStatus(
      error.message || "Unable to load the farm. Try refreshing.",
      "error",
    );
  } finally {
    busy = false;
    updateControls();
  }
}

async function performAction(action) {
  if (busy || unavailableReason(action)) return;

  busy = true;
  updateControls();
  setStatus("Working…");
  try {
    const payload = await requestJson("/api/farm/actions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    state = payload.state;
    setStatus(state.log[0], "success");
    render();
  } catch (error) {
    setStatus(error.message || "That action could not be completed.", "error");
  } finally {
    busy = false;
    updateControls();
  }
}

refs.buttons.forEach((button) => {
  button.addEventListener("click", () => performAction(button.dataset.action));
});

document.addEventListener("keydown", (event) => {
  const map = { 1: "plant", 2: "process", 3: "breed", 4: "sell" };
  if (map[event.key] && !event.altKey && !event.ctrlKey && !event.metaKey) {
    event.preventDefault();
    performAction(map[event.key]);
  }
});

loadState();
