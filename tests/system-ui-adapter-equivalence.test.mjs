// E1b: the refactored adapter must reproduce, case by case, the DOM writes of the pre-refactor adapter.
// Golden: tests/fixtures/system-ui-adapter-baseline.json (generated from the E1a-tip adapter, before E1b).
// Scope/limits: recording fake nodes, not a browser; proves writes, not painted layout.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SYSTEM_UI_COMPONENTS } from "../scripts/core/system-ui-components.js";
import { buildBaseline, optionSets } from "./helpers/system-ui-adapter-matrix.mjs";

const golden = JSON.parse(readFileSync(new URL("./fixtures/system-ui-adapter-baseline.json", import.meta.url), "utf8"));
const current = buildBaseline();

test("o baseline histórico cobre os 22 componentes originais nos 3 modos", () => {
  const baselineIds = [...new Set(Object.keys(golden).map(key => key.split("/")[0]))];
  assert.equal(baselineIds.length, 22);
  for (const id of baselineIds) {
    assert.ok(SYSTEM_UI_COMPONENTS[id], id + " deve continuar no catálogo");
    assert.deepEqual(["live", "preview", "static"].map(mode => id + "/" + mode).filter(key => Object.hasOwn(golden, key)).length, 3, id);
    assert.equal(golden[id + "/live"].length, optionSets(id).length, id);
  }
});

for (const key of Object.keys(golden)) {
  test(`[${key}] adaptador refatorado reproduz o baseline (${golden[key].length} casos)`, () => {
    assert.deepEqual(current[key], golden[key]);
  });
}

test("o baseline discrimina: propriedades alteradas produzem estados diferentes", () => {
  for (const id of ["button", "icon-button", "panel", "tabs", "window", "progress"]) {
    const hashes = new Set(golden[id + "/preview"].map(entry => entry.split(":").pop()));
    assert.ok(hashes.size > 5, id);
  }
});
