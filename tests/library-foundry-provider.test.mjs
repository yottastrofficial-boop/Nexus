import test from "node:test";
import assert from "node:assert/strict";
import { createFoundryLibraryProvider } from "../scripts/core/library-foundry-provider.js";

const record = (id, extra = {}) => ({
  uuid: `Actor.${id}`, name: `Doc ${id}`, type: "actor", documentName: "Actor", documentType: "character",
  isCompendium: false, img: "", folder: "", modifiedAt: "", packLabel: "", ...extra
});
const makeBridge = ({ records = {}, listPage = null, failing = new Set() } = {}) => {
  const log = { resolve: [], list: [], concurrent: 0, maxConcurrent: 0 };
  return {
    log,
    types: { actor: {}, item: {} },
    supportsStableSort: true,
    async list(args) { log.list.push(args); return listPage ?? { items: [], total: 0, hasMore: false }; },
    async resolve(ref) {
      log.resolve.push(ref.uuid);
      log.concurrent += 1; log.maxConcurrent = Math.max(log.maxConcurrent, log.concurrent);
      await new Promise(resolve => setImmediate(resolve));
      log.concurrent -= 1;
      if (failing.has(ref.uuid)) throw new Error("não encontrado");
      return { uuid: ref.uuid, source: records[ref.uuid] };
    },
    reference: document => document.source
  };
};

test("exige um bridge com list e resolve", () => {
  assert.throws(() => createFoundryLibraryProvider(), /FoundryDocumentBridge/);
  assert.throws(() => createFoundryLibraryProvider({ documentBridge: { list() {} } }), /FoundryDocumentBridge/);
});

test("listagem simples: repassa filtros ao bridge, normaliza recursos e calcula o cursor", async () => {
  const bridge = makeBridge({ listPage: { items: [record("1"), record("2", { isCompendium: true, pack: "w.p" })], total: 5, hasMore: true } });
  const provider = createFoundryLibraryProvider({ documentBridge: bridge });
  const page = await provider.list({ query: "x", type: "actor", limit: 2, cursor: 4, sortMode: "size-desc" });
  assert.equal(bridge.log.list[0].offset, 4);
  assert.equal(bridge.log.list[0].type, "actor");
  assert.equal(bridge.log.list[0].sortMode, "size-desc");
  assert.deepEqual(page.items.map(item => [item.id, item.origin, item.kind]), [["Actor.1", "world", "document"], ["Actor.2", "compendium", "document"]]);
  assert.equal(page.items[1].reference.pack, "w.p");
  assert.deepEqual(page.items[0].tags, ["actor", "character", "world"]);
  assert.equal(page.hasMore, true);
  assert.equal(page.nextCursor, 6);
});

test("tipo desconhecido vira 'all'; origem filtra os itens devolvidos", async () => {
  const bridge = makeBridge({ listPage: { items: [record("1"), record("2", { isCompendium: true })], total: 2, hasMore: false } });
  const provider = createFoundryLibraryProvider({ documentBridge: bridge });
  const page = await provider.list({ type: "inexistente", origin: "compendium" });
  assert.equal(bridge.log.list[0].type, "all");
  assert.deepEqual(page.items.map(item => item.id), ["Actor.2"]);
  assert.equal(page.nextCursor, null);
});

test("kind diferente de document devolve vazio sem consultar o bridge", async () => {
  const bridge = makeBridge();
  const provider = createFoundryLibraryProvider({ documentBridge: bridge });
  assert.deepEqual(await provider.list({ kind: "component" }), { items: [], total: 0, hasMore: false, nextCursor: null });
  assert.equal(bridge.log.list.length, 0);
});

test("pasta sem ids resolve vazio; ids resolvem referências, ignoram falhas e armas de Item", async () => {
  const bridge = makeBridge({
    records: {
      "Actor.b": record("b", { name: "Beta" }), "Actor.a": record("a", { name: "Alfa" }),
      "Item.w": record("w", { uuid: "Item.w", documentName: "Item", documentType: "weapon", type: "item", name: "Espada" })
    },
    failing: new Set(["Actor.quebrado"])
  });
  const provider = createFoundryLibraryProvider({ documentBridge: bridge });
  assert.equal((await provider.list({ libraryFolderId: "f1" })).items.length, 0);
  const page = await provider.list({ ids: ["Actor.b", "Actor.a", "Actor.quebrado", "Item.w"], sortMode: "name-asc" });
  assert.deepEqual(page.items.map(item => item.name), ["Alfa", "Beta"]);
  assert.equal(page.total, 2);
  assert.deepEqual(page.errors, []);
});

test("ids: paginação, filtro de busca/etiqueta e concorrência limitada a 50", async () => {
  const ids = Array.from({ length: 120 }, (_, i) => `Actor.${String(i).padStart(3, "0")}`);
  const records = Object.fromEntries(ids.map((uuid, i) => [uuid, record(uuid.split(".")[1], { uuid, name: `N${String(i).padStart(3, "0")}`, isCompendium: i % 2 === 0 })]));
  const bridge = makeBridge({ records });
  const provider = createFoundryLibraryProvider({ documentBridge: bridge });
  const first = await provider.list({ ids, limit: 30, cursor: 0 });
  assert.equal(first.items.length, 30);
  assert.equal(first.total, 120);
  assert.equal(first.hasMore, true);
  assert.equal(first.nextCursor, 30);
  assert.ok(bridge.log.maxConcurrent <= 50, `no máximo 50 consultas simultâneas (observado ${bridge.log.maxConcurrent})`);
  const last = await provider.list({ ids, limit: 30, cursor: 90 });
  assert.equal(last.hasMore, false);
  assert.equal(last.nextCursor, null);
  const worlds = await provider.list({ ids, tags: ["world"], limit: 200 });
  assert.equal(worlds.total, 60);
  const origin = await provider.list({ ids, origin: "compendium", limit: 200 });
  assert.equal(origin.total, 60);
});

test("ids sem suporte a referência estável no bridge falham com mensagem clara", async () => {
  const bridge = makeBridge(); delete bridge.reference;
  const provider = createFoundryLibraryProvider({ documentBridge: bridge });
  await assert.rejects(() => provider.list({ ids: ["Actor.a"] }), /referências estáveis/);
});

test("ações: abrir sempre; criar personagem só para GM e só em Actor", async () => {
  const sheetCalls = [];
  const bridge = makeBridge();
  bridge.resolve = async ref => (ref.uuid === "Actor.nosheet" ? { documentName: "Actor" } : { documentName: ref.documentName, uuid: ref.uuid, sheet: { render: force => sheetCalls.push(force) } });
  const provider = createFoundryLibraryProvider({ documentBridge: bridge });
  const previousGame = globalThis.game;
  try {
    globalThis.game = { user: { isGM: false } };
    assert.deepEqual(provider.getActions({ documentName: "Actor" }).map(a => a.id), ["open"]);
    globalThis.game = { user: { isGM: true } };
    assert.deepEqual(provider.getActions({ documentName: "Actor" }).map(a => a.id), ["open", "create-character-from-template"]);
    assert.deepEqual(provider.getActions({ documentName: "Item" }).map(a => a.id), ["open"]);
    assert.deepEqual(await provider.executeAction("open", { uuid: "Actor.1", documentName: "Actor" }), { opened: true, uuid: "Actor.1" });
    assert.deepEqual(sheetCalls, [true]);
    await assert.rejects(() => provider.executeAction("open", { uuid: "Actor.nosheet" }), /ficha/);
    await assert.rejects(() => provider.executeAction("create-character-from-template", { uuid: "Item.1", documentName: "Item" }), /não é um Actor/);
    await assert.rejects(() => provider.executeAction("apagar", { uuid: "Actor.1", documentName: "Actor" }), /não reconhecida/);
  } finally { globalThis.game = previousGame; }
});
