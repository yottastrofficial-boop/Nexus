import { updateLibraryPreferences, ensureLibraryDefaultFolders, assignLibraryEntryFolder } from "./library-preferences.js";

const ACTOR_LIBRARY_FOLDERS = Object.freeze({
  "player-character": "nexus-base-atores-player-characters",
  npc: "nexus-base-atores-non-player-characters"
});

export function getDefaultLibraryFolderForActorType(type) {
  return ACTOR_LIBRARY_FOLDERS[String(type ?? "")] ?? "";
}

/**
 * Places newly created world Actors in the creator's personal Library view.
 * This is organization metadata only; it never changes the Actor's native Folder.
 */
export function installNexusLibraryActorOrganization({ hooks, gameRef } = {}) {
  if (!hooks?.on || !gameRef) throw new TypeError("Library actor organization requires Hooks and game.");

  const hookId = hooks.on("createActor", (actor, _options, userId) => {
    const folderId = getDefaultLibraryFolderForActorType(actor?.type);
    if (!folderId || !actor?.uuid || actor.pack) return;

    const owner = (userId && gameRef.users?.get?.(userId)) || gameRef.user;
    if (!owner || typeof owner.setFlag !== "function") return;

    void updateLibraryPreferences(owner, current => {
      const initialized = ensureLibraryDefaultFolders(current);
      return assignLibraryEntryFolder(initialized, "foundry-documents", actor.uuid, folderId);
    }).catch(error => {
      globalThis.console?.warn?.("NEXUS | Não foi possível organizar o Actor na Biblioteca.", error);
    });
  });

  let disposed = false;
  return () => {
    if (disposed) return;
    disposed = true;
    if (hookId !== undefined && hookId !== null) hooks.off?.("createActor", hookId);
  };
}
