import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = name => readFileSync(new URL(`../styles/${name}.css`, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const ds = css("nexus-design-system");
const universal = css("nexus-universal-library");
const final = css("nexus-library-final-overrides");
const all = ["nexus-v1.0.0", "nexus-universal-library", "nexus-design-system", "nexus-floating-panels", "nexus-library-final-overrides"].map(css);

// Top-level rules (sem @media) cujo seletor satisfaz o predicado.
const rulesWhere = (source, predicate) => [...source.matchAll(/([^{}@]+)\{([^{}]*)\}/g)]
  .map(m => ({ selector: m[1].replace(/\s+/g, " ").trim(), body: m[2] }))
  .filter(rule => predicate(rule.selector));

test("o Design System define os tokens de menu suspenso e os raios seguem o tema ativo", () => {
  for (const token of ["radius", "item-radius", "width", "min-width", "max-width", "item-height", "item-gap", "gap", "font-size", "shadow"]) {
    assert.match(ds, new RegExp(`--nexus-popup-${token}\\s*:`), `token --nexus-popup-${token}`);
  }
  assert.match(ds, /--nexus-popup-radius:\s*var\(--nexus-radius-panel/);
  assert.match(ds, /--nexus-popup-item-radius:\s*var\(--nexus-radius-small/);
});

test("menu de contexto: uma única regra de contêiner e uma de item, sem geometria literal", () => {
  const containers = rulesWhere(universal, s => s === ".nexus-universal-context-menu");
  const items = rulesWhere(universal, s => s === ".nexus-universal-context-menu button");
  assert.equal(containers.length, 1);
  assert.equal(items.length, 1);
  assert.match(containers[0].body, /border-radius:\s*var\(--nexus-popup-radius/);
  assert.match(containers[0].body, /width:\s*var\(--nexus-popup-width/);
  assert.match(items[0].body, /min-height:\s*var\(--nexus-popup-item-height/);
  assert.match(items[0].body, /border-radius:\s*var\(--nexus-popup-item-radius/);
  // As versões com escopo `html.nexus-design-system body` eram cópias concorrentes.
  for (const source of all) assert.doesNotMatch(source, /body \.nexus-universal-context-menu/);
});

test("menus da Biblioteca: um bloco de contêiner e um de item, mesma geometria do menu de contexto", () => {
  const family = /:is\(\.nexus-library-new-menu:not\(\[hidden\]\), \.nexus-library-actions-popover\)$/;
  const containers = rulesWhere(final, s => family.test(s));
  const items = rulesWhere(final, s => /:is\(\.nexus-library-new-menu, \.nexus-library-actions-popover\) button$/.test(s));
  assert.equal(containers.length, 1);
  assert.equal(items.length, 1);
  assert.match(containers[0].body, /border-radius:\s*var\(--nexus-popup-radius/);
  assert.match(containers[0].body, /box-shadow:\s*var\(--nexus-popup-shadow/);
  assert.match(items[0].body, /min-height:\s*var\(--nexus-popup-item-height/);
  // Nenhuma outra folha volta a estilizar o contêiner/itens desses menus.
  for (const source of [css("nexus-v1.0.0"), universal, ds, css("nexus-floating-panels")]) {
    const competing = rulesWhere(source, s => /\.nexus-library-(new-menu|actions-popover)( button)?(:not\(\[hidden\]\))?$/.test(s))
      .filter(rule => /border-radius|box-shadow|min-height|\bwidth\s*:/.test(rule.body));
    assert.equal(competing.length, 0, "sem regra concorrente de geometria para os menus da Biblioteca");
  }
});

test("nenhum menu suspenso volta a usar raio ou sombra literais", () => {
  for (const source of [universal, final]) {
    const menuRules = rulesWhere(source, s => /nexus-universal-context|nexus-library-new-menu|nexus-library-actions-popover/.test(s));
    for (const rule of menuRules) {
      assert.doesNotMatch(rule.body, /border-radius:\s*\d+px(?!\s*\))/, rule.selector);
      assert.doesNotMatch(rule.body, /box-shadow:\s*0 14px 34px/, rule.selector);
    }
  }
  const filterPopover = rulesWhere(universal, s => /nexus-library-list-filter-popover$/.test(s)).find(rule => /border-radius/.test(rule.body));
  assert.match(filterPopover.body, /border-radius:\s*var\(--nexus-popup-radius/);
  assert.match(css("nexus-v1.0.0"), /\.nexus-text-font-menu\s*\{[^}]*border-radius:\s*var\(--nexus-popup-radius/);
});
