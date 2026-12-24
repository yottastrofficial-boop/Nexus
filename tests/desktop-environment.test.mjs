import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { installNexusDesktopEnvironment } from "../scripts/core/desktop-environment.js";

function createFoundrySettings() {
  const registered = new Map();
  const values = new Map();
  return {
    settings: registered,
    register(namespace, key, config) {
      const id = namespace + "." + key;
      registered.set(id, config);
      values.set(id, config.default);
    },
    get(namespace, key) {
      return values.get(namespace + "." + key);
    },
    async set(namespace, key, value) {
      const id = namespace + "." + key;
      values.set(id, value);
      registered.get(id)?.onChange?.(value);
      return value;
    }
  };
}

test("registra perfis Linux e preferências independentes no escopo do usuário", () => {
  const settings = createFoundrySettings();
  const game = { settings };
  const document = { documentElement: { dataset: {} } };
  const api = installNexusDesktopEnvironment({ gameRef: game, documentRef: document });

  assert.equal(settings.settings.size, 7);
  assert.deepEqual(Object.keys(api.profiles), ["plasma", "gnome", "cinnamon", "xfce", "tiling"]);
  assert.equal(settings.settings.get("nexus.desktopEnvironment").scope, "client");
  assert.equal(settings.settings.get("nexus.desktopDensity").scope, "client");
  assert.deepEqual(api.getPreferences(), {
    desktopEnvironment: "plasma",
    desktopDensity: "balanced",
    desktopTitleAlignment: "start",
    desktopControlsSide: "right",
    desktopCorners: "subtle",
    desktopShadow: "soft",
    desktopAccent: "profile"
  });
});

test("aplica imediatamente perfil e personalização combinada ao documento raiz", async () => {
  const settings = createFoundrySettings();
  const game = { settings };
  const document = { documentElement: { dataset: {} } };
  const api = installNexusDesktopEnvironment({ gameRef: game, documentRef: document });

  await api.setPreferences({
    desktopEnvironment: "gnome",
    desktopDensity: "compact",
    desktopTitleAlignment: "center",
    desktopControlsSide: "left",
    desktopCorners: "rounded",
    desktopShadow: "none",
    desktopAccent: "violet"
  });

  assert.deepEqual(document.documentElement.dataset, {
    nexusDesktopProfile: "gnome",
    nexusDesktopDensity: "compact",
    nexusDesktopTitleAlignment: "center",
    nexusDesktopControlsSide: "left",
    nexusDesktopCorners: "rounded",
    nexusDesktopShadow: "none",
    nexusDesktopAccent: "violet"
  });
});

test("normaliza opções inválidas e rejeita nomes de preferência desconhecidos", async () => {
  const settings = createFoundrySettings();
  const game = { settings };
  const document = { documentElement: { dataset: {} } };
  const api = installNexusDesktopEnvironment({ gameRef: game, documentRef: document });

  await api.setProfile("not-a-profile");
  assert.equal(api.getProfile(), "plasma");
  await assert.rejects(api.setPreferences({ desktopMystery: "on" }), /Preferência de ambiente desconhecida/);
  assert.equal(api.getProfile(), "plasma");
});

test("a folha visual mantém os cinco perfis distintos e os controles de personalização", () => {
  const css = readFileSync(new URL("../styles/nexus-desktop-environment.css", import.meta.url), "utf8");
  for (const profile of ["plasma", "gnome", "cinnamon", "xfce", "tiling"]) {
    assert.ok(css.includes(`data-nexus-desktop-profile="${profile}"`), `perfil ${profile} ausente`);
  }
  for (const preference of ["density", "title-alignment", "controls-side", "corners", "shadow", "accent"]) {
    assert.ok(css.includes(`data-nexus-desktop-${preference}`), `personalização ${preference} ausente`);
  }
});
