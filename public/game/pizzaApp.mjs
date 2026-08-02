import pizzaLogic from "../../src/game/pizzaLogic.js";
import { createPizzaClient } from "./pizzaClient.mjs";
import { createPizzaGame } from "./pizzaScene.mjs";

const SCHOOL_STORAGE_KEY = "poodle-games.pizza-school.v1";
const SCHOOL_STEPS = Object.freeze([
  Object.freeze({
    action: "collect",
    button: "Pick up supplies 🧺",
    copy: "Walk to the colorful pantry and grab dough, tomato, and cheese.",
    station: "supply",
    title: "Let's make our first pizza!",
  }),
  Object.freeze({
    action: "prep",
    button: "Make the pizza 👩‍🍳",
    copy: "Take one ingredient set to the blue preparation counter.",
    station: "prep",
    title: "Shape and top it",
  }),
  Object.freeze({
    action: "bake",
    button: "Put it in the oven 🔥",
    copy: "The oven works quickly. Watch for the ready pizza counter.",
    station: "oven",
    title: "Bake it golden",
  }),
  Object.freeze({
    action: "serve",
    button: "Serve a guest 🍕",
    copy: "When the pizza is ready, carry it to the smiling guest.",
    station: "serve",
    title: "A guest is hungry",
  }),
  Object.freeze({
    action: "collectTips",
    button: "Collect the cash 💵",
    copy: "Walk to the register. The money can grow your restaurant.",
    station: "register",
    title: "Great service!",
  }),
  Object.freeze({
    action: "upgrade",
    button: "Buy a bigger pantry ⬆️",
    copy: "Spend 50 coins to carry more supplies on every trip.",
    details: Object.freeze({ upgradeId: "storage" }),
    station: "upgrades",
    title: "Grow your shop",
  }),
]);

function storageValue(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function saveStorageValue(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // The optional guide can continue for this page without persistence.
  }
}

export async function startPizzaApp() {
  const root = document.getElementById("pizza-game");
  const refs = {
    actionButtons: [...root.querySelectorAll("[data-pizza-action]")],
    baking: document.getElementById("pizza-baking"),
    book: document.getElementById("pizza-book"),
    canvas: document.getElementById("pizza-canvas"),
    center: document.getElementById("pizza-center-player"),
    cheese: document.getElementById("pizza-cheese"),
    coins: document.getElementById("pizza-coins"),
    customers: document.getElementById("pizza-customers"),
    dough: document.getElementById("pizza-dough"),
    ingredients: document.getElementById("pizza-ingredients"),
    level: document.getElementById("pizza-level"),
    loading: document.getElementById("pizza-loading"),
    loadingDetail: document.getElementById("pizza-loading-detail"),
    log: document.getElementById("pizza-log"),
    mission: document.getElementById("pizza-mission"),
    missionAction: document.getElementById("pizza-mission-action"),
    missionCopy: document.getElementById("pizza-mission-copy"),
    missionProgress: document.getElementById("pizza-mission-progress"),
    missionSkip: document.getElementById("pizza-mission-skip"),
    missionTitle: document.getElementById("pizza-mission-title"),
    movementStatus: document.getElementById("pizza-movement-status"),
    prepared: document.getElementById("pizza-prepared"),
    ready: document.getElementById("pizza-ready"),
    served: document.getElementById("pizza-served"),
    status: document.getElementById("pizza-status"),
    tips: document.getElementById("pizza-tips"),
    tomato: document.getElementById("pizza-tomato"),
    upgradeButtons: [...root.querySelectorAll("[data-pizza-upgrade]")],
    workers: document.getElementById("pizza-workers"),
  };

  let state = pizzaLogic.createPizzaState({ now: 0 });
  let busy = false;
  let stateLoaded = false;
  let sceneLoaded = false;
  let schoolStep = -1;
  let game;
  let tickInFlight = false;
  const client = createPizzaClient();

  function setStatus(message, kind = "info") {
    refs.status.textContent = message;
    refs.status.dataset.kind = kind;
  }

  function isFreshRestaurant() {
    return (
      state.coins === 60 &&
      state.served === 0 &&
      state.restaurantLevel === 1 &&
      Object.values(state.upgrades).every((level) => level === 0)
    );
  }

  function initializeSchool() {
    const saved = storageValue(SCHOOL_STORAGE_KEY);
    if (saved === "done") return;
    const parsed = Number(saved);
    if (
      saved !== null &&
      Number.isInteger(parsed) &&
      parsed >= 0 &&
      parsed <= SCHOOL_STEPS.length
    ) {
      schoolStep = parsed;
      return;
    }
    schoolStep = isFreshRestaurant() ? 0 : -1;
    saveStorageValue(
      SCHOOL_STORAGE_KEY,
      schoolStep < 0 ? "done" : String(schoolStep),
    );
  }

  function finishLoading() {
    if (!stateLoaded || !sceneLoaded) return;
    refs.loading.classList.add("is-hidden");
  }

  function actionReason(action) {
    const ingredientSets = Math.min(...Object.values(state.ingredients));
    switch (action) {
      case "prep":
        return ingredientSets < 1 ? "Get supplies first." : "";
      case "bake":
        if (state.prepared < 1) return "Make a pizza first.";
        if (state.baking.length >= pizzaLogic.ovenCapacity(state)) {
          return "The oven is full.";
        }
        return "";
      case "serve":
        if (state.readyPizzas < 1) return "Wait for a baked pizza.";
        if (state.customers.length < 1) return "A guest is on the way.";
        return "";
      case "collectTips":
        return state.tips < 1 ? "Serve a guest first." : "";
      case "hire":
        if (state.workerCount >= pizzaLogic.MAX_WORKERS) {
          return "Your crew is complete.";
        }
        return state.coins < 140 + state.workerCount * 100
          ? "Save more coins first."
          : "";
      default:
        return "";
    }
  }

  function renderSchool() {
    const complete = schoolStep === SCHOOL_STEPS.length;
    const active = schoolStep >= 0;
    refs.mission.hidden = !active;
    root.classList.toggle("is-guided", active);
    refs.actionButtons.forEach((button) =>
      button.classList.remove("is-quest-action"),
    );
    refs.upgradeButtons.forEach((button) =>
      button.classList.remove("is-quest-action"),
    );
    if (!active) return;

    const step = complete ? null : SCHOOL_STEPS[schoolStep];
    refs.missionProgress.textContent = complete
      ? "Pizza School complete"
      : `Pizza School · ${schoolStep + 1} of ${SCHOOL_STEPS.length}`;
    refs.missionTitle.textContent = complete
      ? "You're the pizza boss! ⭐"
      : step.title;
    refs.missionCopy.textContent = complete
      ? "Keep serving, upgrade every station, and hire chefs to automate the kitchen."
      : step.copy;
    refs.missionAction.textContent = complete ? "Keep playing" : step.button;
    refs.missionAction.disabled =
      busy || !stateLoaded || (!complete && Boolean(actionReason(step.action)));
    refs.missionSkip.hidden = complete;
    if (!complete) {
      const selector =
        step.action === "upgrade"
          ? `[data-pizza-upgrade="${step.details.upgradeId}"]`
          : `[data-pizza-action="${step.action}"]`;
      root.querySelector(selector)?.classList.add("is-quest-action");
    }
  }

  function upgradeCost(id) {
    const definition = pizzaLogic.UPGRADES[id];
    return definition.baseCost * (state.upgrades[id] + 1);
  }

  function render() {
    const ingredientSets = Math.min(...Object.values(state.ingredients));
    refs.coins.textContent = String(state.coins);
    refs.ingredients.textContent = String(ingredientSets);
    refs.ready.textContent = String(state.readyPizzas);
    refs.customers.textContent = String(state.customers.length);
    refs.dough.textContent = String(state.ingredients.dough);
    refs.tomato.textContent = String(state.ingredients.tomato);
    refs.cheese.textContent = String(state.ingredients.cheese);
    refs.prepared.textContent = String(state.prepared);
    refs.baking.textContent = `${state.baking.length}/${pizzaLogic.ovenCapacity(state)}`;
    refs.tips.textContent = String(state.tips);
    refs.served.textContent = String(state.served);
    refs.workers.textContent = String(state.workerCount);
    refs.level.textContent = String(state.restaurantLevel);

    const logItems = state.log.map((entry) => {
      const item = document.createElement("li");
      item.textContent = entry;
      return item;
    });
    refs.log.replaceChildren(...logItems);

    refs.actionButtons.forEach((button) => {
      const action = button.dataset.pizzaAction;
      if (action === "openUpgrades") {
        button.disabled = busy || !stateLoaded;
        return;
      }
      const reason = actionReason(action);
      button.disabled = busy || !stateLoaded || Boolean(reason);
      button.title = reason;
      if (action === "hire") {
        const cost = 140 + state.workerCount * 100;
        button.querySelector("small").textContent =
          state.workerCount >= pizzaLogic.MAX_WORKERS
            ? "Crew complete"
            : `${cost} coins`;
        button.setAttribute(
          "aria-label",
          state.workerCount >= pizzaLogic.MAX_WORKERS
            ? "Kitchen crew complete"
            : `Hire chef for ${cost} coins`,
        );
      }
    });

    refs.upgradeButtons.forEach((button) => {
      const id = button.dataset.pizzaUpgrade;
      const definition = pizzaLogic.UPGRADES[id];
      const level = state.upgrades[id];
      const maxed = level >= definition.maxLevel;
      const cost = upgradeCost(id);
      button.disabled = busy || !stateLoaded || maxed || state.coins < cost;
      button.querySelector("small").textContent = maxed
        ? `Level ${level} · complete`
        : `Level ${level} · ${cost} coins`;
      button.setAttribute(
        "aria-label",
        maxed
          ? `${definition.label} level ${level}, complete`
          : `Upgrade ${definition.label} to level ${level + 1} for ${cost} coins`,
      );
    });
    renderSchool();
  }

  function advanceSchool(action, details = {}) {
    if (schoolStep < 0 || schoolStep >= SCHOOL_STEPS.length) return;
    const step = SCHOOL_STEPS[schoolStep];
    if (step.action !== action) return;
    if (action === "upgrade" && step.details.upgradeId !== details.upgradeId) {
      return;
    }
    schoolStep += 1;
    saveStorageValue(SCHOOL_STORAGE_KEY, String(schoolStep));
    renderSchool();
  }

  function openUpgrades() {
    refs.book.open = true;
    refs.book.querySelector("[data-pizza-upgrade]")?.focus();
    setStatus("Choose a station upgrade or save for a helper chef.");
  }

  async function performAction(action, details = {}) {
    if (busy || !stateLoaded) return;
    if (action === "openUpgrades") {
      openUpgrades();
      return;
    }
    busy = true;
    render();
    setStatus("Working…");
    try {
      const request =
        action === "upgrade"
          ? { action, upgradeId: details.upgradeId }
          : { action };
      const payload = await client.action(request);
      state = payload.state;
      refs.canvas.dataset.saveMode = payload.mode;
      game?.syncState(state);
      render();
      setStatus(state.log[0], "success");
      await game?.celebrate(action);
      advanceSchool(action, details);
    } catch (error) {
      setStatus(
        error.message || "That restaurant action could not be completed.",
        "error",
      );
    } finally {
      busy = false;
      render();
    }
  }

  function useStation(stationId, action, details = {}) {
    if (busy || !stateLoaded) return;
    if (!game?.moveToStation(stationId)) performAction(action, details);
  }

  async function backgroundTick() {
    if (
      tickInFlight ||
      busy ||
      !stateLoaded ||
      (state.baking.length === 0 &&
        state.workerCount === 0 &&
        state.customers.length >= 4)
    ) {
      return;
    }
    tickInFlight = true;
    try {
      const payload = await client.action({ action: "tick" });
      state = payload.state;
      game?.syncState(state);
      render();
    } catch (error) {
      setStatus(error.message || "The kitchen timer paused.", "error");
    } finally {
      tickInFlight = false;
    }
  }

  refs.actionButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const action = button.dataset.pizzaAction;
      const stationId = button.dataset.station;
      if (action === "hire") performAction(action);
      else if (stationId) useStation(stationId, action);
      else performAction(action);
    });
  });
  refs.upgradeButtons.forEach((button) => {
    button.addEventListener("click", () =>
      performAction("upgrade", { upgradeId: button.dataset.pizzaUpgrade }),
    );
  });
  refs.missionAction.addEventListener("click", () => {
    if (schoolStep === SCHOOL_STEPS.length) {
      schoolStep = -1;
      saveStorageValue(SCHOOL_STORAGE_KEY, "done");
      renderSchool();
      return;
    }
    const step = SCHOOL_STEPS[schoolStep];
    if (!step) return;
    if (step.action === "upgrade") {
      performAction(step.action, step.details);
    } else {
      useStation(step.station, step.action, step.details);
    }
  });
  refs.missionSkip.addEventListener("click", () => {
    schoolStep = -1;
    saveStorageValue(SCHOOL_STORAGE_KEY, "done");
    renderSchool();
  });
  refs.center.addEventListener("click", () => game?.centerPlayer());

  document.addEventListener("keydown", (event) => {
    if (
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      !["1", "2", "3", "4", "5", "6"].includes(event.key)
    ) {
      return;
    }
    const button = refs.actionButtons[Number(event.key) - 1];
    if (button && !button.disabled) {
      event.preventDefault();
      button.click();
    }
  });

  const scenePromise = createPizzaGame(refs.canvas, {
    onIntent(action, details) {
      if (action === "openUpgrades") openUpgrades();
      else performAction(action, details);
    },
    onMovement(activity) {
      refs.movementStatus.textContent =
        activity === "walking" ? "Chef walking" : "Chef arrived";
    },
    onReady() {
      sceneLoaded = true;
      finishLoading();
    },
  })
    .then((createdGame) => {
      game = createdGame;
      if (stateLoaded) game.syncState(state);
      return createdGame;
    })
    .catch((error) => {
      sceneLoaded = true;
      refs.canvas.classList.add("game-unavailable");
      setStatus(
        `The 3D restaurant could not start: ${error.message}. The action buttons still work.`,
        "error",
      );
      finishLoading();
    });

  try {
    const payload = await client.load();
    state = payload.state;
    stateLoaded = true;
    refs.canvas.dataset.saveMode = payload.mode;
    initializeSchool();
    render();
    game?.syncState(state);
    setStatus(
      payload.recovered
        ? "Restaurant ready — an unreadable device save was reset."
        : payload.mode === "local"
          ? "Restaurant ready — saved on this device."
          : "Restaurant ready.",
      "success",
    );
  } catch (error) {
    stateLoaded = false;
    setStatus(error.message || "The restaurant could not load.", "error");
    render();
  } finally {
    finishLoading();
  }

  await scenePromise;
  const tickTimer = window.setInterval(backgroundTick, 750);
  window.addEventListener("beforeunload", () => {
    window.clearInterval(tickTimer);
    game?.dispose();
  });
}
