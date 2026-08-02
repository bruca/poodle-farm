const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;

async function openPizza(page) {
  await page.goto("/?game=pizza-shop");
  const canvas = page.locator("#pizza-canvas");
  await expect(canvas).toHaveAttribute("data-game-ready", "true");
  await expect(page.locator("#pizza-status")).toHaveText("Restaurant ready.");
  return canvas;
}

test("pizza pack opens as a complete, discoverable restaurant game", async ({
  page,
}) => {
  const canvas = await openPizza(page);
  await expect(page.locator("body")).toHaveAttribute(
    "data-game-id",
    "pizza-shop",
  );
  await expect(page.locator("#farm-game")).toBeHidden();
  await expect(page.locator("#pizza-game")).toBeVisible();
  await expect(canvas).toHaveAttribute("data-scene-style", "sunny-pizzeria");
  await expect(canvas).toHaveAttribute("data-customer-count", "3");
  await expect(canvas).toHaveAttribute(
    "data-station-ids",
    '["supply","prep","oven","serve","register","upgrades"]',
  );
  await expect(page.locator("#pizza-mission-title")).toHaveText(
    "Let's make our first pizza!",
  );
  await expect(page.getByRole("link", { name: /^🐩 Farm$/ })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Pick up supplies" }),
  ).toBeEnabled();
});

test("Pizza School teaches the full stock-to-upgrade service loop", async ({
  page,
}) => {
  const canvas = await openPizza(page);

  await page.getByRole("button", { name: "Pick up supplies" }).click();
  await expect(page.locator("#pizza-mission-title")).toHaveText(
    "Shape and top it",
    { timeout: 8_000 },
  );
  await expect(page.locator("#pizza-ingredients")).toHaveText("3");

  await page.getByRole("button", { name: "Make the pizza" }).click();
  await expect(page.locator("#pizza-mission-title")).toHaveText(
    "Bake it golden",
    { timeout: 8_000 },
  );
  await expect(page.locator("#pizza-prepared")).toHaveText("1");

  await page.getByRole("button", { name: "Put it in the oven" }).click();
  await expect(page.locator("#pizza-mission-title")).toHaveText(
    "A guest is hungry",
    { timeout: 8_000 },
  );
  await expect(canvas).toHaveAttribute("data-baking-count", "1");
  const serve = page.getByRole("button", { name: "Serve a guest" });
  await expect(serve).toBeEnabled({ timeout: 6_000 });

  await serve.click();
  await expect(page.locator("#pizza-mission-title")).toHaveText(
    "Great service!",
    {
      timeout: 8_000,
    },
  );
  await expect(page.locator("#pizza-tips")).toHaveText("24");

  await page.getByRole("button", { name: "Collect the cash" }).click();
  await expect(page.locator("#pizza-mission-title")).toHaveText(
    "Grow your shop",
    {
      timeout: 8_000,
    },
  );
  await expect(page.locator("#pizza-coins")).toHaveText("84");

  await page.getByRole("button", { name: "Buy a bigger pantry" }).click();
  await expect(page.locator("#pizza-mission-title")).toHaveText(
    "You're the pizza boss! ⭐",
  );
  await expect(page.locator("#pizza-level")).toHaveText("2");
  await expect(page.locator("#pizza-coins")).toHaveText("34");
});

test("pizza controls fit a 320px viewport and remain keyboard accessible", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const canvas = await openPizza(page);
  await page
    .getByRole("button", { name: "Skip the Pizza School guide" })
    .click();
  const actions = page.locator("#pizza-actions");
  const bounds = await actions.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(320);

  await canvas.focus();
  const initialX = Number(await canvas.getAttribute("data-player-x"));
  await page.keyboard.press("ArrowRight");
  await expect
    .poll(async () => Number(await canvas.getAttribute("data-player-x")))
    .toBeGreaterThan(initialX + 0.2);
});

test("pizza game persists through localStorage when the API is absent", async ({
  page,
}) => {
  await page.route("**/api/games/pizza-shop/**", (route) =>
    route.fulfill({ status: 404, body: "Not found" }),
  );
  await page.goto("/?game=pizza-shop");
  const canvas = page.locator("#pizza-canvas");
  await expect(canvas).toHaveAttribute("data-game-ready", "true");
  await expect(canvas).toHaveAttribute("data-save-mode", "local");
  await page
    .getByRole("button", { name: "Skip the Pizza School guide" })
    .click();
  await page.getByRole("button", { name: "Get supplies" }).click();
  await expect(page.locator("#pizza-ingredients")).toHaveText("3", {
    timeout: 8_000,
  });

  await page.reload();
  await expect(canvas).toHaveAttribute("data-save-mode", "local");
  await expect(page.locator("#pizza-ingredients")).toHaveText("3");
  await expect
    .poll(() =>
      page.evaluate(() =>
        localStorage.getItem("poodle-games.pizza-shop.save.v1"),
      ),
    )
    .not.toBeNull();
});

test("pizza page has no automatically detectable accessibility violations", async ({
  page,
}) => {
  await openPizza(page);
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});
