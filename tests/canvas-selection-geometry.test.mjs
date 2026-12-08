import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const styles = readFileSync(new URL("../styles/nexus-v1.0.0.css", import.meta.url), "utf8");
const uncommentedStyles = styles.replace(/\/\*[\s\S]*?\*\//g, "");
const rules = [...uncommentedStyles.matchAll(/([^{}]+)\{([^{}]*)\}/g)];

function lastRule(selector) {
  const matches = rules.filter(match => match[1].split(",").some(part => part.trim() === selector));
  assert.ok(matches.length, `Missing CSS rule for ${selector}`);
  return matches.at(-1)[2];
}

const groupMemberBase = lastRule(".nexus-sheet[data-mode=\"appearance\"] .nexus-canvas .nexus-component.is-group-member");
const groupMemberSelected = lastRule(".nexus-sheet[data-mode=\"appearance\"] .nexus-canvas .nexus-component.is-group-member.is-selected");
const selectedComponent = lastRule(".nexus-sheet[data-mode=\"appearance\"] .nexus-canvas .nexus-component.is-selected:not(.is-group-member)");

assert.match(groupMemberBase, /box-sizing:\s*border-box\s*!important/);
assert.match(groupMemberBase, /border-width:\s*1px\s*!important/);
assert.match(groupMemberBase, /border-style:\s*solid\s*!important/);
assert.match(groupMemberBase, /border-color:\s*var\(--nexus-component-border/);
assert.match(groupMemberSelected, /border-width:\s*1px\s*!important/);
assert.match(groupMemberSelected, /border-style:\s*solid\s*!important/);
assert.doesNotMatch(groupMemberSelected, /border:\s*1px\s+solid/i,
  "Selection must not introduce the border; its space is reserved before selection.");
assert.match(selectedComponent, /background:\s*var\(--nexus-component-bg/);
assert.doesNotMatch(selectedComponent, /padding\s*:|width\s*:|height\s*:/i,
  "Selection must not alter the component's content box or dimensions.");

console.log("NEXUS Canvas selection geometry contract: OK");
