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

test("itens de menu suspenso usam os tokens de popup, não os de botão de formulário", () => {
  const items = rules.filter(({ selector }) => /(layer-add-options|library-new-menu|library-actions-popover)[^,{]*\bbutton$/.test(selector.replace(/\s+/g, " ")));
  assert.ok(items.length >= 2, "regras de item de popup encontradas");
  for (const { selector, body } of items.filter(rule => /min-height/.test(rule.body))) {
    assert.match(body, /min-height:\s*var\(--nexus-popup-item-height/, selector.slice(0, 80));
    assert.match(body, /border-radius:\s*var\(--nexus-popup-item-radius/, selector.slice(0, 80));
  }
});

test("botões compactos de Comportamento não são anulados pela regra genérica de botão do painel", () => {
  const generic = rules.find(({ selector }) => /^html\.nexus-design-system \.nexus-panel-window \.nexus-menu-panel button:not\(/.test(selector.replace(/\s+/g, " ")) && /min-height:\s*var\(--nexus-menu-button-height\)/.test(rules.find(r => r.selector === selector)?.body ?? ""));
  assert.ok(generic, "regra genérica de botão encontrada");
  const excluded = generic.selector.replace(/\s+/g, " ");
  // A regra genérica (0,5,3) venceria as regras específicas (0,3,2); por isso cada botão compacto precisa estar na lista :not().
  for (const compact of [".nexus-interaction-group-heading button", ".nexus-interaction-button.is-icon", ".nexus-inspector-section-heading button"]) {
    assert.ok(excluded.includes(compact), compact + " precisa ser excluído da regra genérica");
  }
  // E as regras específicas definem a altura pelo token compacto (flow-card-tools é filho de um botão icônico excluído).
  for (const sel of [".nexus-interaction-group-heading button", ".nexus-interaction-button.is-icon", ".nexus-interaction-flow-card-tools button"]) {
    const rule = rules.find(r => r.selector.endsWith(sel));
    assert.match(rule?.body ?? "", /min-height:\s*var\(--nexus-menu-compact-height\)/, sel);
  }
});
