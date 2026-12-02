import {
  createLibraryResourceDefinition,
  deriveIndependentLibraryResource,
  createLibraryResourceReference,
  createLibraryResourceInstance,
  resolveLibraryResourceReference,
  updateLibraryResourceDefinition
} from "./library-resource-model.js";
import { getLegacyNexusLibraryFlags, readNexusLibraryStore, updateNexusLibraryStore } from "./library-store.js";

const makeId = prefix => {
  const random = globalThis.crypto?.randomUUID?.() ??
    globalThis.foundry?.utils?.randomID?.(16) ??
    (Date.now().toString(36) + Math.random().toString(36).slice(2, 12));
  return String(prefix) + "-" + String(random).replace(/[^a-z0-9-]/gi, "").slice(0, 48);
};

function requireUser(getUser) {
  const user = getUser?.();
  if (!user || typeof user.getFlag !== "function" || typeof user.setFlag !== "function") {
    throw new Error("O armazenamento pessoal da Biblioteca não está disponível.");
  }
  return user;
}

/**
 * Repository for personal NEXUS resource definitions. Foundry-native world
 * sharing remains the responsibility of managed compendium documents.
 */
export function createLibraryResourceRepository({ getUser } = {}) {
  if (typeof getUser !== "function") throw new TypeError("getUser() é obrigatório.");

  const read = () => {
    const user = requireUser(getUser);
    return readNexusLibraryStore(user, getLegacyNexusLibraryFlags(user)).store;
  };
  const assertUnique = (records, id, label) => {
    if (records.some(record => record.id === id)) throw new Error("Já existe " + label + " com este identificador.");
  };

  const listDefinitions = () => read().resourceDefinitions;
  const listReferences = () => read().resourceReferences;
  const listInstances = () => read().resourceInstances;
  const getDefinition = id => read().resourceDefinitions.find(item => item.id === String(id)) ?? null;

  const createBase = async input => {
    const user = requireUser(getUser);
    const id = String(input?.id ?? makeId("base"));
    let created = null;
    await updateNexusLibraryStore(user, store => {
      assertUnique(store.resourceDefinitions, id, "uma definição");
      created = createLibraryResourceDefinition({ ...input, id, mode: "base" });
      store.resourceDefinitions.push(created);
      return store;
    });
    return created;
  };

  const createShared = async (sourceId, { id = makeId("shared"), name } = {}) => {
    const user = requireUser(getUser);
    let created = null;
    await updateNexusLibraryStore(user, store => {
      const source = store.resourceDefinitions.find(item => item.id === String(sourceId));
      if (!source) throw new Error("O Modelo Base ou Compartilhado de origem não existe.");
      assertUnique(store.resourceDefinitions, id, "uma definição");
      created = createLibraryResourceDefinition({
        id,
        mode: "shared",
        kind: source.kind,
        type: source.type,
        name: String(name ?? source.name + " (compartilhado)"),
        content: source.content,
        provenance: { sourceId: source.id, sourceVersion: source.version }
      });
      store.resourceDefinitions.push(created);
      return store;
    });
    return created;
  };

  const derive = async (sourceId, { id = makeId("base"), name } = {}) => {
    const user = requireUser(getUser);
    let created = null;
    await updateNexusLibraryStore(user, store => {
      const source = store.resourceDefinitions.find(item => item.id === String(sourceId));
      if (!source) throw new Error("A definição de origem não existe.");
      assertUnique(store.resourceDefinitions, id, "uma definição");
      created = deriveIndependentLibraryResource(source, { id, name });
      store.resourceDefinitions.push(created);
      return store;
    });
    return created;
  };

  const update = async (id, content) => {
    const user = requireUser(getUser);
    let updated = null;
    await updateNexusLibraryStore(user, store => {
      const index = store.resourceDefinitions.findIndex(item => item.id === String(id));
      if (index < 0) throw new Error("A definição não existe mais na Biblioteca.");
      updated = updateLibraryResourceDefinition(store.resourceDefinitions[index], content);
      store.resourceDefinitions[index] = updated;
      return store;
    });
    return updated;
  };

  const addReference = async ({ id = makeId("ref"), targetId, display = {} } = {}) => {
    const user = requireUser(getUser);
    const reference = createLibraryResourceReference({ id, targetId, display });
    await updateNexusLibraryStore(user, store => {
      if (!store.resourceDefinitions.some(item => item.id === reference.targetId)) {
        throw new Error("O destino da referência não existe na Biblioteca.");
      }
      assertUnique(store.resourceReferences, reference.id, "uma referência");
      store.resourceReferences.push(reference);
      return store;
    });
    return reference;
  };

  const addInstance = async ({ id = makeId("instance"), definitionId, display = {} } = {}) => {
    const user = requireUser(getUser);
    const instance = createLibraryResourceInstance({ id, definitionId, display });
    await updateNexusLibraryStore(user, store => {
      if (!store.resourceDefinitions.some(item => item.id === instance.definitionId)) {
        throw new Error("A definição da instância não existe na Biblioteca.");
      }
      assertUnique(store.resourceInstances, instance.id, "uma instância");
      store.resourceInstances.push(instance);
      return store;
    });
    return instance;
  };

  const resolveReference = id => {
    const store = read();
    const reference = store.resourceReferences.find(item => item.id === String(id));
    if (!reference) return Object.freeze({ status: "unavailable", referenceId: String(id) });
    return resolveLibraryResourceReference(reference,
      targetId => store.resourceDefinitions.find(item => item.id === targetId) ?? null);
  };

  const resolveInstance = id => {
    const store = read();
    const instance = store.resourceInstances.find(item => item.id === String(id));
    if (!instance) return Object.freeze({ status: "unavailable", instanceId: String(id) });
    const definition = store.resourceDefinitions.find(item => item.id === instance.definitionId);
    return definition
      ? Object.freeze({ status: "resolved", instance, definition })
      : Object.freeze({ status: "unavailable", instance, definitionId: instance.definitionId });
  };

  const removeReference = async id => {
    const user = requireUser(getUser);
    let removed = false;
    await updateNexusLibraryStore(user, store => {
      const before = store.resourceReferences.length;
      store.resourceReferences = store.resourceReferences.filter(item => item.id !== String(id));
      removed = store.resourceReferences.length !== before;
      return store;
    });
    return removed;
  };

  const removeDefinition = async id => {
    const user = requireUser(getUser);
    let removed = false;
    await updateNexusLibraryStore(user, store => {
      const targetId = String(id);
      const definition = store.resourceDefinitions.find(item => item.id === targetId);
      if (!definition) return store;
      const referenced = store.resourceReferences.some(item => item.targetId === targetId);
      const instantiated = store.resourceInstances.some(item => item.definitionId === targetId);
      const derived = store.resourceDefinitions.some(item => item.provenance?.sourceId === targetId);
      if (referenced || instantiated || derived) {
        throw new Error("Esta definição possui referências, instâncias ou derivações. Remova ou redirecione essas dependências primeiro.");
      }
      store.resourceDefinitions = store.resourceDefinitions.filter(item => item.id !== targetId);
      removed = true;
      return store;
    });
    return removed;
  };

  return Object.freeze({
    listDefinitions, listReferences, listInstances, getDefinition,
    createBase, createShared, derive, update, addReference, addInstance,
    resolveReference, resolveInstance, removeReference, removeDefinition
  });
}
