import test from "node:test";
import assert from "node:assert/strict";
import { SHEET_TOOL_NAVIGATION } from "../scripts/sheets/sheet-tool-navigation.js";

test("rebuilt sheet navigation exposes the six editor panels and Universal Library", () => {
  assert.deepEqual(SHEET_TOOL_NAVIGATION.map(item => item.key), [
    "settings", "style", "component", "library", "layers", "aliases", "behavior"
  ]);
  assert.deepEqual(
    SHEET_TOOL_NAVIGATION.filter(item => item.panelKey).map(item => item.panelKey),
    ["settings", "style", "component", "layers", "aliases", "behavior"]
  );
  assert.equal(SHEET_TOOL_NAVIGATION.find(item => item.key === "library")?.action, "library");
  assert.equal(new Set(SHEET_TOOL_NAVIGATION.map(item => item.key)).size, 7);
  for (const item of SHEET_TOOL_NAVIGATION) {
    assert.ok(item.title.trim());
    assert.ok(item.icon.startsWith("fa-"));
    assert.ok(Object.isFrozen(item));
  }
  assert.ok(Object.isFrozen(SHEET_TOOL_NAVIGATION));
});
