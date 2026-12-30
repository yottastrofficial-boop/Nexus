// Menus and windows (the NEXUS "chrome") keep a fixed scale: no theme, font size, density or control height
// may resize them. Sheet/component content is allowed to follow the profile and is excluded explicitly.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const FILES = ["nexus-design-system", "nexus-floating-panels", "nexus-universal-library", "nexus-library-final-overrides", "nexus-actor-sheet-quality"];
// Theme/profile-driven sizing tokens that must not reach chrome rules.
const FORBIDDEN = /var\(\s*--nexus-(font-size|secondary-font-size|value-font-size|control-height|font-ui|font-family|density-scale|space-[1-4]|spacing-unit|line-height)\b/;
// Content that legitimately reflects the profile (component previews, type preview, sheet widgets).
// "#sidebar" / "body :not(": tema tipográfico global escolhido pelo usuário para a interface do próprio Foundry (não são menus NEXUS).
const CONTENT = /#sidebar|body :not\(|\.nexus-sheet$|nexus-system-|nexus-design-component-preview|nexus-design-type-preview|nexus-sheet-|data-nexus-system-ui|nexus-component\b|nexus-actor-sheet|nexus-skill-table/;

function* rules(css) {
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const pattern = /([^{}@][^{}]*)\{([^{}]*)\}/g;
  let match;
  while ((match = pattern.exec(stripped))) yield { selector: match[1].trim().replace(/\s+/g, " "), body: match[2] };
}

test("o cromo dos menus não lê tokens de tamanho vindos de tema ou perfil", () => {
  const violations = [];
  for (const file of FILES) {
    const css = readFileSync(new URL(`../styles/${file}.css`, import.meta.url), "utf8");
    for (const { selector, body } of rules(css)) {
      // Altura de controles nativos: configuração explícita do usuário (contrato em nexus-design-system-contract).
      const checked = body.replace(/--nexus-ui-control-size:[^;]*;/g, "");
      if (!FORBIDDEN.test(checked) || CONTENT.test(selector)) continue;
      violations.push(`${file}: ${selector.slice(0, 90)} → ${FORBIDDEN.exec(checked)[0]}`);
    }
  }
  assert.deepEqual(violations, []);
});

test("os tokens do cromo existem com valores fixos e nenhum tema os escreve", async () => {
  const system = readFileSync(new URL("../styles/nexus-design-system.css", import.meta.url), "utf8");
  for (const name of ["font-family", "font-size", "small-font-size", "control-height", "gap"]) {
    assert.match(system, new RegExp(`--nexus-chrome-${name}:\\s*[^;]*;`), name);
    assert.doesNotMatch(new RegExp(`--nexus-chrome-${name}:\\s*[^;]*var\\(`).exec(system)?.[0] ?? "", /var\(/, `${name} é um valor fixo`);
  }
  const theme = readFileSync(new URL("../scripts/core/theme.js", import.meta.url), "utf8");
  assert.doesNotMatch(theme, /--nexus-chrome-/, "o tema nunca escreve tokens do cromo");
});
