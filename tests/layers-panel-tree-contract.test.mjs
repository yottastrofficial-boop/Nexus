// Organização: a árvore de camadas tem uma única definição (nexus-floating-panels.css), sem !important.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const manifest = JSON.parse(readFileSync(new URL("../system.json", import.meta.url), "utf8"));
const TREE = /\.nexus-layer-(list|folder|entry|row|group-row|child-row|state|thumbnail|disclosure|disclosure-placeholder|name)(?![\w-])/;
const OTHER = /nexus-layer-(controls|search|search-status|empty|panel-header|add-menu|add-caret|add-options|order-controls|panel)\b/;
const owners = new Map(); const important = [];
for (const file of manifest.styles) {
  const css = readFileSync(new URL("../" + file, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const sels = m[1].trim().split(",").filter(x => TREE.test(x.replace(/:not\(\.nexus-layer-row\)/g, "")) && !OTHER.test(x.replace(/\.nexus-layer-panel\b/g, "").replace(/\.nexus-menu-panel/g, "")));
    if (!sels.length || m[1].trim().startsWith("@")) continue;
    owners.set(file, (owners.get(file) ?? 0) + 1);
    if (/!important/.test(m[2]) && !/\[hidden\]/.test(sels[0])) important.push(`${file}: ${sels[0].trim().slice(0, 90)}`);
  }
}
assert.deepEqual([...owners.keys()], ["styles/nexus-floating-panels.css"], "Só nexus-floating-panels.css define a árvore de camadas: " + JSON.stringify([...owners]));
assert.deepEqual(important, [], "A árvore não deve usar !important:\n" + important.join("\n"));

// A regra global de botão ativo temático não pode repintar as linhas da árvore.
const v1 = readFileSync(new URL("../styles/nexus-v1.0.0.css", import.meta.url), "utf8");
assert.match(v1, /button\.active:not\(\.nexus-layer-row\)/);

// A camada compartilhada não deve converter a pesquisa da árvore em um campo
// independente nem repintar as linhas/controles de estado como botões genéricos.
const floating = readFileSync(new URL("../styles/nexus-floating-panels.css", import.meta.url), "utf8");
assert.ok(floating.includes(":not(.nexus-layer-search input)"),
  "A pesquisa da árvore deve preservar o input embutido no próprio contêiner.");
assert.equal((floating.match(/:not\(\.nexus-layer-row\):not\(\.nexus-layer-state\)/g) || []).length, 3,
  "Regras genéricas de botão base, hover e disabled devem excluir os controles da árvore.");

// Contrato com template e JS: classes/atributos consumidos pelos listeners continuam presentes.
const hbs = readFileSync(new URL("../templates/actors/actor-sheet.hbs", import.meta.url), "utf8");
for (const hook of ["nexus-layer-folder", "nexus-layer-entry", "nexus-layer-row", "nexus-layer-state", "data-layer-visibility", "data-layer-lock", "data-layer-depth", "--nexus-layer-depth"])
  assert.ok(hbs.includes(hook), `Template deve manter ${hook}`);
console.log("NEXUS Organização tree ownership: OK");
