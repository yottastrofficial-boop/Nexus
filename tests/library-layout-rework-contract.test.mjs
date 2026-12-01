import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const template = await readFile(new URL("../templates/library/library.hbs", import.meta.url), "utf8");
const styles = await readFile(new URL("../styles/nexus-universal-library.css", import.meta.url), "utf8");
const app = await readFile(new URL("../scripts/library/library-application.js", import.meta.url), "utf8");
const finalLayoutStart = styles.lastIndexOf("/* 1.0.0.173 — explicit outer shell");
assert.ok(finalLayoutStart >= 0, "The final Library layout contract must be present in the universal stylesheet");
const finalLayout = styles.slice(finalLayoutStart);

test("a folha universal da Biblioteca define o shell em cinco linhas explícitas", () => {
  assert.match(styles, /\.nexus-library-panel\s*\{[\s\S]*?grid-template-rows:\s*auto auto auto auto minmax\(0,\s*1fr\)/);
  assert.match(styles, /\.nexus-library-tabs\s*\{[\s\S]*?grid-row:\s*1/);
  assert.match(styles, /\.nexus-library-navigation-bar\s*\{[\s\S]*?grid-row:\s*2/);
  assert.match(styles, /\.nexus-library-commandbar\s*\{[\s\S]*?grid-row:\s*3/);
  assert.match(styles, /\.nexus-library-filter-wrap\s*\{[\s\S]*?grid-row:\s*4/);
  assert.match(styles, /\.nexus-library-body\s*\{[\s\S]*?grid-row:\s*5[\s\S]*?grid-template-columns:\s*var\(--nexus-library-navigation-width,\s*200px\) 6px minmax\(0,\s*1fr\)/);
});

test("a estrutura interna mantém árvore e catálogo na primeira linha e footer na segunda", () => {
  const bodyStart = template.indexOf('class="nexus-library-body');
  const bodyEnd = template.indexOf("</div>", template.indexOf('data-library-operation-footer', bodyStart));
  const sectionStart = template.indexOf('data-library-section-panel="collection"', bodyStart);
  const footerStart = template.indexOf("data-library-operation-footer", bodyStart);
  assert.ok(bodyStart >= 0 && bodyEnd > footerStart && footerStart > sectionStart,
    "Tree, section panel and operation footer must be children of the body grid");
  assert.match(styles, /\.nexus-library-body\s*\{[\s\S]*?grid-template-rows:\s*minmax\(0,\s*1fr\) auto/);
  assert.match(styles, /\.nexus-library-section-panel\s*\{[\s\S]*?grid-column:\s*3[\s\S]*?grid-row:\s*1/);
  assert.match(styles, /\.nexus-library-operation-footer\s*\{[\s\S]*?grid-column:\s*1\s*\/\s*-1[\s\S]*?grid-row:\s*2/);
  assert.match(styles, /\.nexus-library-workspace\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\) 6px minmax\(180px,\s*var\(--nexus-library-inspector-width/);
});

test("abas ficam visíveis dentro da Biblioteca, fora do header nativo do Foundry", () => {
  assert.match(styles, /\.nexus-library-standalone\s*>\s*\.nexus-library-tabs\s*\{[\s\S]*?display:\s*flex\s*!important[\s\S]*?grid-row:\s*1/);
  assert.doesNotMatch(styles, /\.nexus-library-shell\s*>\s*\.nexus-library-tabs\s*\{\s*display:\s*none/);
  assert.doesNotMatch(app, /nativeHeader\.prepend\(tabStrip\)/);
  assert.match(app, /Keep browser-like tabs inside the Library's own layout/);
  assert.match(app, /item\.append\(label, detach, close\)/);
  assert.match(app, /_detachingLibraryTabs/);
  assert.match(app, /await newWindow\.detachWindow\(\)/);
});

test("transferências entre janelas usam sincronização entre contextos", () => {
  assert.match(app, /new globalThis\.BroadcastChannel\("nexus-library-sync-v1"\)/);
  assert.match(app, /publishLibraryTransfer\(\{ targetFolderId, count: entries\.length \}\)/);
  assert.match(app, /normalizeLibraryResourceDropPayload/);
});
