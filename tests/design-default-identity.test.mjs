// Default identity: neutral graphite with a discreet cyan accent. Saved profiles are never rewritten unless they are
// exactly the previous default (i.e. never customized).
import test from "node:test";
import assert from "node:assert/strict";
import { createDefaultDesignProfile, normalizeDesignProfile, DESIGN_PROFILE_PALETTE_KEYS } from "../scripts/core/design-profile.js";
import { LEGACY_NEXUS_DARK_PALETTE } from "../scripts/core/theme.js";

const hue = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b); return { l: (mx + mn) / 2, s: mx === mn ? 0 : (mx - mn) / (1 - Math.abs(mx + mn - 1)) }; };

test("o tema padrão é grafite neutro com ciano discreto", () => {
  const { palette } = createDefaultDesignProfile();
  assert.equal(palette.highlight, "#68c5d8");
  assert.equal(palette.border, "#35424e");
  assert.equal(palette.text, "#e5ebf0");
  assert.equal(palette.muted, "#a0adb9");
  for (const key of ["panel", "surface", "input", "windowContent", "canvas", "card", "menu", "button", "resourceButton"]) {
    const { l, s } = hue(palette[key]);
    assert.ok(l < 0.27, `${key} escuro (l=${l.toFixed(2)})`);
    assert.ok(s < 0.25, `${key} pouco saturado (s=${s.toFixed(2)})`);
  }
});

test("instalação nova usa a nova identidade; botões comuns não são azuis saturados", () => {
  const { components, palette } = createDefaultDesignProfile();
  assert.notEqual(components.buttons.background, LEGACY_NEXUS_DARK_PALETTE.button);
  assert.ok(hue(components.buttons.background).s < 0.25);
  assert.equal(components.highlights.background, palette.highlight);
});

test("perfil salvo com exatamente o padrão antigo recebe a nova identidade", () => {
  const legacy = { ...createDefaultDesignProfile(), palette: { ...LEGACY_NEXUS_DARK_PALETTE } };
  const migrated = normalizeDesignProfile(legacy);
  assert.deepEqual(migrated.palette, createDefaultDesignProfile().palette);
  assert.deepEqual(normalizeDesignProfile(migrated), migrated, "idempotente");
});

test("perfil personalizado (qualquer cor diferente do padrão antigo) não é alterado", () => {
  const custom = { ...createDefaultDesignProfile(), palette: { ...LEGACY_NEXUS_DARK_PALETTE, highlight: "#ff8800" } };
  assert.deepEqual(normalizeDesignProfile(custom).palette, { ...LEGACY_NEXUS_DARK_PALETTE, highlight: "#ff8800" });
});

test("outros presets e o nome do perfil não são afetados", () => {
  const red = createDefaultDesignProfile("color-red");
  assert.deepEqual(normalizeDesignProfile(red).palette, red.palette);
  const named = normalizeDesignProfile({ ...createDefaultDesignProfile(), name: "Meu tema", palette: { ...LEGACY_NEXUS_DARK_PALETTE } });
  assert.equal(named.name, "Meu tema");
});

test("o padrão antigo cobre as 18 chaves da paleta", () => {
  assert.deepEqual(Object.keys(LEGACY_NEXUS_DARK_PALETTE).sort(), [...DESIGN_PROFILE_PALETTE_KEYS].sort());
});
