import test from "node:test";
import assert from "node:assert/strict";
import { readNexusLibraryPreferences, updateNexusLibraryPreferences } from "../scripts/core/library-preferences-store.js";

function createUser({ failNextWrite = false } = {}) {
  const flags = {};
  let activeWrites = 0;
  let maxConcurrentWrites = 0;
  return {
    flags,
    get maxConcurrentWrites() { return maxConcurrentWrites; },
    getFlag(scope, key) { return flags[scope]?.[key]; },
    async setFlag(scope, key, value) {
      activeWrites++;
      maxConcurrentWrites = Math.max(maxConcurrentWrites, activeWrites);
      try {
        await new Promise(resolve => setTimeout(resolve, 2));
        if (failNextWrite) {
          failNextWrite = false;
          throw new Error("falha simulada de persistência");
        }
        flags[scope] ??= {};
        flags[scope][key] = structuredClone(value);
        return value;
      } finally {
        activeWrites--;
      }
    }
  };
}

test("serializa atualizações concorrentes sobre o snapshot persistido mais recente", async () => {
  const user = createUser();
  const [favoriteUpdate, recentUpdate] = await Promise.all([
    updateNexusLibraryPreferences(user, current => ({ ...current, favorites: ["nexus-library:components:health"] })),
    updateNexusLibraryPreferences(user, current => ({ ...current, recent: ["foundry-documents:Actor.abc"] }))
  ]);
  const saved = readNexusLibraryPreferences(user);
  assert.deepEqual(saved.favorites, ["nexus-library:components:health"]);
  assert.deepEqual(saved.recent, ["foundry-documents:Actor.abc"]);
  assert.deepEqual(favoriteUpdate.favorites, saved.favorites);
  assert.deepEqual(recentUpdate.recent, saved.recent);
  assert.equal(user.maxConcurrentWrites, 1);
});

test("uma gravação rejeitada não bloqueia atualizações posteriores", async () => {
  const user = createUser({ failNextWrite: true });
  await assert.rejects(updateNexusLibraryPreferences(user, current => ({ ...current, favorites: ["first"] })), /falha simulada/);
  const saved = await updateNexusLibraryPreferences(user, current => ({ ...current, recent: ["second"] }));
  assert.deepEqual(saved.recent, ["second"]);
  assert.deepEqual(readNexusLibraryPreferences(user).recent, ["second"]);
});

test("as filas de preferências são isoladas por usuário", async () => {
  const first = createUser();
  const second = createUser();
  await Promise.all([
    updateNexusLibraryPreferences(first, current => ({ ...current, favorites: ["first"] })),
    updateNexusLibraryPreferences(second, current => ({ ...current, favorites: ["second"] }))
  ]);
  assert.deepEqual(readNexusLibraryPreferences(first).favorites, ["first"]);
  assert.deepEqual(readNexusLibraryPreferences(second).favorites, ["second"]);
});
