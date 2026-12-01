import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const template = await readFile(new URL("../templates/library/library.hbs", import.meta.url), "utf8");
const styles = await readFile(new URL("../styles/nexus-universal-library.css", import.meta.url), "utf8");
const app = await readFile(new URL("../scripts/library/library-application.js", import.meta.url), "utf8");
const marker = "/* 1.0.0.173 — explicit outer shell";
const start = styles.lastIndexOf(marker);
assert.ok(start >= 0, "The final Library layout contract must exist");
const finalLayout = styles.slice(start);

const rule = selector => {
  const index = finalLayout.indexOf(selector);
  assert.ok(index >= 0, "Missing final layout selector: " + selector);
  const open = finalLayout.indexOf("{", index);
  const close = finalLayout.indexOf("}", open);
  assert.ok(open > index && close > open, "Malformed final layout rule: " + selector);
  return finalLayout.slice(open + 1, close);
};

test("shell root, tabs and body have explicit placement in the authoritative stylesheet", () => {
  const shell = rule(".nexus-library-panel {");
  assert.match(shell, /grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  assert.match(shell, /grid-template-rows:\s*auto auto auto auto minmax\(0,\s*1fr\)/);
  assert.match(rule(".nexus-library-standalone > .nexus-library-tabs {"), /display:\s*flex\s*!important/);
  assert.match(rule(".nexus-library-standalone > .nexus-library-tabs {"), /grid-row:\s*1/);
  assert.match(rule(".nexus-library-navigation-bar {"), /grid-row:\s*2/);
  assert.match(rule(".nexus-library-commandbar {"), /grid-row:\s*3/);
  assert.match(rule(".nexus-library-filter-wrap {"), /grid-row:\s*4/);
  const body = rule(".nexus-library-body {");
  assert.match(body, /grid-row:\s*5/);
  assert.match(body, /grid-template-columns:\s*var\(--nexus-library-navigation-width,\s*200px\) 6px minmax\(0,\s*1fr\)/);
  assert.match(body, /grid-template-rows:\s*minmax\(0,\s*1fr\) auto/);
});

test("catalog/Inspector occupy inner row 1 and operation footer spans inner row 2", () => {
  const section = rule(".nexus-library-section-panel {");
  assert.match(section, /grid-column:\s*3/);
  assert.match(section, /grid-row:\s*1/);
  const footer = rule(".nexus-library-operation-footer {");
  assert.match(footer, /grid-column:\s*1\s*\/\s*-1/);
  assert.match(footer, /grid-row:\s*2/);
  assert.match(rule(".nexus-library-workspace {"), /grid-template-columns:\s*minmax\(0,\s*1fr\) 6px minmax\(180px,\s*var\(--nexus-library-inspector-width/);

  const bodyStart = template.indexOf('class="nexus-library-body');
  const sectionStart = template.indexOf('data-library-section-panel="collection"', bodyStart);
  const footerStart = template.indexOf("data-library-operation-footer", bodyStart);
  assert.ok(bodyStart >= 0 && sectionStart > bodyStart && footerStart > sectionStart,
    "Folder tree, section panel and footer must share the body grid");
});

test("tabs are not hidden or moved into Foundry's native draggable header", () => {
  assert.doesNotMatch(styles, /\.nexus-library-shell\s*>\s*\.nexus-library-tabs\s*\{\s*display:\s*none/);
  assert.doesNotMatch(app, /nativeHeader\.prepend\(tabStrip\)/);
  assert.match(app, /Keep browser-like tabs inside the Library's own layout/);
  assert.match(app, /item\.append\(label, detach, close\)/);
  assert.match(app, /_detachingLibraryTabs/);
  assert.match(app, /await newWindow\.detachWindow\(\)/);
});

test("cross-window resource transfers use a cross-context channel", () => {
  assert.match(app, /new globalThis\.BroadcastChannel\("nexus-library-sync-v1"\)/);
  assert.match(app, /publishLibraryTransfer\(\{ targetFolderId, count: entries\.length \}\)/);
  assert.match(app, /normalizeLibraryResourceDropPayload/);
});
