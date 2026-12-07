import { test, expect } from "@playwright/test";

const expectedWorldId = String(process.env.FOUNDRY_TEST_WORLD_ID ?? "").trim();

test("Propriedades, Camadas e Comportamento abrem em janelas independentes de 400x600", async ({ page }) => {
  if (!expectedWorldId) throw new Error("Defina FOUNDRY_TEST_WORLD_ID com o ID exato do mundo descartável.");
  await page.goto("/");
  await page.waitForFunction(() => Boolean(window.game?.ready && window.game?.system), undefined, { timeout: 45_000 });
  const runtime = await page.evaluate(() => ({
    systemId: game.system?.id ?? null, worldId: game.world?.id ?? null, isGM: Boolean(game.user?.isGM)
  }));
  expect(runtime.systemId).toBe("nexus");
  expect(runtime.worldId).toBe(expectedWorldId);
  expect(runtime.isGM).toBe(true);

  const actorName = `NEXUS PANELS ${new Date().toISOString()}`;
  let actorId;
  try {
    actorId = await page.evaluate(async name => {
      const actor = await Actor.create({ name, type: "player-character" });
      if (!actor) throw new Error("Foundry não criou o Actor temporário.");
      await actor.sheet.render({ force: true });
      return actor.id;
    }, actorName);

    const sheet = page.locator("form.nexus-sheet");
    await expect(sheet).toBeVisible();
    const propertiesButton = page.locator('.nexus-floating-left [data-floating-panel="component"]');
    const layersButton = page.locator('.nexus-floating-left [data-floating-panel="layers"]');
    const behaviorButton = page.locator('.nexus-floating-left [data-floating-panel="behavior"]');
    await expect(propertiesButton).toBeVisible();

    // Repeated requests for one key must still create only one ApplicationV2 window.
    await propertiesButton.evaluate(button => { button.click(); button.click(); button.click(); });
    const propertiesWindow = page.locator('.nexus-panel-window[data-nexus-panel-key="component"]');
    await expect(propertiesWindow).toHaveCount(1);
    await layersButton.click();
    await behaviorButton.click();

    const windows = page.locator(".nexus-panel-window");
    await expect(windows).toHaveCount(3);
    const layersWindow = page.locator('.nexus-panel-window[data-nexus-panel-key="layers"]');
    const behaviorWindow = page.locator('.nexus-panel-window[data-nexus-panel-key="behavior"]');
    await expect(propertiesWindow).toBeVisible();
    await expect(layersWindow).toBeVisible();
    await expect(behaviorWindow).toBeVisible();

    // The remaining sheet tools must also open as independent 400x600 windows.
    for (const key of ["style", "settings", "aliases"]) {
      await page.locator(`.nexus-floating-left [data-floating-panel="${key}"]`).click();
      await expect(page.locator(`.nexus-panel-window[data-nexus-panel-key="${key}"]`)).toBeVisible();
    }
    await expect(windows).toHaveCount(6);

    const geometry = await windows.evaluateAll(elements => elements.map(element => {
      const rect = element.getBoundingClientRect();
      return { key: element.dataset.nexusPanelKey, left: rect.left, right: rect.right, width: rect.width, height: rect.height };
    }));
    expect(geometry).toHaveLength(6);
    for (const rect of geometry) {
      expect(Math.round(rect.width), `${rect.key} window width`).toBe(400);
      expect(Math.round(rect.height), `${rect.key} window height`).toBe(600);
    }
    const editorGeometry = geometry.filter(item => ["component", "layers", "behavior"].includes(item.key));
    expect(editorGeometry).toHaveLength(3);
    const ordered = [...editorGeometry].sort((a, b) => a.left - b.left);
    expect(ordered[0].right).toBeLessThanOrEqual(ordered[1].left);
    expect(ordered[1].right).toBeLessThanOrEqual(ordered[2].left);

    // The Universal Library is a separate ApplicationV2, not a seventh 400x600 panel.
    await page.locator('.nexus-floating-left [data-floating-panel="library"]').click();
    const libraryWindow = page.locator(".nexus-library-application");
    await expect(libraryWindow).toBeVisible();
    const libraryGeometry = await libraryWindow.evaluate(element => {
      const rect = element.getBoundingClientRect();
      return { width: rect.width, height: rect.height };
    });
    expect(Math.round(libraryGeometry.width)).toBe(900);
    expect(Math.round(libraryGeometry.height)).toBe(600);
    await page.evaluate(async () => {
      const app = Object.values(ui.windows ?? {}).find(instance =>
        instance?.element?.classList?.contains("nexus-library-application")
      );
      if (app?.rendered) await app.close();
    });
    await expect(libraryWindow).toHaveCount(0);

    // Apply every built-in theme to a detached sample window and verify that
    // panel and field tokens reach the rendered controls.
    const themeResults = await page.evaluate(async () => {
      const { applyScopedTheme, THEME_TOKENS } = await import("/systems/nexus/scripts/core/theme.js");
      const sample = document.createElement("section");
      sample.className = "nexus-panel-window";
      sample.innerHTML = '<div class="nexus-tool-panel"><label>Campo de teste<input type="text" value="NEXUS"></label><button type="button">Ação</button></div>';
      const hadDesignClass = document.documentElement.classList.contains("nexus-design-system");
      document.documentElement.classList.add("nexus-design-system");
      document.body.append(sample);
      try {
        return Object.entries(THEME_TOKENS).map(([themeId, tokens]) => {
          applyScopedTheme(sample, { theme: themeId }, {}, {
            root: { classList: { contains: () => false } }
          });
          const input = sample.querySelector("input");
          const button = sample.querySelector("button");
          return {
            themeId,
            panelText: sample.style.getPropertyValue("--nexus-panel-text"),
            panelBackground: sample.style.getPropertyValue("--nexus-panel-bg"),
            inputText: getComputedStyle(input).color,
            inputBackground: getComputedStyle(input).backgroundColor,
            buttonText: getComputedStyle(button).color
          };
        });
      } finally {
        sample.remove();
        if (!hadDesignClass) document.documentElement.classList.remove("nexus-design-system");
      }
    });
    expect(themeResults).toHaveLength(12);
    for (const theme of themeResults) {
      expect(theme.panelText).toMatch(/^#[0-9a-f]{6}$/i);
      expect(theme.panelBackground).toMatch(/^#[0-9a-f]{6}$/i);
      expect(theme.inputText).not.toBe("rgba(0, 0, 0, 0)");
      expect(theme.inputBackground).not.toBe("rgba(0, 0, 0, 0)");
      expect(theme.buttonText).not.toBe("rgba(0, 0, 0, 0)");
    }

    // Create/select a real temporary component, then exercise the flow editor in its own window.
    await page.evaluate(async id => {
      const sheet = game.actors.get(id)?.sheet;
      if (!sheet) throw new Error("Ficha temporária não encontrada.");
      let component = sheet._currentLayout?.components?.[0];
      if (!component) {
        const insert = sheet.element?.querySelector("[data-editor-insert]");
        if (!insert?.dataset.editorInsert) throw new Error("Nenhum tipo de componente disponível para o teste.");
        const componentId = await sheet._addComponent(insert.dataset.editorInsert);
        component = sheet._currentLayout?.components?.find(item => item.id === componentId);
      }
      if (!component) throw new Error("Não foi possível preparar o componente de teste.");
      sheet._setSelection($(sheet.element), [component.id]);
    }, actorId);

    await behaviorButton.click();
    const addFlow = behaviorWindow.locator(".nexus-interaction-add-flow");
    await expect(addFlow).toBeVisible();
    await addFlow.click();
    await expect(behaviorWindow.locator("[data-interaction-flow-tab]")).toHaveCount(1);

    // Exercise the complete editor lifecycle, not only the initial flow creation.
    const triggerGroup = behaviorWindow.locator(".nexus-interaction-trigger-group");
    const conditionGroup = behaviorWindow.locator(".nexus-interaction-condition-group");
    const actionGroup = behaviorWindow.locator(".nexus-interaction-actions");
    await triggerGroup.locator('[data-interaction-action="add-trigger"]').click();
    await expect(triggerGroup.locator(".nexus-interaction-trigger-row")).toHaveCount(1);
    await conditionGroup.locator('[data-interaction-action="add-condition"]').click();
    await expect(conditionGroup.locator(".nexus-interaction-condition-row")).toHaveCount(1);
    await actionGroup.locator('[data-interaction-action="add-action"]').click();
    await expect(actionGroup.locator(".nexus-interaction-action")).toHaveCount(1);

    const actionName = actionGroup.locator(".nexus-interaction-action-title");
    await actionName.fill("Ação de teste persistente");
    await actionName.dispatchEvent("change");
    await expect(actionName).toHaveValue("Ação de teste persistente");

    // Rename, duplicate and remove a flow; the original must remain intact.
    await behaviorWindow.locator('[data-interaction-action="edit-flow-name"]').click();
    const flowName = behaviorWindow.locator('[aria-label="Nome do fluxo"]');
    await flowName.fill("Fluxo de validação");
    await flowName.press("Enter");
    await expect(behaviorWindow.locator("[data-interaction-flow-tab]")).toHaveText("Fluxo de validação");

    await behaviorWindow.locator('[data-interaction-action="duplicate-flow"]').click();
    await expect(behaviorWindow.locator("[data-interaction-flow-tab]")).toHaveCount(2);
    await behaviorWindow.locator('[data-interaction-action="remove-flow"]').click();
    await expect(behaviorWindow.locator("[data-interaction-flow-tab]")).toHaveCount(1);
    await expect(behaviorWindow.locator("[data-interaction-flow-tab]")).toHaveText("Fluxo de validação");

    // Removing nested elements must also update the model and rendered editor.
    await actionGroup.locator('[data-interaction-action="remove-action"]').click();
    await expect(actionGroup.locator(".nexus-interaction-action")).toHaveCount(0);
    await conditionGroup.locator('[data-interaction-action="remove-condition"]').click();
    await expect(conditionGroup.locator(".nexus-interaction-condition-row")).toHaveCount(0);
    await triggerGroup.locator('[data-interaction-action="remove-trigger"]').click();
    await expect(triggerGroup.locator(".nexus-interaction-trigger-row")).toHaveCount(0);

    // Add one of each again so persistence is checked with actual configured data.
    await triggerGroup.locator('[data-interaction-action="add-trigger"]').click();
    await conditionGroup.locator('[data-interaction-action="add-condition"]').click();
    await actionGroup.locator('[data-interaction-action="add-action"]').click();
    await actionGroup.locator(".nexus-interaction-action-title").fill("Ação preservada");
    await actionGroup.locator(".nexus-interaction-action-title").dispatchEvent("change");

    // Closing Behavior must not close or replace Properties and Layers.
    await behaviorWindow.evaluate(element => {
      element.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true, composed: true }));
    });
    await expect(behaviorWindow).toHaveCount(0);
    await expect(propertiesWindow).toBeVisible();
    await expect(layersWindow).toBeVisible();

    // Reopen the Actor sheet itself: the flow must survive a full sheet lifecycle.
    await page.evaluate(async id => {
      const actor = game.actors.get(id);
      if (!actor) throw new Error("Actor temporário não encontrado após criar o fluxo.");
      if (actor.sheet?.rendered) await actor.sheet.close();
      await actor.sheet.render({ force: true });
    }, actorId);
    const reopenedBehaviorButton = page.locator('.nexus-floating-left [data-floating-panel="behavior"]');
    await reopenedBehaviorButton.click();
    const reopenedBehaviorWindow = page.locator('.nexus-panel-window[data-nexus-panel-key="behavior"]');
    await expect(reopenedBehaviorWindow).toHaveCount(1);
    await expect(reopenedBehaviorWindow.locator("[data-interaction-flow-tab]")).toHaveCount(1);
    await expect(reopenedBehaviorWindow.locator("[data-interaction-flow-tab]")).toHaveText("Fluxo de validação");
    await expect(reopenedBehaviorWindow.locator(".nexus-interaction-trigger-row")).toHaveCount(1);
    await expect(reopenedBehaviorWindow.locator(".nexus-interaction-condition-row")).toHaveCount(1);
    await expect(reopenedBehaviorWindow.locator(".nexus-interaction-action")).toHaveCount(1);
    await expect(reopenedBehaviorWindow.locator(".nexus-interaction-action-title")).toHaveValue("Ação preservada");
  } finally {
    if (actorId) await page.evaluate(async id => {
      const actor = game.actors.get(id);
      if (actor?.sheet?.rendered) await actor.sheet.close();
      if (actor) await actor.delete();
    }, actorId);
  }
});

test("janelas de fichas diferentes permanecem isoladas e fecham independentemente", async ({ page }) => {
  if (!expectedWorldId) throw new Error("Defina FOUNDRY_TEST_WORLD_ID com o ID exato do mundo descartável.");
  await page.goto("/");
  await page.waitForFunction(() => Boolean(window.game?.ready && window.game?.system), undefined, { timeout: 45_000 });
  const runtime = await page.evaluate(() => ({
    systemId: game.system?.id ?? null, worldId: game.world?.id ?? null, isGM: Boolean(game.user?.isGM)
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
      }, `NEXUS PANELS ${suffix} ${new Date().toISOString()}`);
      ids.push(id);
    }
    const portals = page.locator(".nexus-floating-ui");
    await expect(portals).toHaveCount(2);
    for (let index = 0; index < 2; index++) await portals.nth(index).locator('[data-floating-panel="component"]').click();
    const windows = page.locator('.nexus-panel-window[data-nexus-panel-key="component"]');
    await expect(windows).toHaveCount(2);
    await windows.first().evaluate(element => {
      element.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true, composed: true }));
    });
    await expect(windows).toHaveCount(1);
    await expect(windows.first()).toBeVisible();
  } finally {
    for (const id of ids) await page.evaluate(async actorId => {
      const actor = game.actors.get(actorId);
      if (actor?.sheet?.rendered) await actor.sheet.close();
      if (actor) await actor.delete();
    }, id);
  }
});
