import assert from "node:assert/strict";
import { isTargetInsideSheetFloatingUI } from "../scripts/sheets/sheet-layout-navigation-context.js";
const target = {};
const outside = {};
const sheet = { id: "actor-sheet-test" };
globalThis.document = {
  querySelector: selector => selector.includes("actor-sheet-test")
    ? { contains: node => node === target }
    : null
};
assert.equal(isTargetInsideSheetFloatingUI(sheet, target), true);
assert.equal(isTargetInsideSheetFloatingUI(sheet, outside), false);
assert.equal(isTargetInsideSheetFloatingUI(sheet, null), false);
console.log("Sheet page-navigation context tests passed");
