import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../styles/nexus-actor-sheet-quality.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

test("Studio layout responds to the window width through a named size container", () => {
  assert.match(css, /\.nexus-design-studio-shell\s*\{\s*container:\s*nexus-design-studio\s*\/\s*inline-size/);
  const queries = [...css.matchAll(/@container\s+nexus-design-studio\s*\(max-width:\s*(\d+)px\)/g)].map(m => Number(m[1])).sort((a, b) => b - a);
  // 720 ≈ soma das larguras mínimas das três colunas (185+360+165); a janela padrão (900px) deve ficar em três colunas.
  assert.deepEqual(queries, [720, 520], "dois pontos de quebra: médio (categorias sob o editor) e estreito (uma coluna)");
});

test("no media query still drives the Studio body layout (the window can be narrower than the screen)", () => {
  for (const [, query, body] of css.matchAll(/@media([^{]+)\{((?:[^{}]|\{[^{}]*\})*)\}/g)) {
    assert.doesNotMatch(body, /nexus-design-studio-(?:body|layout|components|customizations|editor)/, "@media" + query.trim() + " ainda controla o layout do Estúdio");
  }
});
