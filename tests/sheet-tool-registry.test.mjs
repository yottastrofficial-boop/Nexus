import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  SHEET_TOOL_REGISTRY,
  SHEET_TOOL_PANEL_KEYS,
  SHEET_TOOL_PANEL_TITLES,
  SHEET_TOOL_PANEL_SIZES,
  SHEET_TOOL_RAIL_MARKUP
} from "../scripts/sheets/sheet-tool-registry.js";

test("registry preserves the canonical panel identity order and sizing", () => {
  assert.deepEqual(SHEET_TOOL_PANEL_KEYS, [
    "style", "component", "layers", "library", "aliases", "settings", "behavior"
  ]);
  assert.deepEqual(SHEET_TOOL_PANEL_TITLES, {
    style: "Aparência global",
    component: "Propriedades",
    layers: "Organização",
    library: "Biblioteca de elementos",
    aliases: "Estrutura de dados",
    settings: "Configurações do editor",
    behavior: "Comportamento"
  });
  assert.deepEqual(SHEET_TOOL_PANEL_SIZES, {
    style: [400, 600],
    component: [400, 600],
    layers: [400, 600],
    library: [900, 600],
    aliases: [400, 600],
    settings: [400, 600],
    behavior: [900, 600]
  });
});

test("rail order remains independent from panel identity order", () => {
  const railKeys = [...SHEET_TOOL_REGISTRY]
    .sort((left, right) => left.railOrder - right.railOrder)
    .map(tool => tool.key);
  assert.deepEqual(railKeys, [
    "settings", "style", "component", "library", "layers", "aliases", "behavior"
  ]);
});

test("every tool has unique identity, accessible label and a valid panel size", () => {
  assert.equal(new Set(SHEET_TOOL_REGISTRY.map(tool => tool.key)).size, SHEET_TOOL_REGISTRY.length);
  for (const tool of SHEET_TOOL_REGISTRY) {
    assert.ok(tool.title.trim());
    assert.ok(tool.iconClass.startsWith("fa-"));
    assert.ok(Number.isInteger(tool.width) && tool.width >= 320);
    assert.ok(Number.isInteger(tool.height) && tool.height >= 320);
    assert.ok(Object.isFrozen(tool));
  }
  assert.ok(Object.isFrozen(SHEET_TOOL_REGISTRY));
});

test("generated rail markup exposes each tool once in the established navigation order", () => {
  const keys = [...SHEET_TOOL_RAIL_MARKUP.matchAll(/data-floating-panel="([^"]+)"/g)]
    .map(match => match[1]);
  assert.deepEqual(keys, [
    "settings", "style", "component", "library", "layers", "aliases", "behavior"
  ]);
  assert.equal(keys.length, SHEET_TOOL_REGISTRY.length);
  assert.equal((SHEET_TOOL_RAIL_MARKUP.match(/aria-label=/g) ?? []).length, keys.length);
});

test("Actor Sheet consumes the shared registry instead of duplicating tool metadata", () => {
  const source = readFileSync(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");
  assert.match(source, /from "\.\/sheet-tool-registry\.js"/);
  assert.match(source, /const panelKeys = SHEET_TOOL_PANEL_KEYS/);
  assert.match(source, /const panelTitles = SHEET_TOOL_PANEL_TITLES/);
  assert.match(source, /const panelSizes = SHEET_TOOL_PANEL_SIZES/);
  assert.match(source, /\$\{SHEET_TOOL_RAIL_MARKUP\}/);
  assert.doesNotMatch(source, /const panelKeys = \["style", "component", "layers"/);
});
