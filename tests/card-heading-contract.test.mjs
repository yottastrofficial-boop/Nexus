import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const css=await readFile(new URL("../styles/nexus-design-system.css",import.meta.url),"utf8");
const rule=css.match(/html\.nexus-design-system \.nexus-sheet \.nexus-canvas \.nexus-component-heading \{([^}]*)\}/)?.[1]??"";
assert.match(rule,/border-bottom:\s*0\s*!important/);
console.log("NEXUS card heading contract passed.");
