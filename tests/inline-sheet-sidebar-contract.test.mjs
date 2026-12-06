import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const sheet = read("../scripts/sheets/actor-sheet-v1.0.0.js");
const inspectorRenderer = read("../scripts/sheets/sheet-inspector-renderer.js");
const listeners = read("../scripts/sheets/actor-sheet-listeners.js");
const canvas = read("../scripts/sheets/canvas-interactions.js");
const template = read("../templates/actors/actor-sheet.hbs");
const designSystem = read("../styles/nexus-design-system.css");
const legacyStyles = read("../styles/nexus-v1.0.0.css");
const universalStyles = read("../styles/nexus-universal-library.css");
const floatingPanelStyles = read("../styles/nexus-floating-panels.css");

test("editor panels remain independent behind the rebuilt horizontal Workspace toolbar", () => {
  assert.match(sheet, /_mountFloatingUI/);
  assert.match(sheet, /new NexusPanelWindow/);
  assert.match(sheet, /_nexusFloatingCleanup\?\.\(\{ preserveWindows: false \}\)/);
  assert.match(sheet, /this\._setSelection\?\.\(\$\(this\.element\), \[\]\)/);
  assert.match(sheet, /data-nexus-floating-for/);
  assert.match(sheet, /const requestPanel = async key =>/);
  assert.match(sheet, /this\._openFloatingPanel = requestPanel/);
  assert.doesNotMatch(sheet, /data-floating-panel|SHEET_TOOL_RAIL_MARKUP|nexus-floating-left/);
  assert.match(sheet, /SHEET_TOOL_NAVIGATION/);
  assert.match(sheet, /class="nexus-floating-tools"/);
  assert.match(sheet, /data-sheet-tool-panel/);
  assert.match(sheet, /data-sheet-tool-library/);
  assert.match(sheet, /tools\.hidden = !appearance/);
  assert.match(sheet, /tools\.querySelectorAll\("\[data-floating-tool\]"\)/);
  assert.match(listeners, /sheet\._mountFloatingUI\(html\)/);
  assert.doesNotMatch(listeners, /_openInlineEditorPanel/);
  assert.doesNotMatch(canvas, /data-nexus-floating-for|data-floating-panel|nexus-floating/);
  for (const panel of ["settings", "style", "component", "layers", "aliases", "behavior"]) {
    assert.match(template, new RegExp(`data-tool-panel="${panel}"`));
  }
  assert.match(template, /class="nexus-panel-source" hidden aria-hidden="true"/);
  assert.match(template, /is-inherited-hidden[\s\S]*?is-inherited-locked[\s\S]*?ocultação herdada[\s\S]*?bloqueio herdado/,
    "Layer rows must distinguish inherited visibility and lock states from local toggles.");
  assert.match(template, /class="nexus-layer-row[\s\S]*?layer\.selected[\s\S]*?aria-expanded=/,
    "Layer selection and group disclosure state must survive template re-renders.");
  assert.match(listeners, /getSheetLayerCollapseState\(sheet\._groupHierarchy\?\.rows \?\? \[\], sheet\._collapsedLayerGroups\)[\s\S]*?folder\.hidden = state\.hiddenByAncestor/,
    "Group collapse must update the flattened tree in place from all nested collapse states.");
  assert.match(listeners, /getSheetLayerGroupParentId\(group, hierarchy\)/,
    "The destination tree must follow the normalized hierarchy, including repaired orphan groups.");
  assert.match(sheet, /resolveSheetLayerMoveSelection\(\{[\s\S]*?movingGroupIds: movingGroups\.map\(group => group\.id\)[\s\S]*?movingComponentIds: movingComponents[\s\S]*?hierarchy: next/,
    "Moving a group must keep its descendants selected after the parent change.");
  assert.match(sheet, /reorderSheetLayerComponents\(layout\.components, ids, direction\)/,
    "Stacking commands must use the tested stable ordering operation.");
  assert.match(sheet, /expandSheetLayerSelectionToOwningGroups\(requestedIds, hierarchy\)/,
    "Layer ordering must expand the selected members through their immediate owning groups.");
  assert.match(sheet, /selectedIds: this\._selectedIds,[\s\S]*?selectedGroupId: this\._selectedGroupId,[\s\S]*?componentDefinitions: COMPONENTS/,
    "The layer view model must receive the canonical selection state on every render.");
  assert.doesNotMatch(template, /nexus-sidebar-left|nexus-sidebar-right/);
  assert.match(template, /class="nexus-appearance-drawer"/);
  assert.doesNotMatch(template, /nexus-appearance-rail|data-appearance-panel/);
  assert.doesNotMatch(template, /class="nexus-sidebar nexus-sidebar-right"/,
    "Layout buttons must remain outside the old sheet sidebar.");
  assert.match(template, /class="nexus-layout-tabs-source" hidden/);
  assert.match(sheet, /class="nexus-floating-right"/);
  assert.doesNotMatch(sheet, /_appearanceRailOffsets|syncRailFocus|positionRails|\.nexus-sidebar-(?:left|right)/);
  assert.match(sheet, /root\.querySelector\("\.nexus-panel-source"\)\?\.remove\(\)/);
  assert.match(sheet, /const toolbarTop = clamp\(r\.top \+ 42/);
  assert.match(sheet, /class="nexus-floating-library"/);
  assert.match(sheet, /class="nexus-floating-tabs"/);
  assert.match(sheet, /data-floating-new-layout/);
  assert.match(sheet, /floatingTabs\?\.append\(tabs\)/);
  assert.match(legacyStyles, /\.nexus-floating-right\s*\{[\s\S]*?background:transparent !important; box-shadow:none !important;/);
  assert.match(legacyStyles, /\.nexus-floating-tools\s*\{[\s\S]*?flex-direction:row !important/);
  assert.match(legacyStyles, /nexus-floating-tool-label/);
  assert.match(legacyStyles, /nexus-has-workspace-toolbar \.nexus-canvas-scroll/);
  assert.match(legacyStyles, /\.nexus-floating-tool\.active/);
  const panelStyles = read("../styles/nexus-floating-panels.css");
  assert.match(panelStyles, /nexus-layer-folder > \.nexus-layer-entry \{ padding-left: 3px !important; \}/,
    "Layer depth must be represented once, not duplicated by nested row padding.");
  assert.match(panelStyles, /nexus-layer-row \{[\s\S]*?display: grid !important/,
    "Layer rows must use the canonical aligned grid despite legacy flex declarations.");
  assert.match(panelStyles, /nexus-layer-folder\.is-inherited-hidden/,
    "Inherited visibility must be visually distinct from a local hidden state.");
  assert.match(panelStyles, /nexus-layer-folder\.is-inherited-locked/,
    "Inherited locking must be visually distinct from a local lock state.");
  assert.doesNotMatch(designSystem, /nexus-floating/);
  assert.doesNotMatch(legacyStyles, /\.nexus-floating-left(?:-rail)?\b|\.nexus-appearance-rail\b|\[\s*data-(?:appearance|floating)-panel\b/,
    "The removed left navigation must not leave active stylesheet selectors behind.");
  assert.doesNotMatch(floatingPanelStyles, /\.nexus-floating-left(?:-rail)?\b/,
    "The panel stylesheet must not retain the removed tool rail.");
  assert.doesNotMatch(legacyStyles, /\.nexus-sidebar-(?:left|right)\b|\.nexus-nav-tools\b/);
  assert.doesNotMatch(designSystem, /\.nexus-sidebar-(?:left|right)\b/);
  assert.match(legacyStyles, /\.nexus-panel-window/);
  assert.doesNotMatch(legacyStyles, /v0\.5 — barras flutuantes externas/);
  assert.match(legacyStyles, /\.nexus-group-surface \{ min-width:0; min-height:0;/,
    "The legacy stylesheet must preserve the existing group-surface sizing contract.");
});

test("native Foundry chrome receives global typography without replacing icon fonts", () => {
  assert.match(designSystem, /body[\s\S]*:not\(#sidebar\):not\(#sidebar \*\)/);
  assert.match(designSystem, /html\.nexus-design-system:not\(\[data-nexus-theme="foundry"\]\) body \{ color: var\(--nexus-ui-text\); \}/);
  assert.match(designSystem, /data-nexus-theme="foundry"/);
  assert.match(designSystem, /--nexus-font-family/);
  assert.match(designSystem, /#chat-log, \.chat-log, \.chat-scroll/);
  assert.match(designSystem, /#chat-log \.message-content[\s\S]*?background: var\(--nexus-ui-surface-raised\)/);
  assert.doesNotMatch(designSystem, /fa-style-family|Font Awesome 6 Free|\.fa-solid[^{}]*font-family/i);
  assert.match(designSystem, /:not\(i\):not\(svg\):not\(code\):not\(pre\)[\s\S]*:not\(\[class\*="fa-"\]\)/);
  assert.match(designSystem, /#sidebar \.tab\.sidebar-tab\.nexus-themed-application\.active/);
  assert.doesNotMatch(universalStyles, /#sidebar \.tab\.sidebar-tab\.nexus-themed-application\.active/);
});

test("right rail remains a separate body portal with unchanged page controls", () => {
  assert.match(sheet, /document\.body\.appendChild\(portal\)/);
  assert.match(sheet, /floatingTabs\?\.append\(tabs\)/);
  assert.match(sheet, /data-floating-new-layout/);
  const canonicalRail = legacyStyles.slice(legacyStyles.indexOf("NEXUS 1.0.0.117 — rails independentes"));
  assert.match(canonicalRail, /\.nexus-floating-ui \.nexus-floating-right[\s\S]*?background:transparent !important; box-shadow:none !important; backdrop-filter:none !important;/);
  assert.match(canonicalRail, /\.nexus-floating-ui \.nexus-floating-tabs \.nexus-layout-tab[\s\S]*?height:34px !important/);
});

test("component inspector follows current selection and uses the floating ApplicationV2 panel", () => {
  assert.match(sheet, /normalizeSheetSelection\(ids, components\)/);
  assert.match(inspectorRenderer, /resolveSheetFocusTarget\(/);
  assert.match(inspectorRenderer, /sheet\._componentEditorTargetId = one\?\.id \?\? null/);
  assert.match(inspectorRenderer, /else delete field\.dataset\.componentTargetId/);
  assert.match(listeners, /const getInspectorComponentId = \(\) =>/);
  assert.match(sheet, /normalizeSheetSelection\(ids, components\)/);
  assert.doesNotMatch(listeners, /dataset\.componentTargetId \|\| sheet\._componentEditorTargetId \|\|/);
  assert.match(canvas, /sheet\._openFloatingPanel\?\.\("component"\)/);
  assert.doesNotMatch(canvas, /_openInlineEditorPanel/);
});

test("V14 native tab controls are styled without rebuilding the Foundry sidebar", () => {
  assert.match(designSystem, /#sidebar-tabs menu > li > button\[role="tab"\]/);
  assert.doesNotMatch(designSystem, /#sidebar-tabs > \.sidebar-tab/);
  assert.doesNotMatch(designSystem, /#sidebar\s*\{[^}]*display:\s*flex/s);
  assert.match(designSystem, /grid-template-columns: minmax\(0, 1fr\) !important/);
});

test("default actor sheet gives the configured Canvas a larger resizable viewport", () => {
  assert.match(sheet, /position: \{ width: 816, height: 874 \}/);
  assert.match(sheet, /window: \{ resizable: false \}/);
});


assert.match(sheet, /_nexusFloatingPortal\?\.querySelectorAll\("\[data-sheet-tool-panel\]"\)[\s\S]*?button\.classList\.remove\("active"\)/,
  "Closing the active ApplicationV2 panel must clear the matching floating tool state");


test("layer panel exposes each stacking operation only once", () => {
  const dynamicToolbar = listeners.match(/toolbar\.innerHTML = `([\s\S]*?)`;/)?.[1] ?? "";
  assert.match(dynamicToolbar, /data-layer-command="move"/,
    "Moving the selection to a group remains available in the contextual toolbar.");
  assert.doesNotMatch(dynamicToolbar, /data-layer-command="(?:raise|lower)"/,
    "Stacking controls must not be duplicated beside the four dedicated layer-order actions.");
  for (const action of ["layer-front", "layer-forward", "layer-backward", "layer-back"]) {
    assert.match(template, new RegExp(`data-action="${action}"`),
      `The dedicated layer-order action ${action} must remain available.`);
  }
  assert.match(template, /data-layer-visibility="\{\{layer\.kind\}\}:\{\{layer\.id\}\}"[^>]*aria-label="Alternar visibilidade de \{\{layer\.label\}\}[\s\S]*?"[^>]*aria-pressed="\{\{layer\.hidden\}\}"/);
  assert.match(template, /data-layer-lock="\{\{layer\.kind\}\}:\{\{layer\.id\}\}"[^>]*aria-label="Alternar bloqueio de \{\{layer\.label\}\}[\s\S]*?"[^>]*aria-pressed="\{\{layer\.locked\}\}"/);
});
