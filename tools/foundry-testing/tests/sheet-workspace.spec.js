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
      await actor.sheet._setMode("config");
      if (actor.sheet._mode !== "config") throw new Error("A ficha não entrou no modo de Configuração.");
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
        group: sheet._currentLayout.groups.find(group => group.id === sheet._selectedGroupId),
        grid: sheet._currentLayout.gridSize,
        snap: sheet._currentLayout.snapEnabled
      };
    }, setup);
    expect(beforeMove.snap).toBe(true);

    const groupHandle = canvas.locator(`.nexus-group-resize-handle[data-group-id="${setup.groupId}"][data-group-resize="se"]`);
    await expect(groupHandle).toBeVisible();
    const handleBox = await groupHandle.boundingBox();
    await page.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + handleBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(handleBox.x + handleBox.width / 2 + 36, handleBox.y + handleBox.height / 2 + 28, { steps: 5 });
    await page.mouse.up();

    await page.waitForFunction(({ actorId, groupId, width, height }) => {
      const group = game.actors.get(actorId).sheet._currentLayout.groups.find(item => item.id === groupId);
      return group?.boundsMode === "manual" && group.w > width && group.h > height;
    }, { actorId: setup.actorId, groupId: setup.groupId, width: beforeMove.group.w, height: beforeMove.group.h }, { timeout: 10_000 });

    const afterGroupResize = await page.evaluate(({ actorId, firstId, secondId, groupId }) => {
      const layout = game.actors.get(actorId).sheet._currentLayout;
      return {
        first: layout.components.find(component => component.id === firstId),
        second: layout.components.find(component => component.id === secondId),
        group: layout.groups.find(item => item.id === groupId)
      };
    }, setup);
    expect(afterGroupResize.first.x).toBe(beforeMove.first.x);
    expect(afterGroupResize.first.y).toBe(beforeMove.first.y);
    expect(afterGroupResize.first.w).toBe(beforeMove.first.w);
    expect(afterGroupResize.first.h).toBe(beforeMove.first.h);
    expect(afterGroupResize.second.x).toBe(beforeMove.second.x);
    expect(afterGroupResize.second.y).toBe(beforeMove.second.y);
    expect(afterGroupResize.second.w).toBe(beforeMove.second.w);
    expect(afterGroupResize.second.h).toBe(beforeMove.second.h);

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

    const afterMove = await page.evaluate(({ actorId, firstId, secondId, groupId }) => {
      const sheet = game.actors.get(actorId).sheet;
      const components = sheet._currentLayout.components;
      return {
        first: components.find(component => component.id === firstId),
        second: components.find(component => component.id === secondId),
        group: sheet._currentLayout.groups.find(group => group.id === groupId)
      };
    }, { ...setup, groupId: setup.groupId });
    const deltaX = afterMove.first.x - beforeMove.first.x;
    const deltaY = afterMove.first.y - beforeMove.first.y;
    expect(deltaX).toBe(afterMove.second.x - beforeMove.second.x);
    expect(deltaY).toBe(afterMove.second.y - beforeMove.second.y);
    expect(deltaX % beforeMove.grid).toBe(0);
    expect(deltaY % beforeMove.grid).toBe(0);
    expect(afterMove.group.boundsMode).toBe("manual");
    expect(afterMove.group.x - afterGroupResize.group.x).toBe(deltaX);
    expect(afterMove.group.y - afterGroupResize.group.y).toBe(deltaY);
    expect(afterMove.group.w).toBe(afterGroupResize.group.w);
    expect(afterMove.group.h).toBe(afterGroupResize.group.h);

    const beforeKeyboardMove = await page.evaluate(({ actorId, firstId, secondId, groupId }) => {
      const sheet = game.actors.get(actorId).sheet;
      const components = sheet._currentLayout.components;
      return {
        first: components.find(item => item.id === firstId),
        second: components.find(item => item.id === secondId),
        group: sheet._currentLayout.groups.find(item => item.id === groupId)
      };
    }, setup);
    await canvas.focus();
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(({ actorId, firstId, secondId, oldFirstX, oldSecondX }) => {
      const components = game.actors.get(actorId).sheet._currentLayout.components;
      const first = components.find(item => item.id === firstId);
      const second = components.find(item => item.id === secondId);
      return first?.x > oldFirstX && second?.x > oldSecondX;
    }, {
      ...setup,
      oldFirstX: beforeKeyboardMove.first.x,
      oldSecondX: beforeKeyboardMove.second.x
    }, { timeout: 10_000 });

    const afterKeyboardMove = await page.evaluate(({ actorId, firstId, secondId, groupId }) => {
      const sheet = game.actors.get(actorId).sheet;
      const components = sheet._currentLayout.components;
      return {
        first: components.find(item => item.id === firstId),
        second: components.find(item => item.id === secondId),
        group: sheet._currentLayout.groups.find(item => item.id === groupId)
      };
    }, setup);
    const keyboardDeltaX = afterKeyboardMove.first.x - beforeKeyboardMove.first.x;
    expect(keyboardDeltaX).toBe(afterKeyboardMove.second.x - beforeKeyboardMove.second.x);
    expect(afterKeyboardMove.group.x - beforeKeyboardMove.group.x).toBe(keyboardDeltaX);
    expect(afterKeyboardMove.group.w).toBe(beforeKeyboardMove.group.w);
    expect(afterKeyboardMove.group.h).toBe(beforeKeyboardMove.group.h);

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
      await sheet._setMode("config");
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

test("Canvas: subgrupos manuais acompanham o grupo superior", async ({ page }) => {
  await assertRuntime(page);
  let actorId = null;
  try {
    const setup = await page.evaluate(async () => {
      const actor = await Actor.create({ name: `NEXUS NESTED ${new Date().toISOString()}`, type: "player-character" });
      if (!actor) throw new Error("Foundry não criou o Actor temporário.");
      await actor.sheet.render({ force: true });
      await actor.sheet._setMode("config");
      if (actor.sheet._mode !== "config") throw new Error("A ficha não entrou no modo de Configuração.");

      const firstId = await actor.sheet._addComponent("asset-text", { position: { x: 100, y: 120 } });
      const secondId = await actor.sheet._addComponent("asset-text", { position: { x: 260, y: 120 } });
      const thirdId = await actor.sheet._addComponent("asset-text", { position: { x: 430, y: 120 } });
      const fourthId = await actor.sheet._addComponent("asset-text", { position: { x: 590, y: 120 } });
      await actor.sheet._setSelection($(actor.sheet.element), [firstId, secondId]);
      await actor.sheet._groupSelection($(actor.sheet.element));
      const innerId = actor.sheet._selectedGroupId;
      const innerBefore = actor.sheet._currentLayout.groups.find(item => item.id === innerId);
      return { actorId: actor.id, ids: [firstId, secondId, thirdId, fourthId], firstId, innerId, innerBefore };
    });
    actorId = setup.actorId;

    const sheet = page.locator("form.nexus-sheet").first();
    const canvas = sheet.locator(".nexus-canvas");
    const innerHandle = canvas.locator(`.nexus-group-resize-handle[data-group-id="${setup.innerId}"][data-group-resize="se"]`);
    await expect(innerHandle).toBeVisible();
    const innerHandleBox = await innerHandle.boundingBox();
    await page.mouse.move(innerHandleBox.x + innerHandleBox.width / 2, innerHandleBox.y + innerHandleBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(innerHandleBox.x + innerHandleBox.width / 2 + 70, innerHandleBox.y + innerHandleBox.height / 2 + 45, { steps: 5 });
    await page.mouse.up();

    await page.waitForFunction(({ actorId, innerId, innerBefore }) => {
      const group = game.actors.get(actorId).sheet._currentLayout.groups.find(item => item.id === innerId);
      return group?.boundsMode === "manual"
        && group.w > innerBefore.w + 30
        && group.h > innerBefore.h + 20;
    }, setup, { timeout: 10_000 });

    const outer = await page.evaluate(async ({ actorId, ids, innerId }) => {
      const sheet = game.actors.get(actorId).sheet;
      sheet._setSelection($(sheet.element), ids);
      await sheet._groupSelection($(sheet.element));
      const outerId = sheet._selectedGroupId;
      const groups = sheet._currentLayout.groups;
      return {
        outerId,
        innerParentId: groups.find(item => item.id === innerId)?.parentGroupId,
        inner: groups.find(item => item.id === innerId),
        outer: groups.find(item => item.id === outerId)
      };
    }, setup);
    expect(outer.outerId).toBeTruthy();
    expect(outer.innerParentId).toBe(outer.outerId);
    expect(outer.outer.x).toBeLessThanOrEqual(outer.inner.x);
    expect(outer.outer.y).toBeLessThanOrEqual(outer.inner.y);
    expect(outer.outer.x + outer.outer.w).toBeGreaterThanOrEqual(outer.inner.x + outer.inner.w);
    expect(outer.outer.y + outer.outer.h).toBeGreaterThanOrEqual(outer.inner.y + outer.inner.h);

    const beforeMove = await page.evaluate(({ actorId, ids, innerId, outerId }) => {
      const sheet = game.actors.get(actorId).sheet;
      const components = sheet._currentLayout.components;
      const groups = sheet._currentLayout.groups;
      return {
        components: ids.map(id => components.find(item => item.id === id)),
        inner: groups.find(item => item.id === innerId),
        outer: groups.find(item => item.id === outerId)
      };
    }, { ...setup, outerId: outer.outerId });

    const first = canvas.locator(`.nexus-component[data-id="${setup.firstId}"]`);
    const firstBox = await first.boundingBox();
    await page.mouse.move(firstBox.x + firstBox.width / 2, firstBox.y + firstBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(firstBox.x + firstBox.width / 2 + 45, firstBox.y + firstBox.height / 2 + 25, { steps: 5 });
    await page.mouse.up();

    await page.waitForFunction(({ actorId, ids, oldX }) => {
      const components = game.actors.get(actorId).sheet._currentLayout.components;
      return ids.every(id => components.find(item => item.id === id)?.x > oldX);
    }, { ...setup, oldX: beforeMove.components[0].x }, { timeout: 10_000 });

    const afterMove = await page.evaluate(({ actorId, ids, innerId, outerId }) => {
      const sheet = game.actors.get(actorId).sheet;
      const components = sheet._currentLayout.components;
      const groups = sheet._currentLayout.groups;
      return {
        components: ids.map(id => components.find(item => item.id === id)),
        inner: groups.find(item => item.id === innerId),
        outer: groups.find(item => item.id === outerId)
      };
    }, { ...setup, outerId: outer.outerId });

    const deltaX = afterMove.components[0].x - beforeMove.components[0].x;
    const deltaY = afterMove.components[0].y - beforeMove.components[0].y;
    expect(deltaX).toBeGreaterThan(0);
    expect(deltaY).toBeGreaterThan(0);
    for (let index = 1; index < setup.ids.length; index++) {
      expect(afterMove.components[index].x - beforeMove.components[index].x).toBe(deltaX);
      expect(afterMove.components[index].y - beforeMove.components[index].y).toBe(deltaY);
    }
    expect(afterMove.inner.x - beforeMove.inner.x).toBe(deltaX);
    expect(afterMove.inner.y - beforeMove.inner.y).toBe(deltaY);
    expect(afterMove.inner.w).toBe(beforeMove.inner.w);
    expect(afterMove.inner.h).toBe(beforeMove.inner.h);
    expect(afterMove.outer.x - beforeMove.outer.x).toBe(deltaX);
    expect(afterMove.outer.y - beforeMove.outer.y).toBe(deltaY);

    await canvas.focus();
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(({ actorId, ids, oldX }) => {
      const components = game.actors.get(actorId).sheet._currentLayout.components;
      return ids.every(id => components.find(item => item.id === id)?.x > oldX);
    }, { ...setup, oldX: afterMove.components[0].x }, { timeout: 10_000 });

    const afterKeyboard = await page.evaluate(({ actorId, ids, innerId, outerId }) => {
      const sheet = game.actors.get(actorId).sheet;
      const components = sheet._currentLayout.components;
      const groups = sheet._currentLayout.groups;
      return {
        components: ids.map(id => components.find(item => item.id === id)),
        inner: groups.find(item => item.id === innerId),
        outer: groups.find(item => item.id === outerId)
      };
    }, { ...setup, outerId: outer.outerId });
    const keyboardDeltaX = afterKeyboard.components[0].x - afterMove.components[0].x;
    const keyboardDeltaY = afterKeyboard.components[0].y - afterMove.components[0].y;
    expect(keyboardDeltaX).toBeGreaterThan(0);
    for (let index = 1; index < setup.ids.length; index++) {
      expect(afterKeyboard.components[index].x - afterMove.components[index].x).toBe(keyboardDeltaX);
      expect(afterKeyboard.components[index].y - afterMove.components[index].y).toBe(keyboardDeltaY);
    }
    expect(afterKeyboard.inner.x - afterMove.inner.x).toBe(keyboardDeltaX);
    expect(afterKeyboard.inner.y - afterMove.inner.y).toBe(keyboardDeltaY);
    expect(afterKeyboard.outer.x - afterMove.outer.x).toBe(keyboardDeltaX);
    expect(afterKeyboard.outer.y - afterMove.outer.y).toBe(keyboardDeltaY);

    await page.evaluate(async id => {
      const actor = game.actors.get(id);
      if (actor?.sheet?.rendered) await actor.sheet.close();
      await actor?.sheet?.render({ force: true });
      await actor?.sheet?._setMode("config");
    }, actorId);
    const persisted = await page.evaluate(({ actorId, ids, innerId, outerId }) => {
      const sheet = game.actors.get(actorId).sheet;
      const groups = sheet._currentLayout.groups;
      return {
        components: ids.map(id => sheet._currentLayout.components.find(item => item.id === id)),
        inner: groups.find(item => item.id === innerId),
        outer: groups.find(item => item.id === outerId)
      };
    }, { ...setup, outerId: outer.outerId });
    expect(persisted.inner.parentGroupId).toBe(outer.outerId);
    expect(persisted.inner.boundsMode).toBe("manual");
    expect(persisted.inner.x).toBe(afterKeyboard.inner.x);
    expect(persisted.inner.y).toBe(afterKeyboard.inner.y);
    for (let index = 0; index < setup.ids.length; index++) {
      expect(persisted.components[index].x).toBe(afterKeyboard.components[index].x);
      expect(persisted.components[index].y).toBe(afterKeyboard.components[index].y);
    }
  } finally {
    if (actorId) await page.evaluate(async id => {
      const actor = game.actors.get(id);
      if (actor?.sheet?.rendered) await actor.sheet.close();
      if (actor) await actor.delete();
    }, actorId);
  }
});

test("Canvas: bloqueios impedem o movimento indireto", async ({ page }) => {
  await assertRuntime(page);
  let actorId = null;
  try {
    const setup = await page.evaluate(async () => {
      const actor = await Actor.create({ name: `NEXUS LOCK ${new Date().toISOString()}`, type: "player-character" });
      if (!actor) throw new Error("Foundry não criou o Actor temporário.");
      await actor.sheet.render({ force: true });
      await actor.sheet._setMode("config");
      if (actor.sheet._mode !== "config") throw new Error("A ficha não entrou no modo de Configuração.");
      const lockedId = await actor.sheet._addComponent("asset-text", { position: { x: 120, y: 140 } });
      const movableId = await actor.sheet._addComponent("asset-text", { position: { x: 340, y: 140 } });
      await actor.sheet._setSelection($(actor.sheet.element), [lockedId, movableId]);
      await actor.sheet._groupSelection($(actor.sheet.element));
      const groupId = actor.sheet._selectedGroupId;
      await actor.sheet._toggleLayerState("component", lockedId, "locked");
      actor.sheet._setSelection($(actor.sheet.element), [lockedId, movableId], { groupId });
      const components = actor.sheet._currentLayout.components;
      return {
        actorId: actor.id, lockedId, movableId, groupId, mode: actor.sheet._mode,
        locked: components.find(item => item.id === lockedId),
        movable: components.find(item => item.id === movableId)
      };
    });
    actorId = setup.actorId;
    expect(setup.mode).toBe("config");
    expect(setup.groupId).toBeTruthy();

    const sheet = page.locator("form.nexus-sheet").first();
    const canvas = sheet.locator(".nexus-canvas");
    const locked = canvas.locator(`.nexus-component[data-id="${setup.lockedId}"]`);
    const movable = canvas.locator(`.nexus-component[data-id="${setup.movableId}"]`);
    await expect(locked).toBeVisible();
    await expect(movable).toBeVisible();

    const before = await page.evaluate(({ actorId, lockedId, movableId }) => {
      const components = game.actors.get(actorId).sheet._currentLayout.components;
      const rect = id => {
        const item = components.find(component => component.id === id);
        return { x: item.x, y: item.y };
      };
      return { locked: rect(lockedId), movable: rect(movableId) };
    }, setup);

    const groupMemberBox = await movable.boundingBox();
    await page.mouse.move(groupMemberBox.x + groupMemberBox.width / 2, groupMemberBox.y + groupMemberBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(groupMemberBox.x + groupMemberBox.width / 2 + 45, groupMemberBox.y + groupMemberBox.height / 2 + 20, { steps: 5 });
    await page.mouse.up();

    const afterBlockedDrag = await page.evaluate(({ actorId, lockedId, movableId }) => {
      const components = game.actors.get(actorId).sheet._currentLayout.components;
      const rect = id => {
        const item = components.find(component => component.id === id);
        return { x: item.x, y: item.y };
      };
      return { locked: rect(lockedId), movable: rect(movableId) };
    }, setup);
    expect(afterBlockedDrag).toEqual(before);

    await canvas.focus();
    await page.keyboard.press("ArrowRight");
    const afterBlockedKey = await page.evaluate(({ actorId, lockedId, movableId }) => {
      const components = game.actors.get(actorId).sheet._currentLayout.components;
      const rect = id => {
        const item = components.find(component => component.id === id);
        return { x: item.x, y: item.y };
      };
      return { locked: rect(lockedId), movable: rect(movableId) };
    }, setup);
    expect(afterBlockedKey).toEqual(before);

    await page.evaluate(({ actorId, lockedId, movableId }) => {
      const sheet = game.actors.get(actorId).sheet;
      sheet._setSelection($(sheet.element), [lockedId, movableId]);
    }, setup);
    const multiBox = await movable.boundingBox();
    await page.mouse.move(multiBox.x + multiBox.width / 2, multiBox.y + multiBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(multiBox.x + multiBox.width / 2 + 35, multiBox.y + multiBox.height / 2 + 15, { steps: 5 });
    await page.mouse.up();

    await page.waitForFunction(({ actorId, movableId, oldX }) => {
      const item = game.actors.get(actorId).sheet._currentLayout.components.find(component => component.id === movableId);
      return item && item.x > oldX;
    }, { ...setup, oldX: before.movable.x }, { timeout: 10_000 });

    const afterMultiDrag = await page.evaluate(({ actorId, lockedId, movableId }) => {
      const components = game.actors.get(actorId).sheet._currentLayout.components;
      const rect = id => {
        const item = components.find(component => component.id === id);
        return { x: item.x, y: item.y };
      };
      return { locked: rect(lockedId), movable: rect(movableId) };
    }, setup);
    expect(afterMultiDrag.locked).toEqual(before.locked);
    expect(afterMultiDrag.movable.x).toBeGreaterThan(before.movable.x);

    await page.evaluate(({ actorId, lockedId, movableId }) => {
      const sheet = game.actors.get(actorId).sheet;
      sheet._setSelection($(sheet.element), [lockedId, movableId]);
    }, setup);
    await canvas.focus();
    const beforeKeyboardMove = afterMultiDrag.movable.x;
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(({ actorId, movableId, oldX }) => {
      const item = game.actors.get(actorId).sheet._currentLayout.components.find(component => component.id === movableId);
      return item && item.x > oldX;
    }, { ...setup, oldX: beforeKeyboardMove }, { timeout: 10_000 });

    const afterMultiKey = await page.evaluate(({ actorId, lockedId, movableId }) => {
      const components = game.actors.get(actorId).sheet._currentLayout.components;
      const rect = id => {
        const item = components.find(component => component.id === id);
        return { x: item.x, y: item.y };
      };
      return { locked: rect(lockedId), movable: rect(movableId) };
    }, setup);
    expect(afterMultiKey.locked).toEqual(before.locked);
    expect(afterMultiKey.movable.x).toBeGreaterThan(beforeKeyboardMove);

    await page.evaluate(async ({ actorId, lockedId, movableId, groupId }) => {
      const sheet = game.actors.get(actorId).sheet;
      await sheet._toggleLayerState("group", groupId, "locked");
      sheet._setSelection($(sheet.element), [lockedId, movableId], { groupId });
    }, setup);
    await expect(locked).toHaveClass(/is-locked/);
    await expect(movable).toHaveClass(/is-locked/);

    await page.evaluate(async ({ actorId, groupId }) => {
      await game.actors.get(actorId).sheet._toggleLayerState("group", groupId, "hidden");
    }, setup);
    await expect(locked).toBeHidden();
    await expect(movable).toBeHidden();

    await page.evaluate(async ({ actorId, lockedId, movableId, groupId }) => {
      const sheet = game.actors.get(actorId).sheet;
      await sheet._toggleLayerState("group", groupId, "hidden");
      sheet._setSelection($(sheet.element), [lockedId, movableId], { groupId });
    }, setup);
    await expect(locked).toBeVisible();
    await expect(movable).toBeVisible();
    await expect(locked).toHaveClass(/is-locked/);
    await expect(movable).toHaveClass(/is-locked/);

    const beforeLockedGroup = await page.evaluate(({ actorId, lockedId, movableId }) => {
      const components = game.actors.get(actorId).sheet._currentLayout.components;
      return {
        locked: components.find(item => item.id === lockedId),
        movable: components.find(item => item.id === movableId)
      };
    }, setup);
    const lockedGroupBox = await movable.boundingBox();
    await page.mouse.move(lockedGroupBox.x + lockedGroupBox.width / 2, lockedGroupBox.y + lockedGroupBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(lockedGroupBox.x + lockedGroupBox.width / 2 + 40, lockedGroupBox.y + lockedGroupBox.height / 2 + 20, { steps: 5 });
    await page.mouse.up();
    await canvas.focus();
    await page.keyboard.press("ArrowRight");

    const afterLockedGroup = await page.evaluate(({ actorId, lockedId, movableId }) => {
      const components = game.actors.get(actorId).sheet._currentLayout.components;
      return {
        locked: components.find(item => item.id === lockedId),
        movable: components.find(item => item.id === movableId)
      };
    }, setup);
    expect(afterLockedGroup.locked.x).toBe(beforeLockedGroup.locked.x);
    expect(afterLockedGroup.locked.y).toBe(beforeLockedGroup.locked.y);
    expect(afterLockedGroup.movable.x).toBe(beforeLockedGroup.movable.x);
    expect(afterLockedGroup.movable.y).toBe(beforeLockedGroup.movable.y);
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
      await actor.sheet._setMode("config");
      if (actor.sheet._mode !== "config") throw new Error("A ficha não entrou no modo de Configuração.");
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
        await actor.sheet._setMode("config");
      if (actor.sheet._mode !== "config") throw new Error("A ficha não entrou no modo de Configuração.");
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
