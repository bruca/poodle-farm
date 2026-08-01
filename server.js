const { app, createApp, startServer } = require("./src/server/server");
const { createMemoryFarmStore } = require("./src/server/stateStore");

if (require.main === module) {
  startServer();
}

module.exports = { app, createApp, createMemoryFarmStore, startServer };
