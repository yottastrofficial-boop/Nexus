import assert from "node:assert/strict";
import { applyDesignPreset, createDefaultDesignProfile, restoreDesignPalette } from "../scripts/core/design-profile.js";
import { DESIGN_THEME_CHOICES } from "../scripts/core/design-constants.js";
import { readFileSync } from "node:fs";

const themes = Object.keys(DESIGN_THEME_CHOICES);
assert.ok(themes.length >= 2, "at least two built-in presets are available");
const profile = createDefaultDesignProfile(themes[0]);
profile.name = "Meu perfil";
profile.componentOptions.checkbox = { variant: "outlined", size: "large" };
profile.componentStyles.checkbox = ":scope { border-radius: 8px; }";
profile.palette.panel = "#123456";

const preserved = applyDesignPreset(profile, themes[1]);
assert.equal(preserved.preset, themes[1]);
assert.equal(preserved.name, "Meu perfil");
assert.deepEqual(preserved.componentOptions.checkbox, { variant: "outlined", size: "large" });
assert.ok(preserved.componentStyles.checkbox.includes("border-radius: 8px;"));
assert.notEqual(preserved.palette.panel, "#123456", "the selected preset replaces the global palette");

const reset = applyDesignPreset(profile, themes[1], { preserveComponentOverrides: false });
assert.deepEqual(reset.componentOptions.checkbox, { variant: "standard", size: "medium" });
assert.equal(reset.componentStyles.checkbox, "");


const template = readFileSync(new URL("../templates/apps/design-studio.hbs", import.meta.url), "utf8");
const app = readFileSync(new URL("../scripts/apps/design-studio.js", import.meta.url), "utf8");

const restoredPalette = restoreDesignPalette(profile);
assert.equal(restoredPalette.palette.panel, createDefaultDesignProfile(themes[0]).palette.panel);
assert.deepEqual(restoredPalette.componentOptions.checkbox, profile.componentOptions.checkbox);
assert.equal(restoredPalette.componentStyles.checkbox, profile.componentStyles.checkbox);
assert.match(template, /data-design-action="restore-palette"/);
assert.match(app, /restoreDesignPalette\(this\._draft\)/);

assert.match(template, /data-design-preserve-component-overrides/);
assert.match(app, /applyDesignPreset\(this\._draft, control\.value/);
console.log("NEXUS preset inheritance and component override preservation: OK");
