import { test, expect } from "@playwright/test";

const expectedWorldId = String(process.env.FOUNDRY_TEST_WORLD_ID ?? "").trim();

async function assertRuntime(page) {
  if (!expectedWorldId) throw new Error("Defina FOUNDRY_TEST_WORLD_ID com o ID exato do mundo descartável.");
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
}

test("Canvas: agrupar, mover com grid, duplicar, desagrupar, redimensionar e persistir", async ({ page }) => {
  await assertRuntime(page);
  let actorId = null;
  try {
    const setup = await page.evaluate(async () => {
      const actor = await Actor.create({ name: `NEXUS CANVAS ${new Date().toISOString()}`, type: "player-character" });
      if (!actor) throw new Error("Foundry não criou o Actor temporário.");
      await actor.sheet.render({ force: true });
      await actor.sheet._setMode("appearance");
      const firstId = await actor.sheet._addComponent("asset-text", { position: { x: 100, y: 100 } });
      const secondId = await actor.sheet._addComponent("asset-text", { position: { x: 400, y: 100 } });
      await actor.sheet._setSelection($(actor.sheet.element), [firstId, secondId]);
      await actor.sheet._groupSelection($(actor.sheet.element));
      return {
        actorId: actor.id,
        firstId,
        secondId,
        groupId: actor.sheet._selectedGroupId,
        componentCount: actor.sheet._currentLayout.components.length,
        groupCount: actor.sheet._currentLayout.groups.length
      };
    });
    actorId = setup.actorId;
    expect(setup.componentCount).toBe(2);
    expect(setup.groupCount).toBe(1);
    expect(setup.groupId).toBeTruthy();

    const sheet = page.locator("form.nexus-sheet").first();
    const canvas = sheet.locator(".nexus-canvas");
    await expect(canvas).toBeVisible();
    const first = canvas.locator(`.nexus-component[data-id="${setup.firstId}"]`);
    const second = canvas.locator(`.nexus-component[data-id="${setup.secondId}"]`);
    await expect(first).toBeVisible();
    await expect(second).toBeVisible();

    const beforeMove = await page.evaluate(({ actorId, firstId, secondId }) => {
      const sheet = game.actors.get(actorId).sheet;
      const components = sheet._currentLayout.components;
      return {
        first: components.find(component => component.id === firstId),
        second: components.find(component => component.id === secondId),
        grid: sheet._currentLayout.gridSize,
        snap: sheet._currentLayout.snapEnabled
      };
    }, setup);
    expect(beforeMove.snap).toBe(true);
    const firstBox = await first.boundingBox();
    await page.mouse.move(firstBox.x + firstBox.width / 2, firstBox.y + firstBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(firstBox.x + firstBox.width / 2 + 33, firstBox.y + firstBox.height / 2 + 27, { steps: 5 });
    await page.mouse.up();

    await page.waitForFunction(({ actorId, firstId, secondId, before }) => {
      const components = game.actors.get(actorId).sheet._currentLayout.components;
      const first = components.find(component => component.id === firstId);
      const second = components.find(component => component.id === secondId);
      return first && second && first.x !== before.first.x && second.x !== before.second.x;
    }, { ...setup, before: beforeMove }, { timeout: 10_000 });

    const afterMove = await page.evaluate(({ actorId, firstId, secondId }) => {
      const components = game.actors.get(actorId).sheet._currentLayout.components;
      return {
        first: components.find(component => component.id === firstId),
        second: components.find(component => component.id === secondId)
      };
    }, setup);
    const deltaX = afterMove.first.x - beforeMove.first.x;
    const deltaY = afterMove.first.y - beforeMove.first.y;
    expect(deltaX).toBe(afterMove.second.x - beforeMove.second.x);
    expect(deltaY).toBe(afterMove.second.y - beforeMove.second.y);
    expect(deltaX % beforeMove.grid).toBe(0);
    expect(deltaY % beforeMove.grid).toBe(0);

    const duplicate = await page.evaluate(async ({ actorId, firstId, secondId }) => {
      const sheet = game.actors.get(actorId).sheet;
      await sheet._duplicateComponents([firstId, secondId]);
      return {
        componentCount: sheet._currentLayout.components.length,
        groupCount: sheet._currentLayout.groups.length,
        selectedGroupId: sheet._selectedGroupId
      };
    }, setup);
    expect(duplicate.componentCount).toBe(4);
    expect(duplicate.groupCount).toBe(2);
    expect(duplicate.selectedGroupId).toBeTruthy();
    expect(duplicate.selectedGroupId).not.toBe(setup.groupId);

    const ungrouped = await page.evaluate(async ({ actorId, firstId, secondId, groupId }) => {
      const sheet = game.actors.get(actorId).sheet;
      sheet._setSelection($(sheet.element), [firstId, secondId], { groupId });
      await sheet._ungroupSelection($(sheet.element));
      return {
        groupCount: sheet._currentLayout.groups.length,
        originalStillExists: sheet._currentLayout.groups.some(group => group.id === groupId)
      };
    }, { ...setup });
    expect(ungrouped.groupCount).toBe(1);
    expect(ungrouped.originalStillExists).toBe(false);

    await page.evaluate(({ actorId, firstId }) => {
      const sheet = game.actors.get(actorId).sheet;
      sheet._setSelection($(sheet.element), [firstId]);
    }, setup);
    await expect(first).toBeVisible();
    const resizeBox = await first.boundingBox();
    await page.mouse.move(resizeBox.x + resizeBox.width - 2, resizeBox.y + resizeBox.height - 2);
    await page.mouse.down();
    await page.mouse.move(resizeBox.x + resizeBox.width + 35, resizeBox.y + resizeBox.height + 29, { steps: 5 });
    await page.mouse.up();

    await page.waitForFunction(({ actorId, firstId, oldWidth, oldHeight }) => {
      const component = game.actors.get(actorId).sheet._currentLayout.components.find(item => item.id === firstId);
      return component && component.w > oldWidth && component.h > oldHeight;
    }, { ...setup, oldWidth: afterMove.first.w, oldHeight: afterMove.first.h }, { timeout: 10_000 });

    const persisted = await page.evaluate(async actorId => {
      const actor = game.actors.get(actorId);
      const sheet = actor.sheet;
      const component = sheet._currentLayout.components.find(item => item.type === "asset-text");
      const snapshot = { x: component.x, y: component.y, w: component.w, h: component.h, groups: sheet._currentLayout.groups.length };
      if (sheet.rendered) await sheet.close();
      await sheet.render({ force: true });
      await sheet._setMode("appearance");
      return new Promise(resolve => requestAnimationFrame(() => {
        const reopened = actor.sheet._currentLayout.components.find(item => item.id === component.id);
        resolve({
          sameGeometry: reopened.x === snapshot.x && reopened.y === snapshot.y && reopened.w === snapshot.w && reopened.h === snapshot.h,
          groupCount: actor.sheet._currentLayout.groups.length,
          canvasReady: Boolean(actor.sheet.element?.querySelector(".nexus-canvas"))
        });
      }));
    }, actorId);
    expect(persisted.sameGeometry).toBe(true);
    expect(persisted.groupCount).toBe(1);
    expect(persisted.canvasReady).toBe(true);
  } finally {
    if (actorId) await page.evaluate(async id => {
      const actor = game.actors.get(id);
      if (actor?.sheet?.rendered) await actor.sheet.close();
      if (actor) await actor.delete();
    }, actorId);
  }
});

test("Canvas: arraste da paleta insere componente sem sobrepor a prévia da Biblioteca", async ({ page }) => {
  await assertRuntime(page);
  let actorId = null;
  try {
    actorId = await page.evaluate(async () => {
      const actor = await Actor.create({ name: `NEXUS DROP ${new Date().toISOString()}`, type: "player-character" });
      if (!actor) throw new Error("Foundry não criou o Actor temporário.");
      await actor.sheet.render({ force: true });
      await actor.sheet._setMode("appearance");
      return actor.id;
    });
    const sheet = page.locator("form.nexus-sheet").first();
    const canvas = sheet.locator(".nexus-canvas");
    await expect(canvas).toBeVisible();
    await page.evaluate(({ actorId }) => {
      const sheet = game.actors.get(actorId).sheet;
      const canvas = sheet.element.querySelector(".nexus-canvas");
      const transfer = new DataTransfer();
      transfer.setData("text/plain", "asset-text");
      sheet._nexusDraggedComponentType = "asset-text";
      const rect = canvas.getBoundingClientRect();
      canvas.dispatchEvent(new DragEvent("dragover", {
        bubbles: true, cancelable: true, dataTransfer: transfer,
        clientX: rect.left + 160, clientY: rect.top + 140
      }));
      canvas.dispatchEvent(new DragEvent("drop", {
        bubbles: true, cancelable: true, dataTransfer: transfer,
        clientX: rect.left + 160, clientY: rect.top + 140
      }));
    }, { actorId });
    await expect(canvas.locator(".nexus-component")).toHaveCount(1);
    await expect(canvas.locator(".nexus-library-drop-preview")).toHaveCount(0);
    const inserted = await page.evaluate(actorId => {
      const sheet = game.actors.get(actorId).sheet;
      return sheet._currentLayout.components[0];
    }, actorId);
    expect(inserted.type).toBe("asset-text");
    expect(inserted.x % 20).toBe(0);
    expect(inserted.y % 20).toBe(0);
  } finally {
    if (actorId) await page.evaluate(async id => {
      const actor = game.actors.get(id);
      if (actor?.sheet?.rendered) await actor.sheet.close();
      if (actor) await actor.delete();
    }, actorId);
  }
});

test("Canvas: fichas diferentes mantêm canvases independentes", async ({ page }) => {
  await assertRuntime(page);
  const ids = [];
  try {
    for (const suffix of ["A", "B"]) {
      const id = await page.evaluate(async name => {
        const actor = await Actor.create({ name, type: "player-character" });
        if (!actor) throw new Error("Foundry não criou o Actor temporário.");
        await actor.sheet.render({ force: true });
        await actor.sheet._setMode("appearance");
        return actor.id;
      }, `NEXUS CANVAS ${suffix} ${new Date().toISOString()}`);
      ids.push(id);
    }
    const canvases = page.locator("form.nexus-sheet .nexus-canvas");
    await expect(canvases).toHaveCount(2);
    await expect(canvases.nth(0)).toBeVisible();
    await expect(canvases.nth(1)).toBeVisible();

    await page.evaluate(async id => {
      const actor = game.actors.get(id);
      if (actor?.sheet?.rendered) await actor.sheet.close();
    }, ids[0]);
    await expect(canvases).toHaveCount(1);
    await expect(canvases.first()).toBeVisible();
    const remainingActor = await page.evaluate(id => Boolean(game.actors.get(id)?.sheet?.rendered), ids[1]);
    expect(remainingActor).toBe(true);
  } finally {
    for (const id of ids) await page.evaluate(async actorId => {
      const actor = game.actors.get(actorId);
      if (actor?.sheet?.rendered) await actor.sheet.close();
      if (actor) await actor.delete();
    }, id);
  }
});


test("Canvas: redimensionar moldura do grupo sem alterar os componentes internos", async ({ page }) => {
  await assertRuntime(page);
  let actorId = null;
  try {
    const setup = await page.evaluate(async () => {
      const actor = await Actor.create({ name: `NEXUS GROUP FRAME ${new Date().toISOString()}`, type: "player-character" });
      if (!actor) throw new Error("Foundry não criou o Actor temporário.");
      await actor.sheet.render({ force: true });
      await actor.sheet._setMode("appearance");
      const firstId = await actor.sheet._addComponent("asset-text", { position: { x: 100, y: 120 } });
      const secondId = await actor.sheet._addComponent("asset-text", { position: { x: 360, y: 120 } });
      await actor.sheet._setSelection($(actor.sheet.element), [firstId, secondId]);
      await actor.sheet._groupSelection($(actor.sheet.element));
      const groupId = actor.sheet._selectedGroupId;
      const layout = actor.sheet._currentLayout;
      const group = layout.groups.find(item => item.id === groupId);
      const components = layout.components.filter(item => [firstId, secondId].includes(item.id));
      return {
        actorId: actor.id, firstId, secondId, groupId,
        beforeGroup: { x: group.x, y: group.y, w: group.w, h: group.h },
        beforeComponents: components.map(({ id, x, y, w, h }) => ({ id, x, y, w, h }))
      };
    });
    actorId = setup.actorId;
    expect(setup.groupId).toBeTruthy();

    const sheet = page.locator("form.nexus-sheet").first();
    const canvas = sheet.locator(".nexus-canvas");
    const handle = canvas.locator(`.nexus-group-resize-handle[data-group-id="${setup.groupId}"][data-group-resize="se"]`);
    await expect(handle).toBeVisible();
    const handleBox = await handle.boundingBox();
    await page.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + handleBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(handleBox.x + handleBox.width / 2 + 45, handleBox.y + handleBox.height / 2 + 35, { steps: 6 });
    await page.mouse.up();

    const resized = await page.waitForFunction(({ actorId, groupId, firstId, secondId, beforeGroup, beforeComponents }) => {
      const layout = game.actors.get(actorId)?.sheet?._currentLayout;
      const group = layout?.groups?.find(item => item.id === groupId);
      if (!group || group.boundsMode !== "manual" || group.w <= beforeGroup.w || group.h <= beforeGroup.h) return false;
      const current = layout.components.filter(item => [firstId, secondId].includes(item.id));
      return current.length === 2 && current.every(item => {
        const before = beforeComponents.find(entry => entry.id === item.id);
        return before && item.x === before.x && item.y === before.y && item.w === before.w && item.h === before.h;
      });
    }, setup, { timeout: 10_000 });
    expect(await resized.jsonValue()).toBe(true);

    const persisted = await page.evaluate(async ({ actorId, groupId, beforeComponents }) => {
      const actor = game.actors.get(actorId);
      const sheet = actor.sheet;
      const before = sheet._currentLayout.groups.find(item => item.id === groupId);
      const frame = { x: before.x, y: before.y, w: before.w, h: before.h, boundsMode: before.boundsMode };
      if (sheet.rendered) await sheet.close();
      await sheet.render({ force: true });
      await sheet._setMode("appearance");
      const after = actor.sheet._currentLayout.groups.find(item => item.id === groupId);
      const components = actor.sheet._currentLayout.components.filter(item => beforeComponents.some(entry => entry.id === item.id));
      return {
        framePreserved: after.boundsMode === frame.boundsMode && after.x === frame.x && after.y === frame.y && after.w === frame.w && after.h === frame.h,
        membersPreserved: components.length === beforeComponents.length && components.every(item => {
          const old = beforeComponents.find(entry => entry.id === item.id);
          return item.x === old.x && item.y === old.y && item.w === old.w && item.h === old.h;
        })
      };
    }, setup);
    expect(persisted.framePreserved).toBe(true);
    expect(persisted.membersPreserved).toBe(true);
  } finally {
    if (actorId) await page.evaluate(async id => {
      const actor = game.actors.get(id);
      if (actor?.sheet?.rendered) await actor.sheet.close();
      if (actor) await actor.delete();
    }, actorId);
  }
});
