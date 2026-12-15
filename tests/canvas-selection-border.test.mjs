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


const designSystemCss = readFileSync(new URL("../styles/nexus-design-system.css", import.meta.url), "utf8");
const primarySelection = designSystemCss.slice(
  designSystemCss.indexOf("/* Component selection changes only the existing border color."),
  designSystemCss.indexOf("/* Group selection keeps its configured frame color")
);
assert.match(primarySelection, /border-color:\s*var\(--nexus-highlight-color/);
assert.match(primarySelection, /outline:\s*none\s*!important/);
assert.match(primarySelection, /box-shadow:\s*none\s*!important/);

const memberSelection = designSystemCss.slice(
  designSystemCss.indexOf("/* Group members inherit their configured edge"),
  designSystemCss.indexOf("/* Connected-corner geometry")
);
assert.match(memberSelection, /is-group-member:is\(\.is-selected,\.is-selection-highlight,\.is-group-inspecting\)/);
assert.match(memberSelection, /border-color:\s*var\(--nexus-highlight-color/);
assert.match(memberSelection, /outline:\s*none\s*!important/);
assert.match(memberSelection, /box-shadow:\s*none\s*!important/);


const contactMasks = css.slice(css.indexOf("/* Exact shared-edge masks"));
assert.match(contactMasks, /\.nexus-sheet \.nexus-canvas :is\(\.nexus-component,\.nexus-group-surface\)::after/);
assert.match(contactMasks, /background-image:\s*var\(--nexus-contact-mask-image/);
assert.match(contactMasks, /background-size:\s*var\(--nexus-contact-mask-size/);
assert.match(contactMasks, /pointer-events:\s*none/);

console.log("Canvas selection and contact-mask CSS contract passed.");
