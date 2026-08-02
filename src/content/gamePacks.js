const { defineGamePack } = require("../engine/gamePack");

const poodleFarm = defineGamePack({
  id: "poodle-farm",
  title: "Poodle Farm",
  description: "Grow corn, care for poodles, and raise colorful puppies.",
  theme: {
    accent: "#386641",
    scene: "natural-low-poly",
  },
  resources: [
    { id: "coins", label: "Coins", icon: "🪙" },
    { id: "crops", label: "Corn", icon: "🌽" },
    { id: "feed", label: "Feed", icon: "🥣" },
    { id: "manure", label: "Manure", icon: "🪴" },
  ],
  systems: [
    { id: "movement" },
    { id: "navigation" },
    { id: "interaction" },
    { id: "carrying" },
    { id: "recipes" },
    { id: "economy" },
    { id: "timers" },
    { id: "animal-care" },
    { id: "breeding" },
  ],
  actions: [
    { id: "plant", label: "Plant corn", icon: "🌱" },
    { id: "harvest", label: "Harvest corn", icon: "🌽" },
    { id: "process", label: "Make feed", icon: "⚙️" },
    { id: "feed", label: "Feed poodle", icon: "🦴" },
    { id: "collectPoop", label: "Collect manure", icon: "🪴" },
    { id: "buy", label: "Buy puppy", icon: "🐶" },
    { id: "breed", label: "Breed poodles", icon: "🐩" },
    { id: "sell", label: "Sell poodle", icon: "🏡" },
  ],
});

const pizzaShop = defineGamePack({
  id: "pizza-shop",
  title: "Poppy's Pizza",
  description: "Stock, cook, serve, collect, and grow a cheerful pizza shop.",
  theme: {
    accent: "#e84b2c",
    scene: "sunny-pizzeria",
  },
  resources: [
    { id: "coins", label: "Coins", icon: "🪙" },
    { id: "ingredients", label: "Sets", icon: "🧺" },
    { id: "readyPizzas", label: "Ready", icon: "🍕" },
    { id: "customers", label: "Guests", icon: "🙂" },
  ],
  systems: [
    { id: "movement" },
    { id: "navigation" },
    { id: "interaction" },
    { id: "carrying" },
    { id: "recipes" },
    { id: "economy" },
    { id: "timers" },
    { id: "customers" },
    { id: "upgrades" },
    { id: "workers" },
  ],
  actions: [
    { id: "collect", label: "Get supplies", icon: "🧺" },
    { id: "prep", label: "Make pizza", icon: "👩‍🍳" },
    { id: "bake", label: "Bake pizza", icon: "🔥" },
    { id: "serve", label: "Serve guest", icon: "🍕" },
    { id: "collectTips", label: "Collect cash", icon: "💵" },
    { id: "upgrade", label: "Upgrade shop", icon: "⬆️" },
    { id: "hire", label: "Hire a chef", icon: "🧑‍🍳" },
  ],
});

module.exports = Object.freeze({
  [poodleFarm.id]: poodleFarm,
  [pizzaShop.id]: pizzaShop,
});
