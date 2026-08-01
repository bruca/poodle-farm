const { randomUUID } = require("node:crypto");

const ACTIONS = Object.freeze(["plant", "process", "breed", "sell"]);
const MAX_LOG_ENTRIES = 8;

class GameRuleError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "GameRuleError";
    this.code = code;
  }
}

function createFarmState() {
  return {
    coins: 140,
    crops: 4,
    feed: 2,
    animals: [
      {
        id: "poppy",
        name: "Poppy",
        type: "Poodle",
        mood: "Happy",
        rarity: "common",
        foundation: true,
      },
      {
        id: "miso",
        name: "Miso",
        type: "Poodle",
        mood: "Curious",
        rarity: "common",
        foundation: true,
      },
    ],
    log: ["Welcome to your poodle farm."],
  };
}

function addLogEntry(state, message) {
  state.log.unshift(message);
  state.log = state.log.slice(0, MAX_LOG_ENTRIES);
}

function applyAction(state, action, options = {}) {
  if (!ACTIONS.includes(action)) {
    throw new GameRuleError(
      "invalid_action",
      "Choose a supported farm action.",
    );
  }

  const nextState = structuredClone(state);
  const idFactory = options.idFactory || randomUUID;

  switch (action) {
    case "plant":
      if (nextState.coins < 10) {
        throw new GameRuleError(
          "insufficient_coins",
          "You need 10 coins to plant crops.",
        );
      }
      nextState.coins -= 10;
      nextState.crops += 3;
      addLogEntry(nextState, "You planted three fresh crops.");
      break;
    case "process":
      if (nextState.crops < 1) {
        throw new GameRuleError(
          "insufficient_crops",
          "You need a crop to make feed.",
        );
      }
      nextState.crops -= 1;
      nextState.feed += 2;
      addLogEntry(nextState, "A crop became two portions of nutritious feed.");
      break;
    case "breed":
      if (nextState.animals.length < 2) {
        throw new GameRuleError(
          "insufficient_animals",
          "You need two animals to breed.",
        );
      }
      if (nextState.feed < 1) {
        throw new GameRuleError(
          "insufficient_feed",
          "You need one feed to breed.",
        );
      }
      nextState.feed -= 1;
      nextState.animals.push({
        id: idFactory(),
        name: `${nextState.animals[0].name}Mix`,
        type: "Purrdoodle",
        mood: "Playful",
        rarity: "rare",
        foundation: false,
      });
      addLogEntry(nextState, "A new hybrid was born from your poodles.");
      break;
    case "sell": {
      const saleIndex = nextState.animals.findLastIndex(
        (animal) => !animal.foundation,
      );
      if (nextState.animals.length <= 2 || saleIndex === -1) {
        throw new GameRuleError(
          "no_sellable_animals",
          "Breed a non-foundation creature before visiting the market.",
        );
      }
      const [sold] = nextState.animals.splice(saleIndex, 1);
      nextState.coins += 40;
      addLogEntry(nextState, `Sold ${sold.name} to the market.`);
      break;
    }
  }

  return nextState;
}

const defaultState = createFarmState();

module.exports = {
  ACTIONS,
  GameRuleError,
  MAX_LOG_ENTRIES,
  applyAction,
  createFarmState,
  defaultState,
};
