import test from "node:test";
import assert from "node:assert/strict";
import { createWorkspaceManager } from "../scripts/core/workspace-manager.js";
import { createLibraryTabManager } from "../scripts/library/library-tab-manager.js";
import { createFoundryWorkspaceSessionManager } from "../scripts/core/workspace-session-manager.js";

const makeUser = () => {
  const flags = {};
  return {
    flags,
    getFlag(scope, key) { return flags[scope]?.[key] ?? undefined; },
    async setFlag(scope, key, value) {
      flags[scope] ??= {};
      flags[scope][key] = structuredClone(value);
      return value;
    },
    async unsetFlag(scope, key) {
      if (flags[scope]) delete flags[scope][key];
    }
  };
};

test("persiste e restaura uma sessão completa da Biblioteca, incluindo histórico", async () => {
  const user = makeUser();
  const source = createLibraryTabManager({ folder: "", query: "orc", collapsedFolderIds: ["system"] });
  source.recordNavigation({ folder: "actors" }, { folder: "actors", query: "dragon", collapsedFolderIds: ["campaign"] });
  source.create({ folder: "items", query: "sword", collapsedFolderIds: [] }, "Itens");
  const session = createFoundryWorkspaceSessionManager({ workspace: source, user, workspaceId: "library" });
  assert.equal(await session.save(), true);

  const target = createLibraryTabManager({});
  const restore = createFoundryWorkspaceSessionManager({ workspace: target, user, workspaceId: "library" });
  assert.equal(await restore.restore(), true);
  assert.deepEqual(target.getTabs().map(tab => tab.title), source.getTabs().map(tab => tab.title));
  assert.deepEqual(target.getActiveState(), source.getActiveState());
  assert.deepEqual(target.serializeSession(), source.serializeSession());
});

test("isola sessões por módulo e não sobrescreve outras chaves", async () => {
  const user = makeUser();
  const library = createLibraryTabManager({ query: "biblioteca" });
  const editor = createWorkspaceManager();
  editor.createTab({ title: "Editor", state: { documentId: "actor-1" } });
  const librarySession = createFoundryWorkspaceSessionManager({ workspace: library, user, workspaceId: "library" });
  const editorSession = createFoundryWorkspaceSessionManager({ workspace: editor, user, workspaceId: "sheet-editor" });
  await librarySession.save();
  await editorSession.save();
  assert.equal(await librarySession.hasSavedSession(), true);
  assert.equal(await editorSession.hasSavedSession(), true);
  assert.deepEqual(Object.keys(user.flags.nexus.workspaceSessions).sort(), ["library", "sheet-editor"]);
  await librarySession.clear();
  assert.equal(await librarySession.hasSavedSession(), false);
  assert.equal(await editorSession.hasSavedSession(), true);
});

test("rejeita sessões acima do limite sem gravar dados parciais", async () => {
  const user = makeUser();
  const workspace = createWorkspaceManager();
  workspace.createTab({ state: { query: "x".repeat(1000) } });
  const session = createFoundryWorkspaceSessionManager({
    workspace, user, workspaceId: "large", maxSerializedLength: 100
  });
  await assert.rejects(session.save(), /limite de armazenamento/);
  assert.equal(await session.hasSavedSession(), false);
});

test("valida dependências e identificador antes de criar o adaptador", () => {
  assert.throws(() => createFoundryWorkspaceSessionManager({ workspace: {}, user: makeUser(), workspaceId: "x" }), /Workspace serializável/);
  assert.throws(() => createFoundryWorkspaceSessionManager({ workspace: createWorkspaceManager(), user: {}, workspaceId: "x" }), /usuário Foundry/);
  assert.throws(() => createFoundryWorkspaceSessionManager({ workspace: createWorkspaceManager(), user: makeUser(), workspaceId: "" }), /identificador/);
});
