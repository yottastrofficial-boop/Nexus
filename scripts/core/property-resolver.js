/**
 * Contextual Actor property resolver used by the NEXUS sheet.
 *
 * The resolver composes the existing rulebook schema, path normalization,
 * formula engine and Actor alias storage. It owns no schema, cache or data.
 */
export function createNexusPropertyResolver({
  evaluateExpression,
  resolveFormulaIdentifier,
  normalizePropertyPath,
  getDefaultTokenImage,
  getPath,
  getRulebookPropertyValue,
  resolveAliasPath,
  getCustomAliasValue,
  evaluateAliasExpression
} = {}) {
  const dependencies = {
    evaluateExpression,
    resolveFormulaIdentifier,
    normalizePropertyPath,
    getDefaultTokenImage,
    getPath,
    getRulebookPropertyValue,
    resolveAliasPath,
    getCustomAliasValue,
    evaluateAliasExpression
  };
  for (const [name, value] of Object.entries(dependencies)) {
    if (typeof value !== "function") throw new TypeError("Dependência obrigatória do resolver de propriedades: " + name);
  }

  const resolve = (actor, expression, depth = 0) => {
    const raw = String(expression ?? "").trim();
    if (depth > 8) return { value: "", path: "" };
    const wrapped = raw.match(/^\{\{\s*([^{}]+?)\s*\}\}$/);
    const formulaSource = wrapped ? wrapped[1].trim() : raw;
    if ((wrapped && !/^[a-zA-Z_][a-zA-Z0-9_.-]*$/.test(formulaSource)) || /[()+*/%<>=!]|\s[+-]\s/.test(formulaSource)) {
      const calculated = evaluateExpression(formulaSource, identifier =>
        resolve(actor, resolveFormulaIdentifier(identifier), depth + 1).value
      );
      if (calculated !== null) return { value: calculated, path: "", readOnly: true, virtual: true, expression: true };
    }
    const match = raw.match(/^\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}$/);
    const source = normalizePropertyPath(resolveFormulaIdentifier(match ? match[1] : raw));
    if (!source || source.split(".").some(part => ["__proto__", "prototype", "constructor"].includes(part))) {
      return { value: "", path: "" };
    }
    const aliases = { attribute: "attributes", resource: "resources", identity: "identity", combat: "combat", skill: "skills" };
    const parts = source.split(".");
    if (parts[0] === "actor") parts.shift();
    if (parts[0] === "system") parts.shift();
    else if (aliases[parts[0]]) parts[0] = aliases[parts[0]];
    const path = parts.join(".");
    const shortDisplayPath = path.endsWith(".exib") ? path.slice(0, -5) + ".exibicao" : "";
    const virtualPaths = {
      "identity.portrait.img": { value: actor?.img ?? "", sourcePath: "img" },
      "identity.token.img": { value: getDefaultTokenImage(actor), sourcePath: "prototypeToken.texture.src" },
      "token.img": { value: getDefaultTokenImage(actor), sourcePath: "prototypeToken.texture.src" },
      "identity.token.border": { value: actor?.prototypeToken?.ring?.colors?.ring ?? "", sourcePath: "prototypeToken.ring.colors.ring" },
      "token.border": { value: actor?.prototypeToken?.ring?.colors?.ring ?? "", sourcePath: "prototypeToken.ring.colors.ring" }
    };
    if (virtualPaths[path]) return { value: virtualPaths[path].value, path, sourcePath: virtualPaths[path].sourcePath, virtual: true };
    if (shortDisplayPath && getPath(actor?.system ?? {}, path) === undefined && getPath(actor?.system ?? {}, shortDisplayPath) !== undefined) {
      return { value: getPath(actor.system, shortDisplayPath), path, sourcePath: shortDisplayPath };
    }
    if (path === "name") {
      const nameExpressions = actor?.getFlag?.("nexus", "propertyExpressions") ?? actor?.flags?.nexus?.propertyExpressions ?? {};
      const nameExpression = getPath(nameExpressions, "name");
      if (typeof nameExpression === "string" && nameExpression.trim() && depth < 8) {
        const source = nameExpression.trim().replace(/^\{\{\s*([\s\S]*?)\s*\}\}$/, "$1");
        const calculated = evaluateExpression(source, identifier =>
          resolve(actor, resolveFormulaIdentifier(identifier), depth + 1).value
        );
        if (calculated !== null) return { value: calculated, path: "name", sourcePath: "name", virtual: true, expression: true, formula: nameExpression };
      }
      return { value: actor?.name ?? "", path: "name" };
    }
    if (path === "img") return { value: actor?.img ?? "", path: "img" };
    if (["uuid", "id", "_id"].includes(path)) return { value: actor?.[path] ?? "", path, readOnly: true };

    const rulebookProperty = getRulebookPropertyValue(actor, path) ?? { matched: false };
    const propertyExpressions = actor?.getFlag?.("nexus", "propertyExpressions") ?? actor?.flags?.nexus?.propertyExpressions ?? {};
    const storedPropertyExpression = getPath(propertyExpressions, path);
    if (typeof storedPropertyExpression === "string" && storedPropertyExpression.trim() && depth < 8) {
      const expressionSource = storedPropertyExpression.trim().replace(/^\{\{\s*([\s\S]*?)\s*\}\}$/, "$1");
      const calculated = evaluateExpression(expressionSource, identifier =>
        resolve(actor, resolveFormulaIdentifier(identifier), depth + 1).value
      );
      if (calculated !== null) {
        return {
          value: calculated,
          path,
          sourcePath: rulebookProperty.sourcePath ?? path,
          virtual: true,
          readOnly: rulebookProperty.readOnly ?? false,
          expression: true,
          formula: storedPropertyExpression,
          formulaEditable: rulebookProperty.formulaEditable === true
        };
      }
    }
    if (rulebookProperty.matched) {
      return {
        value: rulebookProperty.value,
        path,
        sourcePath: rulebookProperty.sourcePath,
        virtual: true,
        readOnly: rulebookProperty.readOnly ?? false,
        formula: rulebookProperty.formula ?? "",
        formulaEditable: rulebookProperty.formulaEditable === true
      };
    }

    const alias = resolveAliasPath(actor, path);
    if (alias.ambiguous) return { value: "", path: "", ambiguous: true };
    // Percentual é um valor derivado de recursos com value/max. Nunca deve
    // ser tratado como um destino de gravação do objeto inteiro.
    if (alias.alias && alias.suffix === "percentage") {
      const sourceValue = alias.alias.targetPath
        ? getPath(actor?.system ?? {}, alias.alias.targetPath)
        : getCustomAliasValue(actor, alias.alias);
      const current = sourceValue && typeof sourceValue === "object" && !Array.isArray(sourceValue)
        ? sourceValue.value
        : undefined;
      const maximum = sourceValue && typeof sourceValue === "object" && !Array.isArray(sourceValue)
        ? sourceValue.max
        : undefined;
      const value = typeof current === "number" && Number.isFinite(current)
        && typeof maximum === "number" && Number.isFinite(maximum) && maximum > 0
        ? Math.round(current / maximum * 100)
        : null;
      return { value, path, alias: alias.alias, virtual: true, readOnly: true };
    }
    const resolvedAliasTarget = alias.path && alias.path !== path && depth < 8
      ? resolve(actor, alias.path, depth + 1)
      : null;
    const readCustomAliasValue = () => {
      const customValue = getCustomAliasValue(actor, alias.alias);
      const customPath = alias.suffix === "exib" ? "exibicao" : alias.suffix;
      return customPath ? getPath(customValue, customPath) : customValue;
    };
    let value = alias.alias
      ? (alias.path
        ? (resolvedAliasTarget && resolvedAliasTarget.value !== undefined
          ? resolvedAliasTarget.value
          : (virtualPaths[alias.path]?.value ?? (alias.path === "name" ? actor?.name : alias.path === "img" ? actor?.img : getPath(actor?.system ?? {}, alias.path))))
        : (alias.alias?.[alias.suffix] !== undefined ? alias.alias[alias.suffix] : readCustomAliasValue()))
      : getPath(actor?.system ?? {}, path);
    // Only alias storage uses the legacy { value, ...metadata } wrapper.
    // Ordinary Actor properties may legitimately be objects with their own
    // `value` member and must retain the complete runtime value.
    value = alias.alias && value && typeof value === "object" && !Array.isArray(value)
      && Object.hasOwn(value, "value") ? value.value : value;
    if (alias.alias && alias.suffix === "name" && (value === undefined || value === null || value === "")) value = alias.alias.label;
    if (alias.alias && ["exib", "exibicao"].includes(alias.suffix) && (value === undefined || value === null || value === "")) {
      value = alias.alias.exib ?? alias.alias.label;
    }
    if (alias.alias && ["", "value"].includes(alias.suffix) && alias.alias.calculationMode === "formula" && alias.alias.formula && depth < 8) {
      const calculated = evaluateAliasExpression(actor, alias.alias.formula, depth + 1);
      if (calculated !== null) value = calculated;
    }
    const isAttributeAlias = alias.alias?.category === "attributes" || /^attributes\./.test(String(alias.alias?.key ?? ""));
    if (isAttributeAlias && alias.suffix === "checkbonus" && typeof value === "string" && depth < 8) {
      const calculated = evaluateAliasExpression(actor, value, depth + 1);
      if (calculated !== null) value = calculated;
    }
    return {
      value,
      path,
      alias: alias.alias,
      ...(resolvedAliasTarget ? {
        sourcePath: resolvedAliasTarget.sourcePath,
        virtual: resolvedAliasTarget.virtual,
        readOnly: resolvedAliasTarget.readOnly,
        expression: resolvedAliasTarget.expression,
        formula: resolvedAliasTarget.formula,
        formulaEditable: resolvedAliasTarget.formulaEditable
      } : {})
    };
  };

  return Object.freeze({ resolve });
}
