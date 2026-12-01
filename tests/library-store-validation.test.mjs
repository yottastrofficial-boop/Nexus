import test from "node:test";
import assert from "node:assert/strict";
import { createEmptyNexusLibraryStore, normalizeNexusLibraryStore } from "../scripts/core/library-store.js";

test("rejects malformed canonical collection containers instead of normalizing them to an empty Library", () => {
  for (const collections of [null, [], "invalid", 42]) {
    assert.throws(
      () => normalizeNexusLibraryStore({ schemaVersion: 3, collections }),
      /estrutura de coleções inválida/
    );
  }
});

test("assigns a fallback identity to entries with blank IDs", () => {
  const store = createEmptyNexusLibraryStore();
  store.collections.components = [{ id: "" }, { id: "   " }];
  const normalized = normalizeNexusLibraryStore(store);
  assert.deepEqual(normalized.collections.components.map(entry => entry.id), ["component-1", "component-2"]);
});
