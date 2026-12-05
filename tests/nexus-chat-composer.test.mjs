import test from "node:test";
import assert from "node:assert/strict";
import { createNexusChatComposer, normalizeChatLibraryDrop } from "../scripts/core/nexus-chat-composer.js";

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


test("composer disposal removes its mounted panel and Foundry hook", () => {
  const listeners = new Map();
  const hooks = {
    on(name, callback) {
      const id = Symbol(name);
      if (!listeners.has(name)) listeners.set(name, new Map());
      listeners.get(name).set(id, callback);
      return id;
    },
    off(name, id) { listeners.get(name)?.delete(id); },
    emit(name, ...args) { for (const callback of listeners.get(name)?.values() ?? []) callback(...args); }
  };
  const makeNode = () => ({
    dataset: {}, value: "", textContent: "", hidden: false, disabled: false,
    classList: { add() {}, remove() {} },
    addEventListener() {}, setAttribute() {}, replaceChildren() {}, append() {},
    contains: () => false
  });
  const nodes = new Map([
    ["[data-nexus-chat-text]", makeNode()],
    ["[data-nexus-chat-drop]", makeNode()],
    ["[data-nexus-chat-queue]", makeNode()],
    ["[data-nexus-chat-status]", makeNode()],
    ["[data-nexus-chat-send]", makeNode()],
    ["[data-nexus-chat-mode]", makeNode()],
    ["[data-nexus-chat-drop-label]", makeNode()]
  ]);
  const parent = {
    children: [],
    insertBefore(panel) { this.children.push(panel); panel.parentElement = this; }
  };
  const nativeForm = { parentElement: parent };
  let panel;
  const documentRef = {
    createElement(tag) {
      if (tag !== "section") return makeNode();
      panel = {
        dataset: {}, classList: { add() {}, remove() {} },
        querySelector: selector => nodes.get(selector),
        remove() {
          this.removed = true;
          this.parentElement.children = this.parentElement.children.filter(child => child !== this);
        }
      };
      return panel;
    }
  };
  const root = {
    nodeType: 1,
    querySelector(selector) {
      if (selector === "[data-nexus-chat-composer]") return null;
      if (selector === ".chat-form, #chat-form, form.chat-form") return nativeForm;
      return null;
    }
  };
  const composer = createNexusChatComposer({
    hooks, gameRef: { nexus: {} }, documentRef, chatService: { sendText() {}, sendLibraryReference() {} }
  });

  hooks.emit("renderChatLog", {}, root);
  assert.equal(parent.children.length, 1);
  assert.equal(listeners.get("renderChatLog")?.size, 1);
  composer.destroy();
  assert.equal(parent.children.length, 0);
  assert.equal(panel.removed, true);
  assert.equal(listeners.get("renderChatLog")?.size, 0);
});
