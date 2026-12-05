import { test, expect } from "@playwright/test";

const expectedWorldId = String(process.env.FOUNDRY_TEST_WORLD_ID ?? "").trim();

test("Inspector mantém uma única janela durante abertura repetida, troca de abas e reabertura", async ({ page }) => {
  if (!expectedWorldId) {
    throw new Error("Defina FOUNDRY_TEST_WORLD_ID com o ID exato do mundo descartável.");
  }

  await page.goto("/");
  await page.waitForFunction(() => Boolean(window.game?.ready && window.game?.system), undefined, { timeout: 45_000 });
  const runtime = await page.evaluate(() => ({
    systemId: game.system?.id ?? null,
    worldId: game.world?.id ?? null,
    isGM: Boolean(game.user?.isGM)
  }));
  expect(runtime.systemId).toBe("nexus");
  expect(runtime.worldId).toBe(expectedWorldId);
  expect(runtime.isGM).toBe(true);

  const actorName = `NEXUS WORKSPACE ${new Date().toISOString()}`;
  let actorId;
  let sheetWindow;
  try {
    actorId = await page.evaluate(async name => {
      const actor = await Actor.create({ name, type: "player-character" });
      if (!actor) throw new Error("Foundry não criou o Actor temporário.");
      await actor.sheet.render({ force: true });
      return actor.id;
    }, actorName);

    const sheet = page.locator("form.nexus-sheet");
    await expect(sheet).toBeVisible();
    const railButton = page.locator('.nexus-floating-left [data-floating-panel="component"]');
    await expect(railButton).toBeVisible();

    // Dispatch synchronously to exercise duplicate requests while ApplicationV2 is opening.
    await railButton.evaluate(button => {
      button.click();
      button.click();
      button.click();
    });

    sheetWindow = page.locator(".nexus-panel-window");
    await expect(sheetWindow).toHaveCount(1);
    await expect(sheetWindow).toBeVisible();

    const properties = sheetWindow.locator('[data-inspector-workspace-panel="component"]');
    const organization = sheetWindow.locator('[data-inspector-workspace-panel="layers"]');
    const behavior = sheetWindow.locator('[data-inspector-workspace-panel="behavior"]');
    await expect(properties).toBeVisible();

    await sheetWindow.locator('[data-inspector-workspace-tab="layers"]').click();
    await expect(organization).toBeVisible();
    await expect(properties).toBeHidden();
    await expect(sheetWindow).toHaveCount(1);

    await sheetWindow.locator('[data-inspector-workspace-tab="behavior"]').click();
    await expect(behavior).toBeVisible();
    await expect(organization).toBeHidden();
    await expect(sheetWindow).toHaveCount(1);

    await sheetWindow.evaluate(element => {
      element.dispatchEvent(new KeyboardEvent("keydown", {
        key: "Escape", bubbles: true, cancelable: true, composed: true
      }));
    });
    await expect(page.locator(".nexus-panel-window")).toHaveCount(0);

    await railButton.click();
    await expect(page.locator(".nexus-panel-window")).toHaveCount(1);
    await expect(page.locator('.nexus-panel-window [data-inspector-workspace-tab="behavior"][aria-selected="true"]')).toBeVisible();
  } finally {
    if (actorId) {
      await page.evaluate(async id => {
        const actor = game.actors.get(id);
        if (actor?.sheet?.rendered) await actor.sheet.close();
        if (actor) await actor.delete();
      }, actorId);
    }
  }
});

test("janelas do Inspector pertencem a fichas diferentes e fecham isoladamente", async ({ page }) => {
  if (!expectedWorldId) {
    throw new Error("Defina FOUNDRY_TEST_WORLD_ID com o ID exato do mundo descartável.");
  }

  await page.goto("/");
  await page.waitForFunction(() => Boolean(window.game?.ready && window.game?.system), undefined, { timeout: 45_000 });
  const runtime = await page.evaluate(() => ({
    systemId: game.system?.id ?? null,
    worldId: game.world?.id ?? null,
    isGM: Boolean(game.user?.isGM)
  }));
  expect(runtime.systemId).toBe("nexus");
  expect(runtime.worldId).toBe(expectedWorldId);
  expect(runtime.isGM).toBe(true);

  const ids = [];
  try {
    for (const suffix of ["A", "B"]) {
      const id = await page.evaluate(async name => {
        const actor = await Actor.create({ name, type: "player-character" });
        if (!actor) throw new Error("Foundry não criou o Actor temporário.");
        await actor.sheet.render({ force: true });
        return actor.id;
      }, `NEXUS WORKSPACE ${suffix} ${new Date().toISOString()}`);
      ids.push(id);
    }

    const sheets = page.locator("form.nexus-sheet");
    await expect(sheets).toHaveCount(2);
    const portals = page.locator(".nexus-floating-ui");
    await expect(portals).toHaveCount(2);

    for (let index = 0; index < 2; index++) {
      await portals.nth(index).locator('[data-floating-panel="component"]').click();
    }
    const windows = page.locator(".nexus-panel-window");
    await expect(windows).toHaveCount(2);

    await windows.first().evaluate(element => {
      element.dispatchEvent(new KeyboardEvent("keydown", {
        key: "Escape", bubbles: true, cancelable: true, composed: true
      }));
    });
    await expect(windows).toHaveCount(1);
    await expect(windows.first()).toBeVisible();
  } finally {
    for (const id of ids) {
      await page.evaluate(async actorId => {
        const actor = game.actors.get(actorId);
        if (actor?.sheet?.rendered) await actor.sheet.close();
        if (actor) await actor.delete();
      }, id);
    }
  }
});
