import test from "node:test";
import assert from "node:assert/strict";
import { createNexusExpressionEngine } from "../scripts/core/nexus-expression-engine.js";
import { createNexusChatService, normalizeNexusLibraryDropPayload } from "../scripts/core/nexus-chat-service.js";

function makeHooks() {
  const listeners = new Map();
  return {
    on(name, fn) { const id = Symbol(name); if (!listeners.has(name)) listeners.set(name, new Map()); listeners.get(name).set(id, fn); return id; },
    off(name, id) { listeners.get(name)?.delete(id); },
    emit(name, ...args) { for (const fn of listeners.get(name)?.values() ?? []) fn(...args); }
  };
}

test("Chat bridge sends template content through native ChatMessage and stores mode", async () => {
  const original = globalThis.ChatMessage;
  const originalConst = globalThis.CONST;
  const created = [];
  globalThis.ChatMessage = {
    getSpeaker: () => ({ alias: "NEXUS" }),
    create: async data => { created.push(data); return data; }
  };
  globalThis.CONST = { CHAT_MESSAGE_TYPES: { OTHER: 0 } };
  try {
    const service = createNexusChatService({
      gameRef: { messages: {}, user: {} },
      hooks: makeHooks(),
      expressionEngine: createNexusExpressionEngine()
    });
    await service.send({ content: "PV {{actor.system.pv.value}} / {{self.actor.system.pv.value}}", context: { actor: { system: { pv: { value: 9 } } } } });
    assert.equal(created[0].content, "PV 9 / 9");
    assert.equal(created[0].flags.nexus.chatMode, "snapshot");
    service.destroy();
  } finally {
    globalThis.ChatMessage = original;
    globalThis.CONST = originalConst;
  }
});

test("Resource message escapes text and embeds supported audio only for safe source", async () => {
  const original = globalThis.ChatMessage;
  const created = [];
  globalThis.ChatMessage = {
    getSpeaker: () => ({}),
    create: async data => { created.push(data); return data; }
  };
  try {
    const service = createNexusChatService({
      gameRef: { messages: {}, user: {} },
      hooks: makeHooks(),
      expressionEngine: createNexusExpressionEngine()
    });
    await service.sendResource({ resource: { name: "<track>", type: "audio", mediaUrl: "https://media.example/song.mp3" } });
    assert.match(created[0].content, /&lt;track&gt;/);
    assert.match(created[0].content, /<audio controls/);
    await service.sendResource({ resource: { name: "Bad source", type: "audio", mediaUrl: "javascript:alert(1)" } });
    assert.doesNotMatch(created[1].content, /javascript:/);
    service.destroy();
  } finally {
    globalThis.ChatMessage = original;
  }
});


test("normalizes single and multi-resource Library drag payloads safely", () => {
  const entry = {
    providerId: "nexus-library", collection: "media", entryId: "track-1",
    reference: { builtin: "asset" }, name: "Ambient", kind: "media", type: "audio"
  };
  const single = normalizeNexusLibraryDropPayload(JSON.stringify(entry));
  assert.equal(single.length, 1);
  assert.deepEqual(single[0].reference, {
    builtin: "asset", providerId: "nexus-library", collection: "media", id: "track-1"
  });
  assert.equal(normalizeNexusLibraryDropPayload({ resources: [entry, { ...entry, entryId: "track-2" }] }).length, 2);
  assert.throws(() => normalizeNexusLibraryDropPayload({ resources: [] }), /1 a 12/);
  assert.throws(() => normalizeNexusLibraryDropPayload({ providerId: "x" }), /referência válida/);
  assert.throws(() => normalizeNexusLibraryDropPayload("x".repeat(17000)), /grande demais/);
});
