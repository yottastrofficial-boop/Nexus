import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const finalLibraryCss = read("../styles/nexus-library-final-overrides.css");
const universalLibraryCss = read("../styles/nexus-universal-library.css");
const template = read("../templates/library/library.hbs");
const app = read("../scripts/library/library-application.js");
const contextMenu = read("../scripts/core/context-menu.js");

const marker = "NEXUS 1.0.0.259 — authoritative Explorer layout and menu surfaces.";
assert.ok(finalLibraryCss.includes(marker), "The authoritative 1.0.0.259 layout block must belong to the final Library layer.");
const final = finalLibraryCss;

const cascadeSafeSelectors = [
  "html.nexus-design-system .nexus-library-application .nexus-library-panel",
  "html.nexus-design-system .nexus-library-application .nexus-library-body",
  "html.nexus-design-system .nexus-library-application .nexus-library-section-tabs",
  "html.nexus-design-system .nexus-library-application .nexus-library-sidebar-resizer",
  "html.nexus-design-system .nexus-library-application .nexus-library-section-panel",
  "html.nexus-design-system .nexus-library-application .nexus-library-workspace",
  "html.nexus-design-system .nexus-library-application .nexus-library-main",
  "html.nexus-design-system .nexus-library-application .nexus-library-inspector-resizer",
  "html.nexus-design-system .nexus-library-application .nexus-library-details"
];
for (const selector of cascadeSafeSelectors) {
  assert.ok(final.includes(selector), `The final layout must use the legacy cascade specificity: ${selector}`);
}

assert.match(final, /grid-template-columns:\s*var\(--nexus-library-navigation-width, 200px\) 6px minmax\(0, 1fr\)/);
assert.match(final, /grid-template-columns:\s*minmax\(0, 1fr\) 6px var\(--nexus-library-inspector-width, 200px\)/);
{
  const { normalizeLibraryPanelSizes, LIBRARY_PANEL_LIMITS } = await import("../scripts/library/library-resizers.js");
  assert.match(app, /normalizeLibraryPanelSizes\(this\._libraryPanelSizes\)/, "A janela deve normalizar os tamanhos preservados dos painéis.");
  assert.deepEqual(normalizeLibraryPanelSizes(undefined), { navigation: 200, inspector: 200 });
  assert.deepEqual(normalizeLibraryPanelSizes({ navigation: 9999, inspector: 9999 }), { navigation: 360, inspector: 460 });
  assert.deepEqual(normalizeLibraryPanelSizes({ navigation: 1, inspector: 1 }), { navigation: 200, inspector: 200 });
  assert.deepEqual([LIBRARY_PANEL_LIMITS.navigation.min, LIBRARY_PANEL_LIMITS.navigation.max, LIBRARY_PANEL_LIMITS.inspector.min, LIBRARY_PANEL_LIMITS.inspector.max], [200, 360, 200, 460]);
}
assert.match(final, /flex-wrap:\s*nowrap\s*!important/);
assert.match(final, /:is\(\.nexus-library-new-menu:not\(\[hidden\]\), \.nexus-library-actions-popover\)\s*\{[\s\S]*?z-index:\s*10000\s*!important/);
assert.match(universalLibraryCss, /\.nexus-universal-context-menu button:focus-visible/);
assert.match(final, /:is\(\.nexus-library-new-menu, \.nexus-library-actions-popover\) button:focus-visible\s*\{[\s\S]*?outline:\s*2px solid/);

assert.match(template, /data-library-create-new-toggle/);
assert.match(template, /data-library-create-new-menu hidden/);
assert.match(template, /<details class="nexus-library-actions-menu">/);
assert.match(template, /data-op-selected-path/);
assert.match(template, /data-op-type/);
assert.match(finalLibraryCss, /--nexus-library-inspector-width:\s*200px/);
assert.match(finalLibraryCss, /grid-template-rows:\s*auto auto auto auto minmax\(0, 1fr\) auto/);
assert.match(finalLibraryCss, /\.nexus-library-operation-footer\s*\{[\s\S]*?grid-row:\s*6/);
assert.match(app, /createToggle\?\.addEventListener\("click"/);
assert.match(app, /actionsMenu\.addEventListener\("keydown"/);

// Menus must be clamped by their actual rendered dimensions, not an assumed height.
assert.match(contextMenu, /const menuRect = menu\.getBoundingClientRect\(\)/);
assert.match(contextMenu, /const maxTop = Math\.max\(padding, viewportHeight - menuHeight - padding\)/);
assert.match(contextMenu, /submenu\.style\.position = "fixed"/);
assert.match(contextMenu, /const opensLeft = anchor\.right \+ rect\.width > viewportWidth - 8/);


assert.doesNotMatch(final, /nexus-library-section-tabs,\s*html\.nexus-design-system[^{}]*nexus-library-sidebar-resizer\s*\{\s*display:\s*none/);
assert.match(final, /nexus-library-section-tabs\s*\{\s*display:\s*flex/);
assert.equal([...final.matchAll(/@media\s*\(max-width:\s*900px\)/g)].length, 1);

console.log("NEXUS Library cascade, proportions and menu contract: OK");
