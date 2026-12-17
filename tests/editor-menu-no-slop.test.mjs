import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../styles/nexus-floating-panels.css", import.meta.url), "utf8");
const direction = readFileSync(new URL("../docs/NEXUS_VISUAL_DIRECTION_NO_SLOP.md", import.meta.url), "utf8");

test("editor windows use one elevated surface instead of nested panel chrome", () => {
  const rule = css.match(/\/\* No-slop direction:[\s\S]*?\.nexus-inspector-empty :is\(p, small\)\s*\{[^}]*\}/)?.[0] ?? "";
  assert.ok(rule, "The editor menu visual direction must be explicit.");
  assert.match(rule, /\.window-header\s*\{[^}]*background: var\(--nexus-panel-bg/s);
  assert.match(rule, /\.nexus-native-panel-content\s*\{[^}]*gap: 16px/s);
  assert.match(rule, /\.nexus-inspector-empty\s*\{[^}]*border: 0/s);
  assert.match(rule, /\.nexus-inspector-empty\s*\{[^}]*background: transparent/s);
  assert.match(rule, /\.nexus-inspector-empty\s*\{[^}]*box-shadow: none/s);
  assert.doesNotMatch(rule, /backdrop-filter|linear-gradient|radial-gradient|text-shadow/);
});

test("legacy important empty-inspector card rules are removed", () => {
  assert.doesNotMatch(css, /\.nexus-menu-panel :is\(\.nexus-inspector-empty\)/);
  const emptyRule = css.match(/\.nexus-menu-panel \.nexus-inspector-empty\s*\{[^}]*\}/)?.[0] ?? "";
  assert.ok(emptyRule);
  assert.doesNotMatch(emptyRule, /!important|border:\s*1px|background:\s*color-mix/);
});

test("inspector context is plain guidance with a restrained selected-state marker", () => {
  const base = css.match(/\.nexus-inspector-context\s*\{[^}]*\}/)?.[0] ?? "";
  assert.ok(base);
  assert.match(base, /border: 0/);
  assert.match(base, /background: transparent/);
  assert.match(base, /font-size: var\(--nexus-type-body, 12px\)/);
  assert.doesNotMatch(base, /border-radius: 7px|color-mix/);
  const selected = css.match(/\.nexus-inspector-context\[data-context-kind="component"\],[\s\S]*?\{[^}]*\}/)?.[0] ?? "";
  assert.match(selected, /border-left: 2px solid/);
});

test("shared editor controls use the design-system radius token", () => {
  const shared = css.slice(css.indexOf("NEXUS 1.0.0.259"));
  assert.match(shared, /border-radius: var\(--nexus-radius-control, 6px\) !important/);
  assert.doesNotMatch(shared, /border-radius: 7px !important/);
});

test("layer search empty feedback is plain status text rather than a dashed callout", () => {
  const rule = css.match(/\/\* Search feedback in the layer tree[\s\S]*?\.nexus-layer-empty\s*\{[^}]*\}/)?.[0] ?? "";
  assert.ok(rule, "The layer tree empty state must have a deliberate visual contract.");
  assert.match(rule, /border: 0/);
  assert.match(rule, /background: transparent/);
  assert.match(rule, /text-align: left/);
});

test("the NEXUS visual direction is product-specific and covers all seven editor menus", () => {
  for (const section of ["Configurações do editor", "Aparência global", "Propriedades", "Organização/Camadas", "Estrutura de dados", "Comportamento", "Biblioteca de elementos"]) {
    assert.ok(direction.includes(section), `Missing menu direction: ${section}`);
  }
  assert.match(direction, /Prompt de revisão para agentes de código/);
  assert.match(direction, /Prompt para revisão de menus/);
  assert.match(direction, /Não troque um clichê por outro/);
});


test("legacy layer-search empty state no longer declares a dashed card", () => {
  assert.doesNotMatch(css, /\.nexus-layer-empty\s*\{[^}]*border:\s*1px dashed/s);
  const rule = css.match(/\.nexus-panel-window \.nexus-layer-empty\s*\{[^}]*\}/)?.[0] ?? "";
  assert.match(rule, /border: 0/);
  assert.match(rule, /background: transparent/);
  assert.match(css, /\.nexus-menu-panel \.nexus-layer-search-status\s*\{[^}]*font-size: 11px/s);
});

console.log("NEXUS editor menu anti-slop contract: OK");
