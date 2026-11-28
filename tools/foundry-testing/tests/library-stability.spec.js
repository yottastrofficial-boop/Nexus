import { test, expect } from "@playwright/test";

const libraryPanel = '[data-tool-panel="library"]';

test("Biblioteca abre, pesquisa, alterna visualização e fecha sem duplicar a janela", async ({ page }) => {
  const opened = await page.evaluate(async () => {
    const application = await game.nexus.library.open();
    return {
      exists: Boolean(application),
      rendered: Boolean(application?.rendered),
      id: application?.id ?? null
    };
  });

  expect(opened.exists).toBe(true);
  await expect(page.locator(libraryPanel)).toBeVisible();

  const panel = page.locator(libraryPanel);
  const search = panel.locator("[data-library-search]");
  await expect(search).toBeVisible();
  await search.fill('type:component "teste de estabilidade"');
  await expect(search).toHaveValue('type:component "teste de estabilidade"');

  await panel.locator('[data-library-collection-view-mode="list"]').click();
  await expect(panel.locator("[data-library-generic-items]")).toHaveAttribute("data-view-mode", "list");

  await panel.locator('[data-library-collection-view-mode="grid"]').click();
  await expect(panel.locator("[data-library-generic-items]")).toHaveAttribute("data-view-mode", "grid");

  await panel.locator('[data-library-smart-view="favorites"]').click();
  await expect(panel.locator('[data-library-smart-view="favorites"]')).toHaveClass(/active/);
  await panel.locator('[data-library-smart-view="all"]').click();
  await expect(panel.locator('[data-library-smart-view="all"]')).toHaveClass(/active/);

  await page.evaluate(async () => {
    const application = game.nexus.library.application;
    if (application) await application.close();
  });
  await expect(page.locator(libraryPanel)).toHaveCount(0);

  await page.evaluate(async () => {
    await game.nexus.library.open();
    return true;
  });
  await expect(page.locator(libraryPanel)).toBeVisible();
  await expect(page.locator(libraryPanel)).toHaveCount(1);
  await expect(page.locator(libraryPanel).locator("[data-library-search]")).toBeVisible();

  await page.evaluate(async () => {
    const application = game.nexus.library.application;
    if (application) await application.close();
  });
  await expect(page.locator(libraryPanel)).toHaveCount(0);
});
