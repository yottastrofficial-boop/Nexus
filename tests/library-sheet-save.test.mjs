import test from "node:test";
import assert from "node:assert/strict";
import { saveSheetResourceToLibrary, getLibraryFolderOptions, promptSaveSheetResource } from "../scripts/core/library-sheet-save.js";
import { ensureLibraryDefaultFolders } from "../scripts/core/library-preferences.js";
import { updateNexusLibraryCollection } from "../scripts/core/library-store.js";

function createUser() {
  const flags = new Map();
  return {
    flags,
    getFlag(_scope, key) { return flags.get(key); },
    async setFlag(_scope, key, value) { flags.set(key, structuredClone(value)); }
  };
}

test("salva um componente da ficha com uma única atualização canônica", async () => {
  const user = createUser();
  const payload = {
    format: "NEXUS-SHEET-RESOURCE",
    version: 1,
    items: [{ kind: "component", name: "Barra de PV", type: "text", settings: { text: "PV" } }]
  };
  const result = await saveSheetResourceToLibrary(payload, { user, componentTypes: ["text"] });
  const store = user.getFlag("nexus", "libraryStore");
  assert.equal(result.saved, 1);
  assert.equal(store.collections.components.length, 1);
  assert.equal(store.collections.components[0].label, "Barra de PV");
  assert.equal(store.collections.components[0].settings.text, "PV");
  assert.equal(store.collections.components[0].settings.w, 100);
  assert.equal(store.collections.components[0].settings.h, 100);
  assert.equal(user.getFlag("nexus", "libraryComponents").length, 1);
});

test("salva grupos e componentes em lote sem alterar a origem da ficha", async () => {
  const user = createUser();
  const original = {
    format: "NEXUS-SHEET-RESOURCE",
    version: 1,
    items: [{
      kind: "group",
      name: "Conjunto",
      groupSettings: {},
      components: [{ sourceId: "a", type: "text", x: 0, y: 0, settings: { text: "A" } }],
      groups: [{ id: "root", name: "Conjunto", parentGroupId: "", componentIds: ["a"] }]
    }]
  };
  const snapshot = structuredClone(original);
  const result = await saveSheetResourceToLibrary(original, { user, componentTypes: ["text"] });
  const store = user.getFlag("nexus", "libraryStore");
  assert.equal(result.saved, 1);
  assert.equal(store.collections.groups.length, 1);
  assert.equal(store.collections.groups[0].name, "Conjunto");
  assert.deepEqual(original, snapshot);
});

test("atribui o recurso à pasta escolhida em uma única atualização de preferências", async () => {
  const user = createUser();
  let preferences = ensureLibraryDefaultFolders({});
  let writes = 0;
  const targetFolderId = getLibraryFolderOptions(preferences).find(option => option.label === "Sistema / Componentes").id;
  const result = await saveSheetResourceToLibrary({
    format: "NEXUS-SHEET-RESOURCE",
    version: 1,
    items: [{ kind: "component", name: "PV", type: "text", settings: {} }]
  }, {
    user,
    componentTypes: ["text"],
    folderId: targetFolderId,
    savePreferences: async updater => {
      writes++;
      preferences = updater(preferences);
      return preferences;
    }
  });
  assert.equal(result.saved, 1);
  assert.equal(writes, 1);
  assert.equal(Object.values(preferences.assignments).length, 1);
});

test("lista destinos hierárquicos da Biblioteca", () => {
  const options = getLibraryFolderOptions({});
  assert.ok(options.some(option => option.label === "Sistema / Componentes"));
  assert.ok(options.some(option => option.label === "Campanha / Atores"));
});

test("rejeita payloads de ficha inválidos antes de gravar", async () => {
  const user = createUser();
  await assert.rejects(
    saveSheetResourceToLibrary({ format: "invalid", items: [] }, { user, componentTypes: ["text"] }),
    /formato de transferência válido/
  );
  assert.equal(user.getFlag("nexus", "libraryStore"), undefined);
});

test("salva a definição de uma barra de recurso sem perder caminhos e aparência", async () => {
  const user = createUser();
  const settings = {
    currentPath: "resources.pv.value",
    maxPath: "resources.pv.max",
    sheetContent1: "Vitalidade",
    sheetContent2: "icons/svg/heart.svg",
    sheetColor: "#d94b4b",
    sheetTrackColor: "#101820",
    sheetOrientation: "vertical"
  };
  const result = await saveSheetResourceToLibrary({
    format: "NEXUS-SHEET-RESOURCE",
    version: 1,
    items: [{ kind: "component", name: "Barra de PV", type: "sheet-resource", settings }]
  }, { user, componentTypes: ["sheet-resource"] });
  const definition = user.getFlag("nexus", "libraryStore").collections.components[0];
  assert.equal(result.saved, 1);
  for (const [key, value] of Object.entries(settings)) {
    assert.equal(definition.settings[key], value, "preserves " + key);
  }
  assert.equal(definition.settings.w, 100);
  assert.equal(definition.settings.h, 100);
});

test("o salvamento da ficha abre a Biblioteca e delega a interface de destino a ela", async () => {
  let received = null, rendered = false;
  const application = {
    async openOperation(options) { received = options; return { saved: 1, items: [] }; },
    async render() { rendered = true; }
  };
  const gameRef = { user: { getFlag: () => ({}) }, nexus: { library: { open: async () => application } } };
  const payload = { format: "NEXUS-SHEET-RESOURCE", version: 1,
    items: [{ kind: "component", name: "PV", type: "text", settings: {} }] };
  const result = await promptSaveSheetResource(payload, { gameRef, componentTypes: ["text"], getPreferences: () => ({}) });
  assert.equal(result.saved, 1);
  assert.equal(received.type, "save");
  assert.equal(received.initialName, "PV");
  assert.equal(received.payload, payload);
  assert.equal(rendered, true);
});

test("espelha coleções legadas dentro da mesma fila da gravação canônica", async () => {
  const user = createUser();
  const originalSetFlag = user.setFlag.bind(user);
  let releaseFirstCanonical;
  let firstCanonicalStarted;
  const canonicalStarted = new Promise(resolve => { firstCanonicalStarted = resolve; });
  let blockFirstCanonical = true;
  user.setFlag = async (scope, key, value) => {
    if (key === "libraryStore" && blockFirstCanonical) {
      blockFirstCanonical = false;
      firstCanonicalStarted();
      await new Promise(resolve => { releaseFirstCanonical = resolve; });
    }
    await originalSetFlag(scope, key, value);
  };

  const firstSave = saveSheetResourceToLibrary({
    format: "NEXUS-SHEET-RESOURCE",
    version: 1,
    items: [{ kind: "component", name: "Primeiro", type: "text", settings: {} }]
  }, { user, componentTypes: ["text"] });

  await canonicalStarted;
  const secondSave = updateNexusLibraryCollection(user, "components", entries => [
    ...entries,
    { id: "component-second", label: "Segundo", type: "text", settings: {} }
  ]);
  releaseFirstCanonical();
  await Promise.all([firstSave, secondSave]);

  const canonical = user.getFlag("nexus", "libraryStore").collections.components;
  const legacy = user.getFlag("nexus", "libraryComponents");
  assert.equal(canonical.length, 2);
  assert.deepEqual(legacy.map(entry => entry.id), canonical.map(entry => entry.id));
});

test("falha no espelho legado gera aviso sem desfazer a gravação canônica", async () => {
  const user = createUser();
  const originalSetFlag = user.setFlag.bind(user);
  user.setFlag = async (scope, key, value) => {
    if (key === "libraryComponents") throw new Error("mirror unavailable");
    return originalSetFlag(scope, key, value);
  };
  const result = await saveSheetResourceToLibrary({
    format: "NEXUS-SHEET-RESOURCE",
    version: 1,
    items: [{ kind: "component", name: "PV", type: "text", settings: {} }]
  }, { user, componentTypes: ["text"] });
  assert.equal(user.getFlag("nexus", "libraryStore").collections.components.length, 1);
  assert.equal(result.warnings.length, 1);
  assert.match(result.warnings[0], /mirror unavailable/);
});

test("mantém o recurso salvo e informa falha na atribuição secundária à pasta", async () => {
  const user = createUser();
  const result = await saveSheetResourceToLibrary({
    format: "NEXUS-SHEET-RESOURCE",
    version: 1,
    items: [{ kind: "component", name: "PV", type: "text", settings: {} }]
  }, {
    user,
    componentTypes: ["text"],
    folderId: "folder-target",
    savePreferences: async () => { throw new Error("preferences unavailable"); }
  });

  const store = user.getFlag("nexus", "libraryStore");
  assert.equal(result.saved, 1);
  assert.equal(store.collections.components.length, 1);
  assert.equal(result.items[0].name, "PV");
  assert.equal(result.warnings.length, 1);
  assert.match(result.warnings[0], /Recurso salvo/);
  assert.match(result.warnings[0], /preferences unavailable/);
});
