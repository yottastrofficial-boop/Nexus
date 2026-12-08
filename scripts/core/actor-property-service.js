import { serializeActorPropertyWrite, writePropertyExpression } from "./actor-property-writes.js";

const SAFE_PATH = /^[a-zA-Z][a-zA-Z0-9_-]*(?:\.[a-zA-Z][a-zA-Z0-9_-]*)*$/;
const BLOCKED = new Set(["__proto__", "prototype", "constructor"]);

function normalizePath(value) {
  const path = String(value ?? "").trim().replace(/^(?:actor\.|system\.)+/, "");
  if (!path || path.length > 300 || !SAFE_PATH.test(path) || path.split(".").some(part => BLOCKED.has(part))) {
    throw new TypeError("Caminho de propriedade inválido.");
  }
  return path;
}

function setSafePath(target, path, value) {
  const parts = normalizePath(path).split(".");
  let current = target;
  for (const part of parts.slice(0, -1)) {
    const child = current[part];
    if (child === undefined || child === null) current[part] = {};
    else if (typeof child !== "object" || Array.isArray(child)) {
      throw new TypeError("O caminho de gravação conflita com um valor existente.");
    }
    current = current[part];
  }
  current[parts.at(-1)] = value;
}

/**
 * Public Actor property boundary. Reads are live compositions of the canonical
 * Actor read model; writes are serialized per Actor and delegated to Foundry
 * document updates or the existing nexus.customData flag.
 */
export function createActorPropertyService({
  readModel,
  resolve,
  resolveAlias,
  getCustomData,
  invalidate,
  hooks = globalThis.Hooks,
  clone = value => globalThis.foundry.utils.deepClone(value),
  setPath = setSafePath
} = {}) {
  for (const [name, dependency] of Object.entries({ readModel, resolve, resolveAlias, getCustomData, invalidate })) {
    if (typeof dependency !== "function") throw new TypeError("Dependência obrigatória do serviço de propriedades: " + name);
  }

  const assertActor = actor => {
    if (!actor || typeof actor !== "object") throw new TypeError("Actor válido é obrigatório.");
    return actor;
  };
  const read = (actor, options) => readModel(assertActor(actor), options);
  const describe = (actor, path) => {
    const normalized = normalizePath(path);
    const model = read(actor);
    const entry = model.getByPath(normalized);
    if (entry) return entry;
    const resolved = resolve(actor, normalized) ?? {};
    return Object.freeze({
      path: normalized,
      value: resolved.value,
      hasValue: resolved.value !== undefined,
      readOnly: resolved.readOnly === true,
      virtual: resolved.virtual === true,
      expression: resolved.expression === true,
      alias: resolved.alias ?? null,
      sourcePath: resolved.sourcePath ?? "",
      destination: Object.freeze(resolved.virtual
        ? { kind: "virtual", path: normalized }
        : { kind: "actorSystem", path: String(resolved.path || normalized).replace(/^system\./, "") })
    });
  };
  const get = (actor, path) => resolve(assertActor(actor), normalizePath(path));
  const list = (actor, options) => read(actor, options).list;
  const catalog = (actor, options) => read(actor, options).catalog;

  const write = (actor, path, value, options = {}) => {
    assertActor(actor);
    const normalized = normalizePath(path);
    return serializeActorPropertyWrite(actor, async () => {
      const binding = resolve(actor, normalized) ?? {};
      const aliasInfo = resolveAlias(actor, normalized) ?? {};
      const isExpression = options.expression === true;
      if (isExpression) {
        if (binding.readOnly && !binding.formulaEditable) {
          throw new Error("Esta propriedade não permite fórmulas personalizadas.");
        }
        await writePropertyExpression(actor, normalized, value == null ? null : String(value), { render: false, nexusPropertyService: true });
      } else {
        if (binding.readOnly || (binding.virtual && !binding.sourcePath) || aliasInfo.suffix === "percentage") {
          throw new Error("Esta propriedade é calculada ou somente de leitura.");
        }
        if (aliasInfo.alias && !aliasInfo.path) {
          const customData = clone(getCustomData(actor) ?? {});
          const storedRoot = String(aliasInfo.alias.key).split(".").reduce((current, part) => current?.[part], customData);
          const defaultSuffix = storedRoot && typeof storedRoot === "object" && Object.hasOwn(storedRoot, "value") ? "value" : "";
          const suffix = aliasInfo.suffix === "exib" ? "exibicao" : (aliasInfo.suffix || defaultSuffix);
          const target = [aliasInfo.alias.key, suffix].filter(Boolean).join(".");
          setPath(customData, target, value);
          await actor.setFlag("nexus", "customData", customData, { render: false, nexusPropertyService: true });
        } else {
          const resolvedTarget = aliasInfo.alias
            ? aliasInfo.path
            : (binding.sourcePath || binding.path || normalized);
          const target = String(resolvedTarget).replace(/^system\./, "");
          if (!SAFE_PATH.test(target) || target.split(".").some(part => BLOCKED.has(part))) {
            throw new TypeError("Destino físico de propriedade inválido.");
          }
          const documentPath = ["name", "img"].includes(target) || target.startsWith("prototypeToken.");
          await actor.update({ [documentPath ? target : "system." + target]: value }, { render: false, nexusPropertyService: true });
        }
      }
      // Clear a previous formula only after the replacement value has been persisted.
      // Keeping both operations in this queue prevents an interleaving write.
      const clearedExpression = !isExpression && options.clearExpression === true;
      if (clearedExpression) {
        await writePropertyExpression(actor, normalized, null, { render: false, nexusPropertyService: true });
      }
      invalidate(actor);
      hooks?.callAll?.("nexusPropertyUpdated", actor, normalized, { value, expression: isExpression, clearedExpression });
      return get(actor, normalized);
    });
  };

  const subscribe = (actor, callback) => {
    assertActor(actor);
    if (typeof callback !== "function") throw new TypeError("Callback de atualização deve ser uma função.");
    if (!hooks?.on || !hooks?.off) throw new Error("Hooks do Foundry não estão disponíveis para inscrição.");
    const updateHookId = hooks.on("updateActor", (updatedActor, changes, options) => {
      if (options?.nexusPropertyService) return;
      if (updatedActor === actor || (actor.id && updatedActor?.id === actor.id)) {
        callback({ actor: updatedActor, changes, options, source: "foundry" });
      }
    });
    const propertyHookId = hooks.on("nexusPropertyUpdated", (updatedActor, path, detail) => {
      if (updatedActor === actor || (actor.id && updatedActor?.id === actor.id)) {
        callback({ actor: updatedActor, path, detail, source: "nexus" });
      }
    });
    return () => {
      hooks.off("updateActor", updateHookId);
      hooks.off("nexusPropertyUpdated", propertyHookId);
    };
  };

  return Object.freeze({
    read,
    list,
    catalog,
    describe,
    get,
    write,
    subscribe,
    invalidate: actor => invalidate(assertActor(actor))
  });
}
