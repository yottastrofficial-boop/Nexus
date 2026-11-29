import test from "node:test";
import assert from "node:assert/strict";
import { installNexusLibraryActorOrganization, getDefaultLibraryFolderForActorType } from "../scripts/core/library-document-organization.js";

function createHooks() {
  const listeners = new Map();
  let nextId = 0;
  return {
    on(event, callback) {
      const id = ++nextId;
      if (!listeners.has(event)) listeners.set(event, new Map());
      listeners.get(event).set(id, callback);
      return id;
    },
    off(event, id) { listeners.get(event)?.delete(id); },
    call(event, ...args) {
      for (const callback of listeners.get(event)?.values() ?? []) callback(...args);
    },
    count(event) { return listeners.get(event)?.size ?? 0; }
  };
}

test("Actor types map to their canonical Library folders", () => {
  assert.equal(getDefaultLibraryFolderForActorType("player-character"), "nexus-base-atores-player-characters");
  assert.equal(getDefaultLibraryFolderForActorType("npc"), "nexus-base-atores-non-player-characters");
  assert.equal(getDefaultLibraryFolderForActorType("character"), "");
});

test("new world Actors are assigned to the creator's personal Library without moving native folders", async () => {
  const hooks = createHooks();
  const flags = new Map();
  const user = {
    id: "gm-1",
    getFlag: (_scope, key) => flags.get(key),
    async setFlag(_scope, key, value) { flags.set(key, structuredClone(value)); }
  };
  const otherFlags = new Map();
  const otherUser = {
    id: "player-2",
    getFlag: (_scope, key) => otherFlags.get(key),
    async setFlag(_scope, key, value) { otherFlags.set(key, structuredClone(value)); }
  };
  const gameRef = { user, users: new Map([["gm-1", user], ["player-2", otherUser]]) };
  const dispose = installNexusLibraryActorOrganization({ hooks, gameRef });
  const actor = { id: "npc-1", uuid: "Actor.npc-1", type: "npc", folder: "Native Foundry folder" };
  hooks.call("createActor", actor, {}, "gm-1");
  hooks.call("createActor", { uuid: "Actor.remote", type: "npc" }, {}, "player-2");
  await new Promise(resolve => setImmediate(resolve));

  const preferences = flags.get("libraryPreferences");
  assert.equal(preferences.assignments["foundry-documents:Actor.npc-1"], "nexus-base-atores-non-player-characters");
  assert.equal(actor.folder, "Native Foundry folder");
  assert.equal(otherFlags.has("libraryPreferences"), false, "A client must not write another user's personal preferences.");
  dispose();
  assert.equal(hooks.count("createActor"), 0);
});

test("unsupported and compendium Actor types are not auto-assigned", async () => {
  const hooks = createHooks();
  const flags = new Map();
  const user = {
    getFlag: (_scope, key) => flags.get(key),
    async setFlag(_scope, key, value) { flags.set(key, value); }
  };
  installNexusLibraryActorOrganization({ hooks, gameRef: { user, users: new Map() } });
  hooks.call("createActor", { uuid: "Actor.generic", type: "character" }, {}, "unknown");
  hooks.call("createActor", { uuid: "Compendium.pack.Actor.npc", type: "npc", pack: "pack" }, {}, "unknown");
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(flags.has("libraryPreferences"), false);
});
