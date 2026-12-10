import assert from "node:assert/strict";
import { validateDesignCss, buildDesignCustomCss } from "../scripts/core/design-custom-css.js";
import { createDefaultDesignProfile, normalizeDesignProfile, exportDesignProfile, importDesignProfile } from "../scripts/core/design-profile.js";

const valid = validateDesignCss(`:scope {
  box-shadow: 0 4px 16px #0005;
  transition: transform 180ms ease, box-shadow 180ms ease;
}
:scope:hover {
  transform: translateY(-2px);
}
:scope:focus-visible {
  outline: 2px solid #78b7e8;
}`);
assert.equal(valid.valid, true, valid.error);
assert.match(valid.css, /:scope:hover/);
assert.equal(validateDesignCss("body { display:none; }").valid, false);
assert.equal(validateDesignCss(":scope { background: url(https://example.com/x); }").valid, false);
assert.equal(validateDesignCss("@import url(https://example.com/a.css);").valid, false);
assert.equal(validateDesignCss(":scope { position: fixed; }").valid, false);
assert.equal(validateDesignCss(":scope { animation-name: evil; }").valid, false);
assert.equal(validateDesignCss(":scope { animation-name: nexus-pulse; }").valid, true);

const built = buildDesignCustomCss({ buttons: valid.css, panels: ":scope { animation-name: nexus-pulse; }" });
assert.match(built, /\.nexus-design-surface/);
assert.match(built, /@keyframes nexus-pulse/);
assert.doesNotMatch(built, /body\s*\{/);

const profile = createDefaultDesignProfile();
profile.customCss.buttons = valid.css;
const normalized = normalizeDesignProfile(profile);
assert.equal(normalized.schemaVersion, 4);
assert.equal(normalized.customCss.buttons, valid.css);
assert.equal(normalized.customCss.panels, "");
const exported = exportDesignProfile(normalized);
assert.equal(importDesignProfile(exported).customCss.buttons, valid.css);
const legacy = importDesignProfile({ format: "NEXUS-DESIGN/2", profile: { schemaVersion: 2, preset: "nexus-dark" } });
assert.equal(legacy.schemaVersion, 4);
assert.deepEqual(legacy.customCss, { buttons: "", panels: "", containers: "", highlights: "", fields: "" });


const containerOverrides = buildDesignCustomCss({
  containers: `:scope {
    background-color: #223344;
    border-color: #556677;
    border-radius: 12px;
    box-shadow: 0 2px 8px #0005;
  }`
});
assert.ok(containerOverrides.includes("html.nexus-design-system .nexus-design-surface .nexus-sheet .nexus-canvas .nexus-component"));
assert.match(containerOverrides, /background-color: #223344 !important/);
assert.match(containerOverrides, /border-color: #556677 !important/);
assert.ok(containerOverrides.includes("--nexus-component-border: #556677 !important"),
  "Partial-contact strokes must use the same custom color as the visible component border.");
assert.match(containerOverrides, /border-radius: 12px !important/);
assert.ok(containerOverrides.includes(':not([style*="--nexus-component-bg"])'),
  "Container customization must not replace an explicitly configured component background.");
assert.ok(containerOverrides.includes(':not([style*="--nexus-component-border"])'),
  "Container customization must not replace an explicitly configured component border.");
assert.ok(containerOverrides.includes(':not([style*="--nexus-component-radius"])'),
  "Container customization must not replace an explicitly configured component radius.");
assert.ok(containerOverrides.includes(".nexus-component-touching-left { border-left-color: transparent !important; }"),
  "Container border customization must reapply transparency to fully shared edges.");
assert.ok(containerOverrides.includes(".nexus-component-contact-cut-left { border-left-color: transparent !important; }"),
  "Container border customization must preserve partial-contact cuts while styling the remaining edges.");
assert.ok(containerOverrides.includes(":not(.nexus-component-corner-square-tl)"),
  "Container radius customization must preserve connected-corner geometry.");
assert.ok(containerOverrides.includes(":not(.is-selected):not(.is-active):not(.active)"),
  "Container customization must leave selection and active-state styling to the highlights category.");
assert.ok(containerOverrides.includes(".nexus-group-surface"),
  "Container customization must also reach group frames.");
assert.ok(containerOverrides.includes(".nexus-component.is-group-member"),
  "Container customization must also reach cards inside groups.");
assert.ok(containerOverrides.includes("--nexus-group-border: #556677 !important"),
  "Group frames must receive the custom container border token.");
assert.ok(containerOverrides.includes(":not(.is-group-member):not(:has(.nexus-token-subcanvas))"),
  "Container customization must not override group members or token subcanvases.");
assert.equal(validateDesignCss(":scope { background-color: #223344 !important; }").valid, false,
  "User CSS must not be able to inject !important; priority is managed internally.");

console.log("Advanced CSS validation, scoping and profile migration: OK");
