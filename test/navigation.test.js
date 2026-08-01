const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const navigationModule = import(
  pathToFileURL(path.join(__dirname, "..", "public", "game", "navigation.mjs"))
);

test("player paths route around solid farm obstacles", async () => {
  const { NavigationGrid } = await navigationModule;
  const navigator = new NavigationGrid({
    bounds: { minX: -3, maxX: 3, minZ: -3, maxZ: 3 },
    cellSize: 1,
    obstacles: [{ minX: -0.25, maxX: 0.25, minZ: -2, maxZ: 2 }],
  });

  const pathPoints = navigator.findPath({ x: -2, z: 0 }, { x: 2, z: 0 });
  assert.ok(pathPoints.length >= 4);
  assert.ok(pathPoints.every((point) => navigator.isWalkable(point)));
  assert.ok(pathPoints.some((point) => Math.abs(point.z) >= 3));
});

test("blocked destinations snap to the nearest walkable cell", async () => {
  const { NavigationGrid } = await navigationModule;
  const navigator = new NavigationGrid({
    bounds: { minX: -2, maxX: 2, minZ: -2, maxZ: 2 },
    cellSize: 0.5,
    obstacles: [{ minX: -0.5, maxX: 0.5, minZ: -0.5, maxZ: 0.5 }],
  });

  const snapped = navigator.closestWalkable({ x: 0, z: 0 });
  assert.equal(navigator.isWalkable(snapped), true);
  assert.ok(Math.hypot(snapped.x, snapped.z) <= 1);
});

test("dog navigation excludes the fenced garden while players use its gate", async () => {
  const { createFarmNavigator } = await navigationModule;
  const navigator = createFarmNavigator();

  assert.equal(navigator.isWalkable({ x: 3.9, z: 0 }, "player"), true);
  assert.equal(navigator.isWalkable({ x: 3.9, z: 0 }, "dog"), false);
  assert.equal(navigator.isWalkable({ x: 6.5, z: 0 }, "player"), true);
  assert.equal(navigator.isWalkable({ x: 6.5, z: 0 }, "dog"), false);
});

test("dog wander points remain inside the requested safe region", async () => {
  const { DOG_ROAM_REGION, createFarmNavigator } = await navigationModule;
  const navigator = createFarmNavigator();
  const values = [0.1, 0.9, 0.35, 0.65];
  let index = 0;
  const random = () => values[index++ % values.length];

  for (let attempt = 0; attempt < 12; attempt += 1) {
    const point = navigator.randomWalkablePoint("dog", DOG_ROAM_REGION, random);
    assert.equal(navigator.isWalkable(point, "dog"), true);
    assert.ok(point.x >= DOG_ROAM_REGION.minX);
    assert.ok(point.x <= DOG_ROAM_REGION.maxX);
    assert.ok(point.z >= DOG_ROAM_REGION.minZ);
    assert.ok(point.z <= DOG_ROAM_REGION.maxZ);
  }
});
