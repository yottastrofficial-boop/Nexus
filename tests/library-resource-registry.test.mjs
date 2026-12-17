import assert from "node:assert/strict";
import {
  createLibraryResourceRegistry,
  createNexusLibraryProvider,
  createFoundryLibraryProvider,
  createDefaultLibraryResourceRegistry
} from "../scripts/core/library-resource-registry.js";
import { createEmptyNexusLibraryStore, updateNexusLibraryStore, resetNexusThemeAndFontResources } from "../scripts/core/library-store.js";
import { createLibraryResourceRepository } from "../scripts/core/library-resource-repository.js";

const hookListeners = new Map();
globalThis.Hooks = {
  on(name, callback) { const listeners = hookListeners.get(name) ?? []; listeners.push(callback); hookListeners.set(name, listeners); },
  callAll(name, ...args) { for (const callback of hookListeners.get(name) ?? []) callback(...args); }
};

const store = createEmptyNexusLibraryStore();
store.collections.themes.push({
  id: "theme-preview",
  name: "Tema personalizado",
  profile: {
    schemaVersion: 4,
    preset: "style-medieval",
    palette: { canvas: "#111111", panel: "#222222", text: "#eeeeee" },
    typography: { family: "serif", baseSize: 15 },
    layout: { density: "spacious", radius: "soft", spacing: 1.5, controlHeight: 40 },
    components: {
      buttons: { background: "#123456", text: "#ffffff", border: "#456789", borderStyle: "dashed", borderWidth: 2, radius: 9 }
    },
    customCss: { buttons: "body { background:url(javascript:alert(1)); }" }
  }
});
store.collections.components.push({
  id: "component-health",
  name: "Indicador de recurso",
  description: "Componente reutilizável",
  tags: ["ficha", "recurso"],
  payload: { settings: { currentPath: "resources.vitality.value" } }
});
store.collections.media.push({
  id: "media-map",
  name: "Mapa da região",
  tags: ["mapa"],
  url: "https://example.invalid/map.webp"
});
store.collections.properties.push({ id: "property-strength", name: "Força", type: "property", payload: { path: "system.attributes.for" } });
store.collections.behaviors.push({
  id: "behavior-open",
  name: "Abrir painel",
  type: "behavior",
  payload: { actions: [{ type: "open" }] }
});

const user = {
  libraryStore: store,
  getFlag(scope, key) {
    if (scope === "nexus" && key === "libraryThemeFontReset155") return true;
    return scope === "nexus" && key === "libraryStore" ? this.libraryStore : undefined;
  },
  async setFlag(scope, key, value) {
    if (scope === "nexus" && key === "libraryStore") this.libraryStore = value;
    return value;
  }
};


// The first user-library load must preserve saved theme profiles and font resources.
{
  const resetStore = createEmptyNexusLibraryStore();
  resetStore.collections.themes.push({ id: "old-theme", kind: "design-profile", profile: { schemaVersion: 4 } });
  resetStore.collections.styles.push(
    { id: "old-font", type: "font", fontFamily: "Old Font" },
    { id: "kept-style", type: "style", name: "Estilo preservado" }
  );
  const flags = new Map([["libraryStore", resetStore]]);
  const resetUser = {
    getFlag(scope, key) { return scope === "nexus" ? (key === "libraryStore" ? flags.get(key) : flags.get(key)) : undefined; },
    async setFlag(scope, key, value) { if (scope === "nexus") flags.set(key, value); return value; }
  };
  assert.equal(await resetNexusThemeAndFontResources(resetUser), false);
  assert.equal(flags.get("libraryStore").collections.themes.length, 1,
    "Initialization must not delete saved themes.");
  assert.deepEqual(flags.get("libraryStore").collections.styles.map(entry => entry.id), ["old-font", "kept-style"],
    "Initialization must preserve custom font resources.");
  assert.equal(flags.get("libraryThemeFontReset155"), true);
  assert.equal(await resetNexusThemeAndFontResources(resetUser), false, "The non-destructive migration marker is set once.");
}

const nexusProvider = createNexusLibraryProvider({
  getUser: () => user,
  catalog: {
    assets: [{ key: "core-resource", type: "sheet-resource", label: "Barra neutra", tags: ["recurso"] }],
    themes: []
  }
});

const nexusPage = await nexusProvider.list({ limit: 2 });
assert.equal(nexusPage.items.length, 2);
assert.equal(nexusPage.total, 22, "A listagem inclui coleções pessoais, catálogo de componentes, temas e quatro pilhas de fontes nativas.");
assert.equal(nexusPage.hasMore, true);
assert.equal(nexusPage.nextCursor, 2);
assert.ok(nexusPage.items.every(item => !Object.hasOwn(item, "payload")),
  "A listagem deve expor metadados, não payloads completos.");
const themePage = await nexusProvider.list({ type: "theme", limit: 20 });
const customThemeResource = themePage.items.find(item => item.reference?.collection === "themes" && item.reference?.id === "theme-preview");
assert.equal(customThemeResource?.themePreview?.typography?.family, "serif");
assert.equal(customThemeResource?.themePreview?.components?.buttons?.background, "#123456");
assert.equal(customThemeResource?.themePreview?.components?.buttons?.borderStyle, "dashed");
assert.equal(Object.hasOwn(customThemeResource.themePreview, "customCss"), false,
  "Theme preview metadata must exclude custom CSS so previewing a theme never executes imported styles.");

const fontsPage = await nexusProvider.list({ type: "font", limit: 10 });
assert.equal(fontsPage.total, 4, "The Library exposes the native font stacks used by the NEXUS UI.");
const interFont = fontsPage.items.find(item => item.id === "builtin-font:inter");
assert.ok(interFont && interFont.kind === "style" && interFont.tags.includes("fonte"));
assert.equal(interFont.folder, "assets-fontes",
  "Native font metadata must be classified in the global assets Fonts folder.");
assert.equal(interFont.libraryFolderId, "nexus-base-assets-fontes");
const folderFonts = await nexusProvider.list({ libraryFolderId: "nexus-base-assets-fontes", limit: 10 });
assert.equal(folderFonts.total, 4, "All native font stacks must appear directly in the canonical Fonts folder.");
assert.ok(folderFonts.items.every(item => item.libraryFolderId === "nexus-base-assets-fontes"));
const folderThemes = await nexusProvider.list({ libraryFolderId: "nexus-base-nexus-temas", limit: 30 });
assert.ok(folderThemes.items.some(item => item.reference?.collection === "themes" && item.reference.id === "theme-preview"),
  "Personal theme profiles and built-in themes must share the canonical Themes folder.");

const systemFont = fontsPage.items.find(item => item.reference?.key === "system-ui");
assert.equal(systemFont?.fontFamily, "system-ui, sans-serif");
const serifFont = await nexusProvider.resolve({ providerId: "nexus-library", builtin: "font", key: "serif" });
assert.equal(serifFont.family, "serif");
const monoFont = await nexusProvider.resolve({ providerId: "nexus-library", builtin: "font", key: "monospace" });
assert.match(monoFont.family, /ui-monospace/);
const resolvedInter = await nexusProvider.resolve({ providerId: "nexus-library", builtin: "font", key: "inter" });
assert.equal(resolvedInter.family, '"Inter", system-ui, sans-serif', "Font resources resolve to their documented CSS family stack.");

const nextNexusPage = await nexusProvider.list({ limit: 2, cursor: nexusPage.nextCursor });
assert.equal(nextNexusPage.items.length, 2);
assert.equal(nextNexusPage.hasMore, true);
assert.equal(nextNexusPage.nextCursor, 4);
const behaviorPage = await nexusProvider.list({ kind: "logic", type: "behavior" });
assert.equal(behaviorPage.items.length, 1);
assert.equal(behaviorPage.items[0].kind, "logic");
const taggedNexusPage = await nexusProvider.list({ tags: ["recurso"] });
assert.ok(taggedNexusPage.items.length >= 1);
assert.ok(taggedNexusPage.items.every(item => item.tags.some(tag => tag.toLocaleLowerCase() === "recurso")),
  "Tag filtering must happen at the provider before pagination.");
const personalNexusPage = await nexusProvider.list({ origin: "personal" });
assert.ok(personalNexusPage.items.length > 0);
assert.ok(personalNexusPage.items.every(item => item.origin === "personal"),
  "Origin filtering must distinguish personal definitions from built-in resources.");

const structuredFontPage = await nexusProvider.list({
  query: "name:inter type:font source:core folder:assets-fontes tag:tipografia"
});
assert.equal(structuredFontPage.total, 1,
  "The NEXUS provider must apply the shared structured query before pagination.");
assert.equal(structuredFontPage.items[0].id, "builtin-font:inter");
const accentInsensitivePage = await nexusProvider.list({
  query: "name:regiao source:personal tag:mapa"
});
assert.equal(accentInsensitivePage.total, 1,
  "Structured search must ignore accents consistently with the shared parser.");
assert.equal(accentInsensitivePage.items[0].id, "media:media-map");
const freeTextTagPage = await nexusProvider.list({ query: "tipografia" });
assert.equal(freeTextTagPage.total, 4,
  "Tags remain searchable through global free-text search.");
const excludedFontPage = await nexusProvider.list({ query: "name:inter -tag:fonte" });
assert.equal(excludedFontPage.total, 0,
  "Negative qualifiers must be applied by the NEXUS provider before pagination.");

const component = await nexusProvider.resolve({
  providerId: "nexus-library",
  collection: "components",
  id: "component-health"
});
assert.equal(component.payload.settings.currentPath, "resources.vitality.value");
const componentReference = { providerId: "nexus-library", collection: "components", id: "component-health" };
assert.deepEqual(nexusProvider.getActions(componentReference).map(action => action.id), ["edit-metadata", "duplicate", "delete"]);
const metadataResult = await nexusProvider.executeAction("edit-metadata", componentReference, {
  name: "Indicador de vitalidade",
  description: "Metadados atualizados",
  tags: ["ficha", "vitalidade"]
});

assert.equal(metadataResult.entry.name, "Indicador de vitalidade");
const thumbnailResult = await nexusProvider.executeAction("edit-metadata", componentReference, metadataResult.entry, {
  name: metadataResult.entry.name,
  description: metadataResult.entry.description,
  tags: metadataResult.entry.tags,
  thumbnail: "assets/library/custom-preview.webp"
});
assert.equal(thumbnailResult.entry.thumbnail, "assets/library/custom-preview.webp");
await assert.rejects(
  nexusProvider.executeAction("edit-metadata", componentReference, thumbnailResult.entry, {
    name: thumbnailResult.entry.name, thumbnail: "javascript:alert(1)"
  }),
  /URL HTTP\(S\) válida ou um caminho relativo seguro/
);
const themePreviewProvider = createNexusLibraryProvider({
  getUser: () => user,
  catalog: { assets: [], themes: [{ id: "preview-theme", name: "Tema de teste", palette: { panel: "#123456", accent: "#abcdef", unsafe: "red" } }] }
});
const themePreview = (await themePreviewProvider.list({ kind: "theme" })).items.find(item => item.reference?.key === "preview-theme");
assert.deepEqual(themePreview.previewColors, [
  { label: "panel", value: "#123456" }, { label: "accent", value: "#abcdef" }
]);

const duplicateResult = await nexusProvider.executeAction("duplicate", componentReference);
assert.equal(duplicateResult.duplicated, true);
assert.notEqual(duplicateResult.entry.id, "component-health");
assert.equal(duplicateResult.entry.name, "Indicador de vitalidade (cópia)");
const duplicateProperty = await nexusProvider.executeAction("duplicate", { providerId: "nexus-library", collection: "properties", id: "property-strength" });
assert.ok(duplicateProperty.entry.id.startsWith("nexus.personal.property.copy-"),
  "IDs duplicados de propriedades devem usar o tipo singular válido no LogicRegistry.");
const deleteResult = await nexusProvider.executeAction("delete", {
  providerId: "nexus-library",
  collection: "components",
  id: duplicateResult.entry.id
});
assert.equal(deleteResult.deleted, true);
let worldFlows = [{ id: "world-flow-1", name: "Fluxo de sessão", flow: { name: "Fluxo de sessão", triggers: [], conditions: [], actions: [] } }];
const flowProvider = createNexusLibraryProvider({ getUser: () => user, getWorldFlows: () => worldFlows, catalog: { assets: [], themes: [] } });
const worldFlowPage = await flowProvider.list({ origin: "world", type: "flow" });
assert.equal(worldFlowPage.items.length, 1, "World-scoped interaction flows must be visible in the universal catalog.");
assert.equal(worldFlowPage.items[0].reference.collection, "world-flows");
assert.equal((await flowProvider.resolve(worldFlowPage.items[0].reference)).name, "Fluxo de sessão");
worldFlows = [{ id: "world-flow-2", name: "Fluxo atualizado", flow: { name: "Fluxo atualizado", triggers: [], conditions: [], actions: [] } }];
globalThis.Hooks.callAll("updateSetting", { namespace: "nexus", key: "interactionLibrary" });
const refreshedWorldFlowPage = await flowProvider.list({ query: "Fluxo atualizado", origin: "world" });
assert.equal(refreshedWorldFlowPage.items.length, 1, "World setting updates must invalidate the flow metadata index.");

await updateNexusLibraryStore(user, current => {
  current.collections.media.push({ id: "media-new", name: "Trilha ambiente", tags: ["audio"] });
  return current;
});
const refreshedPage = await nexusProvider.list({ query: "Trilha ambiente" });
assert.equal(refreshedPage.items.length, 1,
  "A gravação canônica deve invalidar o índice leve da Biblioteca.");

const bridgeCalls = [];
const documentBridge = {
  supportsStableSort: true,
  types: { actors: {}, items: {}, scenes: {}, journals: {}, macros: {}, playlists: {}, tables: {}, cards: {} },
  async list(options) {
    bridgeCalls.push(options);
    const records = [
      { uuid: "Actor.abc", type: "actors", name: "Aventureiro", img: "actor.webp", folder: "Personagens", isCompendium: false },
      { uuid: "Macro.def", type: "macros", name: "Preparar sessão", img: "", folder: "Ferramentas", isCompendium: false },
      { uuid: "Scene.xyz", type: "scenes", name: "Sala de jogo", img: "scene.webp", folder: "Cenas", isCompendium: false }
    ];
    const filtered = records.filter(record =>
      (options.type === "all" || options.type === record.type) &&
      record.name.toLocaleLowerCase().includes(options.query)
    );
    filtered.sort((left, right) => left.name.localeCompare(right.name));
    const items = filtered.slice(options.offset, options.offset + options.limit);
    return {
      items,
      total: filtered.length,
      hasMore: options.offset + items.length < filtered.length,
      errors: []
    };
  },
  async resolve(reference) {
    return { uuid: reference.uuid, documentName: "Actor", name: "Documento resolvido" };
  },
  reference(document) {
    const record = [
      { uuid: "Actor.abc", type: "actors", name: "Aventureiro", img: "actor.webp", folder: "Personagens", isCompendium: false },
      { uuid: "Macro.def", type: "macros", name: "Preparar sessão", img: "", folder: "Ferramentas", isCompendium: false },
      { uuid: "Scene.xyz", type: "scenes", name: "Sala de jogo", img: "scene.webp", folder: "Cenas", isCompendium: false }
    ].find(item => item.uuid === document.uuid);
    if (!record) throw new Error("Documento não encontrado.");
    return record;
  }
};

const foundryProvider = createFoundryLibraryProvider({ documentBridge });
const foundryPage = await foundryProvider.list({ kind: "document", limit: 1 });
assert.equal(foundryPage.items[0].kind, "document");
assert.equal(foundryPage.items[0].reference.uuid, "Actor.abc");
assert.equal(foundryPage.hasMore, true);
assert.equal(bridgeCalls[0].compendiumIds.length, 0,
  "Compêndios não devem ser varridos automaticamente.");
const foundryResolved = await foundryProvider.resolve(foundryPage.items[0].reference);
assert.equal(foundryResolved.name, "Documento resolvido");
const favoritePage = await foundryProvider.list({ kind: "document", ids: ["Scene.xyz"] });
assert.equal(favoritePage.items.length, 1, "Referências favoritas devem ser resolvidas mesmo fora da primeira página.");
assert.equal(favoritePage.items[0].reference.uuid, "Scene.xyz");
assert.equal(favoritePage.hasMore, false);

const favoriteQualified = await foundryProvider.list({
  kind: "document",
  ids: ["Scene.xyz"],
  query: "source:world tag:world type:scenes folder:cenas name:sala"
});
assert.equal(favoriteQualified.total, 1,
  "Referenced Foundry documents must apply the same structured query as catalog pages.");
const favoriteExcluded = await foundryProvider.list({
  kind: "document",
  ids: ["Scene.xyz"],
  query: "name:inexistente"
});
assert.equal(favoriteExcluded.total, 0,
  "A referenced Foundry resource must not bypass the active text query.");

const pagedReferenceRecords = new Map(Array.from({ length: 5 }, (_, index) => {
  const uuid = `Actor.page-${index}`;
  return [uuid, {
    uuid, type: "actors", documentName: "Actor", documentType: "",
    name: `Personagem ${index}`, img: "", isCompendium: false
  }];
}));
const pagedReferenceProvider = createFoundryLibraryProvider({
  documentBridge: {
    supportsStableSort: true,
    types: { actors: {} },
    async list() { return { items: [], total: 0, hasMore: false, errors: [] }; },
    async resolve({ uuid }) {
      const record = pagedReferenceRecords.get(uuid);
      if (!record) throw new Error("missing");
      return record;
    },
    reference(document) { return document; }
  }
});
const referenceIds = [...pagedReferenceRecords.keys()];
const referencePageOne = await pagedReferenceProvider.list({ ids: referenceIds, limit: 2 });
const referencePageTwo = await pagedReferenceProvider.list({ ids: referenceIds, limit: 2, cursor: referencePageOne.nextCursor });
const referencePageThree = await pagedReferenceProvider.list({ ids: referenceIds, limit: 2, cursor: referencePageTwo.nextCursor });
assert.deepEqual(referencePageOne.items.map(item => item.id), referenceIds.slice(0, 2));
assert.equal(referencePageOne.total, 5);
assert.equal(referencePageOne.hasMore, true);
assert.deepEqual(referencePageTwo.items.map(item => item.id), referenceIds.slice(2, 4));
assert.equal(referencePageTwo.hasMore, true);
assert.deepEqual(referencePageThree.items.map(item => item.id), referenceIds.slice(4));
assert.equal(referencePageThree.hasMore, false);
assert.equal(new Set([...referencePageOne.items, ...referencePageTwo.items, ...referencePageThree.items].map(item => item.id)).size, 5,
  "Foundry references must paginate without dropping or repeating resources.");

const pagedReferenceRegistry = createLibraryResourceRegistry();
pagedReferenceRegistry.register(pagedReferenceProvider);
const pagedReferenceQuery = referenceIds.map(id => ({ providerId: "foundry-documents", id }));
let registryReferenceCursor = {};
const registryReferenceNames = [];
let registryReferencePage;
do {
  registryReferencePage = await pagedReferenceRegistry.list({
    references: pagedReferenceQuery,
    limit: 2,
    cursor: registryReferenceCursor
  });
  registryReferenceNames.push(...registryReferencePage.items.map(item => item.name));
  registryReferenceCursor = registryReferencePage.cursor;
} while (registryReferencePage.hasMore);
assert.deepEqual(registryReferenceNames, [
  "Personagem 0", "Personagem 1", "Personagem 2", "Personagem 3", "Personagem 4"
]);
assert.equal(new Set(registryReferenceNames).size, 5,
  "The registry must carry Foundry reference cursors across global pages.");

const largeReferenceRecords = new Map(Array.from({ length: 501 }, (_, index) => {
  const uuid = `Actor.large-${index}`;
  return [uuid, {
    uuid, type: "actors", documentName: "Actor", documentType: "",
    name: `Grande ${String(index).padStart(3, "0")}`, img: "", isCompendium: false
  }];
}));
const largeReferenceProvider = createFoundryLibraryProvider({
  documentBridge: {
    supportsStableSort: true,
    types: { actors: {} },
    async list() { return { items: [], total: 0, hasMore: false, errors: [] }; },
    async resolve({ uuid }) {
      const record = largeReferenceRecords.get(uuid);
      if (!record) throw new Error("missing");
      return record;
    },
    reference(document) { return document; }
  }
});
const largeReferenceRegistry = createLibraryResourceRegistry();
largeReferenceRegistry.register(largeReferenceProvider);
const largeReferencePage = await largeReferenceRegistry.list({
  references: [...largeReferenceRecords.keys()].map(id => ({ providerId: "foundry-documents", id })),
  limit: 1
});
assert.equal(largeReferencePage.total, 501,
  "Folder/reference queries must not silently truncate after the previous 500-reference ceiling.");
assert.equal(largeReferencePage.items.length, 1);
assert.equal(largeReferencePage.hasMore, true);

const registry = createLibraryResourceRegistry();
registry.register(nexusProvider);
registry.register(foundryProvider);
assert.throws(() => registry.register(nexusProvider), /já registrado/);

const structuredUnifiedPage = await registry.list({
  query: "name:inter type:font source:core folder:assets-fontes tag:tipografia"
});
assert.equal(structuredUnifiedPage.total, 1,
  "The registry must preserve the shared query contract after provider normalization.");
assert.equal(structuredUnifiedPage.items[0].id, "builtin-font:inter");

const folderFontPage = await registry.list({ libraryFolderId: "nexus-base-assets-fontes", limit: 10 });
assert.equal(folderFontPage.total, 4,
  "The unified registry must list all default font resources without a personal shortcut.");
const folderThemePage = await registry.list({ libraryFolderId: "nexus-base-nexus-temas", limit: 30 });
assert.ok(folderThemePage.items.some(item => item.reference?.id === "theme-preview"),
  "The unified registry must discover default-folder resources without explicit personal assignments.");
const unifiedPage = await registry.list({ limit: 2 });
assert.equal(unifiedPage.items.length, 2,
  "O registro deve devolver uma página global, não concatenar páginas independentes dos providers.");
assert.equal(unifiedPage.sortComplete, true,
  "Os providers nativos declaram ordenação estável e permitem mesclagem global.");
assert.deepEqual(unifiedPage.sources.map(source => source.providerId).sort(),
  ["foundry-documents", "nexus-library"]);
assert.equal(unifiedPage.hasMore, true);
assert.ok(unifiedPage.cursor["nexus-library"] !== undefined);
assert.ok(unifiedPage.cursor["foundry-documents"] !== undefined);

const foundryOnly = await registry.list({ source: "foundry-documents", type: "actors" });
assert.ok(foundryOnly.items.every(item => item.type === "actors"));
const worldTagged = await registry.list({ tags: ["world"], source: "foundry-documents" });
assert.ok(worldTagged.items.length > 0);
assert.ok(worldTagged.items.every(item => item.tags.includes("world")));
const foundryWorldOnly = await registry.list({ origin: "world", source: "foundry-documents" });
assert.ok(foundryWorldOnly.items.length > 0);
assert.ok(foundryWorldOnly.items.every(item => item.origin === "world"));
const resolved = await registry.resolve(
  foundryOnly.items[0].reference,
  foundryOnly.items[0]
);
assert.equal(resolved.name, "Documento resolvido");
assert.deepEqual(registry.getActions(foundryOnly.items[0].reference).map(action => action.id), ["open"]);
await assert.rejects(registry.executeAction("delete", foundryOnly.items[0].reference), /não oferece operações|não está disponível/);
const referencedPage = await registry.list({
  references: [
    { providerId: "nexus-library", id: "components:component-health" },
    { providerId: "foundry-documents", id: "Scene.xyz" }
  ],
  limit: 10
});
assert.equal(referencedPage.items.length, 2, "A consulta por referências deve buscar itens de qualquer posição do catálogo.");
assert.deepEqual(referencedPage.items.map(item => item.providerId).sort(), ["foundry-documents", "nexus-library"]);

const filteredFoundryReference = await registry.list({
  query: "source:world tag:world type:scenes name:sala",
  references: [{ providerId: "foundry-documents", id: "Scene.xyz" }]
});
assert.equal(filteredFoundryReference.total, 1);
const excludedFoundryReference = await registry.list({
  query: "name:inexistente",
  references: [{ providerId: "foundry-documents", id: "Scene.xyz" }]
});
assert.equal(excludedFoundryReference.total, 0);

const sortedRegistry = createLibraryResourceRegistry();
const sortedProvider = (id, names) => ({
  id,
  supportsStableSort: true,
  list: async ({ limit = 2, cursor = null, sortMode = "name-asc" } = {}) => {
    const offset = Number(cursor?.offset ?? 0);
    const ordered = sortMode === "name-desc" ? [...names].reverse() : [...names];
    const items = ordered.slice(offset, offset + limit).map((name, index) => ({
      id: `${id}-${offset + index}`, kind: "asset", type: "test", name, reference: {}
    }));
    return {
      items,
      total: names.length,
      hasMore: offset + items.length < names.length,
      nextCursor: { offset: offset + items.length }
    };
  }
});
sortedRegistry.register(sortedProvider("provider-alpha", ["A", "C", "E", "G"]));
sortedRegistry.register(sortedProvider("provider-beta", ["B", "D", "F", "H"]));
const sortedPages = [];
let sortedCursor = {};
let sortedResult;
do {
  sortedResult = await sortedRegistry.list({ limit: 3, cursor: sortedCursor, sortMode: "name-asc" });
  sortedPages.push(...sortedResult.items.map(item => item.name));
  sortedCursor = sortedResult.cursor;
} while (sortedResult.hasMore);
assert.deepEqual(sortedPages, ["A", "B", "C", "D", "E", "F", "G", "H"],
  "The registry must globally merge provider pages and retain unconsumed lookahead items.");
assert.equal(new Set(sortedPages).size, sortedPages.length,
  "Global pagination must neither repeat nor drop buffered resources.");
assert.equal(sortedResult.sortComplete, true);
assert.equal(sortedResult.total, 8);
let descendingCursor = {};
const descendingNames = [];
do {
  const descendingPage = await sortedRegistry.list({ limit: 3, cursor: descendingCursor, sortMode: "name-desc" });
  descendingNames.push(...descendingPage.items.map(item => item.name));
  descendingCursor = descendingPage.cursor;
  if (!descendingPage.hasMore) break;
} while (true);
assert.deepEqual(descendingNames, ["H", "G", "F", "E", "D", "C", "B", "A"],
  "The selected sort direction must be forwarded consistently to every provider.");

const brokenRegistry = createLibraryResourceRegistry();
brokenRegistry.register({
  id: "provider-broken",
  list: async () => { throw new Error("fonte indisponível"); }
});
brokenRegistry.register({
  id: "provider-good",
  list: async () => [{ id: "good:1", kind: "asset", type: "test", name: "Disponível", reference: {} }]
});
const partial = await brokenRegistry.list();
assert.equal(partial.items.length, 1);
assert.equal(partial.errors[0].message, "fonte indisponível");
assert.equal(partial.sortComplete, false,
  "A registry must not claim a complete global sort when a provider is not sort-capable or fails.");

const moduleFolderRegistry = createLibraryResourceRegistry();
let requestedModuleFolder = "";
moduleFolderRegistry.register({
  id: "nexus-class-addon",
  origin: "module",
  list: async ({ libraryFolderId = "" } = {}) => {
    requestedModuleFolder = libraryFolderId;
    const items = [
      { id: "class-chronomancer", kind: "document", type: "feature", name: "Cronomante", libraryFolderId: "nexus-base-itens-classes", reference: { providerId: "nexus-class-addon", id: "class-chronomancer" } },
      { id: "extra-companion", kind: "document", type: "feature", name: "Companheiro", libraryFolderId: "nexus-base-itens-especiais", reference: { providerId: "nexus-class-addon", id: "extra-companion" } }
    ];
    const filtered = libraryFolderId ? items.filter(item => item.libraryFolderId === libraryFolderId) : items;
    return { items: filtered, total: filtered.length, hasMore: false, nextCursor: null };
  }
});
const moduleClasses = await moduleFolderRegistry.list({ libraryFolderId: "nexus-base-itens-classes" });
assert.equal(requestedModuleFolder, "nexus-base-itens-classes");
assert.deepEqual(moduleClasses.items.map(item => item.id), ["class-chronomancer"]);
assert.equal(moduleClasses.items[0].libraryFolderId, "nexus-base-itens-classes",
  "Module resources can declare their canonical Library destination by stable folder ID.");

const defaults = createDefaultLibraryResourceRegistry({
  getUser: () => user,
  documentBridge,
  catalog: { assets: [], themes: [] }
});
assert.deepEqual(defaults.getProviders().map(provider => provider.id).sort(),
  ["foundry-documents", "nexus-library"]);

console.log("Universal Library Resource Registry: OK");


// A dependent may be saved while a delete action is waiting in the per-user write queue.
// The delete must inspect the latest snapshot inside its own serialized transaction.
{
  const raceStore = createEmptyNexusLibraryStore();
  raceStore.collections.components.push({ id: "component-race", name: "Componente em uso" });
  const raceUser = {
    libraryStore: raceStore,
    getFlag(scope, key) {
      if (scope !== "nexus") return undefined;
      if (key === "libraryThemeFontReset155") return true;
      if (key === "libraryStore") return this.libraryStore;
      return undefined;
    },
    async setFlag(scope, key, value) {
      if (scope === "nexus" && key === "libraryStore") this.libraryStore = value;
      return value;
    }
  };
  const raceProvider = createNexusLibraryProvider({ getUser: () => raceUser, catalog: { assets: [], themes: [] } });
  let releaseWrite;
  const writeGate = new Promise(resolve => { releaseWrite = resolve; });
  const dependentWrite = updateNexusLibraryStore(raceUser, async latest => {
    await writeGate;
    latest.collections.components.push({ id: "dependent-race", dependencies: ["component-race"] });
    return latest;
  });
  const deletion = raceProvider.executeAction("delete", {
    providerId: "nexus-library", collection: "components", id: "component-race"
  });
  releaseWrite();
  await dependentWrite;
  await assert.rejects(deletion, /dependências/);
  assert.ok(raceUser.libraryStore.collections.components.some(entry => entry.id === "component-race"),
    "A resource with a newly saved dependent must survive the stale delete request.");
}


// Duplicate actions must clone the latest resource snapshot, not a stale pre-queue copy.
{
  const duplicateStore = createEmptyNexusLibraryStore();
  duplicateStore.collections.components.push({ id: "component-duplicate-race", name: "Nome original" });
  const duplicateUser = {
    libraryStore: duplicateStore,
    getFlag(scope, key) {
      if (scope !== "nexus") return undefined;
      if (key === "libraryThemeFontReset155") return true;
      if (key === "libraryStore") return this.libraryStore;
      return undefined;
    },
    async setFlag(scope, key, value) {
      if (scope === "nexus" && key === "libraryStore") this.libraryStore = value;
      return value;
    }
  };
  const duplicateProvider = createNexusLibraryProvider({ getUser: () => duplicateUser, catalog: { assets: [], themes: [] } });
  let releaseWrite;
  const writeGate = new Promise(resolve => { releaseWrite = resolve; });
  const renameWrite = updateNexusLibraryStore(duplicateUser, async latest => {
    await writeGate;
    latest.collections.components.find(entry => entry.id === "component-duplicate-race").name = "Nome atualizado";
    return latest;
  });
  const duplication = duplicateProvider.executeAction("duplicate", {
    providerId: "nexus-library", collection: "components", id: "component-duplicate-race"
  });
  releaseWrite();
  await renameWrite;
  const duplicated = await duplication;
  assert.equal(duplicated.entry.name, "Nome atualizado (cópia)");
}


// Base/Shared definitions and References are visible and actionable in the Explorer.
{
  const flags = new Map([["libraryThemeFontReset155", true]]);
  const resourceUser = {
    getFlag(scope, key) { return scope === "nexus" ? flags.get(key) : undefined; },
    async setFlag(scope, key, value) { if (scope === "nexus") flags.set(key, value); return value; }
  };
  const resourceRepository = createLibraryResourceRepository({ getUser: () => resourceUser });
  const base = await resourceRepository.createBase({
    id: "registry-base", kind: "document", type: "text", name: "Modelo de registro",
    content: { text: "Original" }
  });
  const shared = await resourceRepository.createShared(base.id, { id: "registry-shared" });
  const previousGame = globalThis.game;
  globalThis.game = { nexus: { library: { resources: resourceRepository } }, user: { isGM: true } };
  try {
    const provider = createNexusLibraryProvider({ getUser: () => resourceUser });
    const page = await provider.list({ type: "text", limit: 20 });
    const baseResource = page.items.find(item => item.reference?.collection === "resource-definitions" && item.reference.id === base.id);
    const sharedResource = page.items.find(item => item.reference?.collection === "resource-definitions" && item.reference.id === shared.id);
    assert.ok(baseResource);
    assert.ok(sharedResource);
    assert.deepEqual(provider.getActions(baseResource.reference).map(action => action.id),
      ["create-shared", "derive-independent", "create-reference", "delete-definition"]);
    const createdReference = await provider.executeAction("create-reference", baseResource.reference);
    assert.ok(createdReference.reference.id);
    const referenceResource = (await provider.list({ type: "text", limit: 20 })).items.find(
      item => item.reference?.collection === "resource-references" && item.reference.id === createdReference.reference.id
    );
    assert.ok(referenceResource);
    assert.equal((await provider.resolve(referenceResource.reference)).content.text, "Original");
    const derived = await provider.executeAction("derive-independent", sharedResource.reference);
    assert.equal(derived.definition.mode, "base");
    assert.notEqual(derived.definition.id, shared.id);
  } finally {
    if (previousGame === undefined) delete globalThis.game;
    else globalThis.game = previousGame;
  }
}
