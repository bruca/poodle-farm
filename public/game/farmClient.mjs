import farmLogic from "../../src/game/farmLogic.js";
import animalCatalog from "../../src/content/animals.js";

const {
  GameRuleError,
  advanceFarmState,
  applyAction,
  createFarmState,
  createRandomId,
} = farmLogic;

const SAVE_VERSION = 1;
const STORAGE_KEY = "poodle-farm.save.v1";
const GAME_ID_PATTERN = /^[a-zA-Z0-9-]{1,80}$/;
const PLOT_STATUSES = new Set(["empty", "growing", "ready"]);

export class FarmClientError extends Error {
  constructor(message, code = "request_failed", status = 0) {
    super(message);
    this.name = "FarmClientError";
    this.code = code;
    this.status = status;
  }
}

class EndpointUnavailableError extends Error {}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isSafeResource(value) {
  return Number.isSafeInteger(value) && value >= 0 && value <= 1_000_000_000;
}

function isShortString(value, maximum = 160) {
  return (
    typeof value === "string" && value.length > 0 && value.length <= maximum
  );
}

function isOptionalTimestamp(value) {
  return value === null || (Number.isFinite(value) && value >= 0);
}

export function isFarmState(value) {
  if (!isPlainObject(value)) return false;
  if (
    !["coins", "crops", "feed", "manure", "poop"].every((key) =>
      isSafeResource(value[key]),
    )
  ) {
    return false;
  }
  if (
    !Array.isArray(value.animals) ||
    value.animals.length < 1 ||
    value.animals.length > 200
  ) {
    return false;
  }
  if (
    !value.animals.every(
      (animal) =>
        isPlainObject(animal) &&
        GAME_ID_PATTERN.test(animal.id) &&
        isShortString(animal.name, 80) &&
        isShortString(animal.breedId, 160) &&
        isShortString(animal.breed, 160) &&
        isShortString(animal.coat, 160) &&
        Array.isArray(animal.coatColors) &&
        animal.coatColors.length >= 1 &&
        animal.coatColors.length <= 2 &&
        animal.coatColors.every((color) => isShortString(color, 80)) &&
        isSafeResource(animal.ageMonths) &&
        isSafeResource(animal.feedings) &&
        isSafeResource(animal.salePrice) &&
        Number.isFinite(animal.lastFedAt) &&
        animal.lastFedAt >= 0 &&
        Array.isArray(animal.parents) &&
        animal.parents.length <= 2 &&
        animal.parents.every((id) => GAME_ID_PATTERN.test(id)),
    )
  ) {
    return false;
  }
  if (!Array.isArray(value.plots) || value.plots.length !== 18) return false;
  if (
    !value.plots.every(
      (plot) =>
        isPlainObject(plot) &&
        GAME_ID_PATTERN.test(plot.id) &&
        PLOT_STATUSES.has(plot.status) &&
        isOptionalTimestamp(plot.plantedAt) &&
        isOptionalTimestamp(plot.readyAt) &&
        typeof plot.fertilized === "boolean",
    )
  ) {
    return false;
  }
  return (
    Array.isArray(value.log) &&
    value.log.length <= 8 &&
    value.log.every((entry) => isShortString(entry, 300))
  );
}

function apiUrl(apiBase, path) {
  return new URL(path, apiBase).toString();
}

async function requestJson(fetchImpl, url, options) {
  let response;
  try {
    response = await fetchImpl(url, options);
  } catch (error) {
    throw new EndpointUnavailableError(error?.message);
  }
  if (response.status === 404 || response.status === 405) {
    throw new EndpointUnavailableError(`Farm API returned ${response.status}.`);
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new FarmClientError(
      payload?.error?.message || "The farm could not complete that request.",
      payload?.error?.code || "request_failed",
      response.status,
    );
  }
  return payload;
}

function readSavedState(storage, now) {
  let raw;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    throw new FarmClientError(
      "Browser storage is unavailable. Allow site storage and reload.",
      "storage_unavailable",
    );
  }
  if (!raw) return { recovered: false, state: createFarmState({ now }) };
  try {
    const save = JSON.parse(raw);
    if (save?.version !== SAVE_VERSION || !isFarmState(save.state)) {
      return { recovered: true, state: createFarmState({ now }) };
    }
    return { recovered: false, state: advanceFarmState(save.state, now) };
  } catch {
    return { recovered: true, state: createFarmState({ now }) };
  }
}

function writeSavedState(storage, state) {
  try {
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: SAVE_VERSION, state }),
    );
  } catch {
    throw new FarmClientError(
      "The farm could not be saved on this device.",
      "storage_write_failed",
    );
  }
}

function defaultApiBase() {
  return new URL("api/farm/", globalThis.document.baseURI);
}

function defaultStorage() {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export function createFarmClient(options = {}) {
  const fetchImpl = options.fetchImpl || globalThis.fetch.bind(globalThis);
  const storage = options.storage || defaultStorage();
  const apiBase = options.apiBase || defaultApiBase();
  const nowFactory = options.nowFactory || Date.now;
  const idFactory = options.idFactory || createRandomId;
  const random = options.random || Math.random;
  let mode = "probing";
  let localState;

  function loadLocal() {
    const now = nowFactory();
    const saved = readSavedState(storage, now);
    localState = saved.state;
    writeSavedState(storage, localState);
    return {
      catalog: animalCatalog,
      mode: "local",
      recovered: saved.recovered,
      state: structuredClone(localState),
    };
  }

  return {
    get mode() {
      return mode;
    },
    async load() {
      try {
        const payload = await requestJson(fetchImpl, apiUrl(apiBase, "state"));
        mode = "remote";
        return { ...payload, mode };
      } catch (error) {
        if (!(error instanceof EndpointUnavailableError)) throw error;
        mode = "local";
        return loadLocal();
      }
    },
    async action(request) {
      if (mode === "probing") await this.load();
      if (mode === "remote") {
        const payload = await requestJson(
          fetchImpl,
          apiUrl(apiBase, "actions"),
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(request),
          },
        );
        return { ...payload, mode };
      }
      try {
        localState = applyAction(localState, request.action, {
          ...request,
          idFactory,
          now: nowFactory(),
          random,
        });
        writeSavedState(storage, localState);
        return {
          catalog: animalCatalog,
          mode,
          state: structuredClone(localState),
        };
      } catch (error) {
        if (error instanceof GameRuleError) {
          throw new FarmClientError(error.message, error.code, 409);
        }
        throw error;
      }
    },
  };
}

export { STORAGE_KEY };
