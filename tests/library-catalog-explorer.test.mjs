import test from "node:test";
import assert from "node:assert/strict";
import { getLibraryPreviewScale, getLibraryPreviewRenderer } from "../scripts/library/preview-renderer.js";
import { getLibraryCatalogResourceKey, getLibraryCatalogPreferenceReference, getLibraryTypeFilterOption, resolveLibrarySmartViewPage, sortLibraryRecentResources, retainVisibleLibrarySelection, mergeLibraryResourcePages, formatLibraryCatalogCount, createLibraryEventScope, getLibraryTabIndexForKey, populateLibraryCompendiumSelect, getLibraryResourceIcon, getLibraryResourcePreviewModel, getLibraryMediaInsertionSource, getLibraryThemePreviewColors, getLibraryThemePreviewTokens, getLibraryResourceBarCardPreviewModel, getLibraryFolderPath, createLibraryResourceDragPayload, cloneLibraryPageForFiltering } from "../scripts/library/catalog-explorer.js";

assert.equal(
  getLibraryCatalogResourceKey({
    providerId: "nexus-library",
    id: "components:abc",
    reference: { providerId: "nexus-library", collection: "components", id: "abc" }
  }),
  "components:abc",
  "Personal NEXUS entries must retain compatibility with existing collection preferences."
);

assert.equal(
  getLibraryCatalogResourceKey({
    providerId: "foundry-documents",
    id: "Actor.123",
    reference: { providerId: "foundry-documents", uuid: "Actor.123" }
  }),
  "foundry-documents:Actor.123",
  "Foundry documents must use stable UUID-based preference keys."
);

assert.equal(
  getLibraryCatalogResourceKey({
    providerId: "nexus-library",
    id: "builtin:asset-1",
    reference: { providerId: "nexus-library", builtin: "asset", key: "asset-1" }
  }),
  "nexus-library:builtin:asset-1",
  "Built-in resources must have a stable provider-scoped key."
);

assert.deepEqual(
  getLibraryCatalogPreferenceReference("components:abc"),
  { providerId: "nexus-library", id: "components:abc" },
  "Legacy collection keys must resolve through the NEXUS provider."
);
assert.deepEqual(
  getLibraryCatalogPreferenceReference("foundry-documents:Actor.abc"),
  { providerId: "foundry-documents", id: "Actor.abc" },
  "Foundry preferences must resolve by UUID, not by the current catalog page."
);
assert.deepEqual(
  getLibraryCatalogPreferenceReference("nexus-library:builtin:asset-1"),
  { providerId: "nexus-library", id: "builtin:asset-1" },
  "Built-in resources must retain their full provider-scoped identifier."
);
assert.equal(getLibraryCatalogPreferenceReference("invalid"), null);

console.log("Library catalog Explorer identity tests passed.");
test("type filter suggestions display the same canonical value that the query submits", () => {
  assert.deepEqual(getLibraryTypeFilterOption({ type: "items", documentType: "weapon" }), {
    value: "items", label: "items"
  });
  assert.deepEqual(getLibraryTypeFilterOption({ type: "font" }), { value: "font", label: "font" });
  assert.equal(getLibraryTypeFilterOption({ type: "" }), null);
});



test("folder filtering copies immutable provider pages into a writable view", () => {
  const frozenPage = Object.freeze({
    items: Object.freeze([{ id: "theme-1" }, { id: "font-1" }]),
    total: 2,
    hasMore: false
  });
  const localPage = cloneLibraryPageForFiltering(frozenPage);
  assert.notEqual(localPage, frozenPage);
  assert.notEqual(localPage.items, frozenPage.items);
  assert.doesNotThrow(() => {
    localPage.items = localPage.items.filter(item => item.id === "theme-1");
    localPage.total = localPage.items.length;
  });
  assert.deepEqual(localPage.items.map(item => item.id), ["theme-1"]);
  assert.equal(frozenPage.items.length, 2, "The immutable provider snapshot must remain unchanged.");
});

test("compendium selector exposes only packs allowed by Foundry permissions", () => {
  const previousGame = globalThis.game;
  const previousConst = globalThis.CONST;
  const previousDocument = globalThis.document;
  try {
    const user = { isGM: false };
    const allowed = {
      collection: "world.public", documentName: "JournalEntry", visible: true,
      metadata: { label: "Público" },
      testUserPermission: (candidate, level) => candidate === user && level === 2
    };
    const denied = {
      collection: "world.private", documentName: "JournalEntry", visible: true,
      metadata: { label: "Privado" },
      testUserPermission: () => false
    };
    const unchecked = {
      collection: "world.unknown", documentName: "JournalEntry", visible: true,
      metadata: { label: "Sem verificação" }
    };
    const hidden = {
      collection: "world.hidden", documentName: "JournalEntry", visible: false,
      metadata: { label: "Oculto" },
      testUserPermission: () => true
    };
    globalThis.game = { user, packs: { contents: [allowed, denied, unchecked, hidden] } };
    globalThis.CONST = { DOCUMENT_OWNERSHIP_LEVELS: { OBSERVER: 2 } };
    globalThis.document = { createElement: tag => ({ tagName: tag }) };
    const select = {
      children: [],
      replaceChildren() { this.children = []; },
      append(option) { this.children.push(option); }
    };

    const result = populateLibraryCompendiumSelect(select, ["world.public", "world.private"]);
    assert.deepEqual(result, ["world.public"]);
    assert.equal(select.children.length, 1);
    assert.equal(select.children[0].value, "world.public");
    assert.equal(select.children[0].selected, true);
    assert.match(select.children[0].textContent, /Público/);
  } finally {
    if (previousGame === undefined) delete globalThis.game; else globalThis.game = previousGame;
    if (previousConst === undefined) delete globalThis.CONST; else globalThis.CONST = previousConst;
    if (previousDocument === undefined) delete globalThis.document; else globalThis.document = previousDocument;
  }
});

test("GM can select visible supported compendiums without a player permission check", () => {
  const previousGame = globalThis.game;
  const previousDocument = globalThis.document;
  try {
    globalThis.game = {
      user: { isGM: true },
      packs: { contents: [{ collection: "world.gm", documentName: "Macro", visible: true }] }
    };
    globalThis.document = { createElement: tag => ({ tagName: tag }) };
    const select = { children: [], replaceChildren() { this.children = []; }, append(option) { this.children.push(option); } };
    assert.deepEqual(populateLibraryCompendiumSelect(select), ["world.gm"]);
  } finally {
    if (previousGame === undefined) delete globalThis.game; else globalThis.game = previousGame;
    if (previousDocument === undefined) delete globalThis.document; else globalThis.document = previousDocument;
  }
});


assert.equal(getLibraryResourceIcon({ kind: "document", type: "actors" }), "fa-solid fa-user");
assert.equal(getLibraryResourceIcon({ kind: "logic", type: "rule" }), "fa-solid fa-scale-balanced");

assert.equal(getLibraryResourceIcon({ kind: "media" }), "fa-solid fa-photo-film");


const imageResource = { kind: "media", reference: { collection: "media" }, thumbnail: "maps/region.webp", name: "Mapa" };
const imagePreview = getLibraryResourcePreviewModel(imageResource, { path: "maps/region.webp", mimeType: "image/webp" });
assert.equal(imagePreview.mediaType, "image");
assert.equal(getLibraryMediaInsertionSource(imageResource, { path: "maps/region.webp", mimeType: "image/webp" }), "maps/region.webp");
assert.equal(getLibraryMediaInsertionSource(imageResource, { path: "maps/region.svg", mimeType: "image/svg+xml" }), "");
assert.equal(getLibraryMediaInsertionSource(imageResource, { path: "javascript:alert(1)", mimeType: "image/png" }), "");

const audioPreview = getLibraryResourcePreviewModel({ kind: "media", reference: { collection: "media" } }, { path: "audio/theme.ogg", mimeType: "audio/ogg" });
assert.equal(audioPreview.mediaType, "audio");
assert.equal(getLibraryResourcePreviewModel({ kind: "media", reference: { collection: "media" } }, { path: "data:image/png;base64,AAAA" }).mediaType, "unsupported");

const logicPreview = getLibraryResourcePreviewModel({ kind: "logic", type: "flow" }, { payload: { triggers: [{}], conditions: [{}, {}], actions: [{}, {}, {}] } });
assert.equal(logicPreview.details.find(([label]) => label === "Ações")[1], "3");


test("theme detail previews expose only known, safe palette colors", () => {
  assert.deepEqual(
    getLibraryThemePreviewColors({
      palette: {
        canvasColor: "#101820",
        cardColor: "#223344",
        highlightColor: "#abc",
        buttonColor: "url(javascript:alert(1))",
        unknownColor: "#ffffff"
      }
    }),
    [
      { label: "Canvas", value: "#101820" },
      { label: "Cartão", value: "#223344" },
      { label: "Destaque", value: "#abc" },
      { label: "Unknown Color", value: "#ffffff" }
    ]
  );
  assert.deepEqual(getLibraryThemePreviewColors({ palette: { canvasColor: "red" } }), []);

assert.deepEqual(
  getLibraryThemePreviewTokens([
    { key: "panel", label: "Painel", value: "#282018" },
    { key: "surface", label: "Superfície", value: "#3b2e20" },
    { key: "text", label: "Texto", value: "#f0e3c7" },
    { key: "accent", label: "Acento", value: "#85663f" },
    { key: "highlight", label: "Destaque", value: "#d7aa59" },
    { key: "button", label: "Botão", value: "#77532c" }
  ]),
  {
    canvas: "#171f2a", panel: "#282018", surface: "#3b2e20", input: "#111b27",
    border: "#3c5067", text: "#f0e3c7", muted: "#9aadc2", hover: "#2a3d52",
    scroll: "#111923", windowHeader: "#223246", windowContent: "#192431", menu: "#202f40",
    placeholder: "#91a6bd", resourceButton: "#315b7d", card: "#273443",
    accent: "#85663f", highlight: "#d7aa59", button: "#77532c"
  },
  "Theme preview tokens must resolve by canonical palette key, not localized label or fallback."
);
assert.deepEqual(
  getLibraryResourceBarCardPreviewModel({ kind: "component", type: "asset-meter", name: "Barra de recurso" }),
  { type: "assetmeter", label: "Barra de recurso", current: 32, max: 40, percent: 80, configured: false }
);
assert.deepEqual(
  getLibraryResourceBarCardPreviewModel(
    { kind: "component", type: "pv-ring", name: "Pontos de Vida" },
    { type: "pv-ring", settings: { label: "PV", previewCurrent: 15, previewMax: 20 } }
  ),
  { type: "pvring", label: "PV", current: 15, max: 20, percent: 75, configured: true }
);
for (const type of ["pv", "pm", "pe", "pv-bar", "pm-bar", "pe-bar", "pv-ring", "pm-ring", "pe-ring", "resource-meter", "asset-meter", "resource-bar", "sheet-resource"]) {
  assert.ok(getLibraryResourceBarCardPreviewModel({ kind: "component", type }), type + " must have a resource preview");
}
assert.deepEqual(
  getLibraryResourceBarCardPreviewModel(
    { kind: "component", type: "sheet-resource", name: "Indicador" },
    { type: "sheet-resource", settings: { sheetContent1: "Fôlego", previewCurrent: 10, previewMax: 25 } }
  ),
  { type: "sheetresource", label: "Fôlego", current: 10, max: 25, percent: 40, configured: true }
);
assert.equal(getLibraryResourceBarCardPreviewModel({ kind: "component", type: "asset-text" }), null);

});

test("component inspector preview model carries safe appearance data", () => {
  const preview = getLibraryResourcePreviewModel(
    { kind: "component", type: "asset-meter", name: "Barra de recurso", reference: { collection: "components", id: "meter" } },
    { type: "asset-meter", settings: { label: "PV", previewCurrent: 18, previewMax: 30, w: 220, h: 58 } }
  );
  assert.equal(preview.kind, "component");
  assert.equal(preview.preview.label, "PV");
  assert.equal(preview.preview.current, 18);
  assert.equal(preview.preview.max, 30);
  assert.equal(preview.preview.percent, 60);
  assert.equal(preview.preview.hasConfiguredRange, true);
  assert.equal(preview.summary, "asset-meter · 220 × 58 px");
  const unsafe = getLibraryResourcePreviewModel(
    { kind: "component", type: "asset-image", name: "Imagem", reference: { collection: "components", id: "image" } },
    { type: "asset-image", settings: { src: "javascript:alert(1)" } }
  );
  assert.equal(unsafe.preview.source, "");
});

test("component resource previews normalize invalid ranges and never expose NaN percentages", () => {
  const invalid = getLibraryResourcePreviewModel(
    { kind: "component", type: "resource-meter", name: "Recurso" },
    { type: "resource-meter", settings: { previewCurrent: "not-a-number", previewMax: 0 } }
  );
  assert.equal(invalid.preview.current, 32);
  assert.equal(invalid.preview.max, 40);
  assert.equal(invalid.preview.percent, 80);
  assert.equal(invalid.preview.hasConfiguredRange, false);
  const overfilled = getLibraryResourcePreviewModel(
    { kind: "component", type: "pm-bar", name: "Energia" },
    { type: "pm-bar", settings: { previewCurrent: 50, previewMax: 40 } }
  );
  assert.equal(overfilled.preview.percent, 100);
  assert.equal(overfilled.preview.hasConfiguredRange, true);
});


test("sheet component previews mirror the settings consumed by the final actor sheet", () => {
  const resource = getLibraryResourcePreviewModel(
    { kind: "component", type: "sheet-resource", name: "Indicador", reference: { collection: "components", id: "sheet-resource" } },
    { type: "sheet-resource", settings: {
      sheetContent1: "Fôlego", sheetContent2: "⚡", sheetColor: "#39a86b",
      sheetTrackColor: "#101820", sheetOrientation: "vertical",
      previewCurrent: 12, previewMax: 24
    } }
  );
  assert.equal(resource.preview.label, "Fôlego");
  assert.equal(resource.preview.sheetResourceIcon, "⚡");
  assert.equal(resource.preview.resourceColor, "#39a86b");
  assert.equal(resource.preview.resourceTrackColor, "#101820");
  assert.equal(resource.preview.resourceOrientation, "vertical");
  assert.equal(resource.preview.percent, 50);
  assert.equal(resource.preview.labelPosition, "top-left");
  const mana = getLibraryResourcePreviewModel(
    { kind: "component", type: "sheet-resource", name: "Indicador", reference: { collection: "components", id: "mana" } },
    { type: "sheet-resource", settings: { sheetCode: "PM", sheetContent1: "Mana" } }
  );
  assert.equal(mana.preview.resourceColor, "#3979d8");
  assert.equal(mana.preview.sheetResourceIcon, "💧");

  const meter = getLibraryResourcePreviewModel(
    { kind: "component", type: "resource-meter", name: "Medidor", reference: { collection: "components", id: "meter-custom" } },
    { type: "resource-meter", settings: { customLabel: "Carga", resourceLabel: "Energia" } }
  );
  assert.equal(meter.preview.label, "Carga", "customLabel takes precedence just as in the actor component context");
  const customPosition = getLibraryResourcePreviewModel(
    { kind: "component", type: "custom-card", name: "Cartão", reference: { collection: "components", id: "custom-position" } },
    { type: "custom-card", settings: { customLabel: "Resumo", labelPosition: "side-left", sheetColor: "url(javascript:alert(1))" } }
  );
  assert.equal(customPosition.preview.label, "Resumo");
  assert.equal(customPosition.preview.labelPosition, "side-left");
  assert.equal(customPosition.preview.resourceColor, "");

  const defaultMeter = getLibraryResourcePreviewModel(
    { kind: "component", type: "resource-meter", name: "Medidor", reference: { collection: "components", id: "meter-default" } },
    { type: "resource-meter", settings: { resourceLabel: "Energia" } }
  );
  assert.equal(defaultMeter.preview.label, "Energia");
});

test("font resources expose a typographic specimen model using the resolved family", () => {
  const model = getLibraryResourcePreviewModel(
    { kind: "style", type: "font", name: "Inter", reference: { providerId: "nexus-library", builtin: "font", key: "inter" } },
    { name: "Inter", family: '"Inter", system-ui, sans-serif', category: "Interface" }
  );
  assert.equal(model.kind, "font");
  assert.equal(model.family, '"Inter", system-ui, sans-serif');
  assert.equal(model.sample, "Lorem ipsum dolor sit amet");
  assert.match(model.family, /Inter/);
});


const monospacePreview = getLibraryResourcePreviewModel(
  { kind: "style", type: "font", reference: { builtin: "font", key: "monospace" } },
  { family: "ui-monospace, SFMono-Regular, Consolas, monospace", category: "Código" }
);
assert.equal(monospacePreview.kind, "font");
assert.equal(monospacePreview.family, "ui-monospace, SFMono-Regular, Consolas, monospace");
assert.equal(monospacePreview.sample, "Lorem ipsum dolor sit amet",
  "Font specimens must use the resolved font family for both Aa and the longer sample.");


test("smart views paginate by matching resources and preserve the stored key order", async () => {
  const matchingIds = new Set(["item-0", "item-17", "item-34", "item-51", "item-68"]);
  const calls = [];
  const registry = {
    async list({ references, limit }) {
      calls.push({ references: references.length, limit });
      const items = references.map(reference => {
        const id = String(reference.id).split(":").at(-1);
        if (!matchingIds.has(id)) return null;
        return {
          providerId: "nexus-library",
          id,
          name: id,
          reference: { providerId: "nexus-library", collection: "components", id }
        };
      }).filter(Boolean);
      return { items: items.slice(0, limit), total: items.length };
    }
  };
  const keys = Array.from({ length: 75 }, (_, index) => "components:item-" + index);
  const first = await resolveLibrarySmartViewPage({ registry, keys, pageSize: 3 });
  assert.deepEqual(first.items.map(item => item.id), ["item-0", "item-17", "item-34"]);
  assert.equal(first.total, 5);
  assert.equal(first.hasMore, true);
  assert.equal(first.cursor.smartOffset, 36);

  const countCallsBeforeNextPage = calls.filter(call => call.limit === 1).length;
  const second = await resolveLibrarySmartViewPage({
    registry,
    keys,
    offset: first.cursor.smartOffset,
    pageSize: 3,
    loadedCount: first.items.length,
    knownTotal: first.total
  });
  assert.deepEqual(second.items.map(item => item.id), ["item-51", "item-68"]);
  assert.equal(second.total, 5);
  assert.equal(second.hasMore, false);
  assert.equal(calls.filter(call => call.limit === 1).length, countCallsBeforeNextPage,
    "Loading another page must reuse the already calculated smart-view total.");
});

test("smart-view totals count reference collections in bounded batches", async () => {
  const calls = [];
  const registry = {
    async list({ references, limit }) {
      calls.push({ count: references.length, limit });
      const items = references.map(reference => {
        const id = String(reference.id).split(":").at(-1);
        return {
          providerId: "nexus-library",
          id,
          name: id,
          reference: { providerId: "nexus-library", collection: "components", id }
        };
      });
      return { items: items.slice(0, limit), total: items.length };
    }
  };
  const keys = Array.from({ length: 601 }, (_, index) => "components:item-" + index);
  const page = await resolveLibrarySmartViewPage({ registry, keys, pageSize: 30 });
  assert.equal(page.total, 601);
  assert.equal(page.items.length, 30);
  assert.equal(page.hasMore, true);
  assert.deepEqual(calls.filter(call => call.limit === 1).map(call => call.count), [500, 101]);
});


test("Recentes preserva a ordem cronológica mais recente primeiro", () => {
  const resources = [
    { providerId: "foundry-documents", id: "Actor.older", name: "A — antigo" },
    { providerId: "foundry-documents", id: "Actor.newest", name: "Z — recente" },
    { providerId: "foundry-documents", id: "Actor.middle", name: "M — intermediário" }
  ];
  const sorted = sortLibraryRecentResources(resources, [
    "foundry-documents:Actor.newest",
    "foundry-documents:Actor.middle",
    "foundry-documents:Actor.older"
  ]);
  assert.deepEqual(sorted.map(resource => resource.id), ["Actor.newest", "Actor.middle", "Actor.older"]);
});


test("paginação elimina recursos repetidos sem alterar a ordem de chegada", () => {
  const first = [
    { providerId: "foundry-documents", id: "Actor.a", name: "A original" },
    { providerId: "foundry-documents", id: "Actor.b", name: "B" }
  ];
  const next = [
    { providerId: "foundry-documents", id: "Actor.b", name: "B duplicado" },
    { providerId: "foundry-documents", id: "Actor.c", name: "C" }
  ];
  const merged = mergeLibraryResourcePages(first, next);
  assert.deepEqual(merged.map(resource => resource.id), ["Actor.a", "Actor.b", "Actor.c"]);
  assert.equal(merged[1].name, "B", "A primeira ocorrência mantém a identidade e os dados já exibidos.");
  assert.equal(mergeLibraryResourcePages([], next).length, 2);
});

test("seleção múltipla remove referências que deixam de estar visíveis", () => {
  const retained = retainVisibleLibrarySelection(
    new Set(["components:a", "components:b", "foundry-documents:Actor.hidden"]),
    ["components:a", "components:b", "components:c"]
  );
  assert.deepEqual([...retained], ["components:a", "components:b"]);
});


test("event scope removes delegated listeners on dispose and is idempotent", () => {
  const scope = createLibraryEventScope();
  const target = new EventTarget();
  let calls = 0;
  scope.listen(target, "click", () => { calls += 1; });
  target.dispatchEvent(new Event("click"));
  assert.equal(calls, 1);
  scope.dispose();
  scope.dispose();
  target.dispatchEvent(new Event("click"));
  assert.equal(calls, 1);
});


test("abas do Inspector suportam navegação por setas, Home e End", () => {
  assert.equal(getLibraryTabIndexForKey("ArrowRight", 0, 2), 1);
  assert.equal(getLibraryTabIndexForKey("ArrowRight", 1, 2), 0);
  assert.equal(getLibraryTabIndexForKey("ArrowLeft", 0, 2), 1);
  assert.equal(getLibraryTabIndexForKey("Home", 1, 2), 0);
  assert.equal(getLibraryTabIndexForKey("End", 0, 2), 1);
  assert.equal(getLibraryTabIndexForKey("Escape", 0, 2), -1);
});


test("smart views preserve provider errors for actionable empty states", async () => {
  const registry = {
    async list() {
      return { items: [], total: 0, errors: [{ providerId: "provider-broken", message: "fonte indisponível" }] };
    }
  };
  const page = await resolveLibrarySmartViewPage({
    registry,
    keys: ["components:item-1"],
    pageSize: 30
  });
  assert.equal(page.total, 0);
  assert.equal(page.errors[0].message, "fonte indisponível");
});

 
test("universal preview scaling preserves proportions without cropping or upscaling", () => {
  assert.equal(getLibraryPreviewScale({ contentWidth: 280, contentHeight: 200, viewportWidth: 64, viewportHeight: 64 }), 64 / 280);
  assert.equal(getLibraryPreviewScale({ contentWidth: 100, contentHeight: 400, viewportWidth: 64, viewportHeight: 64 }), 0.16);
  assert.equal(getLibraryPreviewScale({ contentWidth: 600, contentHeight: 100, viewportWidth: 64, viewportHeight: 64 }), 64 / 600);
  assert.equal(getLibraryPreviewScale({ contentWidth: 32, contentHeight: 32, viewportWidth: 64, viewportHeight: 64 }), 1);
  assert.equal(getLibraryPreviewScale({ contentWidth: 0, contentHeight: 1, viewportWidth: 64, viewportHeight: 64 }), 0);
});
test("universal preview renderer selects scaled, raster, typed and icon fallbacks", () => {
  assert.equal(getLibraryPreviewRenderer({ kind: "theme" }), "scaled-dom");
  assert.equal(getLibraryPreviewRenderer({ reference: { builtin: "font" } }), "scaled-dom");
  assert.equal(getLibraryPreviewRenderer({ kind: "media", thumbnail: "map.webp" }), "raster");
  assert.equal(getLibraryPreviewRenderer({ kind: "composition" }), "typed");
  assert.equal(getLibraryPreviewRenderer({ kind: "unknown" }), "icon");
});


test("Inspector folder path follows the actual assigned folder hierarchy", () => {
  const preferences = { folders: [
    { id: "root", name: "Assets globais", parentId: "" },
    { id: "fonts", name: "Fontes", parentId: "root" }
  ], assignments: { "media:font": "fonts" } };
  assert.equal(getLibraryFolderPath(preferences, "fonts"), "Assets globais / Fontes");
  assert.equal(getLibraryFolderPath(preferences, preferences.assignments["media:font"]), "Assets globais / Fontes");
  assert.equal(getLibraryFolderPath(preferences, "missing"), "");
});

test("drag payload includes every selected resource and keeps the single-item contract", () => {
  const resources = [
    { providerId: "nexus-library", id: "font-a", name: "Fonte A", kind: "style", type: "font", reference: { collection: "styles", id: "font-a" } },
    { providerId: "foundry-documents", id: "Actor.abc", name: "Actor A", kind: "document", type: "Actor", reference: { uuid: "Actor.abc", documentName: "Actor" } }
  ];
  const single = createLibraryResourceDragPayload([resources[0]]);
  assert.equal(single.collection, "styles");
  assert.equal(single.entryId, "font-a");
  assert.equal(single.resources, undefined);
  const multiple = createLibraryResourceDragPayload(resources);
  assert.equal(multiple.resources.length, 2);
  assert.deepEqual(multiple.resources.map(item => item.entryId), ["font-a", "Actor.abc"]);
  const shortcutPayload = createLibraryResourceDragPayload([{
    providerId: "nexus-library",
    id: "themes:theme-a",
    reference: { providerId: "nexus-library", collection: "themes", id: "theme-a" },
    name: "Tema A",
    shortcutId: "shortcut-a"
  }]);
  assert.equal(shortcutPayload.shortcutId, "shortcut-a",
    "Dragging a shortcut must preserve shortcut identity so drop moves the link, not the source resource.");
});


test("Custom Cards expose their custom heading and content in the Library preview model", () => {
  const preview = getLibraryResourcePreviewModel(
    { kind: "component", name: "Card salvo", reference: { collection: "components" } },
    { kind: "component", type: "custom-card", settings: { customLabel: "Anotações", text: "Uma descrição de exemplo", showLabel: true } }
  );
  assert.equal(preview.kind, "component");
  assert.equal(preview.preview.type, "custom-card");
  assert.equal(preview.preview.label, "Anotações");
  assert.equal(preview.preview.value, "Uma descrição de exemplo");
  assert.equal(preview.preview.hasValue, true);
  assert.equal(preview.preview.showLabel, true);
});

test("empty Custom Cards remain previewable without inventing content", () => {
  const preview = getLibraryResourcePreviewModel(
    { kind: "component", name: "Card vazio", reference: { collection: "components" } },
    { kind: "component", type: "custom-card", settings: { customLabel: "Ficha", text: "", showLabel: false } }
  );
  assert.equal(preview.preview.hasValue, false);
  assert.equal(preview.preview.showLabel, false);
});

test("resposta de catálogo obsoleta é descartada após a troca de contexto", async () => {
  let resolveList;
  let current = true;
  const registry = {
    list() {
      return new Promise(resolve => { resolveList = resolve; });
    }
  };
  const pendingPage = resolveLibrarySmartViewPage({
    registry,
    keys: ["components:stale-resource"],
    pageSize: 30,
    isCurrent: () => current
  });

  current = false;
  resolveList({
    items: [{
      providerId: "nexus-library",
      id: "components:stale-resource",
      reference: { providerId: "nexus-library", collection: "components", id: "stale-resource" }
    }],
    total: 1
  });

  assert.equal(await pendingPage, null,
    "A página não deve atualizar o Explorer depois que a seleção ou o contexto que a originou deixou de ser atual.");
});

test("catalog count states when ordering is limited to loaded pages", () => {
  assert.equal(
    formatLibraryCatalogCount({ loadedCount: 30, total: 84, hasMore: true }),
    "30 carregados de 84 encontrados · ordenação aplicada aos itens carregados"
  );
  assert.equal(
    formatLibraryCatalogCount({ loadedCount: 30, total: 84, hasMore: true, sortComplete: true }),
    "30 carregados de 84 encontrados · ordenação global preservada"
  );
  assert.equal(
    formatLibraryCatalogCount({ loadedCount: 84, total: 84, hasMore: false }),
    "84 exibidos · 84 encontrados"
  );
  assert.equal(
    formatLibraryCatalogCount({ loadedCount: 12, total: 40, hasMore: true, hasErrors: true }),
    "12 carregados de 40 encontrados · ordenação aplicada aos itens carregados · fontes indisponíveis"
  );
  assert.equal(
    formatLibraryCatalogCount({ loadedCount: 12, total: 40, hasMore: true, totalKnown: false }),
    "12 carregados · total em apuração · ordenação aplicada aos itens carregados"
  );
});

test("o explorer usa as regras compartilhadas de favoritos e recentes (sem limites duplicados)", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("../scripts/library/catalog-explorer.js", import.meta.url), "utf8");
  assert.match(source, /toggleLibraryFavoriteKey\(/);
  assert.match(source, /pushLibraryRecentKey\(/);
  assert.doesNotMatch(source, /favorites[^;\n]*\.slice\(0,\s*\d+\)/, "o limite de favoritos pertence a library-preferences");
  assert.doesNotMatch(source, /recent:[^;\n]*\.slice\(0,\s*\d+\)/, "o limite de recentes pertence a library-preferences");
  assert.doesNotMatch(source, /Nenhuma conjunto/);
  assert.match(source, /if \(active && currentSmartView === "favorites"\) await render\(\)/, "remover favorito no inspetor deve atualizar a visão Favoritos");
});
