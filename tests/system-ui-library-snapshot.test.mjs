import test from "node:test";
import assert from "node:assert/strict";
import { createEmptyNexusLibraryStore } from "../scripts/core/library-store.js";
import { createDesignLibraryService } from "../scripts/core/design-library.js";
import { createNexusLibraryProvider } from "../scripts/core/library-resource-registry.js";
import { createDefaultDesignProfile } from "../scripts/core/design-profile.js";
import { installNexusDesignSystem } from "../scripts/core/design-system.js";
import { THEME_TOKENS, applyThemeTokens } from "../scripts/core/theme.js";
import { needsLegacySnapshot, createLegacySnapshot, resolveLegacySnapshot } from "../scripts/core/design-profile-snapshot.js";

function makeUser(store = createEmptyNexusLibraryStore()) {
  const flags = new Map([["libraryStore", store]]);
  return { getFlag(scope, key) { return scope === "nexus" ? flags.get(key) : undefined; },
    async setFlag(scope, key, value) { if (scope === "nexus") flags.set(key, structuredClone(value)); return value; }, flags };
}
const makeDesign = () => ({ async saveProfile(profile) { return profile; } });
const v6 = (name = "Antigo") => { const p = createDefaultDesignProfile("nexus-dark"); p.schemaVersion = 6; delete p.systemUI; p.name = name; p.systemComponentOptions.button.color = "error"; return p; };
const seed = (...profiles) => {
  const store = createEmptyNexusLibraryStore();
  profiles.forEach((profile, i) => store.collections.themes.push({ id: "p" + i, sourceId: "design-profile-p" + i, kind: "design-profile", name: profile.name ?? "x", profile }));
  return store;
};

test("Library lista perfis antigos e schema 8, e protege perfis futuros", async () => {
  const future = { schemaVersion: 99, name: "Futuro", futureField: { keep: true } };
  const user = makeUser(seed(v6("Seis"), { ...createDefaultDesignProfile(), name: "Sete" }, future));
  const library = createDesignLibraryService({ getUser: () => user, design: makeDesign(), createId: () => "n" });
  assert.deepEqual(library.list().map(e => e.name).sort(), ["Seis", "Sete"]);
  assert.equal(library.get("p0").profile.schemaVersion, 8);
  assert.equal(library.get("p0").profile.systemUI.components.button.props.color, "error");
  await assert.rejects(library.rename("p2", "X"), /mais recente/);
  await assert.rejects(library.remove("p2"), /mais recente/);
  assert.deepEqual(user.flags.get("libraryStore").collections.themes[2].profile.futureField, { keep: true });
});

test("provider universal lista perfis v6 (não somem)", async () => {
  const user = makeUser(seed(v6("Seis")));
  const provider = createNexusLibraryProvider({ getUser: () => user, catalog: { assets: [], themes: [] } });
  const listed = await provider.list?.({}) ?? await provider.listResources?.({});
  const names = JSON.stringify(listed);
  assert.ok(names.includes("Seis"));
});

test("ler perfil v6 não persiste nada; salvar cria snapshot uma vez e não o sobrescreve", async () => {
  const original = v6();
  const user = makeUser(seed(original));
  const library = createDesignLibraryService({ getUser: () => user, design: makeDesign(), createId: () => "n" });
  library.list(); library.get("p0");
  const stored = () => user.flags.get("libraryStore").collections.themes[0];
  assert.equal(stored().profile.schemaVersion, 6);
  assert.equal(stored().legacySnapshot, undefined);
  await library.save(library.get("p0").profile, { id: "p0" });
  assert.equal(stored().profile.schemaVersion, 8);
  assert.equal(stored().legacySnapshot.fromSchemaVersion, 6);
  assert.deepEqual(stored().legacySnapshot.profile, original);
  const first = structuredClone(stored().legacySnapshot);
  await library.save({ ...library.get("p0").profile, name: "Novo nome" }, { id: "p0" });
  assert.deepEqual(stored().legacySnapshot, first);
  assert.equal(stored().profile.name, "Novo nome");
});

test("helpers de snapshot: só perfis antigos, entrada não mutada, existente preservado", () => {
  const raw = v6(); const copy = JSON.stringify(raw);
  assert.equal(needsLegacySnapshot(raw), true);
  const v7 = { ...createDefaultDesignProfile(), schemaVersion: 7 };
  assert.equal(needsLegacySnapshot(v7), true);
  assert.equal(createLegacySnapshot(v7, { now: () => "T" }).fromSchemaVersion, 7);
  assert.equal(needsLegacySnapshot(createDefaultDesignProfile()), false);
  assert.equal(needsLegacySnapshot({}), false);
  assert.equal(needsLegacySnapshot(null), false);
  const snap = createLegacySnapshot(raw, { now: () => "T" });
  assert.equal(JSON.stringify(raw), copy);
  assert.equal(snap.capturedAt, "T");
  assert.equal(resolveLegacySnapshot(snap, v6("outro")), snap);
  assert.equal(resolveLegacySnapshot(null, createDefaultDesignProfile()), null);
});

test("design-system: snapshot do mundo/usuário criado uma vez antes do primeiro save e restaurável", async () => {
  const records = new Map(), values = new Map();
  const gameRef = { user: { isGM: true }, settings: { settings: records,
    register(ns, key, config) { records.set(ns + "." + key, config); values.set(ns + "." + key, config.default); },
    get(ns, key) { return values.get(ns + "." + key); },
    async set(ns, key, value) { values.set(ns + "." + key, structuredClone(value)); } } };
  const documentRef = { documentElement: { style: { setProperty() {}, getPropertyValue() { return ""; }, getPropertyPriority() { return ""; }, removeProperty() {} }, dataset: {}, classList: { add() {}, remove() {} } },
    querySelectorAll() { return []; }, getElementById() { return null; } };
  const design = installNexusDesignSystem({ gameRef, documentRef, hooks: { once() {}, on: n => n, off() {} }, themeTokens: THEME_TOKENS, applyThemeTokens });
  design.registerStudio?.();
  // register() is internal to install; settings are registered during install via hooks-less path
  const old = v6("Mundo");
  values.set("nexus.designWorldProfile", old);
  assert.equal(design.getProfileSnapshot("world"), null);
  design.getProfile?.();
  assert.deepEqual(values.get("nexus.designWorldProfile"), old, "ler não altera");
  await design.saveProfile(old, "world");
  const snap = design.getProfileSnapshot("world");
  assert.equal(snap.fromSchemaVersion, 6);
  assert.deepEqual(snap.profile, old);
  assert.equal(values.get("nexus.designWorldProfile").schemaVersion, 8);
  await design.saveProfile({ ...values.get("nexus.designWorldProfile"), name: "Editado" }, "world");
  assert.deepEqual(design.getProfileSnapshot("world").profile, old, "snapshot não é sobrescrito");
  await design.restoreProfileSnapshot("world");
  assert.deepEqual(values.get("nexus.designWorldProfile"), old);
  assert.equal(design.getProfileSnapshot("user"), null);
});
