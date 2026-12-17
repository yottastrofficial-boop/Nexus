import assert from "node:assert/strict";
import { THEME_TOKENS } from "../scripts/core/theme.js";

const luminance = hex => {
  const channels = [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16) / 255);
  const linear = channels.map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
};

const contrastRatio = (foreground, background) => {
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};

for (const [themeId, theme] of Object.entries(THEME_TOKENS)) {
  for (const surface of ["button", "resourceButton"]) {
    assert.ok(theme.text && theme[surface], `${themeId} must define text and ${surface} colors.`);
    const ratio = contrastRatio(theme.text, theme[surface]);
    assert.ok(ratio >= 4.5,
      `${themeId}: text on ${surface} has ${ratio.toFixed(2)}:1 contrast; expected at least 4.5:1.`);
  }
}

console.log("NEXUS theme button contrast: OK");
