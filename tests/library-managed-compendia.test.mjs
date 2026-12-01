import test from "node:test";
import assert from "node:assert/strict";
import {
  findManagedLibraryCopy,
  getManagedLibraryPack,
  getManagedLibraryPackName,
  importManagedLibraryCopy,
  rollbackManagedLibraryCopy
} from "../scripts/core/library-managed-compendia.js";

function makePack({ locked = true, sourceUuid = null, failUpdate = false } = {}) {
  const calls = [];
  const copy = {
    id: "copy-id",
    uuid: "Compendium.world.nexus-library-actors.Actor.copy-id",
    documentName: "Actor",
    type: "npc",
    name: "Copied Actor",
    update: async data => {
      calls.push(["update", data]);
      if (failUpdate) throw new Error("flag write failed");
      copy.flags = { nexus: { librarySourceUuid: data["flags.nexus.librarySourceUuid"] } };
      return copy;
    },
    delete: async () => { calls.push(["delete"]); }
  };
  const pack = {
    collection: "world.nexus-library-actors",
    documentName: "Actor",
    locked,
    calls,
    getIndex: async () => sourceUuid ? [{ _id: copy.id, flags: { nexus: { librarySourceUuid: sourceUuid } } }] : [],
    getDocument: async id => id === copy.id ? copy : null,
    getUuid: id => "Compendium.world.nexus-library-actors.Actor." + id,
    importDocument: async (source, options) => {
      calls.push(["import", source, options]);
      return copy;
    },
    configure: async config => { calls.push(["configure", config]); pack.locked = config.locked; }
  };
  return { pack, copy, calls };
}

const source = Object.freeze({
  id: "source-id",
  uuid: "Actor.source-id",
  documentName: "Actor",
  type: "npc",
  name: "Original Actor",
  flags: Object.freeze({ core: Object.freeze({ sourceId: "original" }) })
});

test("managed pack name is deterministic and Foundry creation is GM-only", async () => {
  assert.equal(getManagedLibraryPackName("JournalEntry"), "nexus-library-journalentry");
  const gameRef = { user: { isGM: false }, packs: new Map(), system: { id: "nexus" } };
  await assert.rejects(() => getManagedLibraryPack("Actor", {
    gameRef,
    compendiumClass: { createCompendium: async () => { throw new Error("must not run"); } }
  }), /Mestre/);
});

test("creates a typed world compendium using the public Foundry API", async () => {
  const { pack } = makePack({ locked: false });
  const gameRef = { user: { isGM: true }, packs: new Map(), system: { id: "nexus" } };
  let metadata;
  const compendiumClass = {
    createCompendium: async data => { metadata = data; return pack; }
  };
  const result = await getManagedLibraryPack("Actor", { gameRef, compendiumClass });
  assert.equal(result, pack);
  assert.equal(metadata.package, "world");
  assert.equal(metadata.type, "Actor");
  assert.equal(metadata.system, "nexus");
  assert.equal(metadata.ownership.PLAYER, "NONE");
  assert.equal(metadata.ownership.GAMEMASTER, "OWNER");
});

test("Copy uses Foundry import, assigns a new UUID, stores source provenance and restores lock", async () => {
  const { pack, copy, calls } = makePack({ locked: true });
  const gameRef = { user: { isGM: true }, packs: new Map(), system: { id: "nexus" } };
  const result = await importManagedLibraryCopy(source, { gameRef, pack });
  assert.equal(result.document, copy);
  assert.equal(result.pack, pack);
  assert.equal(result.reused, false);
  assert.notEqual(copy.uuid, source.uuid);
  assert.deepEqual(calls.filter(call => call[0] === "configure").map(call => call[1]),
    [{ locked: false }, { locked: true }]);
  const importCall = calls.find(call => call[0] === "import");
  assert.equal(importCall[1], source);
  assert.equal(importCall[2].keepId, false);
  assert.equal(importCall[2].clearSource, true);
  assert.equal(calls.find(call => call[0] === "update")[1]["flags.nexus.librarySourceUuid"], source.uuid);
  assert.equal(source.uuid, "Actor.source-id");
  assert.equal(source.name, "Original Actor");
});

test("repeat Copy resolves the provenance index and reuses the existing document", async () => {
  const { pack, copy, calls } = makePack({ locked: false, sourceUuid: source.uuid });
  const result = await importManagedLibraryCopy(source, {
    gameRef: { user: { isGM: true }, packs: new Map(), system: { id: "nexus" } },
    pack
  });
  assert.equal(result.document, copy);
  assert.equal(result.reused, true);
  assert.equal(calls.some(call => call[0] === "import"), false);
});

test("failed provenance write attempts rollback and restores compendium lock", async () => {
  const { pack, calls } = makePack({ locked: true, failUpdate: true });
  await assert.rejects(() => importManagedLibraryCopy(source, {
    gameRef: { user: { isGM: true }, packs: new Map(), system: { id: "nexus" } },
    pack
  }), /flag write failed/);
  assert.ok(calls.some(call => call[0] === "delete"));
  assert.deepEqual(calls.filter(call => call[0] === "configure").map(call => call[1]),
    [{ locked: false }, { locked: true }]);
});

test("index lookup refuses unsafe unresolved duplicate records", async () => {
  await assert.rejects(() => findManagedLibraryCopy({
    getIndex: async () => [{ _id: "broken", flags: { nexus: { librarySourceUuid: source.uuid } } }]
  }, source.uuid), /não foi possível resolvê-la/);
});

test("rollback removes the managed copy while preserving the pack lock", async () => {
  const { pack, copy, calls } = makePack({ locked: true });
  await rollbackManagedLibraryCopy(copy, pack, {
    gameRef: { user: { isGM: true } }
  });
  assert.ok(calls.some(call => call[0] === "delete"));
  assert.deepEqual(calls.filter(call => call[0] === "configure").map(call => call[1]),
    [{ locked: false }, { locked: true }]);
});

test("rollback requires GM permission", async () => {
  const { pack, copy } = makePack({ locked: false });
  await assert.rejects(() => rollbackManagedLibraryCopy(copy, pack, {
    gameRef: { user: { isGM: false } }
  }), /Mestre/);
});
