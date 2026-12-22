import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { LIBRARY_PANEL_LIMITS, normalizeLibraryPanelSizes } from "../scripts/library/library-resizers.js";

const stylesDir = new URL("../styles/", import.meta.url);
const sheets = Object.fromEntries(readdirSync(stylesDir).filter(name => name.endsWith(".css"))
  .map(name => [name, readFileSync(new URL(name, stylesDir), "utf8").replace(/\/\*[\s\S]*?\*\//g, "")]));
const declarations = (property) => Object.entries(sheets).flatMap(([file, css]) =>
  [...css.matchAll(new RegExp("(?<![-\\w])" + property + "\\s*:\\s*([^;}]+)", "g"))].map(match => ({ file, value: match[1].replace(/\s*!important/, "").trim() })));

test("espaçamento: um único token de 8px e nenhum padding literal de 5px a 16px", () => {
  assert.match(sheets["nexus-design-system.css"], /--nexus-space:\s*8px;/);
  const offenders = declarations("padding(?:-(?:top|right|bottom|left|inline|block)(?:-(?:start|end))?)?")
    .filter(({ value }) => /(?<![\w.-])(?:[5-9]|1[0-6])(?:\.\d+)?px\b/.test(value.replace(/(?:var|calc|clamp)\((?:[^()]|\([^()]*\))*\)/g, "")))
    .map(({ file, value }) => file + ": " + value);
  assert.deepEqual(offenders, [], "use var(--nexus-space, 8px) em vez de valores soltos");
  const fallbacks = Object.values(sheets).flatMap(css => [...css.matchAll(/var\(--nexus-space,\s*([^)]+)\)/g)].map(match => match[1].trim()));
  assert.ok(fallbacks.length > 300, "o token é realmente usado");
  assert.deepEqual([...new Set(fallbacks)], ["8px"], "todo uso do token tem o mesmo fallback");
});

test("Biblioteca: painéis lateral e inspetor nascem e param em 200px, com uma única fonte de largura", () => {
  assert.equal(LIBRARY_PANEL_LIMITS.navigation.min, 200);
  assert.equal(LIBRARY_PANEL_LIMITS.inspector.min, 200);
  assert.deepEqual(normalizeLibraryPanelSizes({ navigation: 150, inspector: 120 }), { navigation: 200, inspector: 200 });
  assert.deepEqual(normalizeLibraryPanelSizes({}), { navigation: 200, inspector: 200 });
  for (const property of ["--nexus-library-navigation-width", "--nexus-library-inspector-width"]) {
    const values = declarations(property).map(({ value }) => value);
    assert.ok(values.length > 0);
    assert.deepEqual([...new Set(values)], ["200px"], property + " não pode ter valores concorrentes");
  }
  const body = sheets["nexus-library-final-overrides.css"];
  assert.match(body, /grid-template-columns:\s*var\(--nexus-library-navigation-width, 200px\) 6px minmax\(0, 1fr\)/);
  assert.match(body, /grid-template-columns:\s*minmax\(0, 1fr\) 6px var\(--nexus-library-inspector-width, 200px\)/);
});

test("Biblioteca: a árvore de pastas indenta por nível (16px, igual ao botão de expandir) e não por aninhamento", () => {
  const css = sheets["nexus-universal-library.css"];
  assert.match(css, /\.nexus-explorer-tree-row\s*\{[^}]*padding-left:\s*calc\(var\(--nexus-explorer-tree-depth, 0\) \* 16px\)/);
  assert.match(css, /\.nexus-explorer-tree-toggle\s*\{[^}]*flex:\s*0 0 16px/);
  assert.ok(!/\.nexus-explorer-tree-row\s*\{[^}]*padding-left:\s*0\s*!important/.test(css), "nenhuma regra posterior zera a indentação das linhas");
  assert.ok(!/\.nexus-explorer-tree-children\s*\{[^}]*margin-left:\s*[1-9]/.test(css), "grupos aninhados não somam margem à indentação");
});
