const { createFarmState } = require("../game/farmLogic");

class InMemoryFarmStore {
  constructor(options = {}) {
    this.stateFactory = options.stateFactory || createFarmState;
    this.farms = new Map();
  }

  get(sessionId) {
    if (!this.farms.has(sessionId)) {
      this.farms.set(sessionId, this.stateFactory(sessionId));
    }
    return structuredClone(this.farms.get(sessionId));
  }

  set(sessionId, state) {
    this.farms.set(sessionId, structuredClone(state));
    return this.get(sessionId);
  }

  clear() {
    this.farms.clear();
  }

  get size() {
    return this.farms.size;
  }
}

function createMemoryFarmStore(options) {
  return new InMemoryFarmStore(options);
}

module.exports = { InMemoryFarmStore, createMemoryFarmStore };
