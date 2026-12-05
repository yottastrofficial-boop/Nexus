import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  SHEET_TOOL_REGISTRY,
  SHEET_TOOL_PANEL_KEYS,
  SHEET_TOOL_PANEL_TITLES,
  SHEET_TOOL_PANEL_SIZES
} from "../scripts/sheets/sheet-tool-registry.js";

test("registry preserves the six editor panel identities and dimensions", () => {
  assert.deepEqual(SHEET_TOOL_PANEL_KEYS, [
    "style", "component", "layers", "aliases", "settings", "behavior"
  ]);
  assert.deepEqual(SHEET_TOOL_PANEL_TITLES, {
    style: "Aparência global",
    component: "Propriedades",
    layers: "Organização",
    aliases: "Estrutura de dados",
    settings: "Configurações do editor",
    behavior: "Comportamento"
  });
  assert.deepEqual(SHEET_TOOL_PANEL_SIZES, {
    style: [400, 600],
    component: [400, 600],
    layers: [400, 600],
    aliases: [400, 600],
    settings: [400, 600],
    behavior: [400, 600]
  });
});

test("editor panel metadata is unique, immutable and independent of navigation markup", () => {
  assert.equal(new Set(SHEET_TOOL_REGISTRY.map(tool => tool.key)).size, SHEET_TOOL_REGISTRY.length);
  for (const tool of SHEET_TOOL_REGISTRY) {
    assert.ok(tool.title.trim());
    assert.ok(Number.isInteger(tool.width) && tool.width >= 320);
    assert.ok(Number.isInteger(tool.height) && tool.height >= 320);
    assert.ok(Object.isFrozen(tool));
    assert.equal("railOrder" in tool, false);
    assert.equal("iconClass" in tool, false);
  }
  assert.ok(Object.isFrozen(SHEET_TOOL_REGISTRY));
});

test("Actor Sheet keeps panel infrastructure without rebuilding the removed left rail", () => {
  const source = readFileSync(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");
  assert.match(source, /from "\.\/sheet-tool-registry\.js"/);
  assert.match(source, /const panelKeys = SHEET_TOOL_PANEL_KEYS/);
  assert.match(source, /const panelTitles = SHEET_TOOL_PANEL_TITLES/);
  assert.match(source, /const panelSizes = SHEET_TOOL_PANEL_SIZES/);
  assert.doesNotMatch(source, /SHEET_TOOL_RAIL_MARKUP|data-floating-panel|nexus-floating-left/);
});
