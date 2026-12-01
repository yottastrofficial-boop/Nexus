/**
 * Foundry user-flag persistence adapter for generic Workspace sessions.
 * The Workspace itself remains storage-agnostic; this adapter stores one
 * independent session per module/workspace ID.
 */
const clean = value => String(value ?? "").trim();
const userWriteQueues = new WeakMap();
const clone = value => {
  if (value === undefined) return undefined;
  return JSON.parse(JSON.stringify(value));
};

export function createFoundryWorkspaceSessionManager({
  workspace,
  user,
  workspaceId,
  namespace = "nexus",
  flag = "workspaceSessions",
  maxSerializedLength = 256_000
} = {}) {
  if (!workspace || typeof workspace.serializeSession !== "function" ||
      typeof workspace.restoreSession !== "function") {
    throw new TypeError("O gerenciador de sessão exige um Workspace serializável.");
  }
  if (!user || typeof user.getFlag !== "function" || typeof user.setFlag !== "function") {
    throw new TypeError("O gerenciador de sessão exige um usuário Foundry com acesso a flags.");
  }
  const id = clean(workspaceId);
  if (!id) throw new TypeError("O Workspace precisa de um identificador de sessão.");
  const scope = clean(namespace) || "nexus";
  const flagName = clean(flag) || "workspaceSessions";
  let queueState = userWriteQueues.get(user);
  if (!queueState) {
    queueState = { promise: Promise.resolve() };
    userWriteQueues.set(user, queueState);
  }
  const enqueue = task => {
    const result = queueState.promise.then(task, task);
    queueState.promise = result.catch(() => undefined);
    return result;
  };
  const readStore = async () => {
    const raw = await user.getFlag(scope, flagName);
    return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  };

  return {
    workspaceId: id,
    async save() {
      return enqueue(async () => {
        const serialized = JSON.stringify(workspace.serializeSession());
        if (serialized.length > maxSerializedLength) {
          throw new Error("A sessão excede o limite de armazenamento permitido.");
        }
        const snapshot = JSON.parse(serialized);
        const store = await readStore();
        await user.setFlag(scope, flagName, { ...store, [id]: snapshot });
        return true;
      });
    },
    async restore() {
      await queueState.promise;
      const store = await readStore();
      const snapshot = store[id];
      if (!snapshot) return false;
      workspace.restoreSession(clone(snapshot));
      return true;
    },
    async clear() {
      return enqueue(async () => {
        const store = await readStore();
        if (!(id in store)) return false;
        delete store[id];
        if (Object.keys(store).length === 0 && typeof user.unsetFlag === "function") {
          await user.unsetFlag(scope, flagName);
        } else {
          await user.setFlag(scope, flagName, store);
        }
        return true;
      });
    },
    async hasSavedSession() {
      const store = await readStore();
      return Boolean(store[id]);
    }
  };
}
