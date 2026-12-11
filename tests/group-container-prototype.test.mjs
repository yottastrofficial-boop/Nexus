import assert from "node:assert/strict";
import { resolveCanvasGroupRoot } from "../scripts/sheets/canvas-group-container-prototype.js";
import { readFile } from "node:fs/promises";

const formChild = { nodeType: 1, tagName: "BUTTON" };
const form = { nodeType: 1, tagName: "FORM", 0: formChild, querySelector() {} };
assert.equal(resolveCanvasGroupRoot(form), form,
  "An HTMLFormElement must be resolved as the root before reading its indexed first child");

const root = { nodeType: 1, tagName: "SECTION" };
assert.equal(resolveCanvasGroupRoot({ 0: root, length: 1 }), root,
  "A jQuery-like collection should resolve to its first HTMLElement");
assert.equal(resolveCanvasGroupRoot(root), root,
  "A direct HTMLElement should remain unchanged");
assert.equal(resolveCanvasGroupRoot(null), null);

const css = await readFile(new URL("../styles/nexus-v1.0.0.css", import.meta.url), "utf8");
assert.match(css, /\.nexus-group-dom-layer\s*\{[^}]*pointer-events:none/i,
  "The experimental wrapper must remain transparent to hit-testing");
assert.match(css, /\.nexus-group-dom-layer\s*>\s*\.nexus-component,\s*\.nexus-group-dom-layer\s*>\s*\.nexus-group-surface\s*\{[^}]*pointer-events:auto\s*!important/i,
  "Interactive components and group surfaces must explicitly restore pointer events inside the transparent wrapper");

console.log("Canvas group container prototype root and hit-testing regressions passed.");
