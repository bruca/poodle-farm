import gamePacks from "../../src/content/gamePacks.js";
import pizzaLogic from "../../src/game/pizzaLogic.js";
import { createBrowserGameClient } from "./engine/browserGameClient.mjs";

const STORAGE_KEY = "poodle-games.pizza-shop.save.v1";

export function createPizzaClient(options = {}) {
  return createBrowserGameClient({
    advanceState: pizzaLogic.advancePizzaState,
    applyAction: pizzaLogic.applyPizzaAction,
    createState: pizzaLogic.createPizzaState,
    gameId: "pizza-shop",
    isState: pizzaLogic.isPizzaState,
    pack: gamePacks["pizza-shop"],
    storageKey: STORAGE_KEY,
    ...options,
  });
}

export { STORAGE_KEY };
