import {
  serializeActorPropertyWrite,
  writePropertyExpressionInQueue
} from "./actor-property-writes.js";

const UNSAFE_SEGMENTS = new Set(["__proto__", "prototype", "constructor"]);
const defaultGetPath = (root, path) => {
  const parts = String(path ?? "").split(".");
  if (!path || parts.some(part => !part || UNSAFE_SEGMENTS.has(part))) return undefined;
  return parts.reduce((value, key) => value?.[key], root);
};
const defaultClone = value => globalThis.foundry?.utils?.deepClone
  ? globalThis.foundry.utils.deepClone(value)
  : structuredClone(value);
const defaultSetPath = (target, path, value) => {
  const parts = String(path ?? "").split(".");
  if (!path || parts.some(part => !part || UNSAFE_SEGMENTS.has(part))) {
    throw new TypeError("O destino da propriedade é inválido.");
  }
  let current = target;
  for (const part of parts.slice(0, -1)) {
    if (!current[part] || typeof current[part] !== "object" || Array.isArray(current[part])) current[part] = {};
    current = current[part];
  }
  current[parts.at(-1)] = value;
};

export class ActorPropertyWriteError extends Error {
  constructor(code, message, details = {}) {
    super(message);
    this.name = "ActorPropertyWriteError";
    this.code = code;
    this.fallbackValue = details.fallbackValue;
    this.suppressQueueNotification = true;
  }
}

/**
 * Centralized Actor property value writer. It owns validation and persistence,
 * while UI adapters remain responsible for presenting errors and refreshing.
 */
export function createActorPropertyWriteService({
  runtime,
  evaluateExpression,
  evaluateSkillFormula,
  resolveFormulaIdentifier,
  isMediaSource,
  defaultTokenImage,
  getDefaultTokenImage,
  getPath = defaultGetPath,
  clone = defaultClone,
  setPath = defaultSetPath,
  getUser = () => globalThis.game?.user
} = {}) {
  if (!runtime || typeof runtime.resolve !== "function"
    || typeof runtime.resolveAliasPath !== "function"
    || typeof runtime.normalizePropertyPath !== "function"
    || typeof runtime.getCustomAliasData !== "function") {
    throw new TypeError("O escritor exige um runtime de propriedades NEXUS válido.");
  }
  for (const [name, dependency] of Object.entries({
    evaluateExpression,
    evaluateSkillFormula,
    resolveFormulaIdentifier,
    isMediaSource,
    getDefaultTokenImage
  })) {
    if (typeof dependency !== "function") {
      throw new TypeError("Dependência obrigatória do escritor de propriedades: " + name);
    }
  }
  if (typeof defaultTokenImage !== "string" || !defaultTokenImage) {
    throw new TypeError("A imagem padrão de token é obrigatória.");
  }

  const write = (actor, rawPath, rawValue, kind = "string") => serializeActorPropertyWrite(actor, async () => {
    if (typeof actor.canUserModify === "function" && !actor.canUserModify(getUser(), "update")) {
      throw new ActorPropertyWriteError("permission-denied", "Você não tem permissão para alterar este Actor.");
    }

    const path = runtime.normalizePropertyPath(rawPath);
    if (!path || path.split(".").some(part => UNSAFE_SEGMENTS.has(part))) {
      throw new ActorPropertyWriteError("invalid-path", "Caminho de propriedade inválido.");
    }

    const resolvedPath = runtime.resolve(actor, path);
    const aliasInfo = resolvedPath?.alias ? runtime.resolveAliasPath(actor, path) : null;
    if (resolvedPath?.ambiguous || aliasInfo?.ambiguous) {
      throw new ActorPropertyWriteError(
        "ambiguous-alias",
        "A propriedade possui referências antigas ambíguas e não pode ser alterada com segurança."
      );
    }
    const targetPath = resolvedPath?.virtual
      ? resolvedPath.sourcePath
      : resolvedPath?.alias
        ? (aliasInfo?.path || "")
        : resolvedPath?.path;
    const skillFormulaMatch = path.match(/^skills\.([a-zA-Z0-9_-]+)\.formula$/);
    const trimmedValue = typeof rawValue === "string" ? rawValue.trim() : rawValue;
    let value = rawValue;
    const expression = typeof value === "string"
      ? trimmedValue.match(/^\{\{\s*([\s\S]+?)\s*\}\}$/)
      : null;

    if (!expression && typeof trimmedValue === "string"
      && /^(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')$/.test(trimmedValue)) {
      const quotedValue = evaluateExpression(trimmedValue, () => undefined);
      if (typeof quotedValue === "string") value = quotedValue;
    }

    if (expression) {
      const calculated = skillFormulaMatch
        ? evaluateSkillFormula(actor, skillFormulaMatch[1], String(value))
        : evaluateExpression(expression[1].trim(), identifier =>
            runtime.resolve(actor, resolveFormulaIdentifier(identifier), 1).value
          );
      const incompatible = calculated === null
        || (kind === "number" && typeof calculated !== "number")
        || (kind === "boolean" && typeof calculated !== "boolean")
        || (kind === "string" && typeof calculated !== "string");
      if (incompatible || (resolvedPath?.readOnly && !resolvedPath?.formulaEditable && !skillFormulaMatch)) {
        throw new ActorPropertyWriteError(
          "invalid-expression",
          "Expressão inválida para esta propriedade. Verifique as referências e o tipo do resultado."
        );
      }
      if (skillFormulaMatch) {
        await actor.update({ [`system.skills.${skillFormulaMatch[1]}.formula`]: String(value).trim().slice(0, 500) }, { render: false });
      } else {
        await writePropertyExpressionInQueue(actor, path, String(value));
      }
      return Object.freeze({ path, value: calculated, expression: true, clearedExpression: false });
    }

    if (skillFormulaMatch) {
      const formula = String(value ?? "").trim().slice(0, 500);
      const calculated = formula ? evaluateSkillFormula(actor, skillFormulaMatch[1], formula) : 0;
      if (formula && (typeof calculated !== "number" || !Number.isFinite(calculated))) {
        throw new ActorPropertyWriteError(
          "invalid-skill-formula",
          "Fórmula inválida. Use caminhos de propriedades numéricas e operadores suportados."
        );
      }
      await actor.update({ [`system.skills.${skillFormulaMatch[1]}.formula`]: formula }, { render: false });
      return Object.freeze({ path, value: calculated, expression: false, skillFormula: true });
    }

    const existingExpressions = actor.getFlag?.("nexus", "propertyExpressions")
      ?? actor.flags?.nexus?.propertyExpressions
      ?? {};
    const existingExpression = getPath(existingExpressions, path);
    if (resolvedPath?.readOnly) {
      if (String(value ?? "").trim() === "" && typeof existingExpression === "string") {
        await writePropertyExpressionInQueue(actor, path, null);
        return Object.freeze({ path, value: resolvedPath.value, expression: false, clearedExpression: true });
      }
      throw new ActorPropertyWriteError(
        "read-only",
        "Esta propriedade é calculada ou somente de leitura. Para alterar seu resultado, edite suas dependências ou configure uma fórmula personalizada quando permitido.",
        { fallbackValue: String(runtime.resolve(actor, path).value ?? "") }
      );
    }

    if (kind === "number") {
      if (String(value).trim() === "") value = 0;
      else if (!Number.isFinite(Number(value))) {
        throw new ActorPropertyWriteError("invalid-number", "Informe um número válido ou uma expressão entre {{ }}.");
      } else value = Number(value);
    } else if (kind === "boolean") {
      if (String(value).trim() === "") value = false;
      else if (!["true", "false"].includes(String(value).trim().toLowerCase())) {
        throw new ActorPropertyWriteError("invalid-boolean", "Informe true ou false, ou uma referência booleana entre {{ }}.");
      } else value = String(value).trim().toLowerCase() === "true";
    }

    if (path === "name") {
      await actor.update({ name: String(value).slice(0, 100) }, { render: false });
    } else if (["img", "prototypeToken.texture.src"].includes(targetPath)) {
      const imagePath = String(value).trim().slice(0, 2048);
      if (targetPath === "prototypeToken.texture.src" && !imagePath) {
        await actor.update({ "prototypeToken.texture.src": defaultTokenImage }, { render: false });
        value = defaultTokenImage;
      } else if (targetPath === "img" && !imagePath) {
        await actor.update({ img: "" }, { render: false });
        value = "";
      } else if (!isMediaSource(imagePath)) {
        const fallbackValue = path === "img" || path === "identity.portrait.img"
          ? actor.img ?? ""
          : getDefaultTokenImage(actor);
        throw new ActorPropertyWriteError(
          "invalid-media",
          "Imagem inválida. Informe uma imagem válida ou uma propriedade que contenha uma imagem.",
          { fallbackValue }
        );
      } else {
        await actor.update(targetPath === "img" ? { img: imagePath } : { [targetPath]: imagePath }, { render: false });
        value = imagePath;
      }
    } else if (targetPath === "prototypeToken.ring.colors.ring") {
      const color = String(value).trim();
      if (!/^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(color)) {
        throw new ActorPropertyWriteError("invalid-color", "Informe uma cor hexadecimal válida.");
      }
      await actor.update({ "prototypeToken.ring.colors.ring": color }, { render: false });
      value = color;
    } else if (resolvedPath?.alias && !targetPath) {
      const suffix = aliasInfo?.suffix === "exib" ? "exibicao" : aliasInfo?.suffix;
      const customPath = [
        resolvedPath.alias.key,
        suffix || (["attribute", "resource"].includes(resolvedPath.alias.type) ? "value" : "")
      ].filter(Boolean).join(".");
      const customData = clone(runtime.getCustomAliasData(actor));
      setPath(customData, customPath, value);
      await actor.setFlag("nexus", "customData", customData);
    } else {
      const updateTargetPath = String(targetPath || path);
      const actorRootPath = ["name", "img"].includes(updateTargetPath)
        || updateTargetPath.startsWith("prototypeToken.");
      const updatePath = resolvedPath?.virtual && actorRootPath
        ? updateTargetPath
        : "system." + updateTargetPath;
      await actor.update({ [updatePath]: value }, { render: false });
    }

    if (typeof existingExpression === "string") {
      await writePropertyExpressionInQueue(actor, path, null);
    }
    return Object.freeze({ path, value, expression: false, clearedExpression: typeof existingExpression === "string" });
  });

  return Object.freeze({ write });
}
