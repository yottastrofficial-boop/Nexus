import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../styles/nexus-v1.0.0.css", import.meta.url), "utf8");
const finalRules = css.slice(css.lastIndexOf("NEXUS 1.0.0.249 — cantos conectados"));

assert.match(finalRules, /nexus-component-corner-square-tl[\s\S]*?border-top-left-radius:\s*0\s*!important/);
assert.match(finalRules, /nexus-component-corner-square-tr[\s\S]*?border-top-right-radius:\s*0\s*!important/);
assert.match(finalRules, /nexus-component-corner-square-br[\s\S]*?border-bottom-right-radius:\s*0\s*!important/);
assert.match(finalRules, /nexus-component-corner-square-bl[\s\S]*?border-bottom-left-radius:\s*0\s*!important/);
assert.match(finalRules, /\.nexus-component\.is-selected[\s\S]*?border-color:\s*var\(--nexus-highlight-color/);
assert.match(finalRules, /outline:\s*none\s*!important/);
assert.match(finalRules, /border-width:\s*1px\s*!important/);
assert.match(finalRules, /box-shadow:\s*none\s*!important/);

console.log("Canvas selection and corner CSS contract passed.");
