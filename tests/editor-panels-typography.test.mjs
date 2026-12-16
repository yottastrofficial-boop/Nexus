// Escala tipográfica compartilhada dos painéis do Editor de Fichas (mínimo 11px).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ds = readFileSync(new URL("../styles/nexus-design-system.css", import.meta.url), "utf8");
const v1 = readFileSync(new URL("../styles/nexus-v1.0.0.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
for (const [token, px] of [["title", 15], ["section", 13], ["body", 12], ["label", 12], ["meta", 11]])
  assert.match(ds, new RegExp(`--nexus-type-${token}:\\s*${px}px`), `Token tipográfico ${token} ausente.`);

const FAMILIES = /nexus-[\w-]*(alias|interaction|behavior|logic|layer|settings|global-color|design-|appearance|style-|inspector|component-editor|property)/;
const offenders = [];
for (const m of v1.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
  const sel = m[1].trim();
  if (sel.startsWith("@") || !FAMILIES.test(sel)) continue;
  const f = m[2].match(/font-size:\s*(\d+(?:\.\d+)?)px/);
  if (f && Number(f[1]) < 11) offenders.push(`${sel.split(",")[0].trim().slice(0, 80)} → ${f[1]}px`);
}
assert.deepEqual(offenders, [], "Texto de painel abaixo de 11px deve usar var(--nexus-type-meta):\n" + offenders.join("\n"));
console.log("NEXUS editor panels typography scale: OK");
