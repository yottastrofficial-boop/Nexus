import { normalizeLibraryPreferences } from "./library-preferences.js";

const preferenceWriteQueues = new WeakMap();

function enqueuePreferenceWrite(user, operation) {
  if (!user || (typeof user !== "object" && typeof user !== "function")) {
    throw new Error("Não foi possível identificar o usuário das preferências da Biblioteca.");
  }
  const previous = preferenceWriteQueues.get(user) ?? Promise.resolve();
  const pending = previous.catch(() => {}).then(operation);
  preferenceWriteQueues.set(user, pending);
  return pending.finally(() => {
    if (preferenceWriteQueues.get(user) === pending) preferenceWriteQueues.delete(user);
  });
}

export function readNexusLibraryPreferences(user) {
  return normalizeLibraryPreferences(user?.getFlag?.("nexus", "libraryPreferences"));
}

export function updateNexusLibraryPreferences(user, updater) {
  if (typeof user?.setFlag !== "function") throw new Error("Não foi possível salvar as preferências da Biblioteca.");
  if (typeof updater !== "function") throw new TypeError("A atualização das preferências precisa ser uma função.");
  return enqueuePreferenceWrite(user, async () => {
    const current = readNexusLibraryPreferences(user);
    const result = await updater(current);
    const saved = normalizeLibraryPreferences(result ?? current);
    await user.setFlag("nexus", "libraryPreferences", saved);
    globalThis.Hooks?.callAll?.("nexusLibraryPreferencesUpdated", user);
    return saved;
  });
}
