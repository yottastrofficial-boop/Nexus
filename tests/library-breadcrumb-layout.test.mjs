import assert from "node:assert/strict";
import { getVisibleBreadcrumbIndices } from "../scripts/library/library-breadcrumb-layout.js";

const widths = [80, 90, 70, 60];
assert.deepEqual(getVisibleBreadcrumbIndices(widths, 400), [0, 1, 2, 3],
  "A path that fits must remain fully visible.");
assert.deepEqual(getVisibleBreadcrumbIndices(widths, 220), [0, 3],
  "A narrow path must preserve its root and current location.");
assert.deepEqual(getVisibleBreadcrumbIndices(widths, 260), [0, 2, 3],
  "Additional width must reveal the nearest parent before older ancestors.");
assert.deepEqual(getVisibleBreadcrumbIndices([80, 90], 40), [0, 1],
  "A short path must not be collapsed into an ellipsis.");
assert.deepEqual(getVisibleBreadcrumbIndices([], 200), []);

console.log("NEXUS adaptive breadcrumb layout: OK");
