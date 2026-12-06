import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
    assert.ok(item.label.trim());
    assert.ok(item.icon.startsWith("fa-"));
    assert.ok(Object.isFrozen(item));
  }
  assert.ok(Object.isFrozen(SHEET_TOOL_NAVIGATION));
});


test("Universal Library tool reuses the Actor Sheet context and public open API", () => {
  const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
  const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
  const listeners = read("../scripts/sheets/actor-sheet-listeners.js");
  const bootstrap = read("../scripts/nexus-v1.0.0.js");

  assert.match(sheet, /button\.hasAttribute\("data-sheet-tool-library"\)/);
  assert.match(sheet, /const openLibrary = this\._openUniversalLibrary/);
  assert.match(sheet, /await openLibrary\.call\(this\)/);
  assert.match(listeners, /sheet\._openUniversalLibrary = \(\) =>/);
  assert.match(listeners, /return open\(createActorSheetLibraryContext\(sheet\)\)/);
  assert.match(listeners, /source: "actor-sheet"/);
  assert.match(listeners, /actorUuid: sheet\.actor\?\.uuid/);
  assert.match(bootstrap, /game\.nexus\.library\.open = \(context = \{\}\) =>/);
  assert.match(bootstrap, /application\.setContext\(namespace\._nexusPendingLibraryContext \?\? context\)/);
});


test("tool navigation is a labeled horizontal Workspace toolbar, not a left rail", () => {
  const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
  const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
  const styles = read("../styles/nexus-v1.0.0.css");
  assert.match(sheet, /nexus-floating-tool-label/);
  assert.match(sheet, /const toolbarWidth = Math\.min\(tools\.scrollWidth/);
  assert.match(sheet, /const toolbarTop = clamp\(r\.top \+ 42/);
  assert.doesNotMatch(sheet, /_appearanceRailOffsets\.left/);
  assert.match(styles, /flex-direction:row !important/);
  assert.match(styles, /nexus-has-workspace-toolbar \.nexus-canvas-scroll/);
  assert.match(styles, /@media \(max-width:720px\)/);
});
