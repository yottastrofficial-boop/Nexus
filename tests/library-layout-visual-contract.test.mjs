import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../styles/nexus-universal-library.css", import.meta.url), "utf8");
const authoritativeStart = css.lastIndexOf("/* NEXUS 1.0.0.259 — authoritative Explorer layout and menu surfaces.");
assert.notEqual(authoritativeStart, -1, "The final Library layout contract must be present.");
const authoritative = css.slice(authoritativeStart);

test("the final Library layout keeps navigation, browser, inspector and resize tracks explicit", () => {
  assert.match(authoritative, /\.nexus-library-body\s*\{[^}]*grid-template-columns:\s*minmax\(200px,[^;]*\)\s*6px\s*minmax\(0,\s*1fr\)/s);
  assert.match(authoritative, /\.nexus-library-workspace\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)\s*6px\s*minmax\(200px,[^;]*\)/s);
  assert.match(authoritative, /\.nexus-library-sidebar-resizer\s*\{[^}]*cursor:\s*col-resize/s);
  assert.match(authoritative, /\.nexus-library-inspector-resizer\s*\{[^}]*cursor:\s*col-resize/s);
  assert.match(authoritative, /\.nexus-library-details\s*\{[^}]*overflow:\s*auto/s);
});

test("Library creation menus preserve hidden state and keyboard focus visibility", () => {
  assert.match(authoritative, /\.nexus-library-new-menu\[hidden\]\s*\{\s*display:\s*none\s*!important/s);
  assert.match(authoritative, /\.nexus-library-new-menu button:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--nexus-focus-ring/s);
  assert.match(authoritative, /\.nexus-library-new-menu button:focus-visible\s*\{[^}]*outline-offset:\s*1px/s);
});

test("narrow Library windows retain a usable inspector and switch resize orientation", () => {
  const mobile = authoritative.slice(authoritative.lastIndexOf("@media (max-width: 760px)"));
  assert.match(mobile, /\.nexus-library-section-tabs,[\s\S]*?\.nexus-library-sidebar-resizer\s*\{\s*display:\s*none/s);
  assert.match(mobile, /\.nexus-library-workspace\s*\{[^}]*grid-template-rows:\s*minmax\(180px,\s*1fr\)\s*6px\s*minmax\(150px,\s*\.7fr\)/s);
  assert.match(mobile, /\.nexus-library-inspector-resizer\s*\{[^}]*cursor:\s*row-resize/s);
  assert.match(mobile, /\.nexus-library-details\s*\{[^}]*max-height:\s*340px/s);
});
