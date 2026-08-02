const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;

async function openFarm(page) {
  await page.goto("/");
  const canvas = page.locator("#game-canvas");
  await expect(canvas).toHaveAttribute("data-game-ready", "true");
  await expect(page.getByText("Farm ready.")).toBeVisible();
  return canvas;
}

async function canvasPoint(canvas, datasetName) {
  await expect(canvas).toHaveAttribute(datasetName, /.+/);
  const [bounds, value] = await Promise.all([
    canvas.boundingBox(),
    canvas.getAttribute(datasetName),
  ]);
  if (!bounds || !value)
    throw new Error(`Missing canvas point ${datasetName}.`);
  const point = JSON.parse(value);
  return { x: bounds.x + point.x, y: bounds.y + point.y, ...point };
}

async function visibleCanvasPoint(page, canvas, datasetName) {
  const bounds = await canvas.boundingBox();
  const value = await canvas.getAttribute(datasetName);
  if (!bounds || !value)
    throw new Error(`Missing canvas points ${datasetName}.`);
  const points = JSON.parse(value);
  for (const point of points) {
    const candidate = {
      x: bounds.x + point.x,
      y: bounds.y + point.y,
      ...point,
    };
    const isVisible = await page.evaluate(
      ({ x, y }) => document.elementFromPoint(x, y)?.id === "game-canvas",
      candidate,
    );
    if (isVisible) return candidate;
  }
  throw new Error(`No unobscured canvas point in ${datasetName}.`);
}

test("farm opens with a tiny Poppy, storybook buildings, and a clear first action", async ({
  page,
}) => {
  const canvas = await openFarm(page);
  await expect(page.locator(".brand-card")).toHaveCount(0);
  await expect(page.locator(".guide-card")).toHaveCount(0);
  await expect(canvas).toHaveAttribute(
    "data-building-style",
    "cinematic-storybook",
  );
  await expect(canvas).toHaveAttribute("data-scene-style", "natural-low-poly");
  await expect(canvas).toHaveAttribute("data-grass-tuft-count", "24");
  await expect(canvas).toHaveAttribute(
    "data-poodle-coat-style",
    "curly-breed-aware",
  );
  await expect(canvas).toHaveAttribute("data-dog-count", "1");
  await expect(canvas).toHaveAttribute("data-ready-crops", "6");
  await expect(page.locator(".animal-card")).toHaveCount(1);
  await expect(page.locator(".animal-card")).toContainText("0 months · puppy");
  await expect(page.locator("#first-day-quest")).toBeVisible();
  await expect(page.locator("#first-day-title")).toHaveText(
    "Poppy needs breakfast!",
  );
  await expect(
    page.getByRole("button", { name: "Start First Day by feeding Poppy" }),
  ).toBeEnabled();
  await expect(page.getByRole("button", { name: "Buy Biscuit" })).toBeEnabled();
});

test("First Day quest teaches the rewarding care loop and stays dismissed", async ({
  page,
}) => {
  const canvas = await openFarm(page);
  await expect(canvas).toHaveAttribute("data-first-day-step", "0");

  await page
    .getByRole("button", { name: "Start First Day by feeding Poppy" })
    .click();
  await expect(canvas).toHaveAttribute("data-first-day-step", "1", {
    timeout: 10_000,
  });
  await expect(page.locator("#first-day-title")).toHaveText(
    "Great job — she danced!",
  );
  await expect(page.locator("#world-hint")).toBeVisible();

  const crop = await visibleCanvasPoint(
    page,
    canvas,
    "data-ready-crop-screen-positions",
  );
  await page.mouse.click(crop.x, crop.y);
  await expect(canvas).toHaveAttribute("data-first-day-step", "2", {
    timeout: 5_000,
  });

  await page.getByRole("button", { name: /Make puppy food/ }).click();
  await expect(canvas).toHaveAttribute("data-first-day-step", "3", {
    timeout: 8_000,
  });

  await page.getByRole("button", { name: /Plant new corn/ }).click();
  await expect(canvas).toHaveAttribute("data-first-day-step", "4", {
    timeout: 8_000,
  });
  await expect(page.locator("#first-day-title")).toHaveText("You did it! ⭐");

  await page.getByRole("button", { name: "Keep playing" }).click();
  await expect(page.locator("#first-day-quest")).toBeHidden();
  await expect(canvas).toHaveAttribute("data-first-day-step", "done");
  await expect
    .poll(() =>
      page.evaluate(() => localStorage.getItem("poodle-farm.first-day.v1")),
    )
    .toBe("done");

  await page.reload();
  await expect(canvas).toHaveAttribute("data-game-ready", "true");
  await expect(page.locator("#first-day-quest")).toBeHidden();
});

test("First Day quest fits a 320px screen and can be skipped", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const canvas = await openFarm(page);
  const quest = page.locator("#first-day-quest");
  const action = page.getByRole("button", {
    name: "Start First Day by feeding Poppy",
  });
  const [questBounds, actionBounds] = await Promise.all([
    quest.boundingBox(),
    action.boundingBox(),
  ]);
  expect(questBounds).not.toBeNull();
  expect(questBounds.x).toBeGreaterThanOrEqual(0);
  expect(questBounds.x + questBounds.width).toBeLessThanOrEqual(320);
  expect(actionBounds.width).toBeGreaterThanOrEqual(44);
  expect(actionBounds.height).toBeGreaterThanOrEqual(44);

  await page.getByRole("button", { name: "Skip the First Day guide" }).click();
  await expect(quest).toBeHidden();
  await expect(canvas).toHaveAttribute("data-first-day-step", "done");
});

test("tapping ripe corn removes it and planting starts timed regrowth", async ({
  page,
}) => {
  const canvas = await openFarm(page);
  const crop = await visibleCanvasPoint(
    page,
    canvas,
    "data-ready-crop-screen-positions",
  );
  await page.mouse.click(crop.x, crop.y);

  await expect(page.locator("#crops")).toHaveText("1");
  await expect(canvas).toHaveAttribute("data-ready-crops", "5");

  await page.getByRole("button", { name: "Plant corn" }).click();
  await expect(page.locator("#coins")).toHaveText("130");
  await expect(canvas).toHaveAttribute("data-action-animation", "idle", {
    timeout: 5_000,
  });
  await expect(canvas).toHaveAttribute("data-ready-crops", "5");
  await expect(canvas).not.toHaveAttribute(
    "data-growing-crop-screen-position",
    "",
  );
});

test("making feed removes a ripe corn plant directly", async ({ page }) => {
  const canvas = await openFarm(page);
  await page.getByRole("button", { name: "Make feed" }).click();
  await expect(page.locator("#feed")).toHaveText("4");
  await expect(canvas).toHaveAttribute("data-ready-crops", "5");
  await expect(page.locator("#status-message")).toHaveText(
    "A ripe corn plant became two puppy feed portions.",
  );
});

test("feeding grows Poppy, creates collectible poop, and fertilizes corn", async ({
  page,
}) => {
  const canvas = await openFarm(page);
  await page.getByRole("button", { name: "Skip the First Day guide" }).click();

  await page.locator('[data-action="feed"]').click();
  await expect(page.locator(".animal-card")).toContainText("3 months · puppy", {
    timeout: 10_000,
  });
  await expect
    .poll(async () => {
      const activities = JSON.parse(
        (await canvas.getAttribute("data-dog-activities")) || "[]",
      );
      return activities.find((dog) => dog.id === "poppy")?.activity;
    })
    .toBe("dancing");
  await page.locator('[data-action="feed"]').click();
  await expect(page.locator(".animal-card")).toContainText("6 months · puppy", {
    timeout: 10_000,
  });
  await expect(canvas).toHaveAttribute("data-poop-count", "1");
  await expect(canvas).toHaveAttribute("data-action-animation", "idle", {
    timeout: 5_000,
  });

  const poop = await canvasPoint(canvas, "data-poop-screen-position");
  await page.mouse.click(poop.x, poop.y);
  await expect(page.locator("#manure")).toHaveText("1");
  await expect(page.locator("#coins")).toHaveText("145");
  await expect(canvas).toHaveAttribute("data-poop-count", "0");

  await page.getByRole("button", { name: "Plant corn" }).click();
  await expect(canvas).toHaveAttribute("data-action-animation", "idle", {
    timeout: 5_000,
  });
  const growing = await visibleCanvasPoint(
    page,
    canvas,
    "data-growing-crop-screen-positions",
  );
  await page.mouse.click(growing.x, growing.y);
  await expect(page.locator("#manure")).toHaveText("0");
  await expect(page.locator("#status-message")).toHaveText(
    "Fertilized corn will grow much faster.",
  );
});

test("buying, feeding, and dragging two adult breeds creates hybrid babies", async ({
  page,
}) => {
  const canvas = await openFarm(page);
  await page.evaluate(async () => {
    const act = async (body) => {
      const response = await fetch("/api/farm/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) throw new Error(JSON.stringify(await response.json()));
      return response.json();
    };
    const bought = await act({ action: "buy", breedId: "apricot-poodle" });
    const biscuit = bought.state.animals.find(
      (animal) => animal.breedId === "apricot-poodle",
    );
    await act({ action: "process" });
    for (let index = 0; index < 4; index += 1) {
      await act({ action: "feed", animalId: "poppy" });
    }
    for (let index = 0; index < 2; index += 1) {
      await act({ action: "process" });
    }
    for (let index = 0; index < 4; index += 1) {
      await act({ action: "feed", animalId: biscuit.id });
    }
    await act({ action: "process" });
  });
  await page.reload();
  await expect(canvas).toHaveAttribute("data-dog-count", "2");
  await expect(page.locator(".animal-card")).toHaveCount(2);
  await expect(page.locator(".animal-card").nth(0)).toContainText(
    "1 year · adult",
  );
  await expect(page.locator(".animal-card").nth(1)).toContainText(
    "1 year · adult",
  );

  const bounds = await canvas.boundingBox();
  if (!bounds) throw new Error("Game canvas is not visible.");
  const positions = JSON.parse(
    await canvas.getAttribute("data-dog-screen-positions"),
  );
  const poppy = positions.find((dog) => dog.id === "poppy");
  const biscuit = positions.find((dog) => dog.id !== "poppy");
  await page.mouse.move(bounds.x + poppy.x, bounds.y + poppy.y);
  await page.mouse.down();
  await page.mouse.move(bounds.x + biscuit.x, bounds.y + biscuit.y, {
    steps: 12,
  });
  await page.mouse.up();

  await expect
    .poll(async () => Number(await canvas.getAttribute("data-dog-count")), {
      timeout: 10_000,
    })
    .toBeGreaterThanOrEqual(3);
  const count = await page.locator(".animal-card").count();
  expect(count).toBeGreaterThanOrEqual(3);
  expect(count).toBeLessThanOrEqual(5);
  await expect(page.locator(".animal-card").last()).toContainText(
    "0 months · puppy",
  );
});

test("a selected adult sale funds a selectable newborn market breed", async ({
  page,
}) => {
  const canvas = await openFarm(page);
  await page.evaluate(async () => {
    const act = async (body) => {
      const response = await fetch("/api/farm/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) throw new Error(JSON.stringify(await response.json()));
      return response.json();
    };
    const bought = await act({ action: "buy", breedId: "apricot-poodle" });
    const biscuit = bought.state.animals.find(
      (animal) => animal.breedId === "apricot-poodle",
    );
    await act({ action: "feed", animalId: biscuit.id });
    await act({ action: "feed", animalId: biscuit.id });
    await act({ action: "process" });
    await act({ action: "feed", animalId: biscuit.id });
    await act({ action: "feed", animalId: biscuit.id });
  });
  await page.reload();
  await page.locator("#farm-game .farm-book summary").click();
  await page
    .getByRole("button", { name: "Select Biscuit, 1 year · adult" })
    .click();
  await page.getByRole("button", { name: "Sell Biscuit" }).click();
  await expect(page.locator("#coins")).toHaveText("175");
  await expect(page.locator(".animal-card")).toHaveCount(1);
  await expect(canvas).toHaveAttribute("data-action-animation", "idle", {
    timeout: 5_000,
  });

  await page.getByRole("button", { name: /Select Mochi, a newborn/ }).click();
  await page.getByRole("button", { name: "Buy Mochi" }).click();
  await expect(page.locator("#coins")).toHaveText("30");
  await expect(page.locator(".animal-card")).toHaveCount(2);
  await expect(page.locator(".animal-card").last()).toContainText(
    "MochiWhite Poodle · 0 months · puppy",
  );
});

test("keyboard movement and camera recentering remain available", async ({
  page,
}) => {
  const canvas = await openFarm(page);
  const initialX = Number(await canvas.getAttribute("data-player-x"));

  await canvas.focus();
  await page.keyboard.press("ArrowRight");
  await expect
    .poll(async () => Number(await canvas.getAttribute("data-player-x")))
    .toBeGreaterThan(initialX + 0.35);
  await page.getByRole("button", { name: "Center camera on farmer" }).click();
  await expect(canvas).toBeFocused();
});

test("poodles cannot pass through the farmer", async ({ page }) => {
  const canvas = await openFarm(page);
  const bounds = await canvas.boundingBox();
  if (!bounds) throw new Error("Game canvas is not visible.");
  const dogs = JSON.parse(
    await canvas.getAttribute("data-dog-screen-positions"),
  );
  const player = JSON.parse(
    await canvas.getAttribute("data-player-screen-position"),
  );
  await page.mouse.move(bounds.x + dogs[0].x, bounds.y + dogs[0].y);
  await page.mouse.down();
  await page.mouse.move(bounds.x + player.x, bounds.y + player.y, {
    steps: 10,
  });
  await page.mouse.up();

  await expect
    .poll(async () => {
      const playerX = Number(await canvas.getAttribute("data-player-x"));
      const playerZ = Number(await canvas.getAttribute("data-player-z"));
      const dogX = Number(await canvas.getAttribute("data-dog-x"));
      const dogZ = Number(await canvas.getAttribute("data-dog-z"));
      return Math.hypot(playerX - dogX, playerZ - dogZ);
    })
    .toBeGreaterThanOrEqual(0.7);
});

test("API failure reveals the farm scene and a recoverable error state", async ({
  page,
}) => {
  await page.route("**/api/farm/state", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({
        error: {
          code: "farm_unavailable",
          message: "The farm is resting. Try again shortly.",
        },
      }),
    }),
  );
  await page.goto("/");

  await expect(page.locator("#game-canvas")).toHaveAttribute(
    "data-game-ready",
    "true",
  );
  await expect(page.locator("#loading-screen")).toBeHidden();
  await expect(
    page.getByText("The farm is resting. Try again shortly."),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Plant corn" })).toBeDisabled();
});

test("a missing API falls back to a persistent browser save", async ({
  page,
}) => {
  let apiRequests = 0;
  await page.route("**/api/farm/**", (route) => {
    apiRequests += 1;
    return route.fulfill({ status: 404, body: "Not found" });
  });
  await page.goto("/");
  const canvas = page.locator("#game-canvas");
  await expect(canvas).toHaveAttribute("data-game-ready", "true");
  await expect(canvas).toHaveAttribute("data-save-mode", "local");
  await expect(page.locator("#status-message")).toHaveText(
    "Farm ready — saved on this device.",
  );

  const crop = await visibleCanvasPoint(
    page,
    canvas,
    "data-ready-crop-screen-positions",
  );
  await page.mouse.click(crop.x, crop.y);
  await expect(page.locator("#crops")).toHaveText("1");
  expect(apiRequests).toBe(1);

  await page.reload();
  await expect(canvas).toHaveAttribute("data-save-mode", "local");
  await expect(page.locator("#crops")).toHaveText("1");
  expect(apiRequests).toBe(2);
  await expect
    .poll(() =>
      page.evaluate(() => localStorage.getItem("poodle-farm.save.v1")),
    )
    .not.toBeNull();
});

test("an unreadable browser save recovers to a fresh farm", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("poodle-farm.save.v1", "not-json"),
  );
  await page.route("**/api/farm/**", (route) =>
    route.fulfill({ status: 404, body: "Not found" }),
  );
  await page.goto("/");

  await expect(page.locator("#status-message")).toHaveText(
    "Farm ready — an unreadable device save was reset.",
  );
  await expect(page.locator("#coins")).toHaveText("140");
  await expect(page.locator(".animal-card")).toHaveCount(1);
});

test("core page has no automatically detectable accessibility violations", async ({
  page,
}) => {
  await openFarm(page);
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});
