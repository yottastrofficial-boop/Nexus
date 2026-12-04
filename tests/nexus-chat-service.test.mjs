import test from "node:test";
import assert from "node:assert/strict";
import { createNexusExpressionEngine } from "../scripts/core/nexus-expression-engine.js";
import { createNexusChatService, normalizeChatLibraryReference } from "../scripts/core/nexus-chat-service.js";

function makeHooks() {
  const listeners = new Map();
  return {
    on(name, fn) { const id = Symbol(name); if (!listeners.has(name)) listeners.set(name, new Map()); listeners.get(name).set(id, fn); return id; },
    off(name, id) { listeners.get(name)?.delete(id); },
    emit(name, ...args) { for (const fn of listeners.get(name)?.values() ?? []) fn(...args); },
    count(name) { return listeners.get(name)?.size ?? 0; }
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


test("Plain-text chat messages escape interpolated document values", async () => {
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
    await service.sendText({
      content: "Nome: {{actor.name}}",
      context: { actor: { name: "<img src=x onerror=alert(1)>" } }
    });
    assert.match(created[0].content, /&lt;img/);
    assert.doesNotMatch(created[0].content, /<img/);
    service.destroy();
  } finally {
    globalThis.ChatMessage = original;
  }
});


test("Library live references require stable provider and resource IDs and bounded JSON", () => {
  assert.deepEqual(normalizeChatLibraryReference({ providerId: "module.test", id: "asset-42", extra: { uuid: "Actor.abc" } }), {
    providerId: "module.test", id: "asset-42", extra: { uuid: "Actor.abc" }
  });
  assert.throws(() => normalizeChatLibraryReference({ providerId: "", id: "x" }), /providerId e id/);
  assert.throws(() => normalizeChatLibraryReference({ providerId: "module.test", id: "" }), /providerId e id/);
  assert.throws(() => normalizeChatLibraryReference({ providerId: "module.test", id: "x", payload: "x".repeat(9000) }), /limite/);
  assert.throws(() => normalizeChatLibraryReference({ providerId: "module.test", id: "x", nested: { constructor: "blocked" } }), /Chave não permitida/);
});


test("Library reference messages include a safe explicit refresh control", async () => {
  const original = globalThis.ChatMessage;
  const created = [];
  let resolveCalls = 0;
  globalThis.ChatMessage = {
    getSpeaker: () => ({}),
    create: async data => { created.push(data); return data; }
  };
  try {
    const service = createNexusChatService({
      gameRef: {
        messages: {}, user: {},
        nexus: { library: { resolve: async (reference, seed) => {
          resolveCalls++;
          assert.equal(reference.providerId, "module.test");
          assert.equal(reference.id, "entry-1");
          return { name: "Updated title", description: "Updated description", thumbnail: "icons/example.webp" };
        } } }
      },
      hooks: makeHooks(),
      expressionEngine: createNexusExpressionEngine()
    });
    await service.sendLibraryReference({
      reference: { providerId: "module.test", id: "entry-1" },
      resource: { name: "Initial title", type: "asset" },
      mode: "reference"
    });
    assert.equal(resolveCalls, 1);
    assert.match(created[0].content, /data-nexus-resource-reference=/);
    assert.match(created[0].content, /data-nexus-resource-refresh/);
    assert.match(created[0].content, /Updated title/);
    assert.equal(created[0].flags.nexus.chatMode, "reference");
    service.destroy();
  } finally {
    globalThis.ChatMessage = original;
  }
});


test("destroy removes delegated DOM listeners and releases their binding markers", () => {
  const hooks = makeHooks();
  const rootListeners = new Map();
  const root = {
    nodeType: 1,
    dataset: {},
    matches: () => false,
    querySelectorAll: () => [],
    addEventListener(name, callback) {
      if (!rootListeners.has(name)) rootListeners.set(name, new Set());
      rootListeners.get(name).add(callback);
    },
    removeEventListener(name, callback) {
      rootListeners.get(name)?.delete(callback);
    },
    contains: () => true
  };
  const service = createNexusChatService({
    gameRef: { user: {}, messages: {} },
    hooks,
    expressionEngine: createNexusExpressionEngine()
  });

  hooks.emit("renderChatMessageHTML", {}, root);
  hooks.emit("renderChatMessageHTML", {}, root);
  assert.equal(rootListeners.get("click")?.size, 2);
  assert.equal(hooks.count("renderChatMessageHTML"), 1);
  assert.equal(root.dataset.nexusAudioBound, "true");
  assert.equal(root.dataset.nexusLibraryReferenceBound, "true");

  service.destroy();
  assert.equal(rootListeners.get("click")?.size, 0);
  assert.equal(root.dataset.nexusAudioBound, undefined);
  assert.equal(root.dataset.nexusLibraryReferenceBound, undefined);
  assert.equal(hooks.count("renderChatMessageHTML"), 0);
});
