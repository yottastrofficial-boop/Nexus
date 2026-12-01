import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { NEXUS_COMPONENTS } from "../scripts/core/component-types.js";

test("barras de recurso têm rótulo simples e tamanho padrão 100x20", () => {
  for (const type of ["pv-bar", "pm-bar", "pe-bar"]) {
    assert.equal(NEXUS_COMPONENTS[type].label, "Barra");
    assert.equal(NEXUS_COMPONENTS[type].w, 100);
    assert.equal(NEXUS_COMPONENTS[type].h, 20);
    assert.equal(NEXUS_COMPONENTS[type].kind, "resource-bar");
  }
});

test("barra de recurso não mostra a fração numérica no Canvas", async () => {
  const template = await readFile(new URL("../templates/actors/actor-sheet.hbs", import.meta.url), "utf8");
  const start = template.indexOf('{{else if (eq component.kind "resource-bar")}}');
  const end = template.indexOf('{{else if (eq component.kind "resource-meter")}}', start);
  assert.ok(start >= 0 && end > start);
  const block = template.slice(start, end);
  assert.match(block, /class="nexus-resource-bar"/);
  assert.doesNotMatch(block, /component\.value|component\.max|nexus-resource-bar-values/);
});

test("layout migra somente barras com dimensões padrão antigas", async () => {
  const source = await readFile(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");
  assert.match(source, /Number\(component\.w\) === 250 && Number\(component\.h\) === 80/);
  assert.match(source, /component\.w = 100;\s*component\.h = 20;/);
});
