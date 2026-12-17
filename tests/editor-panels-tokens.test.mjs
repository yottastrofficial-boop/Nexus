// Tokens compartilhados dos painéis do Editor: escala tipográfica (mín. 11px) e raios.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ds = readFileSync(new URL("../styles/nexus-design-system.css", import.meta.url), "utf8");
const v1 = readFileSync(new URL("../styles/nexus-v1.0.0.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
for (const [token, px] of [["type-title", 15], ["type-section", 13], ["type-body", 12], ["type-label", 12], ["type-meta", 11],
  ["radius-control", 6], ["radius-surface", 8]])
  assert.match(ds, new RegExp(`--nexus-${token}:\\s*${px}px`), `Token ${token} ausente.`);

const FAMILIES = /nexus-[\w-]*(alias|interaction|behavior|logic|layer|settings|global-color|design-|appearance|style-|inspector|component-editor|property)/;
const SKIP = /swatch|dot|handle|badge|avatar|knob|thumb|library|canvas|group-surface/;
const offenders = [];
for (const m of v1.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
  const sel = m[1].trim();
  if (sel.startsWith("@") || !FAMILIES.test(sel) || SKIP.test(sel)) continue;
  const f = m[2].match(/font-size:\s*(\d+(?:\.\d+)?)px/);
  if (f && Number(f[1]) < 11) offenders.push(`${sel.split(",")[0].trim().slice(0, 80)} → fonte ${f[1]}px`);
  const r = m[2].match(/border-radius:\s*(\d+(?:\.\d+)?)px(?=\s*(?:!important)?\s*(?:;|$))/);
  if (r && Number(r[1]) >= 4 && Number(r[1]) <= 8) offenders.push(`${sel.split(",")[0].trim().slice(0, 80)} → raio ${r[1]}px`);
}
assert.deepEqual(offenders, [], "Use os tokens compartilhados:\n" + offenders.join("\n"));
console.log("NEXUS editor panels shared tokens: OK");


const floating = readFileSync(new URL("../styles/nexus-floating-panels.css", import.meta.url), "utf8");
const countRule = selector => {
  const escaped = selector.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\$&");
  return [...floating.matchAll(new RegExp(escaped + "\\s*\\{", "g"))].length;
};
for (const selector of [
  'html.nexus-design-system .nexus-panel-window .nexus-menu-panel:not([data-tool-panel="style"]) :is(label, .nexus-inspector-field)',
  'html.nexus-design-system .nexus-panel-window .nexus-menu-panel :is(.nexus-check, .nexus-inspector-check, .nexus-group-check, .nexus-alias-boolean)',
  'html.nexus-design-system .nexus-panel-window .nexus-menu-panel textarea',
  'html.nexus-design-system .nexus-panel-window .nexus-menu-panel :is(.nexus-inspector-grid, .nexus-alias-card-grid, .nexus-alias-field-grid, .nexus-resource-path-grid)',
  'html.nexus-design-system .nexus-panel-window .nexus-menu-panel :is(.nexus-inspector-section-heading, .nexus-group-inspector-heading, .nexus-alias-card-actions, .nexus-layer-controls, .nexus-layer-order-controls)',
  'html.nexus-design-system .nexus-panel-window .nexus-menu-panel :is(button, input, select, textarea):focus-visible',
  'html.nexus-design-system .nexus-panel-window .nexus-menu-panel [hidden]'
 ].map(selector => ({ selector, expected: selector.includes(".nexus-inspector-grid, .nexus-alias-card-grid") ? 2 : 1 })).forEach(({ selector, expected }) => assert.equal(countRule(selector), expected, `Unexpected base/responsive rule ownership: ${selector}`));
console.log("NEXUS editor menu cascade ownership: OK");
