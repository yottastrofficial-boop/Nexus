import { snapshotActorPropertyValue } from "./property-read-model.js";

/**
 * Public read-only facade for NEXUS Actor properties.
 *
 * Writes intentionally remain outside this API until the write contract,
 * permissions and notification semantics have their own integration gate.
 */
export function createActorPropertyReadService({
  runtime,
  buildCatalog,
  hooks = globalThis.Hooks,
  writeService = null
} = {}) {
  if (!runtime || typeof runtime.resolve !== "function"
    || typeof runtime.createReadModel !== "function"
    || typeof runtime.normalizePropertyPath !== "function"
    || typeof runtime.collectPropertyPaths !== "function") {
    throw new TypeError("O serviço exige um runtime de propriedades NEXUS válido.");
  }
  if (typeof buildCatalog !== "function") {
    throw new TypeError("O construtor do catálogo de propriedades é obrigatório.");
  }

  const assertActor = actor => {
    if (!actor || (typeof actor !== "object" && typeof actor !== "function")) {
      throw new TypeError("Actor válido é obrigatório.");
    }
    return actor;
  };
  const normalizePath = path => {
    const normalized = runtime.normalizePropertyPath(path);
    if (!normalized) throw new TypeError("Caminho de propriedade inválido.");
    return normalized;
  };
  const read = (actor, options = {}) => runtime.createReadModel(assertActor(actor), {
    ...options,
    buildCatalog: options.buildCatalog ?? buildCatalog
  });
  const get = (actor, path) => {
    const result = runtime.resolve(assertActor(actor), normalizePath(path)) ?? {};
    return Object.freeze({
      ...result,
      value: snapshotActorPropertyValue(result.value)
    });
  };
  const list = (actor, options) => read(actor, options).list;
  const catalog = (actor, options) => read(actor, options).catalog;
  const describe = (actor, path, options = {}) => {
    assertActor(actor);
    const normalized = normalizePath(path);
    const paths = new Set(runtime.collectPropertyPaths(actor));
    paths.add(normalized);
    return read(actor, { ...options, externalPaths: [...paths] }).getByPath(normalized);
  };

  if (hooks && typeof hooks.on === "function") {
    hooks.on("updateActor", updatedActor => {
      if (!updatedActor || typeof updatedActor !== "object") return;
      runtime.invalidateNativePropertyCache?.(updatedActor);
      runtime.invalidateAliasDefinitionCache?.(updatedActor);
    });
  }

  const subscribe = (actor, callback) => {
    assertActor(actor);
    if (typeof callback !== "function") {
      throw new TypeError("Callback de atualização deve ser uma função.");
    }
    if (!hooks || typeof hooks.on !== "function" || typeof hooks.off !== "function") {
      throw new Error("Hooks do Foundry não estão disponíveis para inscrição.");
    }

    const hookId = hooks.on("updateActor", (updatedActor, changes, options, userId) => {
      if (updatedActor === actor || (actor.id && updatedActor?.id === actor.id)) {
        callback({
          actor: updatedActor,
          changes,
          options,
          userId: typeof userId === "string" ? userId : null,
          source: "foundry"
        });
      }
    });

    let active = true;
    return () => {
      if (!active) return;
      active = false;
      hooks.off("updateActor", hookId);
    };
  };

  const invalidate = actor => {
    assertActor(actor);
    runtime.invalidateNativePropertyCache(actor);
    runtime.invalidateAliasDefinitionCache(actor);
  };

  const service = { read, get, describe, list, catalog, subscribe, invalidate };
  if (typeof writeService?.write === "function") {
    service.write = (actor, path, value, kind) => writeService.write(actor, path, value, kind);
  }
  return Object.freeze(service);
}
