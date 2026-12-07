import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const interactions = read("../scripts/sheets/canvas-interactions.js");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const hierarchy = read("../scripts/core/group-hierarchy.js");
const operations = read("../scripts/core/group-operations.js");

for (const label of ["Recortar", "Copiar", "Colar", "Agrupar seleção", "Criar vínculo", "Desagrupar", "Duplicar", "Trazer para frente", "Enviar para trás", "Excluir"]) {
  assert.ok(interactions.includes(`label: "${label}"`), `Missing Canvas action: ${label}`);
}
assert.match(interactions, /listen\(canvas, "contextmenu"/);
assert.match(interactions, /setSelection\(memberIds, groupId\)/, "Right-clicking a group surface selects its full descendant composition.");
assert.match(interactions, /completeGroup[\s\S]*?descendants\.every/);
assert.match(interactions, /sheet\._groupSelection\(\$\(root\)\)/);
assert.match(interactions, /sheet\._ungroupSelection\(\$\(root\)\)/);
assert.match(interactions, /createGroupSelectionSnapshot/);
assert.match(interactions, /remapGroupSelectionSnapshot/);
assert.match(sheet, /async _groupSelection\(html\)/);
assert.match(sheet, /async _ungroupSelection\(html\)/);
assert.match(hierarchy, /parentGroupId/);
assert.match(operations, /createGroupFromSelection/);
assert.match(operations, /getTopLevelSelectedGroups/);
assert.match(operations, /remapGroupSelectionSnapshot/);
console.log("Canvas group workflow contracts passed.");
