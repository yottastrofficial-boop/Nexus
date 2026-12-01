import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const template = await readFile(new URL("../templates/library/library.hbs", import.meta.url), "utf8");
const styles = await readFile(new URL("../styles/nexus-design-system.css", import.meta.url), "utf8");
const app = await readFile(new URL("../scripts/library/library-application.js", import.meta.url), "utf8");

test("Biblioteca usa layout explícito para tabs, navegação, commandbar e corpo", () => {
  assert.match(styles, /\.nexus-library-panel\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)[\s\S]*?grid-template-rows:\s*auto auto auto auto minmax\(0,\s*1fr\)/);
  assert.match(styles, /\.nexus-library-tabs\s*\{[\s\S]*?grid-row:\s*1/);
  assert.match(styles, /\.nexus-library-navigation-bar\s*\{\s*grid-row:\s*2/);
  assert.match(styles, /\.nexus-library-commandbar\s*\{\s*grid-row:\s*3/);
  assert.match(styles, /\.nexus-library-filter-wrap\s*\{\s*grid-row:\s*4/);
  assert.match(styles, /\.nexus-library-body\s*\{[\s\S]*?grid-row:\s*5[\s\S]*?grid-template-columns:\s*minmax\(150px,\s*var\(--nexus-library-navigation-width,\s*200px\)\) 6px minmax\(0,\s*1fr\)/);
});

test("rodapé é irmão do painel principal e atravessa as três áreas", () => {
  const sectionStart = template.indexOf('data-library-section-panel="collection"');
  const sectionEnd = template.indexOf("</section>", template.indexOf("data-library-generic-details", sectionStart));
  const footerIndex = template.indexOf("data-library-operation-footer");
  assert.ok(sectionStart >= 0 && sectionEnd > sectionStart && footerIndex > sectionEnd,
    "operation footer must be a sibling after the main section panel inside body");
  assert.match(styles, /\.nexus-library-operation-footer\s*\{[\s\S]*?grid-column:\s*1\s*\/\s*-1[\s\S]*?grid-row:\s*2/);
  assert.match(styles, /\.nexus-library-operation-actions\s*\{[\s\S]*?flex-direction:\s*column/);
  assert.match(styles, /\.nexus-library-workspace\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\) 6px minmax\(180px,\s*var\(--nexus-library-inspector-width/);
  assert.match(styles, /\.nexus-library-main\s*\{\s*grid-column:\s*1/);
  assert.match(styles, /\.nexus-library-inspector-resizer\s*\{\s*grid-column:\s*2/);
  assert.match(styles, /\.nexus-library-details\s*\{\s*grid-column:\s*3/);
});

test("tabs não são montadas na alça de arraste nativa do Foundry", () => {
  assert.doesNotMatch(app, /nativeHeader\.prepend\(tabStrip\)/);
  assert.match(app, /Keep browser-like tabs inside the Library's own layout/);
  assert.match(app, /item\.append\(label, detach, close\)/);
  assert.match(app, /_detachingLibraryTabs/);
  assert.match(app, /await newWindow\.detachWindow\(\)/,
    "A new ApplicationV2 must be detached to create a separate browser window; render(force) alone stays in the current Foundry document.");
});

test("transferências entre janelas usam sincronização entre contextos", () => {
  assert.match(app, /new globalThis\.BroadcastChannel\("nexus-library-sync-v1"\)/);
  assert.match(app, /publishLibraryTransfer\(\{ targetFolderId, count: entries\.length \}\)/);
  assert.match(app, /normalizeLibraryResourceDropPayload/);
});
