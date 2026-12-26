import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const panelWindow = read("../scripts/sheets/panel-window.js");
const libraryApplication = read("../scripts/library/library-application.js");
const styles = read("../styles/nexus-floating-panels.css");
const designSystem = read("../styles/nexus-design-system.css");
const designStudioTemplate = read("../templates/apps/design-studio.hbs");
const system = JSON.parse(read("../system.json"));
const manifest = JSON.parse(read("../manifest.json"));
const template = read("../templates/actors/actor-sheet.hbs");
const libraryTemplate = read("../templates/library/library.hbs");

assert.deepEqual(manifest.styles, system.styles.slice(0, manifest.styles.length),
  "O manifesto estável deve preservar, na mesma ordem, as camadas de estilo compartilhadas com o pacote em preparação.");
assert.ok(system.styles.length >= manifest.styles.length,
  "A build em preparação pode acrescentar camadas de estilo sem alterar o pacote estável.");
assert.ok(system.styles.indexOf("styles/nexus-design-system.css") < system.styles.indexOf("styles/nexus-floating-panels.css"),
  "The specialized floating-window shell must load after the Design System.");
const libraryStyleIndex = system.styles.indexOf("styles/nexus-library-final-overrides.css");
const actorSheetStyleIndex = system.styles.indexOf("styles/nexus-actor-sheet-quality.css");
const studioStyleIndex = system.styles.indexOf("styles/nexus-design-studio.css");
assert.ok(libraryStyleIndex >= 0 && actorSheetStyleIndex >= 0 && studioStyleIndex === system.styles.length - 1
  && libraryStyleIndex < actorSheetStyleIndex && actorSheetStyleIndex < studioStyleIndex,
  "The Library and actor-sheet layers retain their order; the isolated Studio stylesheet is appended last.");

const panelDefinitions = read("../scripts/sheets/sheet-editor-panels.js");
assert.match(sheet, /getSheetEditorPanelKeys\(\)/,
  "The actor sheet must consume the centralized menu registry.");
assert.match(sheet, /resolveSheetEditorPanelGeometry\(/,
  "Floating menu geometry must be resolved by the shared panel contract.");
assert.match(panelDefinitions, /width: 400, height: 600/,
  "The standard editor menu size must remain 400 × 600.");
assert.match(panelDefinitions, /key: "library"[\s\S]*?kind: "external"/,
  "The Library must remain outside the conventional medium-window sizing contract.");
assert.match(sheet, /getSheetEditorRailPanels\(\)\.map/,
  "The toolbar must be generated from the same menu registry as the panel windows.");
assert.match(sheet, /\$\{railButtons\}/,
  "The generated panel controls must be mounted into the floating toolbar.");
assert.match(panelWindow, /position = \{ \.\.\.\(defaults\.position \?\? \{\}\), width: 400, height: 600 \}/,
  "Floating editor panels must use the fixed 400 × 600 sizing contract.");
assert.match(panelWindow, /clonePanelWindowOptions\(ApplicationV2\.DEFAULT_OPTIONS/,
  "ApplicationV2 defaults must be copied into fresh mutable objects before nested panel options are merged.");
assert.match(panelWindow, /for \(const key in input\)/,
  "The panel options clone must flatten inherited enumerable settings into mutable plain objects.");
assert.doesNotMatch(panelWindow, /foundry\.utils\.deepClone/,
  "The panel window must not rely on deepClone preserving writable descriptors.");
assert.match(panelWindow, /const defaults = clonePanelWindowOptions\(ApplicationV2\.DEFAULT_OPTIONS \?\? \{\}\)/,
  "Panel window defaults must be rebuilt as mutable objects before sizing options are assigned.");
assert.match(panelWindow, /_initializeApplicationOptions\(options = \{\}\)[\s\S]*?super\._initializeApplicationOptions\(options\)[\s\S]*?clonePanelWindowOptions\(initialized\)/,
  "The fully merged ApplicationV2 options must be cloned before internal position normalization mutates them.");
assert.match(panelWindow, /defaults\.position = \{ \.\.\.\(defaults\.position \?\? \{\}\), width: 400, height: 600 \}/,
  "The fixed window dimensions must be assigned only after cloning the frozen defaults.");
assert.doesNotMatch(panelWindow, /mergeObject\(ApplicationV2\.DEFAULT_OPTIONS/,
  "The panel window must not pass the frozen ApplicationV2 defaults directly to mergeObject.");
assert.match(panelWindow, /resizable:\s*false/,
  "Floating editor panels must remain on the stable fixed-size contract.");
assert.doesNotMatch(panelWindow, /\bminWidth\s*:|\bminHeight\s*:/,
  "Floating editor options must not add internal minimum dimensions.");
assert.match(panelWindow, /content\?\.ownerDocument\?\.defaultView \?\? globalThis\.window/,
  "Floating panels must bind keyboard handlers to the owning Foundry window.");
assert.match(panelWindow, /this\._escapeWindow\.removeEventListener/,
  "Floating panel keyboard handlers must be removed from the same window where they were registered.");
assert.match(libraryApplication, /position: \{ width: 900, height: 600 \}/,
  "The standalone Library must retain its 900 × 600 workspace dimensions.");
assert.match(libraryApplication, /resizable:\s*false/);

const menuKeys = ["settings", "style", "component", "behavior", "aliases", "layers"];
for (const key of menuKeys) {
  assert.match(template, new RegExp(`data-tool-panel="${key}"[^>]*data-menu-size="medium"`),
    `The ${key} menu must declare the common medium-menu contract.`);
}
assert.equal((template.match(/data-menu-size="medium"/g) ?? []).length, menuKeys.length,
  "Every non-Library editor menu must use the same declared size class.");

assert.match(styles, /\.nexus-panel-window[\s\S]*?box-sizing:\s*border-box/);
assert.match(styles, /@media \(max-width:\s*420px\)[\s\S]*?grid-template-columns:\s*minmax\(0, 1fr\)/,
  "Dense editor grids must collapse to one column on narrow windows.");
assert.match(styles, /\.nexus-menu-panel[\s\S]*?display:\s*flex/,
  "All medium menus must use the shared presentation foundation.");
assert.match(styles, /\.nexus-native-panel-content[\s\S]*?overflow-x:\s*hidden/);
assert.match(styles, /\.nexus-native-panel-content[\s\S]*?overflow-y:\s*auto/);
assert.match(template, /data-layer-search/,
  "The Organization panel must provide a dedicated hierarchy search control.");
assert.match(styles, /\.nexus-layer-search[\s\S]*?border-radius:\s*7px/,
  "The hierarchy search must use the shared compact panel control treatment.");
assert.match(styles, /\.nexus-layer-folder\[hidden\][\s\S]*?display:\s*none\s*!important/,
  "Filtered hierarchy rows must remain hidden even when layer row styles are active.");
assert.match(styles, /\.nexus-menu-panel[\s\S]*?focus-visible/,
  "The shared menu presentation must retain keyboard focus visibility.");

assert.match(styles, /\.nexus-library-application[\s\S]*?width:\s*900px\s*!important/,
  "The Library must remain a large window, independent of the medium menu system.");
assert.match(styles, /\.nexus-library-application[\s\S]*?min-width:\s*0\s*!important/);
assert.match(styles, /\.nexus-library-section-tabs[\s\S]*?flex-direction:\s*row/);
assert.match(styles, /\.nexus-library-workspace[\s\S]*?grid-template-columns:\s*minmax\(0, 1fr\)\s*!important/);
assert.match(styles, /\.nexus-library-details[\s\S]*?overflow:\s*auto/);
assert.match(styles, /\.nexus-library-sidebar-resizer[\s\S]*?display:\s*none\s*!important/);

assert.match(template, /data-tool-panel="style"/);
assert.match(template, /<h4>Tipografia<\/h4>/,
  "The typography subsection heading must remain present in the Appearance panel.");
assert.match(libraryTemplate, /data-library-search/,
  "The Library's actual resource search must remain available.");
assert.doesNotMatch(template + libraryTemplate, /Adicionar elemento à ficha|Buscar componentes/i,
  "Prototype-only component-picker copy must not be introduced into production menus.");

console.log("NEXUS unified floating menu design contract: OK");

assert.ok(styles.includes("html.nexus-design-system .nexus-library-application .nexus-library-tabs {"),
  "Standalone Library workspace tabs must keep their existing tab treatment.");
assert.ok(styles.includes('.nexus-library-application .nexus-library-tabs .nexus-library-tab:has(.nexus-library-tab-select[aria-selected="true"])'),
  "The active standalone Library tab must retain its selected-state treatment.");
assert.ok(styles.includes(".nexus-library-tab-close") && styles.includes(":focus-visible"),
  "Standalone Library tab controls must retain a visible keyboard-focus indicator.");

assert.match(designSystem, /NEXUS Shared Menu UI/,
  "Every editor surface must inherit the documented shared visual foundation.");
assert.ok(designSystem.includes(".nexus-panel-window .nexus-menu-panel") && designSystem.includes(".nexus-library-application") && designSystem.includes(".nexus-design-studio"),
  "The shared menu system must cover sheet panels, Library and Design Studio.");
assert.match(designStudioTemplate, /nexus-design-studio-shell nexus-design-studio/,
  "The Design Studio must opt into the shared menu design system.");
assert.match(libraryTemplate, /nexus-library-standalone nexus-ui-surface/,
  "The standalone Library must expose the shared surface hook.");

assert.ok(styles.includes(".nexus-interaction-flowbar") && styles.includes("var(--nexus-panel-border"),
  "The behavior builder must use the floating-panel layer and shared semantic tokens.");
assert.ok(styles.includes(".nexus-interaction-flow-content"),
  "Flow cards must remain owned by the floating-panel presentation layer.");
assert.ok(designSystem.includes(":not([aria-label]):not(:has(> i:only-child))"),
  "Shared button sizing must not distort accessible icon-only controls.");



