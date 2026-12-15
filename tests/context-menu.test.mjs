import test from "node:test";
import assert from "node:assert/strict";
import { getUniversalMenuFocusIndex } from "../scripts/core/context-menu.js";
import { readFileSync } from "node:fs";

const contextMenuSource = readFileSync(new URL("../scripts/core/context-menu.js", import.meta.url), "utf8");

test("menu universal navega pelos itens habilitados com setas e extremos", () => {
  assert.equal(getUniversalMenuFocusIndex("ArrowDown", 0, 3), 1);
  assert.equal(getUniversalMenuFocusIndex("ArrowDown", 2, 3), 0);
  assert.equal(getUniversalMenuFocusIndex("ArrowUp", 0, 3), 2);
  assert.equal(getUniversalMenuFocusIndex("ArrowUp", -1, 3), 2);
  assert.equal(getUniversalMenuFocusIndex("Home", 2, 3), 0);
  assert.equal(getUniversalMenuFocusIndex("End", 0, 3), 2);
  assert.equal(getUniversalMenuFocusIndex("Escape", 0, 3), -1);
  assert.equal(getUniversalMenuFocusIndex("ArrowDown", 0, 0), -1);
});

test("menu contextual usa o documento e a janela de origem do evento", () => {
  assert.match(contextMenuSource, /documentRef = event\?\.target\?\.ownerDocument \?\? globalThis\.document/);
  assert.match(contextMenuSource, /windowRef = documentRef\?\.defaultView \?\? globalThis\.window/);
});


test("menu contextual renderiza separadores sem transformá-los em itens focáveis", () => {
  assert.match(contextMenuSource, /item\?\.separator[\s\S]*?setAttribute\("role", "separator"\)/,
    "menu separators must be represented as accessible separator elements");
  assert.match(contextMenuSource, /className = "nexus-universal-context-separator"/);
});
