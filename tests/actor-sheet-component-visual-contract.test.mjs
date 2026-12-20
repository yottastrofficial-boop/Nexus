import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../styles/nexus-actor-sheet-quality.css", import.meta.url), "utf8");
const manifest = JSON.parse(readFileSync(new URL("../system.json", import.meta.url), "utf8"));
const template = readFileSync(new URL("../templates/actors/actor-sheet.hbs", import.meta.url), "utf8");
const skills = readFileSync(new URL("../scripts/core/skills.js", import.meta.url), "utf8");
const listeners = readFileSync(new URL("../scripts/sheets/actor-sheet-skill-listeners.js", import.meta.url), "utf8");

assert.equal(manifest.styles.at(-1), "styles/nexus-actor-sheet-quality.css",
  "the actor sheet quality layer must win the real stylesheet cascade");
assert.match(css, /container-type:\s*inline-size/);
assert.match(css, /@container nexus-skill-table \(max-width:\s*680px\)/);
assert.match(css, /@container nexus-skill-table \(max-width:\s*430px\)/,
  "the skill list must adapt to its component width, not the whole browser viewport");
assert.match(css, /grid-template-rows:\s*repeat\(6,/);
assert.match(css, /grid-template-rows:\s*repeat\(9,/);
assert.match(css, /grid-template-rows:\s*repeat\(18,/);
assert.match(css, /grid-template-columns:\s*minmax\(0, 1fr\) auto 38px\s*!important/,
  "skill rows must allocate columns to their three actual direct children");
assert.match(css, /\.nexus-skill-roll strong[\s\S]*?font-size:\s*var\(--nexus-type-meta, 11px\)/);
assert.match(css, /\.nexus-skill-value[\s\S]*?font-size:\s*var\(--nexus-type-meta, 11px\)/);
assert.match(css, /\.nexus-skill-proficiency-level[\s\S]*?height:\s*24px/);
assert.match(css, /\.nexus-skill-roll:focus-visible,[\s\S]*?outline:\s*2px solid/);
assert.match(css, /\.nexus-skill-row:focus-within/);
assert.match(css, /\.nexus-sheet-element > small[\s\S]*?font-size:\s*var\(--nexus-secondary-font-size[\s\S]*?text-transform:\s*none/);
assert.match(css, /\.nexus-sheet-element\.is-section > strong[\s\S]*?font-size:\s*var\(--nexus-type-section, 13px\)[\s\S]*?text-transform:\s*none/);
assert.match(css, /\.nexus-sheet-element\.is-action-attack > small[\s\S]*?font-size:\s*var\(--nexus-secondary-font-size/);
assert.match(css, /\.nexus-sheet-resource-track[\s\S]*?background:\s*var\(--nexus-resource-track-color/);
assert.match(css, /\.nexus-sheet-resource-track > i[\s\S]*?background:\s*var\(--nexus-resource-color/);
assert.match(css, /\.nexus-sheet-resource-values[\s\S]*?font-variant-numeric:\s*tabular-nums/);
assert.match(css, /\.nexus-sheet-resource-label[\s\S]*?font-size:\s*var\(--nexus-type-body, 12px\)/);

for (const key of ["athletics", "endurance", "combat", "acrobatics", "stealth", "sleight_of_hand",
  "nature", "perception", "survival", "history", "investigation", "medicine", "performance",
  "influence", "presence", "discipline", "tenacity", "instinct"]) {
  assert.ok(skills.includes(`key: "${key}"`), `canonical skill ${key} must remain present`);
}
assert.match(template, /data-skill-roll="{{skill\.key}}"/);
assert.match(template, /data-skill-proficient-level="{{skill\.key}}"/);
assert.match(listeners, /data-skill-roll/);
assert.match(listeners, /data-skill-proficient-level/);
assert.match(template, /data-skill-proficiency-toggle/);
assert.match(listeners, /data-skill-proficiency-toggle/);

console.log("NEXUS actor sheet component visual contract: OK");
