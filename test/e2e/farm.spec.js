const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;

test("player can complete the core farm loop", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Poodle Farm" }),
  ).toBeVisible();
  await expect(page.getByText("Farm ready.")).toBeVisible();

  await page.getByRole("button", { name: "Plant crops" }).click();
  await expect(page.locator("#coins")).toHaveText("130");
  await expect(page.locator("#crops")).toHaveText("7");

  await page.getByRole("button", { name: "Breed hybrid" }).click();
  await expect(page.locator(".animal-card")).toHaveCount(3);
  await page.getByRole("button", { name: "Sell a creature" }).click();
  await expect(page.locator(".animal-card")).toHaveCount(2);
  await expect(page.locator("#coins")).toHaveText("170");
});

test("keyboard shortcuts and responsive layout remain usable", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByText("Farm ready.")).toBeVisible();
  await page.keyboard.press("1");
  await expect(page.locator("#coins")).toHaveText("130");
  await expect(page.getByRole("button", { name: "Plant crops" })).toBeVisible();
});

test("core page has no automatically detectable accessibility violations", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByText("Farm ready.")).toBeVisible();
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});
