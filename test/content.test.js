const test = require("node:test");
const assert = require("node:assert/strict");
const catalog = require("../src/content/animals");

test("poodle catalog exposes distinct, immutable puppy market choices", () => {
  const market = catalog.filter((breed) => breed.purchasable);
  assert.equal(Object.isFrozen(catalog), true);
  assert.equal(market.length, 3);
  assert.equal(new Set(catalog.map((breed) => breed.id)).size, catalog.length);
  assert.equal(new Set(market.map((breed) => breed.puppyName)).size, 3);
  for (const breed of market) {
    assert.equal(Object.isFrozen(breed), true);
    assert.match(breed.id, /^[a-z0-9-]+$/);
    assert.ok(breed.price > 0);
    assert.ok(breed.adultSalePrice > breed.price);
  }
});
