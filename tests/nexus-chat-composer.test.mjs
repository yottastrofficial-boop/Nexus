import test from "node:test";
import assert from "node:assert/strict";
import { normalizeChatLibraryDrop } from "../scripts/core/nexus-chat-composer.js";

test("normalizes one Library drag payload into a provider reference", () => {
  const [item] = normalizeChatLibraryDrop({
    providerId: "nexus-library",
    collection: "media",
    entryId: "ambience-forest",
    name: "Floresta",
    type: "audio",
    reference: { collection: "media", id: "ambience-forest" }
  });
  assert.equal(item.providerId, "nexus-library");
  assert.equal(item.reference.providerId, "nexus-library");
  assert.equal(item.reference.id, "ambience-forest");
  assert.equal(item.resource.name, "Floresta");
});

test("normalizes multi-selection payloads and removes duplicate resources", () => {
  const result = normalizeChatLibraryDrop({
    providerId: "module-pack",
    resources: [
      { providerId: "module-pack", collection: "assets", entryId: "a", name: "A" },
      { providerId: "module-pack", collection: "assets", entryId: "a", name: "A duplicado" },
      { providerId: "module-pack", collection: "assets", entryId: "b", name: "B" }
    ]
  });
  assert.deepEqual(result.map(item => item.id), ["a", "b"]);
});

test("rejects malformed and oversized Library drops", () => {
  assert.throws(() => normalizeChatLibraryDrop(null), /inválido/i);
  assert.throws(() => normalizeChatLibraryDrop({ resources: [] }), /recursos/i);
  assert.throws(() => normalizeChatLibraryDrop({
    resources: Array.from({ length: 21 }, (_, index) => ({
      providerId: "provider", entryId: String(index)
    }))
  }), /1 e 20/i);
  assert.throws(() => normalizeChatLibraryDrop({ providerId: "", entryId: "" }), /válido/i);
});
