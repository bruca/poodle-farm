const test = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { createApp, createMemoryFarmStore } = require("../server");

async function serve(t, options = {}) {
  const server = createApp(options).listen(0);
  if (!server.listening) await once(server, "listening");
  t.after(
    () =>
      new Promise((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      ),
  );
  return `http://127.0.0.1:${server.address().port}`;
}

function sessionCookie(response) {
  return response.headers.get("set-cookie").split(";", 1)[0];
}

test("health endpoint returns versioned process status", async (t) => {
  const baseUrl = await serve(t);
  const response = await fetch(`${baseUrl}/api/health`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    ok: true,
    game: "poodle-farm",
    version: "0.1.0",
  });
});

test("state endpoint creates a secure-by-default anonymous session", async (t) => {
  const baseUrl = await serve(t, {
    sessionIdFactory: () => "00000000-0000-4000-8000-000000000001",
  });
  const response = await fetch(`${baseUrl}/api/farm/state`);
  const payload = await response.json();

  assert.equal(response.status, 200);
  assert.match(
    response.headers.get("set-cookie"),
    /poodle_session=.*HttpOnly.*SameSite=Lax/i,
  );
  assert.equal(payload.state.coins, 140);
  assert.ok(Array.isArray(payload.catalog));
});

test("plant action starts timed crops and preserves the same session", async (t) => {
  const baseUrl = await serve(t, { nowFactory: () => 1_000 });
  const initial = await fetch(`${baseUrl}/api/farm/state`);
  const cookie = sessionCookie(initial);
  const response = await fetch(`${baseUrl}/api/farm/actions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ action: "plant" }),
  });
  const payload = await response.json();

  assert.equal(response.status, 200);
  assert.equal(payload.state.coins, 130);
  assert.equal(payload.state.crops, 0);
  assert.equal(payload.state.plots[6].status, "growing");
  assert.equal(payload.state.plots[6].readyAt, 31_000);
});

test("feed action consumes one portion for Poppy", async (t) => {
  const baseUrl = await serve(t);
  const initial = await fetch(`${baseUrl}/api/farm/state`);
  const response = await fetch(`${baseUrl}/api/farm/actions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: sessionCookie(initial),
    },
    body: JSON.stringify({ action: "feed", animalId: "poppy" }),
  });
  const payload = await response.json();

  assert.equal(response.status, 200);
  assert.equal(payload.state.feed, 1);
  assert.equal(payload.state.animals[0].ageMonths, 3);
  assert.match(payload.state.log[0], /Poppy/);
});

test("browser sessions cannot read or mutate each other", async (t) => {
  const ids = [
    "00000000-0000-4000-8000-000000000001",
    "00000000-0000-4000-8000-000000000002",
  ];
  const baseUrl = await serve(t, { sessionIdFactory: () => ids.shift() });
  const first = await fetch(`${baseUrl}/api/farm/state`);
  const second = await fetch(`${baseUrl}/api/farm/state`);
  const firstCookie = sessionCookie(first);
  const secondCookie = sessionCookie(second);

  await fetch(`${baseUrl}/api/farm/actions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: firstCookie },
    body: JSON.stringify({ action: "plant" }),
  });
  const firstState = await fetch(`${baseUrl}/api/farm/state`, {
    headers: { Cookie: firstCookie },
  });
  const secondState = await fetch(`${baseUrl}/api/farm/state`, {
    headers: { Cookie: secondCookie },
  });

  assert.equal((await firstState.json()).state.coins, 130);
  assert.equal((await secondState.json()).state.coins, 140);
});

test("purchase and parent-aware breeding payloads are validated", async (t) => {
  let nextId = 0;
  const store = createMemoryFarmStore();
  const baseUrl = await serve(t, {
    store,
    animalIdFactory: () => `animal-${++nextId}`,
    random: () => 0,
  });
  const initial = await fetch(`${baseUrl}/api/farm/state`);
  const cookie = sessionCookie(initial);
  const bought = await fetch(`${baseUrl}/api/farm/actions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ action: "buy", breedId: "apricot-poodle" }),
  });
  assert.equal(bought.status, 200);
  assert.equal((await bought.json()).state.animals.length, 2);

  const malformedParents = await fetch(`${baseUrl}/api/farm/actions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ action: "breed", parentIds: ["poppy"] }),
  });
  assert.equal(malformedParents.status, 400);
  assert.equal((await malformedParents.json()).error.code, "invalid_action");
});

test("action endpoint validates media type, body shape, and game rules", async (t) => {
  const baseUrl = await serve(t, { store: createMemoryFarmStore() });
  const wrongType = await fetch(`${baseUrl}/api/farm/actions`, {
    method: "POST",
    body: "plant",
  });
  assert.equal(wrongType.status, 415);

  const wrongShape = await fetch(`${baseUrl}/api/farm/actions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "dance" }),
  });
  assert.equal(wrongShape.status, 400);
  assert.equal((await wrongShape.json()).error.code, "invalid_action");

  const initial = await fetch(`${baseUrl}/api/farm/state`);
  const conflict = await fetch(`${baseUrl}/api/farm/actions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: sessionCookie(initial),
    },
    body: JSON.stringify({ action: "sell", animalId: "poppy" }),
  });
  assert.equal(conflict.status, 409);
  assert.equal((await conflict.json()).error.code, "animal_too_young_to_sell");
});

test("malformed JSON and unknown API routes return JSON errors", async (t) => {
  const baseUrl = await serve(t);
  const malformed = await fetch(`${baseUrl}/api/farm/actions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{",
  });
  assert.equal(malformed.status, 400);
  assert.equal((await malformed.json()).error.code, "malformed_json");

  const missing = await fetch(`${baseUrl}/api/missing`);
  assert.equal(missing.status, 404);
  assert.match(missing.headers.get("content-type"), /application\/json/);
});

test("browser routes serve the application shell", async (t) => {
  const baseUrl = await serve(t);
  const response = await fetch(`${baseUrl}/farm`);
  assert.equal(response.status, 200);
  assert.match(await response.text(), /<title>Poodle Farm<\/title>/);
});

test("game pack catalog exposes farm and pizza manifests", async (t) => {
  const baseUrl = await serve(t);
  const response = await fetch(`${baseUrl}/api/games`);
  const payload = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(
    payload.games.map(({ id }) => id),
    ["poodle-farm", "pizza-shop"],
  );
  assert.ok(
    payload.games
      .find(({ id }) => id === "pizza-shop")
      .systems.some(({ id }) => id === "customers"),
  );
});

test("generic pizza routes isolate state and run the service loop", async (t) => {
  const baseUrl = await serve(t, {
    entityIdFactory: () => "pizza-1",
    nowFactory: () => 1_000,
  });
  const initial = await fetch(`${baseUrl}/api/games/pizza-shop/state`);
  const cookie = sessionCookie(initial);
  const act = (body) =>
    fetch(`${baseUrl}/api/games/pizza-shop/actions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify(body),
    });

  assert.equal((await initial.json()).state.coins, 60);
  assert.equal((await act({ action: "collect" })).status, 200);
  assert.equal((await act({ action: "prep" })).status, 200);
  const baked = await act({ action: "bake" });
  const payload = await baked.json();
  assert.equal(baked.status, 200);
  assert.equal(payload.state.baking.length, 1);
  assert.equal(payload.pack.id, "pizza-shop");

  const farm = await fetch(`${baseUrl}/api/games/poodle-farm/state`, {
    headers: { Cookie: cookie },
  });
  assert.equal((await farm.json()).state.coins, 140);
});

test("generic game routes reject unknown packs and malformed pizza actions", async (t) => {
  const baseUrl = await serve(t);
  const missing = await fetch(`${baseUrl}/api/games/not-a-game/state`);
  assert.equal(missing.status, 404);
  assert.equal((await missing.json()).error.code, "game_not_found");

  const malformed = await fetch(`${baseUrl}/api/games/pizza-shop/actions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "upgrade", upgradeId: "free-money" }),
  });
  assert.equal(malformed.status, 400);
  assert.equal((await malformed.json()).error.code, "invalid_action");
});
