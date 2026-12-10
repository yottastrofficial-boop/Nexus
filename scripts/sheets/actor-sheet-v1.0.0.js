import { NEXUS_LIBRARY_CATALOG } from "../../assets/library/catalog.js";
import { NEXUS_COMPONENTS as COMPONENTS, normalizeNexusComponentDimension, normalizeNexusComponentPixelDimension } from "../core/component-types.js";
import { normalizeUniversalCard } from "../core/universal-card-model.js";
import { createLibraryDefinition, createLibraryComponentInstance, applyLibraryLayoutOverrides } from "../core/library-models.js";
import { readNexusLibraryCollection, writeNexusLibraryCollection } from "../core/library-store.js";
import { DEFAULT_LAYOUT, THEME_TOKENS, THEME_PALETTES, applyScopedTheme, shouldUseLocalTheme } from "../core/theme.js";
import { DESIGN_THEME_CHOICES } from "../core/design-constants.js";
import { NexusPanelWindow } from "./panel-window.js";
import { normalizeSheetSelection, resolveSheetFocusTarget } from "./sheet-focus-controller.js";
import { createSheetInteractionState } from "./sheet-interaction-state.js";
import { installCanvasFit } from "./canvas-fit.js";
import { buildPropertyPickerCatalog } from "../core/property-catalog.js";
import { renderPropertyPicker } from "./property-picker-view.js";
import { activateActorSheetListeners } from "./actor-sheet-listeners.js";
import { serializeActorPropertyWrite } from "../core/actor-property-writes.js";
import { DEFAULT_FOUNDRY_TOKEN_IMAGE, isMediaSource, isImageSource, isVideoSource, isAudioSource, isUsableTokenSource, isSafeLink, setPreviewContent, createSheetResourcePreview, fitSheetResourcePreview, updateSheetResourcePreview } from "./actor-sheet-media.js";
import { activateCanvasViewport } from "./canvas-viewport.js";
import { resolveNexusFloatingLayer } from "../core/window-layering.js";
import { activateCanvasPlayInteractions } from "./canvas-play-interactions.js";
import { renderActorSheetRichMedia, renderActorSheetAdaptiveContent } from "./actor-sheet-rendering.js";
import { renderCanvasGroups } from "./canvas-group-rendering.js";
import { buildGroupHierarchy, getGroupDescendantComponentIds, getGroupInspectionComponentIds, getGroupsFullyContainedInSelection, getGroupsSelectedForUngroup, pruneEmptyGroups, validateGroupParent, resolveStructuralSelection, normalizeGroupHierarchyData } from "../core/group-hierarchy.js";
import { getCanvasRelativeBounds, getGroupBoundsMap, getGroupCompositionBounds, getGroupCopyOffset, normalizeGroupBounds, translateGroupBounds, translateGroupGeometry } from "../core/group-geometry.js";
import { applyGroupLayouts } from "../core/group-composition.js";
import { getNexusAttributeInitializationUpdates, migrateLegacyActorData } from "../core/migration-manager.js";
import { normalizeActorAliasDefinition, getActorAliasCustomValue } from "../core/actor-aliases.js";
import { mergeLayoutSnapshots } from "../core/layout-merge.js";
import { NEXUS_SKILLS, NEXUS_ATTRIBUTES, normalizeNexusProficientLevel, getNexusBaseModifier, getNexusSkillRows, getNexusSkillModifier, evaluateNexusSkillFormula } from "../core/skills.js";
import { NEXUS_RULEBOOK_PROPERTY_DEFINITIONS, NEXUS_RULEBOOK_PROPERTY_PATHS, getNexusRulebookPropertyValue } from "../core/property-schema.js";
import { normalizeNexusPropertyPath, normalizeNexusFormulaIdentifier } from "../core/property-paths.js";
import { evaluateNexusFormula, evaluateNexusExpression } from "../core/formula-engine.js";
import { executeTriggeredActions, getTriggeredActions, getComponentInteractions, hasKeyboardInteraction, renderInteractionEditor, applyInteractionEditorChange, applyInteractionEditorCommand, getInteractionLibrary, saveInteractionToLibrary, deleteInteractionFromLibrary, evaluateComponentRepresentation, renderPropertyPresentationEditor, renderInteractionMediaPreview, normalizeInteractionPropertyPath } from "../core/interactions.js";
import { createNexusGroupShareCode, parseNexusGroupShareCode, createNexusLayoutShareCode, parseNexusLayoutShareCode, createNexusSharePackage, parseNexusSharePackage } from "../core/library-sharing.js";

const resolveFormulaIdentifier = normalizeNexusFormulaIdentifier;

const layoutReadSnapshots = new WeakMap();
const pendingActorRulesInitialization = new WeakMap();
const layoutWriteQueues = new Map();

const ActorSheetV2 = foundry.applications.sheets.ActorSheetV2;
const HandlebarsApplicationMixin = foundry.applications.api.HandlebarsApplicationMixin;
const NexusActorSheetBase = HandlebarsApplicationMixin(ActorSheetV2);



const resolveNexusBinding = (actor, expression, depth = 0) => {
  const raw = String(expression ?? "").trim();
  if (depth > 8) return { value: "", path: "" };
  const wrapped = raw.match(/^\{\{\s*([^{}]+?)\s*\}\}$/);
  const formulaSource = wrapped ? wrapped[1].trim() : raw;
  if ((wrapped && !/^[a-zA-Z_][a-zA-Z0-9_.-]*$/.test(formulaSource)) || /[()+*/%<>=!]|\s[+-]\s/.test(formulaSource)) {
    const calculated = evaluateNexusExpression(formulaSource, identifier =>
      resolveNexusBinding(actor, resolveFormulaIdentifier(identifier), depth + 1).value
    );
    if (calculated !== null) return { value: calculated, path: "", readOnly: true, virtual: true, expression: true };
  }
  const match = raw.match(/^\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}$/);
  const source = normalizeNexusPropertyPath(resolveFormulaIdentifier(match ? match[1] : raw));
  if (!source || source.split(".").some(part => ["__proto__", "prototype", "constructor"].includes(part))) return { value: "", path: "" };
  const aliases = { attribute: "attributes", resource: "resources", identity: "identity", combat: "combat", skill: "skills" };
  const parts = source.split(".");
  if (parts[0] === "actor") parts.shift();
  if (parts[0] === "system") parts.shift();
  else if (aliases[parts[0]]) parts[0] = aliases[parts[0]];
  const path = parts.join(".");
  const shortDisplayPath = path.endsWith(".exib") ? `${path.slice(0, -5)}.exibicao` : "";
  const virtualPaths = {
    "identity.portrait.img": { value: actor?.img ?? "", sourcePath: "img" },
    "identity.token.img": { value: getFoundryDefaultTokenImage(actor), sourcePath: "prototypeToken.texture.src" },
    "token.img": { value: getFoundryDefaultTokenImage(actor), sourcePath: "prototypeToken.texture.src" },
    "identity.token.border": { value: actor?.prototypeToken?.ring?.colors?.ring ?? "", sourcePath: "prototypeToken.ring.colors.ring" },
    "token.border": { value: actor?.prototypeToken?.ring?.colors?.ring ?? "", sourcePath: "prototypeToken.ring.colors.ring" }
  };
  if (virtualPaths[path]) return { value: virtualPaths[path].value, path, sourcePath: virtualPaths[path].sourcePath, virtual: true };
  if (shortDisplayPath && getPath(actor?.system ?? {}, path) === undefined && getPath(actor?.system ?? {}, shortDisplayPath) !== undefined) return { value: getPath(actor.system, shortDisplayPath), path, sourcePath: shortDisplayPath };
  if (path === "name") {
    const nameExpressions = actor?.getFlag?.("nexus", "propertyExpressions") ?? actor?.flags?.nexus?.propertyExpressions ?? {};
    const nameExpression = getPath(nameExpressions, "name");
    if (typeof nameExpression === "string" && nameExpression.trim() && depth < 8) {
      const source = nameExpression.trim().replace(/^\{\{\s*([\s\S]*?)\s*\}\}$/, "$1");
      const calculated = evaluateNexusExpression(source, identifier =>
        resolveNexusBinding(actor, resolveFormulaIdentifier(identifier), depth + 1).value
      );
      if (calculated !== null) return { value: calculated, path: "name", sourcePath: "name", virtual: true, expression: true, formula: nameExpression };
    }
    return { value: actor?.name ?? "", path: "name" };
  }
  if (path === "img") return { value: actor?.img ?? "", path: "img" };
  if (["uuid", "id", "_id"].includes(path)) return { value: actor?.[path] ?? "", path, readOnly: true };
  const rulebookProperty = getNexusRulebookPropertyValue(actor, path);
  const propertyExpressions = actor?.getFlag?.("nexus", "propertyExpressions") ?? actor?.flags?.nexus?.propertyExpressions ?? {};
  const storedPropertyExpression = getPath(propertyExpressions, path);
  if (typeof storedPropertyExpression === "string" && storedPropertyExpression.trim() && depth < 8) {
    const expressionSource = storedPropertyExpression.trim().replace(/^\{\{\s*([\s\S]*?)\s*\}\}$/, "$1");
    const calculated = evaluateNexusExpression(expressionSource, identifier =>
      resolveNexusBinding(actor, resolveFormulaIdentifier(identifier), depth + 1).value
    );
    if (calculated !== null) {
      return { value: calculated, path, sourcePath: rulebookProperty.sourcePath ?? path, virtual: true,
        readOnly: rulebookProperty.readOnly ?? false, expression: true, formula: storedPropertyExpression,
        formulaEditable: rulebookProperty.formulaEditable === true };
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
  const resolvedAliasTarget = alias.path && alias.path !== path && depth < 8
    ? resolveNexusBinding(actor, alias.path, depth + 1).value
    : undefined;
  let value = alias.alias
    ? (alias.path ? (resolvedAliasTarget ?? virtualPaths[alias.path]?.value ?? (alias.path === "name" ? actor?.name : alias.path === "img" ? actor?.img : getPath(actor?.system ?? {}, alias.path))) : (alias.alias?.[alias.suffix] !== undefined ? alias.alias[alias.suffix] : getPath(getCustomAliasData(actor), [alias.alias.key, alias.suffix === "exib" ? "exibicao" : alias.suffix].filter(Boolean).join("."))))
    : getPath(actor?.system ?? {}, path);
  value = value && typeof value === "object" && Object.hasOwn(value, "value") ? value.value : value;
  if (alias.alias && alias.suffix === "name" && (value === undefined || value === null || value === "")) value = alias.alias.label;
  if (alias.alias && ["exib", "exibicao"].includes(alias.suffix) && (value === undefined || value === null || value === "")) value = alias.alias.exib ?? alias.alias.label;
  if (alias.alias && ["", "value"].includes(alias.suffix) && alias.alias.calculationMode === "formula" && alias.alias.formula && depth < 8) {
    const calculated = evaluateAliasExpression(actor, alias.alias.formula, depth + 1);
    if (calculated !== null) value = calculated;
  }
  if (alias.alias?.type === "attribute" && alias.suffix === "checkbonus" && typeof value === "string" && depth < 8) {
    const calculated = evaluateAliasExpression(actor, value, depth + 1);
    if (calculated !== null) value = calculated;
  }
  return { value, path, alias: alias.alias };
};

const expandNexusPropertyExpressions = (formula, actor) => String(formula ?? "").replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (_match, expression) => {
  const source = String(expression).trim();
  if (/^[a-zA-Z_][a-zA-Z0-9_.-]*$/.test(source)) {
    const binding = resolveNexusBinding(actor, resolveFormulaIdentifier(source));
    if (binding.value === undefined || binding.value === null) throw new Error("A propriedade informada não existe.");
    if (binding.virtual || binding.expression) return String(binding.value);
    const path = safeAliasKey(binding.path || resolveFormulaIdentifier(source));
    if (!path) throw new Error("Referência de propriedade inválida na fórmula.");
    return "@" + path;
  }
  const value = evaluateNexusExpression(source, identifier =>
    resolveNexusBinding(actor, resolveFormulaIdentifier(identifier)).value
  );
  if (value === null) throw new Error("A expressão contém uma propriedade inválida ou não numérica.");
  return String(value);
});

const getResourceValuePaths = component => {
  const resourceMap = { pv: "resources.pv", pm: "resources.pm", pe: "resources.pe" };
  let base = component?.currentPath || "";
  if (!base) {
    if (component?.type === "resource-meter") base = component.binding === "custom" ? (component.customBinding || "") : (resourceMap[component.binding] || "");
    else base = COMPONENTS[component?.type]?.path || component?.dataPath || "";
  }
  base = String(base).replace(/^system\./, "");
  if (base.endsWith(".value")) base = base.slice(0, -6);
  return {
    current: component?.currentPath || (base ? `${base}.value` : ""),
    max: component?.maxPath || (base ? `${base}.max` : "")
  };
};

const clone = value => foundry.utils.deepClone(value);
const getPath = (object, path) => {
  const parts = String(path ?? "").split(".");
  if (!path || parts.some(part => !part || ["__proto__", "prototype", "constructor"].includes(part))) return undefined;
  return parts.reduce((value, key) => value?.[key], object);
};
const collectPropertyPaths = actor => {
  const paths = new Set();
  // actor.system é a fonte ativa. Não percorremos _source/toObject em paralelo:
  // isso duplicava a mesma árvore e expunha representações internas do Foundry.
  const source = actor?.system ?? {};
  const visit = (value, prefix = "", depth = 0) => {
    if (!value || typeof value !== "object" || Array.isArray(value) || depth > 8) return;
    for (const [key, child] of Object.entries(value)) {
      if (["__proto__", "prototype", "constructor", "_id", "id", "uuid", "sort", "folder", "ownership", "flags"].includes(key)) continue;
      if (!prefix && ["name", "names"].includes(key)) continue;
      const path = prefix ? `${prefix}.${key}` : key;
      if (child === null || ["string", "number", "boolean"].includes(typeof child) || Array.isArray(child)) paths.add(path);
      else if (child && typeof child === "object") {
        // Percorre a estrutura inteira. value/max são caminhos úteis, mas não
        // tornam os demais campos irmãos menos válidos para o editor.
        visit(child, path, depth + 1);
      }
    }
  };
  visit(source);
  for (const path of NEXUS_RULEBOOK_PROPERTY_PATHS) paths.add(path);
  // Propriedades virtuais estáveis: separam retrato, arte do token e moldura
  // sem duplicar URLs em componentes. São resolvidas para campos reais do Foundry.
  for (const path of ["identity.portrait.img", "identity.token.img", "identity.token.border"]) paths.add(path);
  return paths;
};

const NATIVE_PROPERTY_BASE = NEXUS_RULEBOOK_PROPERTY_DEFINITIONS
  .filter(definition => definition.type !== "array")
  .map(definition => ({
    id: "core.rulebook." + definition.path.replaceAll(".", "-"),
    label: definition.label,
    exib: definition.exib ?? "",
    category: definition.category ?? "general",
    type: definition.type === "number" ? "number" : definition.type === "boolean" ? "boolean" : "text",
    key: definition.path,
    targetPath: definition.path
  }));
const nativePropertyDefinitionCache = new WeakMap();
const EMPTY_NATIVE_PROPERTY_LIST = Object.freeze([]);
const LEGACY_SKILL_PATHS = new Set(NEXUS_SKILLS.map(skill => `skills.${skill.legacyKey}`));
const invalidateNativePropertyCache = actor => { if (actor && typeof actor === "object") nativePropertyDefinitionCache.delete(actor); };
const getNativePropertyDefinitions = actor => {
  if (!actor || typeof actor !== "object") return NATIVE_PROPERTY_BASE.map(base => ({ ...base, defaultKey:base.key, defaultLabel:base.label, origin:"native", legacyKeys:[] }));
  const saved = actor.getFlag?.("nexus", "nativeProperties") ?? EMPTY_NATIVE_PROPERTY_LIST;
  const cached = nativePropertyDefinitionCache.get(actor);
  const revision = actor?._stats?.modifiedTime ?? actor?.system;
  if (cached?.source === saved && cached?.revision === revision) return cached.value;
  const byId = new Map((Array.isArray(saved) ? saved : []).map(item => [item.id, item]));
  const value = NATIVE_PROPERTY_BASE.map(base => {
    const override = byId.get(base.id) ?? {};
    return { ...base, ...override, id:base.id, defaultKey:base.key, defaultLabel:base.label, origin:"native", targetPath:base.targetPath, key:safeAliasKey(override.key ?? base.key) || base.key, label:String(override.label ?? base.label).slice(0,48), legacyKeys:Array.isArray(override.legacyKeys) ? override.legacyKeys.filter(key => safeAliasKey(key)) : [] };
  });
  const coreIds = new Set(value.map(item => item.targetPath));
  for (const path of collectPropertyPaths(actor)) {
    if ([...coreIds].some(core => path === core || path.startsWith(`${core}.`))
      || [...LEGACY_SKILL_PATHS].some(legacyPath => path === legacyPath || path.startsWith(`${legacyPath}.`))
      || ["attributes.body", "attributes.mind", "attributes.soul"].some(legacy => path === legacy || path.startsWith(legacy + "."))
      || NEXUS_SKILLS.some(skill => path === `skills.${skill.key}.proficientLevel` || path === `skills.${skill.key}.opposed`)
      || NEXUS_ATTRIBUTES.some(attribute => path === `attributes.${attribute.key}`)
      || ["combat.defense", "combat.movement", "combat.desl", "combat.ddr", "combat.mb"].includes(path)
      || path === "encumbrance.current" || path === "token.img" || path === "token.border" || path === "identity.name" || path.startsWith("identity.portrait.") || path.startsWith("identity.token.")) continue;
    const raw = getPath(actor.system ?? {}, path);
    if (raw === undefined || raw === null || typeof raw === "object") continue;
    const id = `system.${path}`;
    const override = byId.get(id) ?? {};
    const type = typeof raw === "number" ? "number" : typeof raw === "boolean" ? "boolean" : "text";
    const label = path.split(".").map(part => part.replace(/[-_]/g, " ")).join(" · ");
    value.push({ id, label:String(override.label ?? label).slice(0,48), category:"external", type, key:safeAliasKey(override.key ?? path) || path, targetPath:path, defaultKey:path, defaultLabel:label, origin:"native", legacyKeys:Array.isArray(override.legacyKeys) ? override.legacyKeys.filter(key => safeAliasKey(key)) : [] });
  }
  nativePropertyDefinitionCache.set(actor, { source:saved, revision, value });
  return value;
};
const replaceLayoutBindingPaths = (layouts, oldKey, newKey) => {
  if (!oldKey || !newKey || oldKey === newKey) return;
  for (const layout of Object.values(layouts ?? {})) for (const component of layout.components ?? []) {
    for (const property of ["dataPath", "currentPath", "maxPath", "customBinding"]) {
      const value = component[property];
      if (typeof value === "string" && (value === oldKey || value.startsWith(`${oldKey}.`))) component[property] = `${newKey}${value.slice(oldKey.length)}`;
    }
  }
};

const EMPTY_ALIAS_LIST = Object.freeze([]);
const aliasDefinitionCache = new WeakMap();
const invalidateAliasDefinitionCache = actor => { if (actor && typeof actor === "object") aliasDefinitionCache.delete(actor); };
const getAliasDefinitions = actor => {
  if (!actor || typeof actor !== "object") return [];
  const stored = actor.getFlag?.("nexus", "aliases") ?? EMPTY_ALIAS_LIST;
  const cached = aliasDefinitionCache.get(actor);
  if (cached?.source === stored) return cached.value;
  const seen = new Set();
  const value = (Array.isArray(stored) ? stored : []).map(normalizeAliasDefinition).filter(alias => {
    if (!alias || seen.has(alias.key)) return false;
    seen.add(alias.key); return true;
  }).sort((a, b) => b.key.length - a.key.length);
  aliasDefinitionCache.set(actor, { source: stored, value });
  return value;
};
const getCustomAliasData = actor => actor?.getFlag?.("nexus", "customData") ?? {};
const normalizeAliasDefinition = alias => normalizeActorAliasDefinition(alias, () => foundry.utils.randomID());
const safeAliasKey = value => {
  const key = String(value ?? "").trim().replace(/^actor\./, "").replace(/^system\./, "");
  return /^[a-zA-Z][a-zA-Z0-9_-]*(?:\.[a-zA-Z][a-zA-Z0-9_-]*)*$/.test(key) && !key.split(".").some(part => ["__proto__", "prototype", "constructor"].includes(part)) ? key : "";
};
const evaluateAliasExpression = (actor, expression, depth = 0) => {
  if (depth > 8) return null;
  return evaluateNexusFormula(expression, identifier =>
    resolveNexusBinding(actor, resolveFormulaIdentifier(identifier), depth + 1).value
  );
};

const normalizeRollAliasToken = value => String(value ?? "")
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLocaleLowerCase("pt-BR");
const RESERVED_ROLL_ALIAS_TOKENS = new Set([
  "name", "nam", "nome", "exib", "exibicao", "attribute", "att", "atributo",
  "description", "descricao", "pro", "proficient", "proficiencia", "value",
  "val", "valor", "max", "maximo", "current", "atual", "modifier", "bonus",
  "formatted", "enabled", "active", "type", "key", "path", "id"
]);
const NON_ROLL_PROPERTY_SUFFIXES = new Set([
  "name", "nome", "exib", "exibicao", "description", "descricao", "attribute",
  "atributo", "attributename", "attributekey", "proficient", "proficiencia",
  "proficientlevel", "formatted"
]);
const getNexusRollAliasCandidates = actor => {
  return [...getNativePropertyDefinitions(actor), ...getAliasDefinitions(actor)]
    .filter(alias => ["attribute", "resource", "number"].includes(alias.type))
    // Metadata fields describe a property; they are not independent roll values.
    .filter(alias => {
      const pathSuffix = String(alias.key ?? "").split(".").at(-1).toLowerCase();
      const labelSuffix = normalizeRollAliasToken(String(alias.label ?? "").split(/[·/]/).at(-1));
      return !NON_ROLL_PROPERTY_SUFFIXES.has(pathSuffix) && !NON_ROLL_PROPERTY_SUFFIXES.has(labelSuffix);
    })
    // Native resource maximum and temporary values are not independent roll shortcuts.
    .filter(alias => !(alias.origin === "native" && ["max", "temporary"].includes(String(alias.key ?? "").split(".").at(-1))))
    .map(alias => {
      const explicitRaw = String(alias.exib ?? alias.exibicao ?? alias.abbreviation ?? alias.shortName ?? "").trim();
      const explicit = RESERVED_ROLL_ALIAS_TOKENS.has(normalizeRollAliasToken(explicitRaw)) ? "" : explicitRaw;
      const words = String(alias.label ?? alias.key?.split(".").at(-1) ?? "")
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[A-Za-z0-9]+/g) ?? [];
      const generated = words.length > 1 ? words.map(word => word[0]).join("").slice(0, 4) : (words[0] ?? "").slice(0, 3);
      const display = explicit || generated;
      if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(display) || RESERVED_ROLL_ALIAS_TOKENS.has(normalizeRollAliasToken(display))) return null;
      const root = safeAliasKey(alias.targetPath || alias.key);
      if (!root) return null;
      const raw = alias.targetPath
        ? getPath(actor?.system ?? {}, alias.targetPath)
        : getActorAliasCustomValue(getCustomAliasData(actor), alias);
      const hasValueMember = !!raw && typeof raw === "object" && Object.hasOwn(raw, "value");
      const target = safeAliasKey(["attribute", "resource"].includes(alias.type) && hasValueMember && !root.endsWith(".value") ? root + ".value" : root);
      return target ? { display, target, label: String(alias.label ?? display), alias } : null;
    }).filter(Boolean);
};
const getNexusRollAliasEntries = actor => {
  const byDisplay = new Map();
  for (const entry of getNexusRollAliasCandidates(actor)) {
    const key = entry.display.toLocaleUpperCase("pt-BR");
    if (!byDisplay.has(key)) byDisplay.set(key, new Map());
    byDisplay.get(key).set(entry.target, entry);
  }
  // Repeated metadata pointing to the same value is one candidate, not an ambiguity.
  return [...byDisplay.values()]
    .filter(targets => targets.size === 1)
    .map(targets => targets.values().next().value);
};

const expandNexusRollAliases = (actor, formula) => {
  const shorthand = new Map(getNexusRollAliasEntries(actor).map(entry => [entry.display.toLocaleUpperCase("pt-BR"), entry.target]));
  return String(formula ?? "").replace(/@([A-Za-z][A-Za-z0-9_-]*)(?![A-Za-z0-9_.-])/g, (match, token) => {
    const path = shorthand.get(token.toLocaleUpperCase("pt-BR"));
    return path ? "@" + path : match;
  });
};

const getNexusRollData = actor => {
  const data = clone(actor?.getRollData?.() ?? {});
  data.combat ??= {};
  data.combat.mb = getNexusBaseModifier(actor);
  for (const entry of getNexusRollAliasEntries(actor)) {
    if (entry.alias.targetPath) continue;
    const sourcePath = entry.target === entry.alias.key + ".value" ? entry.alias.key + ".value" : entry.alias.key;
    const value = resolveNexusBinding(actor, sourcePath).value;
    if (value === undefined) continue;
    const parts = entry.target.split(".");
    if (parts.some(part => ["__proto__", "prototype", "constructor"].includes(part))) continue;
    let target = data;
    for (const part of parts.slice(0, -1)) {
      if (!target[part] || typeof target[part] !== "object") target[part] = {};
      target = target[part];
    }
    target[parts.at(-1)] = value;
  }
  return data;
};

const resolveAliasPath = (actor, path) => {
  const aliases = [...getNativePropertyDefinitions(actor), ...getAliasDefinitions(actor)];
  // Mantém uma única normalização para atalhos, caminhos legados e aliases.
  const lookupPath = normalizeNexusPropertyPath(path);
  let matchedKey = "";
  const alias = aliases.find(item => {
    const keys = [item.key, ...(item.legacyKeys ?? [])];
    matchedKey = keys.find(key => lookupPath === key || lookupPath.startsWith(`${key}.`)) ?? "";
    return !!matchedKey;
  });
  if (!alias) return { path, alias: null, suffix: "" };
  const suffix = lookupPath.slice(matchedKey.length).replace(/^\./, "");
  let targetPath = alias.targetPath ? [alias.targetPath, suffix].filter(Boolean).join(".") : "";
  // Se o destino for um objeto de atributo/recurso, edite o campo interno
  // sem substituir a estrutura inteira do Actor.
  if (alias.targetPath && alias.type === "attribute") {
    if (suffix === "value") {
      const target = getPath(actor?.system ?? {}, alias.targetPath);
      targetPath = target && typeof target === "object" && Object.hasOwn(target, "value")
        ? `${alias.targetPath}.value`
        : alias.targetPath;
    } else if (["name", "exib", "exibicao", "checkbonus", "roll"].includes(suffix)) targetPath = "";
  }
  if (alias.targetPath && alias.type === "resource") {
    if (["value", "max"].includes(suffix)) {
      const target = getPath(actor?.system ?? {}, alias.targetPath);
      targetPath = target && typeof target === "object" && Object.hasOwn(target, suffix)
        ? `${alias.targetPath}.${suffix}`
        : (suffix === "value" ? alias.targetPath : "");
    } else if (suffix === "percentage") targetPath = alias.targetPath;
    else if (["name", "exib", "exibicao"].includes(suffix)) targetPath = "";
  }
  return { path: targetPath, alias, suffix };
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const getFoundryDefaultTokenImage = actor => {
  // identity.token.img pode existir como dado real do sistema; não deve ser
  // mascarado pelo caminho virtual que expõe o token padrão do Foundry.
  const systemTokenImage = String(getPath(actor?.system, "identity.token.img") ?? "").trim();
  const prototypeImage = String(actor?.prototypeToken?.texture?.src ?? actor?.prototypeToken?.img ?? "").trim();
  const actorImage = String(actor?.img ?? "").trim();
  return [systemTokenImage, prototypeImage, actorImage].find(isUsableTokenSource) ?? DEFAULT_FOUNDRY_TOKEN_IMAGE;
};
const getTokenImageSource = (actor, component, boundValue = "") => {
  const customRaw = String(component?.tokenImage ?? "").trim();
  const customBinding = customRaw.match(/^\{\{\s*([^{}]+?)\s*\}\}$/);
  const wrappedMedia = customRaw.match(/^\{\{\s*(https?:\/\/[^{}]+?)\s*\}\}$/i);
  const customReference = customBinding ? customBinding[1] : customRaw;
  const customSource = wrappedMedia?.[1] ?? customRaw;
  const customValue = customRaw && !isMediaSource(customSource)
    ? resolveNexusBinding(actor, customReference).value
    : customSource;
  const custom = String(customValue ?? "").trim();
  const bound = String(boundValue ?? "").trim();
  const usesImplicitTokenPath = !component?.dataPath || ["img", "identity.token.img"].includes(String(component.dataPath));
  const systemTokenImage = String(getPath(actor?.system, "identity.token.img") ?? "").trim();
  const actorImage = String(actor?.img ?? "").trim();
  const prototypeImage = String(actor?.prototypeToken?.texture?.src ?? actor?.prototypeToken?.img ?? "").trim();
  const candidates = usesImplicitTokenPath
    ? [custom, systemTokenImage, actorImage, bound, prototypeImage]
    : [custom, bound, systemTokenImage, actorImage, prototypeImage];
  return candidates.find(isUsableTokenSource) ?? DEFAULT_FOUNDRY_TOKEN_IMAGE;
};


/* NEXUS professional color control: HSV spectrum, alpha and optional background textures. */
if (!customElements.get("nexus-color-picker")) {
  class NexusColorPicker extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: "open" });
      this._h = 210; this._s = 0.55; this._v = 0.72; this._a = 1; this._texture = "solid"; this._value = "#526b89";
      this._outsideHandler = event => { if (!event.composedPath().includes(this)) this._close(); };
    }
    connectedCallback() {
      if (!this.shadowRoot.childElementCount) {
        this._build();
        this._readValue(this.getAttribute("value") || this._value);
        this._sync();
      }
      if (!this._outsideAttached) {
        document.addEventListener("pointerdown", this._outsideHandler, true);
        this._outsideAttached = true;
      }
    }
    disconnectedCallback() {
      if (this._outsideAttached) document.removeEventListener("pointerdown", this._outsideHandler, true);
      this._outsideAttached = false;
    }
    get value() { return this._value; }
    set value(value) { this._readValue(String(value ?? "")); this._sync(); }
    _build() {
      this.shadowRoot.innerHTML = `
        <style>
          :host{display:inline-block;position:relative;box-sizing:border-box;min-width:0;width:100%;font:12px/1.35 Inter,system-ui,sans-serif;color:var(--nexus-panel-text,#e7edf5)}
          *{box-sizing:border-box}.trigger{display:flex;align-items:center;gap:7px;width:100%;min-height:30px;padding:1px 0;border:0;border-radius:0;background:transparent;color:inherit;text-align:left;cursor:pointer}
          .swatch{width:27px;height:27px;flex:0 0 27px;border:1px solid #ffffff55;border-radius:5px;background-color:#526b89;background-image:linear-gradient(45deg,#888 25%,transparent 25%),linear-gradient(-45deg,#888 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#888 75%),linear-gradient(-45deg,transparent 75%,#888 75%);background-size:8px 8px;background-position:0 0,0 4px,4px -4px,-4px 0;overflow:hidden}
          .swatch i{display:block;width:100%;height:100%;background:#526b89}.trigger span:last-child{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:600 11px ui-monospace,monospace}
          .popover{position:fixed;z-index:2147483647;left:12px;top:12px;width:min(292px,calc(100vw - 28px));max-height:calc(100vh - 24px);overflow:auto;margin:0;padding:11px;border:1px solid var(--nexus-panel-border,#52647b);border-radius:10px;background:var(--nexus-panel-bg,#182330);box-shadow:0 12px 34px #000a}
          .popover:not(:popover-open){display:none}.spectrum{position:relative;height:146px;border-radius:6px;cursor:crosshair;touch-action:none;background:linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,hsl(210 100% 50%))}.thumb{position:absolute;width:13px;height:13px;border:2px solid white;border-radius:50%;box-shadow:0 0 0 1px #000b;transform:translate(-50%,-50%);pointer-events:none}
          .range-row{display:grid;grid-template-columns:52px minmax(0,1fr);align-items:center;gap:8px;margin-top:10px}.range-row label{font-size:10px;color:var(--nexus-panel-muted,#9aadc2)}input[type=range]{width:100%;margin:0;accent-color:var(--nexus-highlight-color,#78b7e8)}
          .hue{height:12px;border-radius:10px;background:linear-gradient(90deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00);appearance:none}.alpha{height:12px;border-radius:10px;appearance:none;background:linear-gradient(90deg,transparent,var(--picked-color,#526b89)),repeating-conic-gradient(#777 0 25%,#aaa 0 50%) 0/8px 8px}
          .fields{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:8px;margin-top:10px}.hex{width:100%;min-width:0;height:31px;padding:5px 8px;border:1px solid var(--nexus-panel-border,#3c5067);border-radius:5px;background:var(--nexus-panel-input,#111b27);color:inherit;font:12px ui-monospace,monospace}.rgba{color:var(--nexus-panel-muted,#9aadc2);font-size:10px;white-space:nowrap}
          .texture{width:100%;height:31px;margin-top:9px;padding:4px 7px;border:1px solid var(--nexus-panel-border,#3c5067);border-radius:5px;background:var(--nexus-panel-input,#111b27);color:inherit;font:11px Inter,system-ui,sans-serif}.texture[hidden]{display:none}
          button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid var(--nexus-highlight-color,#78b7e8);outline-offset:2px}
        </style>
        <button class="trigger" type="button" aria-haspopup="dialog" aria-expanded="false"><i class="swatch"><i></i></i><span>#526b89</span></button>
        <div class="popover" popover="manual" role="dialog" aria-label="Seletor avançado de cores">
          <div class="spectrum" tabindex="0" aria-label="Saturação e luminosidade"><i class="thumb"></i></div>
          <div class="range-row"><label>Matiz</label><input class="hue" type="range" min="0" max="360" value="210"></div>
          <div class="range-row"><label>Opacidade</label><input class="alpha" type="range" min="0" max="100" value="100"></div>
          <div class="fields"><input class="hex" type="text" spellcheck="false" maxlength="9" aria-label="Código hexadecimal"><output class="rgba"></output></div>
          <select class="texture" aria-label="Textura" hidden><option value="solid">Cor sólida</option><option value="diagonal">Listras diagonais</option><option value="stripes">Faixas</option><option value="dots">Pontos</option><option value="grid">Grade</option></select>
        </div>`;
      const q = selector => this.shadowRoot.querySelector(selector);
      q(".popover").addEventListener("toggle", () => q(".trigger").setAttribute("aria-expanded", String(q(".popover").matches(":popover-open"))));
      q(".trigger").addEventListener("click", () => {
        const panel = q(".popover");
        if (panel.matches(":popover-open")) panel.hidePopover();
        else {
          const rect = this.getBoundingClientRect(), width = Math.min(292, window.innerWidth - 28), estimatedHeight = Math.min(390, window.innerHeight - 24);
          const left = Math.max(14, Math.min(rect.left, window.innerWidth - width - 14));
          const below = rect.bottom + 7;
          const top = below + estimatedHeight <= window.innerHeight - 10 ? below : Math.max(10, rect.top - estimatedHeight - 7);
          panel.style.left = `${left}px`; panel.style.top = `${top}px`;
          panel.showPopover();
        }
        q(".trigger").setAttribute("aria-expanded", String(panel.matches(":popover-open")));
      });
      q(".spectrum").addEventListener("pointerdown", event => { q(".spectrum").setPointerCapture?.(event.pointerId); this._pickSV(event); const move=e=>this._pickSV(e); const up=()=>{q(".spectrum").removeEventListener("pointermove",move);q(".spectrum").removeEventListener("pointerup",up);this._emit("change");}; q(".spectrum").addEventListener("pointermove",move); q(".spectrum").addEventListener("pointerup",up,{once:true}); q(".spectrum").addEventListener("pointercancel",up,{once:true}); });
      q(".hue").addEventListener("input", event=>{this._h=Number(event.target.value);this._sync();this._emit("input");});
      q(".hue").addEventListener("change",()=>this._emit("change"));
      q(".alpha").addEventListener("input", event=>{this._a=Number(event.target.value)/100;this._sync();this._emit("input");});
      q(".alpha").addEventListener("change",()=>this._emit("change"));
      q(".hex").addEventListener("change", event=>{if(this._readValue(event.target.value)){this._sync();this._emit("input");this._emit("change");}else event.target.value=this._hex();});
      q(".texture").addEventListener("change", event=>{this._texture=event.target.value;this._sync();this._emit("input");this._emit("change");});
      this.shadowRoot.addEventListener("keydown", event=>{if(event.key==="Escape")this._close();});
      if(this.hasAttribute("allow-texture"))q(".texture").hidden=false;
    }
    _close(){const panel=this.shadowRoot.querySelector(".popover");if(panel?.matches(":popover-open")){panel.hidePopover();this.shadowRoot.querySelector(".trigger")?.setAttribute("aria-expanded","false");}}
    _pickSV(event){const rect=this.shadowRoot.querySelector(".spectrum").getBoundingClientRect();this._s=Math.min(1,Math.max(0,(event.clientX-rect.left)/rect.width));this._v=1-Math.min(1,Math.max(0,(event.clientY-rect.top)/rect.height));this._sync();this._emit("input");}
    _readValue(value){let raw=String(value||"").trim();if(!raw)return false;const pattern=raw.includes("repeating-linear-gradient")? (raw.includes("45deg")?"diagonal":"stripes"):raw.includes("radial-gradient")?"dots":raw.includes("linear-gradient")?"grid":"solid";if(pattern!=="solid"){this._texture=pattern;const match=raw.match(/#[0-9a-f]{6,8}/i);raw=match?.[0]||"#526b89";}else this._texture="solid";
      let r,g,b,a=1;const hex=raw.match(/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i);if(hex){let h=hex[1];if(h.length===3)h=[...h].map(c=>c+c).join("");if(h.length===8)a=parseInt(h.slice(6),16)/255; r=parseInt(h.slice(0,2),16);g=parseInt(h.slice(2,4),16);b=parseInt(h.slice(4,6),16);}else{const rgb=raw.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)$/i);if(!rgb)return false;r=+rgb[1];g=+rgb[2];b=+rgb[3];a=rgb[4]===undefined?1:Number(rgb[4]);}
      const max=Math.max(r,g,b)/255,min=Math.min(r,g,b)/255,d=max-min;let h=0,s=max===0?0:d/max;if(d){if(max===r/255)h=((g-b)/255/d)%6;else if(max===g/255)h=(b-r)/255/d+2;else h=(r-g)/255/d+4;h*=60;if(h<0)h+=360;}this._h=h;this._s=s;this._v=max;this._a=Math.min(1,Math.max(0,a));this._value=this._serialize();return true;}
    _rgb(){const c=this._v*this._s,x=c*(1-Math.abs((this._h/60)%2-1)),m=this._v-c;let r=0,g=0,b=0;if(this._h<60)[r,g,b]=[c,x,0];else if(this._h<120)[r,g,b]=[x,c,0];else if(this._h<180)[r,g,b]=[0,c,x];else if(this._h<240)[r,g,b]=[0,x,c];else if(this._h<300)[r,g,b]=[x,0,c];else[r,g,b]=[c,0,x];return [r,g,b].map(n=>Math.round((n+m)*255));}
    _hex(){const [r,g,b]=this._rgb();return "#"+[r,g,b].map(n=>n.toString(16).padStart(2,"0")).join("")+(this._a<.999?Math.round(this._a*255).toString(16).padStart(2,"0"):"");}
    _serialize(){const [r,g,b]=this._rgb();const paint=this._hex();if(this._texture==="solid")return paint;if(this._texture==="dots")return `radial-gradient(circle, ${paint} 1.4px, transparent 1.6px) 0 0 / 8px 8px`;if(this._texture==="grid")return `linear-gradient(${paint} 1px, transparent 1px), linear-gradient(90deg, ${paint} 1px, transparent 1px)`;if(this._texture==="stripes")return `repeating-linear-gradient(0deg, ${paint} 0 5px, transparent 5px 10px)`;return `repeating-linear-gradient(45deg, ${paint} 0 5px, transparent 5px 10px)`;}
    _sync(){if(!this.shadowRoot.childElementCount)return;const q=s=>this.shadowRoot.querySelector(s),[r,g,b]=this._rgb(),rgba=`rgba(${r}, ${g}, ${b}, ${this._a.toFixed(2)})`;this._value=this._serialize();q(".spectrum").style.background=`linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,hsl(${this._h} 100% 50%))`;q(".thumb").style.left=`${this._s*100}%`;q(".thumb").style.top=`${(1-this._v)*100}%`;q(".hue").value=this._h;q(".alpha").value=Math.round(this._a*100);q(".alpha").style.setProperty("--picked-color",`rgb(${r} ${g} ${b})`);q(".hex").value=this._hex();q(".rgba").textContent=`${r}, ${g}, ${b} · ${Math.round(this._a*100)}%`;q(".swatch i").style.background=this._value;q(".trigger span").textContent=this._texture==="solid"?this._hex():`Textura · ${this._texture}`;q(".texture").value=this._texture;}
    _emit(type){this.dispatchEvent(new Event(type,{bubbles:true,composed:true}));}
  }
  customElements.define("nexus-color-picker", NexusColorPicker);
}

export class NexusActorSheet extends NexusActorSheetBase {
  constructor(...args) {
    super(...args);
    this._interactionState = createSheetInteractionState({
      getComponents: () => this._currentLayout?.components ?? [],
      getGroups: () => this._currentLayout?.groups ?? []
    });
  }
  get _selectedIds() { return this._interactionState?.selectedIds ?? new Set(); }
  set _selectedIds(value) { if (this._interactionState) this._interactionState.selectedIds = value; }
  get _selectedGroupId() { return this._interactionState?.selectedGroupId ?? null; }
  set _selectedGroupId(value) { if (this._interactionState) this._interactionState.selectedGroupId = value; }
  get _selectedGroupIds() { return this._interactionState?.selectedGroupIds ?? new Set(); }
  set _selectedGroupIds(value) { if (this._interactionState) this._interactionState.selectedGroupIds = value; }
  _setGroupSelection(ids) { this._interactionState?.setGroupSelection?.(ids); }
  _clearGroupSelection() { this._interactionState?.clearGroupSelection?.(); }
  get _componentEditorTargetId() { return this._interactionState?.inspectorTargetId ?? null; }
  set _componentEditorTargetId(value) { if (this._interactionState) this._interactionState.inspectorTargetId = value; }
  get _activePanelWindowKey() { return this._interactionState?.activePanelKey ?? null; }
  set _activePanelWindowKey(value) { if (this._interactionState) this._interactionState.activePanelKey = value; }

  static DEFAULT_OPTIONS = foundry.utils.mergeObject(ActorSheetV2.DEFAULT_OPTIONS, {
    classes: ["nexus", "sheet", "actor"],
    // 800px Canvas + 8px padding on each side; the 58px Foundry header is accounted separately.
    position: { width: 816, height: 874 },
    window: { resizable: false }
  }, { inplace: false });

  static PARTS = {
    main: { template: "systems/nexus/templates/actors/actor-sheet.hbs" }
  };

  render(options = {}) {
    const panel = document.querySelector(`[data-tool-panel="aliases"]`) ?? this.element?.querySelector?.('[data-tool-panel="aliases"]');
    if (panel && !panel.hidden) this._pendingAliasScrollTop = panel.scrollTop;
    const scrollSelectors = [
      ".window-content", ".application-content", ".nexus-native-panel-content",
      ".nexus-tool-panel", ".nexus-appearance-drawer", ".nexus-settings-drawer",
      ".nexus-behavior-editor", ".nexus-interaction-editor",
      ".nexus-property-presentation-editor", ".nexus-canvas-scroll",
      ".nexus-sidebar-left", ".nexus-sidebar-right", ".nexus-library-grid",
      ".nexus-layer-list", ".nexus-component-inspector", ".nexus-inspector-tab-panel",
      ".nexus-library-panel", ".nexus-library-section-panel:not([hidden])",
      ".nexus-library-details", ".nexus-library-assets", ".nexus-library-flow-grid"
    ];
    const captureScrollState = owner => {
      const saved = [], seen = new Set();
      for (const selector of scrollSelectors) {
        const nodes = owner?.querySelectorAll?.(selector) ?? [];
        nodes.forEach((node, index) => {
          if (seen.has(node)) return;
          seen.add(node);
          if (node.scrollTop || node.scrollLeft) saved.push({ selector, index, top: node.scrollTop, left: node.scrollLeft });
        });
      }
      return saved;
    };
    const restoreScrollState = (owner, saved) => {
      for (const state of saved ?? []) {
        const node = owner?.querySelectorAll?.(state.selector)?.[state.index];
        if (node) { node.scrollTop = state.top; node.scrollLeft = state.left; }
      }
    };
    const sheetScrollState = captureScrollState(this.element);
    const states = [...(this._nexusPanelWindows?.entries?.() ?? [])].map(([key, instance]) => {
      const element = instance?.element;
      if (!element?.isConnected) return null;
      const active = element.contains(document.activeElement) ? document.activeElement : null;
      const attrs = active ? ["data-component-setting","data-layout-setting","data-global-typography","data-alias-field","data-native-property-field","data-property-value","data-component-path-input","data-config-current-value","data-config-max-value","data-alias-select","data-alias-new-name","data-inspector-tab","data-floating-panel","data-text-style-control"] : [];
      const descriptor = active ? attrs.map(attr => active.hasAttribute(attr) ? { attr, value: active.getAttribute(attr), targetId: active.dataset.componentTargetId ?? "", aliasId: active.dataset.aliasId ?? "" } : null).find(Boolean) : null;
      const scroll = captureScrollState(element);
      let start = null, end = null;
      try { start = active?.selectionStart ?? null; end = active?.selectionEnd ?? null; } catch (_) {}
      return { key, descriptor, tag: active?.tagName, value: active && "value" in active ? active.value : null, checked: active?.type === "checkbox" ? active.checked : null, start, end, left: element.style.left, top: element.style.top, scroll };
    }).filter(Boolean);
    const activeCanvasBeforeRender = this.element?.querySelector?.(".nexus-canvas");
    const canvasHadFocus = !!activeCanvasBeforeRender && (document.activeElement === activeCanvasBeforeRender || activeCanvasBeforeRender.contains(document.activeElement));
    const result = super.render(options);
    const restore = () => {
      restoreScrollState(this.element, sheetScrollState);
      for (const state of states) {
        const instance = this._nexusPanelWindows?.get(state.key), element = instance?.element;
        if (!element?.isConnected) continue;
        if (state.left) element.style.left = state.left;
        if (state.top) element.style.top = state.top;
        restoreScrollState(element, state.scroll);
        if (state.descriptor) {
          const activeNow = document.activeElement;
          const { attr, value, targetId, aliasId } = state.descriptor;
          const target = [...element.querySelectorAll(`[${attr}]`)].find(node => node.getAttribute(attr) === value && (!state.tag || node.tagName === state.tag) && (!targetId || node.dataset.componentTargetId === targetId) && (!aliasId || node.dataset.aliasId === aliasId));
          const canRestoreFocus = !activeNow || activeNow === document.body || activeNow === document.documentElement || activeNow === target;
          if (target && canRestoreFocus) { if (state.value !== null && "value" in target) target.value = state.value; if (state.checked !== null && target.type === "checkbox") target.checked = state.checked; target.focus({ preventScroll:true }); if (state.start !== null && target.setSelectionRange) { try { target.setSelectionRange(state.start,state.end); } catch (_) {} } }
        }
      }
      if (canvasHadFocus) this.element?.querySelector?.(".nexus-canvas")?.focus?.({ preventScroll: true });
    };
    const scheduleRestore = () => requestAnimationFrame(() => requestAnimationFrame(restore));
    if (result && typeof result.then === "function") {
      result.then(scheduleRestore, error => {
        console.error("NEXUS | Falha ao renderizar a ficha", error);
        ui.notifications?.error?.("O NEXUS não conseguiu atualizar a ficha. Consulte o console para detalhes.");
      });
    } else scheduleRestore();
    return result;
  }

  async _prepareContext(options = {}) {
    // O modo padrão é estado real da ficha, não apenas fallback de apresentação.
    if (this._mode === "config" || this._mode === "appearance") this._mode = "edit";
    this._mode ??= "play";
    const context = await super._prepareContext(options);
    context.actor = this.actor;
    context.system = this.actor.system ?? {};

    const layouts = await this._readLayouts();
    const storedActiveId = String(this.actor.getFlag("nexus", "activeLayout") ?? "principal");
    const activeId = layouts[storedActiveId] ? storedActiveId : "principal";
    const customAliasData = getCustomAliasData(this.actor);

    const normalizedAliases = getAliasDefinitions(this.actor);
    const aliases = normalizedAliases.map(alias => {
      const stored = getActorAliasCustomValue(customAliasData, alias);
      const external = alias.targetPath ? resolveNexusBinding(this.actor, alias.targetPath).value : undefined;
      const sourceValue = alias.targetPath ? external : stored;
      const current = sourceValue && typeof sourceValue === "object"
        ? { ...(stored && typeof stored === "object" ? stored : {}), ...sourceValue }
        : { ...(stored && typeof stored === "object" ? stored : {}), value: sourceValue };
      if (["attribute", "resource"].includes(alias.type)) {
        current.name ??= alias.label;
        current.exibicao ??= alias.label;
      }
      const max = Number(current.max), amount = Number(current.value);
      return {
        ...alias,
        shortKey: alias.key.split(".").at(-1),
        value: current,
        scalarValue: alias.calculationMode === "formula" ? (resolveNexusBinding(this.actor, alias.key).value ?? "") : (sourceValue && typeof sourceValue === "object" ? "" : sourceValue ?? ""),
        isNumeric: ["attribute", "resource", "number"].includes(alias.type),
        percentage: Number.isFinite(max) && max > 0 && Number.isFinite(amount) ? Math.round(amount / max * 100) : 0
      };
    });

    const nativeProperties = getNativePropertyDefinitions(this.actor).map(item => {
      const raw = item.targetPath === "name" ? this.actor.name : getPath(this.actor.system ?? {}, item.targetPath);
      const currentValue = item.type === "resource"
        ? (raw?.value ?? "")
        : item.type === "attribute" && raw && typeof raw === "object"
          ? (raw.value ?? "")
          : raw ?? "";
      return {
        ...item,
        shortKey: item.key.split(".").at(-1),
        currentValue,
        maxValue: item.type === "resource" ? (raw?.max ?? "") : "",
        checkbonus: getPath(customAliasData, `${item.key}.checkbonus`) ?? "",
        roll: getPath(customAliasData, `${item.key}.roll`) ?? ""
      };
    });

    // Normaliza uma cópia do layout ativo para não mutar o snapshot lido do Actor.
    const layout = this._normalizeLayout(clone(layouts[activeId] ?? layouts.principal ?? DEFAULT_LAYOUT));
    this._currentLayout = layout;

    // Usa sempre os arrays do layout ativo; grupos antigos continuam válidos.
    const components = Array.isArray(layout.components) ? layout.components : [];
    const hierarchy = buildGroupHierarchy(
      Array.isArray(layout.groups) ? layout.groups : [],
      components
    );
    this._groupHierarchy = hierarchy;
    const componentById = new Map(components.map(component => [component.id, component]));
    const componentLayerById = new Map(components.map(component => [component.id, {
      id: component.id,
      label: component.customLabel || COMPONENTS[component.type]?.label || component.type,
      icon: String(component.layerIcon ?? ""),
      image: isImageSource(component.layerImage) ? component.layerImage : "",
      z: Number(component.z) || 0,
      stackOrder: Number(component.stackOrder) || 0,
      kind: "component",
      hidden: !!component.hidden,
      locked: !!component.locked
    }]));
    const visibleLayerRows = [];
    const collapsedDepths = [];
    for (const row of hierarchy.rows) {
      while (collapsedDepths.length && collapsedDepths.at(-1) >= row.depth) collapsedDepths.pop();
      const hiddenByAncestor = collapsedDepths.length > 0;
      if (!hiddenByAncestor) visibleLayerRows.push(row);
      if (!hiddenByAncestor && row.kind === "group" && this._collapsedLayerGroups?.has(row.id)) collapsedDepths.push(row.depth);
    }
    const layers = visibleLayerRows.map(row => {
      if (row.kind === "component") {
        const component = componentLayerById.get(row.id);
        return component ? { ...component, depth: row.depth, hidden: component.hidden, locked: component.locked } : null;
      }
      const group = row.group;
      const children = hierarchy.children.get(row.id) ?? [];
      const members = row.componentIds.map(id => componentById.get(id)).filter(Boolean);
      return {
        id: row.id,
        icon: String(group.layerIcon ?? ""),
        image: isImageSource(group.layerImage) ? group.layerImage : "",
        collapsed: !!this._collapsedLayerGroups?.has(row.id),
        label: group.name ?? "Grupo",
        z: members.length ? Math.min(...members.map(item => Number(item.z) || 0)) : 0,
        stackOrder: members.length ? Math.min(...members.map(item => Number(item.stackOrder) || 0)) : 0,
        kind: "group",
        hidden: !!group.hidden,
        locked: !!group.locked,
        componentIds: row.componentIds,
        directComponentIds: row.directComponentIds,
        childGroupIds: children,
        depth: row.depth
      };
    }).filter(Boolean);
    const groupStateCache = new Map();
    const effectiveGroupState = component => {
      const ownerId = hierarchy.componentOwner.get(String(component.id)) ?? "";
      if (groupStateCache.has(ownerId)) return groupStateCache.get(ownerId);
      let cursor = ownerId, hidden = false, locked = false;
      const visited = new Set();
      while (cursor && !visited.has(cursor)) {
        visited.add(cursor);
        const group = hierarchy.groupById.get(cursor);
        if (!group) break;
        hidden ||= !!group.hidden;
        locked ||= !!group.locked;
        cursor = hierarchy.parentById.get(cursor) ?? "";
      }
      const state = { hidden, locked, groupId: ownerId };
      groupStateCache.set(ownerId, state);
      return state;
    };
    const skillGroupRows = components.some(component => COMPONENTS[component.type]?.variant === "skill-group")
      ? getNexusSkillRows(this.actor)
      : [];
    const rendered = components.map(component => {
      const state = effectiveGroupState(component);
      return this._componentContext({
        ...component,
        hidden: !!component.hidden || state.hidden,
        locked: !!component.locked || state.locked,
        groupId: state.groupId
      }, skillGroupRows);
    }).filter(Boolean);

    context.nexus = {
      actor: this.actor,
      system: this.actor.system ?? {},
      mode: this._mode ?? "play",
      layout,
      layouts: Object.values(layouts).map(item => ({ ...item, ...this._layoutTabPresentation(item) })),
      components: COMPONENTS,
      layers,
      rendered,
      aliases,
      selectedAlias: aliases.find(alias => alias.id === this._selectedAliasId) ?? aliases[0] ?? null,
      nativeProperties,
      selectedNativeProperty: this._selectedNativePropertyId
        ? (nativeProperties.find(item => item.id === this._selectedNativePropertyId) ?? null)
        : null,
      aliasEditorMode: this._aliasEditorMode ?? "custom",
      isNPC: this.actor.type === "npc",
      themeChoices: (() => {
        const effectiveTheme = game.nexus?.design?.getEffectiveTheme?.() ?? null;
        const effectiveProfileId = effectiveTheme?.profile?.id ?? "";
        const inheritsGlobalTheme = !shouldUseLocalTheme(layout);
        let savedProfiles = [];
        try {
          savedProfiles = game.nexus?.design?.library?.list?.() ?? [];
        } catch (error) {
          console.warn("NEXUS | Não foi possível carregar os perfis salvos para o seletor da ficha.", error);
        }
        return [
          ...Object.entries(DESIGN_THEME_CHOICES).map(([id, label]) => ({
            id, label,
            selected: layout.theme === id || (inheritsGlobalTheme && effectiveTheme?.theme === id)
          })),
          ...savedProfiles.map(profile => ({
            id: `library:${profile.id}`,
            label: profile.name || "Aparência salva",
            selected: inheritsGlobalTheme && String(profile.id) === String(effectiveProfileId),
            library: true
          }))
        ];
      })()
    };
    return context;
  }

  async _migrateLegacyActorData() {
    if (this._nexusMigrationCompleted) return;
    if (this._nexusMigrationPromise) return this._nexusMigrationPromise;

    this._nexusMigrationPromise = migrateLegacyActorData({
      actor: this.actor,
      readLayouts: () => this._readLayouts(),
      getAliasDefinitions,
      getCustomAliasData,
      normalizeAliasDefinition,
      invalidateAliasDefinitionCache,
      clone
    });

    try {
      const result = await this._nexusMigrationPromise;
      this._nexusMigrationCompleted = true;
      if (result?.aliasDataConflicts > 0) {
        console.warn(`NEXUS | ${result.aliasDataConflicts} conflito(s) de dados durante a normalização de aliases do Actor ${this.actor.name}. Os valores existentes foram preservados.`);
      }
      return !!result?.changed;
    } catch (error) {
      console.warn("NEXUS | Migração de dados legados adiada; a ficha continuará usando os dados legíveis.", error);
      return false;
    } finally {
      this._nexusMigrationPromise = null;
    }
  }

  async _ensureNexusRulesData() {
    const actor = this.actor;
    if (!actor || (typeof actor !== "object" && typeof actor !== "function")) return false;
    if (this._nexusRulesDataReady) return false;

    const pending = pendingActorRulesInitialization.get(actor);
    if (pending) {
      const result = await pending;
      if (result.ready) this._nexusRulesDataReady = true;
      return result.migrated;
    }

    const operation = (async () => {
      try {
        const system = actor.system ?? {};
        const updates = getNexusAttributeInitializationUpdates(system);
        for (const skill of NEXUS_SKILLS) {
          const current = system.skills?.[skill.key];
          const legacy = system.skills?.[skill.legacyKey];
          const hasCanonicalLevel = current?.proficientLevel !== undefined
            && current?.proficientLevel !== null
            && current?.proficientLevel !== "";
          if (!hasCanonicalLevel) {
            const currentLegacyLevel = current?.opposed === true ? -1 : current?.proficiency ?? current?.proficient;
            const legacyLevel = legacy?.opposed === true ? -1 : legacy?.proficientLevel ?? legacy?.proficiency ?? legacy?.proficient;
            const stored = currentLegacyLevel ?? legacyLevel ?? 0;
            updates["system.skills." + skill.key + ".proficientLevel"] = normalizeNexusProficientLevel(stored);
          } else {
            const normalizedLevel = normalizeNexusProficientLevel(current.proficientLevel);
            if (typeof current.proficientLevel !== "number" || current.proficientLevel !== normalizedLevel) {
              updates["system.skills." + skill.key + ".proficientLevel"] = normalizedLevel;
            }
          }
          const forcedDeletion = () => new foundry.data.operators.ForcedDeletion();
          if (current && Object.hasOwn(current, "proficiency")) {
            updates["system.skills." + skill.key + ".proficiency"] = forcedDeletion();
          }
          if (current && Object.hasOwn(current, "proficient")) {
            updates["system.skills." + skill.key + ".proficient"] = forcedDeletion();
          }
          if (current && Object.hasOwn(current, "opposed")) {
            updates["system.skills." + skill.key + ".opposed"] = forcedDeletion();
          }
          if (legacy) updates["system.skills." + skill.legacyKey] = forcedDeletion();
        }
        if (Object.keys(updates).length) await this.actor.update(updates, { render: false });
        return { ready: true, migrated: Object.keys(updates).length > 0 };
      } catch (error) {
        console.warn("NEXUS | Não foi possível inicializar os atributos e perícias do Actor.", error);
        return { ready: false, migrated: false };
      }
    })();

    this._nexusRulesDataPromise = operation;
    pendingActorRulesInitialization.set(actor, operation);
    try {
      const result = await operation;
      if (result.ready) this._nexusRulesDataReady = true;
      return result.migrated;
    } finally {
      if (pendingActorRulesInitialization.get(actor) === operation) pendingActorRulesInitialization.delete(actor);
      if (this._nexusRulesDataPromise === operation) this._nexusRulesDataPromise = null;
    }
  }

  _scheduleNexusRefresh() {
    if (this._nexusRefreshScheduled) return;
    this._nexusRefreshScheduled = true;
    const generation = (this._nexusRefreshGeneration ?? 0) + 1;
    this._nexusRefreshGeneration = generation;
    queueMicrotask(() => {
      if (this._nexusRefreshGeneration !== generation) return;
      this._nexusRefreshScheduled = false;
      if (this.rendered) void this.render({ force: true });
    });
  }

  _getHeaderControls() {
    const controls = super._getHeaderControls() ?? [];
    controls.push(
      { action: "nexus-default-mode", label: "Padrão", icon: "fa-solid fa-eye", onClick: () => this._setMode("play") },
      { action: "nexus-edit-mode", label: "Edição", icon: "fa-solid fa-pen-ruler", onClick: () => this._setMode("edit") }
    );
    return controls;
  }

  _normalizeLayout(layout) {
    // Canvas geometry is fixed across every saved layout.
    layout.width = 800;
    layout.height = 800;
    layout.gridSize = clamp(normalizeNexusComponentDimension(Number(layout.gridSize) || 20, 20), 10, 100);
    layout.gridEnabled ??= true; layout.snapEnabled ??= true; layout.guidesEnabled ??= true;
    layout.fontSize ??= 13; layout.secondaryFontSize ??= 11; layout.valueFontSize ??= 20;
    layout.theme ??= "nexus-dark"; layout.fontFamily ??= THEME_TOKENS[layout.theme]?.fontFamily ?? "Inter";
    layout.tabValue = String(layout.tabValue ?? "").slice(0, 2048);
    layout.tabIcon = String(layout.tabIcon ?? "fa-solid fa-star").slice(0, 80);
    layout.tabImage = isImageSource(layout.tabImage) ? String(layout.tabImage).slice(0, 2048) : "";
    Object.assign(layout, this._layoutTabPresentation(layout));
    const palette = THEME_PALETTES[layout.theme] ?? THEME_PALETTES["nexus-dark"];
    for (const [key, value] of Object.entries(palette)) layout[key] ??= value;
    if (!Array.isArray(layout.components)) layout.components = [];
    layout.components = layout.components.filter(component => component && typeof component === "object" && !Array.isArray(component)).map((component, index) => {
      component.id = String(component.id ?? `cmp-legacy-${index + 1}`);
      component.type ??= component.componentType ?? component.kind ?? "";
      return component;
    });
    if (!Array.isArray(layout.groups)) layout.groups = layout.groups && typeof layout.groups === "object" ? Object.values(layout.groups) : [];
    layout.groups = layout.groups
      .filter(group => group && typeof group === "object" && !Array.isArray(group))
      .map((group, index) => {
        const normalized = {
          ...group,
          id: String(group.id ?? `grp-legacy-${index + 1}`),
          componentIds: Array.isArray(group.componentIds) ? group.componentIds.filter(id => typeof id === "string") : []
        };
        if (group.manualBounds) {
          const bounds = normalizeGroupBounds(group.manualBounds, { width:layout.width, height:layout.height });
          if (bounds) normalized.manualBounds = bounds;
          else delete normalized.manualBounds;
        } else delete normalized.manualBounds;
        return normalized;
      });
    if (!Array.isArray(layout.links)) layout.links = layout.links && typeof layout.links === "object" ? Object.values(layout.links) : [];
    layout.links = layout.links.filter(link => link && typeof link.id === "string").map(link => ({ id: link.id, name: String(link.name ?? "Vínculo").slice(0, 48), type: String(link.type ?? "data"), sourcePath: String(link.sourcePath ?? ""), members: [...new Set((Array.isArray(link.members) ? link.members : []).filter(id => typeof id === "string"))] })).filter(link => link.members.length >= 2);
    const migrateTypographyInheritance = layout.typographyInheritanceMigrated !== true;
    layout.components.forEach((c, index) => {
      c.z = Number.isFinite(Number(c.z)) ? Math.max(0, Math.trunc(Number(c.z))) : 0;
      c.stackOrder = Number.isFinite(Number(c.stackOrder)) ? Math.max(0, Math.trunc(Number(c.stackOrder))) : index;
    });
    for (const c of layout.components) {
      const d = COMPONENTS[c.type] ?? { w: 100, h: 100 };
      // O snap controla o posicionamento; dimensões preservam pixels inteiros.
      c.w = clamp(normalizeNexusComponentPixelDimension(Number(c.w) || d.w, d.w), 20, layout.width);
      c.h = clamp(normalizeNexusComponentPixelDimension(Number(c.h) || d.h, d.h), 20, layout.height);
      if (!COMPONENTS[c.type]) continue;
      // Tokens antigos que apontavam para Actor.img passam a consumir a propriedade
      // própria do prototype token; a imagem personalizada continua sendo um override.
      if (c.type === "token" && (!String(c.dataPath ?? "").trim() || c.dataPath === "img")) c.dataPath = "identity.token.img";
      // Sem override salvo, o componente herda a tipografia global do tema.
      // Na primeira leitura, os valores padrão gravados pela 1.28.x viram herança.
      if (migrateTypographyInheritance && Number(c.fontSize) === 13) delete c.fontSize;
      else if (c.fontSize !== undefined) c.fontSize = clamp(Number(c.fontSize) || 13, 7, 32);
      if (migrateTypographyInheritance && c.fontFamily === "Inter") delete c.fontFamily;
      else if (c.fontFamily) c.fontFamily = ["Inter", "Arial", "Georgia", "Verdana", "Trebuchet MS", "monospace"].includes(c.fontFamily) ? c.fontFamily : (layout.fontFamily ?? "Inter");
      if (migrateTypographyInheritance && c.labelPosition === "top-left") delete c.labelPosition;
      else if (c.labelPosition) c.labelPosition = ["top-left", "top-center", "side-left"].includes(c.labelPosition) ? c.labelPosition : "top-left";
    }
    layout.typographyInheritanceMigrated = true;
    for (const c of layout.components) {
      const d = COMPONENTS[c.type]; if (!d) continue;
      c.x = clamp(Number(c.x) || 0, 0, layout.width - c.w);
      c.y = clamp(Number(c.y) || 0, 0, layout.height - c.h);
    }
    const repairedHierarchy = normalizeGroupHierarchyData(layout.groups, layout.components);
    layout.groups = repairedHierarchy.groups;
    const validIds = new Set(layout.components.map(c => c.id));
    const assignedGroupMembers = new Set();
    layout.groups = layout.groups.map(group => ({ ...group, componentIds:[...new Set(group.componentIds??[])].filter(id=>{if(!validIds.has(id)||assignedGroupMembers.has(id))return false;assignedGroupMembers.add(id);return true;}) }));
    let hierarchy=buildGroupHierarchy(layout.groups,layout.components);
    layout.groups=layout.groups.filter(group=>(hierarchy.descendants.get(String(group.id))??[]).length>0);
    const composed=applyGroupLayouts(layout.groups,layout.components);
    layout.groups=composed.groups;layout.components=composed.components;
    hierarchy=buildGroupHierarchy(layout.groups,layout.components);
    for(const group of layout.groups){const members=(hierarchy.descendants.get(String(group.id))??[]).map(id=>layout.components.find(c=>c.id===id)).filter(Boolean);group.z=members.length?Math.min(...members.map(c=>Number(c.z)||0)):0;}
    return layout;
  }

  _layoutTabPresentation(layout) {
    const raw = String(layout.tabValue ?? "").trim();
    const legacyMode = layout.tabMode ?? "";
    const candidate = raw || (legacyMode === "icon" ? String(layout.tabIcon ?? "") : legacyMode === "image" ? String(layout.tabImage ?? "") : "");
    const isIcon = /^(fa-[a-z0-9-]+\s*){1,3}$/i.test(candidate) && candidate.includes("fa-");
    const isImage = isImageSource(candidate);
    return {
      tabMode: isIcon ? "icon" : isImage ? "image" : candidate ? "text" : "icon",
      tabIcon: isIcon ? candidate : "fa-solid fa-star",
      tabImage: isImage ? candidate : "",
      tabValue: isIcon || isImage ? "" : (candidate || "")
    };
  }

  _normalizeTextStyle(style = {}) {
    const fontSize = Number(style.fontSize), letterSpacing = Number(style.letterSpacing), lineHeight = Number(style.lineHeight);
    return {
      fontSize: Number.isFinite(fontSize) && fontSize >= 7 && fontSize <= 48 ? fontSize : undefined,
      fontFamily: ["Inter","Arial","Georgia","Verdana","monospace"].includes(style.fontFamily) ? style.fontFamily : undefined,
      color: /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(String(style.color ?? "")) ? style.color : undefined,
      textAlign: ["left","center","right","justify"].includes(style.textAlign) ? style.textAlign : undefined,
      fontWeight: ["400","500","600","700","800"].includes(String(style.fontWeight)) ? String(style.fontWeight) : undefined,
      fontStyle: ["normal","italic"].includes(style.fontStyle) ? style.fontStyle : undefined,
      textDecoration: ["none","underline"].includes(style.textDecoration) ? style.textDecoration : undefined,
      textTransform: ["none","uppercase","lowercase","capitalize"].includes(style.textTransform) ? style.textTransform : undefined,
      letterSpacing: Number.isFinite(letterSpacing) && letterSpacing >= -2 && letterSpacing <= 12 ? letterSpacing : undefined,
      lineHeight: Number.isFinite(lineHeight) && lineHeight >= 0.8 && lineHeight <= 2.4 ? lineHeight : undefined
    };
  }
  _representationContext(component) {
    const resolvePresentationValue = (identifier, options = {}) => {
      const normalized = resolveFormulaIdentifier(String(identifier ?? "").replace(/^@/, ""));
      const binding = resolveNexusBinding(this.actor, normalized);
      if (!options.raw) return binding.value;
      if (binding.virtual) return binding.value;
      const path = binding.path || normalized;
      if (binding.alias) {
        const alias = resolveAliasPath(this.actor, path);
        if (alias.path) return getPath(this.actor.system ?? {}, alias.path);
        const dataPath = [alias.alias?.key, alias.suffix === "exib" ? "exibicao" : alias.suffix].filter(Boolean).join(".");
        const rawAliasValue = getPath(getCustomAliasData(this.actor), dataPath);
        return rawAliasValue !== undefined ? rawAliasValue : binding.value;
      }
      if (path === "name") return this.actor.name;
      if (path === "img") return this.actor.img;
      const rawValue = getPath(this.actor.system ?? {}, path);
      return rawValue !== undefined ? rawValue : binding.value;
    };
    const presentation = component?.propertyPresentation ?? component?.representation;
    // An explicit component binding wins; otherwise preserve the source selected
    // for the presentation before falling back to the component default path.
    const sourcePath = component?.dataPath || presentation?.sourcePath || COMPONENTS[component?.type]?.path || "";
    const result = evaluateComponentRepresentation(presentation, resolvePresentationValue, sourcePath);
    return {
      representationActive: !!result,
      representationContent: result?.content ?? "",
      representationSourcePath: result?.sourcePath ?? ""
    };
  }

  _componentContext(component, skillGroupRows = null) {
    const def = COMPONENTS[component.type]; if (!def) return null;
    const hasClickInteraction = getTriggeredActions(component, "click", { actor: this.actor }).length > 0;
    const hasKeyboard = hasKeyboardInteraction(component);
    if (def.kind === "custom") {
      const binding = component.dataPath ? resolveNexusBinding(this.actor, component.dataPath) : null;
      const hasBoundValue = binding?.value !== undefined && binding?.value !== null && typeof binding.value !== "object";
      const headingLabel = String(component.customLabel ?? "").trim();
      return {
        ...component,
        ...this._representationContext(component),
        hasClickInteraction,
        hasKeyboardInteraction: hasKeyboard,
        isInteractive: hasClickInteraction || hasKeyboard,
        actionType: ["roll", "proficiency"].includes(component.actionType) ? component.actionType : "",
        proficiencyLevel: clamp(Number(component.actionPath ? resolveNexusBinding(this.actor, component.actionPath).value : component.proficiencyLevel) || 0, 0, 3),
        proficiencyStages: (component.proficiencyLabels ?? ["Nível 0", "Nível 1", "Nível 2", "Nível 3"]).slice(0, 4).map((label, level) => ({ level, label: String(label || ("Nível " + level)), active: level === clamp(Number(component.actionPath ? resolveNexusBinding(this.actor, component.actionPath).value : component.proficiencyLevel) || 0, 0, 3) })),
        contentStyle: this._normalizeTextStyle(component.contentStyle), headingStyle: this._normalizeTextStyle(component.headingStyle),
        z: Number(component.z) || 0,
        renderZ: (Number(component.z) || 0) * 100000 + (Number(component.stackOrder) || 0) + 1,
        label: headingLabel,
        headingLabel,
        showCardHeading: !!headingLabel && component.showLabel !== false,
        fontSize: clamp(Number(component.fontSize ?? this._currentLayout?.fontSize ?? 13) || 13, 7, 48),
        fontFamily: component.fontFamily || this._currentLayout?.fontFamily || "Inter",
        labelPosition: component.labelPosition || "top-left",
        kind: "custom",
        path: binding?.path ?? "",
        value: hasBoundValue ? binding.value : (component.text ?? ""),
        hasContent: hasBoundValue || String(component.text ?? "").length > 0
      };
    }
    const resourcePaths = { pv: "resources.pv", pm: "resources.pm", pe: "resources.pe" };
    const resourceCode = ({ pv: "PV", "pv-bar": "PV", "pv-ring": "PV", pm: "PM", "pm-bar": "PM", pe: "PE", "pe-bar": "PE" })[component.type] ?? String(component.sheetCode ?? component.sheetContent1 ?? "").toUpperCase();
    const resourceColor = ({ PV: "#d94b4b", PM: "#3979d8", PE: "#39a86b" })[resourceCode] ?? "";
    const customPath = String(component.customBinding ?? "").replace(/^system\./, "");
    const safeCustomPath = /^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*$/.test(customPath) ? customPath : "";
    const genericRaw = String(component?.dataPath ?? "").trim();
    const genericBinding = resolveNexusBinding(this.actor, genericRaw);
    const genericPath = genericBinding.path;
    const aliasResolution = resolveAliasPath(this.actor, genericPath);
    const safeDataPath = (aliasResolution.alias ? genericPath : genericPath && /^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*$/.test(genericPath)) ? genericPath : "";
    const bindingPath = component.type === "resource-meter" ? (component.binding === "custom" ? safeCustomPath : (resourcePaths[component.binding] ?? "")) : (Object.hasOwn(component, "dataPath") ? safeDataPath : (def.path || ""));
    const sheetResource = component.type === "sheet-resource";
    const safeResourcePath = path => {
      const value = String(path || "").replace(/^system\./, "");
      return /^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*$/.test(value) && !value.split(".").some(part => ["__proto__", "prototype", "constructor"].includes(part)) ? value : "";
    };
    const currentResourcePath = sheetResource ? safeResourcePath(component.currentPath || (String(component.sheetCode).toUpperCase() === "REC" ? "" : "resources.pv.value")) : "";
    const maximumResourcePath = sheetResource ? safeResourcePath(component.maxPath || (String(component.sheetCode).toUpperCase() === "REC" ? "" : "resources.pv.max")) : "";
    const resolveResourcePresentation = (rawValue, fallback) => {
      const source = String(rawValue ?? fallback).trim() || fallback;
      const binding = resolveNexusBinding(this.actor, source);
      const rawResolved = binding?.value;
      const resolved = rawResolved && typeof rawResolved === "object"
        ? (rawResolved.img ?? rawResolved.src ?? rawResolved.icon ?? rawResolved.value)
        : rawResolved;
      if ((binding?.path || binding?.expression) && resolved !== undefined && resolved !== null && String(resolved).trim()) {
        return String(resolved).trim();
      }
      return source;
    };
    const sheetResourceLabel = sheetResource ? resolveResourcePresentation(component.sheetContent1, "PV") : "";
    const sheetResourceIcon = sheetResource ? resolveResourcePresentation(component.sheetContent2, "❤️") : "";
    const wrappedDataMedia = genericRaw.match(/^\{\{\s*(https?:\/\/[^{}]+?)\s*\}\}$/i);
    const directMediaSource = isMediaSource(wrappedDataMedia?.[1] ?? genericRaw) ? (wrappedDataMedia?.[1] ?? genericRaw) : "";
    const raw = sheetResource
      ? resolveNexusBinding(this.actor, currentResourcePath).value
      : (def.path === "name" || bindingPath === "name") ? this.actor.name : def.kind === "token" ? getTokenImageSource(this.actor, component, directMediaSource || (bindingPath ? resolveNexusBinding(this.actor, bindingPath).value : "")) : bindingPath ? resolveNexusBinding(this.actor, bindingPath).value ?? getPath(this.actor.system, bindingPath) : def.kind === "asset-image" ? (directMediaSource || this.actor.img) : null;
    const value = sheetResource ? raw : bindingPath === "combat.mb" ? getNexusBaseModifier(this.actor) : (raw && typeof raw === "object" && "value" in raw ? raw.value : raw);
    const max = sheetResource
      ? resolveNexusBinding(this.actor, maximumResourcePath).value
      : (raw && typeof raw === "object" && "max" in raw ? raw.max : (bindingPath ? resolveNexusBinding(this.actor, `${bindingPath}.max`).value : null));
    const numericMax = Number(max) || 0;
    const percent = numericMax > 0 ? clamp((Number(value) || 0) / numericMax * 100, 0, 100) : 0;
    const componentVariant = def.variant ?? component.sheetVariant ?? "";
    const headingLabel = ["level", "attribute"].includes(componentVariant) ? (component.customLabel ?? component.text ?? def.label) : (component.customLabel ?? "");
    const universalCard = component.type === "universal-card" ? normalizeUniversalCard(component.universalCard) : null;
    const actionType = ["roll", "proficiency", "toggle-component"].includes(component.actionType) ? component.actionType : (component.actionType === "resource-slider" && (sheetResource || ["resource", "resource-bar", "resource-ring", "resource-meter", "asset-meter"].includes(def.kind)) ? "resource-slider" : "");
    const proficiencyBinding = component.actionPath ? resolveNexusBinding(this.actor, component.actionPath).value : undefined;
    const proficiencySkillPath = componentVariant === "proficiency" ? String(component.actionPath ?? "").match(/^skills\.([a-zA-Z0-9_-]+)\.proficient(?:Level)?$/) : null;
    const proficiencySkill = proficiencySkillPath ? NEXUS_SKILLS.find(skill => skill.key === proficiencySkillPath[1] || skill.legacyKey === proficiencySkillPath[1]) : null;
    const skillProficiency = proficiencySkill ? getNexusSkillModifier(this.actor, proficiencySkill.key) : null;
    const proficiencyLevel = componentVariant === "proficiency"
      ? (skillProficiency?.proficientLevel ?? normalizeNexusProficientLevel(proficiencyBinding ?? component.proficiencyLevel))
      : clamp(Number(proficiencyBinding ?? component.proficiencyLevel) || 0, 0, 3);
    const proficiencyIcon = proficiencyLevel <= -2 ? "fa-solid fa-ban"
      : proficiencyLevel < 0 ? "fa-solid fa-circle-minus"
      : proficiencyLevel === 0 ? "fa-regular fa-circle"
      : proficiencyLevel === 1 ? "fa-solid fa-circle-check"
      : proficiencyLevel === 2 ? "fa-solid fa-star"
      : "fa-solid fa-award";
    const proficiencyLabels = (Array.isArray(component.proficiencyLabels) ? component.proficiencyLabels : ["Nível 0", "Nível 1", "Nível 2", "Nível 3"]).slice(0, 4);
    while (proficiencyLabels.length < 4) proficiencyLabels.push("Nível " + proficiencyLabels.length);
    const showProficiencyStages = actionType === "proficiency" && componentVariant !== "proficiency";
    const isResourceComponent = sheetResource || ["resource", "resource-bar", "resource-ring", "resource-meter", "asset-meter"].includes(def.kind);
    const sliderPath = sheetResource ? currentResourcePath : (bindingPath ? (bindingPath.endsWith(".value") ? bindingPath : bindingPath + ".value") : "");
    const safeSliderPath = safeResourcePath(sliderPath);
    const showResourceSlider = actionType === "resource-slider" && isResourceComponent && !!safeSliderPath && numericMax > 0;
    return { ...component, ...this._representationContext(component), universalCard, sheetResourceLabel, sheetResourceIcon, hasClickInteraction, hasKeyboardInteraction: hasKeyboard, isInteractive: hasClickInteraction || hasKeyboard, actionType, showProficiencyStages, skillKey: proficiencySkill?.key ?? "", skillName: proficiencySkill?.name ?? "Perícia", isSkillProficient: !!skillProficiency?.proficient, isSkillDeficient: (skillProficiency?.proficientLevel ?? 0) < 0, hasProficiencyTarget: !!proficiencySkill, proficiencyLevel, skillProficiencyLevel: skillProficiency?.proficientLevel ?? 0, skillProficiencyLabel: "Proficiência " + ((skillProficiency?.proficientLevel ?? 0) > 0 ? "+" : "") + (skillProficiency?.proficientLevel ?? 0), proficiencyIcon, proficiencyStages: proficiencyLabels.map((label, level) => ({ level, label: String(label || ("Nível " + level)), active: level === proficiencyLevel })), actionPath: component.actionPath ?? "", contentStyle: this._normalizeTextStyle(component.contentStyle), headingStyle: this._normalizeTextStyle(component.headingStyle), sliderPath: safeSliderPath, showResourceSlider, imageFit: ["contain","cover"].includes(component.imageFit) ? component.imageFit : "contain", imagePosition: ["center","top","bottom","left","right"].includes(component.imagePosition) ? component.imagePosition : "center", imageOpacity: Number.isFinite(Number(component.imageOpacity ?? 100)) ? clamp(Number(component.imageOpacity ?? 100), 0, 100) : 100, hasBorderRadius: component.borderRadius !== undefined && component.borderRadius !== null, hasOpacity: component.opacity !== undefined && component.opacity !== null, safeLink: isSafeLink(value) ? String(value).trim() : "", headingLabel, showCardHeading: !!headingLabel && component.showLabel !== false && !["token", "sheet-resource", "asset-text", "asset-notes", "asset-image", "asset-link", "universal-card"].includes(component.type), fontSize: clamp(Number(component.fontSize ?? this._currentLayout?.fontSize ?? 13) || 13, 7, 48), fontFamily: component.fontFamily || this._currentLayout?.fontFamily || "Inter", labelPosition: component.labelPosition || "top-left", resourcePercent: percent, resourceColor, path: sheetResource ? currentResourcePath : bindingPath, z: Number(component.z) || 0, renderZ: (Number(component.z) || 0) * 100000 + (Number(component.stackOrder) || 0) + 1, label: component.customLabel ?? (component.type === "resource-meter" ? (component.resourceLabel || "Medidor") : def.label), kind: def.kind, format: component.format ?? "bar", value: value ?? (def.variant === "attribute" ? 0 : ""), max: max ?? "", percent, rows: clamp(Number(component.rows) || 3, 1, 20), columns: clamp(Number(component.columns) || 3, 1, 12), tableCells: component.type === "asset-table" ? Array.from({ length: clamp(Number(component.rows) || 3, 1, 20) * clamp(Number(component.columns) || 3, 1, 12) }, (_, index) => ({ index, value: component.cells?.[index] ?? "" })) : [], text: component.customLabel ?? component.text ?? def.label, path: sheetResource ? currentResourcePath : bindingPath, group: def.group, namespace: def.namespace, sheetVariant: def.variant ?? component.sheetVariant ?? "", skillRows: def.variant === "skill-group" ? (skillGroupRows ?? getNexusSkillRows(this.actor)) : [], sheetHint: component.sheetHint ?? "Configure o conteúdo no editor", sheetCode: component.sheetCode ?? "", sheetLabel: component.sheetLabel ?? component.sheetCode ?? "", sheetIcon: component.sheetIcon ?? "", sheetContent1: component.sheetContent1 ?? component.sheetLabel ?? component.sheetCode ?? "PV", sheetContent2: component.sheetContent2 ?? component.sheetIcon ?? ({ PV: "❤️", PM: "💧", PE: "⚡" })[String(component.sheetCode ?? component.sheetContent1 ?? "PV").toUpperCase()] ?? "✦", updateSource: component.updateSource !== false, showLabel: component.showLabel !== false, sheetContent1IsImage: isImageSource(component.sheetContent1), sheetContent2IsImage: isImageSource(component.sheetContent2), sheetColor: component.sheetColor ?? ({ PV: "#d94b4b", PM: "#3979d8", PE: "#39a86b" })[String(component.sheetCode ?? component.sheetContent1 ?? "PV").toUpperCase()] ?? "#d94b4b", sheetTrackColor: component.sheetTrackColor ?? "#080d14", sheetOrientation: component.sheetOrientation === "vertical" ? "vertical" : "horizontal", tokenImage: String(component.tokenImage ?? ""), tokenImageVideo: isVideoSource(getTokenImageSource(this.actor, component, bindingPath ? resolveNexusBinding(this.actor, bindingPath).value : "")), tokenFrameSource: component.tokenFrameSource ?? "", tokenFrameVideo: isVideoSource(component.tokenFrameSource), tokenFrameMode: component.tokenFrameMode === "media" ? "media" : "solid", tokenFrameColor: component.tokenFrameColor ?? "#78b7e8", tokenFrameWidth: clamp(Number(component.tokenFrameWidth ?? 3), 0, 16), tokenShape: component.tokenShape ?? "circle", tokenOverlay: component.tokenOverlay ?? "", tokenBackgroundColor: component.tokenBackgroundColor ?? "#202e3e", previewCurrent: Number(component.previewCurrent ?? 32), previewMax: Number(component.previewMax ?? 40), previewPercent: clamp(Number(component.previewCurrent ?? 32) / Math.max(1, Number(component.previewMax ?? 40)) * 100, 0, 100) };
  }

  async _onRender(context, options) {
    await super._onRender(context, options);
    const migrated = await this._migrateLegacyActorData();
    if (migrated) {
      // The first render was prepared from the legacy snapshot. Refresh once
      // after migration so moved alias values appear without requiring a reopen.
      this._scheduleNexusRefresh();
      return;
    }
    const rulesDataMigrated = await this._ensureNexusRulesData();
    if (rulesDataMigrated) {
      this._scheduleNexusRefresh();
      return;
    }
    const form = this.element?.querySelector?.(".nexus-sheet") ?? this.element;
    if (!form) return;
    this._syncScopedThemeSurfaces(this._currentLayout ?? DEFAULT_LAYOUT);
    const appWindow = form.closest(".application, .window-app");
    appWindow?.classList.add("nexus-window");
    this.activateListeners($(form));
    this._nexusViewportCleanup?.();
    this._nexusViewportCleanup = installCanvasFit(form);
    if (!this._nexusDesignHookId) {
      // The Design System announces profile/policy changes; re-scope this sheet's theme live.
      this._nexusDesignHookId = Hooks.on("nexusDesignApplied", () => {
        if (this.element?.isConnected) this._syncScopedThemeSurfaces();
      });
    }
    if (!this._nexusActorUpdateHookId) {
      this._nexusActorUpdateHookId = Hooks.on("updateActor", (updatedActor, changes) => {
        if (updatedActor?.id !== this.actor?.id || !this.element?.isConnected) return;
        this._refreshBoundComponents(changes);
      });
    }
    this._bindComponentQuickEdit(form);
    if (this._pendingAliasScrollTop !== undefined) {
      const top = this._pendingAliasScrollTop; this._pendingAliasScrollTop = undefined;
      requestAnimationFrame(() => { const panel = document.querySelector(`[data-tool-panel="aliases"]`) ?? this.element?.querySelector?.('[data-tool-panel="aliases"]'); if (panel && !panel.hidden) panel.scrollTop = top; });
    }
    this._renderRichMedia(form);
    this._refreshBoundComponents();
    this._activateCanvas($(form));
  }

  _renderRichMedia(root) {
    return renderActorSheetRichMedia(this, root, { resolveNexusBinding, isMediaSource, COMPONENTS });
  }

  _renderAdaptiveContent(root, createMedia) {
    return renderActorSheetAdaptiveContent(this, root, createMedia, { resolveNexusBinding, isMediaSource, COMPONENTS });
  }

  _bindComponentQuickEdit(root) {
    if (root.dataset.nexusComponentQuickEditBound) return;
    root.dataset.nexusComponentQuickEditBound = "true";
    root.addEventListener("dblclick", event => {
      const component = event.target.closest(".nexus-component");
      if (!component || event.target.closest("input,textarea,select,button,a")) return;
      event.preventDefault(); event.stopPropagation();
      const id = component.dataset.id;
      if (this._mode === "play") {
        const modifiers = [event.shiftKey ? "shift" : null, event.ctrlKey ? "ctrl" : null, event.altKey ? "alt" : null, event.metaKey ? "meta" : null].filter(Boolean);
        if (getTriggeredActions(this._currentLayout?.components?.find(item => item.id === id), "doubleClick", { actor: this.actor, modifiers }).length) this._runComponentAction(id, "doubleClick", { modifiers });
        return;
      }
      this._setSelection($(root), [id]);
      this._openFloatingPanel?.("component");
    });
  }

  activateListeners(html) {
    return activateActorSheetListeners(this, html, { NEXUS_LIBRARY_CATALOG, THEME_PALETTES, buildPropertyPickerCatalog, renderPropertyPicker, NEXUS_SKILLS, getNexusSkillModifier, evaluateNexusSkillFormula, evaluateNexusExpression, getTriggeredActions, renderInteractionEditor, applyInteractionEditorChange, applyInteractionEditorCommand, getInteractionLibrary, saveInteractionToLibrary, deleteInteractionFromLibrary, getComponentInteractions, renderPropertyPresentationEditor, renderInteractionMediaPreview, COMPONENTS, resolveNexusBinding, normalizeNexusPropertyPath, resolveFormulaIdentifier, getResourceValuePaths, clone, getPath, collectPropertyPaths, invalidateNativePropertyCache, getNativePropertyDefinitions, replaceLayoutBindingPaths, invalidateAliasDefinitionCache, getAliasDefinitions, getCustomAliasData, normalizeAliasDefinition, safeAliasKey, evaluateAliasExpression, getNexusRollAliasEntries, resolveAliasPath, clamp, DEFAULT_FOUNDRY_TOKEN_IMAGE, isMediaSource, isVideoSource, isImageSource, getFoundryDefaultTokenImage, getTokenImageSource, createSheetResourcePreview, fitSheetResourcePreview, updateSheetResourcePreview });
  }

  async _setMode(mode) {
    this._mode = ["edit", "config", "appearance"].includes(mode) ? "edit" : "play";
    this.render({ force: true });
  }

  _collectActorUpdatePaths(changes) {
    const paths = new Set();
    const visit = (value, prefix = "") => {
      if (!value || typeof value !== "object" || Array.isArray(value)) {
        if (prefix) paths.add(prefix.replace(/^system\./, ""));
        return;
      }
      const entries = Object.entries(value);
      if (!entries.length && prefix) paths.add(prefix.replace(/^system\./, ""));
      for (const [key, child] of entries) {
        const next = prefix ? prefix + "." + key : key;
        visit(child, next);
      }
    };
    visit(changes);
    return paths;
  }

  _componentDependsOnActorChanges(component, changedPaths) {
    const dependencies = new Set();
    const addPath = raw => {
      const path = String(raw ?? "").trim().replace(/^actor\./, "").replace(/^system\./, "").replace(/^@/, "");
      if (!path) return;
      dependencies.add(path);
      const binding = resolveNexusBinding(this.actor, resolveFormulaIdentifier(path));
      if (binding?.path) dependencies.add(String(binding.path).replace(/^system\./, ""));
      if (binding?.sourcePath) dependencies.add(String(binding.sourcePath).replace(/^system\./, ""));
      if (binding?.alias?.path) dependencies.add(String(binding.alias.path).replace(/^system\./, ""));
      if (binding?.alias?.targetPath) dependencies.add(String(binding.alias.targetPath).replace(/^system\./, ""));

      const legacyProficiency = path.match(/^skills\.([^.]+)\.proficient$/);
      if (legacyProficiency) dependencies.add(`skills.${legacyProficiency[1]}.proficientLevel`);
      // Property dependencies are inferred from explicit formulas and component
      // expressions below; the Core does not impose mechanical dependencies.
    };
    const addExpression = expression => {
      const matcher = /@?[A-Za-z_][A-Za-z0-9_-]*(?:\.[A-Za-z_][A-Za-z0-9_-]*)*/g;
      for (const match of String(expression ?? "").matchAll(matcher)) addPath(match[0]);
    };
    const addPropertyFormulaDependencies = rawPath => {
      const visitedFormulas = new Set();
      const scanFormulaPath = candidate => {
        const path = normalizeNexusPropertyPath(String(candidate ?? "").replace(/^system\./, ""));
        if (!path || visitedFormulas.has(path)) return;
        visitedFormulas.add(path);
        const skillMatch = path.match(/^skills\.([^.]+)\.(?:value|formula)$/);
        const propertyExpressions = this.actor.getFlag?.("nexus", "propertyExpressions")
          ?? this.actor.flags?.nexus?.propertyExpressions ?? {};
        const formula = skillMatch
          ? getPath(this.actor.system ?? {}, `skills.${skillMatch[1]}.formula`)
          : getPath(propertyExpressions, path);
        if (typeof formula !== "string" || !formula.trim()) return;
        addExpression(formula);
        const matcher = /@?[A-Za-z_][A-Za-z0-9_-]*(?:\.[A-Za-z_][A-Za-z0-9_-]*)*/g;
        for (const match of String(formula).matchAll(matcher)) {
          const reference = String(match[0]).replace(/^@/, "");
          const canonical = reference === "combat.mb" || reference === "combat.mb.value" ? "progression.mb.value" : reference;
          const skillReference = canonical.match(/^skills\.([^.]+)\.(?:value|formula)$/);
          const referencedFormula = skillReference
            ? getPath(this.actor.system ?? {}, `skills.${skillReference[1]}.formula`)
            : getPath(propertyExpressions, canonical);
          if (typeof referencedFormula === "string" && referencedFormula.trim()) scanFormulaPath(canonical);
        }
      };
      scanFormulaPath(rawPath);
    };
    addPropertyFormulaDependencies(component.dataPath);
    addPropertyFormulaDependencies(component.actionPath);
    addPath(component.dataPath);
    addPath(component.customBinding);
    addPath(component.actionPath);
    addPath(component.currentPath);
    addPath(component.maxPath);
    const presentation = component.propertyPresentation ?? component.representation;
    addPath(presentation?.sourcePath);
    const scanExpressions = value => {
      if (typeof value === "string") {
        if (value.includes("{{") || value.includes("@") || /[()+*/%<>=]|\s[+-]\s/.test(value)) addExpression(value);
      } else if (Array.isArray(value)) value.forEach(scanExpressions);
      else if (value && typeof value === "object") Object.values(value).forEach(scanExpressions);
    };
    scanExpressions(component);
    for (const rule of presentation?.rules ?? []) {
      addExpression(rule.condition);
      addExpression(rule.content);
      addExpression(rule.output);
    }
    // If a card references another formula-backed property, follow that
    // property's own inputs so changes propagate through the full dependency chain.
    for (const dependency of [...dependencies]) addPropertyFormulaDependencies(dependency);
    if (component.type === "token" || component.type === "asset-image") addPath("img");

    const overlaps = (left, right) => left === right || left.startsWith(right + ".") || right.startsWith(left + ".");
    for (const changed of changedPaths) {
      if (changed === "flags.nexus" || changed.startsWith("flags.nexus.aliases") || changed.startsWith("flags.nexus.customData") || changed.startsWith("flags.nexus.nativeProperties") || changed.startsWith("flags.nexus.propertyExpressions")) return true;
      for (const dependency of dependencies) if (overlaps(changed, dependency)) return true;
    }
    return false;
  }

  _refreshBoundComponentsSafely(changes = null) {
    try {
      this._refreshBoundComponents(changes);
      return true;
    } catch (error) {
      console.error("NEXUS | A gravação foi concluída, mas a atualização visual dos componentes falhou.", error);
      globalThis.ui?.notifications?.warn?.("O valor foi salvo, mas a ficha não conseguiu atualizar uma ou mais prévias. Reabra a ficha se a exibição não for atualizada.");
      return false;
    }
  }

  _refreshBoundComponents(changes = null) {
    const root = this.element?.querySelector?.(".nexus-sheet") ?? this.element;
    if (!root) return;
    const writeText = (card, selector, value) => {
      const element = card.querySelector(selector);
      if (!element || element === document.activeElement) return;
      if (element.matches?.("[data-nexus-expression-text]") || element.querySelector?.("[data-nexus-expression-text]")) return;
      const next = String(value ?? "—");
      if (element.textContent !== next) element.textContent = next;
    };
    const writeInput = (card, selector, value) => {
      const element = card.querySelector(selector);
      if (element && element !== document.activeElement) element.value = String(value ?? "");
    };
    root.querySelectorAll("[data-skill-proficient-level]").forEach(input => {
      const skill = getNexusSkillModifier(this.actor, input.dataset.skillProficientLevel);
      if (!skill) return;
      if (input !== document.activeElement) input.value = String(skill.proficientLevel);
      input.classList.toggle("is-proficient", skill.proficientLevel > 0);
      input.classList.toggle("is-deficient", skill.proficientLevel < 0);
    });
    root.querySelectorAll("[data-skill-roll]").forEach(button => {
      const skill = getNexusSkillModifier(this.actor, button.dataset.skillRoll);
      const value = button.closest(".nexus-skill-row")?.querySelector(".nexus-skill-value");
      if (skill && value && value !== document.activeElement) value.textContent = skill.formatted;
    });
    // Uma única leitura do DOM substitui uma busca por componente.
    const changedPaths = changes && typeof changes === "object" ? this._collectActorUpdatePaths(changes) : null;
    const filterByChanges = !!changedPaths?.size;
    const currentComponents = this._currentLayout?.components ?? [];
    const skillGroupRows = currentComponents.some(component => COMPONENTS[component.type]?.variant === "skill-group")
      ? getNexusSkillRows(this.actor)
      : [];
    const refreshedComponentIds = new Set();
    const cardsById = new Map();
    root.querySelectorAll(".nexus-component[data-id]").forEach(card => {
      if (!cardsById.has(card.dataset.id)) cardsById.set(card.dataset.id, card);
    });
    for (const component of this._currentLayout?.components ?? []) {
      const card = cardsById.get(component.id);
      if (!card) continue;
      if (filterByChanges && !this._componentDependsOnActorChanges(component, changedPaths)) continue;
      const context = this._componentContext(component, skillGroupRows);
      if (!context) continue;
      refreshedComponentIds.add(component.id);
      const current = context.value ?? "—", maximum = context.max ?? "—";
      if (["resource", "resource-bar", "resource-ring", "resource-meter", "asset-meter"].includes(context.kind)) {
        const fill = card.querySelector(".nexus-resource-bar-fill, .nexus-asset-meter-fill");
        if (fill) fill.style.width = `${context.percent ?? 0}%`;
        const ring = card.querySelector(".nexus-resource-ring");
        if (ring) ring.style.setProperty("--nexus-resource-percent", `${context.percent ?? 0}%`);
        writeText(card, ".nexus-resource-values > strong:first-child, .nexus-resource-ring-values > strong:first-child", current);
        writeText(card, ".nexus-resource-values > strong:last-child, .nexus-resource-ring-values > strong:last-child", maximum);
        writeText(card, ".nexus-resource-bar-values > strong", current);
        writeText(card, ".nexus-resource-bar-values > span", `/ ${maximum}`);
        writeInput(card, ".nexus-resource-values input:first-of-type, .nexus-resource-ring-values input:first-of-type", current);
        writeInput(card, ".nexus-resource-values input:last-of-type, .nexus-resource-ring-values input:last-of-type", maximum);
        writeInput(card, ".nexus-resource-bar-values input:first-of-type", current);
        writeInput(card, ".nexus-resource-bar-values input:last-of-type", maximum);
        writeInput(card, "[data-resource-slider]", current);
      }
      if (context.kind === "sheet-element" && context.sheetVariant === "resource") {
        const preview = card.querySelector(".nexus-sheet-resource-preview");
        updateSheetResourcePreview(preview, {
          label: context.sheetResourceLabel ?? component.sheetContent1 ?? "PV", icon: context.sheetResourceIcon ?? component.sheetContent2 ?? "❤️",
          current, max: maximum, color: component.sheetColor ?? "#d94b4b",
          trackColor: component.sheetTrackColor ?? "#080d14", orientation: component.sheetOrientation ?? "horizontal"
        });
        const values = card.querySelector(".nexus-sheet-resource-values");
        if (values?.querySelector("input")) {
          writeInput(values, "input:first-of-type", current);
          writeInput(values, "input:last-of-type", maximum);
        }
      } else if (context.kind === "sheet-element" && context.sheetVariant === "attribute") {
        writeText(card, ".nexus-sheet-element small", component.text ?? "Atributo");
        writeText(card, ".nexus-sheet-element strong", current);
      } else if (context.kind === "sheet-element" && context.sheetVariant === "derived") {
        writeText(card, ".nexus-sheet-element small", component.sheetCode ?? "");
        writeText(card, ".nexus-sheet-element strong", current);
      } else if (context.kind === "sheet-element" && context.sheetVariant === "skill") {
        writeText(card, ".nexus-sheet-element strong", component.text ?? "");
        writeText(card, ".nexus-sheet-element b", current);
      } else if (context.kind === "asset-value") writeText(card, ".nexus-asset-value", current);
      else if (context.kind === "asset-text") writeText(card, ".nexus-asset-text", context.path ? current : component.text);
      else if (context.kind === "custom") writeText(card, ".nexus-custom-card-value", current);
      else if (["number", "name", "text"].includes(context.kind)) writeText(card, ".nexus-component-content strong", current);
      if (context.kind === "sheet-element" && !["resource", "attribute", "derived", "skill"].includes(context.sheetVariant)) {
        writeText(card, ".nexus-sheet-element strong", current);
      }
      if (context.actionType === "proficiency") {
        card.querySelectorAll("[data-proficiency-level]").forEach(button => { const active = Number(button.dataset.proficiencyLevel) === context.proficiencyLevel; button.classList.toggle("is-active", active); button.setAttribute("aria-pressed", String(active)); });
      }
      if (context.sheetVariant === "proficiency") {
        const toggle = card.querySelector("[data-skill-proficiency-toggle]");
        const indicator = toggle?.querySelector(".nexus-skill-proficiency-indicator");
        const level = Number(context.skillProficiencyLevel) || 0;
        toggle?.classList.toggle("is-proficient", level > 0);
        toggle?.classList.toggle("is-deficient", level < 0);
        toggle?.setAttribute("data-proficiency-level", String(level));
        toggle?.setAttribute("aria-pressed", String(level > 0));
        toggle?.setAttribute("aria-label", context.skillName + " · Proficiência " + (level > 0 ? "+" : "") + level);
        if (indicator && context.proficiencyIcon) indicator.className = "nexus-skill-proficiency-indicator " + context.proficiencyIcon;
      }
       if (context.kind === "token" && isMediaSource(current)) {
        const image = card.querySelector(".nexus-token-portrait");
        if (image && image !== document.activeElement && image.getAttribute("src") !== current) image.src = current;
      }
      if (context.kind === "asset-image" && isMediaSource(current)) {
        const image = card.querySelector(".nexus-asset-image");
        if (image && image !== document.activeElement && image.src !== current) image.src = current;
      }
      card.classList.toggle("has-representation", !!context.representationActive);
      let representationNode = card.querySelector(".nexus-property-representation");
      if (context.representationActive) {
        const content = card.querySelector(".nexus-component-content");
        if (content) {
          if (!representationNode) {
            representationNode = document.createElement("div");
            representationNode.className = "nexus-property-representation";
            representationNode.setAttribute("aria-live", "polite");
            content.prepend(representationNode);
          }
          const output = String(context.representationContent ?? "");
          if (representationNode.dataset.renderedContent !== output) {
            const fragment = document.createDocumentFragment();
            const appendIcon = source => {
              const icon = document.createElement("i");
              const classes = source.split(/\s+/).filter(name => /^(?:fa-(?:solid|regular|brands|light|duotone|thin|sharp|fw|spin|pulse|[a-z0-9-]+))$/.test(name));
              if (classes.length) { icon.className = classes.join(" "); icon.setAttribute("aria-hidden", "true"); fragment.append(icon); }
            };
            const appendImage = (source, settings = []) => {
              if (!/^(?:https?:\/\/|icons\/|systems\/|modules\/)/i.test(source)) return false;
              const image = document.createElement("img");
              image.className = "nexus-property-representation-image";
              image.src = source;
              image.alt = "";
              image.loading = "lazy";
              for (const setting of settings) {
                const [key, rawValue] = setting.split("=").map(value => value.trim());
                if (!rawValue) continue;
                if (["width", "height"].includes(key) && /^(?:0|(?:\d+(?:\.\d+)?|\.\d+)(?:px|%|em|rem|vw|vh|vmin|vmax))$/i.test(rawValue)) image.style[key] = rawValue;
                if (key === "fit" && ["contain", "cover", "fill"].includes(rawValue)) image.style.objectFit = rawValue;
              }
              fragment.append(image);
              return true;
            };
            const standaloneIcon = output.trim().match(/^fa-(?:solid|regular|brands|light|duotone|thin|sharp)(?:\s+fa-[a-z0-9-]+)+$/i);
            let cursor = 0, match;
            if (standaloneIcon) {
              appendIcon(standaloneIcon[0]);
              cursor = output.length;
            } else {
              const tokenPattern = /\{\{\s*(icon|image):([^{}]+?)\s*\}\}|(?:https?:\/\/|(?:icons|systems|modules)\/)[^\s<>{}]+/gi;
              while ((match = tokenPattern.exec(output))) {
                if (match.index > cursor) fragment.append(document.createTextNode(output.slice(cursor, match.index)));
                if (match[1]) {
                  const kind = match[1].toLowerCase();
                  const parts = match[2].split("|").map(value => value.trim());
                  if (kind === "icon") appendIcon(parts[0]);
                  else appendImage(parts[0], parts.slice(1));
                } else {
                  const raw = match[0];
                  const source = raw.replace(/[),.;!?]+$/, "");
                  const punctuation = raw.slice(source.length);
                  const imagePath = source.split(/[?#]/, 1)[0];
                  if (/\.(?:svg|png|jpe?g|webp|gif|avif)$/i.test(imagePath) && appendImage(source)) {
                    if (punctuation) fragment.append(document.createTextNode(punctuation));
                  } else fragment.append(document.createTextNode(raw));
                }
                cursor = tokenPattern.lastIndex;
              }
            }
            if (cursor < output.length) fragment.append(document.createTextNode(output.slice(cursor)));
            const meaningfulNodes = [...fragment.childNodes].filter(node => node.nodeType !== 3 || node.textContent.trim());
            const mediaOnly = meaningfulNodes.length === 1 && meaningfulNodes[0].nodeType === 1 && ["IMG", "I"].includes(meaningfulNodes[0].tagName);
            representationNode.classList.toggle("is-media-only", mediaOnly);
            if (mediaOnly) meaningfulNodes[0].classList.add("is-standalone");
            representationNode.replaceChildren(fragment);
            representationNode.dataset.renderedContent = output;
          }
        }
      } else representationNode?.remove();
    }
    this._refreshRichExpressions?.(refreshedComponentIds);
  }

  async _updateSystemValue(input) {
    return serializeActorPropertyWrite(this.actor, async () => {
    const path = input.dataset.systemPath, value = ["number", "range"].includes(input.type) ? Number(input.value) : input.value;
    if (!path) return;
    if (path === "name") { await this.actor.update({ name: value }); this._refreshBoundComponents(); return; }
    if (path === "img") { await this.actor.update({ img: value });
      const roots = [this.element, this._nexusPanelWindows?.get("component")?.panel].filter(Boolean);
      for (const root of roots) root.querySelectorAll?.("[data-actor-portrait-preview]").forEach(image => { image.src = String(value ?? ""); });
      this._refreshBoundComponents(); return; }
    const alias = resolveAliasPath(this.actor, path);
    if (alias.alias && !alias.path) {
      const customData = clone(getCustomAliasData(this.actor));
      foundry.utils.setProperty(customData, [alias.alias.key, alias.suffix === "exib" ? "exibicao" : alias.suffix].filter(Boolean).join("."), value);
      await this.actor.setFlag("nexus", "customData", customData);
      this._refreshBoundComponents();
      return;
    }
    const writePath = alias.alias ? alias.path : path;
    if (writePath === "img") return this.actor.update({ img: value });
    await this.actor.update({ [`system.${writePath}`]: value });
    this._refreshBoundComponents();
    });
  }
  _syncTextToolbar(inspector, component) {
    if (!inspector) return;
    const target = this._textStyleTarget === "heading" ? "heading" : "content";
    const style = component?.[target + "Style"] ?? {};
    inspector.querySelectorAll("[data-text-style-target]").forEach(button => button.classList.toggle("active", button.dataset.textStyleTarget === target));
    const commands = inspector.querySelectorAll("[data-text-style-command]");
    for (const button of commands) {
      const command = button.dataset.textStyleCommand;
      let active = false;
      if (command === "bold") active = Number(style.fontWeight ?? (target === "heading" ? component?.headingFontWeight : component?.fontWeight) ?? 400) >= 600;
      else if (command === "italic") active = (style.fontStyle ?? component?.fontStyle) === "italic";
      else if (command === "underline") active = (style.textDecoration ?? "none") === "underline";
      else if (command.startsWith("align-")) active = (style.textAlign ?? "left") === command.slice(6);
      else if (command === "transform") active = (style.textTransform ?? "none") !== "none";
      button.setAttribute("aria-pressed", String(active));
      button.classList.toggle("is-active", active);
    }
    const size = inspector.querySelector("[data-text-style-size]");
    if (size) size.value = style.fontSize ?? (target === "heading" ? component?.headingFontSize : component?.fontSize) ?? this._currentLayout?.fontSize ?? 13;
    const color = inspector.querySelector("[data-text-style-color]");
    if (color) color.value = style.color ?? "#e7edf5";
    for (const field of inspector.querySelectorAll("[data-text-style-field]")) field.value = style[field.dataset.textStyleField] ?? (field.dataset.textStyleField === "lineHeight" ? 1.35 : 0);
    inspector.querySelector("[data-text-style-font-menu]")?.setAttribute("hidden", "");
  }

  _applyComponentTextStyles(node, component) {
    if (!node || !component) return;
    const apply = (element, style, fallback = {}) => {
      if (!element) return;
      const values = {
        "font-size": style.fontSize ?? fallback.fontSize,
        "font-family": style.fontFamily ?? fallback.fontFamily,
        color: style.color,
        "text-align": style.textAlign,
        "font-weight": style.fontWeight,
        "font-style": style.fontStyle,
        "text-decoration": style.textDecoration,
        "text-transform": style.textTransform,
        "letter-spacing": style.letterSpacing,
        "line-height": style.lineHeight
      };
      for (const [property, value] of Object.entries(values)) element.style.setProperty(property, value === undefined || value === null || value === "" ? "" : (property === "font-size" || property === "letter-spacing" ? value + "px" : String(value)));
    };
    const content = node.querySelector(".nexus-component-content");
    const contentStyle = this._normalizeTextStyle(component.contentStyle);
    apply(content, contentStyle, { fontSize: component.fontSize, fontFamily: component.fontFamily });
    content?.querySelectorAll(".nexus-asset-text,.nexus-asset-value,.nexus-resource-values,.nexus-resource-bar-values,.nexus-resource-ring-values,.nexus-sheet-element,.nexus-custom-card-value,.nexus-skill-table-heading").forEach(element => apply(element, contentStyle));
    apply(node.querySelector(".nexus-component-heading"), this._normalizeTextStyle(component.headingStyle), { fontSize: component.headingFontSize, fontFamily: component.headingFontFamily });
  }

  async _setComponentTextStyle(componentId, target, key, value) {
    if (!["content", "heading"].includes(target)) return;
    const allowed = ["fontSize","fontFamily","color","textAlign","fontWeight","fontStyle","textDecoration","textTransform","letterSpacing","lineHeight"];
    if (!allowed.includes(key)) return;
    const layouts = await this._readLayouts(), active = this._activeLayoutId(), layout = layouts[active];
    const component = layout?.components?.find(item => item.id === componentId);
    if (!component) return;
    let normalized = value;
    if (key === "fontSize") normalized = clamp(Number(value) || 13, 7, 48);
    if (key === "fontFamily" && !["Inter","Arial","Georgia","Verdana","monospace"].includes(value)) return;
    if (key === "color" && !/^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(String(value))) return;
    if (key === "textAlign" && !["left","center","right","justify"].includes(value)) return;
    if (key === "fontWeight" && !["400","500","600","700","800"].includes(String(value))) return;
    if (key === "fontStyle" && !["normal","italic"].includes(value)) return;
    if (key === "textDecoration" && !["none","underline"].includes(value)) return;
    if (key === "textTransform" && !["none","uppercase","lowercase","capitalize"].includes(value)) return;
    if (key === "letterSpacing") normalized = clamp(Number(value) || 0, -2, 12);
    if (key === "lineHeight") normalized = clamp(Number(value) || 1.35, 0.8, 2.4);
    this._captureHistory();
    component[target + "Style"] ??= {};
    component[target + "Style"][key] = normalized;
    this._currentLayout = layout;
    await this._writeLayouts(layouts, active);
    const node = this.element?.querySelector?.(".nexus-component[data-id=\"" + CSS.escape(componentId) + "\"]");
    this._applyComponentTextStyles(node, component);
    const inspector = this._nexusPanelWindows?.get("component")?.panel?.querySelector?.(".nexus-component-inspector") ?? this.element?.querySelector?.(".nexus-component-inspector");
    this._syncTextToolbar(inspector, component);
  }

  async _setProficiencyLevel(componentId, level) {
    const nextLevel = clamp(Math.round(Number(level) || 0), 0, 3);
    const layouts = await this._readLayouts(), active = this._activeLayoutId(), component = layouts[active]?.components?.find(item => item.id === componentId);
    if (!component || component.actionType !== "proficiency") return;
    if (component.actionPath) {
      const binding = resolveNexusBinding(this.actor, component.actionPath);
      if (binding.value !== undefined && binding.value !== null && !Number.isFinite(Number(binding.value))) { ui.notifications?.warn?.("A propriedade vinculada ao marcador precisa conter um número."); return; }
    }
    this._captureHistory();
    component.proficiencyLevel = nextLevel;
    await this._writeLayouts(layouts, active);
    if (component.actionPath) await this._updateSystemValue({ dataset: { systemPath: component.actionPath }, type: "number", value: String(nextLevel) });
    else {
      const card = this.element?.querySelector?.(".nexus-component[data-id=\"" + CSS.escape(componentId) + "\"]");
      card?.querySelectorAll("[data-proficiency-level]").forEach(button => { const active = Number(button.dataset.proficiencyLevel) === nextLevel; button.classList.toggle("is-active", active); button.setAttribute("aria-pressed", String(active)); });
    }
  }
  async _rollSkill(skillKey) {
    const result = getNexusSkillModifier(this.actor, skillKey);
    if (!result) return;
    const { skill, proficientLevel, modifier, baseModifier } = result;
    const formula = modifier < 0 ? "1d20 - " + Math.abs(modifier) : "1d20 + " + modifier;
    try {
      const roll = new Roll(formula);
      await roll.evaluate();
      await roll.toMessage({
        speaker: ChatMessage.getSpeaker({ actor: this.actor }),
        flavor: skill.name + " (" + skill.attribute + ") · " + (proficientLevel > 0 ? "Proficiente · MB +" + baseModifier : proficientLevel < 0 ? "Proficiência negativa · MB -" + baseModifier : "Sem proficiência") + " · Proficiência " + (proficientLevel > 0 ? "+" : "") + proficientLevel + " · Modificador " + (modifier >= 0 ? "+" : "") + modifier
      });
    } catch (error) {
      console.error("NEXUS | Falha ao rolar perícia", error);
      globalThis.ui?.notifications?.error?.("Não foi possível realizar o teste de " + skill.name + ".");
    }
  }

  async _setSkillProficientLevel(skillKey, rawLevel) {
    return serializeActorPropertyWrite(this.actor, async () => {
    if (!NEXUS_SKILLS.some(skill => skill.key === skillKey)) return;
    const proficientLevel = normalizeNexusProficientLevel(rawLevel);
    await this.actor.update({ ["system.skills." + skillKey + ".proficientLevel"]: proficientLevel }, { render: false });
    this._refreshBoundComponents();
    });
  }

  async _toggleTargetComponent(componentId, config = {}) {
    const layouts = await this._readLayouts();
    const active = this._activeLayoutId();
    const source = layouts[active]?.components?.find(item => item.id === componentId);
    const targetId = String(config.targetId ?? source?.actionTargetId ?? "");
    const target = layouts[active]?.components?.find(item => item.id === targetId);
    if (!source || (source.actionType !== "toggle-component" && !config.targetId) || !target || target.id === source.id) {
      globalThis.ui?.notifications?.warn?.("Configure um card de destino válido nas propriedades de interação.");
      return;
    }
    this._captureHistory();
    target.hidden = !target.hidden;
    await this._writeLayouts(layouts, active);
    await this.render({ force: true });
  }

  _runComponentAction(componentId, eventName = "click", context = {}) {
    const component = this._currentLayout?.components?.find(item => item.id === componentId);
    if (!component || this._mode !== "play") return;
    const depth = Number(context.depth) || 0;
    if (depth > 8) { ui.notifications?.warn?.("O limite de encadeamento de interações foi atingido."); return; }
    return executeTriggeredActions(component, eventName, action => this._executeComponentAction(componentId, action, { ...context, depth }), { actor: this.actor, ...context }).catch(error => { console.error("NEXUS | Falha ao executar interação", error); ui.notifications?.error?.("Falha ao executar a interação do componente."); return []; });
  }

  async _executeComponentAction(componentId, action, context = {}) {
    const config = action?.config ?? {};
    if (action?.type === "roll") return this._rollComponent(componentId, config);
    if (action?.type === "toggle") return this._toggleTargetComponent(componentId, config);
    if (action?.type === "update") {
      return serializeActorPropertyWrite(this.actor, async () => {
        const path = normalizeInteractionPropertyPath(config.path);
        if (!path) throw new Error("Propriedade de destino inválida.");
        const stored = foundry.utils.getProperty(this.actor.system, path);
        const resolved = stored ?? resolveNexusBinding(this.actor, path).value;
        const raw = String(config.value ?? "");
        let value;
        if (config.operation === "add" || config.operation === "subtract") {
          const current = Number(resolved ?? 0), delta = Number(raw);
          if (!Number.isFinite(current) || !Number.isFinite(delta)) throw new Error("A soma ou subtração exige valores numéricos válidos.");
          value = current + (config.operation === "subtract" ? -delta : delta);
        } else {
          value = raw.trim() !== "" && Number.isFinite(Number(raw)) ? Number(raw) : raw;
        }
        if (typeof value === "number" && !Number.isFinite(value)) throw new Error("Valor numérico inválido.");
        await this.actor.update({ [`system.${path}`]: value }, { render: false });
        this._refreshBoundComponents({ system: Object.fromEntries([[path, value]]) });
        return value;
      });
    }
    if (action?.type === "calculate") {
      const formula = String(config.formula ?? "").trim();
      if (!formula || formula.length > 500) throw new Error("Fórmula de cálculo inválida.");
      const roll = new Roll(expandNexusRollAliases(this.actor, expandNexusPropertyExpressions(formula, this.actor)), getNexusRollData(this.actor));
      await roll.evaluate();
      const target = config.targetPath ? normalizeInteractionPropertyPath(config.targetPath) : "";
      if (config.targetPath && !target) throw new Error("Propriedade de destino inválida.");
      if (target) {
        await this.actor.update({ [`system.${target}`]: roll.total }, { render: false });
        this._refreshBoundComponents({ system: Object.fromEntries([[target, roll.total]]) });
      }
      return roll.total;
    }
    if (action?.type === "open") {
      if (config.uuid) { const document = await fromUuid(String(config.uuid)); if (document?.sheet) return document.sheet.render(true); }
      if (config.targetId) {
        this._setSelection($(this.element), [String(config.targetId)]);
        this._openFloatingPanel?.("component");
      }
      return;
    }
    if (action?.type === "interact") {
      const targetId = String(config.targetId ?? "");
      if (targetId) return this._runComponentAction(targetId, String(config.event ?? "interact"), { depth: (context.depth ?? 0) + 1, sourceComponentId: componentId });
    }
    if (action?.type === "execute") {
      if (config.operation === "refresh-sheet") return this.render({ force: true });
      if (config.operation === "notify") { const message = String(config.message ?? "").slice(0, 300); if (message) ui.notifications?.info?.(message); }
    }
  }

  async _rollComponent(componentId, config = {}) {
    const layouts = await this._readLayouts();
    const active = this._activeLayoutId();
    const component = layouts[active]?.components?.find(item => item.id === componentId);
    if (!component || (component.actionType !== "roll" && config.mode !== "skill" && !config.formula && !String(component.dataPath ?? "").endsWith(".name"))) return;
    if (config.mode === "skill") return this._rollSkill(String(config.skillKey ?? "athletics"));

    let formula = String(config.formula ?? component.rollFormula ?? "").trim();
    const boundPath = String(component.dataPath ?? "").replace(/^actor\./, "").replace(/^system\./, "");
    if (!formula && boundPath.endsWith(".name")) {
      const sibling = resolveNexusBinding(this.actor, boundPath.slice(0, -5) + ".roll");
      formula = String(sibling.value ?? "").trim();
    }
    if (!formula) {
      globalThis.ui?.notifications?.warn?.("Configure uma fórmula de rolagem no componente ou na propriedade vinculada.");
      return;
    }
    if (formula.length > 500) {
      globalThis.ui?.notifications?.warn?.("A fórmula de rolagem excede o limite de 500 caracteres.");
      return;
    }
    try {
      formula = expandNexusRollAliases(this.actor, expandNexusPropertyExpressions(formula, this.actor));
      const roll = new Roll(formula, getNexusRollData(this.actor));
      await roll.evaluate();
      await roll.toMessage({
        speaker: ChatMessage.getSpeaker({ actor: this.actor }),
        flavor: component.customLabel || component.text || "Rolagem NEXUS"
      });
    } catch (error) {
      console.error("NEXUS | Falha na rolagem do componente", error);
      globalThis.ui?.notifications?.error?.("Não foi possível executar a rolagem. Verifique a fórmula configurada.");
    }
  }
  async _syncActorPortraitFromToken(componentId) {
    const component = (this._currentLayout?.components ?? []).find(item => item.id === componentId);
    if (!component || component.type !== "token") return;
    const raw = String(component.tokenImage ?? "").trim();
    const binding = raw.match(/^\{\{\s*([^{}]+?)\s*\}\}$/);
    const customImage = binding ? String(resolveNexusBinding(this.actor, binding[1]).value ?? "").trim() : raw;
    const candidates = [
      customImage,
      String(getPath(this.actor?.system ?? {}, "identity.token.img") ?? "").trim(),
      String(this.actor?.prototypeToken?.texture?.src ?? "").trim(),
      String(this.actor?.prototypeToken?.img ?? "").trim()
    ];
    const image = candidates.find(isUsableTokenSource);
    if (!image) {
      globalThis.ui?.notifications?.warn?.("Não foi encontrada uma imagem de token utilizável para copiar ao retrato do Actor.");
      return;
    }
    await this.actor.update({ img: image });
    const roots = [this.element, ...[...(this._nexusPanelWindows?.values?.() ?? [])].map(instance => instance?.element)].filter(Boolean);
    for (const root of roots) {
      root.querySelectorAll?.("[data-actor-portrait-preview]").forEach(node => { node.src = image; });
      root.querySelectorAll?.("[data-actor-portrait]").forEach(input => { input.value = image; });
    }
    this._refreshBoundComponents();
    globalThis.ui?.notifications?.info?.("Retrato do Actor atualizado com a imagem do token.");
  }

  async _adjustResource(path, delta) {
    const alias = resolveAliasPath(this.actor, path);
    const resource = alias.alias ? resolveNexusBinding(this.actor, path).value : getPath(this.actor.system, path);
    const max = alias.alias ? resolveNexusBinding(this.actor, `${path}.max`).value : resource?.max;
    const current = alias.alias ? resolveNexusBinding(this.actor, `${path}.value`).value : resource?.value;
    const value = Math.max(0, Math.min(Number(max ?? Infinity), Number(current ?? 0) + delta));
    if (alias.alias && !alias.path) {
      const customData = clone(getCustomAliasData(this.actor));
      foundry.utils.setProperty(customData, `${alias.alias.key}.value`, value);
      await this.actor.setFlag("nexus", "customData", customData);
      this._refreshBoundComponents();
      return true;
    }
    const target = alias.alias ? alias.path : path;
    return this.actor.update({ [`system.${target}.value`]: value });
  }
  async _readLayouts() {
    const saved = this.actor.getFlag("nexus", "layouts");
    let entries = [];

    // Compatibilidade: versões antigas podem ter salvo um único layout diretamente,
    // uma lista de layouts ou o formato atual indexado por ID.
    if (Array.isArray(saved)) {
      entries = saved.map((layout, index) => [String(layout?.id || (index === 0 ? "principal" : `layout-${index + 1}`)), layout]);
    } else if (saved && typeof saved === "object") {
      const isSingleLayout = (saved.components && typeof saved.components === "object") ||
        (saved.cards && typeof saved.cards === "object") || (saved.elements && typeof saved.elements === "object") ||
        Object.hasOwn(saved, "width") || Object.hasOwn(saved, "height");
      const collection = !isSingleLayout && saved.layouts && typeof saved.layouts === "object" ? saved.layouts : saved;
      entries = isSingleLayout
        ? [[String(saved.id || "principal"), saved]]
        : Object.entries(collection);
    }

    const layouts = {};
    for (const [rawId, rawLayout] of entries) {
      if (!rawLayout || typeof rawLayout !== "object" || Array.isArray(rawLayout)) continue;
      const id = String(rawId || rawLayout.id || "principal");
      const layout = clone(rawLayout);
      if (!Array.isArray(layout.components)) {
        const legacyComponents = layout.components && typeof layout.components === "object" ? Object.values(layout.components) :
          Array.isArray(layout.cards) ? layout.cards :
          (layout.cards && typeof layout.cards === "object") ? Object.values(layout.cards) :
          Array.isArray(layout.elements) ? layout.elements :
          (layout.elements && typeof layout.elements === "object") ? Object.values(layout.elements) : [];
        layout.components = legacyComponents.map((component, index) => {
          if (!component || typeof component !== "object") return null;
          const migrated = { ...component };
          migrated.id ??= `cmp-legacy-${index + 1}`;
          migrated.type ??= migrated.componentType ?? migrated.kind;
          return migrated;
        }).filter(Boolean);
      }
      if (!Array.isArray(layout.groups)) layout.groups = layout.groups && typeof layout.groups === "object" ? Object.values(layout.groups) : [];
      if (!Array.isArray(layout.links)) layout.links = layout.links && typeof layout.links === "object" ? Object.values(layout.links) : [];
      layout.id = id;
      layouts[id] = this._normalizeLayout(layout);
    }

    if (!Object.keys(layouts).length) layouts.principal = clone(DEFAULT_LAYOUT);
    if (!layouts.principal) layouts.principal = clone(DEFAULT_LAYOUT);
    layoutReadSnapshots.set(layouts, {
      layouts: clone(layouts),
      active: String(this.actor.getFlag("nexus", "activeLayout") ?? "principal")
    });
    return layouts;
  }

  async _writeLayouts(layouts, active, { render = true } = {}) {
    const queueKey = this.actor.uuid ?? this.actor;
    const previous = layoutWriteQueues.get(queueKey) ?? Promise.resolve();
    const operation = previous.catch(() => {}).then(async () => {
      const snapshot = layoutReadSnapshots.get(layouts);
      // Re-read inside the queue, after earlier writes have completed. A
      // three-way merge keeps unrelated edits made since this snapshot.
      const latest = await this._readLayouts();
      const merged = snapshot
        ? mergeLayoutSnapshots(snapshot.layouts, layouts, latest)
        : clone(layouts);
      const normalized = {};
      for (const [rawId, rawLayout] of Object.entries(merged ?? {})) {
        if (!rawLayout || typeof rawLayout !== "object") continue;
        const id = String(rawId || rawLayout.id || "principal");
        const layout = clone(rawLayout);
        layout.id = id;
        normalized[id] = this._normalizeLayout(layout);
      }
      if (!normalized.principal) normalized.principal = clone(DEFAULT_LAYOUT);

      const storedActive = String(this.actor.getFlag("nexus", "activeLayout") ?? "principal");
      const requestedActiveChanged = !!snapshot && String(active ?? snapshot.active) !== snapshot.active;
      const nextActive = requestedActiveChanged && active && normalized[active]
        ? active
        : (normalized[storedActive] ? storedActive : "principal");

      // Forced replacement ensures deleted layout keys are actually removed.
      await this.actor.update({
        "flags.nexus.layouts": _replace(normalized),
        "flags.nexus.activeLayout": nextActive
      }, { render });

      // Keep the caller snapshot and its layout object references aligned with
      // the merged result. Some editor flows retain the layout after this call;
      // a stale object can make later reactive refreshes read older configuration.
      const persistedLayouts = {};
      for (const [id, persistedLayout] of Object.entries(normalized)) {
        const existingLayout = layouts?.[id];
        if (existingLayout && typeof existingLayout === "object") {
          for (const key of Object.keys(existingLayout)) delete existingLayout[key];
          Object.assign(existingLayout, clone(persistedLayout));
          persistedLayouts[id] = existingLayout;
        } else {
          persistedLayouts[id] = clone(persistedLayout);
        }
      }
      for (const id of Object.keys(layouts ?? {})) {
        if (!Object.hasOwn(persistedLayouts, id)) delete layouts[id];
      }
      Object.assign(layouts, persistedLayouts);

      layoutReadSnapshots.set(layouts, { layouts: clone(layouts), active: nextActive });
      if (this._currentLayout && String(this._currentLayout.id ?? "") === nextActive) {
        this._currentLayout = clone(layouts[nextActive]);
      }
      return layouts;
    });
    layoutWriteQueues.set(queueKey, operation);
    try {
      return await operation;
    } finally {
      if (layoutWriteQueues.get(queueKey) === operation) layoutWriteQueues.delete(queueKey);
    }
  }

  _activeLayoutId() { return this.actor.getFlag("nexus", "activeLayout") ?? "principal"; }

  _findFreePosition(layout, width, height) {
    const grid = Math.max(5, Number(layout.gridSize) || 20);
    const gap = Math.max(4, Math.round(grid / 4));
    const maxX = Math.max(0, layout.width - width), maxY = Math.max(0, layout.height - height);
    const snap = value => layout.snapEnabled ? Math.round(value / grid) * grid : Math.round(value);
    const overlaps = (x, y) => layout.components.some(c =>
      x < c.x + c.w + gap && x + width + gap > c.x &&
      y < c.y + c.h + gap && y + height + gap > c.y
    );
    const center = { x: clamp(snap((layout.width - width) / 2), 0, maxX), y: clamp(snap((layout.height - height) / 2), 0, maxY) };
    if (!overlaps(center.x, center.y)) return center;

    // Busca em espiral a partir do centro; evita lançar novos cartões fora da área útil.
    const step = grid;
    const maxRadius = Math.ceil(Math.max(layout.width, layout.height) / step);
    for (let radius = 1; radius <= maxRadius; radius++) {
      const candidates = [];
      for (let dx = -radius; dx <= radius; dx++) {
        candidates.push({ x: center.x + dx * step, y: center.y - radius * step });
        candidates.push({ x: center.x + dx * step, y: center.y + radius * step });
      }
      for (let dy = -radius + 1; dy < radius; dy++) {
        candidates.push({ x: center.x - radius * step, y: center.y + dy * step });
        candidates.push({ x: center.x + radius * step, y: center.y + dy * step });
      }
      candidates.sort((a, b) => (a.x + width / 2 - layout.width / 2) ** 2 + (a.y + height / 2 - layout.height / 2) ** 2 - ((b.x + width / 2 - layout.width / 2) ** 2 + (b.y + height / 2 - layout.height / 2) ** 2));
      for (const candidate of candidates) {
        const x = clamp(candidate.x, 0, maxX), y = clamp(candidate.y, 0, maxY);
        if (!overlaps(x, y)) return { x, y };
      }
    }
    // Se não houver espaço livre, centraliza mesmo assim e deixa o usuário reorganizar.
    return center;
  }
  _captureLibraryViewport() {
    const instance = this._nexusPanelWindows?.get("library");
    const root = instance?.element;
    if (!root) return null;
    const selectors = [".window-content", ".application-content", ".nexus-library-main", ".nexus-library-assets", ".nexus-library-details"];
    const state = {};
    for (const selector of selectors) {
      const node = root.matches?.(selector) ? root : root.querySelector(selector);
      if (node) state[selector] = { top: node.scrollTop, left: node.scrollLeft };
    }
    return Object.keys(state).length ? state : null;
  }

  _restoreLibraryViewport(state = this._pendingLibraryViewport) {
    if (!state) return;
    const root = this._nexusPanelWindows?.get("library")?.element;
    if (!root) return;
    for (const [selector, position] of Object.entries(state)) {
      const node = root.matches?.(selector) ? root : root.querySelector(selector);
      if (!node) continue;
      node.scrollTop = position.top;
      node.scrollLeft = position.left;
    }
    this._pendingLibraryViewport = null;
  }

  async _addComponent(type, options = {}) {
    if (!COMPONENTS[type]) throw new Error(`Tipo de componente não registrado: ${String(type)}`);
    const batchContext = options.batchContext ?? null;
    if (!batchContext) this._pendingLibraryViewport = this._captureLibraryViewport();
    const layouts = batchContext?.layouts ?? await this._readLayouts();
    const requestedActive = batchContext?.active ?? this._activeLayoutId();
    const active = layouts[requestedActive] ? requestedActive : "principal";
    const layout = batchContext?.layout ?? this._normalizeLayout(clone(layouts[active] ?? DEFAULT_LAYOUT));
    const d = COMPONENTS[type];
    layout.components = Array.isArray(layout.components) ? layout.components : [];
    if (!batchContext) this._captureHistory();
    const verticalResource = type === "sheet-resource" && options.template?.sheetOrientation === "vertical";
    const baseW = clamp(Number(options.template?.w) || (verticalResource ? 100 : Number(d.w)) || 160, 80, Math.min(600, layout.width));
    const baseH = clamp(Number(options.template?.h) || (verticalResource ? 190 : Number(d.h)) || 90, 48, Math.min(500, layout.height));
    const requestedPosition = options.position && typeof options.position === "object" ? options.position : null;
    const snapStep = layout.snapEnabled ? Math.max(1, Number(layout.gridSize) || 10) : 1;
    const snapCoordinate = value => Math.round((Number.isFinite(Number(value)) ? Number(value) : 0) / snapStep) * snapStep;
    const pos = requestedPosition
      ? {
          x: clamp(snapCoordinate(requestedPosition.x), 0, Math.max(0, layout.width - baseW)),
          y: clamp(snapCoordinate(requestedPosition.y), 0, Math.max(0, layout.height - baseH))
        }
      : this._findFreePosition(layout, baseW, baseH);
    const id = `cmp-${foundry.utils.randomID(8)}`;
    const component = { id, type, ...pos, w: baseW, h: baseH, z: 0, stackOrder: Math.max(-1, ...layout.components.map(c => Number(c.stackOrder) || 0)) + 1 };
    if (type === "token") Object.assign(component, { dataPath: options.template?.dataPath ?? "identity.token.img", tokenFrameMode: "solid", tokenFrameSource: "", tokenFrameColor: "#78b7e8", tokenFrameWidth: 3, tokenShape: "circle", tokenOverlay: "", tokenBackgroundColor: "#202e3e" });
    if (type === "resource-meter") { component.binding = ""; component.format = ["bar", "ring", "classic"].includes(options.format) ? options.format : "bar"; component.resourceLabel = "Medidor"; }
    if (type === "sheet-resource") {
      const resourceCode = String(options.template?.sheetCode ?? "PV").toUpperCase();
      component.sheetColor = options.template?.sheetColor ?? (resourceCode === "PM" ? "#3979d8" : resourceCode === "PE" ? "#39a86b" : "#d94b4b");
      component.currentPath = options.template?.currentPath ?? (resourceCode === "REC" ? "" : "resources.pv.value");
      component.maxPath = options.template?.maxPath ?? (resourceCode === "REC" ? "" : "resources.pv.max");
      component.dataPath = options.template?.dataPath ?? component.currentPath.replace(/\.value$/, "");
      component.sheetVariant = "resource";
      component.sheetCode = options.template?.sheetCode ?? "PV";
      component.sheetContent1 = options.template?.sheetContent1 ?? component.sheetCode;
      component.sheetContent2 = options.template?.sheetContent2 ?? ({PV:"❤️",PM:"💧",PE:"⚡"})[String(component.sheetCode).toUpperCase()] ?? "❤️";
      component.text = options.template?.text ?? "Pontos de Vida";
      component.sheetHint = "Valor atual / valor máximo";
    } else if (type.startsWith("sheet-")) {
      component.dataPath = options.template?.dataPath ?? (type === "sheet-name" ? "name" : (d.path ?? ""));
      component.sheetVariant = d.variant;
      component.sheetCode = ({ "sheet-derived": "DEF", "sheet-attribute": "FOR", "sheet-skill": "FOR", "sheet-action-attack": "ATAQUES", "sheet-action-general": "AÇÕES", "sheet-action-reaction": "REAÇÕES" })[type] ?? "";
      component.text = ({ "sheet-name": "Nome do personagem", "sheet-lineage": "Linhagem", "sheet-physiognomy": "Fisionomia", "sheet-legacy": "Legado", "sheet-section": "Nova seção", "sheet-skill": "Nova perícia", "sheet-skill-group": "Perícias" })[type] ?? (type === "sheet-level" ? "" : d.label);
      component.sheetHint = "";
    }
    if (type === "sheet-attribute") {
      const selectedAttribute = NEXUS_ATTRIBUTES.find(attribute => attribute.key === options.template?.attributePreset) ?? NEXUS_ATTRIBUTES[0];
      component.attributePreset = options.template?.attributePreset ?? selectedAttribute.key;
      component.dataPath = options.template?.dataPath ?? ("attributes." + selectedAttribute.key);
      component.text = options.template?.text ?? selectedAttribute.name;
      component.sheetCode = selectedAttribute.code;
    }
    if (type === "text-field") component.localValue = "";
    if (type.startsWith("asset-")) {
      component.dataPath = "";
      if (["asset-field", "asset-notes", "text-field"].includes(type)) component.localValue = "";
      if (type === "asset-text") component.text = "Novo texto";
      if (type === "asset-field") component.placeholder = "Digite aqui…";
      if (type === "asset-meter") component.format = "bar";
      if (type === "asset-table") { component.rows = 3; component.columns = 3; }
      if (type === "asset-notes") component.placeholder = "Escreva suas anotações…";
    }
    const templateKeys = ["customLabel","binding","customBinding","dataPath","text","localValue","placeholder","rows","columns","cells","resourceLabel","backgroundColor","borderColor","borderRadius","opacity","sheetVariant","sheetCode","sheetHint","currentPath","maxPath","sheetLabel","sheetIcon","sheetContent1","sheetContent2","sheetColor","sheetTrackColor","sheetOrientation","previewCurrent","previewMax","attributePreset","tokenImage","headingFontSize","headingFontFamily","fontSize","fontFamily","textAlign","fontWeight","fontStyle","textTransform","letterSpacing","lineHeight","labelPosition","showLabel","contentStyle","headingStyle","actionType","rollFormula","actionPath","proficiencyLevel","proficiencyLabels","imageFit","imagePosition","imageOpacity","tokenFrameMode","tokenFrameSource","tokenFrameColor","tokenFrameWidth","tokenShape","tokenOverlay","tokenBackgroundColor","layerIcon","layerImage","universalCard"];
    for (const key of templateKeys) if (Object.hasOwn(options.template ?? {}, key)) component[key] = clone(options.template[key]);
    layout.components.push(component);
    layouts[active] = layout;
    if (batchContext) {
      batchContext.ids.push(id);
      return id;
    }
    this._selectedIds = new Set([id]); this._selectedGroupId = null;
    await this._writeLayouts(layouts, active);
    this._currentLayout = layout;
    await this.render({ force: true });
    return id;
  }

  async _addComponentsBatch(entries = []) {
    if (!Array.isArray(entries) || !entries.length) return { ids: [], failures: [] };
    if (entries.length > 20) throw new Error("O limite é de 20 componentes por inserção em lote.");
    this._pendingLibraryViewport = this._captureLibraryViewport();
    const layouts = await this._readLayouts();
    const requestedActive = this._activeLayoutId();
    const active = layouts[requestedActive] ? requestedActive : "principal";
    const layout = this._normalizeLayout(clone(layouts[active] ?? DEFAULT_LAYOUT));
    layout.components = Array.isArray(layout.components) ? layout.components : [];
    this._captureHistory();
    const batchContext = { layouts, active, layout, ids: [] };
    const failures = [];
    for (const entry of entries) {
      try {
        await this._addComponent(entry.type, { ...(entry.options ?? {}), batchContext });
      } catch (error) {
        failures.push({ type: entry.type, message: String(error?.message ?? error) });
      }
    }
    if (!batchContext.ids.length) return { ids: [], failures };
    layouts[active] = layout;
    this._selectedIds = new Set(batchContext.ids);
    this._selectedGroupId = null;
    await this._writeLayouts(layouts, active);
    this._currentLayout = layout;
    await this.render({ force: true });
    return { ids: batchContext.ids, failures };
  }

  async _saveLibraryDefinitionFromTemplate(type, template = {}, label = "") {
    if (!COMPONENTS[type]) throw new Error(`Tipo de componente não registrado: ${String(type)}`);
    const settings = clone(template);
    for (const key of ["id", "definition", "x", "y", "z", "stackOrder"]) delete settings[key];
    const cleanLabel = String(label || settings.customLabel || settings.sheetContent1 || settings.text || COMPONENTS[type].label || "Componente").trim().slice(0, 48);
    const saved = clone(readNexusLibraryCollection(game.user, "components").entries);
    const definition = createLibraryDefinition({
      id: foundry.utils.randomID(10), version: 1, label: cleanLabel, type, settings,
      metadata: { createdAt: new Date().toISOString(), source: "library-configurator" }
    });
    saved.push(definition);
    const next = saved.slice(-200);
    await writeNexusLibraryCollection(game.user, "components", next);
    this._libraryAssetScope = "personal";
    this._libraryRenderPersonalItems?.();
    this._libraryApplyFilter?.();
    ui.notifications?.info?.(`"${cleanLabel}" foi salvo como modelo reutilizável.`);
    return definition;
  }

  async _saveSelectedLibraryComponent() {
    const ids = [...(this._selectedIds ?? [])];
    if (ids.length !== 1) {
      ui.notifications?.info?.("Selecione exatamente um componente no Canvas para salvá-lo.");
      return false;
    }
    const layouts = await this._readLayouts(), layout = layouts[this._activeLayoutId()];
    const component = layout?.components?.find(item => item.id === ids[0]);
    if (!component || !COMPONENTS[component.type]) return false;
    const label = String(component.customLabel || COMPONENTS[component.type].label || "Componente").trim().slice(0, 48);
    // Preserve every serializable setting, including fields added by future component types.
    const settings = clone(component);
    for (const key of ["id", "definition", "x", "y", "z", "stackOrder"]) delete settings[key];
    const saved = readNexusLibraryCollection(game.user, "components").entries;
    const definition = createLibraryDefinition({
      id: foundry.utils.randomID(10), version: 1, label, type: component.type, settings,
      metadata: { createdAt: new Date().toISOString(), source: "actor-component" }
    });
    const next = [...saved, definition];
    await writeNexusLibraryCollection(game.user, "components", next.slice(-200));
    ui.notifications?.info?.(`“${label}” foi salvo em Meus Componentes.`);
    this._libraryAssetScope = "personal";
    this._libraryRenderPersonalItems?.();
    this._libraryApplyFilter?.();
    this.render({ force: true });
    return true;
  }

  async _addSavedLibraryComponent(id, overrides = {}, position = null) {
    const saved = readNexusLibraryCollection(game.user, "components").entries;
    const item = saved.find(entry => entry.id === id);
    if (!item || !COMPONENTS[item.type]) return false;
    const layouts = await this._readLayouts(), active = this._activeLayoutId(), layout = layouts[active];
    if (!layout) return false;
    const componentId = await this._addComponent(item.type, { format: item.settings?.format, template: item.settings, position });
    if (!componentId) return false;
    const currentLayouts = await this._readLayouts(), currentLayout = currentLayouts[active];
    const component = currentLayout?.components?.find(entry => entry.id === componentId);
    if (!component) return false;
    const definition = item.kind === "component" ? item : createLibraryDefinition({
      id: item.id, type: item.type, label: item.label, version: item.version ?? 1, settings: item.settings ?? {}
    });
    const instance = createLibraryComponentInstance(definition, {
      id: componentId,
      position: { x: component.x, y: component.y },
      overrides
    });
    for (const [key, value] of Object.entries(instance)) {
      if (["id", "x", "y", "type"].includes(key)) continue;
      component[key] = clone(value);
    }
    await this._writeLayouts(currentLayouts, active);
    this._currentLayout = currentLayout;
    await this.render({ force: true });
    return componentId;
  }

  async _deleteSavedLibraryComponent(id) {
    if (!id) return;
    const saved = readNexusLibraryCollection(game.user, "components").entries;
    const next = saved.filter(item => item.id !== id);
    if (next.length === saved.length) return;
    await writeNexusLibraryCollection(game.user, "components", next);
    this._libraryRenderPersonalItems?.();
    this._libraryApplyFilter?.();
    this.render({ force: true });
  }

  async _addComposition(key) {
    const composition = NEXUS_LIBRARY_CATALOG.compositions?.find(item => item.id === key);
    if (!composition) return;
    const layouts = await this._readLayouts(), active = this._activeLayoutId(), layout = layouts[active] ?? clone(DEFAULT_LAYOUT);
    const items = composition.components.map(item => ({ ...item, definition: COMPONENTS[item.type] })).filter(item => item.definition);
    if (!items.length) return;
    this._captureHistory();
    const totalWidth = Math.max(...items.map(item => (item.x ?? 0) + (item.w ?? item.definition.w)));
    const totalHeight = Math.max(...items.map(item => (item.y ?? 0) + (item.h ?? item.definition.h)));
    const origin = this._findFreePosition(layout, Math.min(totalWidth, layout.width), Math.min(totalHeight, layout.height));
    const ids = [];
    for (const item of items) {
      const definition = item.definition;
      const width = clamp(Number(item.w) || definition.w, 80, Math.min(600, layout.width));
      const height = clamp(Number(item.h) || definition.h, 48, Math.min(500, layout.height));
      const id = `cmp-${foundry.utils.randomID(8)}`;
      const component = {
        id, type: item.type, x: clamp(origin.x + (item.x ?? 0), 0, layout.width - width),
        y: clamp(origin.y + (item.y ?? 0), 0, layout.height - height),
        w: width, h: height, z: 0,
        stackOrder: Math.max(-1, ...layout.components.map(existing => Number(existing.stackOrder) || 0)) + 1,
        ...(item.type === "asset-text" ? { text: item.text ?? definition.label } : {}),
        ...(item.type === "asset-notes" ? { placeholder: "Escreva suas anotações…" } : {}),
        ...(item.type === "asset-meter" ? { format: "bar", dataPath: "" } : {})
      };
      layout.components.push(component); ids.push(id);
    }
    if (ids.length > 1) {
      layout.groups ??= [];
      const members = layout.components.filter(component => ids.includes(component.id));
      const left = Math.min(...members.map(component => component.x));
      const top = Math.min(...members.map(component => component.y));
      const right = Math.max(...members.map(component => component.x + component.w));
      const bottom = Math.max(...members.map(component => component.y + component.h));
      layout.groups.push({ id: `grp-${foundry.utils.randomID(8)}`, name: composition.label, componentIds: ids, x: left, y: top, w: right-left, h: bottom-top, z: 0 });
    }
    layouts[active] = layout;
    this._selectedIds = new Set(ids); this._selectedGroupId = null;
    await this._writeLayouts(layouts, active); this.render({ force: true });
  }


  async _deleteComponents(ids) {
    const requested = new Set((ids ?? []).filter(Boolean)); if (!requested.size) return;
    const layouts = await this._readLayouts(), active = this._activeLayoutId(), layout = layouts[active]; if (!layout) return;
    const valid = new Set(layout.components.filter(component => requested.has(component.id)).map(component => component.id));
    if (!valid.size) return;
    if (valid.size > 1) {
      const confirmed = await foundry.applications.api.DialogV2.confirm({
        window: { title: "Excluir componentes" },
        content: `<p>Excluir os ${valid.size} componentes selecionados? Você poderá desfazer a ação com Ctrl+Z.</p>`,
        yes: { label: "Excluir" }, no: { label: "Cancelar" }, rejectClose: false
      });
      if (!confirmed) return;
    }
    this._captureHistory();
    const previousHierarchy = buildGroupHierarchy(layout.groups ?? [], layout.components ?? []);
    layout.components = layout.components.filter(component => !valid.has(component.id));
    const remainingGroups = (layout.groups ?? []).map(group => {
      const copy = {
        ...group,
        componentIds: (group.componentIds ?? []).filter(id => !valid.has(id))
      };
      const descendants = previousHierarchy.descendants.get(String(group.id)) ?? [];
      if (descendants.some(id => valid.has(String(id)))) delete copy.manualBounds;
      return copy;
    });
    // Keep one-member groups and containers that still own nested groups.
    layout.groups = pruneEmptyGroups(remainingGroups, layout.components);
    layout.links = (layout.links ?? []).map(link => ({ ...link, members: (link.members ?? []).filter(id => !valid.has(id)) })).filter(link => link.members.length >= 2);
    await this._writeLayouts(layouts, active);
    this._selectedIds = new Set(); this._selectedGroupId = null; this._componentEditorTargetId = null;
    this.render({ force: true });
  }
  async _duplicateComponents(ids) {
    const valid = new Set((ids ?? []).filter(Boolean)); if (!valid.size) return;
    const layouts = await this._readLayouts(), active = this._activeLayoutId(), layout = layouts[active]; if (!layout) return;
    this._captureHistory();
    const sources = layout.components.filter(c => valid.has(c.id));
    layout.groups ??= [];
    const sourceGroups = getGroupsFullyContainedInSelection(
      layout.groups ?? [],
      layout.components,
      sources.map(source => source.id)
    );
    const sourceBounds = getGroupCompositionBounds(sourceGroups, sources);
    const copyOffset = getGroupCopyOffset(sourceBounds, { width:layout.width, height:layout.height }, layout.gridSize || 20);
    const idMap = new Map(sources.map(source => [source.id, `cmp-${foundry.utils.randomID(8)}`]));
    const copies = sources.map((source, index) => ({
      ...clone(source),
      id: idMap.get(source.id),
      x: source.x + copyOffset.x,
      y: source.y + copyOffset.y,
      z: Number(source.z) || 0,
      stackOrder: Math.max(-1, ...layout.components.map(c => Number(c.stackOrder) || 0)) + 1 + index
    }));
    const groupIdMap = new Map(sourceGroups.map(group => [
      String(group.id),
      `grp-${foundry.utils.randomID(8)}`
    ]));
    const duplicatedGroups = sourceGroups.map(group => ({
      ...translateGroupGeometry(clone(group), copyOffset.x, copyOffset.y),
      id: groupIdMap.get(String(group.id)),
      parentGroupId: groupIdMap.get(String(group.parentGroupId ?? "")) ?? "",
      name: `${group.name ?? "Grupo"} (cópia)`,
      componentIds: (group.componentIds ?? [])
        .filter(id => idMap.has(String(id)))
        .map(id => idMap.get(String(id)))
    }));
    layout.components.push(...copies); layout.groups.push(...duplicatedGroups);
    const duplicatedGroupIds = new Set(duplicatedGroups.map(group => String(group.id)));
    const duplicatedRootIds = duplicatedGroups
      .filter(group => !duplicatedGroupIds.has(String(group.parentGroupId ?? "")))
      .map(group => String(group.id));
    await this._writeLayouts(layouts, active);
    this._selectedIds = new Set(copies.map(component => component.id));
    this._setGroupSelection(duplicatedRootIds);
    this.render({ force: true });
  }
  async _newLayout() {
    const layouts = await this._readLayouts();
    this._captureHistory();
    const id = `layout-${foundry.utils.randomID(5)}`;
    layouts[id] = { ...clone(DEFAULT_LAYOUT), id, name: `Layout ${Object.keys(layouts).length + 1}`, tabMode: "icon", tabValue: "fa-solid fa-star", tabIcon: "fa-solid fa-star", components: [] };
    await this._writeLayouts(layouts, id);
    this._selectedIds = new Set();
    this._selectedGroupId = null;
    this.render({ force: true });
  }
  async _switchLayout(id) {
    if (!id) return;
    const layouts = await this._readLayouts();
    if (layouts[id]) {
      await this.actor.setFlag("nexus", "activeLayout", id);
      this._selectedIds = new Set();
      this._selectedGroupId = null;
      this.render({ force: true });
    }
  }
  async _updateLayoutName(name) {
    const clean = String(name ?? "").trim().slice(0, 32); if (!clean) return;
    const layouts = await this._readLayouts(), active = this._activeLayoutId();
    if (!layouts[active]) return;
    layouts[active].name = clean;
    if ((layouts[active].tabMode ?? "text") === "text") layouts[active].tabValue = clean;
    await this._writeLayouts(layouts, active); this._currentLayout = layouts[active];
    const tab = document.querySelector(`[data-nexus-floating-for="${this.id}"] .nexus-floating-tabs .nexus-layout-tab[data-layout-id="${CSS.escape(active)}"]`) ?? this.element?.querySelector(`.nexus-layout-tabs .nexus-layout-tab[data-layout-id="${CSS.escape(active)}"]`);
    if (tab) {
      const label = tab.querySelector(".nexus-layout-tab-label");
      if (label) label.textContent = clean;
      tab.title = clean; tab.setAttribute("aria-label", clean);
    }
  }
  async _editLayoutTab(id) {
    this._layoutEditDialogOpenId ??= null;
    if (this._layoutEditDialogOpenId === id) {
      const windows = ui.windows instanceof Map ? [...ui.windows.values()] : Object.values(ui.windows ?? {});
      const dialog = windows.find(app => app?.options?.classes?.includes("nexus-layout-dialog") || app?.element?.classList?.contains("nexus-layout-dialog"));
      dialog?.close?.();
      this._layoutEditDialogOpenId = null;
      return;
    }
    if (this._layoutEditDialogOpenId) {
      const windows = ui.windows instanceof Map ? [...ui.windows.values()] : Object.values(ui.windows ?? {});
      windows.find(app => app?.options?.classes?.includes("nexus-layout-dialog") || app?.element?.classList?.contains("nexus-layout-dialog"))?.close?.();
      this._layoutEditDialogOpenId = null;
    }
    const layouts = await this._readLayouts(), layout = layouts[id];
    if (!layout) return;
    this._layoutEditDialogOpenId = id;
    const presentation = this._layoutTabPresentation(layout);
    const current = presentation.tabMode === "icon" ? presentation.tabIcon : presentation.tabMode === "image" ? presentation.tabImage : presentation.tabValue;
    const escape = value => String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
    const content = `<div class="nexus-layout-edit-form">
      <label>Nome do layout<input name="name" type="text" maxlength="32" value="${escape(layout.name)}"></label>
      <label>Ícone, texto ou imagem da aba<input name="tabValue" type="text" maxlength="2048" value="${escape(current)}" placeholder="Vazio = estrela padrão"></label>
      <p>O conteúdo é reconhecido automaticamente: texto, classe Font Awesome ou caminho/URL de imagem. Ao deixar vazio, será usada uma estrela.</p>
    </div>`;
    let result;
    try {
      result = await foundry.applications.api.DialogV2.input({
        window: { title: "Propriedades do layout" },
        classes: ["nexus", "nexus-panel-window", "nexus-layout-dialog"],
        position: { width: 340, height: 420 },
        content,
        ok: { label: "Salvar" },
        buttons: id !== "principal" ? [{
          action: "delete-layout",
          label: "Excluir layout",
          class: "nexus-layout-delete-button",
          callback: () => ({ action: "delete-layout" })
        }] : [],
        rejectClose: false,
        render: (_event, dialog) => {
          dialog.bringToFront?.();
          dialog.element?.querySelector?.('input[name="name"]')?.focus?.();
        }
      });
    } finally {
      this._layoutEditDialogOpenId = null;
    }
    if (result?.action === "delete-layout") {
      await this._removeLayout(id);
      return;
    }
    if (!result) return;
    const name = String(result.name ?? layout.name).trim().slice(0,32) || layout.name;
    const tabValue = String(result.tabValue ?? "").trim().slice(0,2048);
    const next = { ...layout, name, tabValue, tabMode: "auto", tabIcon: "fa-solid fa-star", tabImage: "" };
    const auto = this._layoutTabPresentation(next);
    Object.assign(layout, next, auto);
    this._captureHistory();
    await this._writeLayouts(layouts, this._activeLayoutId());
    this._currentLayout = layouts[this._activeLayoutId()];
    this.render({ force: true });
  }


  async _removeLayout(layoutId = this._activeLayoutId()) {
    const targetId = String(layoutId ?? "");
    if (!targetId || targetId === "principal") return false;
    this._layoutDeletionInProgress ??= new Set();
    if (this._layoutDeletionInProgress.has(targetId)) return false;
    this._layoutDeletionInProgress.add(targetId);

    try {
      const layouts = await this._readLayouts();
      const target = layouts[targetId];
      if (!target) return false;

      const confirmed = await foundry.applications.api.DialogV2.confirm({
        window: { title: "Excluir layout" },
        content: `<p>Excluir <strong>${Handlebars.escapeExpression(String(target.name ?? targetId))}</strong> e todos os componentes desta aba?</p><p>Esta ação não pode ser desfeita.</p>`,
        yes: { label: "Excluir layout", default: true },
        no: { label: "Cancelar" },
        rejectClose: false
      });
      if (!confirmed) return false;

      const currentActive = this._activeLayoutId();
      delete layouts[targetId];
      if (!layouts.principal) layouts.principal = clone(DEFAULT_LAYOUT);
      const nextActive = currentActive === targetId || !layouts[currentActive] ? "principal" : currentActive;
      this._captureHistory();

      // _writeLayouts uses Foundry's forced-replacement operator, so the
      // persisted object contains exactly the remaining layouts.
      await this._writeLayouts(layouts, nextActive);

      const persistedLayouts = this.actor.getFlag("nexus", "layouts") ?? {};
      if (Object.hasOwn(persistedLayouts, targetId)) {
        throw new Error(`A chave ${targetId} reapareceu após a gravação dos layouts restantes.`);
      }
      if (this._activeLayoutId() !== nextActive) {
        throw new Error(`O Foundry não confirmou a ativação do layout ${nextActive} após a exclusão.`);
      }

      const verifiedLayouts = await this._readLayouts();
      if (Object.hasOwn(verifiedLayouts, targetId)) {
        throw new Error(`O layout ${targetId} ainda existe após a persistência.`);
      }

      this._selectedIds = new Set();
      this._selectedGroupId = null;
      this._componentEditorTargetId = null;
      this._currentLayout = clone(layouts[nextActive]);
      await this.render({ force: true });
      return true;
    } catch (error) {
      console.error("NEXUS | Falha ao excluir layout", error);
      ui.notifications?.error?.("Não foi possível excluir o layout. Consulte o console para detalhes.");
      return false;
    } finally {
      this._layoutDeletionInProgress.delete(targetId);
    }
  }

  async _applyThemePreset(themeId) {
    if (!Object.hasOwn(DESIGN_THEME_CHOICES, themeId) || !THEME_PALETTES[themeId]) return false;
    return this._updateLayoutSetting({
      dataset: { layoutSetting: "theme" },
      value: themeId,
      closest: () => null
    });
  }

  async _updateLayoutSetting(input) {
    const key = input.dataset.layoutSetting;
    if (key === "theme" && String(input.value ?? "").startsWith("library:")) {
      const profileId = String(input.value).slice("library:".length);
      const library = game.nexus?.design?.library;
      if (!profileId || typeof library?.apply !== "function") {
        ui.notifications?.warn?.("Os perfis de aparência da Biblioteca não estão disponíveis.");
        return false;
      }
      try {
        await library.apply(profileId, "user");
        return true;
      } catch (error) {
        console.error("NEXUS | Falha ao aplicar perfil da Biblioteca.", error);
        ui.notifications?.error?.("Não foi possível aplicar esta aparência.");
        return false;
      }
    }
    const layouts = await this._readLayouts(), active = this._activeLayoutId(), layout = layouts[active]; if (!layout) return;
    this._captureHistory();
    if (key === "width" || key === "height") {
      layout.width = 800;
      layout.height = 800;
      return;
    } else if (key === "gridSize") layout.gridSize = clamp(Number(input.value) || 20, 5, 100);
    else if (["canvasColor", "cardColor", "accentColor", "highlightColor", "buttonColor", "scrollColor", "windowHeaderColor", "windowContentColor", "menuColor", "placeholderColor", "fontFamily"].includes(key)) layout[key] = input.value;
    else if (key === "theme") {
      delete layout.customThemeId;
      layout.theme = input.value;
      Object.assign(layout, clone(THEME_PALETTES[layout.theme] ?? THEME_PALETTES["nexus-dark"]));
      layout.fontFamily = THEME_TOKENS[layout.theme]?.fontFamily ?? "Inter";
    } else layout[key] = input.checked;
    await this._writeLayouts(layouts, active);
    this._currentLayout = layout;
    const panelRoots = [...(this._nexusPanelWindows?.values?.() ?? [])].map(instance => instance?.element).filter(Boolean);
    const themeRoots = [this.element, ...panelRoots].filter(Boolean);
    if (key === "theme") {
      const synchronizedSettings = ["theme","canvasColor","cardColor","accentColor","highlightColor","buttonColor","scrollColor","windowHeaderColor","windowContentColor","menuColor","placeholderColor","fontFamily"];
      for (const root of themeRoots) {
        for (const settingKey of synchronizedSettings) {
          root.querySelectorAll?.(`[data-layout-setting="${settingKey}"]`).forEach(field => { field.value = settingKey === "theme" ? layout.theme : layout[settingKey]; });
        }
        root.querySelectorAll?.("[data-library-theme]").forEach(card => {
          const selected = card.dataset.libraryTheme === layout.theme;
          card.classList.toggle("is-selected", selected);
          card.setAttribute("aria-pressed", String(selected));
        });
      }
    }
    this._syncScopedThemeSurfaces(layout);
    // The sheet window is intentionally wider than the 800px default Canvas.
    // Canvas dimensions remain independent and are handled by its own viewport.
    const canvas = this.element?.querySelector(".nexus-canvas");
    if (canvas) {
      canvas.dataset.layoutWidth = String(layout.width); canvas.dataset.layoutHeight = String(layout.height);
      canvas.dataset.gridSize = String(layout.gridSize);
      canvas.dataset.grid = String(layout.gridEnabled);
      canvas.dataset.snap = String(layout.snapEnabled);
      canvas.dataset.guides = String(layout.guidesEnabled);
      canvas.style.width = `${layout.width}px`; canvas.style.height = `${layout.height}px`;
      canvas.style.setProperty("--nexus-grid-size", `${layout.gridSize}px`);
      this._fitNexusCanvas?.();
    }
  }
  _syncScopedThemeSurfaces(layout = this._currentLayout ?? DEFAULT_LAYOUT) {
    const sheetRoot = this.element?.querySelector?.(".nexus-sheet");
    const appWindow = sheetRoot?.closest?.(".application, .window-app, .app")
      ?? this.element?.closest?.(".application, .window-app, .app")
      ?? this.element;
    if (appWindow) applyScopedTheme(appWindow, layout, { base: false, windowTokens: true });
    if (this.element) applyScopedTheme(this.element, layout);
    if (sheetRoot) applyScopedTheme(sheetRoot, layout);
    for (const instance of this._nexusPanelWindows?.values?.() ?? []) {
      if (instance?.element?.isConnected) applyScopedTheme(instance.element, layout, { colors: true, windowTokens: true });
    }
    const portal = document.querySelector(`[data-nexus-floating-for="${CSS.escape(String(this.id))}"]`);
    if (portal) applyScopedTheme(portal, layout);
  }

  async _createComponentLink(componentIds = []) {
    const ids = [...new Set(componentIds)].filter(Boolean);
    if (ids.length < 2) return false;
    const layouts = await this._readLayouts();
    const active = this._activeLayoutId();
    const layout = layouts[active];
    if (!layout) return false;
    const validIds = new Set((layout.components ?? []).map(component => component.id));
    const members = ids.filter(id => validIds.has(id));
    if (members.length < 2) return false;
    layout.links ??= [];
    const selectedComponents = layout.components.filter(component => members.includes(component.id));
    const candidatePaths = [...new Set(selectedComponents.map(component => String(component.dataPath || COMPONENTS[component.type]?.path || "").trim()).filter(Boolean))];
    const link = {
      id: `lnk-${foundry.utils.randomID(8)}`,
      name: `Vínculo ${layout.links.length + 1}`,
      type: "data",
      sourcePath: candidatePaths.length === 1 ? candidatePaths[0] : "",
      members
    };
    this._captureHistory();
    layout.links.push(link);
    await this._writeLayouts(layouts, active);
    this._currentLayout = layouts[active];
    ui.notifications?.info?.("Vínculo criado. Os componentes continuam independentes; a relação está registrada para configuração funcional.");
    this.render({ force: true });
    return true;
  }

  async _groupSelection(html, selection = {}) {
    // A seleção é capturada quando o menu contextual é aberto. Isso evita
    // depender de um estado mutável que outro listener possa alterar antes do clique.
    const selectedIds = new Set([...(selection.componentIds ?? this._selectedIds ?? [])].map(String));
    const explicitlySelectedGroupIds = new Set([
      ...(selection.groupIds ?? this._selectedGroupIds ?? []),
      ...(selection.groupId ?? this._selectedGroupId ? [selection.groupId ?? this._selectedGroupId] : [])
    ].filter(Boolean).map(String));
    const layouts = await this._readLayouts();
    const active = this._activeLayoutId();
    const layout = layouts[active];
    if (!layout) {
      ui.notifications?.error?.("Não foi possível localizar o layout ativo para criar o grupo.");
      return false;
    }

    layout.groups ??= [];
    const componentById = new Map((layout.components ?? []).map(component => [String(component.id), component]));
    const validSelectedIds = new Set([...selectedIds].filter(id => componentById.has(id)));
    const hierarchy = buildGroupHierarchy(layout.groups, layout.components ?? []);
    const structuralSelection = resolveStructuralSelection(
      layout.groups,
      layout.components ?? [],
      [...validSelectedIds],
      [...explicitlySelectedGroupIds]
    );
    const selectedGroups = structuralSelection.groupIds
      .map(id => hierarchy.groupById.get(String(id)))
      .filter(Boolean);
    const coveredComponents = new Set(structuralSelection.coveredComponentIds);
    const directIds = structuralSelection.componentIds;
    // Explicitly selected groups are valid children even when the selection
    // contains no standalone components outside those groups.
    const childCount = selectedGroups.length + directIds.length;
    if (childCount < 2) {
      ui.notifications?.warn?.("Selecione pelo menos dois elementos independentes ou dois grupos completos. Um grupo inteiro não precisa ser agrupado novamente sozinho.");
      return false;
    }

    const parentCandidates = [
      ...selectedGroups.map(group => hierarchy.parentById.get(String(group.id)) ?? ""),
      ...directIds.map(id => hierarchy.componentOwner.get(String(id)) ?? "")
    ];
    const commonParent = parentCandidates.length && parentCandidates.every(id => id === parentCandidates[0]) ? parentCandidates[0] : "";
    const compositionIds = new Set([...coveredComponents, ...directIds]);
    const canvasRoot = html?.[0] ?? html ?? this.element;
    const canvasElement = canvasRoot?.querySelector?.(".nexus-canvas")
      ?? this.element?.querySelector?.(".nexus-canvas");
    const liveBoundsById = new Map();
    if (canvasElement) {
      for (const element of canvasElement.querySelectorAll(".nexus-component")) {
        const bounds = getCanvasRelativeBounds(element, canvasElement);
        if (bounds) liveBoundsById.set(String(element.dataset.id), bounds);
      }
    }
    const compositionComponents = [...compositionIds]
      .map(id => componentById.get(id))
      .filter(Boolean)
      .map(component => ({ ...component, ...(liveBoundsById.get(String(component.id)) ?? {}) }));
    // Include every persisted frame in each selected subtree. Passing only the
    // selected roots loses expanded manual frames owned by nested descendants,
    // causing the new parent to be measured smaller than the visible composition.
    const selectedGroupRootIds = new Set(selectedGroups.map(group => String(group.id)));
    const selectedSubtreeGroups = (layout.groups ?? []).filter(group => {
      let cursor = String(group.id ?? ""), seen = new Set();
      while (cursor && !seen.has(cursor)) {
        if (selectedGroupRootIds.has(cursor)) return true;
        seen.add(cursor);
        cursor = hierarchy.parentById.get(cursor) ?? "";
      }
      return false;
    });
    const compositionBounds = getGroupCompositionBounds(selectedSubtreeGroups, compositionComponents);
    if (!compositionBounds) {
      ui.notifications?.warn?.("Não foi possível calcular os limites dos elementos selecionados.");
      return false;
    }

    const clearAncestorFrames = groupId => {
      let cursor = String(groupId ?? ""), seen = new Set();
      while (cursor && !seen.has(cursor)) {
        seen.add(cursor);
        const target = hierarchy.groupById.get(cursor);
        if (target) delete target.manualBounds;
        cursor = hierarchy.parentById.get(cursor) ?? "";
      }
    };
    for (const childGroup of selectedGroups) clearAncestorFrames(hierarchy.parentById.get(String(childGroup.id)) ?? "");
    for (const componentId of directIds) clearAncestorFrames(hierarchy.componentOwner.get(String(componentId)) ?? "");

    const id = `grp-${foundry.utils.randomID(8)}`;
    for (const childGroup of selectedGroups) childGroup.parentGroupId = id;
    for (const componentId of directIds) {
      for (const group of layout.groups) {
        group.componentIds = (group.componentIds ?? []).filter(memberId => String(memberId) !== componentId);
      }
    }

    // Uma margem persistente deixa a superfície do grupo visível ao redor dos
    // componentes, em vez de esconder sua borda exatamente sob as bordas dos cards.
    const padding = 10;
    const frameX = Math.max(0, compositionBounds.x - padding);
    const frameY = Math.max(0, compositionBounds.y - padding);
    const frameRight = Math.min(Number(layout.width) || 800, compositionBounds.x + compositionBounds.w + padding);
    const frameBottom = Math.min(Number(layout.height) || 800, compositionBounds.y + compositionBounds.h + padding);
    const group = {
      id,
      name: `Grupo ${layout.groups.length + 1}`,
      parentGroupId: commonParent,
      componentIds: directIds,
      manualBounds: { x: frameX, y: frameY, w: Math.max(1, frameRight - frameX), h: Math.max(1, frameBottom - frameY) },
      z: Math.min(...compositionComponents.map(component => Number(component.z) || 0))
    };
    layout.groups.push(group);

    // Remove grupos vazios e repara referências de pai que tenham sido
    // removidas ao reagrupar os últimos componentes de um grupo anterior.
    let nextHierarchy = buildGroupHierarchy(layout.groups, layout.components);
    layout.groups = layout.groups.filter(item => (nextHierarchy.descendants.get(String(item.id)) ?? []).length > 0);
    const remainingGroupIds = new Set(layout.groups.map(item => String(item.id)));
    for (const item of layout.groups) {
      const parentId = String(item.parentGroupId ?? "");
      if (parentId && !remainingGroupIds.has(parentId)) item.parentGroupId = "";
    }

    nextHierarchy = buildGroupHierarchy(layout.groups, layout.components);
    const measuredLayoutComponents = (layout.components ?? []).map(component => ({
      ...component,
      ...(liveBoundsById.get(String(component.id)) ?? {})
    }));
    const nextBounds = getGroupBoundsMap(layout.groups, measuredLayoutComponents, nextHierarchy, { visibleOnly: true }).get(id);
    if (!nextBounds || !(nextHierarchy.descendants.get(id) ?? []).length) {
      ui.notifications?.error?.("O grupo não pôde ser montado porque seus integrantes não foram associados corretamente.");
      return false;
    }
    Object.assign(group, nextBounds);

    const selectedOwnershipIsValid = directIds.every(componentId =>
      nextHierarchy.componentOwner.get(String(componentId)) === id
    ) && selectedGroups.every(childGroup =>
      nextHierarchy.parentById.get(String(childGroup.id)) === id
    );
    if (!selectedOwnershipIsValid) {
      ui.notifications?.error?.("O agrupamento foi cancelado porque nem todos os elementos ficaram associados ao novo grupo.");
      return false;
    }

    // Record undo only after the proposed hierarchy has passed validation.
    this._captureHistory();
    await this._writeLayouts(layouts, active, { render: false });
    this._currentLayout = layouts[active];
    this._selectedGroupId = id;
    this._selectedGroupIds = new Set([id]);
    this._selectedIds = new Set(nextHierarchy.descendants.get(id) ?? []);
    await this.render({ force: true });
    ui.notifications?.info?.("Grupo criado. Os componentes agora pertencem a uma composição.");
    return true;
  }

  async _saveSelectedGroupToLibrary() {
    const layouts = await this._readLayouts(), layout = layouts[this._activeLayoutId()];
    if (!layout) return false;
    const selected = new Set(this._selectedIds ?? []);
    const hierarchy = buildGroupHierarchy(layout.groups ?? [], layout.components ?? []);
    const group = hierarchy.groupById.get(String(this._selectedGroupId))
      ?? (layout.groups ?? []).find(item => (hierarchy.descendants.get(String(item.id)) ?? []).length >= 2 && (hierarchy.descendants.get(String(item.id)) ?? []).every(id => selected.has(id)));
    if (!group) { ui.notifications?.warn?.("Selecione um grupo completo antes de salvá-lo na Biblioteca."); return false; }
    const groupId = String(group.id), componentIds = hierarchy.descendants.get(groupId) ?? [];
    const members = (layout.components ?? []).filter(item => componentIds.includes(item.id));
    if (!members.length) return false;
    const result = await foundry.applications.api.DialogV2.input({
      window: { title: "Salvar grupo hierárquico na Biblioteca" },
      content: `<label class="nexus-library-card-content-label">Nome do grupo<input name="name" type="text" maxlength="48" value="${Handlebars.escapeExpression(String(group.name ?? "Grupo"))}"></label><p>A composição inclui todos os subgrupos e suas configurações.</p>`,
      ok: { label: "Salvar" }, rejectClose: false
    });
    const name = String(result?.name ?? "").trim().slice(0, 48);
    if (!name) return false;
    const subtree = (layout.groups ?? []).filter(item => {
      let cursor = String(item.id), seen = new Set();
      while (cursor && !seen.has(cursor)) { if (cursor === groupId) return true; seen.add(cursor); cursor = hierarchy.parentById.get(cursor) ?? ""; }
      return false;
    });
    const compositionBounds = getGroupCompositionBounds(subtree, members);
    if (!compositionBounds) return false;
    const left = compositionBounds.x, top = compositionBounds.y;
    const savedGroups = subtree.map(item => {
      const copy = translateGroupGeometry(clone(item), -left, -top);
      const isRoot = String(item.id) === groupId;
      copy.parentGroupId = isRoot ? "" : String(item.parentGroupId ?? "");
      if (isRoot) copy.name = name;
      for (const key of ["x","y","w","h","z","stackOrder"]) delete copy[key];
      return copy;
    });
    const savedComponents = members.map(item => {
      const { id, definition, ...data } = clone(item);
      return { ...data, sourceId:id, x:item.x-left, y:item.y-top };
    });
    const rootSettings = translateGroupGeometry(clone(group), -left, -top);
    for (const key of ["id","name","parentGroupId","componentIds","x","y","w","h","z","stackOrder"]) delete rootSettings[key];
    const saved = clone(readNexusLibraryCollection(game.user, "groups").entries);
    saved.push({ id:`libgrp-${foundry.utils.randomID(8)}`, name, groupSettings:rootSettings, components:savedComponents, groups:savedGroups });
    await writeNexusLibraryCollection(game.user, "groups", saved.slice(-100));
    this._libraryAssetScope = "personal";
    this._libraryRenderPersonalItems?.();
    this._libraryRenderSavedGroups?.();
    this._libraryApplyFilter?.();
    ui.notifications?.info?.(`Grupo "${name}" e sua hierarquia foram salvos na Biblioteca pessoal. Abra Assets → Meus itens para reutilizá-lo.`);
    return true;
  }

  async _saveCurrentLayoutToLibrary() {
    const layouts = await this._readLayouts();
    const layout = layouts[this._activeLayoutId()];
    if (!layout) return false;
    const result = await foundry.applications.api.DialogV2.input({
      window: { title: "Salvar layout completo na Biblioteca" },
      content: `<label class="nexus-library-card-content-label">Nome do modelo<input name="name" type="text" maxlength="48" value="${Handlebars.escapeExpression(String(layout.name ?? "Layout"))}"></label><p>Serão salvos dimensões, aparência, componentes, grupos, vínculos e comportamentos.</p>` ,
      ok: { label: "Salvar modelo" }, rejectClose: false
    });
    const name = String(result?.name ?? "").trim().slice(0, 48);
    if (!name) return false;
    const saved = clone(readNexusLibraryCollection(game.user, "layouts").entries);
    const snapshot = clone(layout); delete snapshot.id;
    saved.push({ id: `liblayout-${foundry.utils.randomID(8)}`, name, layout: snapshot });
    await writeNexusLibraryCollection(game.user, "layouts", saved.slice(-100));
    this._libraryRenderSavedLayouts?.();
    ui.notifications?.info?.(`Layout "${name}" salvo na Biblioteca pessoal.`);
    return true;
  }

  async _copySavedLayoutCode(layoutId) {
    const entry = (readNexusLibraryCollection(game.user, "layouts").entries).find(item => item.id === layoutId);
    if (!entry?.layout) return false;
    const code = createNexusLayoutShareCode({ ...clone(entry.layout), name: entry.name });
    let copied = false;
    try { if (globalThis.navigator?.clipboard?.writeText) { await globalThis.navigator.clipboard.writeText(code); copied = true; } } catch (_) {}
    if (!copied) {
      const field = document.createElement("textarea");
      field.value = code; field.setAttribute("readonly", "");
      field.style.position = "fixed"; field.style.opacity = "0";
      try {
        document.body.append(field);
        field.select();
        copied = document.execCommand?.("copy") === true;
      } catch (_) {
        copied = false;
      } finally {
        field.remove();
      }
    }
    if (!copied) { ui.notifications?.warn?.("Não foi possível copiar o código do layout."); return false; }
    ui.notifications?.info?.("Código do layout completo copiado."); return true;
  }

  async _importSavedLayoutCode(code) {
    const source = String(code ?? "").trim();
    let format = "";
    try { const start = source.indexOf("{"), end = source.lastIndexOf("}"); if (start >= 0 && end > start) format = JSON.parse(source.slice(start, end + 1))?.format ?? ""; } catch (_) {}
    if (source.startsWith("NEXUS-PACK/1") || format === "nexus-package") return this._importLibraryPackageCode(source);
    const imported = parseNexusLayoutShareCode(source, Object.keys(COMPONENTS));
    const saved = clone(readNexusLibraryCollection(game.user, "layouts").entries);
    const entry = { id: `liblayout-${foundry.utils.randomID(8)}`, name: imported.name, layout: imported.layout };
    await writeNexusLibraryCollection(game.user, "layouts", [...saved, entry].slice(-100));
    this._libraryRenderSavedLayouts?.();
    ui.notifications?.info?.(`Layout "${entry.name}" importado para a Biblioteca pessoal.`); return true;
  }

  async _deleteSavedLibraryLayout(layoutId) {
    const saved = readNexusLibraryCollection(game.user, "layouts").entries;
    const next = saved.filter(item => item.id !== layoutId);
    if (next.length === saved.length) return false;
  }

  async _addSavedLayoutToActor(layoutId, overrides = {}) {
    const entry = (readNexusLibraryCollection(game.user, "layouts").entries).find(item => item.id === layoutId);
    if (!entry?.layout) return false;
    const layouts = await this._readLayouts(), base = applyLibraryLayoutOverrides(entry.layout, overrides);
    const layoutIdNew = `layout-${foundry.utils.randomID(6)}`;
    const componentIds = new Map((base.components ?? []).map(component => [String(component.id), `cmp-${foundry.utils.randomID(8)}`]));
    const groupIds = new Map((base.groups ?? []).map(group => [String(group.id), `grp-${foundry.utils.randomID(8)}`]));
    const remapReferences = value => {
      if (Array.isArray(value)) return value.map(remapReferences);
      if (!value || typeof value !== "object") return value;
      const result = {};
      for (const [key, child] of Object.entries(value)) {
        if (typeof child === "string" && ["targetId", "componentId", "sourceComponentId", "actionTargetId", "sourceId", "fromId", "toId"].includes(key)) result[key] = componentIds.get(child) ?? groupIds.get(child) ?? child;
        else if (["componentIds", "members"].includes(key) && Array.isArray(child)) result[key] = child.map(id => componentIds.get(String(id)) ?? String(id));
        else result[key] = remapReferences(child);
      }
      return result;
    };
    base.id = layoutIdNew; base.name = String(entry.name ?? base.name ?? "Layout importado").slice(0, 32);
    base.components = (base.components ?? []).map(component => ({ ...remapReferences(component), id: componentIds.get(String(component.id)) ?? `cmp-${foundry.utils.randomID(8)}` }));
    base.groups = (base.groups ?? []).map(group => ({ ...remapReferences(group), id: groupIds.get(String(group.id)) ?? `grp-${foundry.utils.randomID(8)}`, parentGroupId: group.parentGroupId ? groupIds.get(String(group.parentGroupId)) ?? "" : "", componentIds: (group.componentIds ?? []).map(id => componentIds.get(String(id))).filter(Boolean) }));
    base.links = remapReferences(base.links ?? []);
    const nameBase = base.name; let name = nameBase, suffix = 2;
    while (Object.values(layouts).some(item => String(item.name).toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR"))) name = `${nameBase.slice(0, 26)} (${suffix++})`;
    base.name = name; layouts[layoutIdNew] = this._normalizeLayout(base);
    this._captureHistory(); await this._writeLayouts(layouts, layoutIdNew);
    this._selectedIds = new Set(); this._selectedGroupId = null; this.render({ force: true });
    ui.notifications?.info?.(`Layout "${name}" adicionado à ficha como uma nova aba.`); return true;
  }

  _getLibraryBackupService() {
    const service = game.nexus?.library?.backup;
    if (!service) throw new Error("O serviço independente de backup da Biblioteca não foi inicializado.");
    return service;
  }

  _buildLibraryBackupCode() {
    return this._getLibraryBackupService().exportCode();
  }

  async _copyLibraryBackupCode() {
    const code = this._buildLibraryBackupCode();
    let copied = false;
    try {
      if (globalThis.navigator?.clipboard?.writeText) {
        await globalThis.navigator.clipboard.writeText(code);
        copied = true;
      }
    } catch (_) {}
    if (!copied) {
      const field = document.createElement("textarea");
      field.value = code; field.setAttribute("readonly", "");
      field.style.position = "fixed"; field.style.opacity = "0";
      try {
        document.body.append(field);
        field.select();
        copied = document.execCommand?.("copy") === true;
      } catch (_) {
        copied = false;
      } finally {
        field.remove();
      }
    }
    if (!copied) {
      ui.notifications?.warn?.("Não foi possível copiar o backup. Tente exportar o arquivo JSON.");
      return false;
    }
    ui.notifications?.info?.("Código completo da Biblioteca copiado.");
    return true;
  }

  async _exportLibraryBackupFile() {
    const code = this._buildLibraryBackupCode();
    const blob = new Blob([code], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob), anchor = document.createElement("a");
    anchor.href = url; anchor.download = "nexus-biblioteca-completa.json"; anchor.hidden = true;
    try {
      document.body.append(anchor);
      anchor.click();
    } finally {
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    ui.notifications?.info?.("Backup completo da Biblioteca exportado em JSON.");
    return true;
  }

  async _importLibraryBackupFile(file) {
    return this._importLibraryBackupCode(typeof file === "string" ? file : await file.text());
  }

  async _importLibraryBackupCode(source) {
    const service = this._getLibraryBackupService();
    const preview = service.prepareImport(source, {
      createId: (collection, index) => `${collection}-${foundry.utils.randomID(8)}-${index}`
    });
    const added = preview.report.added ?? {};
    const skipped = preview.report.skipped ?? {};
    const summary = [
      [added.components, "componentes"],
      [added.groups, "grupos"],
      [added.layouts, "layouts"],
      [added.assets, "assets"],
      [added.themes, "temas"],
      [added.templates, "modelos"],
      [added.media, "mídias"],
      [added.styles, "estilos"],
      [added.properties, "propriedades"],
      [added.rules, "regras"],
      [added.behaviors, "comportamentos"],
      [added.flows, "fluxos pessoais"],
      [added.functions, "funções"],
      [added.worldFlows, "fluxos do mundo"]
    ].filter(([count]) => Number(count) > 0).map(([count, label]) => `${count} ${label}`);
    const skippedCount = Object.values(skipped).reduce((sum, count) => sum + Number(count || 0), 0);
    const previewText = summary.length
      ? `<p>Serão adicionados: ${summary.join(", ")}.</p>`
      : "<p>Nenhum item novo será adicionado.</p>";
    const conflictText = skippedCount
      ? `<p>${skippedCount} item(ns) com conflito serão preservados sem sobrescrita.</p>`
      : "<p>Nenhum conflito foi encontrado.</p>";
    const accepted = await foundry.applications.api.DialogV2.confirm({
      window: { title: "Prévia da importação da Biblioteca" },
      content: previewText + conflictText + "<p>Os dados serão validados e mesclados sem executar conteúdo importado.</p>",
      yes: { label: "Importar" },
      no: { label: "Cancelar" },
      rejectClose: false
    });
    if (!accepted) return { cancelled: true };

    const result = await service.commitImport(preview);
    this._libraryAssetScope = "personal";
    this._libraryRenderPersonalItems?.();
    this._libraryRenderSavedGroups?.();
    this._libraryRenderSavedLayouts?.();
    this._libraryRenderCustomThemes?.();
    this._libraryRenderSavedFlows?.();
    this._libraryApplyFilter?.();

    ui.notifications?.info?.(summary.length
      ? `Biblioteca importada: ${summary.join(", ")}.`
      : "Backup validado. Nenhum item novo foi necessário.");
    for (const warning of result.warnings ?? []) ui.notifications?.warn?.(warning);
    return result;
  }

  async _applyLibraryCustomTheme(themeId) {
    const theme = readNexusLibraryCollection(game.user, "themes").entries.find(item => item.id === themeId);
    if (!theme?.palette) return false;
    const layouts = await this._readLayouts(), active = this._activeLayoutId(), layout = layouts[active];
    if (!layout) return false;
    this._captureHistory();
    layout.theme = "nexus-dark";
    layout.customThemeId = themeId;
    Object.assign(layout, clone(theme.palette));
    await this._writeLayouts(layouts, active);
    this._currentLayout = layout;
    applyScopedTheme(this.element, layout);
    for (const instance of this._nexusPanelWindows?.values?.() ?? []) applyScopedTheme(instance.element, layout);
    await this.render({ force: true });
    ui.notifications?.info?.(`Tema "${theme.name ?? "Personalizado"}" aplicado.`);
    return true;
  }

  _getLibraryPackageEntry(kind, id) {
    if (kind === "component") return (readNexusLibraryCollection(game.user, "components").entries).find(item => item.id === id);
    if (kind === "group") return (readNexusLibraryCollection(game.user, "groups").entries).find(item => item.id === id);
    if (kind === "layout") return (readNexusLibraryCollection(game.user, "layouts").entries).find(item => item.id === id);
    return null;
  }

  async _copyLibraryPackage(kind, id) {
    const entry = this._getLibraryPackageEntry(kind, id);
    if (!entry) return false;
    const code = createNexusSharePackage(kind, entry, Object.keys(COMPONENTS));
    let copied = false;
    try { if (globalThis.navigator?.clipboard?.writeText) { await globalThis.navigator.clipboard.writeText(code); copied = true; } } catch (_) {}
    if (!copied) {
      const field = document.createElement("textarea"); field.value = code; field.setAttribute("readonly", "");
      field.style.position = "fixed"; field.style.opacity = "0";
      try {
        document.body.append(field);
        field.select();
        copied = document.execCommand?.("copy") === true;
      } catch (_) {
        copied = false;
      } finally {
        field.remove();
      }
    }
    if (!copied) { ui.notifications?.warn?.("Não foi possível copiar o pacote. Tente novamente em uma janela segura do navegador."); return false; }
    ui.notifications?.info?.("Pacote NEXUS copiado. Você pode colá-lo em outra instalação ou enviá-lo para análise.");
    return true;
  }

  async _exportLibraryPackageFile(kind, id) {
    const entry = this._getLibraryPackageEntry(kind, id);
    if (!entry) return false;
    const code = createNexusSharePackage(kind, entry, Object.keys(COMPONENTS)).replace("NEXUS-PACK/1\\n", "");
    const blob = new Blob([code], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob), anchor = document.createElement("a");
    const safeName = String(entry.name ?? entry.label ?? kind).normalize("NFKD").replace(/[\\u0300-\\u036f]/g, "")
      .replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || kind;
    anchor.href = url; anchor.download = `nexus-${kind}-${safeName}.json`; anchor.hidden = true;
    try {
      document.body.append(anchor);
      anchor.click();
    } finally {
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    ui.notifications?.info?.(`Pacote "${entry.name ?? entry.label ?? kind}" exportado em JSON.`);
    return true;
  }

  async _importLibraryPackageCode(source) {
    const rawSource = String(source ?? "").trim();
    let legacyFormat = "";
    try {
      const start = rawSource.indexOf("{"), end = rawSource.lastIndexOf("}");
      if (start >= 0 && end > start) legacyFormat = JSON.parse(rawSource.slice(start, end + 1))?.format ?? "";
    } catch (_) {}
    if (legacyFormat === "nexus-group" || rawSource.startsWith("NEXUS-GROUP/1") || rawSource.startsWith("NEXUS-GROUP/2")) {
      return this._importSavedGroupCode(rawSource);
    }
    if (legacyFormat === "nexus-layout" || rawSource.startsWith("NEXUS-LAYOUT/1")) {
      return this._importSavedLayoutCode(rawSource);
    }
    const imported = parseNexusSharePackage(rawSource, Object.keys(COMPONENTS));
    const id = foundry.utils.randomID(10);
    if (imported.kind === "component") {
      const saved = clone(readNexusLibraryCollection(game.user, "components").entries);
      saved.push({ id, label: imported.payload.label ?? imported.name, type: imported.payload.type, settings: imported.payload.settings });
      await writeNexusLibraryCollection(game.user, "components", saved.slice(-200));
      this._libraryAssetScope = "personal"; this._libraryRenderPersonalItems?.();
    } else if (imported.kind === "group") {
      const saved = clone(readNexusLibraryCollection(game.user, "groups").entries);
      saved.push({ id: `libgrp-${id}`, name: imported.name, groupSettings: imported.payload.groupSettings, components: imported.payload.components, groups: imported.payload.groups });
      await writeNexusLibraryCollection(game.user, "groups", saved.slice(-100));
      this._libraryAssetScope = "personal"; this._libraryRenderPersonalItems?.();
    } else if (imported.kind === "layout") {
      const saved = clone(readNexusLibraryCollection(game.user, "layouts").entries);
      saved.push({ id: `liblayout-${id}`, name: imported.name, layout: imported.payload });
      await writeNexusLibraryCollection(game.user, "layouts", saved.slice(-100));
      this._libraryRenderSavedLayouts?.();
    }
    this._libraryApplyFilter?.();
    ui.notifications?.info?.(`Pacote "${imported.name}" importado para a Biblioteca pessoal.`);
    return imported;
  }

  async _importLibraryPackageFile(file) {
    return this._importLibraryPackageCode(typeof file === "string" ? file : await file.text());
  }

  async _copySavedGroupCode(groupId) {
    return this._copyLibraryPackage("group", groupId);
  }

  async _importSavedGroupCode(code) {
    const source = String(code ?? "").trim();
    let format = "";
    try { const start = source.indexOf("{"), end = source.lastIndexOf("}"); if (start >= 0 && end > start) format = JSON.parse(source.slice(start, end + 1))?.format ?? ""; } catch (_) {}
    if (source.startsWith("NEXUS-PACK/1") || format === "nexus-package") return this._importLibraryPackageCode(source);
    const imported = parseNexusGroupShareCode(source, Object.keys(COMPONENTS));
    const saved = clone(readNexusLibraryCollection(game.user, "groups").entries);
    const entry = {
      id: `libgrp-${foundry.utils.randomID(8)}`,
      name: imported.name,
      groupSettings: imported.groupSettings,
      components: imported.components,
      groups: imported.groups
    };
    await writeNexusLibraryCollection(game.user, "groups", [...saved, entry].slice(-100));
    this._libraryAssetScope = "personal";
    this._libraryRenderSavedGroups?.();
    this._libraryApplyFilter?.();
    ui.notifications?.info?.(`Grupo "${entry.name}" importado para sua Biblioteca pessoal.`);
    return true;
  }

  async _exportSavedGroupFile(groupId) {
    return this._exportLibraryPackageFile("group", groupId);
  }

  async _deleteSavedLibraryGroup(groupId) {
    if (!groupId) return false;
    const saved = readNexusLibraryCollection(game.user, "groups").entries;
    const next = saved.filter(item => item.id !== groupId);
    if (next.length === saved.length) return false;
    await writeNexusLibraryCollection(game.user, "groups", next);
    this._libraryRenderSavedGroups?.();
    this._libraryApplyFilter?.();
    ui.notifications?.info?.("Grupo removido da Biblioteca pessoal.");
    return true;
  }

  async _addSavedGroupToCanvas(groupId, overrides = {}, position = null) {
    const saved = readNexusLibraryCollection(game.user, "groups").entries;
    const composition = saved.find(item => item.id === groupId);
    if (!composition?.components?.length) return false;
    const layouts = await this._readLayouts(), active = this._activeLayoutId(), layout = layouts[active];
    if (!layout) return false;

    // Normalize older library entries before creating any Actor-specific IDs.
    const sourceComponents = composition.components.map((item, index) => ({
      ...clone(item),
      sourceId: String(item.sourceId ?? item.id ?? `legacy-${index + 1}`),
      definition: COMPONENTS[item.type]
    })).filter(item => item.definition);
    if (!sourceComponents.length) return false;

    const componentIds = new Map();
    for (const item of sourceComponents) {
      const id = `cmp-${foundry.utils.randomID(8)}`;
      componentIds.set(item.sourceId, id);
      if (item.id) componentIds.set(String(item.id), id);
    }
    const sourceGroups = Array.isArray(composition.groups) && composition.groups.length
      ? clone(composition.groups)
      : [{
          id: "root",
          name: composition.name,
          parentGroupId: "",
          componentIds: sourceComponents.map(item => item.sourceId),
          ...(clone(composition.groupSettings ?? {}))
        }];
    if (!sourceGroups.length) return false;

    const groupIds = new Map(sourceGroups.map(group => [String(group.id), `grp-${foundry.utils.randomID(8)}`]));
    const remapReferences = value => {
      if (Array.isArray(value)) return value.map(remapReferences);
      if (!value || typeof value !== "object") return value;
      const result = {};
      for (const [key, child] of Object.entries(value)) {
        if (typeof child === "string" && ["targetId", "componentId", "sourceComponentId", "actionTargetId", "sourceId", "fromId", "toId"].includes(key)) {
          result[key] = componentIds.get(child) ?? groupIds.get(child) ?? child;
        } else if (["componentIds", "members"].includes(key) && Array.isArray(child)) {
          result[key] = child.map(id => componentIds.get(String(id)) ?? String(id));
        } else if (["groupId", "parentGroupId"].includes(key) && typeof child === "string") {
          result[key] = groupIds.get(child) ?? (child ? child : "");
        } else {
          result[key] = remapReferences(child);
        }
      }
      return result;
    };

    const sourceGeometryComponents = sourceComponents.map(item => ({
      ...item,
      w: Number(item.w) || item.definition.w,
      h: Number(item.h) || item.definition.h
    }));
    const compositionBounds = getGroupCompositionBounds(sourceGroups, sourceGeometryComponents);
    if (!compositionBounds) return false;
    const safeWidth = Math.min(compositionBounds.w, layout.width);
    const safeHeight = Math.min(compositionBounds.h, layout.height);
    const origin = position && Number.isFinite(Number(position.x)) && Number.isFinite(Number(position.y))
      ? {
          x: clamp(Number(position.x), 0, Math.max(0, layout.width - safeWidth)),
          y: clamp(Number(position.y), 0, Math.max(0, layout.height - safeHeight))
        }
      : this._findFreePosition(layout, safeWidth, safeHeight);
    this._captureHistory();

    let stackOrder = Math.max(-1, ...(layout.components ?? []).map(existing => Number(existing.stackOrder) || 0));
    for (const item of sourceComponents) {
      const id = componentIds.get(item.sourceId);
      const w = clamp(Number(item.w) || item.definition.w, 20, Math.min(1000, layout.width));
      const h = clamp(Number(item.h) || item.definition.h, 20, Math.min(1000, layout.height));
      const copy = remapReferences(clone(item));
      delete copy.definition;
      delete copy.sourceId;
      delete copy.id;
      layout.components.push({
        ...copy,
        id,
        x: clamp(origin.x + (Number(item.x) || 0) - compositionBounds.x, 0, layout.width - w),
        y: clamp(origin.y + (Number(item.y) || 0) - compositionBounds.y, 0, layout.height - h),
        w, h, z: 0, stackOrder: ++stackOrder
      });
    }

    layout.groups ??= [];
    for (const source of sourceGroups) {
      const copy = translateGroupGeometry(
        remapReferences(clone(source)),
        origin.x - compositionBounds.x,
        origin.y - compositionBounds.y
      );
      const oldId = String(source.id);
      copy.id = groupIds.get(oldId);
      copy.parentGroupId = source.parentGroupId ? groupIds.get(String(source.parentGroupId)) ?? "" : "";
      copy.componentIds = (source.componentIds ?? []).map(id => componentIds.get(String(id))).filter(Boolean);
      const isRoot = oldId === String(sourceGroups.find(group => !group.parentGroupId)?.id);
      if (isRoot) {
        copy.name = String(overrides.name ?? composition.name ?? copy.name ?? "Grupo").trim().slice(0, 48) || "Grupo";
        for (const key of ["kind", "layoutMode", "gap", "padding", "columns", "align", "backgroundColor", "borderColor", "borderRadius", "showHeader", "title"]) {
          if (Object.hasOwn(overrides, key)) copy[key] = clone(overrides[key]);
        }
      } else if (!copy.name) copy.name = composition.name;
      layout.groups.push(copy);
    }

    const sourceRootGroups = sourceGroups.filter(group => !group.parentGroupId || !groupIds.has(String(group.parentGroupId)));
    const rootGroupIds = sourceRootGroups.map(group => groupIds.get(String(group.id))).filter(Boolean);
    const rootGroupId = rootGroupIds[0];
    const hierarchy = buildGroupHierarchy(layout.groups, layout.components);
    const selectedComponentIds = [...new Set(rootGroupIds.flatMap(id => hierarchy.descendants.get(String(id)) ?? []))];
    if (!selectedComponentIds.length) {
      // Roll back the in-memory append rather than leaving an unusable empty group.
      const addedIds = new Set(componentIds.values());
      layout.components = layout.components.filter(component => !addedIds.has(String(component.id)));
      layout.groups = layout.groups.filter(group => !groupIds.has(String(group.id)));
      return false;
    }
    await this._writeLayouts(layouts, active);
    this._selectedIds = new Set(selectedComponentIds);
    this._setGroupSelection(rootGroupIds);
    this.render({ force: true });
    return true;
  }
  async _ungroupSelection(html, selection = {}) {
    const ids = new Set([...(selection.componentIds ?? this._selectedIds ?? [])].map(String));
    const layouts = await this._readLayouts(), active = this._activeLayoutId(), layout = layouts[active];
    if (!layout) return false;
    const hierarchy = buildGroupHierarchy(layout.groups ?? [], layout.components ?? []);
    const explicitlySelectedGroupIds = new Set([
      ...(selection.groupIds ?? this._selectedGroupIds ?? []),
      ...(selection.groupId ?? this._selectedGroupId ? [selection.groupId ?? this._selectedGroupId] : [])
    ].map(String));
    const selectedGroups = getGroupsSelectedForUngroup(
      layout.groups ?? [],
      layout.components ?? [],
      ids,
      explicitlySelectedGroupIds
    );
    if (!selectedGroups.length) {
      ui.notifications?.warn?.("Selecione um grupo ou todos os integrantes de uma composição para desagrupar.");
      return false;
    }

    const removed = new Set(selectedGroups.map(group => String(group.id)));
    const expectedOwnerByComponent = new Map();
    const expectedParentByGroup = new Map();
    for (const group of selectedGroups) {
      let destinationId = hierarchy.parentById.get(String(group.id)) ?? "";
      const visited = new Set();
      while (destinationId && removed.has(destinationId) && !visited.has(destinationId)) {
        visited.add(destinationId);
        destinationId = hierarchy.parentById.get(destinationId) ?? "";
      }
      const directIds = hierarchy.directComponents.get(String(group.id)) ?? [];
      for (const componentId of directIds) expectedOwnerByComponent.set(String(componentId), destinationId);
      if (destinationId) {
        const destination = hierarchy.groupById.get(destinationId);
        if (destination) {
          delete destination.manualBounds;
          destination.componentIds = [...new Set([...(destination.componentIds ?? []), ...directIds])];
        }
        let ancestorId = hierarchy.parentById.get(destinationId) ?? "";
        const visitedAncestors = new Set();
        while (ancestorId && !visitedAncestors.has(ancestorId)) {
          visitedAncestors.add(ancestorId);
          const ancestor = hierarchy.groupById.get(ancestorId);
          if (ancestor) delete ancestor.manualBounds;
          ancestorId = hierarchy.parentById.get(ancestorId) ?? "";
        }
      }
      for (const childId of hierarchy.children.get(String(group.id)) ?? []) {
        const child = hierarchy.groupById.get(childId);
        if (child) {
          child.parentGroupId = destinationId;
          if (!removed.has(String(childId))) expectedParentByGroup.set(String(childId), destinationId);
        }
      }
    }
    layout.groups = (layout.groups ?? []).filter(group => !removed.has(String(group.id)));

    // Validate the resulting ownership tree before committing the operation.
    const nextHierarchy = buildGroupHierarchy(layout.groups, layout.components ?? []);
    const remainingGroupIds = new Set(layout.groups.map(group => String(group.id)));
    const invalidParent = layout.groups.some(group => {
      const storedParent = String(group.parentGroupId ?? "");
      const resolvedParent = nextHierarchy.parentById.get(String(group.id)) ?? "";
      return (storedParent && !remainingGroupIds.has(storedParent)) || storedParent !== resolvedParent;
    });
    const invalidTransferredComponent = [...expectedOwnerByComponent].some(([componentId, expectedOwner]) =>
      (nextHierarchy.componentOwner.get(componentId) ?? "") !== expectedOwner
    );
    const invalidTransferredGroup = [...expectedParentByGroup].some(([groupId, expectedParent]) =>
      (nextHierarchy.parentById.get(groupId) ?? "") !== expectedParent
    );
    if (invalidParent || invalidTransferredComponent || invalidTransferredGroup) {
      ui.notifications?.error?.("O desagrupamento foi cancelado porque a hierarquia resultante não passou na validação.");
      return false;
    }

    this._captureHistory();
    this._selectedGroupId = null;
    this._selectedGroupIds = new Set();
    await this._writeLayouts(layouts, active);
    this._currentLayout = layouts[active];
    this._selectedIds = new Set(ids);
    await this.render({ force: true });
    return true;
  }
  async _resetGlobalAppearance(kind) {
    const layouts=await this._readLayouts(),active=this._activeLayoutId(),layout=layouts[active];if(!layout)return;
    this._captureHistory();
    if(kind==="colors") Object.assign(layout,{canvasColor:"#171f2a",cardColor:"#273443",accentColor:"#52647b",highlightColor:"#78b7e8",buttonColor:"#315b7d",theme:"nexus-dark"});
    else Object.assign(layout,{fontFamily:THEME_TOKENS[layout.theme]?.fontFamily ?? "Inter",fontSize:13,secondaryFontSize:11,valueFontSize:20});
    await this._writeLayouts(layouts,active);this._currentLayout=layout;this.render({force:true});
  }
  async _toggleLayerState(kind,id,property) {
    const layouts=await this._readLayouts(),active=this._activeLayoutId(),layout=layouts[active];if(!layout)return;
    const target=kind==="group"?(layout.groups??[]).find(item=>item.id===id):layout.components.find(item=>item.id===id);if(!target)return;
    this._captureHistory();target[property]=!target[property];
    if(property==="hidden" && target.hidden){ if(kind==="group") this._selectedIds=new Set(); else this._selectedIds = new Set([...this._selectedIds].filter(selectedId => selectedId !== id)); this._selectedGroupId=null; this._componentEditorTargetId=null; }
    await this._writeLayouts(layouts,active);this._currentLayout=layout;this.render({force:true});
  }
  async _updateGlobalTypography(input) {
    const layouts = await this._readLayouts(), active = this._activeLayoutId(), layout = layouts[active]; if (!layout) return;
    const key = input.dataset.globalTypography;
    const limits = { fontSize:[9,20,13], secondaryFontSize:[8,16,11], valueFontSize:[14,32,20] };
    if (!Object.hasOwn(limits, key)) return;
    const [min,max,fallback] = limits[key];
    const parsed = Number(input.value);
    layout[key] = clamp(Number.isFinite(parsed) && parsed !== 0 ? parsed : fallback, min, max);
    this._captureHistory();
    await this._writeLayouts(layouts,active); this._currentLayout = layout;
    const cssKey = {fontSize:"--nexus-font-size",secondaryFontSize:"--nexus-secondary-font-size",valueFontSize:"--nexus-value-font-size"}[key];
    const nodes = [this.element?.querySelector(".nexus-canvas"), this.element?.querySelector(".nexus-appearance-drawer")].filter(Boolean);
    for (const node of nodes) if (cssKey) node.style.setProperty(cssKey, `${layout[key]}px`);
  }
  async _updateComponentSetting(input) {
    const ids = [...(this._selectedIds ?? [])]; if (ids.length !== 1) return;
    this._captureHistory();
    const layouts = await this._readLayouts(), active = this._activeLayoutId(), layout = layouts[active]; if (!layout) return;
    const component = layout.components.find(c => c.id === ids[0]); if (!component) return;
    const key = input.dataset.componentSetting;
    if (key === "format") { const family=component.type.startsWith("pv")?"pv":component.type.startsWith("pm")?"pm":component.type.startsWith("pe")?"pe":null; if(family){const format=input.value;component.type=format==="bar"?`${family}-bar`:format==="ring"&&family==="pv"?"pv-ring":family;} }
    else if (["width","height"].includes(key)) {
      component[key === "width" ? "w" : "h"] = clamp(Number(input.value) || 20, 20, key === "width" ? layout.width : layout.height);
      const hierarchy = buildGroupHierarchy(layout.groups ?? [], layout.components ?? []);
      for (const group of layout.groups ?? []) {
        const descendants = hierarchy.descendants.get(String(group.id)) ?? [];
        if (descendants.includes(component.id)) delete group.manualBounds;
      }
    }
    await this._writeLayouts(layouts,active); this._currentLayout = layout;
    if (key === "format" || key === "width" || key === "height") {
      this.render({ force:true });
      return;
    }
  }
  _captureHistory() {
    const layouts = this.actor.getFlag("nexus", "layouts") ?? {};
    const active = this._activeLayoutId();
    this._undoStack ??= []; this._redoStack ??= [];
    this._undoStack.push({layouts:clone(layouts),active});
    if (this._undoStack.length > 80) this._undoStack.shift();
    this._redoStack = [];
  }
  async _restoreHistory(stack, other) {
    if (!stack?.length) return;
    const current = this.actor.getFlag("nexus", "layouts") ?? {};
    other.push({layouts:clone(current),active:this._activeLayoutId()});
    const state = stack.pop();
    await this._writeLayouts(state.layouts, state.active);
    this._selectedIds = new Set();
    this._selectedGroupId = null;
    this.render({ force: true });
  }
  _beginLayerRename(nameNode, kind, id) {
    if (!nameNode || nameNode.querySelector("input")) return;
    const current = nameNode.textContent.trim();
    const input = document.createElement("input");
    input.type = "text"; input.maxLength = 48; input.value = current;
    input.className = "nexus-layer-rename-input"; input.setAttribute("aria-label", "Novo nome da camada");
    nameNode.replaceChildren(input); nameNode.classList.add("is-renaming");
    input.focus(); input.select();
    let finished = false;
    const finish = async save => {
      if (finished) return; finished = true;
      const value = input.value.trim().slice(0, 48) || current;
      nameNode.classList.remove("is-renaming");
      nameNode.textContent = save ? value : current;
      if (save && value !== current) await this._renameLayer(kind, id, value);
    };
    input.addEventListener("keydown", event => {
      if (event.key === "Enter") { event.preventDefault(); input.blur(); }
      if (event.key === "Escape") { event.preventDefault(); finish(false); }
      event.stopPropagation();
    });
    input.addEventListener("blur", () => finish(true), { once: true });
    input.addEventListener("click", event => event.stopPropagation());
  }

  async _renameLayer(kind, id, name) {
    const layouts = await this._readLayouts(), active = this._activeLayoutId(), layout = layouts[active];
    if (!layout) return;
    const target = kind === "group" ? (layout.groups ?? []).find(item => item.id === id) : layout.components.find(item => item.id === id);
    if (!target) return;
    this._captureHistory();
    if (kind === "group") target.name = name;
    else target.customLabel = name;
    await this._writeLayouts(layouts, active);
    this._currentLayout = layout;
    this.render({ force: true });
  }

  async _changeLayer(direction) {
    const ids = new Set(this._selectedIds ?? []); if (!ids.size) return;
    // Um grupo é uma unidade de ordenação: mover um membro pela pilha move o grupo inteiro.
    let expanded = true;
    while (expanded) { expanded = false; for (const group of (this._currentLayout?.groups ?? [])) {
      if ((group.componentIds ?? []).some(id => ids.has(id))) for (const id of (group.componentIds ?? [])) if (!ids.has(id)) { ids.add(id); expanded = true; }
    }}
    this._selectedIds = ids;
    const layouts=await this._readLayouts(), active=this._activeLayoutId(), layout=layouts[active]; if(!layout)return;
    this._captureHistory();
    const ordered=[...layout.components].sort((a,b)=>(a.z??0)-(b.z??0) || (a.stackOrder??0)-(b.stackOrder??0));
    const selected=ordered.filter(c=>ids.has(c.id)), rest=ordered.filter(c=>!ids.has(c.id));
    if(direction==="front") ordered.splice(0,ordered.length,...rest,...selected);
    else if(direction==="back") ordered.splice(0,ordered.length,...selected,...rest);
    else if(direction==="forward") { for(let i=ordered.length-2;i>=0;i--) if(ids.has(ordered[i].id)&&!ids.has(ordered[i+1].id)) [ordered[i],ordered[i+1]]=[ordered[i+1],ordered[i]]; }
    else if(direction==="backward") { for(let i=1;i<ordered.length;i++) if(ids.has(ordered[i].id)&&!ids.has(ordered[i-1].id)) [ordered[i],ordered[i-1]]=[ordered[i-1],ordered[i]]; }
    ordered.forEach((c,i)=>c.z=i+1); layout.components=ordered;
    for (const group of (layout.groups ?? [])) { const members=ordered.filter(c=>(group.componentIds??[]).includes(c.id)); if(members.length) group.z=Math.min(...members.map(c=>c.z)); }
    await this._writeLayouts(layouts,active); this.render({ force: true });
  }
  async _reorderLayer(sourceId, targetId, placement = "before") {
    const layouts = await this._readLayouts(), active = this._activeLayoutId(), layout = layouts[active];
    if (!layout || !sourceId || !targetId || sourceId === targetId) return;
    layout.groups ??= [];
    const hierarchy = buildGroupHierarchy(layout.groups, layout.components ?? []);
    const sourceGroup = hierarchy.groupById.get(String(sourceId));
    const targetGroup = hierarchy.groupById.get(String(targetId));
    const sourceComponent = layout.components.find(component => component.id === sourceId);
    const targetComponent = layout.components.find(component => component.id === targetId);
    if (!sourceGroup && !sourceComponent) return;
    if (!targetGroup && !targetComponent) return;
    const targetParentId = targetGroup
      ? (placement === "inside" ? String(targetGroup.id) : hierarchy.parentById.get(String(targetGroup.id)) ?? "")
      : (hierarchy.componentOwner.get(String(targetComponent.id)) ?? "");
    const sourceLocked = sourceGroup
      ? hierarchy.effectiveLockedById.get(String(sourceGroup.id)) === true
      : sourceComponent.locked === true || hierarchy.componentLockedByGroup.get(String(sourceComponent.id)) === true;
    const destinationLocked = targetParentId
      ? hierarchy.effectiveLockedById.get(String(targetParentId)) === true
      : false;
    if (sourceLocked || destinationLocked) {
      ui.notifications?.warn?.("Não é possível reordenar um elemento bloqueado ou movê-lo para um grupo bloqueado.");
      return false;
    }
    const clearFrameChain = groupId => {
      let cursor = String(groupId ?? ""), seen = new Set();
      while (cursor && !seen.has(cursor)) {
        seen.add(cursor);
        const target = hierarchy.groupById.get(cursor);
        if (target) delete target.manualBounds;
        cursor = hierarchy.parentById.get(cursor) ?? "";
      }
    };
    if (sourceGroup) {
      clearFrameChain(hierarchy.parentById.get(String(sourceGroup.id)) ?? "");
      clearFrameChain(targetParentId);
    } else {
      clearFrameChain(hierarchy.componentOwner.get(String(sourceComponent.id)) ?? "");
      clearFrameChain(targetParentId);
    }
    if (sourceGroup) {
      if (!validateGroupParent(layout.groups, sourceGroup.id, targetParentId)) { ui.notifications?.warn?.("Esse destino criaria um ciclo na hierarquia."); return false; }
      if (sourceGroup.id === targetParentId) return;
      this._captureHistory();
      sourceGroup.parentGroupId = targetParentId || "";
    } else {
      this._captureHistory();
      for (const group of layout.groups) group.componentIds = (group.componentIds ?? []).filter(id => id !== sourceComponent.id);
      if (placement === "inside" && targetGroup) targetGroup.componentIds = [...new Set([...(targetGroup.componentIds ?? []), sourceComponent.id])];
      else if (targetParentId) {
        const parent = hierarchy.groupById.get(targetParentId);
        if (parent) parent.componentIds = [...new Set([...(parent.componentIds ?? []), sourceComponent.id])];
      }
    }
    const movingIds = sourceGroup ? (hierarchy.descendants.get(String(sourceGroup.id)) ?? []) : [sourceComponent.id];
    const targetIds = targetGroup ? (hierarchy.descendants.get(String(targetGroup.id)) ?? []) : [targetComponent.id];
    const movingSet = new Set(movingIds);
    const orderedComponents = [...layout.components].sort((a,b)=>(Number(a.z)||0)-(Number(b.z)||0)||(Number(a.stackOrder)||0)-(Number(b.stackOrder)||0));
    const moving = orderedComponents.filter(component => movingSet.has(component.id));
    const rest = orderedComponents.filter(component => !movingSet.has(component.id));
    const targetIndexes = rest.map((component,index)=>targetIds.includes(component.id)?index:-1).filter(index=>index>=0);
    if (targetIndexes.length && moving.length) {
      const insertAt = placement === "after" ? Math.max(...targetIndexes)+1 : placement === "inside" ? Math.max(...targetIndexes)+1 : Math.min(...targetIndexes);
      rest.splice(insertAt,0,...moving); rest.forEach((component,index)=>{ component.z=index; }); layout.components = rest;
    }
    let nextHierarchy = buildGroupHierarchy(layout.groups, layout.components);
    layout.groups = layout.groups.filter(group => (nextHierarchy.descendants.get(String(group.id)) ?? []).length > 0);
    nextHierarchy = buildGroupHierarchy(layout.groups, layout.components);
    for (const group of layout.groups) {
      const members = (nextHierarchy.descendants.get(String(group.id)) ?? []).map(id=>layout.components.find(component=>component.id===id)).filter(Boolean);
      if (members.length) group.z = Math.min(...members.map(component=>Number(component.z)||0));
    }
    await this._writeLayouts(layouts, active);
    this.render({ force: true });
  }

  async _setLayerParent(sourceIds, parentId = "") {
    const ids = [...new Set((Array.isArray(sourceIds) ? sourceIds : [sourceIds]).filter(Boolean).map(String))];
    if (!ids.length) return false;
    const layouts = await this._readLayouts(), active = this._activeLayoutId(), layout = layouts[active];
    if (!layout) return false;
    layout.groups ??= [];
    const hierarchy = buildGroupHierarchy(layout.groups, layout.components ?? []);
    const destinationId = String(parentId ?? "");
    const destination = destinationId ? hierarchy.groupById.get(destinationId) : null;
    if (destinationId && !destination) return false;
    const requestedGroups = ids.filter(id => hierarchy.groupById.has(id));
    const requestedComponents = ids.filter(id => layout.components.some(component => String(component.id) === id));
    const structuralSelection = resolveStructuralSelection(
      layout.groups, layout.components, requestedComponents, requestedGroups
    );
    const movingGroups = structuralSelection.groupIds.map(id => hierarchy.groupById.get(id)).filter(Boolean);
    const movingComponents = structuralSelection.componentIds;
    if (!movingGroups.length && !movingComponents.length) return false;
    const componentById = new Map((layout.components ?? []).map(component => [String(component.id), component]));
    const movingLocked = movingGroups.some(group => {
      if (hierarchy.effectiveLockedById.get(String(group.id)) === true) return true;
      return (hierarchy.descendants.get(String(group.id)) ?? []).some(componentId =>
        hierarchy.componentLockedByGroup.get(String(componentId)) === true || componentById.get(String(componentId))?.locked === true
      );
    }) || movingComponents.some(componentId =>
      hierarchy.componentLockedByGroup.get(String(componentId)) === true || componentById.get(String(componentId))?.locked === true
    );
    if (movingLocked || (destinationId && hierarchy.effectiveLockedById.get(destinationId) === true)) {
      ui.notifications?.warn?.("Não é possível mover elementos bloqueados ou movê-los para dentro de um grupo bloqueado.");
      return false;
    }
    if (movingGroups.some(group => !validateGroupParent(layout.groups, group.id, destinationId))) {
      ui.notifications?.warn?.("Esse destino criaria um ciclo na hierarquia.");
      return false;
    }
    if (movingGroups.some(group => group.id === destinationId)) return false;
    const clearFrameChain = groupId => {
      let cursor = String(groupId ?? ""), seen = new Set();
      while (cursor && !seen.has(cursor)) {
        seen.add(cursor);
        const affected = hierarchy.groupById.get(cursor);
        if (affected) delete affected.manualBounds;
        cursor = hierarchy.parentById.get(cursor) ?? "";
      }
    };
    for (const group of movingGroups) clearFrameChain(hierarchy.parentById.get(String(group.id)) ?? "");
    for (const componentId of movingComponents) clearFrameChain(hierarchy.componentOwner.get(String(componentId)) ?? "");
    clearFrameChain(destinationId);
    this._captureHistory();
    for (const group of movingGroups) group.parentGroupId = destinationId;
    for (const componentId of movingComponents) {
      for (const group of layout.groups) group.componentIds = (group.componentIds ?? []).filter(id => String(id) !== componentId);
      if (destination) destination.componentIds = [...new Set([...(destination.componentIds ?? []), componentId])];
    }
    const next = buildGroupHierarchy(layout.groups, layout.components);
    layout.groups = layout.groups.filter(group => (next.descendants.get(String(group.id)) ?? []).length > 0);
    await this._writeLayouts(layouts, active);
    this._currentLayout = layout;
    this._selectedGroupId = movingGroups.length === 1 ? movingGroups[0].id : null;
    this._selectedGroupIds = new Set(movingGroups.map(group => String(group.id)));
    const movedComponentIds = new Set([
      ...movingComponents,
      ...movingGroups.flatMap(group => hierarchy.descendants.get(String(group.id)) ?? [])
    ]);
    this._selectedIds = movedComponentIds;
    this.render({ force: true });
    return true;
  }

  async _saveCanvas(html, touchedIds = []) {
    const layouts = await this._readLayouts(), active = this._activeLayoutId(), layout = layouts[active]; if (!layout) return;
    const componentsById = new Map();
    for (const component of layout.components) {
      if (!componentsById.has(component.id)) componentsById.set(component.id, component);
    }
    html.find(".nexus-component").each((_, el) => {
      const c = componentsById.get(el.dataset.id); if (!c) return;
      c.x = Math.round(parseFloat(el.style.left) || 0); c.y = Math.round(parseFloat(el.style.top) || 0);
      c.w = Math.max(20, Math.round(parseFloat(el.style.width) || c.w)); c.h = Math.max(20, Math.round(parseFloat(el.style.height) || c.h));
    });

    const sourceGroups = clone(this._currentLayout?.groups ?? layout.groups ?? []);
    const validIds = new Set(componentsById.keys());
    const validGroupIds = new Set(sourceGroups.map(group => String(group.id)));
    layout.groups = sourceGroups.map(group => ({
      ...group,
      parentGroupId: group.parentGroupId && validGroupIds.has(String(group.parentGroupId)) ? String(group.parentGroupId) : "",
      componentIds: [...new Set((group.componentIds ?? []).filter(id => validIds.has(id)))]
    }));
    let hierarchy = buildGroupHierarchy(layout.groups, layout.components);
    layout.groups = layout.groups.filter(group => (hierarchy.descendants.get(String(group.id)) ?? []).length > 0);
    hierarchy = buildGroupHierarchy(layout.groups, layout.components);
    const groupBounds = getGroupBoundsMap(layout.groups, layout.components, hierarchy);
    for (const group of layout.groups) {
      const members = (hierarchy.descendants.get(String(group.id)) ?? []).map(id => componentsById.get(id)).filter(Boolean);
      const bounds = groupBounds.get(String(group.id));
      if (!members.length || !bounds) continue;
      const minZ = members.reduce((min, component) => Math.min(min, Number(component.z) || 0), Infinity);
      Object.assign(group, { z:minZ, ...bounds });
      if (group.layoutMode && group.layoutMode !== "free") {
        const minX = members.reduce((min, component) => Math.min(min, Number(component.x) || 0), Infinity);
        const minY = members.reduce((min, component) => Math.min(min, Number(component.y) || 0), Infinity);
        group.layoutOrigin = {
          x: minX - (Number(group.padding) || 0),
          y: minY - (Number(group.padding) || 0) - (group.showHeader === true ? 28 : 0)
        };
      }
    }

    const touched = new Set((touchedIds ?? []).filter(Boolean));
    if (touched.size) {
      let nextOrder = -1;
      for (const component of layout.components) nextOrder = Math.max(nextOrder, Number(component.stackOrder) || 0);
      nextOrder++;
      for (const component of layout.components) if (touched.has(component.id)) component.stackOrder = nextOrder++;
    }
    this._currentLayout = layout;
    layouts[active] = layout;
    await this._writeLayouts(layouts, active);
  }

  _setSelection(html, ids) {
    const components = this._currentLayout?.components ?? [];
    const normalizedSelection = normalizeSheetSelection(ids, components);
    const previousInspectorTarget = this._componentEditorTargetId ?? this._interactionState?.inspectorTargetId ?? null;
    const previousTargetIsValid = components.some(component => String(component?.id ?? "") === String(previousInspectorTarget ?? ""));
    // The selectedIds setter intentionally clears an inspector target for an empty
    // selection. Write the visual selection first, then restore only a still-valid target.
    this._selectedIds = new Set(normalizedSelection);
    if (normalizedSelection.length === 1) this._componentEditorTargetId = normalizedSelection[0];
    else if (normalizedSelection.length > 1) this._componentEditorTargetId = null;
    else this._componentEditorTargetId = previousTargetIsValid ? previousInspectorTarget : null;
    const sheetRoot = this.element?.querySelector?.(".nexus-sheet") ?? html?.[0] ?? this.element;
    const componentNodes = sheetRoot?.querySelectorAll?.(".nexus-component") ?? [];
    const groups = this._currentLayout?.groups ?? [];
    const groupsById = new Map(groups.map(group => [String(group.id), group]));
    const componentsById = new Map(components.map(component => [String(component.id), component]));
    const hierarchy = this._groupHierarchy ?? buildGroupHierarchy(groups, components);
    // A seleção de componentes não promove automaticamente um grupo. Apenas
    // grupos explicitamente selecionados pelos controles do Canvas permanecem
    // selecionados; isso permite agrupar novamente todos os membros de um grupo.
    const requestedGroupIds = new Set([
      ...(this._selectedGroupIds ?? []),
      ...(this._selectedGroupId ? [this._selectedGroupId] : [])
    ].map(String));
    const selectedGroupIds = new Set([...requestedGroupIds].filter(id => {
      const group = groupsById.get(id);
      const descendants = hierarchy.descendants.get(id) ?? [];
      // Explicit group identity is structural selection; it must not vanish
      // merely because a visual component selection is temporarily partial.
      return Boolean(group && descendants.length);
    }));
    this._selectedGroupId = selectedGroupIds.size === 1 ? [...selectedGroupIds][0] : null;
    this._selectedGroupIds = selectedGroupIds;
    this._interactionState?.setSelection(normalizedSelection, {
      groupId: this._selectedGroupId,
      groupIds: [...selectedGroupIds],
      targetId: normalizedSelection.length === 0 ? this._componentEditorTargetId : undefined
    });
    const selectedComponentId = this._selectedIds.size === 1 ? String([...this._selectedIds][0]) : null;
    // Ao selecionar um membro, revela discretamente os limites dos irmãos do mesmo grupo.
    const ownerGroupId = selectedComponentId ? hierarchy.componentOwner.get(String(selectedComponentId)) : null;
    const relatedGroup = ownerGroupId ? groupsById.get(ownerGroupId) : null;
    // A seleção de um card inspeciona somente os irmãos diretamente
    // pertencentes ao mesmo grupo. Subgrupos mantêm sua própria superfície e
    // não expõem as bordas internas de seus componentes por efeito colateral.
    const relatedComponentIds = new Set(selectedComponentId ? getGroupInspectionComponentIds(selectedComponentId, hierarchy) : []);
    const selectedGroupComponentIds = new Set([...selectedGroupIds].flatMap(id => hierarchy.directComponents.get(id) ?? []));

    // Aplica diretamente o estado final, evitando limpar e reescrever as mesmas classes.
    for (const el of componentNodes) {
      const selected = this._selectedIds.has(el.dataset.id);
      const memberSelected = selected && selectedGroupComponentIds.has(el.dataset.id);
      const related = !selected && relatedComponentIds.has(el.dataset.id);
      el.classList.toggle("is-selected", selected);
      el.classList.toggle("is-group-selection-member", memberSelected);
      el.classList.toggle("is-group-inspecting", memberSelected || (selected && !!relatedGroup));
      el.classList.toggle("is-group-related", related);
      el.classList.toggle("is-selection-highlight", selected);
    }
    sheetRoot?.querySelectorAll?.(".nexus-group-surface").forEach(surface => {
      surface.classList.toggle("is-selected", selectedGroupIds.has(surface.dataset.groupId));
    });
    const layerRoots = [this._nexusPanelWindows?.get("layers")?.panel, html?.[0], this.element].filter(Boolean);
    for (const layerRoot of new Set(layerRoots)) {
      layerRoot.querySelectorAll?.("[data-layer-select]").forEach(el => el.classList.toggle("active", this._selectedIds.has(el.dataset.layerSelect)));
      layerRoot.querySelectorAll?.("[data-layer-group]").forEach(el => {
        const group = groupsById.get(el.dataset.layerGroup);
        el.classList.toggle("active", !!group && (this._groupHierarchy?.descendants.get(String(group.id)) ?? group.componentIds).every(id => this._selectedIds.has(id)));
      });
    }
    for (const root of [this._nexusPanelWindows?.get("layers")?.panel, this.element]) root?.querySelector?.(".nexus-layer-commands")?._refreshDestinations?.();
    const one = resolveSheetFocusTarget({ selectedIds: this._selectedIds, focusTargetId: this._componentEditorTargetId, components });
    this._componentEditorTargetId = one?.id ?? null;
    this._interactionState?.reconcile();
    const selectedGroup = groupsById.get(this._selectedGroupId);
    const componentPanel = this._nexusPanelWindows?.get("component")?.panel;
    const componentRoot = componentPanel?.isConnected ? componentPanel : (html?.[0] ?? this.element);
    const inspector = componentRoot?.querySelector?.(".nexus-component-inspector") ?? this.element?.querySelector?.(".nexus-component-inspector");
    const empty = componentRoot?.querySelector?.(".nexus-inspector-empty") ?? this.element?.querySelector?.(".nexus-inspector-empty");
    if (inspector) inspector.querySelectorAll("[data-component-setting],[data-sync-token-portrait]").forEach(field => {
      if (one) field.dataset.componentTargetId = one.id;
      else delete field.dataset.componentTargetId;
    });
    if (inspector) {
      const interactionEditor = inspector.querySelector("[data-interaction-editor]");
      if (interactionEditor) {
        interactionEditor.dataset.componentId = one?.id ?? "";
        if (one) renderInteractionEditor(interactionEditor, one, this._currentLayout?.components ?? [], getInteractionLibrary(this.actor), this.actor);
        else interactionEditor.replaceChildren();
      }
      const presentationEditor = inspector.querySelector("[data-property-presentation-editor]");
      if (presentationEditor && one) {
        const presentation = one.propertyPresentation ?? one.representation;
        const presentationPath = one.dataPath || presentation?.sourcePath || COMPONENTS[one.type]?.path || "";
        renderPropertyPresentationEditor(presentationEditor, one, presentationPath);
      }
      else presentationEditor?.replaceChildren();
      const aliasWarning = inspector.querySelector("[data-property-alias-conflicts]");
      if (aliasWarning) {
        const candidates = getNexusRollAliasCandidates(this.actor);
        const byKey = new Map();
        for (const item of candidates) {
          const key = item.display.toLocaleUpperCase("pt-BR");
          if (!byKey.has(key)) byKey.set(key, new Map());
          byKey.get(key).set(item.target, item);
        }
        const conflicts = [...byKey.entries()].filter(([, values]) => values.size > 1)
          .map(([key, values]) => key + " → " + [...values.values()].map(item => item.label).join(" / "));
        aliasWarning.textContent = conflicts.length
          ? "Abreviações de rolagem ambíguas: " + conflicts.join("; ") + ". Use @caminho.completo para evitar conflitos."
          : "";
        aliasWarning.hidden = !conflicts.length;
      }
      const technicalId = inspector.querySelector("[data-component-technical-id]");
      const technicalType = inspector.querySelector("[data-component-technical-type]");
      if (technicalId) technicalId.value = one?.id ?? "";
      if (technicalType) technicalType.value = one?.type ?? "";
      inspector.querySelectorAll("[data-action-config]").forEach(section => { section.hidden = true; });
      const textTools = inspector.querySelector("[data-text-tools]");
      if (textTools) textTools.hidden = !one || ["token", "asset-image"].includes(one.type);
      const imageSettings = inspector.querySelector("[data-image-settings]");
      if (imageSettings) imageSettings.hidden = one?.type !== "asset-image";
      this._syncTextToolbar(inspector, one);
    }
      const behaviorPanel = this._nexusPanelWindows?.get("behavior")?.panel ?? this.element?.querySelector?.('[data-tool-panel="behavior"]');
      const behaviorEditor = behaviorPanel?.querySelector?.("[data-interaction-editor]");
      const behaviorEmpty = behaviorPanel?.querySelector?.("[data-behavior-empty]");
      const behaviorTarget = behaviorPanel?.querySelector?.("[data-behavior-target]");
      if (behaviorEditor) {
        behaviorEditor.dataset.componentId = one?.id ?? "";
        if (one) renderInteractionEditor(behaviorEditor, one, this._currentLayout?.components ?? [], getInteractionLibrary(this.actor), this.actor);
        else behaviorEditor.replaceChildren();
      }
      if (behaviorEmpty) behaviorEmpty.hidden = !!one;
      if (behaviorTarget) behaviorTarget.textContent = one ? (one.customLabel || one.type || "Componente") : "Selecione um componente";
    if (inspector) {
      inspector.hidden = !one && !selectedGroup; if (empty) empty.hidden = !!one || !!selectedGroup;
      const groupInspector=inspector.querySelector("[data-group-inspector]");
      if(groupInspector){groupInspector.hidden=!selectedGroup;if(selectedGroup){for(const [key,value] of [["name",selectedGroup.name??"Grupo"],["backgroundColor",selectedGroup.backgroundColor??"#273443"],["borderColor",selectedGroup.borderColor??"#52647b"],["borderRadius",selectedGroup.borderRadius??8]]){const field=groupInspector.querySelector(`[data-group-setting="${key}"]`);if(field)field.value=value;}const parentSelect=groupInspector.querySelector("[data-group-parent]");if(parentSelect){const options=[["","Sem grupo superior"]];for(const candidate of groups){if(candidate.id===selectedGroup.id||!validateGroupParent(groups,selectedGroup.id,candidate.id))continue;const depth=(id)=>{let value=0,cursor=hierarchy.parentById.get(String(id))??"";while(cursor&&value<20){value++;cursor=hierarchy.parentById.get(cursor)??"";}return value;};options.push([String(candidate.id),`${"— ".repeat(depth(candidate.id))}${candidate.name??"Grupo"}`]);}parentSelect.replaceChildren(...options.map(([value,label])=>{const option=document.createElement("option");option.value=value;option.textContent=label;return option;}));parentSelect.value=String(selectedGroup.parentGroupId??"");}}}
      if(groupInspector&&selectedGroup){
        const values={kind:selectedGroup.kind??"container",layoutMode:selectedGroup.layoutMode??"free",gap:selectedGroup.gap??8,padding:selectedGroup.padding??8,columns:selectedGroup.columns??2,align:selectedGroup.align??"start",showHeader:selectedGroup.showHeader??selectedGroup.kind==="section",title:selectedGroup.title??selectedGroup.name??"Grupo"};
        for(const [key,value] of Object.entries(values)){const field=groupInspector.querySelector('[data-group-setting="'+key+'"]');if(field){if(field.type==="checkbox")field.checked=!!value;else field.value=value;}}
        const mode=values.layoutMode,kind=values.kind;
        groupInspector.querySelectorAll("[data-group-setting-field]").forEach(field=>{
          const key=field.dataset.groupSettingField;
          field.hidden=(key==="gap"&&!["horizontal","vertical","grid"].includes(mode))
            ||(key==="columns"&&mode!=="grid")
            ||(key==="align"&&mode==="free")
            ||(key==="padding"&&kind==="folder");
        });
        groupInspector.querySelector('[data-group-setting-block="section"]')?.toggleAttribute("hidden",kind!=="section");
        const memberCount=groupInspector.querySelector("[data-group-member-count]");
        if(memberCount){const count=hierarchy.descendants.get(String(selectedGroup.id))?.length??0;const childCount=hierarchy.children.get(String(selectedGroup.id))?.length??0;memberCount.textContent=`${count} componentes · ${childCount} subgrupos`;}
      }
      const tabNav=inspector.querySelector("[data-inspector-tabs]"); if(tabNav)tabNav.hidden=!!selectedGroup;
      const layoutSection=inspector.querySelector("[data-inspector-layout]"); if(layoutSection)layoutSection.hidden=!!selectedGroup;
      const cardStyleSection=inspector.querySelector("[data-inspector-card-style]"); if(cardStyleSection)cardStyleSection.hidden=!!selectedGroup;
      const componentStyleSection=inspector.querySelector("[data-inspector-component-style]"); if(componentStyleSection)componentStyleSection.hidden=!!selectedGroup;
      const labelPositionRow=inspector.querySelector("[data-component-label-position]"); if(labelPositionRow)labelPositionRow.hidden=!one || ["token", "sheet-resource", "asset-text", "asset-notes", "asset-image", "asset-link"].includes(one.type) || (!one.customLabel && !["level", "attribute"].includes(COMPONENTS[one.type]?.variant ?? one.sheetVariant));
      const rememberedTab = this._componentInspectorTab;
      const activeTab = selectedGroup || !["card", "appearance", "advanced"].includes(rememberedTab) ? "card" : rememberedTab;
      inspector.querySelectorAll("[data-inspector-tab]").forEach(button=>button.classList.toggle("active",button.dataset.inspectorTab===activeTab));
      inspector.querySelectorAll("[data-inspector-tab-panel]").forEach(panel=>{const active=panel.dataset.inspectorTabPanel===activeTab;panel.hidden=!active;panel.classList.toggle("active",active);});
      let effectivePath = null;
      if (one) {
        // Single property picker portal: options are built only by the shared picker.
        const optionsList = document.getElementById("nexus-property-picker-" + String(this.id).replace(/[^a-zA-Z0-9_-]/g, ""));
        const pathInput = inspector.querySelector("[data-component-path-input]");
        const defaultPath = String(one.dataPath ?? COMPONENTS[one.type]?.path ?? "");
        if (pathInput) pathInput.value = defaultPath;
        if (optionsList) optionsList.hidden = true;
        for (const [key, value] of [["x", one.x], ["y", one.y], ["width", one.w], ["height", one.h], ["actionType", one.actionType ?? ""], ["actionTargetId", one.actionTargetId ?? ""], ["attributePreset", one.attributePreset ?? "for"], ["rollFormula", one.rollFormula ?? ""], ["actionPath", one.actionPath ?? ""], ["proficiencyLabel0", one.proficiencyLabels?.[0] ?? "Nível 0"], ["proficiencyLabel1", one.proficiencyLabels?.[1] ?? "Nível 1"], ["proficiencyLabel2", one.proficiencyLabels?.[2] ?? "Nível 2"], ["proficiencyLabel3", one.proficiencyLabels?.[3] ?? "Nível 3"], ["imageFit", one.imageFit ?? "contain"], ["imagePosition", one.imagePosition ?? "center"], ["imageOpacity", one.imageOpacity ?? 100], ["currentPath", one.currentPath ?? (String(one.sheetCode).toUpperCase()==="REC"?"":"resources.pv.value")], ["maxPath", one.maxPath ?? (String(one.sheetCode).toUpperCase()==="REC"?"":"resources.pv.max")], ["dataPath", one.dataPath ?? COMPONENTS[one.type]?.path ?? ""], ["text", one.text ?? ""], ["customLabel", one.customLabel ?? one.text ?? ""], ["showLabel", one.showLabel !== false], ["labelPosition", one.labelPosition ?? "top-left"], ["fontSize", one.fontSize ?? this._currentLayout?.fontSize ?? 13], ["fontFamily", one.fontFamily ?? this._currentLayout?.fontFamily ?? "Inter"], ["headingFontSize", one.headingFontSize ?? ""], ["headingFontFamily", one.headingFontFamily ?? ""], ["rows", one.rows ?? 3], ["columns", one.columns ?? 3], ["placeholder", one.placeholder ?? ""], ["binding", one.binding ?? ""], ["customBinding", one.customBinding ?? ""], ["resourceLabel", one.resourceLabel ?? "Recurso"], ["format", one.format ?? "bar"], ["backgroundColor", one.backgroundColor ?? "#273443"], ["borderColor", one.borderColor ?? "#52647b"], ["borderRadius", one.borderRadius ?? "7"], ["opacity", one.opacity ?? "100"], ["sheetContent1",one.sheetContent1??"PV"], ["sheetContent2",one.sheetContent2??"❤️"], ["sheetColor",one.sheetColor??({PV:"#d94b4b",PM:"#3979d8",PE:"#39a86b"})[String(one.sheetCode??one.sheetContent1??"PV").toUpperCase()]??"#d94b4b"], ["sheetTrackColor",one.sheetTrackColor??"#080d14"], ["sheetOrientation",one.sheetOrientation??"horizontal"], ["previewCurrent",one.previewCurrent??32], ["previewMax",one.previewMax??40], ["tokenImage",one.tokenImage??""], ["tokenFrameMode",one.tokenFrameMode??"solid"], ["tokenFrameSource",one.tokenFrameSource??""], ["tokenFrameColor",one.tokenFrameColor??"#78b7e8"], ["tokenFrameWidth",one.tokenFrameWidth??3], ["tokenShape",one.tokenShape??"circle"], ["tokenOverlay",one.tokenOverlay??""], ["tokenBackgroundColor",one.tokenBackgroundColor??"#202e3e"], ["layerIcon",one.layerIcon??""], ["layerImage",one.layerImage??""]]) {
          inspector.querySelectorAll(`[data-component-setting="${key}"]`).forEach(input => { input.value = value; });
        }
        const showLabelInput = inspector.querySelector('[data-component-setting="showLabel"]');
        if (showLabelInput) showLabelInput.checked = one.showLabel !== false;
        effectivePath = resolveNexusBinding(this.actor, one.dataPath ?? COMPONENTS[one.type]?.path ?? "");
        const propertyValueRow = inspector.querySelector("[data-property-value-row]");
        let propertyValueInput = inspector.querySelector("[data-property-value]");
        if (propertyValueRow && propertyValueInput) {
          const aliasInfo = resolveAliasPath(this.actor, String(one.dataPath ?? COMPONENTS[one.type]?.path ?? ""));
          const storedAliasSuffix = aliasInfo.suffix === "exib" ? "exibicao" : aliasInfo.suffix;
          const storedAliasPath = effectivePath.alias && !aliasInfo.path
            ? [effectivePath.alias.key, storedAliasSuffix || (["attribute", "resource"].includes(effectivePath.alias.type) ? "value" : "")].filter(Boolean).join(".")
            : "";
          const sourcePropertyPath = effectivePath.virtual ? effectivePath.sourcePath : (storedAliasPath || effectivePath.path);
          const rawBoundValue = storedAliasPath
            ? getPath(getCustomAliasData(this.actor), storedAliasPath)
            : sourcePropertyPath === "name" ? this.actor.name
              : sourcePropertyPath === "img" ? this.actor.img
                : sourcePropertyPath ? getPath(this.actor.system ?? {}, sourcePropertyPath) : undefined;
          const propertyPath = String(storedAliasPath || (
            effectivePath.path && rawBoundValue && typeof rawBoundValue === "object" && Object.hasOwn(rawBoundValue, "value")
              ? `${effectivePath.path}.value`
              : effectivePath.path
          ) || sourcePropertyPath || "");
          const value = effectivePath.value ?? rawBoundValue;
          const definition = NEXUS_RULEBOOK_PROPERTY_DEFINITIONS.find(item => item.path === propertyPath);
          const propertyNameNode = inspector.querySelector("[data-component-property-name]");
          if (propertyNameNode) {
            const propertyName = definition?.label ?? effectivePath.alias?.label ?? propertyPath.split(".").at(-1) ?? "Propriedade";
            propertyNameNode.textContent = propertyName;
            propertyNameNode.title = propertyName;
          }
          const aliasType = effectivePath.alias?.type;
          const inferredAliasType = ["number", "boolean", "string"].includes(aliasType) ? aliasType : (["attribute", "resource"].includes(aliasType) ? "number" : "string");
          const skillFormulaMatch = propertyPath.match(/^skills\.([a-zA-Z0-9_-]+)\.formula$/);
          const skillFormulaKey = skillFormulaMatch?.[1] ?? "";
          const skillFormulaMode = !!skillFormulaKey;
          const skillFormula = skillFormulaMode
            ? String(getPath(this.actor.system ?? {}, `skills.${skillFormulaKey}.formula`) ?? "")
            : "";
          const storedExpressions = this.actor.getFlag?.("nexus", "propertyExpressions") ?? this.actor.flags?.nexus?.propertyExpressions ?? {};
          const storedExpression = getPath(storedExpressions, propertyPath);
          const propertyFormulaMode = skillFormulaMode || effectivePath.formulaEditable === true;
          const propertyType = skillFormulaMode ? "number" : (definition?.type ?? (["number", "boolean", "string"].includes(typeof value) ? typeof value : inferredAliasType));
          const canEditPrimitive = ["number", "boolean", "string"].includes(propertyType);
          const hasPath = !!propertyPath && (canEditPrimitive || propertyFormulaMode);
          const inputValue = skillFormulaMode ? skillFormula
            : propertyFormulaMode ? (storedExpression ?? effectivePath.formula ?? (value === undefined || value === null ? "" : value))
            : (storedExpression ?? (value === undefined || value === null ? (propertyType === "number" ? 0 : propertyType === "boolean" ? false : "") : value));
          const valueLabel = propertyValueRow.querySelector("[data-property-value-label]");
          if (valueLabel) valueLabel.textContent = "Valor";
          propertyValueRow.hidden = !one;
          if (hasPath && one.type !== "token") {
            if (propertyValueInput.tagName !== "TEXTAREA") {
              const replacementInput = document.createElement("textarea");
              replacementInput.dataset.propertyValue = ""; replacementInput.className = propertyValueInput.className;
              propertyValueInput.replaceWith(replacementInput); propertyValueInput = replacementInput;
            }
            propertyValueInput.rows = 1;
            propertyValueInput.maxLength = skillFormulaMode ? 500 : 5000;
            propertyValueInput.style.resize = "none";
            propertyValueInput.value = String(inputValue);
            propertyValueInput.dataset.propertyPath = propertyPath;
            propertyValueInput.dataset.propertyKind = propertyType;
            propertyValueInput.disabled = !hasPath || (effectivePath.readOnly === true && !propertyFormulaMode) || (propertyPath === "name" && one.updateSource === false);
            propertyValueInput.removeAttribute("title");
if (!hasPath) propertyValueInput.value = "";
            const lineHeight = Number.parseFloat(getComputedStyle(propertyValueInput).lineHeight) || 16;
            const maxHeight = lineHeight * 5 + 16;
            propertyValueInput.style.height = "auto";
            propertyValueInput.style.height = `${Math.min(propertyValueInput.scrollHeight, maxHeight)}px`;
            propertyValueInput.style.overflowY = propertyValueInput.scrollHeight > maxHeight ? "auto" : "hidden";
          }
        }
        const resourcePaths = getResourceValuePaths(one);
        for (const [selector, path] of [["[data-config-current-value]", resourcePaths.current], ["[data-config-max-value]", resourcePaths.max]]) {
          const field = inspector.querySelector(selector);
          if (field) field.value = path ? (resolveNexusBinding(this.actor, path).value ?? 0) : 0;
        }
        const numericResourceConfig = inspector.querySelector("[data-numeric-resource-config]");
        if (numericResourceConfig) numericResourceConfig.hidden = !(["pv","pm","pe","pv-bar","pm-bar","pe-bar","pv-ring","resource-meter","sheet-resource"].includes(one.type));
      }
      const tokenEditor=inspector.querySelector("[data-token-editor]"); if(tokenEditor)tokenEditor.hidden=one?.type!=="token";
      const tokenConfig=inspector.querySelector("[data-token-configuration]"); if(tokenConfig)tokenConfig.hidden=one?.type!=="token";
      const tokenPreview=tokenEditor?.querySelector(".nexus-token-subcanvas");
      const mediaPreview=inspector.querySelector("[data-component-media-preview]");
      if (mediaPreview) {
        mediaPreview.replaceChildren();
        const mediaValue = effectivePath?.value;
        const mediaSource = mediaValue == null ? "" : String(mediaValue).trim();
        const mediaPath = effectivePath?.path ?? "";
        const forceImage = mediaPath === "img" || /(?:^|\.)(?:img|image|portrait|avatar|token)$/i.test(mediaPath) || effectivePath?.alias?.type === "image";
        const mediaType = isVideoSource(mediaSource) ? "video" : isAudioSource(mediaSource) ? "audio" : (isImageSource(mediaSource) && (forceImage || /\.(?:png|jpe?g|gif|webp|avif|svg|bmp|tiff?|ico|heic|heif|jxl)(?:[?#].*)?$/i.test(mediaSource) || /^data:image\//i.test(mediaSource))) ? "image" : "";
        if (one?.type !== "token" && mediaType) {
          const media = document.createElement(mediaType === "image" ? "img" : mediaType);
          media.src = mediaSource;
          if (mediaType === "image") { media.alt = `Prévia de ${mediaPath || "mídia"}`; media.loading = "lazy"; }
          else { media.controls = true; media.preload = "metadata"; }
          mediaPreview.append(media); mediaPreview.hidden = false;
        } else mediaPreview.hidden = true;
      }
      const frameSourceRow=inspector.querySelector("[data-token-frame-source-row]");
      if(frameSourceRow) frameSourceRow.hidden=(one?.tokenFrameMode??"solid")!=="media";
      if(tokenPreview && one?.type==="token") {
        let image=tokenPreview.querySelector(".nexus-token-portrait"), frame=tokenPreview.querySelector(".nexus-token-frame"), overlay=tokenPreview.querySelector(".nexus-token-overlay");
        const source=getTokenImageSource(this.actor, one, one.dataPath ? resolveNexusBinding(this.actor, one.dataPath).value : ""), video=isVideoSource(source);
        if(image && video!==(image.tagName==="VIDEO")){const next=document.createElement(video?"video":"img");next.className="nexus-token-portrait";if(video){next.autoplay=true;next.muted=true;next.loop=true;next.playsInline=true;}image.replaceWith(next);image=next;}
        if(image){image.src=source;if(image.tagName==="VIDEO")image.load();}
        if(frame){frame.style.borderColor=one.tokenFrameMode==="media"?"transparent":(one.tokenFrameColor??"#78b7e8");frame.style.borderWidth=`${clamp(Number(one.tokenFrameWidth??3),0,16)}px`;frame.replaceChildren();if(one.tokenFrameMode==="media"&&one.tokenFrameSource){const frameVideo=isVideoSource(one.tokenFrameSource),media=document.createElement(frameVideo?"video":"img");media.className="nexus-token-frame-media";media.src=one.tokenFrameSource;if(frameVideo){media.autoplay=true;media.muted=true;media.loop=true;media.playsInline=true;}frame.append(media);}}
        tokenPreview.dataset.shape=one.tokenShape??"circle";tokenPreview.style.setProperty("--nexus-token-bg",one.tokenBackgroundColor??"#202e3e");
        if(overlay){overlay.textContent=one.tokenOverlay??"";overlay.hidden=!one.tokenOverlay;}
      }
      const resourceEditor=inspector.querySelector("[data-sheet-resource-editor]");
      if(resourceEditor)resourceEditor.hidden=one?.type!=="sheet-resource";
      const resourceConfig=inspector.querySelector("[data-sheet-resource-config]");if(resourceConfig)resourceConfig.hidden=one?.type!=="sheet-resource";
      const attributeConfig=inspector.querySelector("[data-sheet-attribute-config]");if(attributeConfig)attributeConfig.hidden=one?.type!=="sheet-attribute";
      if(one?.type==="sheet-attribute"){const preset=inspector.querySelector('[data-component-setting="attributePreset"]');const pathKey=String(one.dataPath??"attributes.for").split(".").at(-1);if(preset)preset.value=one.attributePreset??(NEXUS_ATTRIBUTES.some(attribute=>attribute.key===pathKey)?pathKey:"custom");}
      const resourceRow=inspector.querySelector("[data-component-resource-row]"),formatRow=inspector.querySelector("[data-component-format-row]");
      const isMeter=one?.type==="resource-meter" || one?.type==="asset-meter";
      if(resourceRow)resourceRow.hidden=one?.type!=="resource-meter";
      if(formatRow)formatRow.hidden=!isMeter;
      inspector.querySelectorAll("[data-component-custom-binding]").forEach(row => { row.hidden = one?.type !== "resource-meter" || one?.binding !== "custom"; });
      const identitySection = inspector.querySelector("[data-component-identity]");
      const actorNameRow = inspector.querySelector("[data-component-actor-name]");
      const customLabelRow = inspector.querySelector("[data-component-custom-label]");
      const isNameComponent = ["name", "sheet-name"].includes(one?.type);
      if (actorNameRow) actorNameRow.hidden = true;
      const updateSourceRow=inspector.querySelector("[data-component-update-source]"); if(updateSourceRow) updateSourceRow.hidden=!isNameComponent;
      const updateSourceInput=inspector.querySelector("[data-component-setting=\"updateSource\"]"); if(updateSourceInput) updateSourceInput.checked=one?.updateSource!==false;
      if (customLabelRow) customLabelRow.hidden = !one || ["token", "sheet-resource", "asset-text", "asset-notes", "asset-image", "asset-link"].includes(one.type);
      const showLabelRow = inspector.querySelector("[data-component-show-label]"); if (showLabelRow) showLabelRow.hidden = !one || ["token", "sheet-resource", "asset-text", "asset-notes", "asset-image", "asset-link"].includes(one.type);
      if (identitySection) identitySection.hidden = !isNameComponent;
      const actorNameInput = inspector.querySelector('[data-component-setting="actorName"]'); if (actorNameInput) actorNameInput.value = this.actor.name ?? "";
      const dataRow=inspector.querySelector("[data-component-data-row]"); if(dataRow)dataRow.hidden=!one;
      const dataBindingLabel=dataRow?.querySelector("[data-component-path-input]")?.closest("label"); if(dataBindingLabel){const labelText=dataBindingLabel.firstChild; if(labelText?.nodeType===Node.TEXT_NODE) labelText.textContent="Propriedade relacionada";}
      const textRow=inspector.querySelector("[data-component-text-row]"); if(textRow)textRow.hidden=!one;
      const tableSettings=inspector.querySelector("[data-component-table-settings]"); if(tableSettings)tableSettings.hidden=one?.type!=="asset-table";
      const placeholderRow=inspector.querySelector("[data-component-placeholder-row]"); if(placeholderRow)placeholderRow.hidden=!(["asset-field","asset-notes"].includes(one?.type));
      const contentSection=inspector.querySelector("[data-inspector-content]");
      if(contentSection)contentSection.hidden=!Array.from(contentSection.children).some(child=>child.tagName!=="H4"&&!child.hidden);
    }
    sheetRoot?.querySelector?.(".nexus-canvas")?.dispatchEvent(new Event("nexus:selectionchange"));
  }
  _selectAll(html) { this._setSelection(html, [...html[0].querySelectorAll(".nexus-component:not([hidden])")].map(el => el.dataset.id)); }
  _mountFloatingUI(html) {
    const root = html[0];
    this._nexusFloatingCleanup?.({ preserveWindows: true });
    const floatingGeneration = (this._nexusFloatingGeneration ?? 0) + 1;
    this._nexusFloatingGeneration = floatingGeneration;
    const app = root.closest(".application, .window-app, .app") || root;
    document.querySelector(`[data-nexus-floating-for="${this.id}"]`)?.remove();
    const leftRail = root.querySelector(".nexus-appearance-rail");
    const sourceDrawer = root.querySelector(".nexus-appearance-drawer");
    const tabs = root.querySelector(".nexus-layout-tabs");
    const panelKeys = ["style", "component", "layers", "library", "aliases", "settings", "behavior"];
    const panelTitles = { style: "Aparência global", component: "Propriedades", layers: "Organização", library: "Biblioteca de elementos", aliases: "Estrutura de dados", settings: "Configurações do editor", behavior: "Comportamento" };
    const panelSizes = { style: [400, 600], component: [400, 600], layers: [400, 600], library: [900, 600], aliases: [400, 600], settings: [400, 600], behavior: [900, 600] };
    this._openAppearancePanels ??= new Set();
    this._nexusPanelWindows ??= new Map();

    const portal = document.createElement("div");
    portal.className = "nexus-floating-ui";
    portal.dataset.nexusFloatingFor = this.id;
    applyScopedTheme(portal, this._currentLayout ?? DEFAULT_LAYOUT);
    portal.innerHTML = `
      <div class="nexus-floating-left" aria-label="Ferramentas da ficha">
        <div class="nexus-floating-left-rail">
          <button type="button" data-floating-panel="settings" title="Configurações do editor" aria-label="Configurações do editor"><i class="fa-solid fa-gear" aria-hidden="true"></i></button>
          <button type="button" data-floating-panel="style" title="Aparência global" aria-label="Aparência global"><i class="fa-solid fa-palette" aria-hidden="true"></i></button>
          <button type="button" data-floating-panel="component" title="Propriedades" aria-label="Propriedades"><i class="fa-solid fa-sliders" aria-hidden="true"></i></button>
          <button type="button" data-floating-panel="library" title="Biblioteca de elementos" aria-label="Biblioteca de elementos"><i class="fa-solid fa-book-open" aria-hidden="true"></i></button>
          <button type="button" data-floating-panel="layers" title="Organização" aria-label="Organização"><i class="fa-solid fa-layer-group" aria-hidden="true"></i></button>
          <button type="button" data-floating-panel="aliases" title="Estrutura de dados" aria-label="Estrutura de dados"><i class="fa-solid fa-diagram-project" aria-hidden="true"></i></button>
          <button type="button" data-floating-panel="behavior" title="Comportamento" aria-label="Comportamento"><i class="fa-solid fa-bolt" aria-hidden="true"></i></button>
        </div>
      </div>
      <div class="nexus-floating-right" aria-label="Navegação de páginas">
        <div class="nexus-floating-library"></div>
        <div class="nexus-floating-tabs"></div>
        <button type="button" class="nexus-floating-add" data-floating-new-layout title="Adicionar página" aria-label="Adicionar página">＋</button>
      </div>`;
    document.body.appendChild(portal);

    const panels = new Map();
    for (const key of panelKeys) {
      const panel = sourceDrawer?.querySelector(`[data-tool-panel="${key}"]`);
      if (!panel) continue;
      panel.hidden = false;
      panel.classList.add("nexus-native-panel-content");
      panels.set(key, panel);
    }
    const settingsPanel = panels.get("settings");
    settingsPanel?.querySelectorAll("[data-settings-section]").forEach(button => button.addEventListener("click", () => {
      const key = button.dataset.settingsSection;
      settingsPanel.querySelectorAll("[data-settings-section]").forEach(item => item.classList.toggle("active", item === button));
      settingsPanel.querySelectorAll("[data-settings-panel]").forEach(section => {
        const active = section.dataset.settingsPanel === key;
        section.hidden = !active;
        section.classList.toggle("active", active);
      });
    }));
    sourceDrawer?.remove();
    leftRail?.remove();
    const floatingTabs = portal.querySelector(".nexus-floating-tabs");
    if (tabs) floatingTabs?.append(tabs);
    root.querySelector(".nexus-layout-tabs-source")?.remove();
    let pendingLayoutClick = null;
    floatingTabs?.addEventListener("click", async event => {
      const tab = event.target.closest(".nexus-layout-tab");
      if (!tab || !floatingTabs.contains(tab)) return;
      if (pendingLayoutClick) clearTimeout(pendingLayoutClick);
      if (event.detail > 1) return;
      pendingLayoutClick = setTimeout(() => {
        pendingLayoutClick = null;
        this._switchLayout(tab.dataset.layoutId);
      }, 180);
    });
    floatingTabs?.addEventListener("dblclick", event => {
      const tab = event.target.closest(".nexus-layout-tab");
      if (!tab || !floatingTabs.contains(tab)) return;
      if (pendingLayoutClick) clearTimeout(pendingLayoutClick);
      pendingLayoutClick = null;
      event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation();
      this._editLayoutTab(tab.dataset.layoutId);
    }, true);
    root.querySelector(".nexus-sidebar-left")?.remove();
    root.querySelector(".nexus-sidebar-right")?.remove();
    root.querySelector(".nexus-workspace")?.classList.add("nexus-workspace-clean");

    const left = portal.querySelector(".nexus-floating-left");
    const right = portal.querySelector(".nexus-floating-right");
    const setActivePanel = key => {
      const activeKey = key && this._nexusPanelWindows.has(key) ? key : null;
      this._activePanelWindowKey = activeKey;
      this._interactionState?.setActivePanel(activeKey);
      this._openFloatingPanel = requestPanel;
    portal.querySelectorAll("[data-floating-panel]").forEach(button => {
        button.classList.toggle("active", button.dataset.floatingPanel === activeKey);
      });
      for (const [panelKey, instance] of this._nexusPanelWindows) {
        instance.element?.classList.toggle("nexus-window-active", panelKey === activeKey);
      }
    };
    const setMode = () => {
      if (this._mode) root.dataset.mode = this._mode;
      const isEditing = root.dataset.mode === "edit";
      left.hidden = !isEditing;
      portal.querySelector(".nexus-floating-add").hidden = !isEditing;
      if (!isEditing) {
        setActivePanel(null);
        for (const [key, instance] of [...this._nexusPanelWindows]) {
          this._openAppearancePanels.delete(key);
          instance.close();
        }
        this._nexusPanelWindows.clear();
      }
    };

    const syncRailFocus = (focused = false) => {
      if (!portal.isConnected) return;
      const parsedSheetZ = Number.parseInt(app.style.zIndex || getComputedStyle(app).zIndex, 10);
      const activePanel = this._activePanelWindowKey
        ? this._nexusPanelWindows.get(this._activePanelWindowKey)
        : null;
      const parsedPanelZ = activePanel?.element?.isConnected
        ? Number.parseInt(activePanel.element.style.zIndex || getComputedStyle(activePanel.element).zIndex, 10)
        : null;
      // Somente a janela realmente ativa influencia a camada dos controles flutuantes.
      const { railZ, activePanelZIndex } = resolveNexusFloatingLayer({
        sheetZIndex: Number.isFinite(parsedSheetZ) ? parsedSheetZ : 100,
        sheetFocused: focused && !activePanel,
        activePanelZIndex: Number.isFinite(parsedPanelZ) ? parsedPanelZ : null
      });
      portal.style.setProperty("z-index", String(railZ), "important");
      portal.classList.toggle("is-sheet-focused", focused && activePanelZIndex === null);
    };
    const positionRails = () => {
      if (!app.isConnected || !portal.isConnected) return;
      const r = app.getBoundingClientRect();
      const leftW = 42, rightW = 34;
      this._appearanceRailOffsets ??= { left: { x: -51, y: 72 }, right: { x: 9, y: 72 } };
      const lo = this._appearanceRailOffsets.left, ro = this._appearanceRailOffsets.right;
      const lx = clamp(r.left + lo.x, 4, Math.max(4, window.innerWidth - leftW - 4));
      const ly = clamp(r.top + lo.y, 8, Math.max(8, window.innerHeight - 100));
      const rx = clamp(r.right + ro.x, 4, Math.max(4, window.innerWidth - rightW - 4));
      const ry = clamp(r.top + ro.y, 8, Math.max(8, window.innerHeight - 100));
      Object.assign(left.style, { position: "fixed", left: `${lx}px`, top: `${ly}px`, maxHeight: `${Math.max(160, window.innerHeight - ly - 12)}px` });
      Object.assign(right.style, { position: "fixed", left: `${rx}px`, top: `${ry}px`, maxHeight: `${Math.max(160, window.innerHeight - ry - 12)}px` });
    };
    const onDocumentPointerDown = event => {
      const target = event.target;
      const panelElement = target?.closest?.(".nexus-panel-window");
      if (panelElement) {
        const panelKey = [...this._nexusPanelWindows].find(([, instance]) => instance.element === panelElement)?.[0] ?? null;
        setActivePanel(panelKey);
        syncRailFocus(false);
        return;
      }
      const sheetWasFocused = app.contains(target) || left?.contains(target) || right?.contains(target);
      setActivePanel(null);
      if (sheetWasFocused) {
        syncRailFocus(true);
        positionRails();
      } else {
        // A janela clicada fora do NEXUS deve continuar sob controle do Foundry.
        syncRailFocus(false);
      }
    };
    document.addEventListener("pointerdown", onDocumentPointerDown, true);
    const onDocumentFocusIn = event => {
      const panelElement = event.target?.closest?.(".nexus-panel-window");
      if (panelElement) {
        const panelKey = [...this._nexusPanelWindows].find(([, instance]) => instance.element === panelElement)?.[0] ?? null;
        setActivePanel(panelKey);
        syncRailFocus(false);
      } else if (app.contains(event.target)) {
        setActivePanel(null);
        syncRailFocus(true);
      }
    };
    document.addEventListener("focusin", onDocumentFocusIn, true);

    const focusPanelWindow = instance => {
      if (!instance?.rendered || !instance.element) return;
      instance.bringToFront?.();
      setActivePanel(instance.panelKey);
      const element = instance.element;
      element.setAttribute("tabindex", "-1");
      // ApplicationV2 gerencia a pilha de janelas. Não calculamos um z-index
      // global próprio, pois isso fazia painéis do NEXUS sobreporem aplicações
      // alheias à interação atual.
      requestAnimationFrame(() => {
        if (!element.isConnected) return;
        element.focus({ preventScroll: true });
        element.dispatchEvent(new Event("nexus:activate", { bubbles: true }));
        setActivePanel(instance.panelKey);
      });
    };

    const openPanel = async (key, { focus = true } = {}) => {
      const panel = panels.get(key);
      if (!panel) return;
      const current = this._nexusPanelWindows.get(key);
      if (current) {
        current.setPanel(panel);
        if (current.rendered && focus) {
          focusPanelWindow(current);
          syncRailFocus(false);
        }
        return;
      }
      const [baseWidth, baseHeight] = panelSizes[key] ?? [420, 560];
      const width = Math.min(baseWidth, window.innerWidth - 32);
      const height = Math.min(baseHeight, window.innerHeight - 48);
      const offset = panelKeys.indexOf(key) * 28;
      const left = Math.min(Math.max(8, Math.round((window.innerWidth - width) / 2 + offset)), Math.max(8, window.innerWidth - width - 8));
      const top = Math.min(Math.max(8, Math.round((window.innerHeight - height) / 2 + offset)), Math.max(8, window.innerHeight - height - 8));
      const instance = new NexusPanelWindow({
        sheet: this, key, panel, title: panelTitles[key], width, height, left, top
      });
      this._nexusPanelWindows.set(key, instance);
      this._openAppearancePanels.add(key);
      instance.render({ force: true }).then(() => {
        if (this._nexusPanelWindows.get(key) !== instance) {
          instance.close();
          return;
        }
        if (floatingGeneration !== this._nexusFloatingGeneration || !portal.isConnected) {
          // A newer sheet render now owns this still-open panel; preserve it.
          applyScopedTheme(instance.element, this._currentLayout ?? DEFAULT_LAYOUT, { colors: true, windowTokens: true });
          return;
        }
        applyScopedTheme(instance.element, this._currentLayout ?? DEFAULT_LAYOUT, { colors: true, windowTokens: true });
        // A janela só passa a existir agora: reaplica a seleção atual para que o painel nunca abra vazio.
        if (["component", "behavior", "layers"].includes(key)) this._setSelection($(this.element), [...(this._selectedIds ?? [])]);
        focusPanelWindow(instance);
        syncRailFocus(false);
      }).catch(error => {
        console.error(`NEXUS | Falha ao abrir janela ${key}`, error);
        this._onPanelWindowClosed(key, instance);
      });
    };

    const requestPanel = async key => {
      if (root.dataset.mode !== "edit") {
        this._openAppearancePanels.add(key);
        await this._setMode("edit");
        return;
      }
      syncRailFocus(true);
      const instance = this._nexusPanelWindows.get(key);
      if (instance?.rendered) {
        focusPanelWindow(instance);
        syncRailFocus(false);
      } else await openPanel(key);
    };
    portal.querySelectorAll("[data-floating-panel]").forEach(button => button.addEventListener("click", () => {
      if (root.dataset.mode !== "edit") return;
      const key = button.dataset.floatingPanel;
      if (key === "library") {
        const openLibrary = this._openUniversalLibrary;
        if (typeof openLibrary !== "function") {
          ui.notifications?.warn?.("A Biblioteca Universal ainda não está disponível.");
          return;
        }
        void openLibrary().catch(error => {
          console.error("NEXUS | Falha ao abrir a Biblioteca Universal.", error);
          ui.notifications?.error?.("Não foi possível abrir a Biblioteca Universal.");
        });
        return;
      }
      requestPanel(key);
    }));
    root.querySelectorAll("[data-editor-open-panel]").forEach(button => button.addEventListener("click", () => {
      requestPanel(button.dataset.editorOpenPanel);
    }));
    root.querySelectorAll("[data-editor-mode]").forEach(button => button.addEventListener("click", () => {
      this._setMode(button.dataset.editorMode);
    }));
    root.querySelectorAll("[data-editor-insert]").forEach(button => button.addEventListener("click", async () => {
      const type = button.dataset.editorInsert;
      if (root.dataset.mode !== "edit") await this._setMode("edit");
      await this._addComponent(type);
      root.querySelectorAll("[data-editor-insert]").forEach(item => item.classList.toggle("is-active", item === button));
    }));
    root.querySelector("[data-editor-fit]")?.addEventListener("click", () => {
      const scroller = root.querySelector(".nexus-canvas-scroll");
      if (!scroller) return;
      scroller.scrollTo({ left: Math.max(0, (scroller.scrollWidth - scroller.clientWidth) / 2), top: Math.max(0, (scroller.scrollHeight - scroller.clientHeight) / 2), behavior: "smooth" });
    });
    portal.querySelector("[data-floating-new-layout]")?.addEventListener("click", () => this._newLayout());
    setMode();
    positionRails();
    if (root.dataset.mode === "edit") syncRailFocus(true);
    requestAnimationFrame(() => { setMode(); positionRails(); });
    const resizeObserver = typeof ResizeObserver !== "undefined" ? new ResizeObserver(positionRails) : null;
    resizeObserver?.observe(app);
    const moveObserver = typeof MutationObserver !== "undefined" ? new MutationObserver(positionRails) : null;
    moveObserver?.observe(app, { attributes: true, attributeFilter: ["style", "class"] });
    window.addEventListener("resize", positionRails);
    window.addEventListener("scroll", positionRails, true);

    this._nexusFloatingCleanup = ({ preserveWindows = true } = {}) => {
      if (this._nexusFloatingGeneration === floatingGeneration) this._nexusFloatingGeneration += 1;
      if (pendingLayoutClick) clearTimeout(pendingLayoutClick);
      pendingLayoutClick = null;
      resizeObserver?.disconnect(); moveObserver?.disconnect();
      window.removeEventListener("resize", positionRails);
      window.removeEventListener("scroll", positionRails, true);
      document.removeEventListener("pointerdown", onDocumentPointerDown, true);
      document.removeEventListener("focusin", onDocumentFocusIn, true);
      if (!preserveWindows) {
        for (const instance of this._nexusPanelWindows.values()) instance.close();
        this._nexusPanelWindows.clear();
      }
      portal.remove();
    };

    // Reassocia os novos painéis renderizados às janelas existentes sem focá-las.
    for (const key of [...this._openAppearancePanels]) openPanel(key, { focus: false });
    // Actor updates can rerender the sheet while a floating panel is being
    // edited. Restore the panel's stacking order without stealing input focus.
    const activePanelKey = this._activePanelWindowKey;
    if (activePanelKey) requestAnimationFrame(() => {
      const activePanel = this._nexusPanelWindows.get(activePanelKey);
      if (!portal.isConnected || !activePanel?.rendered) return;
      activePanel.bringToFront?.();
      setActivePanel(activePanelKey);
    });
    if (this._pendingLibraryViewport) {
      const viewport = this._pendingLibraryViewport;
      requestAnimationFrame(() => requestAnimationFrame(() => this._restoreLibraryViewport(viewport)));
    }
  }

  _onPanelWindowClosed(key, instance) {
    if (this._nexusPanelWindows?.get(key) === instance) this._nexusPanelWindows.delete(key);
    this._openAppearancePanels?.delete(key);
    if (this._activePanelWindowKey === key) { this._activePanelWindowKey = null; this._interactionState?.setActivePanel(null); }
    document.querySelector(`[data-nexus-floating-for="${this.id}"] [data-floating-panel="${key}"]`)?.classList.remove("active");
    if (["component", "behavior"].includes(key)) {
      const editorPanelsOpen = ["component", "behavior"].some(panelKey => this._nexusPanelWindows?.has(panelKey));
      if (!editorPanelsOpen && this.element?.isConnected) {
        this._componentEditorTargetId = null;
        this._setSelection?.($(this.element), []);
      }
    }
  }

  _onClose(options) {
    this._nexusRefreshGeneration = (this._nexusRefreshGeneration ?? 0) + 1;
    this._nexusRefreshScheduled = false;
    this._nexusCanvasEditorGeneration = (this._nexusCanvasEditorGeneration ?? 0) + 1;
    this._groupGeometryCleanup?.(); this._groupGeometryCleanup = null;
    this._nexusKeyCleanup?.(); this._nexusKeyCleanup = null;
    this._nexusPlayCleanup?.(); this._nexusPlayCleanup = null;
    this._nexusViewportCleanup?.(); this._nexusViewportCleanup = null;
    this._nexusInspectorKeyCleanup?.();
    this._nexusMediaObserver?.disconnect(); this._nexusMediaObserver = null; this._queueNexusMediaSource = null;
    this._refreshRichExpressions = null;
    if (this._nexusActorUpdateHookId) Hooks.off("updateActor", this._nexusActorUpdateHookId);
    if (this._nexusDesignHookId) Hooks.off("nexusDesignApplied", this._nexusDesignHookId);
    this._nexusDesignHookId = null;
    this._nexusActorUpdateHookId = null;
    if (this._nexusInspectorNamespace) $(document).off(this._nexusInspectorNamespace);
    document.querySelectorAll("[data-nexus-property-owner]").forEach(list => {
      if (list.dataset.nexusPropertyOwner === String(this.id)) list.remove();
    });
    this._nexusInlineUiController?.abort();
    this._nexusInlineUiController = null;
    this._nexusFloatingCleanup?.({ preserveWindows: false });
    this._openFloatingPanel = null;
    for (const instance of this._nexusPanelWindows?.values?.() ?? []) instance.close();
    this._nexusPanelWindows?.clear?.();
    return super._onClose(options);
  }

  _activateCanvas(html) {
    this._nexusCanvasEditorGeneration = (this._nexusCanvasEditorGeneration ?? 0) + 1;
    this._groupGeometryCleanup?.(); this._groupGeometryCleanup = null;
    const generation = this._nexusCanvasEditorGeneration;
    this._nexusKeyCleanup?.(); this._nexusKeyCleanup = null;
    this._nexusPlayCleanup?.(); this._nexusPlayCleanup = null;
    this._nexusViewportCleanup?.(); this._nexusViewportCleanup = null;

    const root = html?.[0];
    if (!root) return;
    activateCanvasViewport(this, html);
    activateCanvasPlayInteractions(this, html);
    // In play mode there is no editor gesture controller, so render the
    // canonical group surfaces here. Edit mode delegates to the same
    // renderer through canvas-interactions.js.
    if (this._mode !== "edit") {
      renderCanvasGroups(this, root);
      return;
    }

    return import("./canvas-interactions.js").then(({ activateCanvasInteractions }) => {
      const liveRoot = this.element;
      if (generation !== this._nexusCanvasEditorGeneration || this._mode !== "edit" || !root.isConnected) return;
      if (liveRoot && liveRoot !== root && !liveRoot.contains?.(root)) return;
      return activateCanvasInteractions(this, html, { COMPONENTS, clone, clamp });
    }).catch(error => console.error("NEXUS | Falha ao carregar o editor Canvas:", error));
  }
}
