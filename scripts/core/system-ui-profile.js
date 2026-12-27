/**
 * Normalization and migration of the `systemUI` namespace (profile schema 7).
 *
 * Pure: no DOM, no Foundry globals, never mutates its input, idempotent.
 * See docs/system-ui-profile-schema-7.md for the contract.
 *
 * Reconciliation with the legacy fields (kept intact for compatibility until the Studio
 * is migrated in a later stage): `systemComponentOptions` still stores a full value per prop.
 * For each style prop, a legacy value that differs from the value projected by systemUI
 * (component override, else catalog default) is recorded as an explicit component-level override.
 * Behavior props and CSS stay only in the legacy fields.
 */
import { SYSTEM_UI_COMPONENTS, SYSTEM_UI_COMPONENT_CATEGORIES } from "./system-ui-components.js";
import { coerceSystemUIValue, createEmptySystemUI, getSystemUIPropSchema } from "./system-ui-resolver.js";

export const SYSTEM_UI_ORPHAN_LIMIT = 24000;
export const SYSTEM_UI_UNKNOWN_LIMIT = 24000;

/** Top-level keys the profile model understands; anything else is preserved under systemUI.unknown.profile. */
export const DESIGN_PROFILE_KNOWN_KEYS = Object.freeze([
  "schemaVersion", "id", "name", "preset", "palette", "components", "customCss", "componentStyles",
  "componentOptions", "systemComponentStyles", "systemComponentOptions", "systemUI", "typography", "layout", "accessibility"
]);

const isRecord = value => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const MAX_DEPTH = 6;

/** JSON-safe deep copy: keeps strings, finite numbers, booleans, null, arrays and plain objects only. */
function sanitizeJson(value, depth = 0) {
  if (value === null || typeof value === "boolean" || typeof value === "string") return value;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (depth >= MAX_DEPTH) return null;
  if (Array.isArray(value)) return value.slice(0, 64).map(item => sanitizeJson(item, depth + 1) ?? null);
  if (isRecord(value)) {
    const out = {};
    for (const [key, child] of Object.entries(value).slice(0, 128)) {
      if (key === "__proto__") continue;
      if (child === undefined || typeof child === "function" || typeof child === "symbol") continue;
      out[key] = sanitizeJson(child, depth + 1);
    }
    return out;
  }
  return null;
}

function familyPropSchema(familyId, prop) {
  return Object.values(SYSTEM_UI_COMPONENTS).find(def => def.category === familyId && def.props[prop]?.role === "style")?.props[prop] ?? null;
}

function addOrphan(orphans, bucket, keys, value) {
  let target = orphans[bucket];
  for (const key of keys.slice(0, -1)) target = (target[key] ??= {});
  target[keys.at(-1)] = value;
}

function mergeCarried(target, source) {
  if (!isRecord(source)) return;
  for (const [key, value] of Object.entries(source)) {
    if (key === "__proto__") continue;
    target[key] = isRecord(value) && isRecord(target[key]) ? Object.assign(target[key], sanitizeJson(value)) : sanitizeJson(value);
  }
}

function capped(record, limit, diagnostics, label) {
  if (JSON.stringify(record).length <= limit) return record;
  const kept = {};
  for (const [key, value] of Object.entries(record)) {
    if (JSON.stringify({ ...kept, [key]: value }).length > limit) {
      diagnostics.push({ code: "orphan-truncated", severity: "warn", path: `${label}.${key}`, message: `Dados preservados excedem ${limit} caracteres; "${key}" não foi mantido.` });
      continue;
    }
    kept[key] = value;
  }
  return kept;
}

function normalizeProps(rawProps, schemaFor, path, orphanKeys, orphans, diagnostics) {
  const props = {};
  if (!isRecord(rawProps)) return props;
  for (const [prop, value] of Object.entries(rawProps)) {
    const schema = schemaFor(prop);
    if (!schema) {
      diagnostics.push({ code: "unknown-prop", severity: "warn", path: `${path}.${prop}`, message: "Propriedade desconhecida preservada sem aplicação." });
      addOrphan(orphans, "props", [...orphanKeys, prop], sanitizeJson(value));
    } else if (schema.role !== "style") {
      diagnostics.push({ code: "behavior-prop-in-cascade", severity: "warn", path: `${path}.${prop}`, message: "Propriedade de comportamento fora da cascata visual; preservada sem aplicação." });
      addOrphan(orphans, "props", [...orphanKeys, prop], sanitizeJson(value));
    } else {
      const checked = coerceSystemUIValue(schema, value);
      if (checked.valid) props[prop] = checked.value;
      else {
        diagnostics.push({ code: "invalid-value", severity: "warn", path: `${path}.${prop}`, message: "Valor inválido preservado sem aplicação." });
        addOrphan(orphans, "props", [...orphanKeys, prop], sanitizeJson(value));
      }
    }
  }
  return props;
}

/**
 * @param {object} source          raw profile (any schema version)
 * @param {object} legacy          { version, options: normalized systemComponentOptions }
 * @returns {{ systemUI: object, diagnostics: object[] }}
 */
export function normalizeSystemUI(source, { version, options = {} } = {}) {
  const diagnostics = [];
  const result = createEmptySystemUI();
  const raw = Number(version) >= 7 && isRecord(source?.systemUI) ? source.systemUI : {};

  // 1. Carry forward preserved data of earlier passes.
  if (isRecord(raw.orphans)) {
    for (const bucket of Object.keys(result.orphans)) mergeCarried(result.orphans[bucket], raw.orphans[bucket]);
  }
  if (isRecord(raw.unknown)) mergeCarried(result.unknown, raw.unknown);

  // 2. Families.
  if (isRecord(raw.families)) {
    for (const [familyId, bag] of Object.entries(raw.families)) {
      if (!Object.hasOwn(SYSTEM_UI_COMPONENT_CATEGORIES, familyId)) {
        diagnostics.push({ code: "unknown-family", severity: "warn", path: `families.${familyId}`, message: "Família desconhecida preservada sem aplicação." });
        result.orphans.families[familyId] = sanitizeJson(bag);
        continue;
      }
      const schemaFor = prop => familyPropSchema(familyId, prop) ?? behaviorSchema(prop);
      const props = normalizeProps(bag, schemaFor, `families.${familyId}`, [`family:${familyId}`], result.orphans, diagnostics);
      if (Object.keys(props).length) result.families[familyId] = props;
    }
  }

  // 3. Components and variants.
  if (isRecord(raw.components)) {
    for (const [id, entry] of Object.entries(raw.components)) {
      const definition = SYSTEM_UI_COMPONENTS[id];
      if (!definition) {
        diagnostics.push({ code: "unknown-component", severity: "warn", path: `components.${id}`, message: "Componente fora do catálogo preservado sem aplicação." });
        result.orphans.components[id] = sanitizeJson(entry);
        continue;
      }
      const schemaFor = prop => getSystemUIPropSchema(id, prop);
      const props = normalizeProps(entry?.props, schemaFor, `components.${id}.props`, [id], result.orphans, diagnostics);
      const variants = {};
      if (isRecord(entry?.variants)) {
        for (const [variant, scoped] of Object.entries(entry.variants)) {
          if (!definition.variants.includes(variant)) {
            diagnostics.push({ code: "unknown-variant", severity: "warn", path: `components.${id}.variants.${variant}`, message: "Variante desconhecida preservada sem aplicação." });
            addOrphan(result.orphans, "variants", [id, variant], sanitizeJson(scoped));
            continue;
          }
          const variantProps = normalizeProps(scoped?.props, schemaFor, `components.${id}.variants.${variant}.props`, [`${id}#${variant}`], result.orphans, diagnostics);
          if (Object.keys(variantProps).length) variants[variant] = { props: variantProps };
        }
      }
      if (Object.keys(props).length || Object.keys(variants).length) result.components[id] = { props, variants };
    }
  }

  // 4. Legacy full-value options: unknown components/props are preserved; style differences become overrides.
  const legacyRaw = Number(version) >= 6 && isRecord(source?.systemComponentOptions) ? source.systemComponentOptions : {};
  const legacyCss = Number(version) >= 6 && isRecord(source?.systemComponentStyles) ? source.systemComponentStyles : {};
  for (const id of new Set([...Object.keys(legacyRaw), ...Object.keys(legacyCss)])) {
    if (SYSTEM_UI_COMPONENTS[id]) continue;
    diagnostics.push({ code: "unknown-component", severity: "warn", path: `systemComponentOptions.${id}`, message: "Componente removido do catálogo preservado sem aplicação." });
    const preserved = { options: sanitizeJson(legacyRaw[id]) ?? null };
    if (typeof legacyCss[id] === "string") preserved.css = legacyCss[id].slice(0, 20000);
    result.orphans.components[id] = { ...(isRecord(result.orphans.components[id]) ? result.orphans.components[id] : {}), ...preserved };
  }
  for (const [id, definition] of Object.entries(SYSTEM_UI_COMPONENTS)) {
    const legacyProps = isRecord(legacyRaw[id]) ? legacyRaw[id] : {};
    for (const [prop, value] of Object.entries(legacyProps)) {
      if (Object.hasOwn(definition.props, prop)) {
        if (!coerceSystemUIValue(definition.props[prop], value).valid) {
          diagnostics.push({ code: "invalid-value", severity: "warn", path: `systemComponentOptions.${id}.${prop}`, message: "Valor inválido preservado sem aplicação." });
          addOrphan(result.orphans, "props", [id, prop], sanitizeJson(value));
        }
        continue;
      }
      diagnostics.push({ code: "unknown-prop", severity: "warn", path: `systemComponentOptions.${id}.${prop}`, message: "Propriedade removida do catálogo preservada sem aplicação." });
      addOrphan(result.orphans, "props", [id, prop], sanitizeJson(value));
    }
    for (const [prop, schema] of Object.entries(definition.props)) {
      if (schema.role !== "style" || !Object.hasOwn(legacyProps, prop)) continue;
      const legacy = coerceSystemUIValue(schema, options?.[id]?.[prop]);
      if (!legacy.valid) continue;
      const current = result.components[id]?.props?.[prop];
      const projected = current === undefined ? schema.default : current;
      if (legacy.value === projected) continue;
      // Legacy wins while the legacy Studio is the editing surface: a value that differs from the
      // projection is an edit. Returning to the catalog default means "restore" (override removed).
      const entry = (result.components[id] ??= { props: {}, variants: {} });
      if (legacy.value === schema.default) delete entry.props[prop];
      else entry.props[prop] = legacy.value;
      if (!Object.keys(entry.props).length && !Object.keys(entry.variants).length) delete result.components[id];
    }
  }

  // 5. Unknown top-level keys of the raw profile.
  if (isRecord(source)) {
    const extra = Object.keys(source).filter(key => !DESIGN_PROFILE_KNOWN_KEYS.includes(key) && key !== "__proto__");
    if (extra.length) {
      const profileUnknown = isRecord(result.unknown.profile) ? result.unknown.profile : {};
      for (const key of extra) {
        diagnostics.push({ code: "unknown-top-level", severity: "info", path: key, message: "Chave desconhecida do perfil preservada sem aplicação." });
        const value = sanitizeJson(source[key]);
        if (value !== undefined) profileUnknown[key] = value;
      }
      result.unknown.profile = profileUnknown;
    }
  }

  result.orphans = Object.fromEntries(Object.entries(result.orphans).map(([bucket, value]) => [bucket, capped(value, SYSTEM_UI_ORPHAN_LIMIT, diagnostics, `orphans.${bucket}`)]));
  result.unknown = capped(result.unknown, SYSTEM_UI_UNKNOWN_LIMIT, diagnostics, "unknown");
  return { systemUI: result, diagnostics };
}

/** Behavior schema of a prop name, so behavior props found in the family bag are reported as such. */
function behaviorSchema(prop) {
  for (const definition of Object.values(SYSTEM_UI_COMPONENTS)) if (definition.props[prop]?.role === "behavior") return definition.props[prop];
  return null;
}

/**
 * Projects component-level systemUI overrides onto the legacy full-value `systemComponentOptions`
 * (style props only). Any code that writes systemUI directly must apply this so the legacy fields
 * stay consistent while the legacy Studio still exists. Pure; returns a new options object.
 */
export function projectSystemUIToLegacyOptions(profile) {
  const options = structuredClone(isRecord(profile?.systemComponentOptions) ? profile.systemComponentOptions : {});
  for (const [id, definition] of Object.entries(SYSTEM_UI_COMPONENTS)) {
    options[id] = isRecord(options[id]) ? options[id] : {};
    for (const [prop, schema] of Object.entries(definition.props)) {
      if (schema.role !== "style") continue;
      const override = profile?.systemUI?.components?.[id]?.props?.[prop];
      options[id][prop] = override === undefined ? schema.default : override;
    }
  }
  return options;
}
