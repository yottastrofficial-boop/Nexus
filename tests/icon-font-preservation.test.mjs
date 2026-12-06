import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const legacy = readFileSync(new URL("../styles/nexus-v1.0.0.css", import.meta.url), "utf8");
const design = readFileSync(new URL("../styles/nexus-design-system.css", import.meta.url), "utf8");
const faExclusion = ':not([class*="fa-"]):not([class~="fa"]):not([class~="fas"]):not([class~="far"]):not([class~="fab"]):not([class~="fal"]):not([class~="fad"])';

assert.ok(legacy.includes(`.nexus-component .nexus-resource-actions button${faExclusion}`),
  "Resource controls must preserve directly assigned Font Awesome classes.");
assert.ok(legacy.includes(`:is(strong,b,small,span,label,input,textarea,button)${faExclusion}`),
  "Component content typography must exclude icon spans and icon buttons.");
assert.ok(design.includes(`:is(button, input, select, textarea)${faExclusion}`),
  "Native controls must preserve directly assigned Font Awesome classes.");
assert.ok(design.includes(`:is(button, input, select, textarea)${faExclusion}`),
  "Global profile typography must attach icon exclusions to the control itself.");
assert.ok(design.includes(`:is(#hotbar, #navigation) :is(button, input, select, textarea)${faExclusion}`),
  "Hotbar and navigation typography must not override native icon controls.");
assert.doesNotMatch(legacy,
  /\.nexus-component-content :is\(strong,b,small,span,label,input,textarea,button\)\s*\{[^}]*font-family\s*:\s*inherit/,
  "A broad component-content font rule must not reach Font Awesome elements.");
assert.doesNotMatch(legacy,
  /html\.nexus-design-system :is\([^{}]*\) :is\(button, input, select, textarea\)\s*\{[^}]*font-family\s*:\s*inherit/,
  "A broad ApplicationV2 font rule must not reach Font Awesome controls.");

assert.ok(design.includes('body :not(#sidebar):not(#sidebar *):not(i):not(svg):not(code):not(pre):not([class*="fa-"])'),
  "All icon exclusions must be compound conditions on the same target element; descendant combinators would leak the custom font onto icons.");
assert.doesNotMatch(design,
  /body\s+:not\(#sidebar\):not\(#sidebar \*\)\s+:not\(i\):not\(svg\)/,
  "Profile font exclusions must not be split into descendant selectors.");

console.log("NEXUS Font Awesome preservation audit: OK");
