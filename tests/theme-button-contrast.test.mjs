import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { THEME_TOKENS } from "../scripts/core/theme.js";

const themeSource = readFileSync(new URL("../scripts/core/theme.js", import.meta.url), "utf8");

const toRgb = hex => hex.slice(1).match(/../g).map(channel => parseInt(channel, 16));
const toHex = channels => "#" + channels.map(channel => Math.round(channel).toString(16).padStart(2, "0")).join("");
const mix = (first, second, firstWeight) => {
  const a = toRgb(first);
  const b = toRgb(second);
  return toHex(a.map((channel, index) => channel * firstWeight + b[index] * (1 - firstWeight)));
};
const luminance = hex => {
  const [r, g, b] = toRgb(hex).map(channel => channel / 255).map(channel =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrastRatio = (foreground, background) => {
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};

assert.equal(Object.keys(THEME_TOKENS).length, 12, "The full theme catalog must be covered.");
assert.match(themeSource, /--nexus-button-hover-bg[^\n]*82%, \$\{color\("panel", theme\.panel\)\} 18%/);
assert.match(themeSource, /--nexus-button-active-bg[^\n]*94%, \$\{color\("highlight", layoutColors\.highlight\)\} 6%/);

for (const [themeId, theme] of Object.entries(THEME_TOKENS)) {
  for (const surface of ["button", "resourceButton"]) {
    assert.ok(theme.text && theme[surface], `${themeId} must define text and ${surface} colors.`);
    const ratio = contrastRatio(theme.text, theme[surface]);
    assert.ok(ratio >= 4.5,
      `${themeId}: text on ${surface} has ${ratio.toFixed(2)}:1 contrast; expected at least 4.5:1.`);
  }

  const states = {
    hover: mix(theme.button, theme.panel, 0.82),
    active: mix(theme.button, theme.highlight, 0.94)
  };
  for (const [state, background] of Object.entries(states)) {
    const ratio = contrastRatio(theme.text, background);
    assert.ok(ratio >= 4.5,
      `${themeId}: text on button ${state} state has ${ratio.toFixed(2)}:1 contrast; expected at least 4.5:1.`);
  }
}

console.log("NEXUS theme button contrast: OK");
