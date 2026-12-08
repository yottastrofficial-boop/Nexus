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
      if (actor.sheet._mode !== "appearance") throw new Error("A ficha não entrou no modo de Aparência.");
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

test("Canvas: subgrupos manuais acompanham o grupo superior", async ({ page }) => {
  await assertRuntime(page);
  let actorId = null;
  try {
    const setup = await page.evaluate(async () => {
      const actor = await Actor.create({ name: `NEXUS NESTED ${new Date().toISOString()}`, type: "player-character" });
      if (!actor) throw new Error("Foundry não criou o Actor temporário.");
      await actor.sheet.render({ force: true });
      await actor.sheet._setMode("appearance");
      if (actor.sheet._mode !== "appearance") throw new Error("A ficha não entrou no modo de Aparência.");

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
      await actor?.sheet?._setMode("appearance");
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
      await actor.sheet._setMode("appearance");
      if (actor.sheet._mode !== "appearance") throw new Error("A ficha não entrou no modo de Aparência.");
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
    expect(setup.mode).toBe("appearance");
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
      await actor.sheet._setMode("appearance");
      if (actor.sheet._mode !== "appearance") throw new Error("A ficha não entrou no modo de Aparência.");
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
      if (actor.sheet._mode !== "appearance") throw new Error("A ficha não entrou no modo de Aparência.");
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

// Testes de painéis e do editor de comportamento preservados durante a recuperação do Canvas.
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


test("Canvas: histórico, undo/redo, camadas e vínculos preservam a composição", async ({ page }) => {
  await assertRuntime(page);
  let actorId = null;
  try {
    const setup = await page.evaluate(async () => {
      const actor = await Actor.create({ name: `NEXUS HISTORY ${new Date().toISOString()}`, type: "player-character" });
      if (!actor) throw new Error("Foundry não criou o Actor temporário.");
      await actor.sheet.render({ force: true });
      await actor.sheet._setMode("appearance");
      const sheet = actor.sheet;
      const firstId = await sheet._addComponent("asset-text", { position: { x: 100, y: 120 } });
      const secondId = await sheet._addComponent("asset-text", { position: { x: 280, y: 120 } });
      const thirdId = await sheet._addComponent("asset-text", { position: { x: 500, y: 120 } });
      await sheet._setSelection($(sheet.element), [firstId, secondId]);
      await sheet._groupSelection($(sheet.element));
      const groupId = sheet._selectedGroupId;
      const layouts = await sheet._readLayouts();
      const active = sheet._activeLayoutId();
      const layout = layouts[active];
      const group = layout.groups.find(item => item.id === groupId);
      Object.assign(group, {
        boundsMode: "manual", x: 80, y: 90, w: 420, h: 210,
        layoutOrigin: { x: 96, y: 112 }
      });
      const originalLinkId = "lnk-history-test";
      layout.links = [{
        id: originalLinkId, name: "Vínculo interno", type: "data",
        sourcePath: "system.test", members: [firstId, secondId]
      }];
      await sheet._writeLayouts(layouts, active, { render: false });
      sheet._currentLayout = layout;
      return { actorId: actor.id, firstId, secondId, thirdId, groupId, originalLinkId, active };
    });
    actorId = setup.actorId;

    const readLayout = () => page.evaluate(({ actorId, active }) => {
      const actor = game.actors.get(actorId);
      return actor.getFlag("nexus", "layouts")[active];
    }, setup);

    const baseline = await readLayout();
    expect(baseline.components).toHaveLength(3);
    expect(baseline.groups).toHaveLength(1);
    expect(baseline.links).toHaveLength(1);
    expect(baseline.groups[0].boundsMode).toBe("manual");
    expect(baseline.groups[0].layoutOrigin).toEqual({ x: 96, y: 112 });

    await page.evaluate(async ({ actorId, firstId, secondId }) => {
      await game.actors.get(actorId).sheet._duplicateComponents([firstId, secondId]);
    }, setup);
    const duplicated = await readLayout();
    expect(duplicated.components).toHaveLength(5);
    expect(duplicated.groups).toHaveLength(2);
    expect(duplicated.links).toHaveLength(2);

    const copiedIds = duplicated.components
      .filter(item => ![setup.firstId, setup.secondId, setup.thirdId].includes(item.id))
      .map(item => item.id);
    expect(copiedIds).toHaveLength(2);
    const copiedLink = duplicated.links.find(item => item.id !== setup.originalLinkId);
    expect(copiedLink).toBeTruthy();
    expect([...copiedLink.members].sort()).toEqual([...copiedIds].sort());
    const copiedGroup = duplicated.groups.find(item => item.id !== setup.groupId);
    expect(copiedGroup.boundsMode).toBe("manual");
    expect(copiedGroup.x).toBe(100);
    expect(copiedGroup.y).toBe(110);
    expect(copiedGroup.layoutOrigin).toEqual({ x: 116, y: 132 });

    await page.evaluate(async actorId => {
      const sheet = game.actors.get(actorId).sheet;
      await sheet._restoreHistory(sheet._undoStack, sheet._redoStack);
    }, actorId);
    const undoneDuplicate = await readLayout();
    expect(undoneDuplicate.components).toHaveLength(3);
    expect(undoneDuplicate.groups).toHaveLength(1);
    expect(undoneDuplicate.links).toHaveLength(1);
    expect(undoneDuplicate.links[0].id).toBe(setup.originalLinkId);
    expect(undoneDuplicate.groups[0].layoutOrigin).toEqual({ x: 96, y: 112 });

    await page.evaluate(async actorId => {
      const sheet = game.actors.get(actorId).sheet;
      await sheet._restoreHistory(sheet._redoStack, sheet._undoStack);
    }, actorId);
    const redoneDuplicate = await readLayout();
    expect(redoneDuplicate.components).toHaveLength(5);
    expect(redoneDuplicate.groups).toHaveLength(2);
    expect(redoneDuplicate.links).toHaveLength(2);
    expect(redoneDuplicate.links.find(item => item.id !== setup.originalLinkId).members.sort())
      .toEqual([...copiedIds].sort());

    const beforeLayer = Object.fromEntries(redoneDuplicate.components.map(item => [item.id, item.z ?? 0]));
    await page.evaluate(async ({ actorId, firstId }) => {
      const sheet = game.actors.get(actorId).sheet;
      sheet._currentLayout = await sheet._readLayouts().then(layouts => layouts[sheet._activeLayoutId()]);
      sheet._selectedIds = new Set([firstId]);
      await sheet._changeLayer("front");
    }, setup);
    const afterLayer = await readLayout();
    const groupedZ = [setup.firstId, setup.secondId].map(id => afterLayer.components.find(item => item.id === id).z);
    const independentZ = afterLayer.components.find(item => item.id === setup.thirdId).z;
    expect(Math.min(...groupedZ)).toBeGreaterThan(independentZ);

    await page.evaluate(async actorId => {
      const sheet = game.actors.get(actorId).sheet;
      await sheet._restoreHistory(sheet._undoStack, sheet._redoStack);
    }, actorId);
    const undoneLayer = await readLayout();
    expect(Object.fromEntries(undoneLayer.components.map(item => [item.id, item.z ?? 0]))).toEqual(beforeLayer);

    await page.evaluate(async actorId => {
      const sheet = game.actors.get(actorId).sheet;
      await sheet._restoreHistory(sheet._redoStack, sheet._undoStack);
    }, actorId);
    const redoneLayer = await readLayout();
    expect(redoneLayer.components.find(item => item.id === setup.firstId).z)
      .toBe(afterLayer.components.find(item => item.id === setup.firstId).z);

    await page.evaluate(async ({ actorId, firstId }) => {
      await game.actors.get(actorId).sheet._deleteComponents([firstId]);
    }, setup);
    const afterDelete = await readLayout();
    expect(afterDelete.components.some(item => item.id === setup.firstId)).toBe(false);
    expect(afterDelete.links.some(item => item.id === setup.originalLinkId)).toBe(false);
    expect(afterDelete.links).toHaveLength(1);

    await page.evaluate(async actorId => {
      const sheet = game.actors.get(actorId).sheet;
      await sheet._restoreHistory(sheet._undoStack, sheet._redoStack);
    }, actorId);
    const undoneDelete = await readLayout();
    expect(undoneDelete.components.some(item => item.id === setup.firstId)).toBe(true);
    expect(undoneDelete.links.some(item => item.id === setup.originalLinkId)).toBe(true);
    expect(undoneDelete.links).toHaveLength(2);

    await page.evaluate(async actorId => {
      const sheet = game.actors.get(actorId).sheet;
      await sheet._restoreHistory(sheet._redoStack, sheet._undoStack);
    }, actorId);
    const redoneDelete = await readLayout();
    expect(redoneDelete.components.some(item => item.id === setup.firstId)).toBe(false);
    expect(redoneDelete.links.some(item => item.id === setup.originalLinkId)).toBe(false);
    expect(redoneDelete.links).toHaveLength(1);
  } finally {
    if (actorId) await page.evaluate(async id => {
      const actor = game.actors.get(id);
      if (actor?.sheet?.rendered) await actor.sheet.close();
      if (actor) await actor.delete();
    }, actorId);
  }
});
