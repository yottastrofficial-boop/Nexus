import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const renderer = read("../scripts/sheets/canvas-group-rendering.js");
const interactions = read("../scripts/sheets/canvas-interactions.js");
const styles = read("../styles/nexus-v1.0.0.css");

assert.doesNotMatch(renderer, /nexus-group-resize-handle/,
  "the group renderer must not create resize controls");
assert.doesNotMatch(interactions, /group-resize|nexus-group-resize-handle|resizeGroupFrame/,
  "the Canvas controller must not offer group resize by pointer or keyboard");
assert.doesNotMatch(styles, /nexus-group-resize-handle/,
  "group resize handle styles must be absent");
assert.match(interactions, /type: "group-move"/,
  "group movement remains available independently of resizing");

console.log("NEXUS group surfaces without resize controls: OK");
