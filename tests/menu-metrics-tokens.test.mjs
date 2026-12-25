import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../styles/nexus-floating-panels.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({ selector: selector.trim(), body }));
const scoped = rules.filter(({ selector }) => /nexus-design-system|nexus-menu-panel|nexus-panel-window/.test(selector));

test("menu rules that use !important take control heights from the shared tokens", () => {
  // Áreas de texto têm altura de conteúdo própria, não de controle.
  const hard = scoped.filter(({ selector, body }) => !/textarea$/.test(selector) && /min-height:\s*\d+px\s*!important/.test(body));
  assert.deepEqual(hard.map(rule => rule.selector.slice(0, 80)), [], "min-height em px com !important anula a densidade configurada");
});

// Exceções: miniatura de 18px e moldura da janela (raio próprio).
test("menu controls do not use off-scale radii or fixed warning colors", () => {
  for (const { selector, body } of scoped.filter(rule => !rule.selector.includes("nexus-layer-thumbnail") && !/\.nexus-panel-window$/.test(rule.selector))) {
    assert.doesNotMatch(body, /border-radius:\s*(?:3|4|5|7)px/, selector.slice(0, 80) + " usa raio fora da escala (exceto miniaturas)");
    assert.doesNotMatch(body, /#e5b66d/i, selector.slice(0, 80) + " usa cor de aviso fixa");
  }
});
