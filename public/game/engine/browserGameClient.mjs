export class BrowserGameClientError extends Error {
  constructor(message, code = "request_failed", status = 0) {
    super(message);
    this.name = "BrowserGameClientError";
    this.code = code;
    this.status = status;
  }
}

class EndpointUnavailableError extends Error {}
const MAX_SAVE_LENGTH = 256_000;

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
    throw new EndpointUnavailableError(`Game API returned ${response.status}.`);
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new BrowserGameClientError(
      payload?.error?.message || "The game could not complete that request.",
      payload?.error?.code || "request_failed",
      response.status,
    );
  }
  return payload;
}

function defaultStorage() {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export function createBrowserGameClient(options) {
  const {
    advanceState,
    applyAction,
    createState,
    gameId,
    isState,
    pack,
    storageKey,
  } = options;
  const fetchImpl = options.fetchImpl || globalThis.fetch.bind(globalThis);
  const storage = options.storage || defaultStorage();
  const apiBase =
    options.apiBase ||
    new URL(`api/games/${gameId}/`, globalThis.document.baseURI);
  const nowFactory = options.nowFactory || Date.now;
  const idFactory = options.idFactory || (() => globalThis.crypto.randomUUID());
  const random = options.random || Math.random;
  const saveVersion = options.saveVersion || 1;
  let mode = "probing";
  let localState;

  function validatePayload(payload) {
    if (!payload || !isState(payload.state)) {
      throw new BrowserGameClientError(
        "The game service returned an invalid state.",
        "invalid_game_state",
      );
    }
    return payload;
  }

  function saveLocal(state) {
    try {
      storage.setItem(
        storageKey,
        JSON.stringify({ gameId, state, version: saveVersion }),
      );
    } catch {
      throw new BrowserGameClientError(
        "This game could not be saved on this device.",
        "storage_write_failed",
      );
    }
  }

  function loadLocal() {
    const now = nowFactory();
    let recovered = false;
    try {
      const raw = storage.getItem(storageKey);
      if (raw) {
        if (raw.length > MAX_SAVE_LENGTH) throw new Error("Save is too large.");
        const saved = JSON.parse(raw);
        if (
          saved?.version === saveVersion &&
          saved.gameId === gameId &&
          isState(saved.state)
        ) {
          localState = advanceState(saved.state, now);
        } else {
          recovered = true;
        }
      }
    } catch {
      recovered = true;
    }
    if (!localState) localState = createState({ now });
    saveLocal(localState);
    return {
      catalog: options.catalog || [],
      mode: "local",
      pack,
      recovered,
      state: structuredClone(localState),
    };
  }

  return {
    get mode() {
      return mode;
    },
    async load() {
      try {
        const payload = validatePayload(
          await requestJson(fetchImpl, apiUrl(apiBase, "state")),
        );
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
        const payload = validatePayload(
          await requestJson(fetchImpl, apiUrl(apiBase, "actions"), {
            body: JSON.stringify(request),
            headers: { "Content-Type": "application/json" },
            method: "POST",
          }),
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
        saveLocal(localState);
        return {
          catalog: options.catalog || [],
          mode,
          pack,
          state: structuredClone(localState),
        };
      } catch (error) {
        if (typeof error?.code === "string") {
          throw new BrowserGameClientError(error.message, error.code, 409);
        }
        throw error;
      }
    },
  };
}
