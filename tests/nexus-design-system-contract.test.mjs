import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const manifest = JSON.parse(read("../system.json"));
const designSystem = read("../styles/nexus-design-system.css");
const legacyStyles = read("../styles/nexus-v1.0.0.css");
const universalStyles = read("../styles/nexus-universal-library.css");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const libraryTemplate = read("../templates/library/library.hbs");
const libraryApplication = read("../scripts/library/library-application.js");

assert.equal(manifest.styles.at(-1), "styles/nexus-design-system.css");
assert.ok(!manifest.styles.includes("styles/nexus-floating-panels.css"));
assert.doesNotMatch(sheet, /NexusPanelWindow|_mountFloatingUI|data-nexus-floating-for|nexus-floating-tabs|nexus-panel-window/);
assert.doesNotMatch(legacyStyles, /nexus-floating|nexus-panel-window|nexus-tool-panel|nexus-layout-tabs/);
assert.doesNotMatch(designSystem, /nexus-floating|nexus-panel-window|nexus-tool-panel|nexus-layout-tabs/);
assert.doesNotMatch(universalStyles, /nexus-panel-window|nexus-tool-panel|nexus-layout-tabs/);

assert.doesNotMatch(designSystem, /backdrop-filter:\s*blur/i);
assert.match(designSystem, /text-shadow:\s*none\s*!important/);
assert.match(designSystem, /#sidebar-tabs menu > li > button\[role="tab"\]/);
assert.doesNotMatch(designSystem, /#sidebar-tabs > \.sidebar-tab/);
assert.doesNotMatch(designSystem, /#sidebar\s*\{[^}]*display:\s*flex/s);
assert.match(designSystem, /grid-template-columns: minmax\(0, 1fr\) !important/);
assert.match(designSystem, /\.application\.nexus-themed-application/);
assert.doesNotMatch(designSystem, /html\.nexus-design-system\s+:is\(\.application,\s*\.window-app\)/);
assert.match(legacyStyles, /\.nexus-sheet-resource-values,[\s\S]*?font-family:var\(--nexus-font-data/);
assert.match(sheet, /normalizeNexusComponentDimension/);

assert.match(libraryTemplate, /data-library-toggle-filters/);
assert.match(libraryTemplate, /data-library-filter-panel hidden/);
assert.match(libraryTemplate, /fa-magnifying-glass/);
assert.match(libraryApplication, /moveLibraryFolder/);
assert.match(libraryApplication, /parentId:\s*folderId/);

const groupSelectionRules = [...legacyStyles.matchAll(/[^{}]*\.nexus-group-surface\.is-selected[^{}]*\{[^{}]*\}/g)].map(match => match[0]);
assert.ok(groupSelectionRules.length >= 5, "Group selection must remain explicitly styled across supported sheet states.");
for (const rule of groupSelectionRules) {
  for (const declaration of rule.match(/outline(?:-color)?\s*:[^;]+;/gi) ?? []) {
    if (/outline:\s*none/i.test(declaration)) {
      assert.match(rule, /border-color:\s*var\(--nexus-highlight-color/i,
        "A border-only selected group surface must retain the highlight on its border.");
    } else {
      assert.match(declaration, /var\(--nexus-highlight-color/i);
    }
  }
}

console.log("NEXUS global design system contract: OK");
