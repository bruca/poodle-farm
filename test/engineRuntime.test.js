const test = require("node:test");
const assert = require("node:assert/strict");

test("entity world composes and queries plain game objects", async () => {
  const { createWorld } = await import("../public/game/engine/world.mjs");
  const world = createWorld();
  world.add({ id: "guest-1", customer: true, position: { x: 1, z: 2 } });
  world.add({ id: "oven", station: true, position: { x: 3, z: 4 } });

  assert.equal(world.size, 2);
  assert.deepEqual(
    world.query("position").map(({ id }) => id),
    ["guest-1", "oven"],
  );
  assert.deepEqual(
    world.query("customer").map(({ id }) => id),
    ["guest-1"],
  );
  assert.equal(world.remove("guest-1"), true);
  assert.equal(world.size, 1);
});

test("point agent moves directly toward a clamped target without reversing", async () => {
  const { createPointAgent } =
    await import("../public/game/engine/pointAgent.mjs");
  const position = { x: 0, z: 0 };
  let arrived = false;
  const agent = createPointAgent({
    boundary: { maximumX: 2, maximumZ: 2, minimumX: -2, minimumZ: -2 },
    onArrive: () => {
      arrived = true;
    },
    position,
    speed: 2,
  });
  agent.moveTo({ x: 4, z: 0 });
  const samples = [];
  for (let index = 0; index < 20 && !arrived; index += 1) {
    agent.update(0.1);
    samples.push(position.x);
  }

  assert.equal(position.x, 2);
  assert.equal(arrived, true);
  assert.ok(
    samples.every((value, index) => index === 0 || value >= samples[index - 1]),
  );
});
