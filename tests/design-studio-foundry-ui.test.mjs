import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../", import.meta.url);
const css = readFileSync(new URL("styles/nexus-v1.0.0.css", root), "utf8");
const designCss = readFileSync(new URL("styles/nexus-design-system.css", root), "utf8");
const universalCss = readFileSync(new URL("styles/nexus-universal-library.css", root), "utf8");
const template = readFileSync(new URL("templates/apps/design-studio.hbs", root), "utf8");
const app = readFileSync(new URL("scripts/apps/design-studio.js", root), "utf8");
const bootstrap = readFileSync(new URL("scripts/nexus-v1.0.0.js", root), "utf8");

assert.doesNotMatch(css, /font-family:\s*["\x27]Font Awesome 6 (?:Free|Pro|Brands)["\x27]\s*!important/i);
assert.match(designCss, /Foundry owns icon font selection and glyph rendering/);
assert.match(designCss, /not\(\[class\*="fa-"\]\)/);
const globalFontRules = [...designCss.matchAll(/font-family:\s*var\(--nexus-font-family, system-ui, sans-serif\) !important/g)];
assert.equal(globalFontRules.length, 1);
const globalFontRuleStart = designCss.lastIndexOf('html.nexus-design-system:not([data-nexus-theme="foundry"]) body', globalFontRules[0].index);
const globalFontRule = designCss.slice(globalFontRuleStart, designCss.indexOf("}", globalFontRules[0].index) + 1);
assert.match(globalFontRule, /:not\(#sidebar\):not\(#sidebar \*\)/);
assert.doesNotMatch(universalCss, /#sidebar \.sidebar-tabs > \.item|#sidebar \.tab\.sidebar-tab/);
assert.doesNotMatch(css, /#sidebar \.sidebar-tabs > \.item(?=\s*\{)/);
assert.match(css, /\.sidebar-tab\.nexus-themed-directory/);
const nativeSidebarStart = css.indexOf("html.nexus-design-system #sidebar,");
const nativeSidebarEnd = css.indexOf("html.nexus-design-system #sidebar .sidebar-tab.directory", nativeSidebarStart);
const nativeSidebarStyle = css.slice(nativeSidebarStart, nativeSidebarEnd);
assert.ok(nativeSidebarStart >= 0 && nativeSidebarEnd > nativeSidebarStart);
assert.doesNotMatch(nativeSidebarStyle, /font-family\s*:/i);
assert.match(css, /\.directory-list \.directory-item/);
// O Estúdio usa três painéis: componentes, prévia/edição e tipos de personalização.
const menuCss = readFileSync(new URL("styles/nexus-floating-panels.css", root), "utf8");
const studioCss = readFileSync(new URL("styles/nexus-actor-sheet-quality.css", root), "utf8");
const studioLoader = studioCss;
const systemManifest = JSON.parse(readFileSync(new URL("system.json", root), "utf8"));
assert.doesNotMatch(studioLoader, /^@import\s/i);
assert.equal(systemManifest.styles.at(-1), "styles/nexus-actor-sheet-quality.css",
  "The scoped Studio layer must not require a new stylesheet entry or reorder the stable manifest.");
// O painel direito contém a navegação e os controles da categoria selecionada.
assert.match(studioCss, /grid-template-columns:\s*minmax\(168px,\s*190px\)\s+minmax\(320px,\s*1fr\)\s+minmax\(250px,\s*310px\)/);
assert.match(studioCss, /nexus-design-customization-body \{[\s\S]*overflow: auto/);
assert.match(template, /<main class="nexus-design-studio-editor"[\s\S]*nexus-design-live-preview[\s\S]*nexus-design-system-component-controls[\s\S]*<\/main>/);
assert.match(template, /<aside class="nexus-design-studio-customizations"[\s\S]*data-design-customization="palette"[\s\S]*data-design-section-panel="palette"[\s\S]*<\/aside>/);
const customizationAside = template.slice(template.indexOf('<aside class="nexus-design-studio-customizations"'), template.indexOf("</aside>", template.indexOf('<aside class="nexus-design-studio-customizations"')));
assert.match(customizationAside, /data-design-section-panel|data-design-preset/);
assert.match(template, /data-design-customization="preferences"/);
assert.match(template, /nexus-design-live-preview/);
assert.doesNotMatch(template, /nexus-design-studio-preview/);
assert.match(template, /data-design-setting="designAllowPlayerOverrides"/);
assert.match(template, /data-design-setting="designUserMode"/);
assert.match(template, /data-design-customization="preferences"/);
assert.match(app, /data-design-setting/);
assert.match(template, /data-design-component-item=/);
assert.match(template, /data-design-system-component-option=/);
assert.match(template, /data-design-system-component-css=/);
assert.match(template, /nexus-design-component-preview/);
assert.doesNotMatch(app, /minWidth: 360|minHeight: 420/);
assert.ok(app.includes("position: { width: 1200, height: 760 }"), "o Estúdio tem geometria própria");
assert.ok(app.includes("getDesignStudioInitialSize()"), "o tamanho inicial é limitado à tela");
assert.ok(app.includes("const defaultOptions = {"));
assert.ok(app.includes("static get DEFAULT_OPTIONS()"));
assert.ok(app.includes("return clone(defaultOptions);"));
assert.ok(app.includes("constructor(_submenuOptions = {})"));
assert.ok(app.includes("super({ position: getDesignStudioInitialSize() });") && !/super\([^)]*_submenuOptions/.test(app),
  "The Settings submenu's frozen options must not be forwarded into ApplicationV2; the Studio passes only its own fresh geometry.");
// Piso reduzido de 720 para 480px: os layouts adaptativos (<=720 e <=520) precisam ser alcançáveis ao redimensionar.
assert.match(studioCss, /\.nexus-design-studio \{ min-width: min\(96vw, 480px\) !important; max-width: 96vw !important; \}/);
assert.match(bootstrap, /DesignStudioMenuApplication = DesignStudioApplication/);
assert.match(bootstrap, /registerStudio\(DesignStudioMenuApplication\)/);
assert.match(bootstrap, /game\.nexus\.design\.openStudio = \(\) =>/);
assert.match(bootstrap, /application\.render\(\{ force: true \}\)/);

const sharedButtonMarker = "/* Shared button styling without taking ownership of icon fonts. */";
const sharedButtonStart = designCss.indexOf(sharedButtonMarker);
const sharedButtonEnd = designCss.indexOf("/* NEXUS button typography excludes direct Font Awesome controls.", sharedButtonStart);
assert.ok(sharedButtonStart >= 0 && sharedButtonEnd > sharedButtonStart);
const sharedButtonRule = designCss.slice(sharedButtonStart, sharedButtonEnd);
assert.doesNotMatch(sharedButtonRule, /font\s*:/);
const textButtonStart = designCss.indexOf("/* NEXUS button typography excludes direct Font Awesome controls.");
const textButtonEnd = designCss.indexOf("}", textButtonStart);
const textButtonRule = designCss.slice(textButtonStart, textButtonEnd + 1);
assert.match(textButtonRule, /:is\(button, \.button, \.ui-control, \.control-tool\):not\(\[class\*="fa-"\]\)/,
  "The Font Awesome exclusions must be attached to the button itself, not a descendant.");
assert.match(textButtonRule, /:not\(\[class~="fas"\]\):not\(\[class~="far"\]\)/,
  "All icon-family exclusions must remain attached to the same button element.");
assert.match(textButtonRule, /font:\s*inherit/);
assert.match(template, /data-design-customization="palette"/);
assert.match(template, /data-design-section-panel="palette"/);
assert.match(app, /this\._selectedCustomization/);
assert.match(app, /data-design-component-item/);
assert.match(app, /this\._restoreComponentFocus = true/);
assert.match(app, /this\._componentSearchQuery = root\.querySelector/);
assert.match(app, /this\._componentTreeScrollTop = root\.querySelector/);
assert.match(app, /this\._applyComponentSearch\(root\)/);
assert.match(app, /selectedItem\?\.focus\?\.\(\{ preventScroll: true \}\)/);
assert.match(app, /this\._restoreComponentFocus = false/);
assert.doesNotMatch(app, /\[data-design-section\]/);
assert.match(template, /data-design-section-panel="palette"/);
assert.match(template, /data-design-action="save"/);
console.log("Foundry UI, Design Studio opening and icon-font contracts passed.");
